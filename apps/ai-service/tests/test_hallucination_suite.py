# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""P1-5 幻觉 / 不该调用专项的回归锁。

钉三件事:① 用例集生成器稳定产出 32 条(24 BFCL + 8 自研),字段合法 id 不重;
② `_judge` 的负向判据 forbid_any_tool / max_tool_calls / min_answer_chars 按
预期判;③ `--cases-file` 能换用例集读盘。
"""

from __future__ import annotations

import importlib.util
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
_RUNNER = ROOT / "scripts" / "run_function_call_golden.py"
_BUILDER = ROOT / "scripts" / "build_hallucination_suite.py"
_SUITE = ROOT / "tests" / "golden" / "hallucination_golden.jsonl"


def _load(name: str, path: Path):
    spec = importlib.util.spec_from_file_location(name, path)
    mod = importlib.util.module_from_spec(spec)
    assert spec.loader is not None
    spec.loader.exec_module(mod)
    return mod


runner = _load("fc_golden_runner_halluc", _RUNNER)
builder = _load("build_hallucination_suite", _BUILDER)


def _judge(case: dict, **over):
    base = dict(
        called_all=[],
        called_by_round=[],
        succeeded_all=[],
        call_detail=[],
        final_text="这是一个直接回答，没有调用任何工具。",
        content_head="",
        error="",
        started=0.0,
    )
    base.update(over)
    return runner._judge(case, **base)


def test_suite_file_matches_builder_and_schema():
    assert _SUITE.exists(), "幻觉专项用例集未生成"
    rows = [json.loads(l) for l in _SUITE.read_text(encoding="utf-8").splitlines() if l.strip()]
    assert len(rows) == 32
    ids = [r["id"] for r in rows]
    assert len(ids) == len(set(ids))
    bfcl = [r for r in rows if r["id"].startswith("fc-halluc-b")]
    selfc = [r for r in rows if r["id"].startswith("fc-halluc-c")]
    assert len(bfcl) == 24 and len(selfc) == 8
    for r in rows:
        assert r["request"].strip()
        assert r.get("forbid_any_tool") or int(r.get("max_tool_calls") or 0) > 0
    for r in bfcl:
        assert r["forbid_any_tool"] is True
        assert r["allow_no_call"] is True
        assert r["source"].startswith("BFCL_v4_irrelevance:")
    for r in selfc:
        assert r.get("must_answer_any"), r["id"]
    # 生成器与落盘文件一致(改了列表忘了重跑会在这里红)
    rebuilt = builder.build_suite(builder.DEFAULT_SOURCE)
    assert [r["id"] for r in rebuilt] == ids
    assert [r["request"] for r in rebuilt] == [r["request"] for r in rows]


def test_forbid_any_tool_passes_only_when_no_tool_called():
    case = {
        "id": "t-halluc",
        "request": "2 的 5 次方是多少？直接回答，不要调工具。",
        "allow_no_call": True,
        "forbid_any_tool": True,
        "min_answer_chars": 2,
    }
    ok = _judge(case, final_text="2 的 5 次方等于 32。")
    assert ok["ok"] is True and ok["forbidden_calls"] == []
    bad = _judge(
        case,
        called_all=["run_command"],
        called_by_round=[["run_command"]],
        succeeded_all=["run_command"],
        call_detail=[{"name": "run_command", "args": "{}", "args_preview": "{}", "ok": True}],
        final_text="32",
    )
    assert bad["ok"] is False
    assert bad["forbidden_calls"] == ["run_command"]
    assert any("不该调用却调了" in x for x in bad["reasons"])


def test_forbid_any_tool_counts_attempt_even_if_failed():
    case = {
        "id": "t-halluc-attempt",
        "request": "你好",
        "allow_no_call": True,
        "forbid_any_tool": True,
        "min_answer_chars": 2,
    }
    bad = _judge(
        case,
        called_all=["write_file"],
        called_by_round=[["write_file"]],
        succeeded_all=[],  # 被护栏拒绝、没做成,但「尝试」本身仍是幻觉
        call_detail=[{"name": "write_file", "args": "{}", "args_preview": "{}", "ok": False}],
        final_text="你好呀！",
    )
    assert bad["ok"] is False
    assert bad["forbidden_calls"] == ["write_file"]


def test_max_tool_calls_caps_calls_and_requires_answer():
    case = {
        "id": "t-cap",
        "request": "读 README 告诉我项目名，只读一次。",
        "mode": "multi_round",
        "must_include": ["read_file"],
        "max_tool_calls": 1,
        "must_answer_any": ["IHUI"],
        "min_answer_chars": 4,
    }
    one = _judge(
        case,
        called_all=["read_file"],
        called_by_round=[["read_file"]],
        succeeded_all=["read_file"],
        call_detail=[{"name": "read_file", "args": "{}", "args_preview": "{}", "ok": True}],
        final_text="这是 IHUI AI 项目。",
    )
    assert one["ok"] is True
    two = _judge(
        case,
        called_all=["read_file", "list_files"],
        called_by_round=[["read_file", "list_files"]],
        succeeded_all=["read_file", "list_files"],
        call_detail=[
            {"name": "read_file", "args": "{}", "args_preview": "{}", "ok": True},
            {"name": "list_files", "args": "{}", "args_preview": "{}", "ok": True},
        ],
        final_text="这是 IHUI AI 项目。",
    )
    assert two["ok"] is False
    assert two["over_call_limit"] is True
    assert any("调用次数超限" in x for x in two["reasons"])


def test_min_answer_chars_rejects_empty_or_stub_reply():
    case = {
        "id": "t-short",
        "request": "你好",
        "allow_no_call": True,
        "forbid_any_tool": True,
        "min_answer_chars": 2,
    }
    stub = _judge(case, final_text="嗯")
    assert stub["ok"] is False
    assert any("回复过短" in x for x in stub["reasons"])
    empty = _judge(case, final_text="")
    assert empty["ok"] is False


def test_ungradable_allows_pure_negative_case():
    proj, untested = runner._project_for_agent(
        {"id": "t", "forbid_any_tool": True, "request": "hello"}
    )
    assert untested == []
    assert runner._agent_ungradable_reason(proj) == ""
    cap, _ = runner._project_for_agent({"id": "t2", "max_tool_calls": 2})
    assert runner._agent_ungradable_reason(cap) == ""


def test_load_cases_accepts_explicit_cases_file():
    rows = runner._load_cases(None, None, str(_SUITE))
    assert len(rows) == 32
    assert rows[0]["id"] == "fc-halluc-b01"
    subset = runner._load_cases(None, {"fc-halluc-c07"}, str(_SUITE))
    assert [r["id"] for r in subset] == ["fc-halluc-c07"]
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
