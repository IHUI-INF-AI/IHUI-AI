# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""工具调用的资源依赖判据（C01,2026-12-06）。

CLI 侧已有 `executeToolCallsWithDependencyGraph`：按资源键建边、纯读并行、写冲突串行、
结果保序。服务端此前只有"全只读才并发、上限 5、遇到非只读就停"——一轮里第一枚是写，
后面所有只读都得排队。本模块把"能不能同时开工"抽成纯判据，供 agent_loop 复用，
也让判据本身可单测（不用起整个循环）。

保守边界（有意为之）：
- 写操作永远单发，且必须等所有在跑项结束 —— 审批是逐个弹的，写并行会让审批顺序
  与副作用顺序对不上，收益远小于风险。
- 读可以跨过排在前面的写并发，但前提是"资源键可判定且不相交"；读/写任一方的
  资源键为空，一律判冲突（不可判定时选择等，不选择赌）。
"""

from __future__ import annotations

from collections.abc import Callable, Iterable
from dataclasses import dataclass
from pathlib import PurePosixPath, PureWindowsPath
from typing import Any

#: 参数里承载"被操作对象"的键。命中即视为资源键。
_RESOURCE_KEYS: tuple[str, ...] = ("path", "file_path", "cwd", "workspace", "target", "dir")
#: 数组型参数的资源提取（present_files / apply_patch_set 这类）。
_RESOURCE_LIST_KEYS: tuple[str, ...] = ("files", "paths", "patches")

#: 无资源键的写操作按"全局写锁"处理：与任何在跑项都冲突。
_GLOBAL_WRITE = "<global-write>"


@dataclass(frozen=True)
class ToolScope:
    """一次工具调用的资源画像。"""

    readonly: bool
    resources: frozenset[str]

    @property
    def is_global_write(self) -> bool:
        return not self.readonly and not self.resources


def normalize_resource(raw: str) -> str:
    """把路径归一成可比较的键：统一分隔符、去掉尾部斜杠、小写盘符。"""
    text = raw.strip().replace("\\", "/").rstrip("/")
    if not text:
        return text
    if ":" in text[:3]:  # Windows 盘符
        drive, _, rest = text.partition(":")
        return f"{drive.lower()}:{rest}"
    try:
        return str(PurePosixPath(text))
    except ValueError:
        return text


def _iter_candidate_paths(arguments: dict[str, Any]) -> Iterable[str]:
    for key in _RESOURCE_KEYS:
        value = arguments.get(key)
        if isinstance(value, str) and value.strip():
            yield value
    for key in _RESOURCE_LIST_KEYS:
        value = arguments.get(key)
        if isinstance(value, list):
            for item in value:
                if isinstance(item, str) and item.strip():
                    yield item
                elif isinstance(item, dict):
                    for nested_key in ("path", "file_path", "target"):
                        nested = item.get(nested_key)
                        if isinstance(nested, str) and nested.strip():
                            yield nested


def build_scope(
    arguments: dict[str, Any] | None,
    *,
    readonly: bool,
    workspace_root: str | None = None,
) -> ToolScope:
    """从实参推出资源画像。

    `workspace_root` 给定时，相对路径按它展开 —— 同一文件被模型写成相对/绝对两种形态
    时仍能撞上同一个键。
    """
    args = arguments or {}
    resources: set[str] = set()
    for raw in _iter_candidate_paths(args):
        candidate = raw
        if workspace_root and not PureWindowsPath(candidate).is_absolute() and not candidate.startswith("/"):
            candidate = f"{workspace_root.rstrip('/')}/{candidate}"
        resources.add(normalize_resource(candidate))
    return ToolScope(readonly=readonly, resources=frozenset(resources))


def scopes_conflict(left: ToolScope, right: ToolScope) -> bool:
    """两个调用能否同时开工。"""
    if left.readonly and right.readonly:
        return False
    if left.is_global_write or right.is_global_write:
        return True
    if not left.resources or not right.resources:
        # 一方是无可判定资源的写 → 已在上面按全局写处理；走到这里说明是"读但没资源键"，
        # 这种读不可能与任何写证明无关，按冲突处理。
        return True
    return bool(left.resources & right.resources)


class DependencyScheduler:
    """按资源依赖决定开工顺序；结果槽位由调用方按原索引回填。

    判据只有两条：并发上限、与在跑项无冲突。`next_startable` 每次从最小未启动索引
    扫起，保证"能早开工的早开工"，同时允许跳过被阻塞的项。
    """

    def __init__(self, scopes: list[ToolScope], limit: int = 5) -> None:
        self._scopes = scopes
        self._limit = max(1, limit)
        self._started: set[int] = set()

    @property
    def started(self) -> frozenset[int]:
        return frozenset(self._started)

    def next_startable(self, inflight: Iterable[int]) -> int | None:
        running = list(inflight)
        if len(running) >= self._limit:
            return None
        for index, scope in enumerate(self._scopes):
            if index in self._started:
                continue
            if not scope.readonly:
                # 写操作必须独占：等所有在跑项结束。
                if running:
                    continue
                self._started.add(index)
                return index
            if any(scopes_conflict(scope, self._scopes[other]) for other in running):
                continue
            self._started.add(index)
            return index
        return None


def scheduler_for(
    calls: list[tuple[str, dict[str, Any] | None]],
    *,
    is_readonly: Callable[[str], bool],
    workspace_root: str | None = None,
    limit: int = 5,
) -> DependencyScheduler:
    scopes = [
        build_scope(arguments, readonly=is_readonly(name), workspace_root=workspace_root)
        for name, arguments in calls
    ]
    return DependencyScheduler(scopes, limit=limit)
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
