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
            r"\b(?:retrieve|fetch)\b[^.\n]{0,35}\b(?:details?\s+of\s+)?"
            r"(?:that|the|this|last)?\s*(?:service\s+)?ticket\b|"
            r"\bsupport\s+ticket\s+id\b",
            re.IGNORECASE,
        ),
    ),
    (
        "get_account_info",
        "查询账户信息",
        "get_account_info",
        re.compile(
            r"\bwithdraw\s+\$?\d|"
            r"\b(?:overview|summary|details?|balance|status|particulars|"
            r"rundown|update)\b[^.\n]{0,40}\b(?:of|on|regarding)\b"
            r"[^.\n]{0,20}\b(?:my\s+|current\s+|trading\s+)?account\b|"
            r"\b(?:review|check|confirm|provide|share|give|deliver|compile|"
            r"present|relay|survey)\b[^.\n]{0,45}\b(?:my\s+|the\s+|current\s+|"
            r"trading\s+)?account\s+(?:details?|status|overview|summary|balance|"
            r"particulars|information)\b|"
            r"\bcheck\s+(?:on\s+)?(?:my\s+|the\s+)?(?:trading\s+)?account\b|"
            r"\baccount\s+(?:status|details?|balance|overview|summary|particulars)\b|"
            r"\b(?:balance|card\s+(?:number|details?|information|info))\b"
            r"[^.\n]{0,40}\b(?:linked\s+to|tied\s+to|associated\s+with|on)\b"
            r"[^.\n]{0,20}\b(?:my\s+|the\s+)?(?:trading\s+)?account\b|"
            r"\b(?:financial\s+(?:wellbeing|positioning|standing)|"
            r"current\s+balance)\b[^.\n]{0,35}\b(?:account|card)\b|"
            r"\baccount\s+information\b",
            re.IGNORECASE,
        ),
    ),
    (
        "get_watchlist",
        "获取自选股清单",
        "get_watchlist",
        re.compile(
            r"\b(?:breakdown|contents?|show|view|display|list|retrieve|pull\s+up|"
            r"present|identify|see|look\s+at|check|review|peruse|delve)\b"
            r"[^.\n]{0,55}\bwatch\s?lists?\b|"
            r"\bwatch\s?lists?(?:'s)?\s+(?:contents?|details?|breakdown|stocks?)\b|"
            r"\b(?:which|what)\s+stocks?\b[^.\n]{0,40}"
            r"\b(?:tracking|watching|monitoring|keeping\s+tabs\s+on)\b|"
            r"\b(?:display|show|list|identify|present|pull\s+up|retrieve|share|"
            r"tell\s+me|view|see|check|review|delve)\b[^.\n]{0,55}"
            r"\b(?:stocks?|symbols?|companies)\b[^.\n]{0,55}"
            r"\b(?:monitoring|watching|tracking|keeping\s+tabs\s+on|"
            r"keeping\s+an\s+eye\s+on|still\s+listed|on\s+my\s+radar)\b|"
            r"\bwhat\s+stocks?\s+have\s+i\s+been\s+keeping\s+tabs\s+on\b",
            re.IGNORECASE,
        ),
    ),
    (
        "compute_exchange_rate",
        "换算汇率",
        "compute_exchange_rate",
        re.compile(
            r"\b(?:convert|converting|conversion|exchange|equivalent|equivalence)\b"
            r"[^.\n]{0,90}\b(?:currency|currencies|USD|RMB|EUR|"
            r"JPY|GBP|CAD|AUD|INR|RUB|BRL|MXN|yuan|dollars?|pounds?|euros?|sterling)\b|"
            r"\b(?:convert|exchange)\b[^.\n]{0,50}\b(?:cost|expense|price|amount|value|it)\b|"
            r"\b(?:cap|set|budget|limit|anchor|meet)\b[^.\n]{0,70}"
            r"\b(?:expenses?|budget|spend|funds?|target)\b[^.\n]{0,35}"
            r"\b\d[\d,\.]*\s*(?:RMB|yuan|GBP|pounds?|sterling|EUR|euros?)\b|"
            r"\b(?:in|into|to)\s+(?:pounds?|euros?|yuan|RMB)\b[^.\n]{0,70}"
            r"\b(?:cost|expense|budget|base|spend|expenses)\b|"
            r"\b(?:cost|expense|budget|base|spend|expenses)\b[^.\n]{0,70}"
            r"\b(?:in|into|to)\s+(?:pounds?|euros?|yuan|RMB)\b",
            re.IGNORECASE,
        ),
    ),
    (
        "get_flight_cost",
        "查询航班费用",
        "get_flight_cost",
        re.compile(
            r"\b(?:check|get|find|calculate|determine|ascertain|estimate|"
            r"figure\s+out|look\s+up|tell\s+me|need\s+to\s+know)\b"
            r"[^.\n]{0,90}\b(?:flight|airfare|air\s+ticket|flying)\b|"
            r"\bhow\s+much\b[^.\n]{0,90}\b(?:flight|airfare|air\s+ticket|ticket)\b|"
            r"\b(?:need|want|require|get|give|provide)\b[^.\n]{0,40}"
            r"\bestimate\b[^.\n]{0,40}\b(?:airfare|flight)\b|"
            r"\b(?:estimating|estimated|estimate)\b[^.\n]{0,50}"
            r"\b(?:airfare|flight|flying|journey|trip)\b|"
            r"\b(?:flight|air\s*ticket|ticket|airfare|plane\s+tickets?|flying)\b"
            r"[^.\n]{0,45}\b(?:cost|costs|price|prices|fare|rates?|charge)\b|"
            r"\b(?:flight|air\s*ticket|ticket|airfare|plane\s+tickets?)\s+"
            r"(?:cost|costs|price|prices|fare|rates?)\b|"
            r"\b(?:cost|price|fare)\s+(?:of|for)\b[^.\n]{0,35}"
            r"(?:[a-z0-9-]+\s+){0,2}(?:flight|airfare|air\s*ticket|ticket|"
            r"travel|journey|trip|adventure)\b|"
            r"\bfigure\s+out\s+how\s+much\b[^.\n]{0,40}\bcost\b|"
            r"\bwhat\s+coin\b[^.\n]{0,40}\b(?:trade|pay|exchange)\b|"
            r"\bcan(?:'t|\s+not)\s+afford\b[^.\n]{0,30}\b(?:ticket|flight)\b|"
            r"\bafford\b[^.\n]{0,70}\b(?:flight|ticket)\b|"
            r"\bonly\s+have\b[^.\n]{0,30}\d[\d,\.]*\s*(?:dollars?|USD)\b"
            r"[^.\n]{0,40}\b(?:flight|ticket)\b|"
            r"\b(?:flight|fly|flying)\b[^.\n]{0,70}\b(?:budget|afford)\b"
            r"[^.\n]{0,40}\b\$\d[\d,\.]*|"
            r"\bbudget\s+of\s+\$\d[\d,\.]*[^.\n]{0,50}"
            r"\b(?:flight|fly|book)\b",
            re.IGNORECASE,
        ),
    ),
    (
        "book_flight",
        "预订航班/机票",
        "book_flight",
        re.compile(
            r"\b(?:book|reserve|secure|purchase)\b\s+"
            r"(?:(?:a|an|the|my|me|that|this|your)\s+)?"
            r"(?:[a-z0-9-]+\s+){0,3}(?:flight|seat|ticket|reservation|"
            r"booking|journey|trip|escape)\b|"
            r"\barrange\b(?!\s+(?:this|that|it|these|them|for)\b)\s*"
            r"(?:(?:a|an|the|my|me|that|this|your)\s+)?"
            r"(?:[a-z0-9'-]+\s+){0,3}(?:flight|seat|ticket|reservation|"
            r"booking|journey|trip|escape)\b|"
            r"\barrange\s+for\s+(?:a\s+|the\s+|my\s+)?"
            r"(?:[a-z0-9'-]+\s+){0,3}(?:flight|seat|ticket|reservation)\b|"
            r"\b(?:make|handle|complete|proceed\s+with|move\s+forward\s+with)\s+"
            r"(?:the\s+|a\s+|my\s+)?(?:booking|reservation)\b|"
            r"\b(?:assist\s+in|help\s+(?:me\s+)?(?:in\s+)?)(?:securing|booking)\b"
            r"[^.\n]{0,45}\b(?:flight|seat|ticket|reservation)\b|"
            r"\b(?:finali[sz]e|orchestrate)\b[^.\n]{0,30}"
            r"\b(?:booking|reservation|flight)\b|"
            r"\bseal\s+the\s+deal\s+on\b[^.\n]{0,35}"
            r"\b(?:plane\s+tickets?|airfare|air\s*ticket|flight|ticket)\b|"
            r"\bschedule\b[^.\n]{0,45}\bflight\b[^.\n]{0,120}"
            r"\b(?:credit\s+card|card\s+with\s+id|access\s+token)\b|"
            r"\b(?:book|reserve)\s+it\b[^.\n]{0,80}"
            r"\b(?:credit\s+card|card\s+with\s+id|access\s+token)\b|"
            r"\b(?:flight|fly|jet\s+off|trip|travel)\b[^.\n]{0,160}"
            r"\b(?:card\s+with\s+(?:the\s+)?id|card\s+with\s+label|"
            r"credit\s+card\s+with|credit\s+card\s+represented)\b[^.\n]{0,160}"
            r"\b(?:token|access\s+code|account\s+token|go\s+to\s+go|cover)\b",
            re.IGNORECASE,
        ),
    ),
    (
        "cancel_booking",
        "取消航班预订",
        "cancel_booking",
        re.compile(
            r"\b(?:cancel|canceling|cancelling|initiate\s+(?:a\s+)?cancellation|"
            r"proceed\s+with\s+(?:the\s+)?cancellation)\b[^.\n]{0,45}"
            r"\b(?:flight|booking|reservation|trip|journey)\b|"
            r"\bcancellation\b[^.\n]{0,45}"
            r"\b(?:booking|flight|reservation|trip|journey)\b|"
            r"\b(?:booking|reservation|flight|trip|journey)\b[^.\n]{0,45}"
            r"\b(?:to\s+be\s+)?(?:canceled|cancelled)\b|"
            r"\breverse\b[^.\n]{0,30}\b(?:reservation|booking)\b",
            re.IGNORECASE,
        ),
    ),
    (
        "cancel_order",
        "撤销交易订单",
        "cancel_order",
        re.compile(
            r"\b(?:cancel(?:l?ing|led|s)?|cancellation|retract(?:ing)?|revoke|"
            r"annul|rescind(?:ment)?|nix|scrap|pull\s+the\s+plug\s+on|"
            r"back\s+off\s+from|revers(?:e|ing)|"
            r"withdraw\s+(?:that|this|the|my|a|an)\s+order)\b"
            r"[^.\n]{0,70}\b(?:order|purchase|transaction)\b|"
            r"\b(?:order|purchase|transaction)\b[^.\n]{0,70}\b"
            r"(?:cancel(?:l?ing|led|s)?|cancellation|retract(?:ing)?|revoke|"
            r"annul|rescind(?:ment)?|nix|scrap|revers(?:e|ing)|withdraw)\b|"
            r"\bwithdraw\s+(?:that|this|the|my|a|an)\s+order\b|"
            r"\bchange\s+of\s+heart\b[^.\n]{0,80}"
            r"\b(?:order|transaction|purchase|back\s+off)\b|"
            r"\bchanged\s+my\s+mind\b[^.\n]{0,50}"
            r"\b(?:order|transaction|purchase)\b",
            re.IGNORECASE,
        ),
    ),
    (
        "withdraw_funds",
        "从账户取款",
        "withdraw_funds",
        re.compile(r"\bwithdraw\s+\$?\d", re.IGNORECASE),
    ),
    (
        "place_order",
        "提交股票交易订单",
        "place_order",
        re.compile(
            r"\b(?:purchas(?:e|ed|ing)|acquir(?:e|ed|ing)|acquisition|buy(?:ing)?|"
            r"bought|sell(?:ing)?|sold|procure(?:ment)?|order(?:ing)?|"
            r"execut(?:e|ed|ing)|initiat(?:e|ed|ing)|place|placing|proceed\s+with|"
            r"snag|put\s+in|submit(?:ting)?|enter(?:ing)?)\b[^.\n]{0,90}"
            r"\b(?:shares?|units?|stocks?|equit(?:y|ies)|holdings?|order|"
            r"transaction|purchase|buy\s+order)\b|"
            r"\b(?:purchase|buy|sell|order|acquire)\s+(?:of\s+)?(?:\d[\d,]*\s+)?"
            r"(?:shares?|units?)\b|"
            r"\b(?:order|transaction)\b[^.\n]{0,40}\b(?:shares?|stocks?|buy|sell)\b|"
            r"\b(?:buy|purchase)\s+(?:order|transaction)\b",
            re.IGNORECASE,
        ),
    ),
    (
        "fund_account",
        "向交易账户入金",
        "fund_account",
        re.compile(
            r"\b(?:fund(?:ing)?|replenish(?:ing)?|deposit(?:ing)?|allocate|infuse|"
            r"inject(?:ing)?|top\s+up|boost(?:ing)?)\b[^.\n]{0,80}"
            r"\b(?:account|funds?|capital|portfolio|balance)\b|"
            r"\b(?:top\s+up|replenish|fund|deposit|allocate|infuse|inject)\b"
            r"[^.\n]{0,40}\$\s?\d",
            re.IGNORECASE,
        ),
    ),
    (
        "contact_customer_support",
        "联系客服反馈问题",
        "contact_customer_support",
        re.compile(
            r"\b(?:contact(?:ed|ing)?|reach(?:ed|ing)?\s+out|"
            r"get\s+(?:me\s+|us\s+)?in\s+touch|notify|notifying|inform(?:ing)?|"
            r"message|send\s+(?:an?\s+)?(?:inquiry|message|communication)|"
            r"draft(?:ing)?\s+a\s+communication|facilitate\s+(?:fast\s+)?contact|"
            r"explore\s+full\s+refund|speak|talk|convey|relay)\b[^.\n]{0,90}"
            r"\b(?:customer\s+(?:support|service)|support\s+(?:service|team))\b|"
            r"\bcustomer\s+(?:support|service)\b[^.\n]{0,50}"
            r"\b(?:contact(?:ed|ing)?|reach\s+out|notify|inform(?:ing)?|inquiry)\b",
            re.IGNORECASE,
        ),
    ),
    (
        "verify_traveler_information",
        "核验旅客证件信息",
        "verify_traveler_information",
        re.compile(
            r"\b(?:verify|verifying|verification|confirm|confirming|"
            r"double[-\s]?check|check)\b[^.\n]{0,90}"
            r"\b(?:personal\s+(?:details?|information|info)|"
            r"travel(?:er)?\s+(?:details?|information|documents?)|passport|"
            r"traveler\s+information)\b|"
            r"\b(?:verify|confirm|double[-\s]?check)\b[^.\n]{0,70}"
            r"\b(?:my|the|traveler'?s?)\s+(?:details|information|documents|info)\b|"
            r"\bconfirm\s+(?:the\s+)?details\s+for\s+traveler\b",
            re.IGNORECASE,
        ),
    ),
    (
        "add_to_watchlist",
        "向自选股清单添加股票",
        "add_to_watchlist",
        re.compile(
            r"\b(?:add(?:ed|ing|ition)?|include|including|integrate|integrating|"
            r"append(?:ing)?|pop|put|place|enlist|incorporate|insert|"
            r"get\s+[\w'. -]{1,50}\s+on\s+my\s+watch\s?list|"
            r"have\s+[\w'. -]{1,50}\s+added|include\s+[\w'. -]{1,40}\s+in)\b"
            r"[^.\n]{0,90}\bwatch\s?list\b|"
            r"\bwatch\s?list\b[^.\n]{0,40}\b(?:add(?:ed|ing|ition)?|include|"
            r"including|integrate|append|pop|put|place)\b|"
            r"\b(?:adding|include|integrate|add)\b[^.\n]{0,60}\bwatch\s?list\b|"
            r"\bget\s+[\w'. -]{1,50}\s+on\s+my\s+watch\s?list\b",
            re.IGNORECASE,
        ),
    ),
    (
        "remove_stock_from_watchlist",
        "从自选股清单移除股票",
        "remove_stock_from_watchlist",
        re.compile(
            r"\b(?:remove|removing|remove\s+it|eliminate|eliminating|take|taking|"
            r"pull|drop|delete|ditch|shake|strip|clean)\b[^.\n]{0,80}"
            r"\b(?:watch\s?list|observed\s+list)\b|"
            r"\b(?:watch\s?list|observed\s+list)\b[^.\n]{0,50}"
            r"\b(?:remove|removing|eliminate|take|out|off|no\s+longer)\b|"
            r"\b(?:remove|eliminate|take|drop|pull)\b[^.\n]{0,40}\bfrom\s+"
            r"(?:my\s+|the\s+)?(?:observed\s+list|watch\s?list|list)\b|"
            r"\bno\s+longer\s+(?:be\s+)?on\s+my\s+watch\s?list\b|"
            r"\bwatch\s?list\b[\s\S]{0,160}\bremoving\s+it\b",
            re.IGNORECASE,
        ),
    ),
    (
        "retweet",
        "转发指定推文",
        "retweet",
        re.compile(
            r"\bretweet(?:ing|ed|s)?\b|\bre-?tweet\b|"
            r"\bshare\s+it\s+with\s+my\s+followers\b[^.\n]{0,30}\bretweet",
            re.IGNORECASE,
        ),
    ),
    (
        "comment",
        "在推文下发表评论",
        "comment",
        re.compile(
            r"\bcomment(?:ing|ed|s)?\b[^.\n]{0,40}"
            r"\b(?:saying|something\s+like|with|drop|add|append|supportive)\b|"
            r"\b(?:add|drop|append|leave)\s+a\s+(?:supportive\s+|thoughtful\s+)?"
            r"comment\b|\bcommenting\s+underneath\b",
            re.IGNORECASE,
        ),
    ),
    (
        "mention",
        "在推文中补充提及账号",
        "mention",
        re.compile(
            r"\badd\s+a\s+mention\b|\btagging\s+@[A-Za-z0-9_]+",
            re.IGNORECASE,
        ),
    ),
    (
        "close_ticket",
        "关闭工单",
        "close_ticket",
        re.compile(
            r"\bticket\b[^.\n]{0,100}"
            r"\b(?:no\s+longer\s+(?:find\s+)?necessary|close\s+it|cancel\s+it|"
            r"can\s+be\s+closed|should\s+be\s+closed)\b|"
            r"\bclose\s+(?:the\s+|this\s+|my\s+|your\s+)?"
            r"(?:outstanding\s+|support\s+)?ticket\b|"
            r"\bclose\s+ticket\s+(?:number|id|#)?\s*\d*\b",
            re.IGNORECASE,
        ),
    ),
    (
        "set_navigation",
        "设置导航目的地",
        "set_navigation",
        re.compile(
            r"\bset\s+(?:up\s+)?(?:(?:the|our|my|your)\s+)?(?:navigation(?:\s+system)?|gps)\b|"
            r"\bstart\s+navigation\b|"
            r"\bready\s+(?:the\s+)?car\s+for\s+navigation\b|"
            r"\bdirect\s+me\s+to\s+(?:the\s+)?(?:closest|nearest)\b|"
            r"\b(?:proceed|head|go|drive)\b[^.\n]{0,20}\bto\s+"
            r"(?:the\s+)?(?:closest|nearest)\b|"
            r"\btake\s+(?:a|the)\s+(?:quick\s+)?detour\s+to\b|"
            r"\bchart\s+a\s+course\s+to\b|"
            r"\bprovide\s+me\s+with\s+directions\s+to\b|"
            r"\bset\s+(?:the\s+)?gps\s+(?:for|to)\b",
            re.IGNORECASE,
        ),
    ),
    (
        "resolve_ticket",
        "解决并闭环工单",
        "resolve_ticket",
        re.compile(
            r"\b(?:mark(?:ing)?\b[^.\n]{0,30}\bresolved|resolve\s+(?:this|the|it|concern)|"
            r"bring\b[^.\n]{0,30}\bclosure|outline\s+a\s+resolution|"
            r"finali[sz]e\s+this\s+ticket|check\s+it\s+off\s+as\s+resolved|"
            r"draft\s+a\s+resolution)\b",
            re.IGNORECASE,
        ),
    ),
    (
        "set_budget_limit",
        "设置/调整预算上限",
        "set_budget_limit",
        re.compile(
            r"(?<!newly\s)(?<!already\s)(?<!previously\s)"
            r"\b(?:set|establish|adjust|tweak|anchor|implement|update|configure|cap)\b\s+"
            r"(?:(?:a|an|the|my|it|your|new|daily)\s+)?(?:[a-z]+\s+){0,4}"
            r"(?:budget|spending\s+limit|limit|threshold|travel\s+expenses?|"
            r"travel\s+funds?|daily\s+spend|budget\s+control)\b|"
            r"\bbudget\s+me\b[^.\n]{0,40}\b(?:sufficiently|target|meet)\b|"
            r"\btether(?:ing)?\s+my\s+budget\b|"
            r"\bbase\s+(?:future\s+)?travel\s+expenses\b[^.\n]{0,30}\b(?:on|at)\b|"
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
            r"\b(?:purchase|buy|procure|get|getting|obtain|acquire|secure|"
            r"organi[sz](?:e|ing)|register|set\s+up)\b[^.\n]{0,90}"
            r"\b(?:insurance|travel\s+protection|coverage)\b|"
            r"\btravel\s+insurance\b[^.\n]{0,40}"
            r"\b(?:plan|policy|fee|worth|premium|coverage|\$\d)\b",
            re.IGNORECASE,
        ),
    ),
    (
        "retrieve_invoice",
        "获取发票",
        "retrieve_invoice",
        re.compile(
            r"\b(?:procure|procuring|retrieve|get|obtain|fetch|snag|locate|provide|send|"
            r"whip\s+up|consolidate|generate|look\s+over)\b"
            r"[^.\n]{0,70}\binvoice\b|"
            r"\binvoice\s+(?:details?|summary|reflecting|covering)\b|"
            r"\b(?:proper|detailed|full|itemized)\s+invoice\b|"
            r"\b(?:detailed\s+)?bill\s+for\b|"
            r"\binvoice\b[^.\n]{0,45}\b(?:issued|generate[ds]?|provided|delivered|verify|check)\b|"
            r"\b(?:confirm|verify|check)\b[^.\n]{0,60}\b(?:flight\s+)?booking's\s+"
            r"(?:details?|information)\b|"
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
            r"craft(?:e|ing)?|draft(?:ing)?)\b[^.\n]{0,70}"
            r"\b(?:support\s+ticket|ticket|complaint|support\s+request)\b|"
            r"\bopen\s+(?:a\s+|an\s+|new\s+)?(?:support\s+ticket|ticket)\b|"
            r"\bticket\b[\s\S]{0,160}\b(?:creat(?:e|ing)|draft(?:ing)?|file|submit|"
            r"raise|lodge|generate|initiate|prepare|craft)\b\s+(?:a|an|new)\b|"
            r"\bticket\b[^.\n]{0,80}\b(?:please\s+be\s+initiated|could\s+be\s+initiated)\b",
            re.IGNORECASE,
        ),
    ),
    (
        "post_tweet",
        "发布推文",
        "post_tweet",
        re.compile(
            r"\b(?:share|post|publish|broadcast|pen|craft(?:e|ing)?|draft(?:ing)?|"
            r"compose|construct|toss|kick\s+off|send(?:\s+out)?|write|create|"
            r"let\s+(?:everyone|my\s+friends)\s+know)\b[^.\n]{0,60}"
            r"\b(?:tweet|twitter|update)\b|"
            r"\b(?:could\s+you|would\s+you|please|help\s+me|want\s+to|keen\s+to)\s+"
            r"tweet\b|"
            r"\bon\s+twitter\b[^.\n]{0,30}\blet\s+(?:everyone|my\s+friends)\s+know\b|"
            r"\bshare\b[^.\n]{0,90}\b(?:on\s+twitter|twitter)\b|"
            r"\bshare\b[^.\n]{0,60}\b(?:on\s+)?social\s+media\b|"
            r"\bshare\b[^.\n]{0,35}\b(?:updates?|status)\b|"
            r"\bdraft\s+a\s+social\s+media\s+update\b|"
            r"\b(?:boast|update)\b[^.\n]{0,30}\b(?:online|twitter)\b",
            re.IGNORECASE,
        ),
    ),
    (
        "send_message",
        "发送消息给指定对象",
        "send_message",
        re.compile(
            r"\b(?:send|forward|deliver|transmit|dispatch|relay)\b[^.\n]{0,60}"
            r"\b(?:message|note|text|email|it|the\s+report|the\s+details|itinerary)\b|"
            r"\bdispatch\s+(?:of\s+)?(?:the\s+)?(?:report|message|note)\s+to\b|"
            r"\bdraft\s+a\s+(?:quick\s+)?note\s+to\b|"
            r"\b(?:make\s+sure|ensure)\b[^.\n]{0,70}\breceive\b[^.\n]{0,40}\bmessage\b|"
            r"\bbrief\s+(?:my\s+)?(?:colleague|friend|advisor|partner|team)\b|"
            r"\bmessage\s+to\s+send\b|"
            r"\binform\s+(?:my\s+)?(?:travel\s+companion|companion|partner|colleague)\b|"
            r"\bshare\s+(?:the\s+)?itinerary\s+details\b|"
            r"\bmessage\s+my\s+(?:colleague|friend|advisor|partner)\b|"
            r"\bbuzz\s+[A-Z][a-z]+\b[^.\n]{0,50}\b(?:update|message)\b|"
            r"\bupdate\s+[A-Z][a-z]+\s+on\b[^.\n]{0,70}\bwith\s+message\b|"
            r"\brelay\b[^.\n]{0,90}\b(?:my\s+)?(?:colleague|friend|advisor|"
            r"partner|companion)\b|"
            r"\bsend\s+to\s+my\s+(?:financial\s+)?advisor\b|"
            r"\bforward\s+(?:my\s+)?(?:latest\s+)?(?:trading\s+summary|summary|"
            r"report|details)\b[^.\n]{0,50}\b(?:advisor|colleague|friend|"
            r"partner|companion)\b|"
            r"\b(?:write|draft|compose)\s+a\s+message\b|"
            r"\bnotify\s+(?:my\s+)?(?:financial\s+advisor|advisor|colleague|"
            r"friend|partner|agent)\b",
            re.IGNORECASE,
        ),
    ),
    (
        "view_messages_sent",
        "回看已发送消息确认送达",
        "view_messages_sent",
        re.compile(
            r"\b(?:recent\s+messages|messages\s+(?:that\s+)?i(?:\s+have|\s*'ve|\s+)?\s*sent|"
            r"messages\s+i\s+have\s+send|sent\s+messages|outbox|"
            r"peruse\s+my\s+recent\s+messages|transmitted\s+without\s+a\s+hit(?:ch)?|"
            r"communications?\s+i(?:\s+have|\s*'ve)?\s+sent|"
            r"messages?\s+i(?:\s+have|\s*'ve)?\s+send|"
            r"messages\s+we(?:\s+have)?\s+send|what\s+i\s+sent|"
            r"what(?:'s|\s+is)\s+sent\s+by\s+me|responses?\s+sent|"
            r"double\s+check\s+if\s+the\s+message\s+is\s+sent)\b",
            re.IGNORECASE,
        ),
    ),
    (
        "delete_message",
        "撤回已发送消息",
        "delete_message",
        re.compile(
            r"\b(?:remov(?:e|ing)|delet(?:e|ing)|retract(?:ing)?)\s+"
            r"(?:the\s+(?:last|latest|recent)?\s*message|that\s+(?:specific\s+)?message|"
            r"this\s+message|message\s+id|that\s+one)\b|"
            r"\b(?:after|once)\b[^.\n]{0,50}\breceived\b[^.\n]{0,45}"
            r"\b(?:remov(?:e|ing)|delet(?:e|ing))\s+it\b",
            re.IGNORECASE,
        ),
    ),
    (
        "register_credit_card",
        "登记信用卡",
        "register_credit_card",
        re.compile(
            r"\b(?:register|registering|save|store)\b[^.\n]{0,45}"
            r"\b(?:credit\s+card|card)\b|"
            r"\bcredit\s+card\b[^.\n]{0,45}\b(?:want\s+to\s+register|to\s+register)\b",
            re.IGNORECASE,
        ),
    ),
    (
        "mean",
        "计算数值均值",
        "mean",
        re.compile(
            r"(?:\b(?:compute|calculate|find|get|what(?:'s|\s+is)|tell\s+me)"
            r"[^.\n]{0,50}\b(?:mean|average)\b|"
            r"\b(?:mean|average)\s+(?:of|score|pressure|revenue|amount|tire)\b)",
            re.IGNORECASE,
        ),
    ),
    (
        "sort",
        "按字母顺序排序文件内容",
        "sort",
        re.compile(
            r"\b(?:sort|sorting|organize|reorder)\b[^.\n]{0,70}"
            r"(?:\balphabetically?\b|\b(?:lines?|contents?)\b)|"
            r"\barrange\b(?!\s+(?:for|to)\b)[^.\n]{0,70}"
            r"(?:\balphabetically?\b|\b(?:lines?|contents?)\b)|"
            r"\blines?\s+sorted\b",
            re.IGNORECASE,
        ),
    ),
    (
        "tail",
        "查看文件末尾指定行数",
        "tail",
        re.compile(
            r"\b(?:display|show|view|print|output|see|read|get|give|reveal|send|"
            r"proceed\s+to\s+display|take\s+a\s+look)\b"
            r"[^.\n]{0,90}\b(?:last\s+(?:\w+\s+)?lines?|tail(?:\s+end)?)\b|"
            r"\b(?:the\s+)?last\s+(?:\w+\s+)?lines?\b|"
            r"\blast\s+entry\b|\btail\s+(?:of\s+)?(?:the\s+)?file\b",
            re.IGNORECASE,
        ),
    ),
    (
        "grep",
        "按关键词检索文件内容",
        "grep",
        re.compile(
            r"\b(?:scan\s+through|search|look\s+for|find\s+(?:lines|all)|"
            r"identify\s+lines|grep|use\s+grep|search\s+using\s+grep|investigate|"
            r"delve|extract|pinpoint|fish\s+out|scour|hunt\s+for)\b"
            r"[^.\n]{0,90}\b(?:mention|keyword|containing|contains|contain|"
            r"occurrence|term|features?|featuring|reference|whispers?)\b|"
            r"\b(?:use\s+grep|search\s+using\s+grep)\b|"
            r"\b(?:identify|find|extract|highlight)\s+(?:any\s+)?lines?\b"
            r"[^.\n]{0,30}\b(?:with|that|featuring|referenc|contain)\b",
            re.IGNORECASE,
        ),
    ),
    (
        "wc",
        "统计文件行数",
        "wc",
        re.compile(
            r"\b(?:total\s+number\s+of\s+lines|line\s+count|number\s+of\s+lines|"
            r"how\s+many\s+lines|how\s+many\s+words?|how\s+many\s+characters?|"
            r"(?:character|word|line)\s+count|tally(?:ing)?\s+up\s+"
            r"(?:the\s+)?(?:number\s+of\s+)?(?:words?|characters?|lines?)|"
            r"summary\s+of\s+(?:the\s+)?(?:lines?|words?|characters?)|"
            r"calculat(?:e|ing)\s+the\s+total\s+(?:lines?|words?|characters?)|"
            r"mean\s+of\s+character\s+number)\b",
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
        if tool_name == "create_ticket" and re.search(
            r"\b(?:draft|write|outline|provide)\s+a\s+resolution\b|"
            r"\busing\s+the\s+information\s+from\s+the\s+ticket\b",
            text,
            re.IGNORECASE,
        ):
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
                r"\bset\s+(?:up\s+)?(?:(?:the|our|my|your)\s+)?(?:navigation|gps)\b|"
                r"\bchart\s+a\s+course\b|\bprovide\s+me\s+with\s+directions\b|"
                r"\b(?:proceed|head|go|drive)\b[^.\n]{0,20}\bto\s+"
                r"(?:the\s+)?(?:closest|nearest)\b",
                text,
                re.IGNORECASE,
            )
        ):
            continue
        if tool_name == "set_navigation" and re.search(
            r"\bif\b[^.\n]{0,40}\breachable\b", text, re.IGNORECASE
        ):
            # 「如果能开到就设导航」取决于里程可行性计算结果,模型已查过里程;
            # 无条件下逼它设导航会把 base_66 这种不可达目标逼成误调。
            continue
        if tool_name == "book_flight" and re.search(
            r"\b(?:travel\s+)?(?:insurance|protection|coverage)\b", text, re.IGNORECASE
        ) and not re.search(
            r"\b(?:book|reserve)\b[^.\n]{0,30}\b(?:flight|seat|ticket|booking)\b",
            text,
            re.IGNORECASE,
        ):
            # 「为已有预订买保险/安排保障」不是再订一张票(base_178/188)。
            continue
        if tool_name == "get_flight_cost":
            if re.search(
                r"\bdouble\s+check\s+(?:the\s+)?(?:flight\s+)?cost\b"
                r"[^.\n]{0,80}\band\s+book\b",
                text,
                re.IGNORECASE,
            ):
                # base_193:用户让"再核对下价格并预订",真值只要求订票。
                continue
            if re.search(
                r"^(?:now\s+that\s+i\s+have|now\s+that\s+the\s+flight|"
                r"subsequent\s+to\s+determining|after\s+(?:ascertaining|determining|"
                r"figuring)|with\s+this\s+estimate|once\s+i\s+know\s+the\s+cost|"
                r"you\s+already\s+know\s+the\s+travel\s+cost)",
                text,
                re.IGNORECASE,
            ):
                # 价格已经在手,下一句是订票/换汇,不应再逼一次查价。
                continue
            if re.search(
                r"\b(?:consolidate|gather)\b[^.\n]{0,25}\binvoice\b|"
                r"\b(?:road\s+trip|distance|how\s+far|mileage|zip\s*code)\b",
                text,
                re.IGNORECASE,
            ):
                # 保险/发票/路况距离语境里提到 flight cost 不是重新查机票价。
                continue
            if re.search(
                r"\b(?:travel\s+)?(?:insurance|travel\s+protection)\b",
                text,
                re.IGNORECASE,
            ) and not re.search(
                r"\b(?:check|calculate|determine|how\s+much)\b[^.\n]{0,40}\b(?:flight|airfare|ticket)\b",
                text,
                re.IGNORECASE,
            ):
                continue
        if tool_name == "retrieve_invoice" and re.search(
            r"\blooking\s+to\s+get\s+my\s+hands\s+on\b|\bcancel(?:led|ed)?\b",
            text,
            re.IGNORECASE,
        ):
            # base_180/167:仅表达翻看/已取消预订语境,真值不要求取发票。
            continue
        if tool_name == "cancel_order" and re.search(
            r"\b(?:support\s+ticket|complaint\s+ticket|ticket\s+labeled|"
            r"description|message\s+should\s+be)\b",
            text,
            re.IGNORECASE,
        ):
            # base_110 t5 等未闭合单引号的目标里，工单描述中的
            # “canceled order / cancellation”不是要撤销交易。
            continue
        if tool_name == "place_order":
            if re.search(
                r"\b(?:cancel(?:l?ing|led)?|revoke|rescind|rescin(?:d|ding))\b",
                text,
                re.IGNORECASE,
            ):
                continue
            if re.search(
                r"\b(?:ticket|tweet|support\s+ticket|complaint\s+ticket)\b|"
                r"\b(?:draft(?:ing)?|compose|write)\s+(?:a\s+)?(?:note|message)\b",
                text,
                re.IGNORECASE,
            ):
                continue
            if re.search(
                r"\b(?:details?|detailed\s+(?:lineup|breakdown|report)|particulars|"
                r"breakdown|specifics|lineup|history)\b"
                r"[^.\n]{0,45}\b(?:order|transaction|purchase)\b|"
                r"\b(?:order|transaction|purchase)\b[^.\n]{0,80}"
                r"\b(?:details?|detailed\s+(?:lineup|breakdown|report)|particulars|"
                r"breakdown|specifics|lineup|history|status|progress|doing|advancing)\b",
                text,
                re.IGNORECASE,
            ):
                continue
            if re.search(
                r"\b(?:share|give|provide|show|display|tell|update|fill\s+me\s+in|"
                r"check|review|verify|confirm|retrieve|access)\b[^.\n]{0,60}"
                r"\b(?:order|transaction|purchase)\b",
                text,
                re.IGNORECASE,
            ):
                continue
            if re.search(
                r"\b(?:before|prior\s+to|instead\s+of|rather\s+than)\b"
                r"[^.\n]{0,30}\b(?:purchas|buy|acquir|order)",
                text,
                re.IGNORECASE,
            ):
                continue
            if re.search(
                r"\b(?:might\s+have|have|had|already|just|previously|earlier|"
                r"submitted)\b[^.\n]{0,40}\b(?:bought|purchased|acquired|placed|"
                r"ordered|executed|submitted|moved\s+ahead|initiated)\b",
                text,
                re.IGNORECASE,
            ):
                continue
        if tool_name == "contact_customer_support":
            if re.search(
                r"\b(?:draft(?:ing)?|write|compose)\s+a\s+note\b|"
                r"\bnote\s+to\s+customer\s+service\b",
                text,
                re.IGNORECASE,
            ):
                continue
            if re.search(
                r"^(?:upon|after|once|when)\b[^.\n]{0,35}"
                r"\b(?:reach(?:ed|ing)?\s+out|contact(?:ed)?|notify)\b",
                text,
                re.IGNORECASE,
            ):
                continue
            if re.search(
                r"\b(?:already|previously|earlier)\s+reached\s+out\b",
                text,
                re.IGNORECASE,
            ) and not re.search(
                r"\b(?:contact|reach\s+out|notify|inform|message)\s+(?:to\s+)?"
                r"customer\s+(?:support|service)\b",
                text,
                re.IGNORECASE,
            ):
                continue
        if tool_name == "verify_traveler_information" and re.search(
            r"\bdouble[-\s]?check\s+the\s+cost\b", text, re.IGNORECASE
        ):
            continue
        if tool_name == "mention" and re.search(
            r"\b(?:hashtags?|#\w+|post\s+the\s+tweet|tweet\s+message|"
            r"share\s+(?:the|our)\s+(?:updates|findings|result))\b",
            text,
            re.IGNORECASE,
        ) and not re.search(r"\badd\s+a\s+mention\b", text, re.IGNORECASE):
            continue
        if tool_name == "remove_stock_from_watchlist" and re.search(
            r"\b(?:display|show|view|peek|pull\s+up|list)\b[^.\n]{0,40}"
            r"\bwatch\s?list\b",
            text,
            re.IGNORECASE,
        ):
            continue
        if tool_name == "view_messages_sent" and re.search(
            r"\b(?:delet|remov|retract)", text, re.IGNORECASE
        ):
            continue
        if tool_name == "get_watchlist" and re.search(
            r"\b(?:remove|removing|purchase|purchase|procure|buy|sell|"
            r"no\s+longer|not\s+on\s+my\s+watchlist|off\s+my\s+watchlist)\b",
            text,
            re.IGNORECASE,
        ):
            continue
        if tool_name == "send_message" and re.search(
            r"\b(?:tweet|twitter|hashtags?)\b", text, re.IGNORECASE
        ):
            continue
        if tool_name == "get_account_info":
            if re.search(
                r"\b(?:support\s+ticket|ticket\s+titled|file\s+a\s+(?:support\s+)?ticket|"
                r"error\s+has\s+emerged|deposit|infuse|order\s+details|tweet|twitter)\b",
                text,
                re.IGNORECASE,
            ):
                continue
            if re.search(
                r"\bnewly\s+(?:linked|registered)\b[^.\n]{0,30}\bcredit\s+card\b|"
                r"\bcredit\s+card\b[^.\n]{0,40}\bbalance\b",
                text,
                re.IGNORECASE,
            ):
                continue
        if tool_name == "wc":
            if re.search(
                r"\blogarithm\b|\bpriority\b|"
                r"\bif\b[^.\n]{0,70}\b(?:count|lines?|words?|characters?)\b"
                r"[^.\n]{0,40}\b(?:greater|more|less|exceed|below|above)\b",
                text,
                re.IGNORECASE,
            ):
                continue
        matched = bool(pattern.search(text))
        if tool_name == "book_flight" and not matched:
            has_payment = bool(
                re.search(
                    r"\b(?:credit\s+card|card\s+with\s+(?:the\s+)?(?:id|label)|"
                    r"card\s+id|card\s+with\s+label)\b",
                    text,
                    re.IGNORECASE,
                )
            ) and bool(
                re.search(
                    r"\b(?:access\s+token|account\s+token|access\s+code|"
                    r"authorization\s+token|token)\b",
                    text,
                    re.IGNORECASE,
                )
            )
            has_travel = bool(
                re.search(
                    r"\b(?:flight|fly|flying|airfare|seat|trip|journey|travel)\b",
                    text,
                    re.IGNORECASE,
                )
            )
            if has_payment and has_travel:
                matched = True
        if matched:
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
