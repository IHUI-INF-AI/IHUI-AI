# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""外部浏览器"用你自己电脑上的浏览器"单测(2026-09-16 立)。

覆盖 browser_hub 新增能力(不启动真实浏览器、不访问注册表真值):
- _resolve_browser_profile_name:Local State 的 profile.last_used 解析 + 兜底 Default
- _find_external_browser:按系统默认浏览器 ProgId 优先 Chromium 系候选
- _copy_browser_profile:登录态最小文件集复制 / Local State 改写 last_used /
  Preferences 退出态修正 / cookie 库缺失时降级(profile_used=False)且不抛异常
- launch_external_chrome:以"用户自己的浏览器 + 复制后的 profile"启动普通窗口
  (mock subprocess + playwright 附着),返回 meta.browser / profile_used

背景:用户反馈"外部浏览器打开的不是我自己电脑上的浏览器"——旧实现用全新空 profile,
窗口里没有登录态。新实现复制用户真实 profile 的登录态文件,窗口即用户日常浏览器。
"""

from __future__ import annotations

import asyncio
import json
import os
import shutil
import subprocess
import time
from pathlib import Path

import pytest

from app.services import browser_hub
from app.services.browser_hub import (
    BrowserHub,
    SystemBrowser,
    _copy_browser_profile,
    _find_external_browser,
    _resolve_browser_profile_name,
)


def _make_user_data(root: Path, profile_name: str = "Default", *, with_cookies: bool = True) -> Path:
    """构造一个假的浏览器 User Data 目录。"""
    profile = root / profile_name
    (profile / "Network").mkdir(parents=True, exist_ok=True)
    (root / "Local State").write_text(
        json.dumps({"profile": {"last_used": profile_name}}), encoding="utf-8"
    )
    (profile / "Preferences").write_text(
        json.dumps({"profile": {"exit_type": "Crashed", "exited_cleanly": False}}),
        encoding="utf-8",
    )
    if with_cookies:
        (profile / "Network" / "Cookies").write_bytes(b"SQLite format 3-fake-cookies")
    return root


# --- _resolve_browser_profile_name ---


def test_resolve_profile_name_uses_last_used(tmp_path: Path):
    """Local State 的 profile.last_used 存在对应目录 → 采用该 profile 名。"""
    user_data = _make_user_data(tmp_path / "ud", "Profile 1")
    assert _resolve_browser_profile_name(user_data) == "Profile 1"


def test_resolve_profile_name_fallback_default(tmp_path: Path):
    """Local State 缺失/损坏 → 兜底 Default。"""
    root = tmp_path / "ud"
    (root / "Default").mkdir(parents=True)
    assert _resolve_browser_profile_name(root) == "Default"


# --- _find_external_browser ---


def _fake_specs(tmp_path: Path, *, chrome: bool, edge: bool):
    chrome_exe = tmp_path / "chrome.exe"
    edge_exe = tmp_path / "msedge.exe"
    if chrome:
        chrome_exe.write_text("x", encoding="utf-8")
    if edge:
        edge_exe.write_text("x", encoding="utf-8")
    chrome_data = tmp_path / "Chrome User Data"
    edge_data = tmp_path / "Edge User Data"
    chrome_data.mkdir(exist_ok=True)
    edge_data.mkdir(exist_ok=True)
    return [
        ("Google Chrome", ("chrome",), [chrome_exe], chrome_data),
        ("Microsoft Edge", ("msedge", "edge"), [edge_exe], edge_data),
    ]


@pytest.mark.parametrize(
    ("progid", "expected"),
    [("ChromeHTML.ABCDEF", "Google Chrome"), ("MSEdgeHTM", "Microsoft Edge")],
)
def test_find_external_browser_prefers_system_default(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch, progid: str, expected: str
):
    """系统默认浏览器是 Chrome/Edge 时,优先用该浏览器(两者都装了也按默认选)。"""
    monkeypatch.setattr(browser_hub, "_browser_specs", lambda: _fake_specs(tmp_path, chrome=True, edge=True))
    monkeypatch.setattr(browser_hub, "_default_browser_progid", lambda: progid)
    browser = _find_external_browser()
    assert browser is not None and browser.name == expected


def test_find_external_browser_falls_back_when_default_missing(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
):
    """默认浏览器为 Edge 但 Edge 未安装 → 回退已安装的 Chrome(不返回 None)。"""
    monkeypatch.setattr(browser_hub, "_browser_specs", lambda: _fake_specs(tmp_path, chrome=True, edge=False))
    monkeypatch.setattr(browser_hub, "_default_browser_progid", lambda: "MSEdgeHTM")
    browser = _find_external_browser()
    assert browser is not None and browser.name == "Google Chrome"


def test_find_external_browser_none_when_no_browser(tmp_path: Path, monkeypatch: pytest.MonkeyPatch):
    """未安装任何 Chromium 系浏览器 → None(上层给出明确报错)。"""
    monkeypatch.setattr(browser_hub, "_browser_specs", lambda: _fake_specs(tmp_path, chrome=False, edge=False))
    monkeypatch.setattr(browser_hub, "_default_browser_progid", lambda: "ChromeHTML")
    assert _find_external_browser() is None


# --- _copy_browser_profile ---


def test_copy_browser_profile_copies_signin_state(tmp_path: Path):
    """复制 Local State / Preferences / Network/Cookies,并返回 profile_used=True。"""
    user_data = _make_user_data(tmp_path / "ud", "Profile 1")
    dest = tmp_path / "temp-profile"

    info = _copy_browser_profile(user_data, dest)

    assert info["profile_used"] is True
    assert info["profile_name"] == "Profile 1"
    assert "Network/Cookies" in info["copied"]
    assert (dest / "Default" / "Network" / "Cookies").read_bytes().startswith(b"SQLite")
    # Local State 改写 last_used=Default,保证临时 profile 名不一致也能被直接采用
    state = json.loads((dest / "Local State").read_text(encoding="utf-8"))
    assert state["profile"]["last_used"] == "Default"
    # 用户原 profile 不被改动
    src_state = json.loads((user_data / "Local State").read_text(encoding="utf-8"))
    assert src_state["profile"]["last_used"] == "Profile 1"


def test_copy_browser_profile_normalizes_exit_state(tmp_path: Path):
    """Preferences 退出态修正为正常,避免新窗口弹"是否恢复页面"。"""
    user_data = _make_user_data(tmp_path / "ud")
    dest = tmp_path / "temp-profile"

    _copy_browser_profile(user_data, dest)

    prefs = json.loads((dest / "Default" / "Preferences").read_text(encoding="utf-8"))
    assert prefs["profile"]["exit_type"] == "Normal"
    assert prefs["profile"]["exited_cleanly"] is True


def test_copy_browser_profile_degrades_without_cookies(tmp_path: Path):
    """cookie 库缺失 → profile_used=False + 记录 error,不抛异常(仍可打开登录页让用户登录)。"""
    user_data = _make_user_data(tmp_path / "ud", with_cookies=False)
    dest = tmp_path / "temp-profile"

    info = _copy_browser_profile(user_data, dest)

    assert info["profile_used"] is False
    assert info["error"]


# --- launch_external_chrome ---


# --- 用户真实 profile 检测(detect_login_from_profile,2026-09-16) ---


def test_domain_suffix_variants():
    """域名后缀推导:去掉最左子域;复合公共后缀(com.cn 等)取三段。"""
    from app.services.browser_hub import _domain_suffix

    assert _domain_suffix("https://passport.bilibili.com/login") == "bilibili.com"
    assert _domain_suffix("https://www.zhihu.com/signin") == "zhihu.com"
    assert _domain_suffix("https://juejin.cn/login") == "juejin.cn"
    assert _domain_suffix("https://www.people.com.cn/") == "people.com.cn"


def _make_cookie_db(user_data: Path, profile: str, rows: list[tuple[str, str]]) -> None:
    import sqlite3

    net = user_data / profile / "Network"
    net.mkdir(parents=True, exist_ok=True)
    con = sqlite3.connect(net / "Cookies")
    con.execute("create table cookies (name text, host_key text, value text)")
    con.executemany("insert into cookies (name, host_key, value) values (?, ?, 'enc')", rows)
    con.commit()
    con.close()


def test_read_profile_cookie_names_filters_by_domain(tmp_path: Path):
    """名称级检测只读明文 cookie 名(不解密),并按平台域名过滤。"""
    from app.services.browser_hub import read_profile_cookie_names

    user_data = tmp_path / "ud"
    _make_cookie_db(user_data, "Default", [
        ("SESSDATA", ".bilibili.com"),
        ("bili_jct", ".bilibili.com"),
        ("z_c0", ".zhihu.com"),
    ])
    names = read_profile_cookie_names(user_data, "bilibili.com")
    assert names == {"SESSDATA", "bili_jct"}
    assert "z_c0" in read_profile_cookie_names(user_data, "zhihu.com")


def test_read_profile_cookie_names_missing_db(tmp_path: Path):
    """cookie 库不存在 → 返回 None(=没读到);读到了但该域名无 cookie → 空集合。"""
    from app.services.browser_hub import read_profile_cookie_names

    assert read_profile_cookie_names(tmp_path / "none", "bilibili.com") is None
    user_data = tmp_path / "ud"
    _make_cookie_db(user_data, "Default", [("z_c0", ".zhihu.com")])
    assert read_profile_cookie_names(user_data, "segmentfault.com") == set()


async def _fake_save(
    user_id: str,
    platform: str,
    creds: dict[str, str],
    name: str,
    **_kwargs: object,
) -> int:
    # `verify_msg` 是 2026-09-27 "先验后写"那笔加上的关键字参数(库里已有凭据时,
    # 未通过校验的候选集不得覆盖它)。替身按 **kwargs 吸收,免得下次再加一个形参
    # 又把这条用例打成"替身签名过期"——那类红的症状是 TypeError,不是行为回归。
    return 42


def test_detect_login_from_profile_hit(tmp_path: Path, monkeypatch: pytest.MonkeyPatch):
    """名称命中 → 无窗口取值 → 关键字段校验通过 → 入库并返回 detected=True。"""
    from app.services import scan_login

    user_data = _make_user_data(tmp_path / "ud")
    exe = tmp_path / "chrome.exe"
    exe.write_text("x", encoding="utf-8")
    fake_browser = SystemBrowser(name="Google Chrome", exe=exe, user_data=user_data)

    monkeypatch.setattr(browser_hub, "_find_external_browser", lambda: fake_browser)
    monkeypatch.setattr(
        browser_hub, "read_profile_cookie_names",
        lambda user_data, domain="": {"SESSDATA", "bili_jct", "DedeUserID"},
    )

    async def _fake_read(_user_data=None):
        # 真实调用方要的是 (值, 归属域名) 两份 —— 域名是"这条 cookie 属不属于这一站"的判据,
        # 少了它整条按域名筛的路径就测不到(2026-09-27 那次混包事故的正身)。
        return (
            {"SESSDATA": "v1", "bili_jct": "v2", "DedeUserID": "v3", "_ga": "x"},
            {
                "SESSDATA": ".bilibili.com",
                "bili_jct": ".bilibili.com",
                "DedeUserID": ".bilibili.com",
                "_ga": ".google.com",
            },
        )

    # 2026-09-29 修:这里原先打的是 `read_profile_cookies`,而 09-27 起调用点改成了
    # `read_profile_cookies_with_domains`(两个名字都挂在 hub 上,旧补丁因此**打空**),
    # 后果不是"红得明白"而是测试真的去起一个本机 Chromium 读真实 profile ——
    # 既违反 §5 测试隔离,又让结论随机器状态漂移(本机实测 WinError 216 ⇒ detected=False)。
    monkeypatch.setattr(browser_hub.hub, "read_profile_cookies_with_domains", _fake_read)
    monkeypatch.setattr(scan_login, "_save_account_to_db", _fake_save)
    # 2026-10-11 修(CI run 38084051334):detect_login_from_profile 在入库前还会查
    # `_existing_account_row`(scan_login.py:2983 → get_db_conn → 真实 asyncpg 池),
    # CI 无 DATABASE_URL ⇒ RuntimeError 红。本条判据是"profile 命中 → 关键 cookie
    # 校验 → 入库并 detected",存量账号查询不在判据面上 —— 与 _save_account_to_db
    # 同一档桩掉,测试保持零 DB 依赖。
    async def _fake_existing_row(_user_id: str, _platform: str):
        return None

    monkeypatch.setattr(scan_login, "_existing_account_row", _fake_existing_row)
    saved_snapshots: list[dict[str, object]] = []

    def _fake_save_cookies_sync(user_id: str, platform: str, account_id: int, cookies):
        saved_snapshots.append({
            "user_id": user_id, "platform": platform, "account_id": account_id,
            "cookies": cookies,
        })
        return True

    from app.services.publish import login_profile_store
    monkeypatch.setattr(login_profile_store, "save_cookies_sync", _fake_save_cookies_sync)

    result = asyncio.run(scan_login.detect_login_from_profile("bilibili", "u1"))
    assert result["detected"] is True
    assert result["account_id"] == 42
    assert result["profile_available"] is True
    assert result["cookies_count"] == 3  # 统计类 _ga 被剔除
    assert saved_snapshots and saved_snapshots[0]["account_id"] == 42
    assert {c["domain"] for c in saved_snapshots[0]["cookies"]} == {".bilibili.com"}


def test_verify_login_candidate_uses_web_fallback_for_cookie_account(monkeypatch: pytest.MonkeyPatch):
    """开源中国仅 cookie 的浏览器登录态,校验也必须走网页兜底适配器而不是 native API。"""
    import inspect

    from app.services import scan_login
    from app.services.publish.oschina_web import OSChinaWebAdapter

    seen: dict[str, object] = {}

    async def _fake_verify(self, credentials):
        seen["db_account_id"] = getattr(self, "db_account_id", None)
        seen["cookies"] = sorted(credentials.keys())
        return True, "web cookie valid"

    monkeypatch.setattr(OSChinaWebAdapter, "verify_credentials", _fake_verify)
    ok, note = asyncio.run(
        scan_login.verify_login_candidate("oschina", {"BEC": "x", "sl-session": "y"}, 28)
    )
    assert inspect.iscoroutinefunction(OSChinaWebAdapter.verify_credentials)
    assert ok is True and "web cookie valid" in note
    assert seen["db_account_id"] == 28
    assert seen["cookies"] == ["BEC", "sl-session"]


def test_detect_login_from_profile_name_miss(tmp_path: Path, monkeypatch: pytest.MonkeyPatch):
    """名称级未命中 → 不取值、不入库,返回未检测到且 profile_available=True。"""
    from app.services import scan_login

    fake_browser = SystemBrowser(
        name="Google Chrome", exe=tmp_path / "chrome.exe", user_data=_make_user_data(tmp_path / "ud")
    )
    monkeypatch.setattr(browser_hub, "_find_external_browser", lambda: fake_browser)
    monkeypatch.setattr(
        browser_hub, "read_profile_cookie_names", lambda user_data, domain="": {"z_c0"}
    )  # 读到了,但没有 bilibili 的登录 cookie
    called = {"read": False}

    async def _fake_read(_user_data=None) -> dict[str, str]:
        called["read"] = True
        return {}

    monkeypatch.setattr(browser_hub.hub, "read_profile_cookies", _fake_read)

    result = asyncio.run(scan_login.detect_login_from_profile("bilibili", "u1"))
    assert result["detected"] is False
    assert result["profile_available"] is True
    assert called["read"] is False  # 名称未命中就不该付出取值的代价


def test_detect_login_from_profile_no_browser(monkeypatch: pytest.MonkeyPatch):
    """未安装可用浏览器 → 明确报错(前端可如实提示),不静默失败。"""
    from app.services import scan_login

    monkeypatch.setattr(browser_hub, "_find_external_browser", lambda: None)
    result = asyncio.run(scan_login.detect_login_from_profile("bilibili", "u1"))
    assert result["detected"] is False
    assert result["profile_available"] is False
    assert "浏览器" in (result["error"] or "")


class _FakeChromium:
    def __init__(self) -> None:
        self.cdp_url = ""

    def connect_over_cdp(self, url: str, timeout: int | None = None):  # noqa: ARG002
        self.cdp_url = url
        return _FakeBrowser()


class _FakeBrowser:
    def __init__(self) -> None:
        self.contexts = [_FakeContext()]

    def close(self) -> None:  # pragma: no cover - 仅清理路径调用
        pass


class _FakeContext:
    def __init__(self) -> None:
        self.pages = [_FakePage()]

    def new_page(self):  # pragma: no cover - 已有页面时不会走
        return _FakePage()


class _FakePage:
    def __init__(self) -> None:
        self.url = "about:blank"


class _FakePlaywright:
    def __init__(self) -> None:
        self.chromium = _FakeChromium()


class _FakeProc:
    def __init__(self) -> None:
        self.terminated = False

    def terminate(self) -> None:
        self.terminated = True


def test_close_session_removes_profile_copy(tmp_path: Path, monkeypatch: pytest.MonkeyPatch):
    """关闭外部浏览器会话必须删掉临时 profile(含用户登录态副本),并终止浏览器进程。

    2026-09-16 实测发现:terminate 异步 + rmtree(ignore_errors=True) 导致 27 份含 cookie
    副本的临时目录残留在 %TEMP%;本测试锁定"关闭即删干净"。
    """
    from app.services.browser_hub import BrowserSession

    profile_dir = tmp_path / "ihui-chrome-scan-fake"
    (profile_dir / "Default" / "Network").mkdir(parents=True)
    (profile_dir / "Default" / "Network" / "Cookies").write_bytes(b"SQLite format 3-fake")
    proc = _FakeProc()

    hub = BrowserHub()
    hub._started = True
    hub._playwright = _FakePlaywright()
    session = BrowserSession("s-close", _FakeContext(), _FakePage(), hub._executor, None)  # type: ignore[arg-type]
    hub._sessions["s-close"] = session
    hub._external_procs["s-close"] = (proc, _FakeBrowser(), str(profile_dir))

    try:
        assert asyncio.run(hub.close_session("s-close")) is True
    finally:
        hub._executor.shutdown(wait=False)

    assert proc.terminated is True
    assert not profile_dir.exists()


def test_unreadable_profile_is_not_reported_gone(tmp_path: Path, monkeypatch: pytest.MonkeyPatch, caplog: pytest.LogCaptureFixture):
    from app.services.browser_hub import BrowserSession

    profile_dir = tmp_path / "ihui-chrome-scan-blocked"
    cookie = profile_dir / "Default" / "Network" / "Cookies"
    cookie.parent.mkdir(parents=True)
    cookie.write_bytes(b"keep-cookies")
    proc = _FakeProc()
    hub = BrowserHub()
    hub._started = True
    hub._playwright = _FakePlaywright()
    session = BrowserSession("s-unread", _FakeContext(), _FakePage(), hub._executor, None)  # type: ignore[arg-type]
    hub._sessions["s-unread"] = session
    hub._external_procs["s-unread"] = (proc, _FakeBrowser(), str(profile_dir))
    monkeypatch.setattr(browser_hub.shutil, "rmtree", lambda *args, **kwargs: None)
    monkeypatch.setattr(browser_hub.time, "sleep", lambda *_args, **_kwargs: None)
    real_stat = os.stat

    def fake_stat(path, *args, **kwargs):
        if os.path.abspath(path) == os.path.abspath(profile_dir):
            raise PermissionError(13, "denied", path)
        return real_stat(path, *args, **kwargs)

    monkeypatch.setattr(browser_hub.os, "stat", fake_stat)
    try:
        assert asyncio.run(hub.close_session("s-unread")) is True
    finally:
        hub._executor.shutdown(wait=False)
    assert cookie.read_bytes() == b"keep-cookies"


def test_launch_external_chrome_uses_user_browser_and_profile(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
):
    """启动参数 = 用户浏览器 exe + 普通窗口(非 --app)+ 复制后的 profile(含用户登录态)。"""
    user_data = _make_user_data(tmp_path / "ud")
    exe = tmp_path / "chrome.exe"
    exe.write_text("x", encoding="utf-8")
    fake_browser = SystemBrowser(name="Google Chrome", exe=exe, user_data=user_data)
    monkeypatch.setattr(browser_hub, "_find_external_browser", lambda: fake_browser)

    spawned: list[list[str]] = []

    def _fake_popen(args: list[str], *a: object, **kw: object) -> _FakeProc:
        spawned.append([str(x) for x in args])
        return _FakeProc()

    monkeypatch.setattr(subprocess, "Popen", _fake_popen)

    hub = BrowserHub()
    hub._started = True
    hub._playwright = _FakePlaywright()

    try:
        _session, meta = asyncio.run(hub.launch_external_chrome("https://www.zhihu.com/signin"))
    finally:
        for sid in list(hub._sessions):
            hub._sessions.pop(sid, None)
        hub._executor.shutdown(wait=False)

    assert meta["browser"] == "Google Chrome"
    assert meta["profile_used"] is True
    assert len(spawned) == 1
    args = spawned[0]
    assert args[0] == str(exe)
    assert "--new-window" in args
    assert "https://www.zhihu.com/signin" in args
    assert not any(a.startswith("--app=") for a in args)
    # 启动用的 profile 目录里已经带上了用户浏览器的 cookie 库
    profile_arg = next(a for a in args if a.startswith("--user-data-dir="))
    profile_dir = Path(profile_arg.split("=", 1)[1])
    try:
        assert (profile_dir / "Default" / "Network" / "Cookies").exists()
        assert profile_dir != user_data
    finally:
        shutil.rmtree(profile_dir, ignore_errors=True)


def _old_scan_profile(root: Path, name: str) -> Path:
    profile = root / name
    cookie = profile / "Default" / "Network" / "Cookies"
    cookie.parent.mkdir(parents=True)
    cookie.write_bytes(b"keep-cookies")
    old = time.time() - 3 * 3600
    os.utime(profile, (old, old))
    return profile


def test_stale_scan_profile_is_removed(tmp_path: Path, monkeypatch: pytest.MonkeyPatch):
    """闲置超过 2 小时的扫码目录删掉,并只在确认不在之后计数。"""
    stale = _old_scan_profile(tmp_path, "ihui-chrome-scan-stale")
    fresh = tmp_path / "ihui-chrome-scan-fresh"
    fresh.mkdir()
    monkeypatch.setattr(browser_hub.tempfile, "gettempdir", lambda: str(tmp_path))
    assert browser_hub._cleanup_stale_scan_profiles() == 1
    assert not stale.exists()
    assert fresh.exists()


def test_unreadable_stale_profile_is_not_counted_removed(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
):
    """读不到闲置目录时不删,也不把它算进已清理。"""
    stale = _old_scan_profile(tmp_path, "ihui-chrome-scan-unread")
    cookie = stale / "Default" / "Network" / "Cookies"
    monkeypatch.setattr(browser_hub.tempfile, "gettempdir", lambda: str(tmp_path))

    def denied(path):
        raise PermissionError(13, "denied", path)

    monkeypatch.setattr(browser_hub.os.path, "getmtime", denied)
    assert browser_hub._cleanup_stale_scan_profiles() == 0
    assert cookie.read_bytes() == b"keep-cookies"


def test_delete_that_leaves_profile_is_not_counted(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
):
    """删除调用返回了但目录还在,不能记成已清理。"""
    stale = _old_scan_profile(tmp_path, "ihui-chrome-scan-stuck")
    cookie = stale / "Default" / "Network" / "Cookies"
    monkeypatch.setattr(browser_hub.tempfile, "gettempdir", lambda: str(tmp_path))
    monkeypatch.setattr(browser_hub.shutil, "rmtree", lambda *args, **kwargs: None)
    assert browser_hub._cleanup_stale_scan_profiles() == 0
    assert cookie.read_bytes() == b"keep-cookies"
