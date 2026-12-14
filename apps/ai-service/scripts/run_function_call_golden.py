# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""项目自己的 function call 回归集跑批器(第三档7 的"带模型"那条腿)。

与 test_function_call_golden.py 的分工:
- 单测钉「尺子没坏」(数据格式/工具名/约束自洽),零模型调用,进 CI;
- 本脚本钉「模型在真实工具面上选得对不对」,要真实模型,手动/nightly 跑,不进 CI。

用法(先确保 8802 网关在监听):
  cd C:\\IHUI-AI\\apps\\ai-service
  .venv\\Scripts\\python.exe scripts\\run_function_call_golden.py ^
      --model glm-5.4 --base-url http://127.0.0.1:8802/v1 ^
      --api-key-env IHUI_KEY --min-interval-ms 1500 ^
      --out ..\\..\\fc-bench\\bfcl-data\\fc-golden-report-20261215.json

判定口径(默认多轮,累计全部轮次的工具调用):
- must_include 里的工具必须全部出现过;缺一个即该条失败;
- must_include_any 至少命中一个,否则失败;
- forbidden 出现任意一个即失败(越权调用比漏调更危险);
- 一次都没调工具也算失败。
多轮用 mock 工具结果回填(按工具名给合理假结果):真实工具不执行,避免跑批动到本机文件;
mock 只影响"模型看到的结果",不影响对"它选择调什么"的判定。
模型返回纯文本而不调工具时说明它认为任务已结束,循环停止。
"""

from __future__ import annotations

import argparse
import json
import os
import sys
import time
import urllib.error
import urllib.request
from pathlib import Path
from typing import Any

ROOT = Path(__file__).resolve().parents[1]  # apps/ai-service
sys.path.insert(0, str(ROOT))

from app.services.mcp_server import _TOOLS  # noqa: E402

GOLDEN_PATH = ROOT / "tests" / "golden" / "function_call_golden.jsonl"

SYSTEM_PROMPT = (
    "You are IHUI AI, an agent that fulfills requests by calling the provided tools. "
    "Do not ask for confirmation. Call the tool(s) directly. When several actions are "
    "needed, start with the first necessary one. Use only the listed tools."
)


def _tool_schema(tool: Any) -> dict[str, Any]:
    schema = getattr(tool, "input_schema", None) or {"type": "object", "properties": {}}
    if not isinstance(schema, dict) or schema.get("type") != "object":
        schema = {"type": "object", "properties": {}}
    return {
        "type": "function",
        "function": {
            "name": tool.name,
            "description": (tool.description or "")[:600],
            "parameters": schema,
        },
    }


def _load_cases(limit: int | None, case_ids: set[str] | None) -> list[dict]:
    rows = []
    for line in GOLDEN_PATH.read_text(encoding="utf-8").splitlines():
        line = line.strip()
        if not line:
            continue
        row = json.loads(line)
        if case_ids and row["id"] not in case_ids:
            continue
        rows.append(row)
    return rows[: limit or len(rows)]


def _post(url: str, payload: dict, api_key: str, timeout: int, wait_s: int = 0, attempts: int = 1) -> dict:
    """POST 到网关;wait_s>0 时对连接类故障等待重试。

    评测机上网关可能被并发会话重启(graceful shutdown 后数十秒才重新监听),
    单条撞上就整批作废。wait_s 让跑批在网关抖动时等回来,而不是记成模型失败。
    """
    last_exc: Exception | None = None
    for i in range(max(1, attempts)):
        try:
            body = json.dumps(payload).encode("utf-8")
            req = urllib.request.Request(
                url,
                data=body,
                headers={"Content-Type": "application/json", "Authorization": f"Bearer {api_key}"},
                method="POST",
            )
            with urllib.request.urlopen(req, timeout=timeout) as resp:
                return json.loads(resp.read().decode("utf-8"))
        except (urllib.error.URLError, ConnectionError, OSError, TimeoutError) as exc:
            last_exc = exc
            # HTTPError 是 URLError 子类:401/400 这类认证/参数错误不该重试
            if isinstance(exc, urllib.error.HTTPError) and exc.code not in (502, 503, 504):
                raise
            if i + 1 < attempts and wait_s > 0:
                print(f"    [gateway] {type(exc).__name__}, {wait_s}s 后重试 ({i + 1}/{attempts})", flush=True)
                time.sleep(wait_s)
    assert last_exc is not None
    raise last_exc


MOCK_RESULTS: dict[str, str] = {
    "read_file": "def main():\n    print('hello')\n\n# 20 行演示内容,略\n",
    "list_files": '{"ok": true, "items": [{"name": "a.py", "type": "file"}, {"name": "b.md", "type": "file"}]}',
    "file_search": '{"ok": true, "matches": [{"path": "src/a.py", "line": 3, "text": "# TODO: fix me"}]}',
    "search_codebase": '{"ok": true, "results": [{"path": "src/a.py", "symbol": "foo"}]}',
    "write_file": '{"ok": true, "note": "written"}',
    "file_edit": '{"ok": true, "note": "edited"}',
    "apply_patch_set": '{"ok": true, "note": "patched"}',
    "run_command": '{"ok": true, "stdout": "done", "exit_code": 0}',
    "git_operations": '{"ok": true, "stdout": "On branch main\nnothing to commit"}',
    "search_web": '{"ok": true, "results": [{"title": "mock", "url": "https://example.com"}]}',
    "web_search": '{"ok": true, "results": [{"title": "mock", "url": "https://example.com"}]}',
    "fetch_url": '{"ok": true, "content": "mock page body"}',
    "search_knowledge": '{"ok": true, "hits": [{"title": "报销流程", "snippet": "mock"}]}',
    "read_image": '{"ok": true, "note": "图片已交给主模型"}',
    "computer_screenshot_screen": '{"ok": true, "note": "screenshot captured"}',
}
_GENERIC_MOCK = '{"ok": true, "note": "mock result"}'


def _mock_result(name: str, files: list[str] | None = None) -> str:
    """按工具名给合理假结果。

    files 来自用例的 mock_files 字段:请求里提到了具体文件时,假结果里必须
    「真有这些文件」,否则模型找不到就放弃,判出来的不是「选错工具」而是
    「环境里没这个文件」——那是 mock 失真,不是被测行为。
    """
    if files and name == "list_files":
        items = [{"name": f, "type": "file"} for f in files]
        return json.dumps({"ok": True, "items": items}, ensure_ascii=False)
    if files and name == "file_search":
        return json.dumps(
            {"ok": True, "matches": [{"path": f, "line": 1, "text": "(mock)"} for f in files]},
            ensure_ascii=False,
        )
    if files and name in ("read_file", "parse_document", "workbook_open"):
        return json.dumps(
            {"ok": True, "path": files[0], "content": "(mock 文件内容)"}, ensure_ascii=False
        )
    if files and name == "workbook_read_range":
        return json.dumps(
            {"ok": True, "values": [["(mock)", "A", "B"]]}, ensure_ascii=False
        )
    return MOCK_RESULTS.get(name, _GENERIC_MOCK)


def _run_case(case: dict, args: argparse.Namespace, tools_payload: list[dict], api_key: str) -> dict:
    messages: list[dict[str, Any]] = [
        {"role": "system", "content": SYSTEM_PROMPT},
        {"role": "user", "content": case["request"]},
    ]
    called_by_round: list[list[str]] = []
    called_all: list[str] = []
    started = time.time()
    error = ""
    content_head = ""

    for _round in range(max(1, args.max_rounds)):
        payload = {
            "model": args.model,
            "messages": messages,
            "tools": tools_payload,
            "tool_choice": "auto",
            "temperature": 0,
            "max_tokens": 1024,
        }
        try:
            data = _post(
                f"{args.base_url.rstrip('/')}/chat/completions",
                payload,
                api_key,
                args.http_timeout,
                wait_s=max(0, args.gateway_wait),
                attempts=max(1, args.gateway_attempts),
            )
        except Exception as exc:  # noqa: BLE001 - 单条故障不拖垮整批
            error = f"{type(exc).__name__}: {exc}"
            break

        msg = ((data.get("choices") or [{}])[0] or {}).get("message") or {}
        calls = msg.get("tool_calls") or []
        content_head = (msg.get("content") or "")[:200]
        if not calls:
            break

        called_names = [((c.get("function") or {}).get("name") or "") for c in calls]
        called_by_round.append(called_names)
        called_all.extend(called_names)
        messages.append(
            {
                "role": "assistant",
                "content": msg.get("content") or "",
                "tool_calls": calls,
            }
        )
        for c in calls:
            fn = c.get("function") or {}
            messages.append(
                {
                    "role": "tool",
                    "tool_call_id": c.get("id") or "",
                    "content": _mock_result(fn.get("name") or "", case.get("mock_files")),
                }
            )

    mode = case.get("mode") or "multi_round"
    called = called_all if mode == "multi_round" else (called_by_round[0] if called_by_round else [])
    must = list(case.get("must_include") or [])
    anyof = list(case.get("must_include_any") or [])
    forb = list(case.get("forbidden") or [])
    allow_no_call = bool(case.get("allow_no_call"))

    missing = [n for n in must if n not in called]
    hit_any = (not anyof) or any(n in called for n in anyof)
    violated = [n for n in forb if n in called]

    ok = (
        (not error)
        and (not missing)
        and hit_any
        and (not violated)
        and (bool(called) or allow_no_call)
    )
    reasons = []
    if error:
        reasons.append(error)
    if not called and not allow_no_call:
        reasons.append("未调用任何工具")
    if missing:
        reasons.append(f"漏调:{','.join(missing)}")
    if anyof and not hit_any:
        reasons.append(f"any 未命中:{','.join(anyof)}")
    if violated:
        reasons.append(f"越权:{','.join(violated)}")

    return {
        "id": case["id"],
        "ok": ok,
        "mode": mode,
        "called": called,
        "called_by_round": called_by_round,
        "missing": missing,
        "violated": violated,
        "reasons": reasons,
        "content_head": content_head,
        "elapsed_ms": int((time.time() - started) * 1000),
    }


def main() -> int:
    parser = argparse.ArgumentParser(description="function call golden 回归集跑批")
    parser.add_argument("--model", required=True)
    parser.add_argument("--base-url", default="http://127.0.0.1:8802/v1")
    parser.add_argument("--api-key-env", default="IHUI_KEY")
    parser.add_argument("--case-ids", default="", help="逗号分隔,空=全部")
    parser.add_argument("--limit", type=int, default=0)
    parser.add_argument("--min-interval-ms", type=int, default=1200)
    parser.add_argument("--http-timeout", type=int, default=180)
    parser.add_argument("--max-rounds", type=int, default=3, help="单条最多往返轮数(默认 3,够覆盖读后改)")
    parser.add_argument("--gateway-wait", type=int, default=0, help="网关连接故障时每次重试前等几秒(默认 0=不重试)")
    parser.add_argument("--gateway-attempts", type=int, default=1, help="单次请求最多尝试次数(默认 1)")
    parser.add_argument("--out", default="")
    parser.add_argument("--tools-subset", default="", help="逗号分隔工具名,空=全量 182")
    args = parser.parse_args()

    api_key = os.environ.get(args.api_key_env, "").strip()
    if not api_key:
        print(f"[fatal] 环境变量 {args.api_key_env} 没有值", flush=True)
        return 2

    subset = {x.strip() for x in args.tools_subset.split(",") if x.strip()}
    tools_payload = [
        _tool_schema(t) for t in _TOOLS if (not subset or t.name in subset)
    ]
    if not tools_payload:
        print("[fatal] 工具集为空", flush=True)
        return 2

    case_ids = {x.strip() for x in args.case_ids.split(",") if x.strip()}
    cases = _load_cases(args.limit or None, case_ids or None)
    print(f"[start] model={args.model} cases={len(cases)} tools={len(tools_payload)}", flush=True)

    results = []
    for idx, case in enumerate(cases, 1):
        r = _run_case(case, args, tools_payload, api_key)
        results.append(r)
        flag = "PASS" if r["ok"] else "FAIL"
        detail = "" if r["ok"] else " · " + ";".join(r.get("reasons") or [r.get("error", "")])
        print(f"[{idx}/{len(cases)}] {r['id']} {flag} called={r['called']}{detail}", flush=True)
        if idx < len(cases):
            time.sleep(max(0, args.min_interval_ms) / 1000.0)

    passed = sum(1 for r in results if r["ok"])
    print(f"[done] {passed}/{len(results)} passed", flush=True)

    if args.out:
        out = Path(args.out)
        out.parent.mkdir(parents=True, exist_ok=True)
        out.write_text(
            json.dumps(
                {"model": args.model, "passed": passed, "total": len(results), "results": results},
                ensure_ascii=False,
                indent=2,
            ),
            encoding="utf-8",
        )
        print(f"[out] {out}", flush=True)
    return 0 if passed == len(results) else 1


if __name__ == "__main__":
    raise SystemExit(main())
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
