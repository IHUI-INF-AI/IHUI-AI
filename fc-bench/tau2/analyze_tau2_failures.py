# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""τ²-bench 结果失败归因分析器（只读离线，不连模型/网关）。

做什么
------
把官方 results.json 里每一条模拟的「实际工具调用」跟官方任务定义
`evaluation_criteria.actions` 对照，并按官方 reward_info（action_checks /
env_assertions / nl_assertions）给失败题分类，输出可复现的 Markdown 摘要与 JSON。

口径
----
- 期望动作只取 `requestor == "assistant"` 的（telecom 里 requestor=user 的动作由
  用户模拟器执行，不算 agent 该调用的工具）；
- 写/读工具优先认 action_checks 的 `tool_type`，未知工具按名字前缀启发式判断；
- 参数按「期望键值 ⊆ 实际键值」匹配（字符串不区分大小写），未匹配到的实际调用
  记为多余调用；
- 结论只描述日志可观测事实；用户模拟器与 agent 是同一零成本模型时，失败可能来自
  两者中的任意一方，报告里必须分开看。

用法
----
python fc-bench/tau2/analyze_tau2_failures.py \
  --tau2-src C:/IHUI-AI/.DevEnv/Temp/tau2-bench-src \
  --result airline=C:/IHUI-AI/.DevEnv/Temp/tau2-runs/en-150-airline/en-airline/results.json \
  --result retail=C:/IHUI-AI/.DevEnv/Temp/tau2-runs/en-150-retail/en-retail/results.json \
  --result telecom=C:/IHUI-AI/.DevEnv/Temp/tau2-runs/en-150-telecom/en-telecom/results.json
