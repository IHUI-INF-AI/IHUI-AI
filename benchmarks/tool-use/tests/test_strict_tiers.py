# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""strict 分级诊断的回归：分档要覆盖全量，且与审计器同一判据同读数。"""

from __future__ import annotations

import sys
from pathlib import Path
from types import SimpleNamespace

BENCH = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(BENCH))

from audit_tool_surface import strict_compatible  # noqa: E402
from strict_tiers import build_report, classify, count_actions  # noqa: E402


def _tool(name: str, schema: dict, description: str = "") -> SimpleNamespace:
    return SimpleNamespace(name=name, input_schema=schema, description=description)


def test_classify_covers_four_shapes() -> None:
    ready = _tool(
        "ready",
        {"type": "object", "additionalProperties": False, "required": ["a"], "properties": {"a": {}}},
    )
    zero = _tool("zero", {"type": "object", "properties": {}, "additionalProperties": False})
    small = _tool(
        "small",
        {"type": "object", "additionalProperties": False, "required": ["a"], "properties": {"a": {}, "b": {}}},
    )
    wide = _tool(
        "wide",
        {
            "type": "object",
            "additionalProperties": False,
            "required": ["a"],
            "properties": {key: {} for key in "abcdefgh"},
        },
    )
    assert classify(ready) == "strict_ready"
    assert classify(zero) == "zero_param"
    assert classify(small) == "optional_small"
    assert classify(wide) == "multi_action"


def test_count_actions_reads_action_enumeration() -> None:
    assert count_actions("长寿命沙箱会话。action：create、get、pause、resume、kill。") == 5
    assert count_actions("没有动作枚举。") == 0


def test_report_covers_every_tool_and_matches_audit() -> None:
    report = build_report()
    assert sum(len(names) for names in report["tiers"].values()) == report["tool_count"]
    assert report["strict_ready"] == len(report["tiers"]["strict_ready"])
    # 两个独立实现必须给出同一个 strict 读数，否则判据已经漂了。
    from app.services.mcp_server import mcp_server

    audit_count = sum(1 for tool in mcp_server.list_tools() if strict_compatible(tool.input_schema or {}))
    # 两个口径必须能对上：strict_tiers 把零参工具单列一档（zero_param），而
    # strict_compatible 认为零参本来就合规 —— 所以是「两份相加等于审计数」，
    # 不是 strict_ready 直接等于审计数（B04 把零参纳入合规后收的口径）。
    zero_param = len(report["tiers"].get("zero_param") or [])
    assert report["strict_ready"] + zero_param == audit_count
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
