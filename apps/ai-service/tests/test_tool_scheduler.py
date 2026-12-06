# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""C01 资源依赖调度的判据测试：不跑真实工具，只钉"谁能在谁在跑时开工"。"""

from __future__ import annotations

from app.services.tool_scheduler import (
    DependencyScheduler,
    build_scope,
    normalize_resource,
    scheduler_for,
    scopes_conflict,
)


def _readonly(name: str) -> bool:
    return name.startswith("read_")


def test_normalize_treats_separators_and_drive_case_the_same() -> None:
    assert normalize_resource("C:\\IHUI-AI\\a\\b.ts") == normalize_resource("c:/IHUI-AI/a/b.ts")
    assert normalize_resource("/workspace/a/") == "/workspace/a"


def test_relative_and_absolute_point_to_same_resource() -> None:
    relative = build_scope({"path": "src/a.ts"}, readonly=True, workspace_root="/w")
    absolute = build_scope({"path": "/w/src/a.ts"}, readonly=True, workspace_root="/w")
    assert relative.resources == absolute.resources


def test_reads_never_conflict_with_reads() -> None:
    left = build_scope({"path": "a.ts"}, readonly=True)
    right = build_scope({"path": "a.ts"}, readonly=True)
    assert not scopes_conflict(left, right)


def test_write_and_read_on_same_file_conflict() -> None:
    write = build_scope({"path": "a.ts"}, readonly=False)
    read = build_scope({"path": "a.ts"}, readonly=True)
    assert scopes_conflict(write, read)


def test_write_without_resource_is_global_lock() -> None:
    write = build_scope({"command": "pnpm build"}, readonly=False)
    read = build_scope({"path": "a.ts"}, readonly=True)
    assert write.is_global_write
    assert scopes_conflict(write, read)


def test_scheduler_lets_disjoint_reads_pass_a_write() -> None:
    calls = [
        ("write_file", {"path": "a.ts"}),
        ("read_file", {"path": "b.ts"}),
        ("read_file", {"path": "c.ts"}),
    ]
    scheduler = scheduler_for(calls, is_readonly=_readonly)
    first = scheduler.next_startable(inflight=[])
    assert first == 0  # 写先开工
    # 写还在跑：无冲突的读可以跨过去，同资源的读不行
    assert scheduler.next_startable(inflight=[0]) == 1
    assert scheduler.next_startable(inflight=[0]) == 2


def test_scheduler_keeps_writes_serial() -> None:
    calls = [("write_file", {"path": "a.ts"}), ("write_file", {"path": "b.ts"})]
    scheduler = scheduler_for(calls, is_readonly=_readonly)
    assert scheduler.next_startable(inflight=[]) == 0
    assert scheduler.next_startable(inflight=[0]) is None


def test_scheduler_respects_limit() -> None:
    calls = [("read_file", {"path": f"{i}.ts"}) for i in range(8)]
    scheduler = scheduler_for(calls, is_readonly=_readonly, limit=3)
    assert scheduler.next_startable(inflight=[]) == 0
    assert scheduler.next_startable(inflight=[0]) == 1
    assert scheduler.next_startable(inflight=[0, 1]) == 2
    assert scheduler.next_startable(inflight=[0, 1, 2]) is None


def test_scheduler_blocks_read_of_same_file_while_write_runs() -> None:
    calls = [("write_file", {"path": "a.ts"}), ("read_file", {"path": "a.ts"}), ("read_file", {"path": "b.ts"})]
    scheduler = DependencyScheduler(
        [build_scope(args, readonly=_readonly(name)) for name, args in calls]
    )
    assert scheduler.next_startable(inflight=[]) == 0
    # 同文件读被挡住，异文件读可以开工
    assert scheduler.next_startable(inflight=[0]) == 2
    assert scheduler.next_startable(inflight=[0]) is None
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
