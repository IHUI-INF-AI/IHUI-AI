# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""续步守卫判据(2026-12-08 立)。

病灶:主循环已有四道"该调未调"守卫 —— 多动作目标(`_maybe_multi_action_nudge`)、
零动作取证(`_maybe_evidence_gap_nudge`)、写意图(`_maybe_write_intent_nudge`)、
首轮低信号空回。四道都要求**本轮零成功动作**或**目标本身多动作/写任务**,于是
"历史里已有真实工具结果、这一轮只说文字"这一档全部落在射程外。企业多轮集
第三回合整题失败(`拿到上一轮结果后用文本回答,不再调读取工具`)正是这一型。

本层只产出判据与提示词,**不改任何动作、不否决、不新增闸门**:
调用方拿到 verdict 才注入一条 user 提醒,注不注入仍由主循环决定。

三条同时成立才算命中:
1. 历史里确有工具动作 —— 否则归 evidence_gap 管,本层不越界;
2. 用户消息含动作意图 —— 复用 ``tool_search.has_action_intent`` 的同一张词表
   (单一真相源),只额外并集"口语弱查看词"(看看/核对/确认一下),不复制主表;
3. 用户消息含续步信号 —— 顺承词、指代词、或省略式("剩下的""其余的")。

刻意不做:
- 不判"任务是否真的没做完"(那需要世界模型,判不了就别猜);
- 不把礼貌收尾、明确停止、纯问答当续步,三类各有排除判据;
- 不拿模型自己的文字当证据(它说"已完成"不算,只看用户这一轮要什么);
- 不读环境变量、不碰工具面:开关与预算由调用方决定,本层纯判据可单测。
"""

from __future__ import annotations

import re
from dataclasses import dataclass
from typing import Any, Final

#: 单次 run 内最多补几步。与既有四道守卫同档:只给第一次锁 tool_choice。
MAX_CONTINUATION_NUDGES: Final = 2

#: 顺承词:明确表示"接着上一轮往下做"。`再(?!见)` 避开问候语。
_SUCCESSION_RE: Final = re.compile(
    r"继续|接着|然后|再(?!见)|还要|还得|还需|另外|顺便|同时|下一步|接下来|往下|续着"
)

#: 指代词:把话题锚回上一轮的工具结果。单独出现不足以命中,必须叠加动作意图。
_REFERENCE_RE: Final = re.compile(
    r"刚才|刚刚|上面|前面|之前|这个|那个|这些|那些|它|其中|剩下的|其余|这批|那条|那份|那个表"
)

#: 口语弱查看词:主表 `_MULTI_ACTION_RE` 未覆盖、但在续步语境里就是"去看一眼"。
#: 与主表是**并集**关系,不重复抄写主表已有的动作动词(测试钉住这一条)。
_SOFT_VIEW_RE: Final = re.compile(
    r"看看|看一下|瞅一眼|瞅瞅|列一下|过一下|核对|比对|确认一下|跟进一下"
)

#: 明确停止/收尾:命中即整条否决,不给"再补一轮"。
_STOP_RE: Final = re.compile(
    r"不用了|不需要|不必了|别查了|别弄了|停止|停一下|取消|算了|先这样|就到这|结束吧"
)

#: 第一人称自指:用户自己要看,不是让助手调工具 —— 软查看词命中这里要排除。
_SELF_VIEW_RE: Final = re.compile(r"我(?:自己)?(?:就)?(?:看看|看一下|瞅瞅|瞅一眼)")


class ContinuationReason:
    """命中类型(纯字符串常量,便于日志聚合,不做枚举迁移)。"""

    SUCCESSION = "succession"
    REFERENCE = "reference"
    ELLIPSIS = "ellipsis"


@dataclass(frozen=True)
class ContinuationVerdict:
    """一次续步判定结果(纯数据,无副作用)。"""

    reason: str
    evidence: tuple[str, ...]
    nudge: str


def _active_signals(text: str) -> tuple[str, ...]:
    """返回命中的续步信号词(逐条可审计);无信号返回空元组。"""
    found: list[str] = []
    for pattern in (_SUCCESSION_RE, _REFERENCE_RE):
        for match in pattern.finditer(text):
            token = match.group(0)
            if token and token not in found:
                found.append(token)
    return tuple(found)


def has_action_intent_loose(text: str) -> bool:
    """动作意图的宽松版:主表命中,或口语弱查看词命中且不是第一人称自指。

    主表来自 ``tool_search.has_action_intent``(局部导入,避免 core→services 的
    模块级循环依赖);本层只补主表没有的口语词,不另抄一张动作动词表。
    """
    from app.services.tool_search import has_action_intent

    if has_action_intent(text):
        return True
    if _SELF_VIEW_RE.search(text):
        return False
    return bool(_SOFT_VIEW_RE.search(text))


def messages_have_prior_tool_activity(messages: Any) -> bool:
    """会话历史里是否出现过真实工具动作。

    三种协议形态都认:`role=tool` 消息、assistant 带 ``tool_calls``、
    content 块里的 ``tool_result``/``tool_use``。取不到形状一律 False
    (fail-closed:宁可少补一轮,不把普通问答拖成循环)。
    """
    if not isinstance(messages, (list, tuple)):
        return False
    for message in messages:
        if not isinstance(message, dict):
            continue
        role = str(message.get("role") or "")
        if role == "tool":
            return True
        if role == "assistant" and message.get("tool_calls"):
            return True
        content = message.get("content")
        if isinstance(content, list):
            for block in content:
                if isinstance(block, dict) and str(block.get("type") or "") in {
                    "tool_result",
                    "tool_use",
                }:
                    return True
    return False


def _build_nudge(tools_hint: str) -> str:
    """补步提示词。只陈述事实与下一步,不替模型判断任务是否完成。"""
    hint = f"可用工具包括 {tools_hint}。" if tools_hint else ""
    return (
        "上一轮已有真实工具结果,但这一轮你只回了文字、没有继续调用工具。"
        f"{hint}"
        "如果用户这次的要求还需要数据或动作,请现在就调用对应工具;"
        "请基于已有结果继续推进,不要用推测代替查询,"
        "也不要把“之前查过”当成这一次的结论。"
    )


def classify_continuation(
    user_message: str,
    *,
    has_prior_tool_activity: bool,
    already_nudged: int = 0,
    max_nudges: int = MAX_CONTINUATION_NUDGES,
    tools_hint: str = "",
) -> ContinuationVerdict | None:
    """续步判据入口:不命中返回 ``None``,命中返回带理由与提示词的纯数据。"""
    text = str(user_message or "").strip()
    if not text:
        return None
    if not has_prior_tool_activity:
        return None
    if already_nudged < 0:
        return None
    if already_nudged >= max_nudges:
        return None
    if _STOP_RE.search(text):
        return None
    if not has_action_intent_loose(text):
        return None

    signals = _active_signals(text)
    if not signals:
        return None

    reason = (
        ContinuationReason.SUCCESSION
        if any(_SUCCESSION_RE.fullmatch(token) for token in signals)
        else ContinuationReason.REFERENCE
    )
    return ContinuationVerdict(
        reason=reason,
        evidence=signals,
        nudge=_build_nudge(tools_hint),
    )


__all__ = [
    "MAX_CONTINUATION_NUDGES",
    "ContinuationReason",
    "ContinuationVerdict",
    "classify_continuation",
    "has_action_intent_loose",
    "messages_have_prior_tool_activity",
]
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
