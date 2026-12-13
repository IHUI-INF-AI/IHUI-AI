# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""共享 asyncpg 连接池模块(2026-07-28 立)。

修复:14 个独立 asyncpg pool(最多 75 连接)打满 PostgreSQL max_connections 问题。
方案:所有 service 复用此共享 pool,总连接数从 95 降到 30。

特性:
- 懒初始化:首次调用 get_shared_pool() 时创建
- 按事件循环隔离(2026-09-12 修复):池以 loop 为 key,同一 loop 内复用同一个池;
  临时 loop(asyncio.run / run_in_threadpool)不再复用主 loop 的池而报 "Event loop is closed"
- 进程退出时由 main.py shutdown 调 close_shared_pool() 关闭所有已知池
- 临时 loop 由 close_current_loop_pool() / close_pool_for_loop() 在 loop 关闭前回收
- 幂等关闭:多次调用安全(无池时 no-op)

约束:
- 不引入新依赖(仅复用 asyncpg)
- 不修改 API 契约或 schema
- 各 service 保留自己的 _get_pool / close_pool 函数签名(向后兼容)
"""

from __future__ import annotations

import asyncio
import logging
import os
import threading
import weakref

import asyncpg

from .config import settings

logger = logging.getLogger(__name__)


def _env_int(name: str, fallback: int) -> int:
    """读正整数型环境变量；缺失/非法/非正数一律回落 fallback。"""
    raw = os.getenv(name, "")
    try:
        value = int(raw)
    except (TypeError, ValueError):
        return fallback
    return value if value > 0 else fallback


# 单池上限（2026-12-13：max 30 → 10）。
# 本机 PostgreSQL max_connections=200，同一台机常并存多个 ai-service 与 api 实例；
# 按 30 算 7 个实例就把票用光（实测 18:12 打满 202/200、PG 崩进 recovery）。
# 10 足够吃下日常并发，需要更大的实例用 AI_DB_POOL_MAX 上调，不要改回去。
_POOL_MIN_SIZE = _env_int("AI_DB_POOL_MIN", 2)
_POOL_MAX_SIZE = _env_int("AI_DB_POOL_MAX", 10)


def checkpoint_pool_max_size() -> int:
    """checkpoint 池上限（默认 8，可用 AI_CHECKPOINT_POOL_MAX 覆盖）。

    2026-12-13 从 20 下调，并收成**一个出口**：checkpoint 有两条实现
    （app/services/agent_checkpoint.py 给 agent loop 用、
    app/services/langgraph_checkpoint.py 给 langgraph 编排用），原先各自写死 20，
    单实例就叠出 40 条。本机 max_connections=200，再加上 db_pool 共享池与 api 主池，
    多实例并存必然打满（实测 18:12 打满 202/200 → PG 崩进 recovery → 全链路 502）。
    checkpoint 是低频短事务，8 条足够。
    """
    return _env_int("AI_CHECKPOINT_POOL_MAX", 8)

# 事件循环 -> 共享连接池(2026-09-12 修复:池按 loop 隔离)。
# 原先用单一进程级 _pool,它在"首次创建它的 loop"上绑定;而自愈路径
# (_run_async / run_in_threadpool) 每轮都用 asyncio.run 新建临时 loop,
# 复用该池即命中 "Event loop is closed"。改为按 loop 建池:同一 loop 内
# 反复调用仍拿到同一个池(连接数不增长),临时 loop 也各自拿到可用池。
_pools: weakref.WeakKeyDictionary[asyncio.AbstractEventLoop, asyncpg.Pool] = (
    weakref.WeakKeyDictionary()
)
# 每 loop 一把懒初始化锁,防止同一 loop 内并发 create_pool 导致连接泄漏。
# 注意:asyncio.Lock 在首次 acquire 时绑定 loop,不能跨 loop 复用,故同样按 loop 存放。
_pool_locks: weakref.WeakKeyDictionary[
    asyncio.AbstractEventLoop, asyncio.Lock
] = weakref.WeakKeyDictionary()
# 保护 _pool_locks 的读写(临时 loop 可能来自不同线程)。
_locks_guard = threading.Lock()


def _get_pool_lock(loop: asyncio.AbstractEventLoop) -> asyncio.Lock:
    """取指定 loop 专属的懒初始化锁(不存在则创建)。"""
    with _locks_guard:
        lock = _pool_locks.get(loop)
        if lock is None:
            lock = asyncio.Lock()
            _pool_locks[loop] = lock
        return lock


def _prune_closed_loops() -> None:
    """best-effort 回收"loop 已关闭但池未显式关闭"的残留池,防连接泄漏。

    正常路径(_run_async 的 try/finally)已显式关闭;此处仅兜底那些直接
    用 asyncio.run 而未接入清理的调用方。terminate() 是同步的,故可在任意
    loop 上安全调用(失败仅告警)。
    """
    for loop, pool in list(_pools.items()):
        if not loop.is_closed():
            continue
        _pools.pop(loop, None)
        _pool_locks.pop(loop, None)
        try:
            pool.terminate()
            logger.info("[db_pool] 回收已关闭 loop 的残留池(id=%#x)", id(loop))
        except Exception as e:
            logger.warning("[db_pool] 回收已关闭 loop 的残留池失败(忽略): %s", e)


async def get_shared_pool() -> asyncpg.Pool:
    """获取当前事件循环的共享 asyncpg 连接池(懒初始化)。

    池大小取自模块级 `_POOL_MIN_SIZE` / `_POOL_MAX_SIZE`(可用 AI_DB_POOL_MIN /
    AI_DB_POOL_MAX 覆盖,默认 2 / 10)——不在调用处写死数字,避免两条池各自漂移。

    池按事件循环隔离:同一 loop 内多次调用返回同一个池实例(避免连接数增长);
    不同 loop(含 asyncio.run 起的临时 loop)各自持有独立池,避免跨 loop 复用
    触发 "Event loop is closed"。

    Returns:
        当前 loop 的共享 asyncpg.Pool 实例。
    """
    loop = asyncio.get_running_loop()
    pool = _pools.get(loop)
    if pool is None:
        _prune_closed_loops()
        async with _get_pool_lock(loop):
            pool = _pools.get(loop)  # double-check after acquiring lock
            if pool is None:
                # P2-9(2026-08-06):database_url 未配置(fail-closed)直接抛错,
                # 不再静默连本地默认库(原默认含弱密码 postgres:postgres,生产覆盖遗漏即隐患)。
                if not settings.database_url:
                    raise RuntimeError(
                        "DATABASE_URL 未配置:ai-service 需要数据库连接,请在 .env 设置"
                    )
                pool = await asyncpg.create_pool(
                    dsn=settings.database_url,
                    min_size=_POOL_MIN_SIZE,
                    max_size=_POOL_MAX_SIZE,
                    command_timeout=10,
                )
                _pools[loop] = pool
                logger.info(
                    "[db_pool] shared asyncpg pool created for loop id=%#x (min=%d, max=%d)",
                    id(loop),
                    _POOL_MIN_SIZE,
                    _POOL_MAX_SIZE,
                )
    return pool


async def close_pool_for_loop(loop: asyncio.AbstractEventLoop) -> None:
    """关闭指定事件循环持有的共享池(幂等:无池则 no-op)。

    供临时 loop 在关闭前回收连接(asyncio.run 结束后不会再执行协程,
    所以必须在协程内部 / loop 关闭前调用)。
    异常仅 warning,不抛出。
    """
    pool = _pools.pop(loop, None)
    _pool_locks.pop(loop, None)
    if pool is None:
        return
    try:
        await pool.close()
        logger.info("[db_pool] pool for loop id=%#x closed", id(loop))
    except Exception as e:
        logger.warning("[db_pool] close_pool_for_loop 异常(忽略): %s", e)
        try:
            pool.terminate()
        except Exception:
            pass


async def close_current_loop_pool() -> None:
    """关闭"当前运行中的事件循环"持有的共享池(临时 loop 的 try/finally 清理入口)。

    无运行中的 loop 时 no-op(不会创建 loop)。
    """
    try:
        loop = asyncio.get_running_loop()
    except RuntimeError:
        return
    await close_pool_for_loop(loop)


async def close_shared_pool() -> None:
    """关闭所有已知事件循环的共享池(main.py shutdown 调用)。

    幂等:多次调用安全(无池时 no-op)。
    任何异常仅 warning,不抛出(防止 shutdown 阶段阻塞其他清理)。
    """
    for loop in list(_pools.keys()):
        await close_pool_for_loop(loop)
    _pool_locks.clear()
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
