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


def test_maybe_keepalive_aligns_stale_config_version_even_when_ready(tmp_path, monkeypatch):
    monkeypatch.setenv('IHUI_PERSONAL_HELPER_HOME', str(tmp_path))
    helper = _load_helper()
    monkeypatch.setattr(helper, 'ping_platform', lambda *_: {'keepaliveNeeded': False})
    config = _config()
    config['helperVersion'] = '1.1.0'
    assert helper.maybe_keepalive(config) is False
    assert config['helperVersion'] == helper.HELPER_VERSION
    saved = helper._load_config()
    assert saved['helperVersion'] == helper.HELPER_VERSION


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


def test_collect_telemetry_reports_version_and_errors_without_token(tmp_path, monkeypatch):
    monkeypatch.setenv('IHUI_PERSONAL_HELPER_HOME', str(tmp_path))
    helper = _load_helper()
    config = _config()
    config.update(
        {
            'lastUploadAt': '2026-12-21T04:00:00+08:00',
            'lastUploadDate': '2026-12-21',
            'lastKeepaliveAt': '2026-12-21T04:01:00+08:00',
            'lastKeepaliveOk': True,
            'lastError': '导出失败',
            'lastErrorAt': '2026-12-21T04:02:00+08:00',
        }
    )
    telemetry = helper.collect_telemetry(config)
    assert telemetry['helperVersion'] == helper.HELPER_VERSION
    assert telemetry['lastUploadDate'] == '2026-12-21'
    assert telemetry['lastKeepaliveOk'] is True
    assert telemetry['lastError'] == '导出失败'
    assert config['token'] not in str(telemetry)


def test_collect_telemetry_sends_explicit_null_to_clear_old_errors(tmp_path, monkeypatch):
    monkeypatch.setenv('IHUI_PERSONAL_HELPER_HOME', str(tmp_path))
    helper = _load_helper()
    telemetry = helper.collect_telemetry(_config())
    assert telemetry['lastError'] is None
    assert telemetry['lastErrorAt'] is None
    assert telemetry['lastKeepaliveError'] is None


def test_maybe_keepalive_sends_telemetry_with_ping(tmp_path, monkeypatch):
    monkeypatch.setenv('IHUI_PERSONAL_HELPER_HOME', str(tmp_path))
    helper = _load_helper()
    captured = []

    def fake_ping(api_base, token, telemetry=None):
        captured.append(telemetry)
        return {'keepaliveNeeded': False, 'latestVersion': helper.HELPER_VERSION, 'helperOutdated': False}

    monkeypatch.setattr(helper, 'ping_platform', fake_ping)
    assert helper.maybe_keepalive(_config()) is False
    assert captured and captured[0]['helperVersion'] == helper.HELPER_VERSION


def test_ping_platform_falls_back_to_get_when_post_rejected_by_old_api(tmp_path, monkeypatch):
    monkeypatch.setenv('IHUI_PERSONAL_HELPER_HOME', str(tmp_path))
    helper = _load_helper()
    calls = []

    def fake_request(method, path, token=None, payload=None, **kwargs):
        calls.append((method, payload))
        if method == 'POST':
            raise helper.HelperHttpError(403, 'CSRF 令牌缺失或无效')
        return {'keepaliveNeeded': False}

    monkeypatch.setattr(helper, '_request_json', fake_request)
    result = helper.ping_platform('https://example.test', 'ihui_pw_demo', {'helperVersion': '1.2.0'})
    assert result == {'keepaliveNeeded': False}
    assert [c[0] for c in calls] == ['POST', 'GET']


def test_ping_platform_keeps_auth_failure_fail_closed(tmp_path, monkeypatch):
    monkeypatch.setenv('IHUI_PERSONAL_HELPER_HOME', str(tmp_path))
    helper = _load_helper()

    def fake_request(method, path, token=None, payload=None, **kwargs):
        raise helper.HelperHttpError(401, '绑定码无效')

    monkeypatch.setattr(helper, '_request_json', fake_request)
    with pytest.raises(helper.HelperHttpError) as exc_info:
        helper.ping_platform('https://example.test', 'ihui_pw_demo', {'helperVersion': '1.2.0'})
    assert exc_info.value.status == 401


def test_auto_update_downloads_and_restarts_helper(tmp_path, monkeypatch):
    monkeypatch.setenv('IHUI_PERSONAL_HELPER_HOME', str(tmp_path))
    helper = _load_helper()
    script = tmp_path / 'personal_wechat_helper.py'
    script.write_text('HELPER_VERSION = "1.2.0"\n', encoding='utf-8')
    monkeypatch.setattr(helper, '_helper_script_path', lambda: script)
    monkeypatch.setattr(
        helper,
        '_download_helper_source',
        lambda _api, _token: 'HELPER_VERSION = "1.3.0"\ndef main(argv=None):\n    return 0\n',
    )
    exec_calls = []
    monkeypatch.setattr(helper.os, 'execv', lambda exe, argv: exec_calls.append((exe, argv)))
    config = _config()
    assert helper.maybe_auto_update(config, {'latestVersion': '1.3.0', 'helperOutdated': True}) is True
    assert 'HELPER_VERSION = "1.3.0"' in script.read_text(encoding='utf-8')
    assert exec_calls and exec_calls[0][1][1] == str(script)
    assert helper.is_helper_outdated('1.2.0', '1.2.0') is False
    assert helper.is_helper_outdated('1.2.0', '1.3.0') is True


def test_watchdog_spawns_helper_only_when_lock_is_free(tmp_path, monkeypatch):
    monkeypatch.setenv('IHUI_PERSONAL_HELPER_HOME', str(tmp_path))
    helper = _load_helper()
    helper._save_config(_config())
    launched = []
    monkeypatch.setattr(helper, '_launch_helper_run', lambda: launched.append(True))

    class FakeLock:
        def close(self):
            pass

    monkeypatch.setattr(helper, '_acquire_single_instance', lambda: FakeLock())
    assert helper.watchdog_check_once() is True
    assert launched == [True]

    monkeypatch.setattr(helper, '_acquire_single_instance', lambda: None)
    assert helper.watchdog_check_once() is False
    assert launched == [True]


def test_watchdog_replaces_hung_helper_when_heartbeat_is_stale(tmp_path, monkeypatch):
    monkeypatch.setenv('IHUI_PERSONAL_HELPER_HOME', str(tmp_path))
    helper = _load_helper()
    config = _config()
    config['lastLoopAt'] = '2020-01-01T00:00:00+08:00'
    helper._save_config(config)
    assert helper._heartbeat_stale() is True
    launched = []
    killed = []

    class FakeLock:
        def close(self):
            pass

    locks = [None, FakeLock()]
    monkeypatch.setattr(helper, '_acquire_single_instance', lambda: locks.pop(0))
    monkeypatch.setattr(helper, '_kill_stale_helper', lambda: killed.append(True))
    monkeypatch.setattr(helper, '_launch_helper_run', lambda: launched.append(True))
    assert helper.watchdog_check_once() is True
    assert killed == [True] and launched == [True]
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
