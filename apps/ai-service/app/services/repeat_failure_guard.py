# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""重复失败守卫:模型原样重掷骰子时,由编排层替它踩刹车。

为什么在编排层:同一调用连打三次、错误回执一字不差、iteration 白烧三轮 ——
这是长上下文里最常见的回路,和模型强弱无关。跨采样经验回灌(_sample_best_of)
只在"下一次尝试"生效;单次运行内没有任何机制拦这个。Claude Code / Codex 这一代
不做这件事(它们假设模型会自己止损),这里补的正是"假设不成立时"的兜底。

判据(纯状态机,零 IO,可单测):
  级 1 同工具同参数连续失败 same_call_limit 次 → 点名"原样重试不会变"
  级 2 同工具不同参数连续失败 same_tool_limit 次 → 点名"这个工具在这里走不通"
成功一次即清零对应计数 —— 失败不连续,就不算回路,不能误报。
"""

from __future__ import annotations

import json
from typing import Any

SAME_CALL_LIMIT = 2
SAME_TOOL_LIMIT = 3


def call_fingerprint(tool_name: str, args: Any) -> str:
    """同工具同参数 → 同指纹。参数乱序不影响(排序键归一)。

    与 agent_loop_v2._tool_approval_cache_key 同源规则;这里不 import 那边,
    是为了让本模块零依赖、可在评测进程里被单独加载。
    """
    try:
        payload = json.dumps(args, sort_keys=True, ensure_ascii=False, default=str)
    except Exception:  # noqa: BLE001 - 不可序列化参数退回原文,只影响去重粒度
        payload = str(args)
    return f"{tool_name}\x1f{payload[:256]}"


class RepeatFailureGuard:
    """跨批记住"哪个调用在反复失败",命中就给一句可执行告警。

    一批里可能同时命中两级;只回级别更高的一条 —— 同时塞两条会把提醒变成噪音,
    模型反而不知道先改哪个。
    """

    def __init__(
        self,
        same_call_limit: int = SAME_CALL_LIMIT,
        same_tool_limit: int = SAME_TOOL_LIMIT,
    ) -> None:
        self.same_call_limit = max(2, int(same_call_limit))
        self.same_tool_limit = max(2, int(same_tool_limit))
        self._same_fail: dict[str, int] = {}
        self._tool_fail: dict[str, int] = {}

    def reset(self) -> None:
        self._same_fail.clear()
        self._tool_fail.clear()

    def observe(self, tool_calls: list[Any], tool_results: list[Any]) -> str | None:
        """吃一批调用与结果,返回告警文本或 None(无命中)。

        tool_calls 需有 .id/.name/.args;tool_results 需有 .tool_call_id/.name/.error。
        字段缺失按"成功"处理 —— 宁可漏报,不可把成功误报成失败(误报会让模型
        放弃一条本来能走通的路)。
        """
        by_id = {
            str(getattr(tr, "tool_call_id", "") or ""): tr for tr in tool_results or []
        }
        worst_level = 0
        worst_name = ""
        worst_same_args = False
        for tc in tool_calls or []:
            name = str(getattr(tc, "name", "") or "")
            if not name:
                continue
            args = getattr(tc, "args", None)
            key = call_fingerprint(name, args)
            tr = by_id.get(str(getattr(tc, "id", "") or ""))
            failed = tr is not None and bool(getattr(tr, "error", None))
            if not failed:
                # 成功即清零:不连续的失败不是回路。
                self._same_fail.pop(key, None)
                self._tool_fail.pop(name, None)
                continue
            same_n = self._same_fail.get(key, 0) + 1
            tool_n = self._tool_fail.get(name, 0) + 1
            self._same_fail[key] = same_n
            self._tool_fail[name] = tool_n
            if same_n >= self.same_call_limit and worst_level < 2:
                worst_level = 2
                worst_name = name
                worst_same_args = True
            elif tool_n >= self.same_tool_limit and worst_level < 1:
                worst_level = 1
                worst_name = name
                worst_same_args = False
        if worst_level == 2:
            return (
                f"[编排层提醒] 你已连续 {self.same_call_limit} 次用**完全相同的参数**"
                f"调用 {worst_name}，每次都失败。原样再调不会有不同结果："
                "请先读错误原文，换参数（路径/old_string/命令）或换一个工具达到同一目的。"
            )
        if worst_level == 1:
            return (
                f"[编排层提醒] {worst_name} 已连续 {self.same_tool_limit} 次失败（参数不同）。"
                "这条工具在当前任务上大概率走不通：改用其他工具或先把目标文件读清楚再动手；"
                "若确认任务本身不可完成，直接说明卡点，不要继续试探。"
            )
        return None
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
