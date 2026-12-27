# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""云端扫码登录态存档单测(不连真实数据库)。

钉住三件事:
- 快照按 用户+平台+账号 归属加密存储,写进去能读回来;
- 定点重登读不到该账号的快照时返回空列表(调用方按全新扫码继续,绝不借别的号);
- 云端存储不可用时返回 None(调用方可回落本地缓存),不让扫码失败。
"""

from __future__ import annotations

import base64
import os
import secrets

import pytest

from app.services.publish import credentials_crypto, login_profile_store


class _FakeSession:
    def __init__(self) -> None:
        self.rows: dict[tuple[str, str, int], str] = {}
        self.executed: list[tuple[str, tuple]] = []

    def execute(self, sql: str, params=()) -> str:
        self.executed.append((sql, tuple(params)))
        user_id, platform, account_id, enc = params
        self.rows[(str(user_id), str(platform), int(account_id))] = str(enc)
        return "INSERT 0 1"

    def fetchrow(self, sql: str, params=()):
        if "account_id = $3" in sql:
            user_id, platform, account_id = params
            enc = self.rows.get((str(user_id), str(platform), int(account_id)))
            return {"state_enc": enc} if enc else None
        user_id, platform = params
        candidates = [
            (key, enc) for key, enc in self.rows.items()
            if key[0] == str(user_id) and key[1] == str(platform)
        ]
        if not candidates:
            return None
        candidates.sort(key=lambda item: item[0][2])
        return {"state_enc": candidates[-1][1]}


@pytest.fixture(autouse=True)
def _reset_crypto():
    old_key = credentials_crypto._KEY
    old_legacy = list(credentials_crypto._LEGACY_KEYS)
    os_key = os.environ.get("PUBLISH_CREDENTIALS_KEY")
    os.environ["PUBLISH_CREDENTIALS_KEY"] = base64.b64encode(
        secrets.token_bytes(32)
    ).decode()
    credentials_crypto._KEY = None
    credentials_crypto._LEGACY_KEYS = []
    yield
    credentials_crypto._KEY = old_key
    credentials_crypto._LEGACY_KEYS = old_legacy
    if os_key is None:
        os.environ.pop("PUBLISH_CREDENTIALS_KEY", None)
    else:
        os.environ["PUBLISH_CREDENTIALS_KEY"] = os_key


def _cookies(name: str = "sessionid", value: str = "v1") -> list[dict]:
    return [{
        "name": name,
        "value": value,
        "domain": ".weibo.com",
        "path": "/",
        "expires": -1,
        "httpOnly": True,
        "secure": True,
        "sameSite": "Lax",
    }]


def test_save_and_load_exact_account_roundtrip(monkeypatch):
    fake = _FakeSession()
    monkeypatch.setattr(login_profile_store, "_get_session", lambda: fake)
    assert login_profile_store.save_cookies_sync("u1", "weibo", 7, _cookies()) is True
    loaded = login_profile_store.load_cookies_sync("u1", "weibo", 7)
    assert loaded == _cookies()


def test_specific_account_never_borrows_other_account(monkeypatch):
    fake = _FakeSession()
    monkeypatch.setattr(login_profile_store, "_get_session", lambda: fake)
    login_profile_store.save_cookies_sync("u1", "weibo", 7, _cookies(value="A"))
    assert login_profile_store.load_cookies_sync("u1", "weibo", 8) == []


def test_latest_lookup_returns_most_recent_snapshot(monkeypatch):
    fake = _FakeSession()
    monkeypatch.setattr(login_profile_store, "_get_session", lambda: fake)
    login_profile_store.save_cookies_sync("u1", "weibo", 0, _cookies(value="old"))
    login_profile_store.save_cookies_sync("u1", "weibo", 7, _cookies(value="new"))
    loaded = login_profile_store.load_cookies_sync("u1", "weibo", None)
    assert loaded and loaded[0]["value"] == "new"


def test_missing_store_returns_none_for_fallback(monkeypatch):
    monkeypatch.setattr(login_profile_store, "_get_session", lambda: None)
    assert login_profile_store.load_cookies_sync("u1", "weibo", 7) is None
    assert login_profile_store.save_cookies_sync("u1", "weibo", 7, _cookies()) is False


def test_invalid_or_empty_cookies_not_saved(monkeypatch):
    fake = _FakeSession()
    monkeypatch.setattr(login_profile_store, "_get_session", lambda: fake)
    assert login_profile_store.save_cookies_sync("u1", "weibo", 7, []) is False
    assert login_profile_store.save_cookies_sync("u1", "weibo", 7, [{"name": "", "value": "x"}]) is False
    assert fake.executed == []


def test_normalize_cookies_drops_unknown_and_invalid_rows():
    rows = [
        {"name": "a", "value": "1", "domain": ".x.com", "path": "/", "unknown": "drop"},
        {"name": "b", "value": "2"},
        {"name": "", "value": "3", "domain": ".x.com"},
        "not-a-dict",
    ]
    out = login_profile_store.normalize_cookies(rows)
    assert len(out) == 1
    assert out[0]["name"] == "a"
    assert "unknown" not in out[0]


def test_restore_prefers_cloud_for_task_account(monkeypatch, tmp_path):
    from app.services import scan_login

    added: list[list[dict]] = []

    class Ctx:
        def add_cookies(self, cookies):
            added.append(cookies)

    monkeypatch.setattr(
        login_profile_store, "load_cookies_sync",
        lambda uid, plat, aid=None: _cookies(value=f"cloud-{aid}"),
    )
    task = scan_login.ScanTask(task_id="t1", user_id="u1", platform="weibo", account_id=7)
    n = scan_login._restore_session_cookies("weibo", Ctx(), task=task)
    assert n == 1
    assert added and added[0][0]["value"] == "cloud-7"


def test_known_account_does_not_fall_back_to_shared_local_file(monkeypatch, tmp_path):
    from app.services import scan_login

    local = tmp_path / "session-cookies.json"
    local.write_text(
        credentials_crypto.encrypt({"cookies": _cookies(value="stale-local")}), encoding="utf-8"
    )
    monkeypatch.setattr(login_profile_store, "load_cookies_sync", lambda uid, plat, aid=None: [])
    monkeypatch.setattr(scan_login, "_session_store_path", lambda plat: local)
    added: list[list[dict]] = []

    class Ctx:
        def add_cookies(self, cookies):
            added.append(cookies)

    task = scan_login.ScanTask(task_id="t1", user_id="u1", platform="weibo", account_id=7)
    assert scan_login._restore_session_cookies("weibo", Ctx(), task=task) == 0
    assert added == []


def test_build_credentials_from_profile_cookies_keeps_platform_only():
    cookies = [
        {"name": "z_c0", "value": "ok", "domain": ".zhihu.com", "path": "/"},
        {"name": "SUB", "value": "other-site", "domain": ".weibo.com", "path": "/"},
    ]
    creds = login_profile_store.build_credentials_from_profile_cookies("zhihu", cookies)
    assert creds is not None
    assert creds["z_c0"] == "ok"
    assert "SUB" not in creds
    jar = creds.get("__cookie_jar__")
    assert isinstance(jar, list) and len(jar) == 1 and jar[0]["name"] == "z_c0"


def test_build_credentials_from_profile_cookies_drops_expired():
    cookies = [
        {"name": "z_c0", "value": "live", "domain": ".zhihu.com", "expires": -1},
        {"name": "expired", "value": "dead", "domain": ".zhihu.com", "expires": 1},
    ]
    creds = login_profile_store.build_credentials_from_profile_cookies("zhihu", cookies)
    assert creds is not None
    assert "expired" not in creds
    assert all(item.get("name") != "expired" for item in creds.get("__cookie_jar__", []))


def test_build_credentials_from_profile_cookies_empty_or_unknown_returns_none():
    assert login_profile_store.build_credentials_from_profile_cookies("zhihu", []) is None
    assert login_profile_store.build_credentials_from_profile_cookies(
        "not-a-platform",
        [{"name": "z_c0", "value": "ok", "domain": ".zhihu.com"}],
    ) is None
    # 只有其他站点 cookie,过滤后为空 → 不返回空凭证
    assert login_profile_store.build_credentials_from_profile_cookies(
        "zhihu",
        [{"name": "SUB", "value": "x", "domain": ".weibo.com"}],
    ) is None


def test_save_session_cookies_writes_cloud_and_local(monkeypatch, tmp_path):
    from app.services import scan_login

    local = tmp_path / "session-cookies.json"
    monkeypatch.setattr(scan_login, "_session_store_path", lambda plat: local)
    saved: list[tuple] = []
    monkeypatch.setattr(
        login_profile_store, "save_cookies_sync",
        lambda uid, plat, aid, cookies: saved.append((uid, plat, aid, cookies)) or True,
    )

    class Ctx:
        def storage_state(self):
            return {"cookies": _cookies(), "origins": []}

    task = scan_login.ScanTask(task_id="t1", user_id="u1", platform="weibo", account_id=7)
    scan_login._save_session_cookies("weibo", Ctx(), task=task)
    assert saved and saved[0][0] == "u1" and saved[0][2] == 7
    assert task._session_cookies_snapshot == _cookies()
    assert local.exists()
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
