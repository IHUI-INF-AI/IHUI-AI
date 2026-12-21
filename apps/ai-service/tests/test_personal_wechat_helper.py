# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""个人微信小助手自动续约单测（2026-12-21 立）。"""
from __future__ import annotations

import importlib.util
from pathlib import Path
from typing import Any

import pytest


def _load_helper():
    path = Path(__file__).resolve().parents[3] / 'deploy' / 'wechat-personal-helper' / 'personal_wechat_helper.py'
    spec = importlib.util.spec_from_file_location('personal_wechat_helper_test', path)
    assert spec and spec.loader
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


def _config() -> dict[str, Any]:
    return {
        'version': 1,
        'apiBaseUrl': 'https://www.aizhs.top',
        'token': 'ihui_pw_test_token',
        'ownerName': '李总',
        'intervalSeconds': 600,
    }


def test_maybe_keepalive_does_nothing_when_platform_says_ready(tmp_path, monkeypatch):
    monkeypatch.setenv('IHUI_PERSONAL_HELPER_HOME', str(tmp_path))
    helper = _load_helper()
    monkeypatch.setattr(helper, 'ping_platform', lambda *_: {'keepaliveNeeded': False})
    called = []
    monkeypatch.setattr(helper, 'send_wechat_keepalive', lambda title: called.append(title) or {'ok': True})
    assert helper.maybe_keepalive(_config()) is False
    assert called == []


def test_maybe_keepalive_sends_heartbeat_and_persists_cooldown(tmp_path, monkeypatch):
    monkeypatch.setenv('IHUI_PERSONAL_HELPER_HOME', str(tmp_path))
    helper = _load_helper()
    monkeypatch.setattr(
        helper,
        'ping_platform',
        lambda *_: {'keepaliveNeeded': True, 'keepaliveReason': 'push-unavailable', 'keepaliveChatTitle': '微信ClawBot'},
    )
    calls = []

    def fake_send(title: str) -> dict[str, Any]:
        calls.append(helper.KEEPALIVE_TEXT)
        assert title == '微信ClawBot'
        return {'ok': True, 'sent': True}

    monkeypatch.setattr(helper, 'send_wechat_keepalive', fake_send)
    config = _config()
    assert helper.maybe_keepalive(config) is True
    assert calls == ['[IHUI自动续约]']
    assert config['lastKeepaliveOk'] is True
    saved = helper._load_config()
    assert saved['lastKeepaliveOk'] is True and saved['token'] == 'ihui_pw_test_token'
    # 冷却期内不会重复发
    assert helper.maybe_keepalive(saved) is False
    assert calls == ['[IHUI自动续约]']


def test_maybe_keepalive_records_failure_for_next_cycle(tmp_path, monkeypatch):
    monkeypatch.setenv('IHUI_PERSONAL_HELPER_HOME', str(tmp_path))
    helper = _load_helper()
    monkeypatch.setattr(helper, '_save_config', lambda cfg: None)
    monkeypatch.setattr(
        helper,
        'ping_platform',
        lambda *_: {'keepaliveNeeded': True, 'keepaliveReason': 'context-token-stale'},
    )

    def boom(_title: str):
        raise RuntimeError('未找到微信主窗口')

    monkeypatch.setattr(helper, 'send_wechat_keepalive', boom)
    config = _config()
    assert helper.maybe_keepalive(config) is False
    assert config['lastKeepaliveOk'] is False
    assert '未找到微信主窗口' in config['lastKeepaliveError']


def test_keepalive_can_be_disabled_by_env(tmp_path, monkeypatch):
    monkeypatch.setenv('IHUI_PERSONAL_HELPER_HOME', str(tmp_path))
    monkeypatch.setenv('IHUI_PERSONAL_KEEPALIVE', '0')
    helper = _load_helper()
    monkeypatch.setattr(helper, 'ping_platform', lambda *_: pytest.fail('disabled 时不该请求平台'))
    assert helper.maybe_keepalive(_config()) is False
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
