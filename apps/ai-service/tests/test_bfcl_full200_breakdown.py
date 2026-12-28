# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""P0-3 BFCL full-200 分项表脚本(scripts/bfcl_full200_breakdown.py)的回归锁。

钉三件事:
1. 失败机制归类:多调/漏调/漏调且多调/同参不同/仅顺序或重复/完全一致六类互斥;
2. summarize 的分子分母口径:失败即止后未执行的轮次仍计入 planned_turns,
   executed_turn_accuracy 只用实际跑过的 rounds 作分母;
3. markdown 输出带出机制表与状态不符 API 表。
"""

from __future__ import annotations

import importlib.util
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
_SCRIPT = ROOT / "scripts" / "bfcl_full200_breakdown.py"


def _load():
    spec = importlib.util.spec_from_file_location("bfcl_full200_breakdown_mod", _SCRIPT)
    mod = importlib.util.module_from_spec(spec)
    assert spec.loader is not None
    spec.loader.exec_module(mod)
    return mod


bd = _load()


def test_classify_failure_mechanisms():
    assert bd.classify_failure(["a(x=1)", "b()"], ["a(x=1)"]) == "extra_call"
    assert bd.classify_failure(["a(x=1)"], ["a(x=1)", "b()"]) == "missing_call"
    assert bd.classify_failure(["rm(file_name='x')"], ["cp(a='1')", "mv()"]) == "missing_and_extra"
    assert bd.classify_failure(["a(x=1)"], ["a(x=2)"]) == "args_diff"
    assert bd.classify_failure(["a()", "a()"], ["a()"]) == "order_or_dup"
    assert bd.classify_failure(["a()", "b()"], ["b()", "a()"]) == "order_or_dup"
    assert bd.classify_failure(["a(x=1)"], ["a(x=1)"]) == "identical_calls"


def test_state_api_of_extracts_api_name():
    msg = "Model instance for VehicleControlAPI does not match the state with ground truth instance."
    assert bd.state_api_of(msg) == "VehicleControlAPI"
    assert bd.state_api_of("") == "unknown"


def _sample():
    return {
        "model": "m",
        "results": [
            {
                "id": "ok",
                "classes": ["TravelAPI"],
                "turns": 2,
                "full": True,
                "rounds": [
                    {"turn": 0, "ok": True},
                    {"turn": 1, "ok": True},
                ],
            },
            {
                "id": "bad_state",
                "classes": ["VehicleControlAPI"],
                "turns": 3,
                "full": False,
                "rounds": [
                    {"turn": 0, "ok": True},
                    {
                        "turn": 1,
                        "ok": False,
                        "checker": {
                            "error_type": "multi_turn:instance_state_mismatch",
                            "error_message": "Model instance for VehicleControlAPI does not match the state with ground truth instance.",
                        },
                        "callStrings": ["startEngine(mode='X')", "pressBrakePedal()"],
                        "truth": ["pressBrakePedal()"],
                    },
                ],
            },
        ],
    }


def test_summarize_denominators_and_mechanisms():
    s = bd.summarize(_sample())
    assert s["total_items"] == 2 and s["passed_items"] == 1
    assert s["item_accuracy"] == 0.5
    assert s["planned_turns"] == 5
    assert s["executed_turns"] == 4
    assert s["passed_turns"] == 3
    assert s["failed_turns"] == 1
    # planned=5 中 3 通过 = 0.6;executed=4 中 3 通过 = 0.75
    assert s["turn_accuracy"] == 0.6
    assert s["executed_turn_accuracy"] == 0.75
    assert s["mechanism"] == {"extra_call": 1}
    assert s["mechanism_by_kind"]["state"] == {"extra_call": 1}
    assert s["mechanism_by_kind"]["exec"] == {}
    assert s["state_api"] == {"VehicleControlAPI": 1}
    assert s["by_depth"]["2"] == {"total": 1, "passed": 1}
    assert s["by_depth"]["3"] == {"total": 1, "passed": 0}
    assert s["by_call_shape"]["single_call"] == {"total": 2, "passed": 1}
    assert s["by_class"]["VehicleControlAPI"] == {
        "total": 1,
        "passed": 0,
        "failed": 1,
        "pass_rate": 0.0,
    }
    assert s["by_class"]["TravelAPI"]["pass_rate"] == 1.0


def test_render_markdown_contains_mechanism_and_api_rows():
    md = bd.render_markdown(bd.summarize(_sample()))
    assert "用例通过:1/2" in md
    assert "多调" in md and "| 1 |" in md
    assert "VehicleControlAPI" in md
    assert "终态不符" in md
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
