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


def _looks_failed(tool_result: Any) -> bool:
    """这一次调用是否失败:传输层报错,或业务回执自报失败(2026-12-08 补)。

    病例:执行层基线 task-code-search-read 连调 4 次 `run_tool_plan`,每次都因为
    工具名不在可见面而 `{"ok": False, "errorCode": "TOOL_NOT_VISIBLE"}`,但
    `tr.error` 是 None —— 守卫此前只认 `error`,四轮打转一次都没拦到。
    业务回执的 ok/isError 是同一件事的另一面(`_result_succeeded` 早就这么判),
    这里对齐,不新造第三套口径。

    字段缺失仍按成功处理:宁可漏报,不可把成功误报成失败。
    """
    if getattr(tool_result, "error", None):
        return True
    result = getattr(tool_result, "result", None)
    if isinstance(result, dict):
        if result.get("ok") is False:
            return True
        if result.get("isError") is True:
            return True
    return False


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

        tool_calls 需有 .id/.name/.args;tool_results 需有 .tool_call_id/.name,失败
        信号取 .error 或业务回执 .result 里的 ok/isError。字段缺失按"成功"处理 ——
        宁可漏报,不可把成功误报成失败(误报会让模型放弃一条本来能走通的路)。
        """
        by_id = {
            str(getattr(tr, "tool_call_id", "") or ""): tr for tr in tool_results or []
        }
        worst_level = 0
        worst_name = ""
        for tc in tool_calls or []:
            name = str(getattr(tc, "name", "") or "")
            if not name:
                continue
            args = getattr(tc, "args", None)
            key = call_fingerprint(name, args)
            tr = by_id.get(str(getattr(tc, "id", "") or ""))
            failed = tr is not None and _looks_failed(tr)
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
            elif tool_n >= self.same_tool_limit and worst_level < 1:
                worst_level = 1
                worst_name = name
        if worst_level == 2:
            return (
                f"[编排层提醒] 你已连续 {self.same_call_limit} 次用**完全相同的参数**"
                f"调用 {worst_name}，每次都失败。原样再调不会有不同结果："
                "请先读错误原文，换参数（路径/old_string/命令）或换一个工具达到同一目的。"
            )
        if worst_level == 1:
            # 2026-12-08 修措辞:旧文案直接判"这条工具在这里走不通",把参数错误
            # 误导成工具选错。执行层实测 task-fin-tax-social:special_deduction_calc
            # 是**正确工具**,只是参数形状不对,模型连败三次后被这句劝退,最终该
            # 工具记 missing。同工具连败的第一嫌疑是参数,不是工具本身。
            return (
                f"[编排层提醒] {worst_name} 已连续 {self.same_tool_limit} 次失败（参数不同），"
                "通常是参数没对上而不是工具选错：先按它的参数 schema 逐字段核对"
                "（可用 get_tool_schema 取回），补齐必填项后重试一次；"
                "若确认参数无误仍失败，再换工具或直接说明卡点。"
            )
        return None
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
