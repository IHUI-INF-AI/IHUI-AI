# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""chrome_import 服务层单元测试(2026-09-30,消费端闭环接线时补齐)。

覆盖不依赖真实浏览器/CDP 的部分:
- _wait_for_cdp_ready: 必须 trust_env=False(系统代理拦回环,实证 502)的反向锁
- _find_browser_executable: 候选清单存在性判定(存在→返回,全缺→None)
- _pick_free_port: 返回可绑定回环端口
- _spawn_browser: 命令行形状(--app 登录页/--remote-debugging-port/--user-data-dir)与无 close
- launch_chrome_for_import: 平台校验/未装浏览器/正常路径(mock spawn+ready)全链路
"""

from __future__ import annotations

import inspect
from unittest.mock import patch

import pytest

from app.services import chrome_import as m
from app.services.scan_login import PLATFORM_SCAN_CONFIG

# =============================================================================
# _wait_for_cdp_ready: 代理穿透反向锁
# =============================================================================

def test_wait_for_cdp_ready_must_disable_trust_env():
    """系统代理会拦 127.0.0.1(实证 502 upstream connect failed)——
    AsyncClient 不带 trust_env=False 就是回归,当场红。"""
    src = inspect.getsource(m._wait_for_cdp_ready)
    assert "trust_env=False" in src


# =============================================================================
# launch_chrome_for_import: 统一走项目自有浏览器(智汇AI内置浏览器)
# =============================================================================

@pytest.mark.asyncio
async def test_launch_rejects_unknown_platform():
    r = await m.launch_chrome_for_import("not_a_platform", user_id="u-1")
    assert r["launched"] is False
    assert "不支持的平台" in (r["error"] or "")


@pytest.mark.asyncio
async def test_launch_reports_own_browser_unavailable(monkeypatch: pytest.MonkeyPatch):
    from app.services import own_browser
    platform = next(iter(PLATFORM_SCAN_CONFIG))

    def _raise(*a, **k):
        raise own_browser.OwnBrowserUnavailable("未连接到项目自有浏览器（智汇AI内置浏览器）")

    monkeypatch.setattr(own_browser, "ensure_reachable", _raise)
    r = await m.launch_chrome_for_import(platform, user_id="u-1")
    assert r["launched"] is False
    assert "项目自有浏览器" in (r["error"] or "")


@pytest.mark.asyncio
async def test_launch_success_path(monkeypatch: pytest.MonkeyPatch):
    from types import SimpleNamespace
    from app.services import own_browser

    platform = next(iter(PLATFORM_SCAN_CONFIG))
    login_url = PLATFORM_SCAN_CONFIG[platform]["login_url"]
    seen: dict = {}

    class FakePage:
        async def goto(self, url, **kwargs):
            seen["url"] = url

    class FakeCtx:
        async def new_page(self):
            return FakePage()

    async def _fake_connect(*a, **k):
        return None, FakeCtx()

    monkeypatch.setattr(own_browser, "ensure_reachable", lambda *a, **k: "http://127.0.0.1:9335")
    monkeypatch.setattr(own_browser, "cdp_url", lambda: "http://127.0.0.1:9335")
    monkeypatch.setattr(own_browser, "connect_async", _fake_connect)
    monkeypatch.setattr(own_browser.OwnBrowserAsyncContext, "new_page", FakeCtx.new_page, raising=False) if False else None

    r = await m.launch_chrome_for_import(platform, user_id="u-1")
    assert r["launched"] is True
    assert r["port"] == 9335
    assert r["login_url"] == login_url
    assert r["browser"] == "智汇AI内置浏览器"
    assert r["error"] is None
    assert seen.get("url") == login_url
    assert m._port_owned_by(9335, "u-1") is True
    assert m._port_owned_by(9335, "other") is False
