# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""任务感知模型路由的纯单元测试（不访问任何 provider）。"""

from __future__ import annotations

import pytest

from app.core.default_model import (
    _reset_pool_assignments_for_test,
    classify_task_kind,
    default_chat_model_for,
    default_chat_model_for_task,
    task_routing_enabled,
)


def test_classify_task_kind_order() -> None:
    assert classify_task_kind("你好") == "fast"
    assert classify_task_kind("帮我分析这份财报的原因") == "deep_reasoning"
    assert classify_task_kind("查一下这个文件里的数据") == "tool_heavy"
    assert classify_task_kind("随便聊聊") == "general"


def test_route_selects_task_model(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv(
        "AGENT_MODEL_ROUTES",
        '{"tool_heavy":["nvidia/nemotron-3-ultra-550b-a55b"],'
        '"deep_reasoning":["nvidia/nemotron-3.5-bolt-e4b"],'
        '"fast":["nvidia/nemotron-3.5-bolt-e4b"]}',
    )
    monkeypatch.delenv("DEFAULT_CHAT_MODEL_POOL", raising=False)
    assert (
        default_chat_model_for_task("s1", "查文件")
        == "nvidia/nemotron-3-ultra-550b-a55b"
    )
    assert (
        default_chat_model_for_task("s1", "分析原因")
        == "nvidia/nemotron-3.5-bolt-e4b"
    )


def test_explicit_model_wins(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv(
        "AGENT_MODEL_ROUTES", '{"tool_heavy":["nvidia/nemotron-3-ultra-550b-a55b"]}'
    )
    assert (
        default_chat_model_for_task("s1", "查文件", explicit="custom/model")
        == "custom/model"
    )


def test_bad_route_json_falls_back(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("AGENT_MODEL_ROUTES", "{not json")
    assert task_routing_enabled() is False
    _reset_pool_assignments_for_test()
    expected = default_chat_model_for("bad-route-key")
    _reset_pool_assignments_for_test()
    assert default_chat_model_for_task("bad-route-key", "查文件") == expected


def test_task_routing_enabled_only_with_valid_routes(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.delenv("AGENT_MODEL_ROUTES", raising=False)
    assert task_routing_enabled() is False
    monkeypatch.setenv("AGENT_MODEL_ROUTES", '{"tool_heavy":["m/x"]}')
    assert task_routing_enabled() is True
    monkeypatch.setenv("AGENT_MODEL_ROUTES", "[]")
    assert task_routing_enabled() is False
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
