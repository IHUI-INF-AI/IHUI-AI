# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""工具面变更公告(ai-service 侧,WP2 配套小票)。

与 CLI 的 ``apps/cli/src/tools/tool-surface-delta.ts`` 同一口径、同一文案:
``agent_loop_v2`` 每轮把本轮下发的 ``tools_schema`` 工具名列表交给本追踪器,
相对「模型最后一次已知的工具面快照」确有变化时,产出一条 developer 角色的
宿主提醒消息,点名新增/移除了哪些工具,由主循环在本轮 LLM 调用前追加进
``messages``。

纪律:
- 快照只放本次运行内存,不落盘、不写会话 state;
- 第一次观察只记快照、不产出提醒(没有 prev 就无从谈变化);
- 提醒取走后快照才前移 —— 同一变化只报一次;
- 送出前连续变化时始终相对 ``announced`` 重算,合并成一条;变回原样则取消。

零第三方依赖:只用标准库。
"""

from __future__ import annotations

from collections.abc import Sequence
from typing import Any

__all__ = [
    "TOOL_SURFACE_DELTA_OPEN_TAG",
    "TOOL_SURFACE_DELTA_CLOSE_TAG",
    "diff_tool_surface",
    "render_tool_surface_delta_body",
    "build_tool_surface_delta_reminder",
    "ToolSurfaceDeltaTracker",
]

# 宿主提醒标记(与 ``current_time_reminder`` 的 ``<current_time_reminder>`` 同型)
TOOL_SURFACE_DELTA_OPEN_TAG = "<tool_surface_changed_reminder>"
TOOL_SURFACE_DELTA_CLOSE_TAG = "</tool_surface_changed_reminder>"


def _dedupe_ordered(names: Sequence[str]) -> list[str]:
    """按首次出现顺序去重(集合语义,保持稳定顺序)。"""
    seen: set[str] = set()
    out: list[str] = []
    for name in names:
        if name in seen:
            continue
        seen.add(name)
        out.append(name)
    return out


def diff_tool_surface(
    prev: Sequence[str], next_names: Sequence[str]
) -> dict[str, list[str]] | None:
    """对比前后两轮工具名清单;无变化返回 ``None``。

    仅顺序变化不算变化;名单内重复名按集合语义去重。
    """
    prev_unique = _dedupe_ordered(prev)
    next_unique = _dedupe_ordered(next_names)
    prev_set = set(prev_unique)
    next_set = set(next_unique)
    added = [name for name in next_unique if name not in prev_set]
    removed = [name for name in prev_unique if name not in next_set]
    if not added and not removed:
        return None
    return {"added": added, "removed": removed}


def render_tool_surface_delta_body(added: Sequence[str], removed: Sequence[str]) -> str:
    """渲染提醒正文(空变化返回空串)。文案与 CLI 侧 ``renderToolSurfaceDeltaReminder`` 一致。"""
    added_list = list(added)
    removed_list = list(removed)
    if not added_list and not removed_list:
        return ""
    lines: list[str] = ["本轮可用工具清单相较此前发生了变化："]
    if added_list:
        lines.append(f"- 新增({len(added_list)} 个)：{'、'.join(added_list)}")
    if removed_list:
        lines.append(f"- 移除({len(removed_list)} 个)：{'、'.join(removed_list)}")
    lines.append(
        "请以本轮下发的工具定义为准：已移除的工具不可再调用；新增工具可直接按名称调用。"
        if removed_list
        else "新增工具现已可用，可直接按名称调用；其余工具面以本轮下发的定义为准。"
    )
    return "\n".join(lines)


def build_tool_surface_delta_reminder(
    added: Sequence[str], removed: Sequence[str]
) -> dict[str, Any] | None:
    """构造 developer 角色的工具面变更提醒消息(空变化返回 ``None``)。

    结构与既有循环期宿主片段(时间提醒/环境片段)同型:
    ``role="developer"`` + ``content=[{"type": "input_text", "text": ...}]``。
    """
    body = render_tool_surface_delta_body(added, removed)
    if not body:
        return None
    return {
        "type": "message",
        "role": "developer",
        "content": [
            {
                "type": "input_text",
                "text": f"{TOOL_SURFACE_DELTA_OPEN_TAG}\n{body}\n{TOOL_SURFACE_DELTA_CLOSE_TAG}",
            }
        ],
    }


class ToolSurfaceDeltaTracker:
    """会话级工具面追踪器(只放内存)。"""

    def __init__(self) -> None:
        self.announced: list[str] | None = None
        self.pending_reminder: dict[str, Any] | None = None
        self.pending_snapshot: list[str] | None = None

    def observe(self, names: Sequence[str]) -> None:
        """每轮拿到本轮下发的工具名后调用。首轮只记快照,不产出提醒。"""
        current = list(names)
        if self.announced is None:
            self.announced = current
            self.pending_reminder = None
            self.pending_snapshot = None
            return
        delta = diff_tool_surface(self.announced, current)
        if delta is None:
            self.pending_reminder = None
            self.pending_snapshot = None
            return
        self.pending_reminder = build_tool_surface_delta_reminder(
            delta["added"], delta["removed"]
        )
        self.pending_snapshot = current

    def take_reminder(self) -> dict[str, Any] | None:
        """在 reminder 注入点取走待发提醒(取走后快照前移,同一变化不会报第二次)。"""
        if self.pending_reminder is None:
            return None
        reminder = self.pending_reminder
        if self.pending_snapshot is not None:
            self.announced = self.pending_snapshot
        self.pending_reminder = None
        self.pending_snapshot = None
        return reminder
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
