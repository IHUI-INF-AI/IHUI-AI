# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""用户请求动作覆盖判据(2026-12-14 立)。

病灶:BFCL 多轮实测的失败回合**几乎全是"多动作请求只做了一半"**——
`copy + rename` 只做了 copy、`display content + sort` 只做了 sort、
`move + compare` 只做了 move,然后模型用一段"已完成"收尾。
主循环已有写意图守卫(写任务零写动作才触发)、续步守卫(判用户续步句式),
但都**不比较"用户这一轮要求的动作集合"与"已执行的工具集合"**,
所以做完第一个动作后收尾,所有既有守卫都放行。

本模块只做两件事:
1. `extract_requested_actions(goal)` 从用户原话抽动作族(复制/移动/改名/读取/
   显示/排序/比较/删除/创建/发送/发布/登录/进入/查找);
2. `missing_actions(goal, executed_names)` 给出尚未被任何已执行工具覆盖的族。

刻意不做:
- 不推断动作顺序(顺序由模型/工具面决定,本层只判"有没有做");
- 不把同一族的 move/rename 强行算两次(一个 mv 可同时完成两者);
- 不读环境变量、不碰工具 schema:开关与预算由调用方决定,本层纯判据可单测。
"""

from __future__ import annotations

import re
from collections.abc import Iterable
from dataclasses import dataclass
from typing import Final


@dataclass(frozen=True)
class ActionSpec:
    """一个动作族:中文标签 + 触发关键词 + 可覆盖它的工具名。"""

    kind: str
    label: str
    keywords: tuple[str, ...]
    tools: frozenset[str]


_ACTION_SPECS: Final[tuple[ActionSpec, ...]] = (
    ActionSpec(
        "copy",
        "复制",
        ("copy", "复制", "拷贝"),
        frozenset({"cp", "copy", "copy_file", "copyfile"}),
    ),
    ActionSpec(
        "move",
        "移动",
        ("move", "移动", "移入", "搬到", "挪到"),
        frozenset({"mv", "move", "move_file", "movefile"}),
    ),
    ActionSpec(
        "rename",
        "重命名",
        ("rename", "重命名", "改名", "命名为", "preserved as", "labeled as", "labelled as", "labeling the", "labelling the", "under the name"),
        frozenset({"mv", "rename", "rename_file"}),
    ),
    ActionSpec(
        "read",
        "读取/显示内容",
        (
            "read the",
            "read file",
            "cat ",
            "display the content",
            "display its content",
            "display the contents",
            "display its contents",
            "show the content",
            "show its content",
            "显示内容",
            "读取",
            "查看内容",
        ),
        frozenset({"cat", "read", "read_file", "view"}),
    ),
    ActionSpec(
        "sort",
        "排序",
        ("sort", "排序", "alphabetical", "按字母"),
        frozenset({"sort", "sort_file"}),
    ),
    ActionSpec(
        "compare",
        "比较/对比",
        ("compare", "diff", "juxtapose", "对比", "比较", "差异"),
        frozenset({"diff", "compare", "compare_files"}),
    ),
    ActionSpec(
        "delete",
        "删除",
        ("delete", "remove", "删除", "删掉"),
        frozenset({"rm", "delete", "delete_file", "remove"}),
    ),
    ActionSpec(
        "create",
        "新建/创建",
        ("create", "make a new", "make a directory", "新建", "创建", "建立"),
        frozenset({"mkdir", "touch", "create", "create_file", "write"}),
    ),
    ActionSpec(
        "send",
        "发送消息",
        ("send", "message", "发送", "发消息"),
        frozenset({"send_message", "send", "message"}),
    ),
    ActionSpec(
        "post",
        "发布/发推",
        ("post", "tweet", "发布", "发推"),
        frozenset({"post_tweet", "post", "publish", "tweet"}),
    ),
    # 2026-12-20 补:base_171 实测用户说 "Logging in as USR001 ... peruse my
    # recent messages to ensure the communique was transmitted"。模型只调
    # message_login 就结束,漏 send_message 与 view_messages_sent。
    ActionSpec(
        "view_sent",
        "查看已发送消息",
        (
            "view sent messages",
            "view messages sent",
            "view my sent messages",
            "view my recent messages",
            "check sent messages",
            "peruse my recent messages",
            "peruse my sent messages",
            "responses sent",
            "sent responses",
            "messages sent",
            "sent messages",
            "messages i sent",
            "all the messages i sent",
            "compile and present all",
            "查看已发送消息",
            "查看发送记录",
            "已发送消息",
        ),
        frozenset({"view_messages_sent", "get_sent_messages", "list_sent_messages"}),
    ),
    ActionSpec(
        "login",
        "登录",
        ("login", "log in", "logging in", "log into", "sign in", "登录", "登入"),
        frozenset(
            {
                "authenticate",
                "login",
                "sign_in",
                "message_login",
                "ticket_login",
                "trading_login",
                "authenticate_twitter",
                "authenticate_travel",
            }
        ),
    ),
    ActionSpec(
        "cd",
        "进入目录",
        ("go into", "enter the", "enter ", "cd ", "进入", "切换到"),
        frozenset({"cd", "enter", "change_dir"}),
    ),
    ActionSpec(
        "search",
        "查找/搜索",
        ("search", "grep", "find the", "find a", "locate", "查找", "搜索"),
        frozenset({"find", "search", "grep", "ls"}),
    ),
    ActionSpec(
        "list",
        "列出目录",
        ("list the", "list files", "list directory", "列出", "目录内容", "ls "),
        frozenset({"ls", "list", "list_dir"}),
    ),
    # 2026-12-15 补:golden 015 实测原话「先读取内容,再分派给三个智能体并行总结」
    # ——模型调了搜索/读文件,却只把「要分派」写在正文里,没发派活调用。
    # 旧表 14 族里没有「派活」这一族,覆盖守卫因此判不出这个缺口。
    # 关键词一律用组合词(「并行总结」而非「并行」),避免命中普通语境的并行描述。
    ActionSpec(
        "delegate",
        "分派/派活",
        (
            "分派给",
            "分派",
            "派给",
            "派活",
            "分别总结",
            "各自总结",
            "并行总结",
            "并行处理",
            "并行执行",
            "并行完成",
            "交给智能体",
            "交给子智能体",
            "让三个智能体",
            "让多个智能体",
            "多智能体",
            "delegate to",
            "dispatch to",
            "hand off to",
        ),
        frozenset(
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
        ),
    ),
)


def _hit(keyword: str, text: str) -> bool:
    """英文按词边界匹配,中文按子串匹配;避免 copyright 命中 copy。"""
    lowered = keyword.lower()
    if re.fullmatch(r"[a-z0-9 ._-]+", lowered):
        return re.search(rf"\b{re.escape(lowered)}\b", text) is not None
    return lowered in text


_FUEL_CHANGE_SPEC: Final = ActionSpec(
    "refuel",
    "加油/增加油量",
    (),
    frozenset({"fillFuelTank", "refuel", "fuel_up"}),
)
_FUEL_CHANGE_RE: Final = re.compile(
    r"(?:fuel|fuel\s+reserve|tank|油量|油箱|汽油).{0,30}"
    r"(?:increase|add|fill|double|twice|raise|top\s*up|加|补|填|翻倍)"
    r"|(?:increase|add|fill|double|twice|raise|top\s*up|加|补|填).{0,30}"
    r"(?:fuel|tank|油量|油箱)",
    re.IGNORECASE,
)


def extract_requested_actions(goal: str) -> list[ActionSpec]:
    """从用户原话抽动作族;同一族只保留一条,按表内顺序返回。"""
    if not goal:
        return []
    text = goal.lower()
    found: list[ActionSpec] = []
    for spec in _ACTION_SPECS:
        if any(_hit(keyword, text) for keyword in spec.keywords):
            found.append(spec)
    if _FUEL_CHANGE_RE.search(text) and not any(
        spec.kind == "refuel" for spec in found
    ):
        found.append(_FUEL_CHANGE_SPEC)
    return found


def missing_actions(goal: str, executed_names: set[str] | None) -> list[ActionSpec]:
    """返回尚未被已执行工具覆盖的动作族。

    只认工具名覆盖,不认模型自述;`executed_names` 由调用方从成功动作台账取。
    一个 `mv` 同时覆盖 move 与 rename,与工具语义一致。
    """
    executed = {str(name).strip().lower() for name in (executed_names or set()) if name}
    return [
        spec
        for spec in extract_requested_actions(goal)
        if not (spec.tools & executed)
    ]


def build_action_coverage_nudge(
    missing: list[ActionSpec],
    executed: set[str],
    available: set[str] | None = None,
) -> str:
    """把缺口说成"还差哪几个动作 + 当前工具面里能用哪个工具",不点名具体参数。

    只写动作标签不够:BFCL 实测模型看得到"比较/对比"却想不起工具面里的
    ``diff``。更要紧的是**不能把本 case 工具面里不存在的工具写进提示**——
    GorillaFileSystem 只有 ``diff``,没有 ``compare``;提示里若并列
    ``compare/compare_files/diff``,模型会先挑不存在的 ``compare``,连撞
    400 后把轮次烧光。``available`` 给了就只列交集。
    """
    def tools_of(spec: ActionSpec) -> str:
        names = spec.tools if available is None else spec.tools & available
        return "/".join(sorted(names)) or "该动作当前无可用工具"

    gaps = "、".join(f"{spec.label}（可用：{tools_of(spec)}）" for spec in missing)
    done = "、".join(sorted(executed)) or "无"
    return (
        f"用户这一轮要求的动作还没有全部完成：还缺 {gaps}。"
        f"已成功执行的工具：{done}。请立即调用能完成这些剩余动作的工具；"
        "已经完成的部分不要重复执行。全部动作完成后才可以用一两句话总结结果。"
    )


_POST_COMPLETION_PROBE_RE: Final = re.compile(
    r"(?:^|_)get_login_status$|^get_user_id$", re.IGNORECASE
)
_CAPABILITY_REFUSAL_RE: Final = re.compile(
    r"no\s+(?:available\s+)?tools?\b"
    r"|\bno\s+tool\s+(?:is|was)\s+available\b"
    r"|\btool\s*set\s+lack"
    r"|\bcannot\b|\bcan't\b|\bcan not\b|\bunable\s+to\b|\bnot\s+(?:be\s+)?possible\b"
    r"|\bnot\s+available\b|\bdoes\s+not\s+(?:have|support)\b|\bdoesn't\s+(?:have|support)\b"
    r"|\black(?:s|ing)?\b",
    re.IGNORECASE,
)
_ZH_CAPABILITY_REFUSAL_RE: Final = re.compile(
    r"没有可用(?:的)?工具|没有.{0,8}工具|无法完成|不能完成|做不到|缺少.{0,8}(?:工具|能力)"
)


def strip_post_completion_probes(
    tool_calls: Iterable[Any],
    goal: str,
    executed_names: set[str] | None = None,
) -> list[Any]:
    """动作族全部完成后,删掉纯确认型探针(2026-12-23)。

    只处理一类保守场景：用户要求里存在可识别动作族、且这些动作族都已被成功
    工具覆盖(``missing_actions`` 为空),但模型下一批只发 ``*_get_login_status``
    或 ``get_user_id``。这两类调用永远不是用户的最终目标(用户要求登录/查用户
    时由 login 族工具覆盖；缺动作时本函数不生效,保留探针作为前置)。
    返回空列表时由调用方按“冗余调用整批移除→纯文本收尾”处理。
    """

    calls = list(tool_calls)
    if not calls:
        return calls
    names = [str(getattr(call, "name", "") or "").strip() for call in calls]
    if not all(_POST_COMPLETION_PROBE_RE.search(name) for name in names):
        return calls
    if not extract_requested_actions(goal):
        return calls
    if missing_actions(goal, executed_names):
        return calls
    return []


def looks_like_capability_refusal(content: str) -> bool:
    """模型正文是否在声称“没有可用工具/做不到”(而不是正常收尾)。"""

    text = (content or "").strip()
    if not text:
        return False
    return bool(_CAPABILITY_REFUSAL_RE.search(text) or _ZH_CAPABILITY_REFUSAL_RE.search(text))


def build_capability_contradiction_nudge(
    missing: list[ActionSpec],
    available: set[str] | None = None,
) -> str | None:
    """模型说没工具时,列出真正可用的工具并催它立刻调用(2026-12-23)。

    只在有缺失动作族且该族工具与当前工具面有交集时返回文本；交集为空返回
    None(确实没有工具时不催,避免逼模型乱调无关工具)。
    """

    parts: list[str] = []
    for spec in missing:
        usable = sorted(spec.tools if available is None else (spec.tools & available))
        if usable:
            parts.append(f"{spec.label}→{'/'.join(usable)}")
    if not parts:
        return None
    return (
        "你刚才说做不到/没有可用工具，但当前工具面里确实有能完成这些动作的工具："
        + "；".join(parts)
        + "。请立即调用这些工具执行；只有调用真的报错时才说明做不到。"
    )


_RELATED_STOPWORDS: Final = frozenset(
    {
        "about", "could", "would", "please", "help", "need", "want", "with",
        "that", "this", "from", "have", "your", "what", "when", "then", "them",
        "they", "will", "into", "some", "just", "like", "make", "sure", "check",
        "using", "available", "there", "which", "where", "here", "also", "only",
        "currently", "current", "provide", "provided", "without", "because",
    }
)


def _camel_tokens(name: str) -> set[str]:
    expanded = re.sub(r"([a-z0-9])([A-Z])", r"\1 \2", name or "")
    return {
        token.lower()
        for token in re.findall(r"[A-Za-z0-9]{3,}", expanded)
        if len(token) >= 3
    }


def match_goal_related_tools(
    goal: str,
    tool_entries: Iterable[tuple[str, str]],
    *,
    limit: int = 3,
) -> list[str]:
    """从工具名/描述里找与目标直接相关的工具(2026-12-23,拒答兜底用)。

    只给 ``_maybe_capability_contradiction_nudge`` 在动作族未命中时兜底：
    模型说“没有工具”时,把工具面里与用户目标同词的工具摆出来。打分只认
    目标里的英文实词与工具名/描述的重合(工具名命中权重 2、描述 1),
    不做语义推断,不替代正式的动作覆盖判据。
    """

    tokens = {
        token
        for token in re.findall(r"[a-z]{4,}", (goal or "").lower())
        if token not in _RELATED_STOPWORDS
    }
    if not tokens:
        return []
    scored: list[tuple[int, str]] = []
    for name, description in tool_entries:
        raw_name = str(name or "").strip()
        if not raw_name:
            continue
        name_tokens = _camel_tokens(raw_name)
        desc_lower = str(description or "").lower()
        score = sum(2 for token in tokens if token in name_tokens)
        score += sum(1 for token in tokens if token in desc_lower and token not in name_tokens)
        if score > 0:
            scored.append((score, raw_name))
    scored.sort(key=lambda item: (-item[0], item[1]))
    return [name for _score, name in scored[: max(1, limit)]]


def build_capability_refusal_fallback_nudge(tool_names: list[str]) -> str | None:
    names = [name for name in tool_names if name]
    if not names:
        return None
    return (
        "你刚才说没有可用工具，但当前工具列表里有与用户目标直接相关的工具："
        + "、".join(names)
        + "。请先调用这些工具执行；只有调用真的报错时才说明做不到。"
    )


__all__ = [
    "ActionSpec",
    "build_action_coverage_nudge",
    "build_capability_contradiction_nudge",
    "build_capability_refusal_fallback_nudge",
    "extract_requested_actions",
    "looks_like_capability_refusal",
    "match_goal_related_tools",
    "missing_actions",
    "strip_post_completion_probes",
]
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
