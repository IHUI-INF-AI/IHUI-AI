# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""checkin_store 日参数收口用例 —— 2026-10-17 线上 500 根因修的防回潮锁。

根因:asyncpg 的 date 参数走**客户端编码**(date_codec 内部调 `.toordinal()`),
只吃 `datetime.date` 对象;`checkin.py` / `checkin_scheduler.py` 把
`datetime.now(_CN_TZ).date().isoformat()` 产出的 **str** 传进
`sum_credits_delta_for_day` / `upsert_credits_daily`,SQL 里服务端 `$3::date`
的 cast 救不了客户端 ⇒ 必抛 `DataError: str object has no attribute 'toordinal'`。
2026-10-17 实测:`POST /api/checkin/accounts/{18,19,22,23}/query_credits`
连炸 4 次 500(用户可见)、08:10 积分快照 job 整轮 0 成功(当天趋势缺格)。

本文件锁三层:
① `_coerce_day` 纯函数双向语义(str→date / date 透传);
② 两个 DB 入口**真会把 date 对象交给 asyncpg** —— monkeypatch pool 捕获实参,
   不连库、不mock掉被测函数本身(此前 47 绿测试全在 mock 这些函数,所以没抓住);
③ 两个调用点不得回退成 `.date().isoformat()` 产 str(源码形状锁,防下一个人"顺手"改回)。
"""

from __future__ import annotations

from datetime import date
from pathlib import Path

import pytest

from app.services import checkin_store


class _FakeConn:
    def __init__(self) -> None:
        self.fetchrow_args: tuple[object, ...] | None = None
        self.execute_args: tuple[object, ...] | None = None

    async def fetchrow(self, _sql: str, *args: object) -> dict[str, int]:
        self.fetchrow_args = args
        return {"gained": 0}

    async def execute(self, _sql: str, *args: object) -> None:
        self.execute_args = args


class _FakePool:
    def __init__(self) -> None:
        self.conn = _FakeConn()

    def acquire(self):
        outer = self

        class _Ctx:
            async def __aenter__(self):
                return outer.conn

            async def __aexit__(self, *_a: object) -> bool:
                return False

        return _Ctx()


class _FakePoolFactory:
    """记录被调次数,顺带证明我们没真连库。"""

    def __init__(self) -> None:
        self.pool = _FakePool()
        self.calls = 0

    async def __call__(self):
        self.calls += 1
        return self.pool


async def test_coerce_day_str_to_date():
    """str 形态的日期被收口成 date(asyncpg 客户端编码唯一接受的形态)。"""
    assert checkin_store._coerce_day("2026-10-17") == date(2026, 10, 17)


async def test_coerce_day_date_passthrough():
    """已是 date 的对象原样透传,不做无谓转换。"""
    d = date(2026, 10, 17)
    assert checkin_store._coerce_day(d) is d


def test_load_fernets_env_and_file_same_key_does_not_crash(monkeypatch, tmp_path):
    """env 与密钥文件同时存在且同钥时不得因 Fernet 私有属性缺失把所有密文判死。"""
    from cryptography.fernet import Fernet

    key = Fernet.generate_key()
    key_file = tmp_path / "checkin_fernet_key"
    key_file.write_bytes(key)
    monkeypatch.setenv("CHECKIN_FERNET_KEY", key.decode())
    monkeypatch.delenv("CHECKIN_FERNET_KEY_LEGACY", raising=False)
    monkeypatch.setattr(checkin_store, "_KEY_FILE", str(key_file))
    monkeypatch.setattr(checkin_store, "_LEGACY_KEY_FILES", ())
    primary, ring, source = checkin_store._load_fernets()
    assert source == "env CHECKIN_FERNET_KEY"
    assert ring == []
    assert primary.decrypt(primary.encrypt(b"ok")) == b"ok"


def test_load_fernets_different_file_key_enters_ring(monkeypatch, tmp_path):
    """env 主钥与文件旧钥不同：旧钥进解密环，历史密文仍可读。"""
    from cryptography.fernet import Fernet

    env_key = Fernet.generate_key()
    file_key = Fernet.generate_key()
    key_file = tmp_path / "checkin_fernet_key"
    key_file.write_bytes(file_key)
    monkeypatch.setenv("CHECKIN_FERNET_KEY", env_key.decode())
    monkeypatch.delenv("CHECKIN_FERNET_KEY_LEGACY", raising=False)
    monkeypatch.setattr(checkin_store, "_KEY_FILE", str(key_file))
    monkeypatch.setattr(checkin_store, "_LEGACY_KEY_FILES", ())
    primary, ring, _source = checkin_store._load_fernets()
    assert len(ring) == 1
    assert ring[0].decrypt(ring[0].encrypt(b"legacy")) == b"legacy"
    assert checkin_store._fernet_same(ring[0], primary) is False


def test_load_fernets_recovers_from_db_backup_when_file_and_env_missing(monkeypatch, tmp_path):
    """换机/丢密钥文件+env 缺失：从云端密钥托管恢复同一把主密钥并写回本地，历史密文仍可解。"""
    from cryptography.fernet import Fernet

    key_text = Fernet.generate_key().decode()
    key_file = tmp_path / "checkin_fernet_key"
    monkeypatch.delenv("CHECKIN_FERNET_KEY", raising=False)
    monkeypatch.delenv("CHECKIN_FERNET_KEY_LEGACY", raising=False)
    monkeypatch.setattr(checkin_store, "_KEY_FILE", str(key_file))
    monkeypatch.setattr(checkin_store, "_LEGACY_KEY_FILES", ())
    monkeypatch.setattr(checkin_store, "_load_db_key_backups", lambda: [key_text])
    stored: list[str] = []
    monkeypatch.setattr(checkin_store, "_store_db_key_backup", lambda t: stored.append(t))

    primary, ring, source = checkin_store._load_fernets()
    assert source == "db-backup"
    assert ring == []
    assert key_file.read_text().strip() == key_text
    assert primary.decrypt(Fernet(key_text).encrypt(b"ok")) == b"ok"
    assert stored == [key_text]


def test_load_fernets_db_backup_other_keys_enter_ring(monkeypatch, tmp_path):
    """本地 env 主钥与云端托管的历史钥不同：历史钥进解密环，旧密文仍可读。"""
    from cryptography.fernet import Fernet

    env_key = Fernet.generate_key().decode()
    old_key = Fernet.generate_key().decode()
    monkeypatch.setenv("CHECKIN_FERNET_KEY", env_key)
    monkeypatch.delenv("CHECKIN_FERNET_KEY_LEGACY", raising=False)
    monkeypatch.setattr(checkin_store, "_KEY_FILE", str(tmp_path / "no_file"))
    monkeypatch.setattr(checkin_store, "_LEGACY_KEY_FILES", ())
    monkeypatch.setattr(checkin_store, "_load_db_key_backups", lambda: [old_key])
    monkeypatch.setattr(checkin_store, "_store_db_key_backup", lambda _t: None)

    primary, ring, source = checkin_store._load_fernets()
    assert source == "env CHECKIN_FERNET_KEY"
    assert len(ring) == 1
    assert ring[0].decrypt(Fernet(old_key).encrypt(b"legacy")) == b"legacy"


async def test_reencrypt_legacy_jwts_rewrites_only_legacy(monkeypatch):
    """旧密钥解开的行必须用主密钥重写;主密钥行不动,坏密文只计数。"""
    from cryptography.fernet import Fernet

    primary = Fernet(Fernet.generate_key())
    legacy = Fernet(Fernet.generate_key())
    monkeypatch.setattr(checkin_store, "_fernet", primary)
    monkeypatch.setattr(checkin_store, "_legacy_fernets", [legacy])
    monkeypatch.setattr(checkin_store, "_load_fernet", lambda: primary)

    rows = [
        {"id": 1, "jwt_enc": legacy.encrypt(b"jwt-legacy")},
        {"id": 2, "jwt_enc": primary.encrypt(b"jwt-primary")},
        {"id": 3, "jwt_enc": b"not-a-fernet-token"},
    ]

    class _Conn:
        def __init__(self) -> None:
            self.executed: list[tuple[object, ...]] = []

        async def fetch(self, _sql: str) -> list[dict[str, object]]:
            return rows

        async def execute(self, _sql: str, *args: object) -> None:
            self.executed.append(args)

    class _Pool:
        def __init__(self) -> None:
            self.conn = _Conn()

        def acquire(self):
            outer = self

            class _Ctx:
                async def __aenter__(self):
                    return outer.conn

                async def __aexit__(self, *_a: object) -> bool:
                    return False

            return _Ctx()

    pool = _Pool()

    async def _factory():
        return pool

    monkeypatch.setattr(checkin_store, "get_shared_pool", _factory)
    stats = await checkin_store.reencrypt_legacy_jwts(dry_run=False)

    assert stats == {"total": 3, "primary": 1, "rewritten": 1, "undecryptable": 1}
    assert len(pool.conn.executed) == 1
    row_id, ciphertext = pool.conn.executed[0]
    assert row_id == 1
    assert primary.decrypt(ciphertext).decode() == "jwt-legacy"


async def test_sum_credits_delta_binds_date_object(monkeypatch):
    """str 进来,交给 asyncpg 的第三个参数也必须是 date 对象。"""
    factory = _FakePoolFactory()
    monkeypatch.setattr(checkin_store, "get_shared_pool", factory)
    gained = await checkin_store.sum_credits_delta_for_day(18, "dev-anonymous", "2026-10-17")
    assert gained == 0
    assert factory.calls == 1
    bound = factory.pool.conn.fetchrow_args[2]
    assert isinstance(
        bound, date
    ), f"绑定参数必须是 date 对象(str 会在 asyncpg date_encode 抛 DataError),实得 {type(bound).__name__}"


async def test_upsert_credits_daily_binds_date_object(monkeypatch):
    """upsert 同型:第三个参数(day)必须是 date 对象。"""
    factory = _FakePoolFactory()
    monkeypatch.setattr(checkin_store, "get_shared_pool", factory)
    await checkin_store.upsert_credits_daily(18, "dev-anonymous", "2026-10-17", 100, 5)
    bound = factory.pool.conn.execute_args[2]
    assert isinstance(
        bound, date
    ), f"绑定参数必须是 date 对象(str 会在 asyncpg date_encode 抛 DataError),实得 {type(bound).__name__}"


async def test_sum_and_upsert_accept_date_directly(monkeypatch):
    """调用方直接传 date 对象时两条路都通(根因修后的正形态)。"""
    factory = _FakePoolFactory()
    monkeypatch.setattr(checkin_store, "get_shared_pool", factory)
    today = date(2026, 10, 17)
    assert await checkin_store.sum_credits_delta_for_day(18, "dev-anonymous", today) == 0
    await checkin_store.upsert_credits_daily(18, "dev-anonymous", today, 100, 0)
    assert factory.pool.conn.execute_args[2] is today


def test_callers_do_not_regress_to_isoformat_str():
    """源码形状锁:两个调用点不得回退成 `.date().isoformat()` 产 str。

    注意只锁这个形态本身 —— `checkin.py` 里趋势接口的 `(today - timedelta(...))
    .isoformat()` 是给前端的展示列表(其 SQL 出口用 to_char 产 str,by_day 的
    key 也是 str),不绑 date 参数,不得误伤。
    """
    root = Path(__file__).resolve().parents[1]  # apps/ai-service
    for rel in ("app/routers/checkin.py", "app/services/checkin_scheduler.py"):
        src = (root / rel).read_text(encoding="utf-8")
        assert (
            ".date().isoformat()" not in src
        ), f"{rel} 回退成 .date().isoformat() 产 str ⇒ 2026-10-17 的 500 回归"


# ---------------------------------------------------------------------------
# 2026-11-03 号池同名冲突:确定性后缀建行(反向例:撤掉则 ValueError 复现)
# ---------------------------------------------------------------------------


def test_pool_conflict_alias_is_deterministic_and_tail_based():
    alias = checkin_store.pool_conflict_alias("minimax:cn", "abcdef1234567890")
    assert alias == "minimax:cn · 34567890"
    assert checkin_store.pool_conflict_alias("minimax:cn", "abcdef1234567890") == alias
    assert checkin_store.pool_conflict_alias("minimax:cn", "") is None


class _DupKeyError(Exception):
    sqlstate = "23505"


class _CreateConn:
    """身份查询 → None;INSERT → 23505;别名 INSERT → 成功。"""

    def __init__(self) -> None:
        self.calls = 0
        self.inserted_names: list[str] = []

    async def fetchrow(self, _sql: str, *args: object) -> dict[str, object] | None:
        self.calls += 1
        if self.calls == 1:
            return None
        if self.calls == 2:
            raise _DupKeyError("duplicate key value violates unique constraint")
        self.inserted_names.append(str(args[1]))
        return {
            "id": 7,
            "owner_user_id": args[0],
            "name": args[1],
            "device_map": {},
            "enabled": True,
            "account_group": args[4],
            "platform": args[5],
            "created_at": None,
            "updated_at": None,
        }


def _fake_pool_factory(conn: _CreateConn):
    class _Pool:
        def acquire(self):
            class _Ctx:
                async def __aenter__(self):
                    return conn

                async def __aexit__(self, *_a: object) -> bool:
                    return False

            return _Ctx()

    async def _pool():
        return _Pool()

    return _pool


async def test_create_account_pool_conflict_falls_back_to_alias(monkeypatch):
    conn = _CreateConn()
    monkeypatch.setattr(checkin_store, "get_shared_pool", _fake_pool_factory(conn))
    monkeypatch.setattr(checkin_store, "_encrypt_jwt", lambda _jwt: "enc")
    monkeypatch.setattr(checkin_store, "_account_row", lambda row: dict(row))

    row = await checkin_store.create_account(
        "system:relay-pool",
        "minimax:cn",
        "",
        {"pool_uid": "abcdef1234567890"},
        "pool",
        "trae",
    )
    assert row["name"] == "minimax:cn · 34567890"
    assert conn.inserted_names == ["minimax:cn · 34567890"]
    assert conn.calls == 3


async def test_create_account_user_group_conflict_still_raises(monkeypatch):
    """用户手工录入语义不变:同名仍抛 ValueError(反向例)。"""
    conn = _CreateConn()
    monkeypatch.setattr(checkin_store, "get_shared_pool", _fake_pool_factory(conn))
    monkeypatch.setattr(checkin_store, "_encrypt_jwt", lambda _jwt: "enc")

    with pytest.raises(ValueError, match="账号名已存在"):
        await checkin_store.create_account(
            "user-1",
            "手工号",
            "",
            {"pool_uid": "abcdef1234567890"},
            "",
            "trae",
        )
    assert conn.calls == 2


def test_phone_mask_helpers_upgrade_semantics() -> None:
    """2026-11-17:豆包上游只回掩码,号池归位成全号后,签到副本要认这次「掩码→全号」升级。

    判据与 Node 侧 relay-account-format 同形:全号 `1[3-9]+9位`;掩码前3后2~4;
    前后缀都吻合才允许改名,防止张冠李戴。
    """
    assert checkin_store._is_full_phone("15754320340")
    assert not checkin_store._is_full_phone("157******40")
    assert checkin_store._is_masked_phone("157******40")
    assert checkin_store._is_masked_phone("157****0340")
    assert checkin_store._phone_mask_matches("15754320340", "157******40")
    assert not checkin_store._phone_mask_matches("15754320341", "157******40")
    assert not checkin_store._phone_mask_matches("15854320340", "157******40")

# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
