# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""连接池上限的护栏（2026-12-13 立）。

事故背景（实测）：本机 PostgreSQL `max_connections=200`。全仓原有两条独立的连接池
叠加吃票——`app/core/db_pool.py` 的共享 asyncpg 池 max=30，
`app/services/agent_checkpoint.py` 的 psycopg 池 max=20；再叠上多个 api 实例的主池，
18:12 打满 202/200，PG 崩进 recovery，整条 API 链路 502。

这里钉住四件事：
1. 两条池的默认上限分别是 10 / 8；
2. 都能用环境变量上调（生产单机放开时不必改代码）；
3. 非法值回落默认（不会造出 0 或负池）；
4. 两条池的上限都不是「写死在 create_pool 调用里」（数值必须走同一个出口，
   否则下一个人改了一个、漏了另一个，又是同一种事故）。
"""

import os

from app.core import db_pool
from app.services.agent_checkpoint import _checkpoint_pool_max_size


def test_shared_pool_default_max_is_10():
    """共享池默认 10：30 会让 7 个实例就把 200 张票吃光。"""
    assert db_pool._POOL_MAX_SIZE == 10
    assert db_pool._POOL_MIN_SIZE == 2


def test_checkpoint_pool_default_max_is_8():
    """两条 checkpoint 池（agent loop / langgraph 编排）共用同一个上限出口。"""
    from app.core.db_pool import checkpoint_pool_max_size

    assert checkpoint_pool_max_size() == 8
    assert _checkpoint_pool_max_size() == 8


def test_env_override_works(monkeypatch):
    """两个上限都能用环境变量上调。"""
    monkeypatch.setenv("AI_CHECKPOINT_POOL_MAX", "16")
    assert _checkpoint_pool_max_size() == 16


def test_invalid_env_falls_back(monkeypatch):
    """非法/非正值一律回落默认，不产生 0 或负池。"""
    for bad in ("0", "-5", "abc", "", "3.7"):
        monkeypatch.setenv("AI_CHECKPOINT_POOL_MAX", bad)
        assert _checkpoint_pool_max_size() == 8
        assert db_pool._env_int("AI_DB_POOL_MAX_TEST", 10) == 10


def test_env_int_reads_positive_value(monkeypatch):
    """_env_int 读正整数；非正数与缺省都回落 fallback。"""
    monkeypatch.setenv("AI_DB_POOL_MAX_TEST", "7")
    assert db_pool._env_int("AI_DB_POOL_MAX_TEST", 10) == 7
    monkeypatch.delenv("AI_DB_POOL_MAX_TEST")
    assert db_pool._env_int("AI_DB_POOL_MAX_TEST", 10) == 10


def test_pool_sizes_come_from_one_outlet():
    """两条池的上限必须取自模块级出口，不能在调用处写死数字。

    判据：在 db_pool.py / agent_checkpoint.py 的 create_pool 调用区里
    不再出现裸的 max_size=30 / max_size=20。
    """
    root = os.path.join(os.path.dirname(__file__), "..", "app")
    for rel, forbidden in (
        ("core/db_pool.py", ("max_size=30", "min_size=2,")),
        ("services/agent_checkpoint.py", ("max_size=20",)),
        ("services/langgraph_checkpoint.py", ("max_size=20",)),
    ):
        with open(os.path.join(root, rel), encoding="utf-8") as handle:
            source = handle.read()
        for needle in forbidden:
            assert needle not in source, f"{rel} 里仍有写死的 {needle}"

    # checkpoint 上限的出口只许有一处（两条 checkpoint 池都读它）。
    with open(os.path.join(root, "core", "db_pool.py"), encoding="utf-8") as handle:
        db_pool_source = handle.read()
    assert db_pool_source.count('_env_int("AI_CHECKPOINT_POOL_MAX", 8)') == 1
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
