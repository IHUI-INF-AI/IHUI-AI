# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""直连工具探针：不经过模型，量"工具本身能不能跑"。

为什么单独一层：`run_task_suite.py` 走 `/api/agents/execute`，每一步都要模型决策，
免费池一限流整批就停摆 —— 那是"模型调度"这一维，不是"工具可用性"这一维。
这一层直接 POST `/mcp/tools/call`，把两件事分开量：

- 工具注册后在真实服务里调得通吗（缺依赖、权限、路径）
- 出参是不是带 ok 的信封（出口归一后的实际形态）

安全边界：**只跑显式列出的只读工具**，绝不做"自动扫全量工具各调一遍"。
白名单外的工具即使参数看起来无害也不发 —— 工具面里有 rm/kill/发布这类动作，
自动扫等于拿生产做靶场。
"""

from __future__ import annotations

import argparse
import json
import os
import sys
import time
import urllib.error
import urllib.request
import uuid
from pathlib import Path
from typing import Any

REPORTS = Path(__file__).resolve().parent / "reports"
sys.path.insert(0, str(Path(__file__).resolve().parent))

import _watermark  # noqa: E402 —— 生成物注入唯一入口

DEFAULT_BASE = os.environ.get("IHUI_E2E_BASE", "http://127.0.0.1:8803")
DEFAULT_TOKEN_FILE = os.environ.get("IHUI_E2E_TOKEN_FILE", r"C:\IHUI-AI\tmp_e2e_stub\token.txt")

# 只读白名单：每条都必须能回答"它不会写盘、不会出网、不会改状态"。
# needsContext=True 的用例只验证"能调到"，失败不记成工具故障（它们依赖会话/环境状态）：
#   todo_read 要 __session_id（agent 链路自动注入），computer_* 要桌面依赖，
#   browser_close_tab 只有在多标签时才允许关闭。
READ_ONLY_CASES: list[dict[str, Any]] = [
    {"name": "get_tool_schema", "arguments": {"name": "read_file"}},
    {"name": "list_files", "arguments": {"path": "."}},
    {"name": "read_file", "arguments": {"path": "README.md"}},
    {"name": "search_codebase", "arguments": {"query": "tool_search", "max_results": 3}},
    {"name": "todo_read", "arguments": {}, "needsContext": True},
    {"name": "terminal_list", "arguments": {}},
    {"name": "browser_close_tab", "arguments": {}, "needsContext": True},
    {"name": "computer_active_window", "arguments": {}, "needsContext": True},
    {"name": "edu_my_bills", "arguments": {}},
    # 2026-12-06:教育读面一族。此前 5 条全 401，根因是 api 的默认拒绝闸只认
    # Authorization、把内部票调用挡在 handler 之前（详见交付报告同名小节）。
    # 这几条探针就是那道修复的常驻判据：api 重启后跑一次，200 即证明链路通。
    {"name": "edu_list_students", "arguments": {"pageSize": 1}},
    {"name": "edu_list_tuition_fees", "arguments": {"pageSize": 1}},
    {"name": "edu_list_fee_reminders", "arguments": {"pageSize": 1}},
    {"name": "edu_list_payment_records", "arguments": {"pageSize": 1}},
    {"name": "edu_list_refunds", "arguments": {"pageSize": 1}},
    {"name": "hr_my_payroll_periods", "arguments": {}},
    {"name": "list_publish_accounts", "arguments": {}},
    {"name": "list_scheduled_tasks", "arguments": {}},
    {"name": "context_recall", "arguments": {"query": "工具调用"}},
    {"name": "analyze_code", "arguments": {"code": "def add(a, b):\n    return a + b\n"}},
]


def _token() -> str:
    token = os.environ.get("IHUI_E2E_TOKEN", "").strip()
    if token:
        return token
    return Path(DEFAULT_TOKEN_FILE).read_text(encoding="utf-8").strip()


def _post(base: str, token: str, name: str, arguments: dict[str, Any]) -> dict[str, Any]:
    body = {"name": name, "arguments": arguments}
    req = urllib.request.Request(
        base.rstrip("/") + "/api/mcp/tools/call",
        data=json.dumps(body, ensure_ascii=False).encode("utf-8"),
        headers={"Authorization": f"Bearer {token}", "Content-Type": "application/json"},
        method="POST",
    )
    started = time.time()
    try:
        with urllib.request.urlopen(req, timeout=60) as resp:
            text = resp.read().decode("utf-8")
            status = resp.status
    except urllib.error.HTTPError as exc:
        text = exc.read().decode("utf-8", errors="replace")
        status = exc.code
    except Exception as exc:  # noqa: BLE001
        return {
            "tool": name,
            "http_status": None,
            "error": f"{type(exc).__name__}: {exc}",
            "elapsed_s": round(time.time() - started, 2),
            "ok": False,
        }
    elapsed = round(time.time() - started, 2)
    try:
        data = json.loads(text)
    except json.JSONDecodeError:
        data = {"_raw": text[:500]}
    return {
        "tool": name,
        "http_status": status,
        "elapsed_s": elapsed,
        "ok": bool(isinstance(data, dict) and data.get("ok") is True),
        "has_envelope": isinstance(data, dict) and "ok" in data,
        "keys": sorted(data.keys()) if isinstance(data, dict) else [],
        "error": (data.get("error") if isinstance(data, dict) else None) or None,
        "errorCode": (data.get("errorCode") if isinstance(data, dict) else None) or None,
        "preview": json.dumps(data, ensure_ascii=False)[:300],
    }


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--case", default="", help="只跑某个工具名")
    parser.add_argument("--json-out", default="")
    parser.add_argument("--md-out", default="")
    args = parser.parse_args()

    token = _token()
    base = DEFAULT_BASE
    cases = [c for c in READ_ONLY_CASES if not args.case or c["name"] == args.case]
    if not cases:
        print(f"[direct-probe] 没有匹配的工具: {args.case}")
        return 2

    rows: list[dict[str, Any]] = []
    for case in cases:
        row = _post(base, token, case["name"], case["arguments"])
        row["arguments"] = case["arguments"]
        row["needs_context"] = bool(case.get("needsContext"))
        # 依赖会话/桌面状态的用例：失败记成"不可判"，不算工具故障
        row["verdict"] = "ok" if row["ok"] else ("unjudged" if row["needs_context"] else "fail")
        rows.append(row)
        print(
            f"[direct-probe] {row['tool']}: {row['verdict']} envelope={row.get('has_envelope')} "
            f"http={row.get('http_status')} {row.get('elapsed_s')}s "
            f"{('ERR=' + str(row.get('error'))) if row.get('error') else ''}",
            flush=True,
        )
        time.sleep(0.5)

    judged = [r for r in rows if r["verdict"] != "unjudged"]
    ok_count = sum(1 for r in judged if r["ok"])
    envelope_count = sum(1 for r in rows if r.get("has_envelope"))
    report = {
        "schema": "ihui-tool-direct-probe/1",
        "generated_at": time.strftime("%Y-%m-%dT%H:%M:%S%z"),
        "base": base,
        "total": len(rows),
        "judged": len(judged),
        "ok": ok_count,
        "ok_rate": round(ok_count / len(judged), 4) if judged else 0.0,
        "unjudged": len(rows) - len(judged),
        "envelope_coverage": round(envelope_count / len(rows), 4),
        "rows": rows,
    }

    REPORTS.mkdir(parents=True, exist_ok=True)
    stamp = time.strftime("%Y%m%d-%H%M%S")
    json_path = Path(args.json_out) if args.json_out else REPORTS / f"tool-direct-probe-{stamp}.json"
    json_path.write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding="utf-8")
    if args.md_out:
        lines = [
            "# 直连工具探针（不经过模型）",
            "",
            f"- 生成时间：{report['generated_at']}",
            f"- 目标：{report['base']}",
            f"- 用例：{report['total']}，可判 {report['judged']}，成功 {report['ok']}（{report['ok_rate']:.1%}）",
            f"- 不可判（依赖会话/桌面状态）：{report['unjudged']}",
            f"- 带 ok 信封：{report['envelope_coverage']:.1%}",
            "",
            "| 工具 | 结论 | http | 耗时 | 错误 |",
            "|---|---|---:|---:|---|",
        ]
        for row in rows:
            mark = {"ok": "✅", "fail": "❌", "unjudged": "➖"}[row["verdict"]]
            lines.append(
                f"| {row['tool']} | {mark} {row['verdict']} | {row.get('http_status') or '-'} "
                f"| {row.get('elapsed_s')}s | {row.get('error') or '-'} |"
            )
        Path(args.md_out).write_text("\n".join(lines) + "\n", encoding="utf-8")
        _watermark.inject(args.md_out)

    print(
        json.dumps(
            {k: report[k] for k in ("total", "judged", "ok", "ok_rate", "unjudged", "envelope_coverage")},
            ensure_ascii=False,
        )
    )
    print(f"[direct-probe] {json_path}")
    return 0 if ok_count == len(judged) else 1


if __name__ == "__main__":
    raise SystemExit(main())
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
