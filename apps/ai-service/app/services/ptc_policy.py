# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""PTC 自动提示策略（2026-12-03 立）。

只做一件事：判断“用户这句话是不是多步只读请求”，决定要不要在 system 段里
追加一句“优先用 run_tool_plan 一次编排”。真正的执行、参数校验、只读白名单
仍在 agents._build_run_tool_plan_tool 里，本模块不碰工具执行面。
"""

from __future__ import annotations

import os

_ACTION_WORDS = (
    "查",
    "读",
    "列",
    "搜",
    "看",
    "找",
    "打开",
    "统计",
    "对比",
    "汇总",
    "提取",
    "检索",
)
_CONNECTORS = ("先", "再", "然后", "接着", "同时", "并且", "顺便", "之后")
_WRITE_WORDS = (
    "写",
    "改",
    "创建",
    "新建",
    "删除",
    "移除",
    "发送",
    "保存",
    "生成",
    "导出",
    "提交",
    "更新",
    "下单",
    "支付",
    "审批",
    "发布",
    "上传",
    "下载",
)
_OFF_VALUES = {"off", "0", "false", "disabled", "no"}


def _enabled(env_name: str, default: str = "auto") -> bool:
    return os.getenv(env_name, default).strip().lower() not in _OFF_VALUES


def _action_hits(text: str) -> int:
    return sum(text.count(word) for word in _ACTION_WORDS)


def should_inject_plan_nudge(user_text: str, tool_names: set[str] | frozenset[str]) -> bool:
    """多步只读请求 → 建议走 run_tool_plan。

    保守条件：必须同时满足“有 run_tool_plan”“至少两个动作词出现”
    “至少一个顺承连接词”。单动作、纯问答、写操作都不会命中。
    """
    if not _enabled("PTC_AUTO_NUDGE"):
        return False
    if "run_tool_plan" not in tool_names:
        return False
    text = str(user_text or "").strip()
    if len(text) < 6:
        return False
    if _action_hits(text) < 2:
        return False
    # 读写混合不引导到只读计划器：run_tool_plan 的白名单只放只读步骤，
    # "先查订单再改地址"被引过去只会在写步骤被拒，反而多绕一轮。
    if any(word in text for word in _WRITE_WORDS):
        return False
    if any(connector in text for connector in _CONNECTORS):
        return True
    # 枚举形（"1. … 2. …" / "① … ② …" / 三个以上动作词 + 顿号列表）同样
    # 说明是多步：没有顺承词也能判，避免"先查 A、B、C 再汇总"这类写法漏提示。
    enum_hits = sum(text.count(mark) for mark in ("1.", "2.", "3.", "①", "②", "③"))
    if enum_hits >= 2:
        return True
    return "、" in text and _action_hits(text) >= 3


def should_force_plan(user_text: str, tool_names: set[str] | frozenset[str]) -> bool:
    """强多步只读请求 → 第一轮用 tool_choice 强制走 run_tool_plan。

    比提示档更保守：至少三个动作词，且要么有顺承连接词，要么有显式枚举；
    只要句子里出现写操作词就退回提示档，避免把“查完再改”锁死在只读计划器里。
    """
    if not _enabled("PTC_HARD_SWITCH", "on"):
        return False
    if "run_tool_plan" not in tool_names:
        return False
    text = str(user_text or "").strip()
    if len(text) < 8:
        return False
    if any(word in text for word in _WRITE_WORDS):
        return False
    if _action_hits(text) < 3:
        return False
    if any(connector in text for connector in _CONNECTORS):
        return True
    enum_hits = sum(text.count(mark) for mark in ("1.", "2.", "3.", "①", "②", "③", "、"))
    return enum_hits >= 2
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
