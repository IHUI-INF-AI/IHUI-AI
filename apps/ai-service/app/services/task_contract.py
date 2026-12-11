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

from .tool_approval_descriptor import is_mutating_tool

__all__ = [
    "ContractRequirement",
    "derive_requirements",
    "missing_requirements",
    "build_contract_nudge",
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
