# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

r"""把本仓自建多轮用例转成 tau-bench 形状(2026-12-10)。

为什么
  我们此前的 longchain / ultrachain 用例是自建 schema,分数只能与自己比;
  tau-bench 一类公开基准的评测口径是「一条任务 = 一个用户目标 + 期望动作序列 +
  可判定的终态断言」。把自建集按这个口径投影出来,同一套断言就能和公开基准
  用同一把尺子读,而不是各说各话。

投射规则(只投影,不改判据)
  - user_goal  := 用例的 note(缺失则取首轮 prompt),不重新编写。
  - conversation := 各轮 prompt 原样(user 角色)。
  - evaluation_criteria.actions := 各轮 expectTool(仅保留有值的回合)。
  - evaluation_criteria.nl_assertions := 各轮 assertions 原样。
  - evaluation_criteria.final_state := 用例 finalState 原样。
  - num_turns := 原始回合数(不按"有工具"的回合数折,避免口径漂移)。

自检(任一不过即 exit 2,不写文件)
  H1 每条任务 conversation 数 == num_turns == 原始回合数
  H2 actions 数 == 带 expectTool 的回合数
  H3 每条任务 user_goal 非空
  H4 final_state 条数 == 原始 finalState 条数(无 finalState 则为 0)

用法
  python to_taubench_shape.py                 # 生成 taubench-shape-cases.json
  python to_taubench_shape.py --check         # 只校验不写
  python to_taubench_shape.py --self-test     # 跑内置样本断言
"""

from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path
from typing import Any

HERE = Path(__file__).resolve().parent
DEFAULT_CASES = ("longchain-cases.json", "ultrachain-cases.json", "reject-branch-cases.json")
DEFAULT_OUT = "taubench-shape-cases.json"
SHAPE_VERSION = "ihui-fc-taubench-shape-v1"


def _goal_of(case: dict[str, Any]) -> str:
    note = str(case.get("note") or "").strip()
    if note:
        return note
    turns = case.get("turns") or []
    return str((turns[0] if turns else {}).get("prompt") or "").strip()


def to_shape(case: dict[str, Any], source: str) -> dict[str, Any]:
    turns = list(case.get("turns") or [])
    actions: list[dict[str, Any]] = []
    nl_assertions: list[dict[str, Any]] = []
    for idx, turn in enumerate(turns, start=1):
        tool = str(turn.get("expectTool") or "").strip()
        if tool:
            actions.append({"turn": idx, "tool": tool})
        for a in turn.get("assertions") or []:
            if isinstance(a, dict):
                nl_assertions.append({"turn": idx, **a})

    return {
        "id": str(case.get("id") or ""),
        "domain": str(case.get("domain") or ""),
        "source": source,
        "user_goal": _goal_of(case),
        "conversation": [
            {"role": "user", "content": str(t.get("prompt") or "")}
            for t in turns
        ],
        "evaluation_criteria": {
            "actions": actions,
            "nl_assertions": nl_assertions,
            "final_state": list(case.get("finalState") or []),
        },
        "num_turns": len(turns),
    }


def self_check(tasks: list[dict[str, Any]], originals: list[dict[str, Any]]) -> list[str]:
    problems: list[str] = []
    if len(tasks) != len(originals):
        problems.append(f"任务数不一致: 转换 {len(tasks)} / 原始 {len(originals)}")
        return problems

    for task, src in zip(tasks, originals):
        tid = task["id"] or "<无 id>"
        turns = list(src.get("turns") or [])
        if len(task["conversation"]) != len(turns) or task["num_turns"] != len(turns):
            problems.append(f"{tid}: 回合数不一致")
        expect_tools = sum(1 for t in turns if str(t.get("expectTool") or "").strip())
        if len(task["evaluation_criteria"]["actions"]) != expect_tools:
            problems.append(f"{tid}: actions 数 != 带 expectTool 的回合数")
        if not task["user_goal"]:
            problems.append(f"{tid}: user_goal 为空")
        if len(task["evaluation_criteria"]["final_state"]) != len(
            list(src.get("finalState") or [])
        ):
            problems.append(f"{tid}: final_state 数不一致")
    return problems


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--cases", nargs="*", default=list(DEFAULT_CASES))
    ap.add_argument("--out", default=DEFAULT_OUT)
    ap.add_argument("--check", action="store_true")
    ap.add_argument("--self-test", action="store_true")
    args = ap.parse_args(argv)

    if args.self_test:
        sample = {
            "id": "st-01",
            "domain": "测试",
            "note": "目标:建一个日程并回读",
            "turns": [
                {"prompt": "建日程", "expectTool": "schedule_event",
                 "assertions": [{"path": "schedule.length", "equals": 1}]},
                {"prompt": "列出来", "expectTool": "list_schedule"},
            ],
            "finalState": [{"path": "schedule.length", "equals": 1}],
        }
        shaped = to_shape(sample, "self-test")
        problems = self_check([shaped], [sample])
        if problems:
            print("SELF-TEST FAIL:", problems)
            return 1
        print("SELF-TEST OK: turns=2 actions=2 final_state=1")
        return 0

    originals: list[dict[str, Any]] = []
    tasks: list[dict[str, Any]] = []
    for name in args.cases:
        path = HERE / name
        if not path.exists():
            print(f"缺文件: {path}", file=sys.stderr)
            return 2
        data = json.loads(path.read_text(encoding="utf-8"))
        if not isinstance(data, list):
            print(f"{name} 不是任务数组", file=sys.stderr)
            return 2
        for case in data:
            if not isinstance(case, dict):
                continue
            originals.append(case)
            tasks.append(to_shape(case, name))

    problems = self_check(tasks, originals)
    if problems:
        print("SHAPE-CHECK FAIL:")
        for p in problems:
            print(" -", p)
        return 2

    payload = {
        "benchmark": SHAPE_VERSION,
        "generated_from": list(args.cases),
        "note": (
            "投射自本仓自建多轮用例,未改动任何断言;字段对齐 tau-bench 口径"
            "(user_goal / evaluation_criteria.actions / final_state)。"
        ),
        "tasks": tasks,
    }
    print(
        f"SHAPE-CHECK OK: tasks={len(tasks)} "
        f"turns={sum(t['num_turns'] for t in tasks)} "
        f"actions={sum(len(t['evaluation_criteria']['actions']) for t in tasks)} "
        f"final_state={sum(len(t['evaluation_criteria']['final_state']) for t in tasks)}"
    )
    if args.check:
        return 0
    out = HERE / args.out
    out.write_text(json.dumps(payload, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"WROTE {out}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
