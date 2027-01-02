# 停用且密文永久不可解的陈旧账号自动回收 + 停用行同版本重推不刷 info 噪音
from __future__ import annotations

from datetime import UTC, datetime, timedelta
from typing import Any

from app.services import checkin_store

_NOW = datetime.now(UTC)


class _RecLogger:
    def __init__(self) -> None:
        self.infos: list[tuple[str, tuple[Any, ...]]] = []
        self.debugs: list[tuple[str, tuple[Any, ...]]] = []
        self.warnings: list[tuple[str, tuple[Any, ...]]] = []

    def info(self, msg: str, *args: Any) -> None:
        self.infos.append((msg, args))

    def debug(self, msg: str, *args: Any) -> None:
        self.debugs.append((msg, args))

    def warning(self, msg: str, *args: Any) -> None:
        self.warnings.append((msg, args))


class _BackfillConn:
    def __init__(self, legacy_rows: list[dict[str, Any]]) -> None:
        self.legacy_rows = legacy_rows
        self.deletes: list[list[int]] = []

    async def fetch(self, sql: str, *args: object) -> list[dict[str, Any]]:
        s = " ".join(sql.split())
        if "WHERE identity_key = ''" in s:
            return self.legacy_rows
        if "WHERE identity_key <> ''" in s:
            return []
        if "COALESCE(device_map->>'pool_account_id', '') <> ''" in s:
            return []
        raise AssertionError(f"意外 fetch: {s}")

    async def fetchrow(self, sql: str, *args: object) -> None:
        raise AssertionError(f"意外 fetchrow: {sql}")

    async def fetchval(self, sql: str, *args: object) -> None:
        return None

    async def execute(self, sql: str, *args: object) -> str:
        if "DELETE FROM checkin_accounts WHERE id = ANY" in sql:
            self.deletes.append(list(args[0]))  # type: ignore[arg-type]
            return f"DELETE {len(args[0])}"  # type: ignore[arg-type]
        return "UPDATE 0"


class _FakePool:
    def __init__(self, conn: Any) -> None:
        self.conn = conn

    def acquire(self) -> Any:
        conn = self.conn

        class _Ctx:
            async def __aenter__(self) -> Any:
                return conn

            async def __aexit__(self, *_a: object) -> bool:
                return False

        return _Ctx()


async def test_backfill_purges_only_stale_disabled_unreadable_non_pool_rows(
    monkeypatch: Any,
) -> None:
    def _row(
        id_: int,
        *,
        enabled: bool,
        age_days: int,
        dm: dict[str, Any] | None = None,
    ) -> dict[str, Any]:
        return {
            "id": id_,
            "owner_user_id": "owner-uuid",
            "platform": "qoder",
            "jwt_enc": b"lost-old-key",
            "device_map": dm or {},
            "enabled": enabled,
            "updated_at": _NOW - timedelta(days=age_days),
        }

    conn = _BackfillConn(
        [
            _row(18, enabled=False, age_days=30),  # 符合回收条件
            _row(19, enabled=False, age_days=30, dm={"pool_account_id": "pool-x"}),  # 号池锚点保留
            _row(20, enabled=False, age_days=1),  # 宽限期内保留
            _row(21, enabled=True, age_days=30),  # 启用行只告警不删
        ]
    )
    logger = _RecLogger()

    async def _pool() -> _FakePool:
        return _FakePool(conn)

    def _boom(_blob: Any) -> str:
        raise ValueError("JWT 密文解密失败(密钥不匹配或密文损坏)")

    monkeypatch.setattr(checkin_store, "get_shared_pool", _pool)
    monkeypatch.setattr(checkin_store, "_decrypt_jwt", _boom)
    monkeypatch.setattr(checkin_store, "logger", logger)

    await checkin_store.backfill_identity_and_dedup()

    assert conn.deletes == [[18]], f"只许清 18,实得 {conn.deletes}"
    assert any("已清理停用且密文永久不可解的陈旧账号" in m for m, _ in logger.infos)
    # 启用坏号仍告警(必须有人知道);停用行只进 debug,不刷 warning 噪音
    assert len(logger.warnings) == 1 and "21" in str(logger.warnings[0][1])
    assert logger.debugs and all("18" not in str(args) for _, args in logger.debugs)


async def test_disabled_same_version_pool_repush_logs_debug_not_info(monkeypatch: Any) -> None:
    existing = {
        "id": 20,
        "owner_user_id": "owner-uuid",
        "name": "18643389808 · 82f3b435",
        "device_map": {"pool_uid": "u-1", "pool_cred_version": 67},
        "enabled": False,
        "account_group": "pool",
        "platform": "workbuddy",
        "jwt_enc": b"readable",
        "created_at": _NOW,
        "updated_at": _NOW,
    }
    conn = _BackfillConn([])
    logger = _RecLogger()

    async def _pool() -> _FakePool:
        return _FakePool(conn)

    monkeypatch.setattr(checkin_store, "get_shared_pool", _pool)
    monkeypatch.setattr(checkin_store, "_encrypt_jwt", lambda _v: b"enc")
    monkeypatch.setattr(checkin_store, "_decrypt_jwt_detail", lambda _blob: ("jwt", 0))
    monkeypatch.setattr(checkin_store, "extract_display_name", lambda _jwt, _dm: None)
    monkeypatch.setattr(checkin_store, "logger", logger)

    class _RowConn:
        async def fetchrow(self, sql: str, *args: object) -> dict[str, Any]:
            return existing

    conn2 = _RowConn()

    async def _pool_factory() -> _Pool2:
        return _Pool2(conn2)

    monkeypatch.setattr(checkin_store, "get_shared_pool", _pool_factory)

    await checkin_store.create_account(
        "owner-uuid",
        "18643389808",
        "opaque-token",
        {"pool_uid": "u-1", "pool_cred_version": 4},
        platform="workbuddy",
    )

    assert logger.infos == [], f"停用行同版本重推不得再刷 info: {logger.infos}"
    assert any("pool 同步版本不前进" in m for m, _ in logger.debugs)


class _Pool2:
    def __init__(self, conn: Any) -> None:
        self.conn = conn

    def acquire(self) -> Any:
        conn = self.conn

        class _Ctx:
            async def __aenter__(self) -> Any:
                return conn

            async def __aexit__(self, *_a: object) -> bool:
                return False

        return _Ctx()


async def _pool2(conn: Any) -> _Pool2:
    return _Pool2(conn)

