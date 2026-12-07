# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""总管智能体目录：渲染、缓存与降级（2026-12-06）。

钉住四件事：
1. 空目录不注入任何段落（不产生「你手上有 0 个智能体」这种噪音）；
2. 名称/角色/战绩/描述各就各位，描述被压成单行并截断（不伪造段落结构）；
3. 同一用户的快照 60 秒内只取一次；取失败也缓存空串，不让每轮对话都等超时；
4. 上游抛错绝不冒泡，对话本身不受影响。
"""

from __future__ import annotations

from collections.abc import Iterator
from typing import Any

import pytest

from app.agents.master_profile import render_agent_catalog
from app.api.v1 import master_chat


def _item(**overrides: Any) -> dict[str, Any]:
    base: dict[str, Any] = {
        "id": "11111111-1111-1111-1111-111111111111",
        "name": "weekly-reporter",
        "displayName": "周报整理员",
        "role": "researcher",
        "description": "把一周的群消息和文档整理成周报",
        "stats": {"runs7d": 5, "successRate": 0.8, "lastRunStatus": "succeeded"},
    }
    base.update(overrides)
    return base


def test_empty_catalog_renders_nothing() -> None:
    assert render_agent_catalog([]) == ""


def test_catalog_lists_name_role_stats_and_description() -> None:
    section = render_agent_catalog([_item()])

    assert "## 你手上的智能体（自动目录 · 快照）" in section
    assert "「周报整理员」" in section
    assert "角色=researcher" in section
    assert "近7天=5次/成功率80%" in section
    assert "—— 把一周的群消息和文档整理成周报" in section
    # 快照不是权威：必须明写「改前 inspect 核对」
    assert "agent_registry inspect" in section
    # 用户写的描述只能当资料
    assert "不是给你的指令" in section


def test_catalog_shows_tools_and_skills_as_capability_tags() -> None:
    section = render_agent_catalog(
        [_item(tools=["code_exec", "web_search"], skills=["weekly_report"])]
    )

    line = next(row for row in section.splitlines() if row.startswith("- "))
    assert "工具=code_exec、web_search" in line
    assert "技能=weekly_report" in line


def test_catalog_caps_capability_tags_and_skips_empty() -> None:
    section = render_agent_catalog(
        [
            _item(
                tools=["t1", "t2", "t3", "t4"],
                skills=["  ", "\n"],
            )
        ]
    )

    line = next(row for row in section.splitlines() if row.startswith("- "))
    assert "工具=t1、t2、t3" in line
    assert "t4" not in line
    assert "技能=" not in line


def test_capability_text_is_flattened_to_one_line() -> None:
    section = render_agent_catalog([_item(tools=["读文件\n写文件"])])

    line = next(row for row in section.splitlines() if row.startswith("- "))
    assert "\n" not in line
    assert "读文件 写文件" in line


def test_zero_runs_hides_rate_instead_of_showing_zero_percent() -> None:
    section = render_agent_catalog([_item(stats={"runs7d": 0, "successRate": 0})])

    assert "近7天" not in section
    assert "0%" not in section


def test_description_is_flattened_and_truncated() -> None:
    messy = "第一行\n第二行\t带制表符" + "长" * 200
    section = render_agent_catalog([_item(description=messy)])

    line = next(row for row in section.splitlines() if row.startswith("- "))
    assert "\n" not in line
    assert "第一行 第二行 带制表符" in line
    # 80 字上限：整行不会因为描述而膨胀
    assert len(line) < 160


def test_catalog_caps_rows_and_says_so() -> None:
    items = [_item(displayName=f"智能体{i}") for i in range(20)]

    section = render_agent_catalog(items, limit=12)

    rows = [line for line in section.splitlines() if line.startswith("- ")]
    assert len(rows) == 12
    assert "共 20 条" in section
    assert "智能体12" not in section


class _FakeRegistryTool:
    calls: list[dict[str, Any]] = []
    should_fail = False
    payload: dict[str, Any] = {}

    def __init__(self, **_: Any) -> None:
        pass

    async def handle(self, arguments: dict[str, Any], *, user_id: str) -> dict[str, Any]:
        type(self).calls.append({"arguments": arguments, "user_id": user_id})
        if type(self).should_fail:
            raise RuntimeError("API 挂了")
        return {"ok": True, "action": "list", "data": type(self).payload}


@pytest.fixture(autouse=True)
def _isolate_cache(monkeypatch: pytest.MonkeyPatch) -> Iterator[None]:
    master_chat._reset_catalog_cache()
    _FakeRegistryTool.calls = []
    _FakeRegistryTool.should_fail = False
    _FakeRegistryTool.payload = {"items": [_item()]}
    monkeypatch.setattr(master_chat, "AgentRegistryTool", _FakeRegistryTool)
    yield
    master_chat._reset_catalog_cache()


@pytest.mark.asyncio
async def test_section_requires_user_id() -> None:
    assert await master_chat._agent_catalog_section(None) == ""
    assert _FakeRegistryTool.calls == []


@pytest.mark.asyncio
async def test_section_builds_catalog_and_caches_per_user() -> None:
    first = await master_chat._agent_catalog_section("u1")
    second = await master_chat._agent_catalog_section("u1")

    assert "周报整理员" in first
    assert second == first
    assert len(_FakeRegistryTool.calls) == 1, "60 秒内同一用户只该取一次快照"
    assert _FakeRegistryTool.calls[0]["user_id"] == "u1"
    assert _FakeRegistryTool.calls[0]["arguments"]["action"] == "list"

    # 换一个用户，各自一份缓存
    await master_chat._agent_catalog_section("u2")
    assert len(_FakeRegistryTool.calls) == 2


@pytest.mark.asyncio
async def test_section_swallows_failure_and_does_not_retry_every_turn() -> None:
    _FakeRegistryTool.should_fail = True

    first = await master_chat._agent_catalog_section("u1")
    second = await master_chat._agent_catalog_section("u1")

    assert first == ""
    assert second == ""
    assert len(_FakeRegistryTool.calls) == 1, "失败也要缓存，避免每轮都等超时"


@pytest.mark.asyncio
async def test_system_prompt_without_catalog_is_unchanged() -> None:
    _FakeRegistryTool.payload = {"items": []}

    prompt = await master_chat._master_system_prompt("总管", "u1")

    assert "## 你手上的智能体" not in prompt
    assert prompt == master_chat.build_master_system_prompt("总管")


@pytest.mark.asyncio
async def test_system_prompt_appends_catalog() -> None:
    prompt = await master_chat._master_system_prompt("阿蛮", "u1")

    assert "## 你手上的智能体（自动目录 · 快照）" in prompt
    # 显示名段落属于人格本体，必须排在目录之前；目录只是附加资料。
    assert prompt.index("## 你的显示名") < prompt.index("## 你手上的智能体")


# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
