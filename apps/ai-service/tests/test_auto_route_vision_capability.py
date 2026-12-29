# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""auto 路由图片请求视觉能力筛选与 Agnes 视觉能力声明(2026-12-29)。

缺陷:图片请求走 auto 路由时只看工具能力与默认顺序,不识别 messages 中的图片块;
生产语音看屏连续上送 JPEG 帧后,自动路由选到纯文本模型,图片被静默丢弃、摘要为空,
文本提问只能得到"我看不到你的屏幕画面"。修后图片请求先按目录声明的视觉能力收口,
且从可用池补回视觉模型;同时把实测能识别图片的 `agnes/agnes-3.0-flash` 标为视觉模型。
"""

from __future__ import annotations

import json
from pathlib import Path

import pytest

from app.core.llm_gateway import (
    _messages_have_images,
    _model_declares_vision,
    _resolve_auto_model,
)
from app.services.local_provider_health import local_provider_health
from app.services.model_availability import model_availability


def test_declared_vision_reads_caps_and_derived_capabilities():
    assert _model_declares_vision(
        "agnes/agnes-3.0-flash", {"caps": {"supports_vision": True}}
    ) is True
    assert _model_declares_vision(
        "text-only", {"caps": {"supports_vision": False}}
    ) is False
    # 上游衍生字段优先于旧 caps 声明
    assert _model_declares_vision(
        "derived",
        {"caps": {"supports_vision": False}, "capabilities": {"vision": True}},
    ) is True
    assert _model_declares_vision("vision-cat", {"category": "vision"}) is True
    assert _model_declares_vision("missing", None) is False


def test_messages_have_images_detects_multimodal_blocks():
    text_only = [{"role": "user", "content": "看看屏幕"}]
    assert _messages_have_images(text_only) is False
    assert _messages_have_images(None) is False

    openai_style = [
        {
            "role": "user",
            "content": [
                {"type": "text", "text": "看看屏幕"},
                {"type": "image_url", "image_url": {"url": "data:image/jpeg;base64,abc"}},
            ],
        }
    ]
    assert _messages_have_images(openai_style) is True

    anthropic_style = [
        {
            "role": "user",
            "content": [{"type": "image", "source": {"type": "base64", "data": "abc"}}],
        }
    ]
    assert _messages_have_images(anthropic_style) is True


def test_real_catalog_marks_agnes_3_0_flash_vision_capable():
    catalog = Path(__file__).resolve().parents[1] / "app" / "data" / "default_models.json"
    models = json.loads(catalog.read_text(encoding="utf-8"))["models"]
    agnes = next(m for m in models if m["id"] == "agnes/agnes-3.0-flash")
    assert agnes["caps"]["supports_vision"] is True


@pytest.fixture
def vision_auto_env(monkeypatch):
    """隔离输入面:可用池含纯文本头部模型与两个视觉模型。"""
    from app.core.config import settings

    whitelist = {
        "grok-4.7",
        "gemini/gemini-3.8-flash",
        "agnes/agnes-3.0-flash",
    }
    monkeypatch.setattr(
        model_availability,
        "is_model_available",
        lambda model_id: str(model_id) in whitelist,
    )

    async def _never_probe(codes):  # noqa: ARG001
        return None

    monkeypatch.setattr(local_provider_health, "ensure_probed", _never_probe)
    monkeypatch.setattr(local_provider_health, "is_available", lambda code: False)
    monkeypatch.setattr(settings, "litellm_model", "grok-4.7")
    monkeypatch.setattr(settings, "litellm_fallback_model", "gemini/gemini-3.8-flash")
    monkeypatch.setattr(settings, "edge_first_local", False)
    monkeypatch.delenv("LLM_AUTO_ROUTE_BUDGET_USD", raising=False)
    monkeypatch.setattr(
        "app.core.llm_gateway._apply_cost_aware_routing",
        lambda candidates, models_by_id, prompt_text, **_kw: list(candidates),
    )


async def test_text_request_keeps_non_vision_head(vision_auto_env):  # noqa: ARG001
    chosen = await _resolve_auto_model(
        messages=[{"role": "user", "content": "查一下明天的天气"}]
    )
    assert chosen == "grok-4.7"


async def test_image_request_skips_non_vision_head(vision_auto_env):  # noqa: ARG001
    messages = [
        {
            "role": "user",
            "content": [
                {"type": "text", "text": "描述这块屏幕"},
                {
                    "type": "image_url",
                    "image_url": {"url": "data:image/jpeg;base64,AAAA"},
                },
            ],
        }
    ]
    chosen = await _resolve_auto_model(messages=messages)
    assert chosen in {"gemini/gemini-3.8-flash", "agnes/agnes-3.0-flash"}
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
