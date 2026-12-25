# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""全量 BFCL 适配器的离线测试：不连模型、不连库。"""

from __future__ import annotations

import sys
from pathlib import Path

import pytest

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
sys.path.insert(0, str(HERE.parents[1] / "apps" / "ai-service"))

bfcl_deps = HERE.parent / ".deps" / "bfcl_eval"
if not bfcl_deps.exists():
    pytest.skip(
        "缺少 fc-bench/.deps/bfcl_eval；按 fc-bench/requirements-bfcl.txt 安装后再跑",
        allow_module_level=True,
    )

import agentloop_bfcl_full_bench as bench  # noqa: E402


def test_bench_adapters_inject_fixed_eval_user_id() -> None:
    for name in (
        "agentloop_bfcl_full_bench.py",
        "agentloop_bfcl_agentic_bench.py",
        "agentloop_bfcl_fs_bench.py",
        "agentloop_multiturn_bench.py",
    ):
        source = (HERE / name).read_text(encoding="utf-8")
        assert 'os.environ.get("FC_EVAL_USER_ID")' in source, name
        assert '00000000-0000-4000-8000-000000000001' in source, name


def test_fix_schema_turns_python_types_into_json_types() -> None:
    fixed = bench._fix_schema(
        {
            "type": "dict",
            "properties": {
                "nested": {"type": "dict"},
                "temperature": {"type": "float"},
                "enabled": {"type": "bool"},
            },
        }
    )
    assert fixed["type"] == "object"
    assert fixed["properties"]["nested"]["type"] == "object"
    assert fixed["properties"]["temperature"]["type"] == "number"
    assert fixed["properties"]["enabled"]["type"] == "boolean"


def test_call_to_str_round_trips_through_gt_parser() -> None:
    from agentloop_bfcl_fs_bench import parse_gt_call

    text = bench._call_to_str("book_flight", {"travel_from": "LAX", "count": 2})
    parsed = parse_gt_call(text)
    assert parsed == ("book_flight", {"travel_from": "LAX", "count": 2})


def test_official_world_exposes_tools_and_executes_fs() -> None:
    row = next(
        item
        for item in bench._jsonl(bench.DATA_FILE)
        if item["id"] == "multi_turn_base_0"
    )
    world = bench.OfficialWorld(row)
    names = {tool.name for tool in world.tools()}
    assert {"cd", "mkdir", "mv"} <= names
    result = world.apply("pwd", {})
    assert result["ok"] is True
    assert "/" in result["output"]


def test_official_checker_accepts_ground_truth_prefix() -> None:
    rows = {row["id"]: row for row in bench._jsonl(bench.DATA_FILE)}
    answers = {row["id"]: row["ground_truth"] for row in bench._jsonl(bench.ANSWER_FILE)}
    row = rows["multi_turn_base_20"]
    truth = answers["multi_turn_base_20"]
    decoded = [[truth[0]]]
    verdict = bench._check_prefix(row, decoded, truth[:1], "unit-test")
    assert verdict["valid"] is True


def test_infra_error_is_not_counted_as_model_failure() -> None:
    assert bench._is_infra_error("TimeoutError: ") is True
    assert bench._is_infra_error("HTTP 429 rate limit") is True
    assert bench._is_infra_error("multi_turn:instance_state_mismatch") is False
    assert bench._is_infra_error("") is False


def test_checker_model_name_is_valid_identifier() -> None:
    name = bench._checker_model_name("multi_turn_base_20", 3)
    assert name.isidentifier()
    assert "#" not in name


def test_ground_truth_execution_has_no_name_error() -> None:
    from bfcl_eval.eval_checker.multi_turn_eval.multi_turn_utils import (
        execute_multi_turn_func_call,
    )

    rows = {row["id"]: row for row in bench._jsonl(bench.DATA_FILE)}
    answers = {row["id"]: row["ground_truth"] for row in bench._jsonl(bench.ANSWER_FILE)}
    row = rows["multi_turn_base_20"]
    results, _ = execute_multi_turn_func_call(
        func_call_list=answers["multi_turn_base_20"][0],
        initial_config=row["initial_config"],
        involved_classes=row["involved_classes"],
        model_name=bench._checker_model_name(row["id"], 0) + "_ground_truth",
        test_entry_id=row["id"],
        is_evaL_run=True,
    )
    assert results
    assert not any("Error during execution" in str(item) for item in results), results


def test_prefix_checks_are_isolated_between_turns() -> None:
    rows = {row["id"]: row for row in bench._jsonl(bench.DATA_FILE)}
    answers = {row["id"]: row["ground_truth"] for row in bench._jsonl(bench.ANSWER_FILE)}
    row = rows["multi_turn_base_2"]
    truth = answers["multi_turn_base_2"]
    decoded = [[turn] for turn in truth]
    for index in range(len(truth)):
        verdict = bench._check_prefix(
            row,
            decoded[: index + 1],
            truth[: index + 1],
            bench._checker_model_name(row["id"], index),
        )
        assert verdict["valid"] is True, verdict


def test_effective_turn_totals_count_passes_in_partial_items() -> None:
    # 部分题发生 infra 后后续回合未执行;已执行且通过的非 infra 回合仍须计入分子。
    results = [
        {
            "id": "partial_item",
            "turns": 5,
            "passed": 3,
            "full": False,
            "infraTurns": 2,
            "effective": False,
            "rounds": [
                {"turn": 0, "ok": True, "infra": False},
                {"turn": 1, "ok": True, "infra": False},
                {"turn": 2, "ok": True, "infra": False},
                {"turn": 3, "ok": False, "infra": True},
            ],
        },
        {
            "id": "full_item",
            "turns": 2,
            "passed": 2,
            "full": True,
            "infraTurns": 0,
            "effective": True,
            "rounds": [
                {"turn": 0, "ok": True, "infra": False},
                {"turn": 1, "ok": True, "infra": False},
            ],
        },
    ]
    assert bench._effective_turn_totals(results) == (5, 5)
    results[0]["rounds"].append({"turn": 4, "ok": True, "infra": False})
    assert bench._effective_turn_totals(results) == (6, 6)
    results[0]["rounds"][1]["ok"] = False
    assert bench._effective_turn_totals(results) == (6, 5)
