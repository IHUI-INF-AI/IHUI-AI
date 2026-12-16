# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""auto 路由 tools 候选过滤:以 default_models.json 的 caps.supports_tools 为真相源(2026-12-16)。

缺陷:原实现只查 _supports_tool_calling 的陈旧关键词表(glm-4 / claude-3 / llama-3.1 …),
实测 61 个网关模型里 38 个被误杀(claude-opus-5-5、glm-5.4、spark-x2.6、grok-4.7、
doubao-seed、minimax-m4、step-5、nemotron 等),has_tools 场景只能落进"放宽"退路或选到
被误留的免费聚合端点。修后 auto 池与 caps 同源(同一份 default_models.json),缺 caps
字段才回退关键词。
"""

from __future__ import annotations

import pytest

from app.core.llm_gateway import (
    _model_declares_tools,
    _resolve_auto_model,
    _supports_tool_calling,
)
from app.services.local_provider_health import local_provider_health
from app.services.model_availability import model_availability


def test_declared_tools_prefers_caps_over_stale_keyword():
    """grok-4.7:旧关键词判 False,caps.supports_tools=True ⇒ 必须以 caps 为准。"""
    assert _supports_tool_calling("grok-4.7") is False  # 旧启发确实误杀
    assert _model_declares_tools("grok-4.7", {"caps": {"supports_tools": True}}) is True


def test_declared_tools_respects_caps_false():
    """caps 显式 false(图像/视频/网页会话档)必须尊重,不得被关键词放行。"""
    assert (
        _model_declares_tools("doubao-web/豆包", {"caps": {"supports_tools": False}})
        is False
    )


def test_declared_tools_falls_back_to_keyword_when_meta_missing():
    """条目缺 caps 字段(或整体缺元数据)时才回退旧关键词,行为与修前一致。"""
    assert _model_declares_tools("llama-3.1-8b", None) is _supports_tool_calling(
        "llama-3.1-8b"
    )
    assert _model_declares_tools("llama-3.1-8b", {"id": "llama-3.1-8b"}) is True


@pytest.fixture
def auto_env(monkeypatch):
    """隔离输入面:可用性白名单 / LOCAL 探活 / 预设模型 / 成本感知重排全部换桩。"""
    from app.core.config import settings

    whitelist = {"grok-4.7", "llama-3.3-70b-versatile"}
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
    monkeypatch.setattr(settings, "litellm_fallback_model", "llama-3.3-70b-versatile")
    monkeypatch.setattr(settings, "edge_first_local", False)
    monkeypatch.delenv("LLM_AUTO_ROUTE_BUDGET_USD", raising=False)
    monkeypatch.setattr(
        "app.core.llm_gateway._apply_cost_aware_routing",
        lambda candidates, models_by_id, prompt_text, **_kw: list(candidates),
    )


async def test_auto_route_with_tools_keeps_caps_true_head(auto_env, caplog):  # noqa: ARG001
    """has_tools=True:首选 grok-4.7(caps true)必须留下且仍排第一。

    修前:grok-4.7 被关键词表丢弃,只剩 llama-3.3-70b-versatile(名字含 llama-3.3)
    ⇒ chosen 变成兜底模型。修后:chosen == grok-4.7,且不打"放宽 function calling" warning。
    """
    with caplog.at_level("WARNING"):
        chosen = await _resolve_auto_model(
            has_tools=True, messages=[{"role": "user", "content": "查一下明天的天气"}]
        )
    assert chosen == "grok-4.7"
    assert not [r for r in caplog.records if "放宽 function calling" in r.msg]


async def test_auto_route_without_tools_unchanged(auto_env):  # noqa: ARG001
    """正向对照:不带 tools 时结论一致(grok-4.7),证明修的是过滤而不是改了排序。"""
    chosen = await _resolve_auto_model(
        has_tools=False, messages=[{"role": "user", "content": "查一下明天的天气"}]
    )
    assert chosen == "grok-4.7"
