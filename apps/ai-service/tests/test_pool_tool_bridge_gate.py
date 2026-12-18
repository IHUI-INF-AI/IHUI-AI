# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""号池腿文本工具协议桥的判据锁（2026-12-16）。

背景：裸名 `glm-5.4` 经本机号池反代（127.0.0.1:8802/v1），带 182 枚工具时
13 条用例里 10 条判词都是 `called=[] · 未调用任何工具` —— 号池 `/v1` 只放行
system/user/assistant，工具定义在到达模型前被剥掉。桥必须覆盖这一族，
但**不得**把实测仍返回原生 tool_calls 的号池模型（spark-x2.6）拖下水。
"""

from __future__ import annotations

import pytest

from app.core import llm_gateway


def test_glm_bare_name_goes_through_bridge(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.delenv("ACCOUNT_POOL_TOOL_BRIDGE_MODELS", raising=False)
    assert llm_gateway._should_text_bridge_tools("glm-5.4") is True
    # 网关清单里的大小写不固定，判据必须不区分大小写
    assert llm_gateway._should_text_bridge_tools("GLM-5.4") is True


def test_native_tool_models_keep_native_path(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.delenv("ACCOUNT_POOL_TOOL_BRIDGE_MODELS", raising=False)
    # 实测仍返回原生 tool_calls 的号池模型：绝不进桥
    assert llm_gateway._should_text_bridge_tools("spark-x2.6") is False
    # 有原生工具能力的厂商前缀：不走桥
    assert llm_gateway._should_text_bridge_tools("nvidia/nemotron-3-ultra-550b-a55b") is False


def test_legacy_text_protocol_models_still_bridge() -> None:
    assert llm_gateway._should_text_bridge_tools("ihui_relay/raccoon/sn-qwen4-max") is True
    assert llm_gateway._should_text_bridge_tools("qoder/some-model") is True


def test_allowlist_is_configurable(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("ACCOUNT_POOL_TOOL_BRIDGE_MODELS", "glm-,mimo")
    assert llm_gateway._should_text_bridge_tools("mimo-7b") is True
    assert llm_gateway._should_text_bridge_tools("kimi-k3.1-pro") is False


def test_empty_model_never_bridges() -> None:
    assert llm_gateway._should_text_bridge_tools("") is False
    assert llm_gateway._should_text_bridge_tools(None) is False
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
