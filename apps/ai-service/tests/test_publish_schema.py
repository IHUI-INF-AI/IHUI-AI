# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

from __future__ import annotations

from types import SimpleNamespace

from app.tools import publish_tools
from app.services.publish.schema import ensure_publish_account_columns


class FakeConn:
    def __init__(self) -> None:
        self.executed: list[str] = []
        self.closed = False

    async def execute(self, sql: str) -> None:
        self.executed.append(sql)

    async def close(self) -> None:
        self.closed = True


async def test_ensure_publish_account_columns_adds_all_legacy_columns():
    conn = FakeConn()
    await ensure_publish_account_columns(conn)
    joined = "\n".join(conn.executed)
    assert "display_name" in joined
    assert "last_verify_msg" in joined
    assert "extra JSONB" in joined
    assert all("IF NOT EXISTS" in sql for sql in conn.executed)


async def test_open_conn_ensures_account_columns_once(monkeypatch):
    conn = FakeConn()

    async def fake_get_db_conn():
        return conn

    monkeypatch.setattr(
        publish_tools, "settings", SimpleNamespace(database_url="postgresql://test")
    )
    monkeypatch.setattr(publish_tools, "get_db_conn", fake_get_db_conn)
    monkeypatch.setattr(publish_tools, "_accounts_schema_ready", False)

    first = await publish_tools._open_conn()
    second = await publish_tools._open_conn()

    assert first is conn
    assert second is conn
    assert len(conn.executed) == 3
    assert not conn.closed