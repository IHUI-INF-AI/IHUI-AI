# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""总管解析中文显示名(2026-12-14 立)。

病灶:agent_registry.list 回给模型的是 displayName(「DevOps 工程师」),模型照抄它派活;
旧 resolver 只按英文 name 建索引 ⇒ 裸名永远解析不到,落成 AGENT_NOT_FOUND,
总管只能回一句「这次操作没有跑通」。
"""

from __future__ import annotations

import pytest

from app.services.agent_definition import RuntimeAgentDefinition
from app.services.agent_resolver import AgentResolveError, AgentResolver, build_snapshot


def _definition(**overrides: object) -> RuntimeAgentDefinition:
    raw: dict[str, object] = {
        "id": "def-devops",
        "version": 1,
        "name": "devops",
        "displayName": "DevOps 工程师",
        "scope": "system",
        "status": "active",
        "isDispatchable": True,
    }
    raw.update(overrides)
    return RuntimeAgentDefinition.from_mapping(raw)


def _resolver(*definitions: RuntimeAgentDefinition) -> AgentResolver:
    snapshot = build_snapshot(
        version=1, definitions=definitions, tombstones=[], fetched_at=0.0
    )
    return AgentResolver(actor_user_id="user-1", team_ids=[], snapshot=snapshot)


def testbuild_snapshot_indexes_display_name() -> None:
    snapshot = build_snapshot(
        version=1, definitions=[_definition()], tombstones=[], fetched_at=0.0
    )
    assert snapshot.by_name["devops"] == ("def-devops",)
    assert snapshot.by_display_name["DevOps 工程师"] == ("def-devops",)


def testbuild_snapshot_skips_display_name_equal_to_name() -> None:
    """显示名与英文名相同不重复建键 —— by_name 已覆盖,两处各存一份必漂移。"""
    snapshot = build_snapshot(
        version=1,
        definitions=[_definition(name="plain", displayName="plain")],
        tombstones=[],
        fetched_at=0.0,
    )
    assert "plain" in snapshot.by_name
    assert "plain" not in snapshot.by_display_name


def test_resolve_accepts_chinese_display_name() -> None:
    """模型照抄中文显示名派活必须能解析(2026-12-14 实测的真实失败形态)。"""
    resolved = _resolver(_definition()).resolve("DevOps 工程师")
    assert resolved.id == "def-devops"
    assert resolved.name == "devops"


def test_resolve_prefers_english_name_over_display_name() -> None:
    """英文名先命中 —— 两条索引并存时历史行为不变,显示名只在未命中时回退。"""
    resolved = _resolver(_definition()).resolve("devops")
    assert resolved.id == "def-devops"


def test_resolve_reports_ambiguity_on_duplicate_display_name() -> None:
    """同显示名多条仍报歧义,绝不取第一个 —— 白拿一条定义比报错更难追。"""
    resolver = _resolver(
        _definition(id="a", name="devops-a", displayName="运维"),
        _definition(id="b", name="devops-b", displayName="运维"),
    )
    with pytest.raises(AgentResolveError) as excinfo:
        resolver.resolve("运维")
    assert excinfo.value.code == "AGENT_AMBIGUOUS"
    assert set(excinfo.value.details["candidates"]) == {"system:devops-a", "system:devops-b"}


def test_resolve_missing_ref_still_not_found() -> None:
    """填充值 "None" 不该被当成定义名 —— 仍按未找到处理,错误里带原引用。"""
    with pytest.raises(AgentResolveError) as excinfo:
        _resolver(_definition()).resolve("None")
    assert excinfo.value.code == "AGENT_NOT_FOUND"
    assert excinfo.value.details["ref"] == "None"
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
