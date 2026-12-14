# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""动作承诺句判据(2026-12-14 立)。

病灶:多轮工具任务里,模型在某一轮只回一句"我现在去进入目录/接下来执行重命名"
就结束本轮,没有发起任何 tool_call。上层已经有多动作、取证空档、续步、回执终态
等守卫,但它们判的是**用户目标**或**工具回执**,没有人判"模型自己的话只是承诺"。
BFCL `multi_turn_base_9/10/15/16` 实测都是这一型:文字说要做,状态里没做。

本模块只产出判据与提示词,**不改动作、不否决、不新增闸门**:
调用方拿到 verdict 才注入一条 user 提醒,注不注入仍由主循环决定。

三条同时成立才算命中:
1. 文本里有第一人称/祈使的**未来动作**标记(我这就/我将/Let me/I'll…);
2. 同一句里没有完成标记(已完成/成功/已经/done/completed);
3. 句子不过长(>160 字的多半是正文总结,不按承诺句处理)。

刻意不做:
- 不判"任务是否真的没做完"(那需要世界模型);
- 不把"你可以…/如果需要…"这类给用户的建议当承诺;
- 不读环境变量、不碰工具面:开关与预算由调用方决定,本层纯判据可单测。
"""

from __future__ import annotations

import re
from typing import Final

#: 单次 run 内最多补几步。与既有续步守卫同档,只给第一次锁 tool_choice。
MAX_PROMISE_NUDGES: Final = 2

#: 交回用户档:一次 run 只延长一轮预算,避免把"确实做不到"的任务无限续命。
MAX_HANDBACK_NUDGES: Final = 1

#: 完成标记:同一句里出现任意一个,就不按"只说不做"处理。
_COMPLETION_RE: Final = re.compile(
    r"已完成|已经完成|已成功|成功完成|已全部|已经全部|已处理|已经处理|"
    r"done|completed|success(?:fully)?|finished",
    re.IGNORECASE,
)

#: 未来动作标记:第一人称 + 动作动词,或英文 Let me / I'll / I will / I need to。
#: 中文故意只认"我/咱们"开头,避免把"你可以…"这类给用户的建议误判成承诺。
_PROMISE_RE: Final = re.compile(
    r"(?:"
    r"我(?:现在|这就|马上|立刻|接下来|将|会|要|需要|得|先|去|来)"
    r"[^。！？\n]{0,24}?"
    r"(?:进入|打开|执行|调用|运行|创建|移动|复制|删除|重命名|写入|发送|发布|"
    r"登录|锁定|启动|停止|检查|查看|读取|列出|搜索|比对|比较|排序|整理|添加|"
    r"移除|更新|设置|修改|切换|返回|退出)"
    r"|接下来我(?:会|将|要|去)"
    r"|(?:let\s+me|i(?:'ll|\s+will|\s+need\s+to|\s+am\s+going\s+to))"
    r"[^。！？\n]{0,24}?"
    r"(?:go|enter|open|run|call|create|move|copy|delete|rename|write|send|"
    r"post|login|lock|start|stop|check|read|list|search|compare|sort|update|set|"
    r"navigate|diff)"
    r")",
    re.IGNORECASE,
)

#: 结构化计划字段:模型有时不写“我将…”,而是输出
#: `{"summary": "...", "next_action": "cd into archives and rename"}`。
#: 这类 JSON 状态说明同样是“只说不做”,且比自然语言承诺更明确,优先判。
_PLAN_KEY_RE: Final = re.compile(
    r'"(?:next_action|next_steps?|pending_actions?|remaining_actions?|todo)"'
    r"\s*:\s*\"[^\"]{3,}\"",
    re.IGNORECASE,
)

#: 分句:中英文句末标点与换行。承诺句通常是一句短话,不跨段。
_SENTENCE_SPLIT_RE: Final = re.compile(r"[。！？!?\n]+")

#: 交回用户的收尾话术(2026-12-14 实测):模型在最后一轮承认"没做完",还把
#: 具体命令写出来让用户自己跑。这不是能力边界,是把工作推回用户,必须再给
#: 一轮强制它自己执行。只认明确的未完成/交回语句,不碰正常解释。
_HANDBACK_RE: Final = re.compile(
    r"(?:"
    r"not\s+(?:fully\s+)?completed|not\s+executed|never\s+executed|"
    r"still\s+(?:outstanding|pending|remaining)|could\s+not\s+be\s+(?:fully\s+)?completed|"
    r"to\s+finish[^。！？\n]{0,40}(?:run|execute|diff|move|copy|use)|"
    r"remaining\s+(?:single\s+)?step|"
    r"请(?:您|你)?(?:手动|自行|自己)(?:执行|运行|操作)|"
    r"需要(?:您|你)(?:手动|自行|自己)|"
    r"未(?:能|完成|执行)|尚未完成|没有执行|没(?:有)?执行|"
    r"你(?:可以|需要)(?:运行|执行|手动)"
    r")",
    re.IGNORECASE,
)


def detect_action_promise(text: str) -> str | None:
    """返回命中的承诺片段(截断到 40 字);没命中返回 None。"""
    if not text:
        return None
    plan = _PLAN_KEY_RE.search(text)
    if plan:
        return plan.group(0)[:80]
    for sentence in _SENTENCE_SPLIT_RE.split(text):
        piece = sentence.strip()
        if not piece or len(piece) > 160:
            continue
        if _COMPLETION_RE.search(piece):
            continue
        match = _PROMISE_RE.search(piece)
        if match:
            return match.group(0)[:40]
    return None


def build_promise_nudge(hit: str) -> str:
    """承诺句补步提示:要求立即调用工具,不要把计划当结果。"""
    return (
        f"你上一条只说了“{hit}”，但没有发起任何工具调用。"
        "请立即调用需要的工具把这件事做完；不要用“我将/接下来”这类说明代替动作。"
        "如果用户要求的所有动作都已经完成，请直接给出结果，不要再描述计划。"
    )


def detect_handback(text: str) -> str | None:
    """返回"承认没做完并把命令交回用户"的片段;没命中返回 None。"""
    if not text:
        return None
    match = _HANDBACK_RE.search(text)
    return match.group(0)[:60] if match else None


def build_handback_nudge(hit: str) -> str:
    """交回用户补步提示:动作没做完就自己做,不要把命令写给用户。"""
    return (
        f"你的回答承认还有动作没有完成（“{hit}”），并把执行方式交回用户。"
        "不要把未完成的工作推给用户：现在就调用工具把它做完，再给结果。"
    )


__all__ = [
    "MAX_PROMISE_NUDGES",
    "build_handback_nudge",
    "build_promise_nudge",
    "detect_action_promise",
    "detect_handback",
]
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
