# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""总管对话接入桌面端自定义长期指令(第117批)。"""

from __future__ import annotations

import asyncio

from app.api.v1 import master_chat
from app.services.master_persona_prefs import EMPTY_PERSONA

_DIRECTIVE = (
    "【用户自定义长期指令（桌面端偏好补充）】\n"
    "<<<CUSTOM_INSTRUCTIONS\n先给结论\n再列步骤\nCUSTOM_INSTRUCTIONS>>>"
)


def test_master_chat_request_accepts_optional_custom_instructions() -> None:
    plain = master_chat.MasterChatRequest(message="你好")
    assert plain.custom_instructions is None
    assert plain.model_speed is None
    with_instructions = master_chat.MasterChatRequest(
        message="你好", custom_instructions=_DIRECTIVE
    )
    assert with_instructions.custom_instructions == _DIRECTIVE
    fastest = master_chat.MasterChatRequest(message="你好", model_speed="fastest")
    assert fastest.model_speed == "fastest"


def test_master_model_speed_fastest_uses_fast_tier_but_explicit_model_wins(monkeypatch) -> None:
    class _Persona:
        model_tier = "strong"

        def tier_models(self) -> dict[str, str]:
            return {"fast": "tier-fast-model"}

    async def _persona(_uid):  # noqa: ANN001
        return _Persona()

    calls: list[tuple[str, dict[str, object]]] = []

    def _fake_resolve(tier, **kwargs):  # noqa: ANN001, ANN003
        calls.append((tier, kwargs))
        return str(kwargs.get("explicit") or f"resolved-{tier}")

    monkeypatch.setattr(master_chat, "get_master_persona", _persona)
    monkeypatch.setattr(master_chat, "resolve_master_model", _fake_resolve)

    fastest = asyncio.run(master_chat._master_model_for("u1", None, "fastest"))
    assert fastest == "resolved-fast"
    assert calls[-1][0] == "fast"
    assert calls[-1][1]["tier_models"] == {"fast": "tier-fast-model"}

    picked = asyncio.run(master_chat._master_model_for("u1", "user-picked", "fastest"))
    assert picked == "user-picked"
    assert calls[-1][0] == "strong"
    assert calls[-1][1]["explicit"] == "user-picked"


def _stub_prompt_sections(monkeypatch) -> None:
    async def _persona(_uid):  # noqa: ANN001
        return EMPTY_PERSONA

    async def _empty_user(_uid):  # noqa: ANN001
        return ""

    async def _empty_query(_uid, _query):  # noqa: ANN001
        return ""

    monkeypatch.setattr(master_chat, "get_master_persona", _persona)
    monkeypatch.setattr(master_chat, "_agent_catalog_section", _empty_user)
    monkeypatch.setattr(master_chat, "_master_reports_section", _empty_user)
    monkeypatch.setattr(master_chat, "_archive_starter_section", _empty_query)
    monkeypatch.setattr(master_chat, "_agent_memory_section", _empty_query)


def test_master_system_prompt_appends_custom_instructions(monkeypatch) -> None:
    _stub_prompt_sections(monkeypatch)
    without = asyncio.run(master_chat._master_system_prompt("总管", "u", "", ""))
    assert _DIRECTIVE not in without
    with_instructions = asyncio.run(
        master_chat._master_system_prompt("总管", "u", "", _DIRECTIVE)
    )
    assert with_instructions.endswith(_DIRECTIVE)
    assert with_instructions.startswith(without)
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
