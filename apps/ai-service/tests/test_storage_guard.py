# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""存储水位守卫的单测(2026-12-01 存储韧性刀)。

这一刀的验收口径只有一条:**磁盘快满时,新任务进不来、worker 不再领取,
但已经领下的任务不许被丢掉**。下面每条用例都对着一个真实场景:
提交时盘满、轮询时盘满、读盘失败(量不到)、阈值显式关掉(全放行)。
最后两条钉住边界:类型错要先报类型错,不能被磁盘检查抢先;
把手里的活跑完这件事不受磁盘检查影响。
"""

from __future__ import annotations

import asyncio
from types import SimpleNamespace

from app.services import agent_task_worker as w
from app.services import durable_submit as ds
from app.services import storage_guard as g

GB = 1024 ** 3


def _usage(free_gb: float, total_gb: float = 465.0):
    """造一个和 shutil.disk_usage 同形状的返回值(具名三元组)。"""
    return SimpleNamespace(
        total=int(total_gb * GB),
        used=int((total_gb - free_gb) * GB),
        free=int(free_gb * GB),
    )


def _patch_disk(monkeypatch, free_gb: float) -> None:
    monkeypatch.setattr(g.shutil, "disk_usage", lambda _p: _usage(free_gb))


# ---------------- 阈值读取 ----------------


def test_default_threshold_is_three_gb(monkeypatch):
    monkeypatch.delenv(g.ENV_MIN_FREE_GB, raising=False)

    assert g.min_free_gb() == 3.0


def test_env_threshold_overrides_default(monkeypatch):
    monkeypatch.setenv(g.ENV_MIN_FREE_GB, "12.5")

    assert g.min_free_gb() == 12.5


def test_garbage_threshold_falls_back_instead_of_disabling(monkeypatch):
    # 配置写错时守卫必须还在,不能让一个手滑把整条防线关掉
    monkeypatch.setenv(g.ENV_MIN_FREE_GB, "五点五")

    assert g.min_free_gb() == 3.0


def test_zero_threshold_explicitly_disables_guard(monkeypatch):
    monkeypatch.setenv(g.ENV_MIN_FREE_GB, "0")

    assert g.min_free_gb() <= 0


# ---------------- 水位读取 ----------------


def test_low_disk_is_flagged(tmp_path, monkeypatch):
    monkeypatch.setenv(g.ENV_MIN_FREE_GB, "3")
    _patch_disk(monkeypatch, 0.4)

    state = g.disk_state(tmp_path)

    assert state["ok"] is False
    assert state["free_gb"] == 0.4
    assert state["min_free_gb"] == 3.0
    assert state["unknown"] is False


def test_enough_disk_is_allowed(tmp_path, monkeypatch):
    monkeypatch.setenv(g.ENV_MIN_FREE_GB, "3")
    _patch_disk(monkeypatch, 42.0)

    state = g.disk_state(tmp_path)

    assert state["ok"] is True
    assert state["free_gb"] == 42.0


def test_disabled_guard_allows_even_when_disk_is_tiny(tmp_path, monkeypatch):
    monkeypatch.setenv(g.ENV_MIN_FREE_GB, "0")
    _patch_disk(monkeypatch, 0.01)

    assert g.disk_state(tmp_path)["ok"] is True


def test_unreadable_disk_does_not_block(tmp_path, monkeypatch):
    # 一次权限抖动不该把所有任务挡在门外:量不到就不拦
    def _boom(_p):
        raise OSError("拒绝访问")

    monkeypatch.setattr(g.shutil, "disk_usage", _boom)

    state = g.disk_state(tmp_path)

    assert state["ok"] is True
    assert state["unknown"] is True
    assert state["free_gb"] == -1.0


def test_can_claim_mirrors_state(tmp_path, monkeypatch):
    monkeypatch.setenv(g.ENV_MIN_FREE_GB, "3")
    _patch_disk(monkeypatch, 1.0)
    assert g.can_claim(tmp_path) is False

    _patch_disk(monkeypatch, 30.0)
    assert g.can_claim(tmp_path) is True


def test_describe_covers_both_branches(tmp_path, monkeypatch):
    monkeypatch.setenv(g.ENV_MIN_FREE_GB, "3")
    _patch_disk(monkeypatch, 1.5)
    normal = g.describe(g.disk_state(tmp_path))
    assert "1.5" in normal and "3.0" in normal

    def _boom(_p):
        raise OSError("拒绝访问")

    monkeypatch.setattr(g.shutil, "disk_usage", _boom)
    unknown = g.describe(g.disk_state(tmp_path))
    assert "未知" in unknown


# ---------------- 提交入口 ----------------


class _EnqueueRecorder:
    """只记下 enqueue 被调过没有,不碰数据库。"""

    def __init__(self) -> None:
        self.calls: list[dict] = []

    async def enqueue(self, **kwargs):
        self.calls.append(kwargs)
        return SimpleNamespace(
            task_id="t-rec-1",
            state="queued",
            max_attempts=kwargs.get("max_attempts", 1),
        )


def test_submit_durable_refuses_when_disk_is_low(monkeypatch):
    monkeypatch.setenv(g.ENV_MIN_FREE_GB, "3")
    _patch_disk(monkeypatch, 0.2)
    store = _EnqueueRecorder()

    out = asyncio.run(
        ds.submit_durable("patrol", {"root": "C:/x"}, owner_id="u1", store=store)
    )

    assert out["error"] == "insufficient_disk"
    assert out["free_gb"] == 0.2
    assert out["min_free_gb"] == 3.0
    # 关键:一行都没往库里写
    assert store.calls == []


def test_submit_durable_still_enqueues_when_disk_is_fine(monkeypatch):
    monkeypatch.setenv(g.ENV_MIN_FREE_GB, "3")
    _patch_disk(monkeypatch, 50.0)
    store = _EnqueueRecorder()

    out = asyncio.run(
        ds.submit_durable("patrol", {"root": "C:/x"}, owner_id="u1", store=store)
    )

    assert out["task_id"] == "t-rec-1"
    assert out["durable"] is True
    assert len(store.calls) == 1


def test_unknown_type_error_wins_over_disk_check(monkeypatch):
    # 调用方参数写错,应当先被告知"类型不支持",而不是被磁盘检查盖过去
    monkeypatch.setenv(g.ENV_MIN_FREE_GB, "3")
    _patch_disk(monkeypatch, 0.1)

    out = asyncio.run(
        ds.submit_durable("no_such_type", {}, owner_id="u1", store=_EnqueueRecorder())
    )

    assert out["error"] == "unsupported_task_type"
    assert "insufficient_disk" not in str(out)


# ---------------- worker ----------------


class _ClaimCounter:
    def __init__(self) -> None:
        self.claims = 0

    async def claim_next(self, **_kwargs):
        self.claims += 1
        return None


def test_worker_does_not_claim_while_disk_is_low(monkeypatch):
    monkeypatch.setenv(g.ENV_MIN_FREE_GB, "3")
    _patch_disk(monkeypatch, 0.5)
    store = _ClaimCounter()
    worker = w.AgentTaskWorker(store=store, executor=lambda _t: None)

    result = asyncio.run(worker.run_once())

    assert result is None
    assert store.claims == 0
    assert worker.stats["skip_disk_pressure"] == 1


def test_worker_claims_again_once_disk_recovers(monkeypatch):
    monkeypatch.setenv(g.ENV_MIN_FREE_GB, "3")
    store = _ClaimCounter()
    worker = w.AgentTaskWorker(store=store, executor=lambda _t: None)

    _patch_disk(monkeypatch, 0.5)
    asyncio.run(worker.run_once())
    assert store.claims == 0

    _patch_disk(monkeypatch, 80.0)
    asyncio.run(worker.run_once())
    assert store.claims == 1
    # 恢复后计数归零,不会把上一轮的跳过数累加成新的告警
    assert worker._disk_skips == 0


def test_guard_is_confined_to_the_claim_stage():
    """守卫只许守在"领取"这一道门,不许伸进执行路径。

    这是本刀最容易做坏的地方:如果磁盘检查写进 `_execute`,那么磁盘一紧,
    已经领下、已经持有租约的任务会被中途丢掉 —— 从"暂停接新活"退化成
    "把在办的活扔掉",比不做守卫更糟。所以这里用源码边界把这条钉死。
    """
    import inspect

    assert "disk_state" in inspect.getsource(w.AgentTaskWorker.run_once)
    assert "disk_state" not in inspect.getsource(w.AgentTaskWorker._execute)
