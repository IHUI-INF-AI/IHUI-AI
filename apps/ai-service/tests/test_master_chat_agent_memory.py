# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""总管对话接入 agent 长期记忆（O72 后半段,2026-12-09 立）。

`build_memory_context_block` 原本只说明接入点、业务层未挂载（零接入零回归）。
本测试钉住：总管 system prompt 真的把该用户 agent 长期记忆块拼进去；
未登录 / 记忆读取失败一律降级为空,绝不污染对话。
"""

from __future__ import annotations

import asyncio

from app.api.v1 import master_chat
from app.services.master_persona_prefs import EMPTY_PERSONA

_BLOCK = (
    "## 长期记忆(跨会话沉淀 · 自动注入,请遵循)\n"
    "### 用户偏好\n"
    "- 用户偏好中文回答(重要度5)"
)


def test_master_system_prompt_includes_agent_memory(monkeypatch) -> None:
    async def _persona(_uid):  # noqa: ANN001
        return EMPTY_PERSONA

    async def _catalog(_uid):  # noqa: ANN001
        return ""

    def _recall(user_id, query, top_k):  # noqa: ANN001
        assert user_id == "u-mem"
        assert query == ""
        assert top_k == 5
        return _BLOCK

    monkeypatch.setattr(master_chat, "get_master_persona", _persona)
    monkeypatch.setattr(master_chat, "_agent_catalog_section", _catalog)
    monkeypatch.setattr(master_chat.agent_longterm_memory, "recall_for_context", _recall)

    prompt = asyncio.run(master_chat._master_system_prompt("总管", "u-mem"))
    assert _BLOCK in prompt


def test_master_system_prompt_recalls_memory_by_current_message(monkeypatch) -> None:
    """2026-12-16：本轮问题要作为查询词进长期记忆召回，而不是固定取前 5 条。"""
    async def _persona(_uid):  # noqa: ANN001
        return EMPTY_PERSONA

    async def _catalog(_uid):  # noqa: ANN001
        return ""

    seen: dict[str, object] = {}

    def _recall(user_id, query, top_k):  # noqa: ANN001
        seen["user_id"] = user_id
        seen["query"] = query
        seen["top_k"] = top_k
        return _BLOCK

    monkeypatch.setattr(master_chat, "get_master_persona", _persona)
    monkeypatch.setattr(master_chat, "_agent_catalog_section", _catalog)
    monkeypatch.setattr(master_chat.agent_longterm_memory, "recall_for_context", _recall)

    prompt = asyncio.run(
        master_chat._master_system_prompt("总管", "u-mem", "帮我把周报模板改一下")
    )
    assert seen == {"user_id": "u-mem", "query": "帮我把周报模板改一下", "top_k": 5}
    assert _BLOCK in prompt


def test_memory_recall_query_combines_message_and_page_context() -> None:
    req = master_chat.MasterChatRequest(
        message="  这个报错怎么解  ",
        page_context="当前页面：订单列表（/orders）",
    )
    assert master_chat._memory_recall_query(req) == "这个报错怎么解 当前页面：订单列表（/orders）"


def test_memory_recall_query_clips_long_input() -> None:
    req = master_chat.MasterChatRequest(message="长" * 900)
    query = master_chat._memory_recall_query(req)
    assert len(query) == master_chat._MEMORY_RECALL_QUERY_MAX
    assert query == "长" * master_chat._MEMORY_RECALL_QUERY_MAX


def test_attach_memory_distilled_reports_added_ids() -> None:
    data: dict[str, object] = {}
    master_chat._attach_memory_distilled(
        data,
        {"added": 1, "merged": 0, "skipped": 0, "total": 1, "added_ids": ["mem-1"]},
    )
    assert data["memory_distilled"] == {
        "added": 1,
        "merged": 0,
        "skipped": 0,
        "total": 1,
        "added_ids": ["mem-1"],
    }


def test_attach_memory_distilled_skips_empty_turn() -> None:
    data: dict[str, object] = {}
    master_chat._attach_memory_distilled(
        data, {"added": 0, "merged": 0, "skipped": 0, "total": 0, "added_ids": []}
    )
    assert "memory_distilled" not in data


def test_master_system_prompt_skips_memory_without_user(monkeypatch) -> None:
    async def _persona(_uid):  # noqa: ANN001
        return EMPTY_PERSONA

    async def _catalog(_uid):  # noqa: ANN001
        return ""

    called = {"n": 0}

    def _recall(*_a, **_k):  # noqa: ANN001
        called["n"] += 1
        return "SHOULD-NOT-APPEAR"

    monkeypatch.setattr(master_chat, "get_master_persona", _persona)
    monkeypatch.setattr(master_chat, "_agent_catalog_section", _catalog)
    monkeypatch.setattr(master_chat.agent_longterm_memory, "recall_for_context", _recall)

    prompt = asyncio.run(master_chat._master_system_prompt("总管", None))
    assert called["n"] == 0
    assert "SHOULD-NOT-APPEAR" not in prompt


def test_master_system_prompt_swallows_memory_error(monkeypatch) -> None:
    async def _persona(_uid):  # noqa: ANN001
        return EMPTY_PERSONA

    async def _catalog(_uid):  # noqa: ANN001
        return ""

    def _boom(*_a, **_k):  # noqa: ANN001
        raise RuntimeError("memory file locked")

    monkeypatch.setattr(master_chat, "get_master_persona", _persona)
    monkeypatch.setattr(master_chat, "_agent_catalog_section", _catalog)
    monkeypatch.setattr(master_chat.agent_longterm_memory, "recall_for_context", _boom)

    prompt = asyncio.run(master_chat._master_system_prompt("总管", "u-mem"))
    assert isinstance(prompt, str) and prompt.strip()


def test_master_turn_writes_back_longterm_memory(monkeypatch) -> None:
    """O72 闭环：总管对话这一轮里明确值得记的话要真的落进长期记忆库。

    此前只读不写 —— 记忆面板看着有数据源，实际对话从不往里写，等于空转。
    """
    captured: dict[str, object] = {}

    def _bulk(candidates, user_id, session_id=None):  # noqa: ANN001
        captured["candidates"] = candidates
        captured["user_id"] = user_id
        captured["session_id"] = session_id
        return {"added": len(candidates), "merged": 0, "skipped": 0, "total": len(candidates)}

    monkeypatch.setattr(master_chat.agent_longterm_memory, "bulk_import_from_extract", _bulk)

    outcome = master_chat.remember_master_turn(
        user_id="u-mem",
        session_id="master-1",
        user_input="以后所有回复都用中文，别再夹英文缩写",
        final_response="好，以后都用中文说明。",
    )

    assert outcome["added"] >= 1
    assert captured["user_id"] == "u-mem"
    assert captured["session_id"] == "master-1"
    contents = [c["content"] for c in captured["candidates"]]
    assert any("中文" in text for text in contents)
    assert all(c.get("source_session_id") == "master-1" for c in captured["candidates"])


def test_master_turn_skips_chitchat(monkeypatch) -> None:
    called = {"n": 0}

    def _bulk(*_a, **_k):  # noqa: ANN001
        called["n"] += 1
        return {}

    monkeypatch.setattr(master_chat.agent_longterm_memory, "bulk_import_from_extract", _bulk)

    outcome = master_chat.remember_master_turn(
        user_id="u-mem",
        session_id="master-2",
        user_input="现在几点了",
        final_response="我这边看不到你的本地时间，只能按服务器时区算。",
    )

    assert outcome["total"] == 0
    assert called["n"] == 0


def test_master_turn_without_user_does_not_write(monkeypatch) -> None:
    called = {"n": 0}

    def _bulk(*_a, **_k):  # noqa: ANN001
        called["n"] += 1
        return {}

    monkeypatch.setattr(master_chat.agent_longterm_memory, "bulk_import_from_extract", _bulk)

    outcome = master_chat.remember_master_turn(
        user_id=None,
        session_id="master-3",
        user_input="记住：以后都用中文",
        final_response="好。",
    )

    assert outcome["total"] == 0
    assert called["n"] == 0


def test_master_turn_swallows_write_error(monkeypatch) -> None:
    def _boom(*_a, **_k):  # noqa: ANN001
        raise RuntimeError("memory file locked")

    monkeypatch.setattr(master_chat.agent_longterm_memory, "bulk_import_from_extract", _boom)

    outcome = master_chat.remember_master_turn(
        user_id="u-mem",
        session_id="master-4",
        user_input="记住：以后都用中文回复",
        final_response="好。",
    )

    assert outcome == {"added": 0, "merged": 0, "skipped": 0, "total": 0, "added_ids": []}


def test_master_turn_returns_added_ids_for_undo(monkeypatch) -> None:
    """新增条目的 id 要带回来：前端才能显示「本轮记住 N 条」并一键撤销。"""

    def _bulk(candidates, user_id, session_id=None):  # noqa: ANN001
        return {
            "added": 1,
            "merged": 0,
            "skipped": 0,
            "total": len(candidates),
            "added_ids": ["mem-new-1"],
        }

    monkeypatch.setattr(master_chat.agent_longterm_memory, "bulk_import_from_extract", _bulk)

    outcome = master_chat.remember_master_turn(
        user_id="u-mem",
        session_id="master-5",
        user_input="记住：以后代码注释都用中文",
        final_response="好，记下了。",
    )

    assert outcome["added"] == 1
    assert outcome["added_ids"] == ["mem-new-1"]
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