"""

from __future__ import annotations

import argparse
import json
import statistics
from pathlib import Path

READ_PREFIXES = (
    "get_",
    "list_",
    "search_",
    "find_",
    "calculate",
    "check_",
    "query_",
    "read_",
    "lookup_",
    "assert_",
)

CATEGORY_PASS = "PASS 通过"
CATEGORY_A = "A 该做的写操作没调用"
CATEGORY_B = "B 写操作调了但参数/次数不符"
CATEGORY_C = "C 多做了期望清单外的写操作"
CATEGORY_D = "D 助手侧非写期望动作未满足（如转人工）"
CATEGORY_E = "E 用户侧动作未执行（user requestor）"
CATEGORY_F = "F 终态达标但沟通/断言未过"
CATEGORY_G = "G 期望动作全命中但环境终态仍不符"


def is_write_name(name: str, known: dict[str, str]) -> bool:
    """判断工具是否写操作：已知 tool_type 优先，未知按名字前缀启发式。"""
    if name == "transfer_to_human_agents":
        return False
    if name in known:
        return known[name] == "write"
    return not name.startswith(READ_PREFIXES)


def args_match(expected: object, actual: object) -> bool:
    """期望参数是实际参数的子集（期望里没写的键不约束）。"""
    if not isinstance(expected, dict) or not isinstance(actual, dict):
        return expected == actual
    for key, want in expected.items():
        if key not in actual:
            return False
        got = actual[key]
        if isinstance(want, (str, int, float, bool)) or want is None:
            if got != want and str(got).strip().lower() != str(want).strip().lower():
                return False
        elif got != want:
            return False
    return True


def load_tasks(tau2_src: Path, domain: str) -> dict[str, dict]:
    """读上游任务定义：<tau2_src>/data/tau2/domains/<domain>/tasks.json。"""
    path = tau2_src / "data" / "tau2" / "domains" / domain / "tasks.json"
    data = json.loads(path.read_text(encoding="utf-8"))
    return {str(t["id"]): t for t in data}


def collect_tool_calls(sim: dict) -> list[dict]:
    """按顺序收集 assistant 的全部工具调用。"""
    calls = []
    for msg in sim.get("messages") or []:
        if msg.get("role") != "assistant":
            continue
        for tc in msg.get("tool_calls") or []:
            calls.append({"name": tc.get("name"), "arguments": tc.get("arguments") or {}})
    return calls


def _last_user_text(sim: dict) -> str:
    users = [m for m in sim.get("messages") or [] if m.get("role") == "user"]
    return (users[-1].get("content") or "") if users else ""


def _ends_with(sim: dict) -> str:
    text = _last_user_text(sim)
    if "###TRANSFER###" in text:
        return "TRANSFER"
    if "###STOP###" in text:
        return "STOP"
    return "OTHER"


def _known_tool_types(reward_info: dict) -> dict[str, str]:
    known: dict[str, str] = {}
    for check in reward_info.get("action_checks") or []:
        name = (check.get("action") or {}).get("name")
        tool_type = check.get("tool_type")
        if name and tool_type:
            known[name] = tool_type
    return known


def analyze_simulation(domain: str, sim: dict, task: dict) -> dict:
    """单条模拟的客观统计（纯函数，不读盘）。"""
    reward_info = sim.get("reward_info") or {}
    reward = float(reward_info.get("reward") or 0)
    criteria = task.get("evaluation_criteria") or {}
    all_actions = criteria.get("actions") or []
    expected = [
        a for a in all_actions if (a.get("requestor") or "assistant") == "assistant"
    ]
    action_checks = reward_info.get("action_checks") or []
    known = _known_tool_types(reward_info)
    called = collect_tool_calls(sim)
    called_names = [c["name"] for c in called]

    used = [False] * len(called)
    missing = []
    for exp in expected:
        matched = False
        for i, call in enumerate(called):
            if used[i] or call["name"] != exp.get("name"):
                continue
            if args_match(exp.get("arguments") or {}, call["arguments"]):
                used[i] = True
                matched = True
                break
        if not matched:
            missing.append(exp)
    extra = [call for i, call in enumerate(called) if not used[i]]

    expected_writes = [
        a for a in expected if is_write_name(a.get("name", ""), known)
    ]
    missing_writes = [a for a in missing if is_write_name(a.get("name", ""), known)]
    missing_write_absent = [
        a.get("name") for a in missing_writes if a.get("name") not in called_names
    ]
    missing_write_mismatch = [
        a.get("name") for a in missing_writes if a.get("name") in called_names
    ]
    extra_writes = [c for c in extra if is_write_name(c["name"], known)]
    tool_errors = [
        m
        for m in sim.get("messages") or []
        if m.get("role") == "tool"
        and (m.get("error") or m.get("execution_status") not in (None, "executed"))
    ]

    failed_actions = []
    for check in action_checks:
        if check.get("action_reward", 1) < 1:
            action = check.get("action") or {}
            failed_actions.append(
                {
                    "requestor": action.get("requestor") or "assistant",
                    "name": action.get("name"),
                }
            )
    env_failed = []
    for check in reward_info.get("env_assertions") or []:
        if not check.get("met"):
            assertion = check.get("env_assertion") or {}
            env_failed.append(
                {
                    "env_type": assertion.get("env_type"),
                    "func_name": assertion.get("func_name"),
                }
            )
    nl_failed = [
        a.get("nl_assertion")
        for a in reward_info.get("nl_assertions") or []
        if a.get("met") is False
    ]
    breakdown = reward_info.get("reward_breakdown") or {}
    state_ok = all(
        breakdown.get(key, 1) >= 1 for key in ("DB", "ENV_ASSERTION") if key in breakdown
    )
    row = {
        "domain": domain,
        "task_id": str(sim.get("task_id")),
        "reward": reward,
        "ends_with": _ends_with(sim),
        "n_calls": len(called),
        "n_expected": len(expected),
        "n_expected_write": len(expected_writes),
        "missing_names": [a.get("name") for a in missing],
        "extra_names": [c["name"] for c in extra],
        "missing_write_absent": missing_write_absent,
        "missing_write_mismatch": missing_write_mismatch,
        "extra_write_names": [c["name"] for c in extra_writes],
        "n_transfer": called_names.count("transfer_to_human_agents"),
        "n_tool_errors": len(tool_errors),
        "failed_actions": failed_actions,
        "env_failed": env_failed,
        "nl_failed": nl_failed,
        "state_ok": state_ok,
        "breakdown": breakdown,
        "n_messages": len(sim.get("messages") or []),
    }
    row["category"] = classify_failure(row)
    return row


def classify_failure(row: dict) -> str:
    """按主因给单条模拟归类（只用于汇总，明细仍看原始字段）。"""
    if row["reward"] >= 1:
        return CATEGORY_PASS
    if row["missing_write_absent"]:
        return CATEGORY_A
    if row["missing_write_mismatch"]:
        return CATEGORY_B
    extra_non_transfer = [
        n for n in row["extra_write_names"] if n != "transfer_to_human_agents"
    ]
    if extra_non_transfer:
        return CATEGORY_C
    if any(a["requestor"] == "assistant" for a in row["failed_actions"]):
        return CATEGORY_D
    if any(a["requestor"] == "user" for a in row["failed_actions"]):
        return CATEGORY_E
    if row["missing_names"]:
        return CATEGORY_D
    return CATEGORY_F if row["state_ok"] else CATEGORY_G


def summarize_domain(domain: str, rows: list[dict]) -> dict:
    """按域汇总通过/失败、结束标记、失败分类与动作断言归因。"""
    passed = [r for r in rows if r["reward"] >= 1]
    failed = [r for r in rows if r["reward"] < 1]

    def ending_counts(group: list[dict]) -> dict[str, int]:
        out: dict[str, int] = {}
        for r in group:
            out[r["ends_with"]] = out.get(r["ends_with"], 0) + 1
        return out

    categories: dict[str, list[str]] = {}
    for r in failed:
        categories.setdefault(r["category"], []).append(r["task_id"])
    assistant_failed = sum(
        1
        for r in failed
        if any(a["requestor"] == "assistant" for a in r["failed_actions"])
    )
    user_failed = sum(
        1 for r in failed if any(a["requestor"] == "user" for a in r["failed_actions"])
    )
    env_only_failed = sum(
        1 for r in failed if r["env_failed"] and not r["failed_actions"]
    )
    return {
        "domain": domain,
        "total": len(rows),
        "passed": len(passed),
        "failed": len(failed),
        "score": round(len(passed) / len(rows), 4) if rows else None,
        "avg_calls_pass": round(statistics.mean(r["n_calls"] for r in passed), 1)
        if passed
        else None,
        "avg_calls_fail": round(statistics.mean(r["n_calls"] for r in failed), 1)
        if failed
        else None,
        "avg_msgs_fail": round(statistics.mean(r["n_messages"] for r in failed), 1)
        if failed
        else None,
        "ends_pass": ending_counts(passed),
        "ends_fail": ending_counts(failed),
        "fail_categories": {k: {"count": len(v), "task_ids": v} for k, v in categories.items()},
        "fails_with_assistant_failed_action": assistant_failed,
        "fails_with_user_failed_action": user_failed,
        "fails_env_only": env_only_failed,
    }


def render_markdown(summaries: list[dict]) -> str:
    """把汇总渲染成简短 Markdown 表。"""
    lines = [
        "| 域 | 通过/总数 | 分数 | 失败分类 |",
        "| --- | --- | --- | --- |",
    ]
    for s in summaries:
        cats = "；".join(
            f"{name} × {item['count']}"
            for name, item in sorted(s["fail_categories"].items())
        )
        lines.append(
            f"| {s['domain']} | {s['passed']}/{s['total']} | {s['score']:.4f} | {cats or '—'} |"
        )
    return "\n".join(lines)


def parse_result_spec(spec: str) -> tuple[str, Path]:
    """解析 `domain=path` 形式的 --result 参数。"""
    if "=" not in spec:
        raise argparse.ArgumentTypeError(f"--result 需要 domain=path 形式: {spec!r}")
    domain, raw_path = spec.split("=", 1)
    if not domain or not raw_path:
        raise argparse.ArgumentTypeError(f"--result 需要 domain=path 形式: {spec!r}")
    return domain, Path(raw_path)


def build_report(tau2_src: Path, results: list[tuple[str, Path]]) -> dict:
    """汇总多个域的 results.json。"""
    report: dict = {"domains": {}, "summaries": []}
    for domain, result_path in results:
        tasks = load_tasks(tau2_src, domain)
        simulations = json.loads(result_path.read_text(encoding="utf-8")).get(
            "simulations", []
        )
        rows = []
        for sim in simulations:
            task = tasks.get(str(sim.get("task_id")))
            if task is None:
                raise KeyError(f"{domain}: 上游任务表里找不到 task_id={sim.get('task_id')!r}")
            rows.append(analyze_simulation(domain, sim, task))
        report["domains"][domain] = {"rows": rows}
        report["summaries"].append(summarize_domain(domain, rows))
    return report


def parse_args(argv: list[str] | None = None) -> argparse.Namespace:
    parser = argparse.ArgumentParser(description="τ²-bench 失败归因分析器（离线）")
    parser.add_argument("--tau2-src", required=True, help="tau2-bench 源码目录")
    parser.add_argument(
        "--result",
        action="append",
        required=True,
        type=parse_result_spec,
        metavar="DOMAIN=PATH",
        help="某域 results.json 的落点，可重复传（如 airline=.../results.json）",
    )
    parser.add_argument("--json-out", default="", help="把完整 JSON 报告写入该文件")
    parser.add_argument("--list-failures", action="store_true", help="打印逐条失败明细")
    return parser.parse_args(argv)


def main(argv: list[str] | None = None) -> int:
    args = parse_args(argv)
    report = build_report(Path(args.tau2_src), args.result)
    print(render_markdown(report["summaries"]))
    for summary in report["summaries"]:
        print(
            f"\n[{summary['domain']}] pass={summary['passed']}/{summary['total']} "
            f"ends_fail={summary['ends_fail']} "
            f"assistant_action_failed={summary['fails_with_assistant_failed_action']} "
            f"user_action_failed={summary['fails_with_user_failed_action']} "
            f"env_only={summary['fails_env_only']}"
        )
        if args.list_failures:
            for row in report["domains"][summary["domain"]]["rows"]:
                if row["reward"] >= 1:
                    continue
                print(
                    f"  #{row['task_id']} {row['category']} ends={row['ends_with']} "
                    f"absentW={row['missing_write_absent']} mismatchW={row['missing_write_mismatch']} "
                    f"extraW={row['extra_write_names']} transfer={row['n_transfer']} "
                    f"toolErr={row['n_tool_errors']} failedA={row['failed_actions']} "
                    f"env={row['env_failed']} nl={row['nl_failed']}"
                )
    if args.json_out:
        Path(args.json_out).write_text(
            json.dumps(report, ensure_ascii=False, indent=2), encoding="utf-8"
        )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())