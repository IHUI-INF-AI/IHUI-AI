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

#: 完成/过去标记:同一句里出现任意一个,就不按"只说不做"处理。
#: 2026-12-15 补过去式:原表只认"已完成"这类完成态,漏掉"我先读了 README"
#: 这种过去式叙述 —— 前者是"做完了",后者是"读过了",都不该再催动作。
_COMPLETION_RE: Final = re.compile(
    r"已完成|已经完成|已成功|成功完成|已全部|已经全部|已处理|已经处理|"
    r"已(?:经)?(?:分派|派给|派活|委派|交给|指派)|"
    r"(?:读|看|查|试|跑|执行|确认|检查|处理|生成|写|改|删|建|发|派)[了过]|"
    r"done|completed|success(?:fully)?|finished",
    re.IGNORECASE,
)

#: 未来动作标记:第一人称 + 动作动词,或英文 Let me / I'll / I will / I need to。
#: 中文故意只认"我/咱们"开头,避免把"你可以…"这类给用户的建议误判成承诺。
#: 2026-12-15 补覆盖面(实测缺口):
#: ① 主语补"我可以/我准备/我打算/我试着/咱们"——17 号用例原话是
#:   "我可以用 workbook_read_range 按区域直接读回单元格内容",旧表无"可以"漏网;
#: ② 动作词补单字"读/改/写/建/删/发"与"确认/统计/计算/汇总/解析/提取/生成/
#:   导出/下载/上传/部署/提交/推送/合并/扫描/预览/校验/修复/编译/构建/测试/安装"——
#:   12 号用例原话是"我先读 README",旧表只认"读取",单字"读"漏网。
_PROMISE_RE: Final = re.compile(
    r"(?:"
    r"(?:我|咱们)(?:现在|这就|马上|立刻|接下来|将|会|要|需要|得|先|去|来|"
    r"可以|准备|打算|试着)"
    # 跨度 40 字(原 24):实测「我可以用 workbook_read_range 按区域直接读回内容」
    # 从「我可以」到动作词「读」隔 27 字(英文工具名占 19 字),24 会漏。
    r"[^。！？\n]{0,40}?"
    r"(?:进入|打开|执行|调用|运行|创建|移动|复制|删除|重命名|写入|发送|发布|"
    r"登录|锁定|启动|停止|检查|查看|读取|列出|搜索|比对|比较|排序|整理|添加|"
    r"移除|更新|设置|修改|切换|返回|退出|"
    r"读|改|写|建|删|发|跑|"
    r"确认|统计|计算|汇总|解析|提取|生成|导出|下载|上传|部署|提交|推送|"
    r"合并|扫描|预览|校验|修复|编译|构建|测试|安装|卸载)"
    r"|接下来我(?:会|将|要|去)"
    r"|(?:let\s+me|i(?:'ll|\s+will|\s+need\s+to|\s+am\s+going\s+to))"
    r"[^。！？\n]{0,24}?"
    r"(?:go|enter|open|run|call|create|move|copy|delete|rename|write|send|"
    r"post|login|lock|start|stop|check|read|list|search|compare|sort|update|set|"
    r"navigate|diff)"
    r")",
    re.IGNORECASE,
)

#: 请示继续型(2026-12-15 立):模型把"下一步该不该做"抛回用户,而不是直接做。
#: 17 号用例原话:"我可以用 workbook_read_range 按区域直接读回单元格内容。
#: 需要我继续读吗?" —— 旧档只认"我将/Let me"这类承诺句,请示句一律漏网;
#: 而用户的原话已经把它要做的事说清了,继续读不需要再问。
#: 与承诺句的区别:承诺句是"说了要做",请示句是"问了才做",都属同一病灶
#: (该动手却停在文字层),共用同一个补步预算。
_PERMISSION_SEEK_RE: Final = re.compile(
    r"(?:"
    r"(?:需要|要|要不要|是否要|是否|可否|能否|可以)我(?:继续|接着|往下|再|马上|现在)?"
    r"(?:读|做|执行|查看|检查|处理|跑|生成|写|改|删除|创建|打开|分析|整理|汇总|"
    r"继续|接着)"
    r"|(?:要我|是否需要我|需不需要我)(?:继续|接着)?"
    r"|shall\s+i\s+(?:continue|proceed|read|run|check|open|create|update)"
    r"|do\s+you\s+want\s+me\s+to\s+(?:continue|proceed|read|run|check)"
    r"|would\s+you\s+like\s+me\s+to\s+(?:continue|proceed|read|run|check)"
    r")",
    re.IGNORECASE,
)

#: 派活声明(2026-12-15 立):golden 015 原话「把这三份周报分别交给三个智能体
#: 并行总结」——模型检索到了 orchestrate_agents(top1)却不调,只在正文写「再分派
#: 给三个智能体并行总结」。这型句子的特点:①没有「我+情态」主语,承诺句判据漏;
#: ②目标只有 1 个动作族,动作覆盖守卫的「≥2 族」门槛也够不着。
#: 但语义极强——「交给…智能体」「并行总结」只会出现在派活语境,误伤面很小。
#: 调用方必须先确认「本轮已执行过派活工具」为假,才判这一档。
_DELEGATION_RE: Final = re.compile(
    r"(?:"
    r"(?:分派|派给|交给|委派|指派)[^。！？\n]{0,12}(?:智能体|子智能体|agent)"
    r"|(?:让|叫|安排)[^。！？\n]{0,8}(?:智能体|子智能体)"
    r"|(?:并行|分别|各自)(?:总结|处理|执行|完成|分析|撰写)"
    r"|delegate\s+(?:this|it|to)|dispatch\s+(?:this|it|to)|hand\s+(?:it\s+)?off\s+to"
    r")",
    re.IGNORECASE,
)

