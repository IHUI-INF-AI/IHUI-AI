# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""τ²-bench 失败归因分析器的离线单测：不连模型/网关/上游源码。"""

from __future__ import annotations

import sys
from pathlib import Path

import pytest

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))

import analyze_tau2_failures as ana  # noqa: E402


def _task(actions: list[dict]) -> dict:
    return {"id": "t1", "evaluation_criteria": {"actions": actions}}


def _sim(
    calls: list[tuple[str, dict]],
    *,
    reward: float = 0.0,
    last_user: str = "Thanks. ###STOP###",
    breakdown: dict | None = None,
    action_checks: list[dict] | None = None,
) -> dict:
    messages = [
        {
            "role": "assistant",
            "content": "",
            "tool_calls": [{"name": n, "arguments": a} for n, a in calls],
        },
        {"role": "user", "content": last_user},
    ]
    return {
        "task_id": "t1",
        "messages": messages,
        "reward_info": {
            "reward": reward,
            "reward_breakdown": breakdown or {"DB": reward},
            "action_checks": action_checks or [],
        },
    }


def _run(sim: dict, actions: list[dict]) -> dict:
    return ana.analyze_simulation("airline", sim, _task(actions))


def test_args_match_subset_and_case_insensitive() -> None:
    assert ana.args_match({"a": "Abc", "b": [1, 2]}, {"a": "abc", "b": [1, 2], "c": 3})
    assert not ana.args_match({"a": "x"}, {"a": "y"})
    assert not ana.args_match({"missing": 1}, {"a": 1})


def test_missing_write_is_category_a() -> None:
    sim = _sim([("get_user_details", {"user_id": "u1"})])
    task = _task(
        [
            {"name": "get_user_details", "arguments": {"user_id": "u1"}},
            {"name": "book_reservation", "arguments": {"user_id": "u1"}},
        ]
    )
    row = _run(sim, task["evaluation_criteria"]["actions"])
    assert row["category"] == ana.CATEGORY_A
    assert row["missing_write_absent"] == ["book_reservation"]
    assert row["ends_with"] == "STOP"


def test_wrong_args_is_category_b() -> None:
    sim = _sim(
        [("update_reservation_flights", {"reservation_id": "A", "cabin": "business"})]
    )
    actions = [
        {
            "name": "update_reservation_flights",
            "arguments": {"reservation_id": "A", "cabin": "economy"},
        }
    ]
    row = _run(sim, actions)
    assert row["category"] == ana.CATEGORY_B
    assert row["missing_write_mismatch"] == ["update_reservation_flights"]


def test_unexpected_extra_write_is_category_c() -> None:
    sim = _sim(
        [
            ("get_user_details", {"user_id": "u1"}),
            ("cancel_reservation", {"reservation_id": "R1"}),
        ],
        breakdown={"DB": 0.0, "COMMUNICATE": 1.0},
    )
    actions = [{"name": "get_user_details", "arguments": {"user_id": "u1"}}]
    row = _run(sim, actions)
    assert row["category"] == ana.CATEGORY_C
    assert row["extra_write_names"] == ["cancel_reservation"]


def test_user_requestor_actions_are_not_expected_of_agent() -> None:
    sim = _sim([("get_customer_by_phone", {"phone_number": "555"})])
    actions = [
        {"name": "toggle_airplane_mode", "requestor": "user", "arguments": {}},
        {"name": "get_customer_by_phone", "requestor": "assistant", "arguments": {}},
        {"name": "refuel_data", "requestor": "assistant", "arguments": {}},
    ]
    row = _run(sim, actions)
    assert row["n_expected"] == 2
    assert row["missing_write_absent"] == ["refuel_data"]
    assert row["category"] == ana.CATEGORY_A


def test_pass_and_transfer_marker() -> None:
    sim = _sim(
        [("get_user_details", {"user_id": "u1"})],
        reward=1.0,
        last_user="connect me ###TRANSFER###",
    )
    row = _run(sim, [{"name": "get_user_details", "arguments": {"user_id": "u1"}}])
    assert row["category"] == ana.CATEGORY_PASS
    assert row["ends_with"] == "TRANSFER"


def test_summarize_domain_and_render_markdown() -> None:
    rows = [
        {"task_id": "1", "reward": 1.0, "ends_with": "STOP", "n_calls": 2, "n_messages": 4,
         "category": ana.CATEGORY_PASS, "failed_actions": [], "env_failed": []},
        {"task_id": "2", "reward": 0.0, "ends_with": "TRANSFER", "n_calls": 1, "n_messages": 6,
         "category": ana.CATEGORY_A, "failed_actions": [{"requestor": "assistant", "name": "x"}],
         "env_failed": []},
    ]
    summary = ana.summarize_domain("airline", rows)
    assert summary["passed"] == 1 and summary["failed"] == 1
    assert summary["ends_fail"] == {"TRANSFER": 1}
    assert summary["fail_categories"][ana.CATEGORY_A]["task_ids"] == ["2"]
    assert summary["fails_with_assistant_failed_action"] == 1
    md = ana.render_markdown([summary])
    assert "| airline | 1/2 | 0.5000 |" in md


def test_parse_result_spec_rejects_malformed() -> None:
    assert ana.parse_result_spec("airline=C:/tmp/results.json")[0] == "airline"
    with pytest.raises(Exception):
        ana.parse_result_spec("no-equals-sign")