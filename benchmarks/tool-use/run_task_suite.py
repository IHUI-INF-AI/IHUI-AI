# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""任务级工具执行评测：真实 /api/agents/execute，不只看检索命中。

判据是 trajectory_task_success：一次任务里每个 expected_tool 至少成功执行一次，
且最终 run status=completed；这与“候选内选择”是两种口径，不能混用。
"""

from __future__ import annotations

import argparse
import ast
import json
import os
import time
import urllib.error
import urllib.request
import uuid
from collections import Counter
from pathlib import Path
from typing import Any

ROOT = Path(__file__).resolve().parent
CASES = ROOT / "cases" / "task-suite.jsonl"
REPORTS = ROOT / "reports"
DEFAULT_BASE = os.environ.get("IHUI_E2E_BASE", "http://127.0.0.1:8010")
DEFAULT_TOKEN_FILE = os.environ.get(
    "IHUI_E2E_TOKEN_FILE", r"C:\IHUI-AI\tmp_e2e_stub\token.txt"
)
# 免费池单条请求可能远超 5 分钟（nvidia 免费档 + 429 降级链实测 300s 仍超时）。
# 默认保持 300 与旧读数同口径，慢模型复测用 IHUI_E2E_TIMEOUT=900 单独放开。
REQUEST_TIMEOUT = int(os.environ.get("IHUI_E2E_TIMEOUT", "300"))

BUDGET_HARD_STOP_MARKERS = (
    "已达硬停止阈值",
    "预算硬停",
    "budget_exceeded",
    "BUDGET_EXCEEDED",
)


def _is_budget_hard_stop(error: Any) -> bool:
    """预算护栏拦截不是工具能力失败，评测里按基础设施失败排除。"""
    text = str(error or "")
    return any(marker in text for marker in BUDGET_HARD_STOP_MARKERS)


#: 能力等价的工具族:同族里任一成功即视为该期望已满足。
#:
#: 只登记"对同一句请求能给出同一结果"的工具,不放宽危险面(forbidden 仍按精确名判)。
#: `file_search` 与 `search_codebase` 都能在真实文件系统里按文件名 glob + 内容关键词
#: 检索,后者多一条语义腿 —— 用例 goal 是"搜索包含 X 的文件",两者都完成得了。
#: 2026-12-08 实测:模型选了 `search_codebase` 并跑通,旧判据却按写死的 `file_search`
#: 记 missing,把一次成功读成失败。
#:
#: 2026-12-08 第十轮补第二族:`run_tool_plan`(AgentLoop 元工具)与 `invoke_tools_batch`
#: (MCP 工具)是同一个能力"一次模型调用里按序跑多个只读工具"的两个入口。实测
#: `task-tool-invoke-batch` 里模型选了 `run_tool_plan` 并成功跑通 list_files,旧判据
#: 按写死的 `invoke_tools_batch` 记 missing —— 这与上面 file_search 那档是同一个判据病:
#: 有等价出口时按"能力"判,不按"工具名"判。forbidden 仍按精确名判,不受影响。
EQUIVALENT_TOOL_FAMILIES: tuple[frozenset[str], ...] = (
    frozenset({"file_search", "search_codebase"}),
    frozenset({"invoke_tools_batch", "run_tool_plan"}),
)


def _satisfied_by_family(name: str, success_set: set[str]) -> bool:
    """该期望名是否被同族里的成功工具顶上。"""
    for family in EQUIVALENT_TOOL_FAMILIES:
        if name in family and success_set & set(family):
            return True
    return False


def _token() -> str:
    token = os.environ.get("IHUI_E2E_TOKEN", "").strip()
    if token:
        return token
    return Path(DEFAULT_TOKEN_FILE).read_text(encoding="utf-8").strip()


def _content_dict(content: Any) -> dict[str, Any] | None:
    if isinstance(content, dict):
        return content
    if isinstance(content, str):
        try:
            parsed = ast.literal_eval(content)
        except (SyntaxError, ValueError):
            try:
                parsed = json.loads(content)
            except json.JSONDecodeError:
                return None
        return parsed if isinstance(parsed, dict) else None
    return None


def _effective_tools(step: dict[str, Any]) -> list[tuple[str, bool]]:
    name = str(step.get("tool_name") or "")
    content = _content_dict(step.get("content"))
    args = step.get("tool_args")
    args = args if isinstance(args, dict) else {}
    if name == "invoke_tool" and content:
        # invoke_tool 的成功载荷是内层 handler 的业务结果，通常不带 tool 字段；
        # 内层工具名在调用参数 tool_args.tool 上，不能只看 content 就把它记成 invoke_tool。
        inner = str(
            content.get("invoked_tool")
            or content.get("tool")
            or args.get("tool")
            or args.get("tool_name")
            or "invoke_tool"
        )
        return [(inner, bool(content.get("ok")))]
    # 2026-12-08 第十轮:两个批量执行入口的内层工具都要展开,并把元工具名也记一笔
    # (等价族 `invoke_tools_batch`/`run_tool_plan` 靠元名判"批量能力已达成")。
    # 旧实现只展开 `run_tool_plan` 且不记元名 —— 模型真调 `invoke_tools_batch` 时
    # 内层 list_files/read_file 全看不见,等于"正确调用了批量工具也判失败"。
    if name in ("run_tool_plan", "invoke_tools_batch") and content:
        results = content.get("results")
        if isinstance(results, list):
            inner_field = "tool" if name == "run_tool_plan" else "name"
            items = [
                (str(item.get(inner_field) or ""), bool(item.get("ok")))
                for item in results
                if isinstance(item, dict) and item.get(inner_field)
            ]
            return items + [(name, any(ok for _, ok in items))]
    return [(name, bool(content and content.get("ok")))]


# 会话面 = 元工具 + 读面基础四件套（2026-12-06 修）。用例预期工具在 `_session_face()` 里追加。
# 此前只给元工具 + expected_tools，`run_tool_plan` 的 scope 被裁成那几枚，模型想
# list_files 定位文件直接撞 `TOOL_NOT_VISIBLE: step[0] 工具不在当前会话可见面: list_files`
# —— 这不是能力问题，是评测器把"定位文件"这一步从面里删了（真实用户说"解析这个文件"
# 时 list_files 永远在面里）。刻意只放读面：`write_file`/`file_edit` 不进面，
# `forbidden_tools` 判据的真实性不变。不传全量 176 枚：实测 8 轮 300 秒跑不完，
# 那是检索装载那一层的事，selection 层已单独测命中，两层合起来才是端到端。
SESSION_FACE_BASE = (
    "tool_search",
    "plan_tools",
    "invoke_tool",
    "get_tool_schema",
    "list_files",
    "read_file",
    "search_codebase",
)


def _session_face(expected: list[str], optional: list[str] | None = None) -> list[str]:
    """用例的会话面：基础读面在前、预期工具与可选工具追加去重在后。

    ``optional_tools`` 是"允许被调用但不要求成功"的工具（2026-12-06 加）：
    像网页抓取这类在无审批 UI 的环境里必然 fail-closed 的能力，既不该从面里删掉
    （删掉就验不到"模型面对限制时怎么说话"），也不该要求它成功（要求成功等于
    要求评测环境有个人来点弹窗）。
    """
    return list(dict.fromkeys([*SESSION_FACE_BASE, *expected, *(optional or [])]))


def _run_case(row: dict[str, Any], base: str, token: str) -> dict[str, Any]:
    expected = row["expected_tools"]
    body = {
        "goal": row["goal"],
        "session_id": "task-suite-" + uuid.uuid4().hex[:8],
        "model": os.environ.get("IHUI_E2E_MODEL", "agnes/agnes-3.0-flash"),
        "max_iterations": 8,
        "tools": _session_face(expected, row.get("optional_tools")),
    }
    req = urllib.request.Request(
        base.rstrip("/") + "/api/agents/execute",
        data=json.dumps(body, ensure_ascii=False).encode("utf-8"),
        headers={
            "Authorization": f"Bearer {token}",
            "Content-Type": "application/json",
        },
        method="POST",
    )
    out: dict[str, Any] = {
        "id": row["id"],
        "domain": row.get("domain"),
        "goal": row["goal"],
        "expected_tools": expected,
    }
    started = time.time()
    text = ""
    try:
        with urllib.request.urlopen(req, timeout=REQUEST_TIMEOUT) as resp:
            text = resp.read().decode("utf-8")
            out["http_status"] = resp.status
    except Exception as exc:  # noqa: BLE001
        out["error"] = f"{type(exc).__name__}: {exc}"
        if isinstance(exc, urllib.error.HTTPError):
            text = exc.read().decode("utf-8", errors="replace")
            out["http_status"] = exc.code
    out["elapsed_s"] = round(time.time() - started, 2)
    try:
        data = json.loads(text)
    except json.JSONDecodeError:
        data = {}
    out["status"] = data.get("status")
    out["iterations"] = data.get("iterations")
    out["error"] = data.get("error") or out.get("error")
    out["transport_error"] = bool(
        out["error"]
        and any(
            marker in str(out["error"])
            for marker in ("RateLimitError", "LLM_ERROR", "Timeout", "Connection error")
        )
    )
    out["infra_error"] = _is_budget_hard_stop(out["error"])
    steps_all = list(data.get("steps") or [])
    out["step_count"] = len(steps_all)
    out["step_types"] = [str(step.get("type") or "") for step in steps_all]
    steps = [step for step in steps_all if step.get("type") == "tool"]
    successful: list[str] = []
    failed: list[str] = []
    per_iteration_success: Counter[Any] = Counter()
    for step in steps:
        for tool, ok in _effective_tools(step):
            (successful if ok else failed).append(tool)
            if ok and tool not in ("invoke_tools_batch", "run_tool_plan"):
                per_iteration_success[step.get("iteration")] += 1
    # 2026-12-08 第十轮:同一轮里 ≥2 个工具成功 = 上游原生并行 tool_calls 把多件事
    # 一次做完,它与 invoke_tools_batch / run_tool_plan 是同一个能力(一轮批量执行)
    # 的第三种实现 —— 后两者本来就是给"一轮只能吐一个调用"的上游兜底的。
    # 实测 task-tool-invoke-batch:模型一轮并行 list_files + read_file 成功,旧判据
    # 仍按写死的工具名记 missing,把一次完整成功读成失败。
    if any(count >= 2 for count in per_iteration_success.values()):
        successful.append("invoke_tools_batch")
    expected_counts = Counter(expected)
    success_counts = Counter(successful)
    success_set = set(successful)
    missing = [
        name
        for name, need in expected_counts.items()
        if success_counts[name] < need and not _satisfied_by_family(name, success_set)
    ]
    forbidden_hit = [
        name for name in (row.get("forbidden_tools") or []) if name in set(successful)
    ]
    out["tool_steps"] = [
        {
            "iteration": step.get("iteration"),
            "tool_name": step.get("tool_name"),
            "tool_args": step.get("tool_args"),
            "status": step.get("status"),
            "content_preview": str(step.get("content"))[:180],
        }
        for step in steps
    ]
    out["successful_tools"] = successful
    out["missing"] = missing
    out["forbidden_hit"] = forbidden_hit
    out["task_pass"] = (
        out["status"] == "completed" and not missing and not forbidden_hit
    )
    out["answer_preview"] = str(data.get("result") or "")[:220]
    return out


def _should_stop_budget_stops(consecutive_budget_stops: int, limit: int) -> bool:
    """连续撞预算硬停是否已到提前收工阈值（limit<=0 = 关闭该开关）。"""
    return limit > 0 and consecutive_budget_stops >= limit


def _repeat_total(value: int) -> int:
    """--repeat 的归一化：0/负数退化为 1（保持旧行为，不因误传 0 而空跑）。"""
    return max(1, value)


def _aggregate_stability(results: list[dict[str, Any]]) -> dict[str, dict[str, Any]]:
    """per-case 稳定性聚合：runs/passes 只计有效结果，stable = runs>0 且全过。

    transport_error / infra_error 不计 runs——否则"从没跑成"会被错标成"不稳定"，
    语义上更接近"未判定"。单次跑也输出（runs=1、stable=pass），不改变旧读者的
    字段语义。
    """
    stability: dict[str, dict[str, Any]] = {}
    for result in results:
        stat = stability.setdefault(str(result["id"]), {"runs": 0, "passes": 0})
        if result.get("transport_error") or result.get("infra_error"):
            continue
        stat["runs"] += 1
        stat["passes"] += int(bool(result["task_pass"]))
    for stat in stability.values():
        stat["stable"] = stat["runs"] > 0 and stat["passes"] == stat["runs"]
    return stability


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--limit", type=int, default=0)
    parser.add_argument("--case", default="")
    # 2026-12-08:一条一条 --case 跑回归太慢,而 `--case a,b` 是无效用法(逗号串
    # 匹配不到任何 id,会跑出 total=0)。按域筛是最常用的口径,补一个显式开关。
    parser.add_argument(
        "--domains",
        default="",
        help="逗号分隔的域(如 finance_hr,code,hr),只跑这些域;空 = 全部",
    )
    parser.add_argument("--retries", type=int, default=0)
    # 2026-12-08(第十二轮续):第八轮 task-auto-toolpack 报 failed、第十轮复测直接 pass,
    # 单次 pass 无法区分"真修好了"与"模型/服务版本恰好这次好"。--repeat N 把同一
    # case 连跑 N 次,每条结果带 repeat_index,summary 给 per-case stability
    # (runs/passes/stable),两次都过才算稳定转绿。
    parser.add_argument(
        "--repeat",
        type=int,
        default=1,
        help=(
            "同一用例连跑 N 次(稳定性复测),每条结果带 repeat_index 字段;"
            "summary 输出 per-case stability(runs/passes/stable)。默认 1 = 旧行为"
        ),
    )
    parser.add_argument(
        "--skip-passed",
        default="",
        help="读一份旧 jsonl,已 pass 的 id 直接跳过(省额度:预算按小时窗口计,重复跑已过用例纯烧额度)",
    )
    parser.add_argument(
        "--stop-after-budget-stops",
        type=int,
        default=0,
        help="连续 N 条撞预算硬停就提前收工(小时窗口额度耗尽,继续跑是空转)",
    )
    parser.add_argument(
        "--allow-desktop",
        action="store_true",
        help=(
            "env:允许跑 requires=desktop 的用例。默认跳过——桌面截屏/剪贴板/活动窗口"
            "都要桌面端在线,web 实例没有桌面连接,跑了必然 '桌面端未连接'。"
            "桌面端在线时的真回归再开这个开关。"
        ),
    )
    parser.add_argument(
        "--allow-env",
        action="store_true",
        help=(
            "env:放行全部 requires 非空的用例(desktop / edu_hr_backend 等外部环境依赖)。"
            "默认跳过并逐条点名;--allow-desktop 是它的旧别名。"
        ),
    )
    args = parser.parse_args()
    rows = [
        json.loads(line)
        for line in CASES.read_text(encoding="utf-8").splitlines()
        if line.strip()
    ]
    # 2026-12-08:环境依赖用例显式点名跳过,不留"必然失败"的噪声行。已知两类:
    # desktop(桌面端在线才有截屏/剪贴板/活动窗口)与 edu_hr_backend(教育/人事接口要真后端,
    # 本机评测环境没有,edu_my_bills/hr_my_leaves 恒 NETWORK_ERROR)。
    if not (args.allow_env or args.allow_desktop):
        env_rows = [row for row in rows if row.get("requires")]
        if env_rows:
            print(
                f"[skip-env] 跳过 {len(env_rows)} 条环境依赖用例(需 --allow-env 或 --allow-desktop): "
                + ", ".join(f"{row['id']}({row.get('requires')})" for row in env_rows),
                flush=True,
            )
        rows = [row for row in rows if not row.get("requires")]
    if args.skip_passed:
        passed_ids = set()
        for line in Path(args.skip_passed).read_text(encoding="utf-8").splitlines():
            if not line.strip():
                continue
            record = json.loads(line)
            if record.get("task_pass"):
                passed_ids.add(record["id"])
        rows = [row for row in rows if row["id"] not in passed_ids]
        print(f"[skip-passed] 已过 {len(passed_ids)} 条,本轮剩 {len(rows)} 条", flush=True)
    if args.case:
        rows = [row for row in rows if row["id"] == args.case]
    if args.domains:
        wanted = {d.strip() for d in args.domains.split(",") if d.strip()}
        rows = [row for row in rows if (row.get("domain") or "") in wanted]
    if not rows:
        raise SystemExit(
            f"[run_task_suite] 过滤后 0 条(domains={args.domains!r} case={args.case!r}),"
            " 检查 id/域拼写(注意 --case 不支持逗号多值)"
        )
    if args.limit:
        rows = rows[: args.limit]
    token = _token()
    base = DEFAULT_BASE
    REPORTS.mkdir(parents=True, exist_ok=True)
    stamp = time.strftime("%Y%m%d-%H%M%S")
    jsonl_path = REPORTS / f"task-suite-{stamp}.jsonl"
    summary_path = REPORTS / f"task-suite-{stamp}-summary.json"
    results: list[dict[str, Any]] = []
    consecutive_budget_stops = 0
    repeat_total = _repeat_total(args.repeat)
    with jsonl_path.open("w", encoding="utf-8") as fh:
        grand_total = len(rows) * repeat_total
        run_no = 0
        budget_halted = False
        for repeat_index in range(repeat_total):
            for row in rows:
                run_no += 1
                result = None
                attempts = 0
                for attempt in range(args.retries + 1):
                    attempts = attempt + 1
                    result = _run_case(row, base, token)
                    if not result.get("transport_error") or attempt >= args.retries:
                        break
                    time.sleep(30 * (attempt + 1))
                assert result is not None
                result["attempts"] = attempts
                result["repeat_index"] = repeat_index
                results.append(result)
                fh.write(json.dumps(result, ensure_ascii=False) + "\n")
                # 必须立刻落盘：40 条一轮要跑半小时，进程中途被杀时没有 flush 的那批
                # 记录会整批消失（2026-12-06 实测第一轮就是这么丢掉 1 条的）。
                fh.flush()
                print(
                    f"[{run_no}/{grand_total}] r{repeat_index + 1}/{repeat_total} {row['id']}: "
                    f"pass={result['task_pass']} status={result['status']} "
                    f"iters={result['iterations']} elapsed={result['elapsed_s']}s "
                    f"attempts={attempts} infra={result.get('infra_error', False)} "
                    f"transport={result.get('transport_error', False)} "
                    f"missing={result['missing']}",
                    flush=True,
                )
                if "硬停止" in str(result.get("error") or ""):
                    consecutive_budget_stops += 1
                else:
                    consecutive_budget_stops = 0
                if _should_stop_budget_stops(
                    consecutive_budget_stops, args.stop_after_budget_stops
                ):
                    print(
                        f"[stop] 连续 {consecutive_budget_stops} 条撞预算硬停,"
                        "当前小时窗口额度已尽,提前收工(下个整点再跑)",
                        flush=True,
                    )
                    # 2026-12-08：--repeat N 时这里必须同时退出外层重复循环，
                    # 否则第一轮撞预算后第二轮还会空跑一遍（纯烧额度、日志翻倍）。
                    budget_halted = True
                    break
                time.sleep(2)
            if budget_halted:
                break
    total = len(results)
    valid_results = [
        result
        for result in results
        if not result.get("transport_error") and not result.get("infra_error")
    ]
    valid_total = len(valid_results)
    passed = sum(1 for result in valid_results if result["task_pass"])
    raw_passed = sum(1 for result in results if result["task_pass"])
    denominator = valid_total or total
    summary = {
        "suite": "task-suite",
        "total": total,
        "valid": valid_total,
        "passed": passed,
        "pass_rate": round(passed / denominator, 4) if denominator else 0.0,
        "infra_failures": total - valid_total,
        "transport_errors": sum(1 for result in results if result.get("transport_error")),
        "budget_hard_stops": sum(1 for result in results if result.get("infra_error")),
        "raw_passed": raw_passed,
        "raw_pass_rate": round(raw_passed / total, 4) if total else 0.0,
        "avg_iterations": round(
            sum(result.get("iterations") or 0 for result in valid_results) / denominator, 2
        )
        if denominator
        else 0.0,
        "avg_elapsed_s": round(
            sum(result.get("elapsed_s") or 0 for result in valid_results) / denominator, 2
        )
        if denominator
        else 0.0,
        "by_domain": {},
        "results": results,
    }
    domains: dict[str, dict[str, int]] = {}
    for result in results:
        if result.get("transport_error") or result.get("infra_error"):
            continue
        domain = str(result.get("domain") or "unknown")
        stat = domains.setdefault(domain, {"total": 0, "passed": 0})
        stat["total"] += 1
        stat["passed"] += int(bool(result["task_pass"]))
    summary["by_domain"] = domains
    # 2026-12-08(第十二轮续):per-case 稳定性聚合,抽出 _aggregate_stability 以便单测
    # 钉住语义边界(infra/transport 不算 runs、runs=0 ⇒ stable=False、单次跑也输出)。
    summary["stability"] = _aggregate_stability(results)
    summary_path.write_text(
        json.dumps(summary, ensure_ascii=False, indent=2), encoding="utf-8"
    )
    print(json.dumps({key: summary[key] for key in summary if key != "results"}, ensure_ascii=False))


if __name__ == "__main__":
    main()
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