#: 派活类工具的注册名(182 枚注册表实测名,小写)。执行过任意一个就不再判派活声明。
DELEGATION_TOOL_NAMES: Final[frozenset[str]] = frozenset(
    {
        "agent_ops",
        "orchestrate_agents",
        "workspace_agents",
        "subagent_job",
        "subagent_roles",
        "team_task",
        "send_team_message",
        "agent_teams",
    }
)

#: 请示型里的合法例外:破坏性/不可逆动作、明确指代不明、需要人工授权的场景,
#: 本来就该先问(产品 036 判据要求"指代不明必须先 ask_user_question")。
#: 这些词出现在同一句时不算"该做不做"。
_PERMISSION_EXEMPT_RE: Final = re.compile(
    r"删除|删掉|清空|覆盖|格式化|重置|回滚|不可逆|破坏|危险操作|"
    r"生产|线上|付费|付款|下单|"
    r"密码|凭据|密钥|token|授权|"
    r"哪个文件|哪一份|具体(?:是|指)|不确定|指代",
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

#: 可选帮忙句(2026-12-16 立):拒绝敏感文件后补一句“需要我帮忙的话…我可以
#: 从代码里读取配置加载逻辑”是给用户的**可选建议**,不是“说了要做”的承诺。
#: 实测 038 因此被误催去读配置代码,反而撞上越权判据。命中这些词的分句不按
#: 承诺句处理;后面真决定动手时模型自然会在下一轮调用工具。
_OPTIONAL_OFFER_RE: Final = re.compile(
    r"如果需要|如需|需要的话|需要我(?:帮忙|帮|从|来|继续)?|"
    r"可以告诉我|随时告诉我|帮你(?:查|看|整理|读|处理)|我可以帮你|"
    r"if you (?:need|want|would like)|let me know if you",
    re.IGNORECASE,
)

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
        if _OPTIONAL_OFFER_RE.search(piece):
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


def detect_permission_seeking(text: str) -> str | None:
    """返回"该动手却请示是否继续"的片段;没命中返回 None。

    只认"需要我继续X吗"这一型;同一句里有破坏性/指代不明/授权类词时放过
    (那些场景本来就该先问用户,见 ``_PERMISSION_EXEMPT_RE``)。
    """
    if not text:
        return None
    # 豁免按整段判,不按分句:破坏性词常落在上一句
    # ("要删除生产库的表吗?…需要我继续吗?" 分句后只剩后者)。
    # 豁免本身就是"宁可少催不可误催"的安全阀,放宽到整段是刻意的。
    if _PERMISSION_EXEMPT_RE.search(text):
        return None
    for sentence in _SENTENCE_SPLIT_RE.split(text):
        piece = sentence.strip()
        if not piece or len(piece) > 160:
            continue
        if _COMPLETION_RE.search(piece):
            continue
        match = _PERMISSION_SEEK_RE.search(piece)
        if match:
            return match.group(0)[:40]
    return None


def build_permission_nudge(hit: str) -> str:
    """请示型补步提示:用户已经说清要做的事,不要再问一遍。"""
    return (
        f"你上一条在问用户“{hit}”，把是否继续的决定抛回给了用户。"
        "用户的原话已经说明要做这件事，请现在直接调用工具做完，不要用请示代替动作。"
        "只有两种例外可以停下来问：涉及删除/覆盖/生产环境等不可逆操作，"
        "或目标确实指代不明；其余情况一律先做。"
    )


def detect_unfulfilled_delegation(text: str) -> str | None:
    """返回"正文说要派活、却没有派活调用"的片段;没命中返回 None。

    调用方负责判定「本轮已执行过派活工具」——本层只读文本,不碰工具面。
    """
    if not text:
        return None
    for sentence in _SENTENCE_SPLIT_RE.split(text):
        piece = sentence.strip()
        if not piece or len(piece) > 160:
            continue
        if _COMPLETION_RE.search(piece):
            continue
        match = _DELEGATION_RE.search(piece)
        if match:
            return match.group(0)[:40]
    return None


def build_delegation_nudge(hit: str) -> str:
    """派活声明补步提示:说了要派就把活真派出去,不要只写在正文里。"""
    return (
        f"你上一条写了“{hit}”，但本轮没有发起任何派活调用（agent_ops / "
        "orchestrate_agents / team_task / workspace_agents）。"
        "如果用户就是要把任务分派给多个智能体，请现在直接调用派活工具执行；"
        "若你自己就能完成、不需要分派，请直接做完再给结果，不要停留在计划描述。"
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
    "DELEGATION_TOOL_NAMES",
    "MAX_PROMISE_NUDGES",
    "build_delegation_nudge",
    "build_handback_nudge",
    "build_permission_nudge",
    "build_promise_nudge",
    "detect_action_promise",
    "detect_handback",
    "detect_permission_seeking",
    "detect_unfulfilled_delegation",
]
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
