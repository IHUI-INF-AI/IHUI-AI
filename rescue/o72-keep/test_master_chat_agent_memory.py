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

_BLOCK = (
    "## 长期记忆(跨会话沉淀 · 自动注入,请遵循)\n"
    "### 用户偏好\n"
    "- 用户偏好中文回答(重要度5)"
)


def test_master_system_prompt_includes_agent_memory(monkeypatch) -> None:
    async def _persona(_uid):  # noqa: ANN001
        return {}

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


def test_master_system_prompt_skips_memory_without_user(monkeypatch) -> None:
    async def _persona(_uid):  # noqa: ANN001
        return {}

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
        return {}

    async def _catalog(_uid):  # noqa: ANN001
        return ""

    def _boom(*_a, **_k):  # noqa: ANN001
        raise RuntimeError("memory file locked")

    monkeypatch.setattr(master_chat, "get_master_persona", _persona)
    monkeypatch.setattr(master_chat, "_agent_catalog_section", _catalog)
    monkeypatch.setattr(master_chat.agent_longterm_memory, "recall_for_context", _boom)

    prompt = asyncio.run(master_chat._master_system_prompt("总管", "u-mem"))
    assert isinstance(prompt, str) and prompt.strip()
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
