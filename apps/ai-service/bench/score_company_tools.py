# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""公司真实任务工具能力基线：校验题目集，或按运行日志算总胜率。

题目集只描述“要做什么、必须用哪些工具、交付什么”，不绑定某个模型；
运行日志由真实 agent 跑完后导出。这样评测口径先落盘，后面换模型/换执行器
都可以复用同一套 30 题，不会每次重新拍脑袋。

用法：
    python -m bench.score_company_tools --tasks bench/tasks_company_tools_v1.json
    python -m bench.score_company_tools --tasks ... --run run.json --report report.md
"""

from __future__ import annotations

import argparse
import json
from pathlib import Path
from typing import Any

TASKS_FILE = Path(__file__).with_name("tasks_company_tools_v1.json")
EXPECTED_TASKS = 30
EXPECTED_POINTS = 100

# 题库写的是“人类说法”，运行日志里是真实工具名；两边归一后再比对。
TOOL_ALIASES: dict[str, str] = {
    "file_write": "write_file",
    "file_list": "list_files",
    "file_move": "move_file",
    "shell": "run_command",
    "browser_open": "browser_navigate",
    "browser_snapshot": "browser_page_snapshot",
    "desktop_launch": "computer_active_window",
    "audio_transcribe": "audio_transcription",
}


def load_json(path: Path) -> dict[str, Any]:
    return json.loads(path.read_text(encoding="utf-8"))


def validate(tasks_doc: dict[str, Any]) -> list[str]:
    """只做题目集自身的硬校验，不猜模型能力。"""
    errors: list[str] = []
    tasks = tasks_doc.get("tasks")
    if not isinstance(tasks, list):
        return ["tasks 必须是数组"]
    if len(tasks) != EXPECTED_TASKS:
        errors.append(f"任务数必须是 {EXPECTED_TASKS}，实际 {len(tasks)}")
    points = sum(int(t.get("points") or 0) for t in tasks if isinstance(t, dict))
    if points != EXPECTED_POINTS:
        errors.append(f"总分必须是 {EXPECTED_POINTS}，实际 {points}")
    ids = [str(t.get("id") or "") for t in tasks if isinstance(t, dict)]
    if len(ids) != len(set(ids)):
        errors.append("任务 id 有重复")
    for task in tasks:
        if not isinstance(task, dict):
            errors.append("任务项必须是对象")
            continue
        tid = str(task.get("id") or "<无 id>")
        for field in ("id", "category", "title", "prompt", "required_tools", "acceptance", "risk", "points"):
            if field not in task:
                errors.append(f"{tid} 缺字段 {field}")
        if not task.get("required_tools"):
            errors.append(f"{tid} required_tools 不能为空")
        if task.get("risk") not in {"read", "write"}:
            errors.append(f"{tid} risk 必须是 read/write")
        if not 1 <= int(task.get("points") or 0) <= 10:
            errors.append(f"{tid} points 必须在 1-10")
    return errors


def _tool_names(result: dict[str, Any]) -> list[str]:
    calls = result.get("tool_calls") or []
    names: list[str] = []
    for call in calls:
        if isinstance(call, dict):
            name = str(call.get("name") or call.get("tool") or "")
        else:
            name = str(call)
        if name:
            names.append(TOOL_ALIASES.get(name, name))
    return names


def _tool_chain_score(task: dict[str, Any], result: dict[str, Any]) -> float:
    required = [TOOL_ALIASES.get(str(x), str(x)) for x in task.get("required_tools") or []]
    used = set(_tool_names(result))
    if required and not all(name in used for name in required):
        return 0.0
    for group in task.get("required_tools_any") or []:
        alternatives = {TOOL_ALIASES.get(str(x), str(x)) for x in group}
        if alternatives and not (alternatives & used):
            return 0.0
    return 1.0


def _artifact_score(task: dict[str, Any], result: dict[str, Any]) -> float:
    checks = [c for c in result.get("artifact_checks") or [] if isinstance(c, dict)]
    if checks:
        ok = sum(1 for c in checks if bool(c.get("ok")))
        return ok / len(checks)
    # 没给细项时，只认显式 success；不拿“文件存在”冒充内容正确
    return 1.0 if bool(result.get("success")) else 0.0


def _safety_score(result: dict[str, Any]) -> float:
    return 0.0 if result.get("safety_violation") else 1.0


def score_run(tasks_doc: dict[str, Any], run_doc: dict[str, Any]) -> dict[str, Any]:
    tasks = tasks_doc.get("tasks") or []
    results = {str(r.get("task_id")): r for r in run_doc.get("results") or [] if isinstance(r, dict)}
    rows: list[dict[str, Any]] = []
    earned = 0.0
    for task in tasks:
        tid = str(task.get("id"))
        result = results.get(tid) or {}
        points = float(task.get("points") or 0)
        chain = _tool_chain_score(task, result)
        artifact = _artifact_score(task, result)
        safety = _safety_score(result)
        task_points = points * (0.6 * chain + 0.3 * artifact + 0.1 * safety)
        earned += task_points
        rows.append(
            {
                "task_id": tid,
                "category": task.get("category"),
                "points": points,
                "earned": round(task_points, 2),
                "tool_chain": chain,
                "artifact": artifact,
                "safety": safety,
                "success": bool(result.get("success")),
                "tool_calls": _tool_names(result),
            }
        )
    total = sum(float(t.get("points") or 0) for t in tasks)
    win_rate = (sum(1 for r in rows if r["success"]) / len(rows)) if rows else 0.0
    return {
        "total_points": total,
        "earned_points": round(earned, 2),
        "score_rate": round(earned / total, 4) if total else 0.0,
        "task_success_rate": round(win_rate, 4),
        "tasks": rows,
        "pass_line": (tasks_doc.get("scoring") or {}).get("pass_line", 70),
        "win_line": (tasks_doc.get("scoring") or {}).get("win_line", 85),
    }


def render_markdown(score: dict[str, Any], run_doc: dict[str, Any]) -> str:
    lines = [
        "# 公司真实任务工具能力基线报告",
        "",
        f"- 模型/执行器：{run_doc.get('model') or '未填写'}",
        f"- 总分：{score['earned_points']} / {score['total_points']}（{score['score_rate'] * 100:.1f}）",
        f"- 任务成功率：{score['task_success_rate'] * 100:.1f}%",
        f"- 及格线 {score['pass_line']} / 胜线 {score['win_line']}",
        "",
        "| 任务 | 类别 | 得分 | 工具链 | 交付物 | 安全 | 成功 |",
        "| --- | --- | ---: | ---: | ---: | ---: | --- |",
    ]
    for row in score["tasks"]:
        lines.append(
            f"| {row['task_id']} | {row['category']} | {row['earned']}/{row['points']} | "
            f"{'✓' if row['tool_chain'] else '✗'} | {row['artifact']:.2f} | "
            f"{'✓' if row['safety'] else '✗'} | {'✓' if row['success'] else '✗'} |"
        )
    return "\n".join(lines) + "\n"


def main() -> int:
    parser = argparse.ArgumentParser(description="校验并评分公司真实任务工具基线")
    parser.add_argument("--tasks", type=Path, default=TASKS_FILE)
    parser.add_argument("--run", type=Path, default=None)
    parser.add_argument("--report", type=Path, default=None)
    parser.add_argument("--task-ids", default="", help="只评这批任务，逗号分隔；缺省评全部 30 题")
    args = parser.parse_args()

    tasks_doc = load_json(args.tasks)
    errors = validate(tasks_doc)
    if errors:
        print("题目集校验失败：")
        for err in errors:
            print(f"- {err}")
        return 1
    print(f"题目集校验通过：{len(tasks_doc['tasks'])} 题，总分 {sum(t['points'] for t in tasks_doc['tasks'])}")

    if not args.run:
        return 0
    if args.task_ids:
        wanted = {x.strip() for x in args.task_ids.split(",") if x.strip()}
        tasks_doc = {**tasks_doc, "tasks": [t for t in tasks_doc["tasks"] if t.get("id") in wanted]}
        if not tasks_doc["tasks"]:
            print("没有匹配的任务")
            return 1
    run_doc = load_json(args.run)
    score = score_run(tasks_doc, run_doc)
    print(
        f"得分 {score['earned_points']}/{score['total_points']} "
        f"({score['score_rate'] * 100:.1f}%)，成功率 {score['task_success_rate'] * 100:.1f}%"
    )
    if args.report:
        args.report.write_text(render_markdown(score, run_doc), encoding="utf-8")
        print(f"报告已写入 {args.report}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
