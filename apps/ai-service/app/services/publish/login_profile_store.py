# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""发布账号的扫码登录态云端存档（PostgreSQL，按账号归属加密）。

为什么需要它
------------
旧实现把“复用登录态”的快照（session-cookies.json）只写在部署机本地
``scan-profiles/<平台>/`` 下。换一台机器、清理一次 data 目录，登录态就随
本地文件一起消失，和“账号跟着人走、数据上云”的目标相反。这里把同一份
cookie 快照（AES-256-GCM，与账号凭据同一把密钥）写到云端数据库，按
``(user_id, platform, account_id)`` 归属：

- 定点重登（已知 ``account_id``）只认该账号自己的云端快照，绝不回落到
  同平台另一账号的本地共享档，避免把 A 的登录态写进 B；
- 新扫码/普通扫码（``account_id`` 未知或为空）读取该用户该平台最近一份
  云端快照，作为“免扫码复用”的来源；
- 云端不可用（无 DSN/数据库抖动）返回 ``None``，调用方回落到本地快照，
  不影响旧行为；读到了但解不开返回空列表，按无缓存继续，不拿错档顶替。

同步桥接沿用仓内唯一实现 ``app.core.pg_sync.SyncPgSession``，不另起连接
池，也不把主事件循环的 asyncpg 连接跨线程借用。
"""

from __future__ import annotations

import os
import threading
import time
from typing import Any

from app.core.logging import get_logger

logger = get_logger(__name__)

_DDL = """
CREATE TABLE IF NOT EXISTS publish_login_profiles (
    user_id VARCHAR(64) NOT NULL,
    platform VARCHAR(32) NOT NULL,
    account_id BIGINT NOT NULL DEFAULT 0,
    state_enc TEXT NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (user_id, platform, account_id)
)
"""

_ALLOWED_COOKIE_FIELDS = (
    "name", "value", "domain", "path", "expires", "httpOnly", "secure", "sameSite",
)

_SESSION = None
_SESSION_DSN = ""
_SESSION_LOCK = threading.Lock()


def _dsn() -> str:
    return (os.environ.get("DATABASE_URL") or "").strip()


def _get_session() -> Any:
    """惰性建立同步 PG 会话；无 DSN 返回 None（调用方回落本地）。"""
    global _SESSION, _SESSION_DSN
    dsn = _dsn()
    if not dsn:
        return None
    with _SESSION_LOCK:
        if _SESSION is not None and dsn == _SESSION_DSN:
            return _SESSION
        if _SESSION is not None:
            try:
                _SESSION.close()
            except Exception:  # noqa: BLE001 —— 切换 DSN 时清理失败不拦新连接
                pass
        from app.core.pg_sync import SyncPgSession

        _SESSION = SyncPgSession(dsn, schema=(_DDL,), timeout=10.0)
        _SESSION_DSN = dsn
        return _SESSION


def normalize_cookies(cookies: Any) -> list[dict[str, Any]]:
    """把 Playwright storage_state 的 cookies 裁成可回种的合法字段。"""
    if not isinstance(cookies, list):
        return []
    out: list[dict[str, Any]] = []
    for item in cookies:
        if not isinstance(item, dict):
            continue
        name = str(item.get("name") or "").strip()
        value = item.get("value")
        if not name or value is None:
            continue
        row: dict[str, Any] = {"name": name, "value": str(value)}
        for key in _ALLOWED_COOKIE_FIELDS:
            if key in ("name", "value") or key not in item:
                continue
            val = item.get(key)
            if val is None:
                continue
            if key == "expires":
                try:
                    num = float(val)
                except (TypeError, ValueError):
                    continue
                row[key] = num if num > 0 else -1
            elif key in ("httpOnly", "secure"):
                row[key] = bool(val)
            elif key == "sameSite":
                if str(val) in ("Strict", "Lax", "None"):
                    row[key] = str(val)
            else:
                row[key] = str(val)
        if "domain" not in row and "url" not in row:
            continue
        out.append(row)
    return out


def _encode_cookies(cookies: list[dict[str, Any]]) -> str:
    from app.services.publish.credentials_crypto import encrypt

    return encrypt({"cookies": cookies})


def _decode_cookies(text: str) -> list[dict[str, Any]]:
    from app.services.publish.credentials_crypto import decrypt

    data = decrypt(text)
    if not isinstance(data, dict):
        return []
    return normalize_cookies(data.get("cookies"))


def save_cookies_sync(
    user_id: str, platform: str, account_id: int | None, cookies: Any
) -> bool:
    """把一份登录态快照加密后写入云端；云端不可用/无有效 cookie 返回 False。"""
    uid = str(user_id or "").strip()
    plat = str(platform or "").strip()
    normalized = normalize_cookies(cookies)
    if not uid or not plat or not normalized:
        return False
    try:
        session = _get_session()
        if session is None:
            return False
        enc = _encode_cookies(normalized)
        session.execute(
            """
            INSERT INTO publish_login_profiles (user_id, platform, account_id, state_enc)
            VALUES ($1, $2, $3, $4)
            ON CONFLICT (user_id, platform, account_id) DO UPDATE
            SET state_enc = EXCLUDED.state_enc, updated_at = NOW()
            """,
            (uid[:64], plat[:32], int(account_id or 0), enc),
        )
        return True
    except Exception as e:  # noqa: BLE001 —— 云端快照失败不能拦扫码主流程
        logger.info("[login-profile] 云端登录态保存跳过: %s", type(e).__name__)
        return False


def load_cookies_sync(
    user_id: str, platform: str, account_id: int | None = None
) -> list[dict[str, Any]] | None:
    """读取云端登录态快照。

    返回 ``None`` = 云端存储不可用（无 DSN/异常），调用方可回落本地；
    返回 ``[]`` = 云端可用但没有该账号/解不开的快照；
    返回非空列表 = 可直接 add_cookies 的 cookie 列表。
    """
    uid = str(user_id or "").strip()
    plat = str(platform or "").strip()
    if not uid or not plat:
        return None
    try:
        session = _get_session()
        if session is None:
            return None
        if account_id is not None:
            row = session.fetchrow(
                "SELECT state_enc FROM publish_login_profiles "
                "WHERE user_id = $1 AND platform = $2 AND account_id = $3",
                (uid[:64], plat[:32], int(account_id)),
            )
        else:
            row = session.fetchrow(
                "SELECT state_enc FROM publish_login_profiles "
                "WHERE user_id = $1 AND platform = $2 "
                "ORDER BY updated_at DESC LIMIT 1",
                (uid[:64], plat[:32]),
            )
        if not row:
            return []
        return _decode_cookies(str(row["state_enc"]))
    except Exception as e:  # noqa: BLE001 —— 读不到按无缓存继续
        logger.info("[login-profile] 云端登录态读取失败(按无缓存继续): %s", type(e).__name__)
        return []


def build_credentials_from_profile_cookies(
    platform: str, cookies: Any
) -> dict[str, Any] | None:
    """把云端登录态快照还原成发布账号可用的凭证字典。

    复用平台 cookie 归属表过滤(只保留本站 cookie),并把完整 cookie jar 一并
    放进 ``__cookie_jar__``,让下游适配器与 Cookie 保活拿到完整域/路径/过期语义。
    平台未知或过滤后为空时返回 None,不拿空凭证覆盖账号。
    """
    normalized = normalize_cookies(cookies)
    if not normalized:
        return None
    now = time.time()
    normalized = [
        item for item in normalized
        if not (
            isinstance(item.get("expires"), (int, float))
            and 0 < float(item["expires"]) <= now
        )
    ]
    if not normalized:
        return None
    flat: dict[str, str] = {}
    domains: dict[str, str] = {}
    for item in normalized:
        name = item["name"]
        flat[name] = str(item["value"])
        domains.setdefault(name, str(item.get("domain") or ""))
    try:
        from app.services.scan_login import PLATFORM_SCAN_CONFIG
        from app.services.publish.platform_cookie_domains import filter_platform_cookies

        cfg = PLATFORM_SCAN_CONFIG.get(platform)
        if not cfg:
            return None
        result = filter_platform_cookies(
            platform=platform,
            cookies=flat,
            domains_by_name=domains,
            login_cookie_patterns=cfg["success_cookies"],
        )
        kept = dict(result.kept)
    except Exception as e:  # noqa: BLE001 —— 归属规则缺失按无法还原处理
        logger.info("[login-profile] 云端登录态还原凭证跳过: %s", type(e).__name__)
        return None
    if not kept:
        return None
    jar = [item for item in normalized if item.get("name") in kept]
    if jar:
        kept["__cookie_jar__"] = jar
    return kept


def reset_session_for_tests() -> None:
    """测试辅助：清掉缓存的同步会话。"""
    global _SESSION, _SESSION_DSN
    with _SESSION_LOCK:
        _SESSION = None
        _SESSION_DSN = ""
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
