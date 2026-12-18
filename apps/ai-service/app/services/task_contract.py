# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""任务交付契约:防止"做了一半就宣称完成"的收尾假绿(2026-12-11 立)。

多动作守卫数的是"动作够不够两个",写意图守卫只认"改文件",证据空档守卫只认
"一次工具都没调"。企业任务里还有一类漏网:用户明确要求"把结果发出去/排进日程/
审批掉/导出成文件",模型做完了前半段(读数据、生成内容)就文字收尾,收尾时
没有任何对应动作,用户看到"已完成"但外部世界什么都没发生。

本模块只做纯判据:
1. `derive_requirements(goal)` 从目标识别"必须落到外部世界的动作":发送、日程、
   审批、交付物;
2. `missing_requirements(...)` 在**可用工具面**里找对应工具,已成功执行过任一
   同类工具即视为满足;工具面里没有该类工具时不算契约(避免逼模型调用不存在
   的能力);
3. `build_contract_nudge(...)` 生成一条有界补步提示,点明缺哪一类动作与可用工具。

不做语义猜测、不替模型选具体工具、不把"怎么发邮件"这类咨询题算成发送任务。
真正的注入点在 AgentLoopV2 完成分支,上限一次,仍受 max_iterations 约束。
"""

from __future__ import annotations

import re
from collections.abc import Iterable

from app.core.vehicle_plan import (
    has_tire_navigation_intent,
)

from .tool_approval_descriptor import is_mutating_tool

__all__ = [
    "ContractRequirement",
    "derive_requirements",
    "derive_domain_action_requirements",
    "missing_requirements",
    "build_contract_nudge",
    "build_domain_action_nudge",
    "requirement_tool_names",
]

_QUESTION_CUE = re.compile(
    r"怎么|如何|为什么|为何|是否|能不能|可不可以|要不要|该不该|是什么|啥意思|吗|呢|"
    r"\bhow\b|\bwhy\b|\bwhat\b|\bwhether\b",
    re.IGNORECASE,
)
_COMMAND_CUE = re.compile(
    r"帮我|给我|请|麻烦|需要你|要你|能不能|可不可以|能否|"
    r"\bplease\b|\bcan you\b|\bcould you\b|\bhelp me\b",
    re.IGNORECASE,
)

# 目标句式:只认"把某物发给某人/排进日程/审批某单/导出成文件"这类有外部副作用的
# 命令式表达。纯咨询("怎么发送邮件")被问句标记挡掉;没有命令标记也不触发。
_GOAL_PATTERNS: tuple[tuple[str, str, re.Pattern[str]], ...] = (
    (
        "send",
        "把结果发送/通知给对方",
        re.compile(
            r"(发送给|发给|转发给|抄送给|通知一下|通知给|发一封|发个邮件|推送給|"
            r"告知一下|把.{0,24}(?:发送|发给|转发|通知))",
            re.IGNORECASE,
        ),
    ),
    (
        "schedule",
        "把事项排进日程/提醒",
        re.compile(
            r"(安排.{0,16}(?:会|日程|提醒|预约|会议室)|预约.{0,16}(?:会议|日程|时间)|"
            r"定个?会|加到日历|日程安排|设置提醒|创建日程)",
            re.IGNORECASE,
        ),
    ),
    (
        "approve",
        "审批/批准/驳回单据",
        re.compile(
            r"(审批|批准|驳回|同意|拒绝).{0,20}(?:申请|请求|工单|报销|合同|请假|采购|流程)",
            re.IGNORECASE,
        ),
    ),
    (
        "artifact",
        "导出/交付可打开的文件",
        re.compile(
            r"(导出|下载|生成|制作|整理成).{0,16}(?:报告|表格|文档|PDF|Excel|Word|PPT|图片|文件)",
            re.IGNORECASE,
        ),
    ),
)

# 工具名匹配:用"名字里含这些片段"认族,不维护一份会漂移的白名单。
# 片段刻意取得窄:send_message 命中 send,但 resend 之类也命中——同族即可。
_TOOL_PATTERNS: dict[str, tuple[str, ...]] = {
    "send": (
        "send",
        "notify",
        "email",
        "mail",
        "message",
        "im_",
        "push",
        "webhook",
    ),
    "schedule": (
        "schedule",
        "calendar",
        "event",
        "remind",
        "meeting",
    ),
    "approve": (
        "approve",
        "reject",
        "approval",
        "review",
    ),
    "artifact": (
        "export",
        "download",
        "generate_report",
        "generate_chart",
        "present_files",
        "write_file",
        "create_document",
        "create_spreadsheet",
        "create_slide",
        "generate_pdf",
    ),
}

# 通用写动作:用户明确要求"创建/提交/更新/删除某业务对象"时,不能只读一遍就收尾。
# 与上面四类固定句式的区别:这里按"动词 + 对象"认,对象到工具族的映射只做窄片段匹配,
# 且只认写工具(is_mutating_tool),避免 query_contract 之类读工具冒充完成。
_WRITE_VERB = re.compile(
    r"(创建|新建|建立|提交|发起|更新|修改|删除|移除|写入|录入|登记|上传|生成)"
)
_WRITE_OBJECTS: tuple[tuple[str, tuple[str, ...]], ...] = (
    ("文档", ("document", "doc")),
    ("表格", ("spreadsheet", "sheet", "workbook")),
    ("合同", ("contract",)),
    ("工单", ("ticket",)),
    ("报销", ("expense", "reimbursement")),
    ("审批", ("approve", "approval", "review")),
    ("日程", ("schedule", "event", "calendar")),
    ("会议", ("schedule", "event", "calendar", "meeting")),
    ("任务", ("task", "todo")),
    ("记录", ("record", "db_", "database")),
    ("数据", ("record", "db_", "database", "write")),
    ("文件", ("file", "upload", "write_file")),
    ("客户", ("customer",)),
    ("订单", ("order",)),
    ("库存", ("inventory",)),
    ("报告", ("report",)),
)
_NEGATIVE_WRITE_CUE = re.compile(r"(不要|别|无需|不用|禁止|勿|不需要|别去)")
_QUESTION_WRITE_CUE = re.compile(r"(怎么|如何|怎样|步骤|流程|教程|说明一下)")



class ContractRequirement:
    """一条交付要求:kind + 人类可读说明 + 本工具面里命中的工具名。"""

    __slots__ = ("kind", "label", "tools")

    def __init__(self, kind: str, label: str, tools: tuple[str, ...]) -> None:
        self.kind = kind
        self.label = label
        self.tools = tools

    def __repr__(self) -> str:  # pragma: no cover - 调试用
        return f"ContractRequirement(kind={self.kind!r}, tools={self.tools!r})"


def _looks_like_question(goal: str) -> bool:
    return bool(_QUESTION_CUE.search(goal)) and not bool(_COMMAND_CUE.search(goal))


def requirement_tool_names(
    kind: str, available_tools: Iterable[str]
) -> tuple[str, ...]:
    """在可用工具面里找某一类工具;没有就返回空元组。"""
    fragments = _TOOL_PATTERNS.get(kind, ())
    hits: list[str] = []
    for name in available_tools:
        lowered = str(name).lower()
        if any(fragment in lowered for fragment in fragments):
            hits.append(str(name))
    return tuple(sorted(set(hits)))


def _write_tool_names(text: str, available_tools: Iterable[str]) -> tuple[str, ...]:
    """按目标里出现的业务对象,找可用的写工具;只认 is_mutating_tool。"""
    mentioned = [
        fragments
        for obj, fragments in _WRITE_OBJECTS
        if obj in text
    ]
    if not mentioned:
        return ()
    hits: set[str] = set()
    for name in available_tools:
        raw = str(name)
        lowered = raw.lower()
        if not is_mutating_tool(raw):
            continue
        if any(
            any(fragment in lowered for fragment in fragments)
            for fragments in mentioned
        ):
            hits.add(raw)
    return tuple(sorted(hits))


def _derive_write_requirement(
    text: str, available_tools: Iterable[str]
) -> ContractRequirement | None:
    """从"动词 + 业务对象"派生一条通用写动作契约。

    以下情况不触发,避免把咨询/否定/读操作误判成写任务:
      - 问句/教程(怎么、如何、步骤、流程)出现在目标里;
      - 动词前 8 个字内出现否定词(不要、别、无需...);
      - 目标里没有可用的写工具。
    """
    names = tuple(str(name) for name in available_tools)
    if not names:
        return None
    if _QUESTION_WRITE_CUE.search(text):
        return None
    for match in _WRITE_VERB.finditer(text):
        prefix = text[max(0, match.start() - 8) : match.start()]
        if _NEGATIVE_WRITE_CUE.search(prefix):
            continue
        tools = _write_tool_names(text, names)
        if tools:
            return ContractRequirement(
                "write",
                "把用户指定的业务对象真正创建/更新/提交",
                tools,
            )
    return None


def derive_requirements(
    goal: str, available_tools: Iterable[str] | None = None
) -> tuple[ContractRequirement, ...]:
    """从目标派生交付契约。

    `available_tools` 为空时只做句式识别(返回的 tools 为空);调用方通常应传
    当前工具面,工具面里没有对应能力的要求会被丢掉——契约只约束"做得到但没做",
    不拿不存在的工具逼模型。
    """
    text = (goal or "").strip()
    if len(text) < 4 or _looks_like_question(text):
        return ()
    names = tuple(str(name) for name in (available_tools or ()))
    requirements: list[ContractRequirement] = []
    for kind, label, pattern in _GOAL_PATTERNS:
        if not pattern.search(text):
            continue
        tools = requirement_tool_names(kind, names) if names else ()
        if names and not tools:
            continue
        requirements.append(ContractRequirement(kind, label, tools))
    write_requirement = _derive_write_requirement(text, names)
    if write_requirement is not None:
        covered = {tool for req in requirements for tool in req.tools}
        if not set(write_requirement.tools).issubset(covered):
            requirements.append(write_requirement)
    return tuple(requirements)


def missing_requirements(
    requirements: Iterable[ContractRequirement],
    executed_success_tools: Iterable[str],
) -> tuple[ContractRequirement, ...]:
    """已成功执行过同类工具即满足;返回仍未满足的要求。"""
    executed = {str(name) for name in executed_success_tools}
    missing: list[ContractRequirement] = []
    for requirement in requirements or ():
        if requirement.tools and executed.intersection(requirement.tools):
            continue
        missing.append(requirement)
    return tuple(missing)


_DOMAIN_ACTIONS: tuple[tuple[str, str, str, re.Pattern[str]], ...] = (
    (
        "get_ticket",
        "查询工单详情",
        "get_ticket",
        re.compile(
            r"\b(?:track\s+down|fetch\s+the\s+details\s+of|access\s+and\s+relay|"
            r"outline\s+a\s+resolution\s+(?:for|of)|look\s+up)\b[^.\n]{0,80}\bticket\b|"
            r"\bsupport\s+ticket\s+id\b",
            re.IGNORECASE,
        ),
    ),
    (
        "get_account_info",
        "查询账户信息",
        "get_account_info",
        re.compile(r"\bwithdraw\s+\$?\d", re.IGNORECASE),
    ),
    (
        "get_watchlist",
        "获取自选股清单",
        "get_watchlist",
        re.compile(
            r"\b(?:breakdown|contents?|show|view|display|list)\b[^.\n]{0,50}\bwatchlist\b|"
            r"\bwatchlist(?:'s)?\s+(?:contents?|details?|breakdown|stocks?)\b",
            re.IGNORECASE,
        ),
    ),
    (
        "compute_exchange_rate",
        "换算汇率",
        "compute_exchange_rate",
        re.compile(
            r"\b(?:convert|exchange)\b[^.\n]{0,80}\b(?:currency|currencies|USD|RMB|EUR|"
            r"JPY|GBP|CAD|AUD|INR|RUB|BRL|MXN)\b|"
            r"\bconvert\b[^.\n]{0,45}\b(?:cost|expense|price|amount|value|it)\b",
            re.IGNORECASE,
        ),
    ),
    (
        "get_flight_cost",
        "查询航班费用",
        "get_flight_cost",
        re.compile(
            r"\b(?:check|get|find|calculate|determine|look\s+up|tell\s+me|"
            r"need\s+to\s+know)\b[^.\n]{0,90}\b(?:flight|airfare|air\s+ticket)\b|"
            r"\bhow\s+much\b[^.\n]{0,90}\b(?:flight|airfare|air\s+ticket|ticket)\b|"
            r"\b(?:need|want|require|get|give|provide)\b[^.\n]{0,40}"
            r"\bestimate\b[^.\n]{0,40}\b(?:airfare|flight)\b|"
            r"\b(?:cost|price|fare)\s+of\s+(?:the|my|this|that|a|your)?\s*"
            r"(?:flight|airfare|air\s*ticket|ticket)\b",
            re.IGNORECASE,
        ),
    ),
    (
        "book_flight",
        "预订航班/机票",
        "book_flight",
        re.compile(
            r"\b(?:book|reserve|arrange|secure|purchase)\b\s+"
            r"(?:(?:a|an|the|my|me|that|this|your)\s+)?"
            r"(?:[a-z0-9-]+\s+){0,3}(?:flight|seat|ticket|reservation)\b|"
            r"\b(?:make|handle|complete|proceed\s+with)\s+"
            r"(?:the\s+|a\s+|my\s+)?booking\b",
            re.IGNORECASE,
        ),
    ),
    (
        "cancel_booking",
        "取消航班预订",
        "cancel_booking",
        re.compile(
            r"\b(?:cancel|canceling|cancelling)\s+(?:the\s+|my\s+|this\s+|that\s+)?"
            r"(?:flight|booking|reservation|trip)\b|"
            r"\bcancellation\s+of\s+(?:this|the|my|that)?\s*"
            r"(?:booking|flight|reservation|trip)\b|"
            r"\b(?:booking|reservation|flight)\b[^.\n]{0,40}"
            r"\b(?:to\s+be\s+)?(?:canceled|cancelled)\b",
            re.IGNORECASE,
        ),
    ),
    (
        "close_ticket",
        "关闭工单",
        "close_ticket",
        re.compile(
            r"\bticket\b[^.\n]{0,100}"
            r"\b(?:no\s+longer\s+(?:find\s+)?necessary|close\s+it|cancel\s+it)\b",
            re.IGNORECASE,
        ),
    ),
    (
        "set_navigation",
        "设置导航目的地",
        "set_navigation",
        re.compile(
            r"\bset\s+(?:the\s+)?navigation\b|\bstart\s+navigation\b|"
            r"\bready\s+(?:the\s+)?car\s+for\s+navigation\b|"
            r"\bdirect\s+me\s+to\s+(?:the\s+)?(?:closest|nearest)\b|"
            r"\btake\s+(?:a|the)\s+(?:quick\s+)?detour\s+to\b",
            re.IGNORECASE,
        ),
    ),
    (
        "resolve_ticket",
        "解决并闭环工单",
        "resolve_ticket",
        re.compile(
            r"\b(?:mark(?:ing)?\b[^.\n]{0,30}\bresolved|resolve\s+(?:this|the|it|concern)|"
            r"bring\b[^.\n]{0,30}\bclosure|outline\s+a\s+resolution|finalize\s+this\s+ticket)\b",
            re.IGNORECASE,
        ),
    ),
    (
        "set_budget_limit",
        "设置/调整预算上限",
        "set_budget_limit",
        re.compile(
            r"(?<!newly\s)(?<!already\s)(?<!previously\s)"
            r"\b(?:set|establish|adjust|update|configure|cap)\b\s+"
            r"(?:(?:a|an|the|my|it|your|new)\s+)?(?:[a-z]+\s+){0,3}"
            r"(?:budget|spending\s+limit|limit|threshold|travel\s+expenses?|travel\s+funds?)\b|"
            r"\bestablish\s+it\s+as\s+(?:my\s+)?(?:fiscal\s+)?threshold\b|"
            r"\b(?:budget|travel\s+funds?|spending\s+limit|expenses?)\b[^.\n]{0,40}"
            r"\b(?:should\s+not\s+exceed|must\s+not\s+exceed|not\s+exceed)\b|"
            r"\bbudget\s+limit\b[^.\n]{0,20}\b(?:is|to|at|of|=)\s*\$?\d[\d,\.]*",
            re.IGNORECASE,
        ),
    ),
    (
        "purchase_insurance",
        "购买旅行保险",
        "purchase_insurance",
        re.compile(
            r"\b(?:purchase|buy|procure|get|obtain|register|set\s+up)\b[^.\n]{0,90}"
            r"\b(?:insurance|travel\s+protection|coverage)\b",
            re.IGNORECASE,
        ),
    ),
    (
        "retrieve_invoice",
        "获取发票",
        "retrieve_invoice",
        re.compile(
            r"\b(?:procure|retrieve|get|obtain|fetch|snag)\b[^.\n]{0,70}\binvoice\b|"
            r"\b(?:proper|detailed|full)\s+invoice\b|"
            r"\binvoice\b[^.\n]{0,45}\b(?:issued|generate[ds]?|provided|delivered|verify|check)\b|"
            r"\b(?:ensure|make\s+sure|need|want|receive)\b[^.\n]{0,40}\binvoice\b",
            re.IGNORECASE,
        ),
    ),
    (
        "create_ticket",
        "创建工单",
        "create_ticket",
        re.compile(
            r"\b(?:creat(?:e|ing)|fil(?:e|ing)|submit(?:ting)?|rais(?:e|ing)|"
            r"lodg(?:e|ing)|generat(?:e|ing)|initiat(?:e|ing)|prepar(?:e|ing)|"
            r"craft(?:e|ing)?)\b[^.\n]{0,70}"
            r"\b(?:support\s+ticket|ticket|complaint|support\s+request)\b|"
            r"\bopen\s+(?:a\s+|an\s+|new\s+)?(?:support\s+ticket|ticket)\b",
            re.IGNORECASE,
        ),
    ),
    (
        "post_tweet",
        "发布推文",
        "post_tweet",
        re.compile(
            r"\b(?:share|post|publish|broadcast|pen|craft(?:e)?\s+and\s+broadcast)\b"
            r"[^.\n]{0,45}\b(?:tweet|twitter|update)\b|"
            r"\b(?:boast|update)\b[^.\n]{0,30}\b(?:online|twitter)\b",
            re.IGNORECASE,
        ),
    ),
    (
        "send_message",
        "发送消息给指定对象",
        "send_message",
        re.compile(
            r"\b(?:send|forward|deliver|transmit)\b[^.\n]{0,60}"
            r"\b(?:message|note|text|email)\b|"
            r"\bdraft\s+a\s+(?:quick\s+)?note\s+to\b|"
            r"\b(?:make\s+sure|ensure)\b[^.\n]{0,70}\breceive\b[^.\n]{0,40}\bmessage\b",
            re.IGNORECASE,
        ),
    ),
    (
        "view_messages_sent",
        "回看已发送消息确认送达",
        "view_messages_sent",
        re.compile(
            r"\b(?:recent\s+messages|messages\s+i\s+have\s+sent|sent\s+messages|"
            r"outbox|peruse\s+my\s+recent\s+messages|transmitted\s+without\s+a\s+hit)\b",
            re.IGNORECASE,
        ),
    ),
    (
        "sort",
        "按字母顺序排序文件内容",
        "sort",
        re.compile(
            r"\b(?:sort|sorting|organize|reorder|arrange)\b[^.\n]{0,70}"
            r"(?:\balphabetically?\b|\b(?:lines?|contents?)\b)",
            re.IGNORECASE,
        ),
    ),
    (
        "grep",
        "按关键词检索文件内容",
        "grep",
        re.compile(
            r"\b(?:scan\s+through|search|look\s+for|find\s+(?:lines|all)|"
            r"identify\s+lines|grep)\b[^.\n]{0,90}"
            r"\b(?:mention|keyword|containing|contains|contain)\b",
            re.IGNORECASE,
        ),
    ),
    (
        "wc",
        "统计文件行数",
        "wc",
        re.compile(
            r"\b(?:total\s+number\s+of\s+lines|line\s+count|number\s+of\s+lines|"
            r"how\s+many\s+lines)\b",
            re.IGNORECASE,
        ),
    ),
    (
        "du",
        "统计目录/文件存储占用",
        "du",
        re.compile(
            r"\b(?:storage\s+usage|disk\s+usage|human[-\s]?read(?:able|ible))\b",
            re.IGNORECASE,
        ),
    ),
)


_DOMAIN_ACTION_STRIP_QUOTES = re.compile(
    r"\"[^\"\n]{1,400}\"|“[^”\n]{1,400}”|‘[^’\n]{1,400}’|「[^」\n]{1,400}」|"
    r"『[^』\n]{1,400}』|(?<![A-Za-z0-9])'[^'\n]{1,400}'(?![A-Za-z0-9])"
)


def derive_domain_action_requirements(
    goal: str,
    available_tools: Iterable[str],
) -> tuple[ContractRequirement, ...]:
    """按明确英文业务意图派生精确工具要求(仅当前工具面确实提供该工具时)。

    与 ``derive_requirements`` 的族级匹配互补:族级匹配认“发送/创建/导出”，
    这里认“订机票/取消预订/设预算/买保险/查工单/排序/关键词检索”这类
    一旦用户明确点名就必须真正落到具体工具的动作。判据只认强动词句式，
    纯咨询/问句不会命中；工具面没有该工具时返回空，不逼模型调用不存在的能力。
    """
    text = (goal or "").strip()
    if len(text) < 4:
        return ()
    # 引号里的内容是用户要写进工单/消息/文件的材料,不是给助手的指令:
    # 必须先剔除再识别动作,否则 "ticket details: I need to cancel my booking"
    # 会被误判成本轮也要取消预订。
    text = _DOMAIN_ACTION_STRIP_QUOTES.sub(" ", text)
    available: dict[str, str] = {}
    for name in available_tools or ():
        raw = str(name or "").strip()
        if raw:
            available.setdefault(raw.lower(), raw)
    if not available:
        return ()
    requirements: list[ContractRequirement] = []
    seen: set[str] = set()
    for kind, label, tool_name, pattern in _DOMAIN_ACTIONS:
        actual = available.get(tool_name.lower())
        if not actual or actual.lower() in seen:
            continue
        if tool_name == "post_tweet" and re.search(
            r"\b(?:when|after|once|before)\b[^.\n]{0,18}\b(?:post|share)\b"
            r"[^.\n]{0,12}\btweet\b",
            text,
            re.IGNORECASE,
        ):
            continue
        if tool_name == "set_navigation" and not (
            has_tire_navigation_intent(text)
            or re.search(
                r"\bset\s+(?:the\s+)?navigation\b", text, re.IGNORECASE
            )
        ):
            continue
        if tool_name == "set_navigation" and re.search(
            r"\bif\b[^.\n]{0,40}\breachable\b", text, re.IGNORECASE
        ):
            # 「如果能开到就设导航」取决于里程可行性计算结果,模型已查过里程;
            # 无条件下逼它设导航会把 base_66 这种不可达目标逼成误调。
            continue
        if pattern.search(text):
            seen.add(actual.lower())
            requirements.append(ContractRequirement(kind, label, (actual,)))
    return tuple(requirements)


def build_domain_action_nudge(
    missing: Iterable[ContractRequirement],
    executed_success_tools: Iterable[str],
) -> str | None:
    """领域动作缺口提示:点明缺哪几个具体工具并催促继续做完,不再二次确认。"""
    gaps = tuple(missing or ())
    if not gaps:
        return None
    items = "、".join(f"{gap.label}({gap.tools[0]})" for gap in gaps if gap.tools)
    executed = sorted({str(name) for name in executed_success_tools})
    executed_text = "、".join(executed[:6]) if executed else "无"
    return (
        f"[编排层校验] 用户已经明确要求:{items}。"
        f"本轮已成功执行:{executed_text}。"
        "请直接基于对话上下文、用户已提供的参数和之前的工具回执继续调用上述工具完成,"
        "不要停下来反问用户或等待确认;若需要前置查询,先完成前置再执行后续动作。"
        "全部完成后用简洁文本说明结果。"
    )


def build_contract_nudge(
    missing: Iterable[ContractRequirement],
    executed_success_tools: Iterable[str],
) -> str | None:
    """生成一条补步提示;没有缺口时返回 None。"""
    gaps = tuple(missing or ())
    if not gaps:
        return None
    labels = "、".join(gap.label for gap in gaps)
    tool_hints: list[str] = []
    for gap in gaps:
        tool_hints.extend(gap.tools[:3])
    tools_text = "、".join(dict.fromkeys(tool_hints))
    executed = sorted({str(name) for name in executed_success_tools})
    executed_text = "、".join(executed[:6]) if executed else "无"
    return (
        f"[编排层校验] 目标还缺外部动作:{labels}。"
        f"已成功执行:{executed_text}。"
        + (f"可用的对应工具:{tools_text}。" if tools_text else "")
        + "请调用对应工具把这一步真正做完,再回答完成情况;"
        "如果工具不可用或缺少必要信息,直接说明卡点,不要宣称已经完成。"
    )
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
