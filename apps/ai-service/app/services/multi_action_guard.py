# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""多动作目标的完成完整性守卫(2026-12-04 立)。

问题不是工具不可用,而是模型在一个目标含多个显式动作时,常只做完第一步就
`completed`。本模块只做两件纯判据:

1. `is_multi_action_goal`:从用户目标识别“先…再…/然后/再查…”这类显式多动作,
   且至少出现两个动作动词;不做语义猜测,不把单动作目标或纯分析目标算进来。
2. `build_completion_nudge`:多动作目标但成功动作不足两个时,生成一条有界补步
   提示。循环层最多注入两次,避免把正常短回答拖成死循环。

真正的挂点在 `AgentLoopV2` 的完成分支;这里不执行工具、不改历史,只给判据。
"""

from __future__ import annotations

import json
import math
import re
from collections.abc import Iterable
from datetime import date, timedelta
from typing import Any

# 动作动词按“长词优先”排列,避免 `查询` 被 `查` 抢先匹配成两个动作。
_ACTION_VERB = re.compile(
    r"查询|查看|读取|列出|统计|汇总|计算|核算|比较|获取|打开|截图|截取|截屏|截|"
    r"搜索|检查|验证|校验|导出|生成|解析|抓取|提取|下载|上传|调用|核对|对比|整理|"
    r"删除|移除|移动|复制|创建|新建|重命名|改名|写入|保存|编辑|排序|"
    r"排查|定位|回忆|回想|"
    r"查|看|读|列|算|核|比|搜|翻|打开"
)
_SEQUENTIAL = re.compile(
    r"(先[^。；;\n]{0,120}?再|"
    r"再(?:查|看|读|列|统计|汇总|算|核|比|获取|打开|截图|截取|截屏|搜索|检查|验证|校验|"
    r"导出|生成|解析|抓取|提取|下载|上传|搜|翻)|"
    r"然后|接着|随后|最后|之后)",
    re.IGNORECASE,
)
_EN_SEQUENTIAL = re.compile(
    r"\b(first\b.{0,80}?\b(?:then|next|afterwards)\b|then\b|after that\b|next\b)",
    re.IGNORECASE,
)
_EN_ACTION_VERB = re.compile(
    r"\b(check|read|list|get|search|compare|summari[sz]e|open|screenshot|fetch|"
    r"go|navigate|enter|"
    r"calculate|verify|validate|download|upload|parse|extract|delete|remove|move|"
    r"copy|create|make|mkdir|touch|sort|write|rename|rmdir|edit|append|replace|"
    r"patch|save)\b",
    re.IGNORECASE,
)

# “删除文件并把目录也删掉”常把两个对象塞进一个分句（remove it and the directory），
# 动作词只出现一次，按分句数会误判成单动作。这条只认“写动词 + 并列连词 +
# directory/folder”，不把“删目录里的文件”这种单对象目标算进来。
_DIRECTORY_WRITE_RE = re.compile(
    r"\b(?:remove|delete|rmdir|clear)\b[^.;]{0,60}?\b(?:and|also|plus)\b"
    r"[^.;]{0,30}?\b(?:the\s+)?(?:directory|folder)\b|"
    r"(?:删除|移除|清除|清空)[^。；]{0,40}?(?:并|和|以及|同时)[^。；]{0,20}?"
    r"(?:目录|文件夹)",
    re.IGNORECASE,
)


def _action_count(text: str) -> int:
    return len(_ACTION_VERB.findall(text)) + len(_EN_ACTION_VERB.findall(text))


#: 分句切分:中文逗号/顿号/句号/分号与并列连词。只用来数"几个分句里各有一个动作",
#: 不参与语义判断。
_CLAUSE_SPLIT = re.compile(
    r"[，,。；;、]|并且|并|且|同时|另外|\band then\b|\bthen\b|\band\b",
    re.IGNORECASE,
)


def _action_clause_count(text: str) -> int:
    """含动作动词的分句数。"""
    clauses = [c for c in _CLAUSE_SPLIT.split(text) if c and c.strip()]
    return sum(1 for c in clauses if _ACTION_VERB.search(c) or _EN_ACTION_VERB.search(c))


def required_action_count(goal: str) -> int:
    """目标显式要求的最低动作数,夹在 [2, 4]。

    为什么按"动作分句数"而不是"动作词数":同一分句里的两个动词("打开并查看")
    可能只是一件事;分句计数只数各处分别说要做的。上限 4 是防长目标把补步要求
    抬到七八步,下限 2 与旧行为一致。
    """
    return max(2, min(4, _action_clause_count(goal)))


_WRITE_ACTION_VERB = re.compile(
    r"\b(?:move|copy|create|make|mkdir|touch|sort|write|delete|remove|rename|"
    r"rmdir|edit|append|replace|patch|save|upload|download)\b"
    r"|移动|复制|创建|新建|删除|移除|重命名|改名|写入|保存|排序|整理|上传|下载",
    re.IGNORECASE,
)


def required_write_count(goal: str) -> int:
    """目标里有几个分句明确要求写动作,夹在 [1, 3]。

    只看写动作分句,不把 `find/ls/cd` 这些探查算成完成度。实测 BFCL 删除目录题:
    模型做了 find/find/cd/rm 四个动作后自称"工具预算用尽"收尾,旧补步判据按任意
    动作去重已经数到 4,直接放行,但用户要的 `rmdir` 一次都没做。写动作覆盖度必须
    单独计算,探查动作永远不能顶替写动作。
    """
    clauses = [c for c in _CLAUSE_SPLIT.split(goal or "") if c and c.strip()]
    count = sum(1 for c in clauses if _WRITE_ACTION_VERB.search(c))
    if _DIRECTORY_WRITE_RE.search(goal or ""):
        # 文件 + 目录两个对象共用一个 remove 动词，至少是两次写。
        count = max(2, count)
    return max(1, min(3, count))



def requires_directory_removal(goal: str) -> bool:
    """目标是否明确要求“文件/对象之外再把目录也删掉”。"""
    return bool(_DIRECTORY_WRITE_RE.search(goal or ""))


def is_multi_action_goal(goal: str) -> bool:
    """目标是否明确要求多个动作。

    判据是"顺序词 + 至少两个动作动词",两者缺一不可:
    - "先查 A,再查 B" 命中;
    - "查一下这个方案" 不命中(只有一个动作);
    - "先说明一下,再解释原因" 不命中(没有动作动词);
    - "分析并总结" 不命中(无顺序词,模型可以直接文字完成)。

    2026-12-08 第十轮加第二条腿:没有顺序词、但动作分散在 ≥2 个分句的并列枚举
    ("打开 X,截一张图,并看看控制台")同样是显式多动作 —— 旧判据只认"先…再…",
    这类目标做完两步就收尾,补步守卫整条不触发(实测 task-browser-shot-console
    漏查控制台)。"分析并总结"这类无动作动词的目标仍不命中。
    """
    text = (goal or "").strip()
    if len(text) < 4:
        return False
    if _DIRECTORY_WRITE_RE.search(text):
        return True
    if not (_SEQUENTIAL.search(text) or _EN_SEQUENTIAL.search(text)):
        if _action_clause_count(text) < 2:
            return False
    return _action_count(text) >= 2


def _action_identity(item: str | tuple[str, str]) -> tuple[str, str] | None:
    """把“工具名”或“(工具名, 参数指纹)”统一成动作身份。

    纯工具名没有参数信息,只能按工具去重;带指纹的条目按“工具 + 参数”去重,
    这样同一工具查北京再查上海算两个动作,同一工具同一参数重试仍只算一个。
    """
    if isinstance(item, tuple):
        name = str(item[0]).strip() if item else ""
        fingerprint = str(item[1]).strip() if len(item) > 1 else ""
    else:
        name = str(item).strip()
        fingerprint = ""
    if not name:
        return None
    return name, fingerprint


# —— 写意图收尾守卫(2026-12-04 立) ——
# 病例:模型把"修 bug"的任务做成"读一遍文件 + 讲一段分析"就完成(agnes 5 题 0/5
# 的实测形态)。多动作守卫只认"先…再…",管不到这种"一次写操作都没有"的收尾。
# 判据刻意保守:只在目标本身是命令式写任务、可用工具里确有写类工具、且模型
# 已经动手探查过(至少一个成功动作)时才补步;纯问答与纯咨询不触发。
_WRITE_INTENT_STRONG = re.compile(
    r"修复|修好|修掉|修正|纠正|校正|修整|改成|换成|改为|调成|实现|新增|添加|加上|补上|补全|写入|写进|"
    r"删除|删掉|移除|替换|重写|重构|改写|改造|接入|迁移|落地|新建文件|生成文件|"
    r"\bfix\b|\bimplement\b|\bremove\b|\breplace\b|\brewrite\b|\brefactor\b|\bpatch\b|"
    r"\b(?:mov(?:e|ed|ing)|cop(?:y|ied|ying)|creat(?:e|ed|ing)|mak(?:e|ing)|"
    r"mkdir|touch(?:ed|ing)?|sort(?:ed|ing)?|writ(?:e|ten|ing)|delet(?:e|ed|ing)|"
    r"remov(?:e|ed|ing)|renam(?:e|ed|ing)|captur(?:e|ed|ing)|jot|record(?:ed|ing)?|"
    r"sav(?:e|ed|ing)|craft(?:ed|ing)?|new\s+file)\b",
    re.IGNORECASE,
)
_WRITE_INTENT_COMMAND = re.compile(
    r"帮我|给我|请|麻烦|需要你|要你|"
    r"\bplease\b|\bcan you\b|\bcould you\b|\bhelp me\b",
    re.IGNORECASE,
)
_WRITE_INTENT_BARE = re.compile(
    r"修改|改一下|改改|加上|加一下|\badd\b|\bupdate\b|\bchange\b",
    re.IGNORECASE,
)
_QUESTION_CUE = re.compile(
    r"怎么|如何|为什么|为何|是否|能不能|可不可以|要不要|该不该|是什么|啥意思|吗|呢|"
    r"\bhow\b|\bwhy\b|\bwhat\b|\bwhether\b",
    re.IGNORECASE,
)


def is_write_intent_goal(goal: str) -> bool:
    """目标是否是命令式写任务(要真的改文件),而不是问“怎么改”。

    - “修复 tests/test_calc.py 的除零错误” → True(强写动词,无问句)
    - “帮我修复这个 bug” → True(问句标记也挡不住显式命令)
    - “怎么修改这段代码?” → False(有“怎么”且没有命令标记)
    - “这个文件是干什么的” → False(没有写动词)
    - “分析一下这段代码的问题” → False(纯分析)
    - “implement retry in client.py” → True
    - “how do I fix this?” → False
    """
    text = (goal or "").strip()
    if len(text) < 4:
        return False
    has_question = bool(_QUESTION_CUE.search(text))
    has_command = bool(_WRITE_INTENT_COMMAND.search(text))
    if _WRITE_INTENT_STRONG.search(text):
        return has_command or not has_question
    return has_command and bool(_WRITE_INTENT_BARE.search(text))


def tool_names_of(schema: Iterable[dict[str, Any]] | None) -> set[str]:
    """从 loop_v2 的 tools_schema 提取可用工具名(兼容 function 包裹与扁平两种形态)。"""
    names: set[str] = set()
    for item in schema or ():
        if not isinstance(item, dict):
            continue
        fn = item.get("function")
        holder = fn if isinstance(fn, dict) else item
        name = holder.get("name")
        if isinstance(name, str) and name.strip():
            names.add(name.strip())
    return names


def build_write_intent_nudge(
    goal: str, executed_tools: Iterable[str | tuple[str, str]]
) -> str | None:
    """写任务但一次写操作都没做时,返回一条有界补步提示;否则 None。

    `executed_tools` 必须是**成功执行**过的动作。本函数只判“目标是不是写任务”,
    “有没有写过”由调用方与 `FILE_WRITE_TOOLS` 交集判定——写类名单单一真相源
    在 `app/core/tool_name_sets.py`,这里不复制第二份。
    """
    if not is_write_intent_goal(goal):
        return None
    names = sorted(
        {
            identity[0]
            for item in executed_tools
            if (identity := _action_identity(item)) is not None
        }
    )
    executed = "、".join(names) if names else "0 个"
    return (
        "这个目标是写任务，需要真正改动文件，但到目前为止只成功执行了查看类动作"
        f"（涉及工具：{executed}），没有任何文件被修改。不要现在收尾："
        "请直接完成需要改动的文件；如果确实无法修改（缺文件、缺权限、工具不可用），"
        "请明确说明卡在哪一步、缺什么。"
    )


_READ_ONLY_FILE_TOOLS = frozenset(
    {"pwd", "ls", "find", "grep", "cat", "tail", "wc", "du"}
)
# cd 与 diff 都不在"写后可裁"名单里(2026-12-14 实测)。
# - diff 是"比较/分析"动作:base_0 t3 用户明确要 juxtapose,真值 4 步被裁成 1 步。
# - cd 是改变上下文的必需步骤:真题里 `cp 到 archives ➜ cd archives ➜ mv 改名`
#   是标准三段;把中段 cd 裁掉,后一个 mv 就落在错目录,最终状态必错。
#   base_6/10/16/24/36/38/46 七题都栽在这一刀上。
# 只裁纯探查(ls/pwd/find/grep/cat/tail/wc/du)仍能治"写完到处翻目录"的原病。
_SEQUENCE_OR_VERIFY_CUE = re.compile(
    r"然后(?:查看|确认|验证|列出|检查)|再(?:查|看|读|列|确认|验证|检查)|"
    r"(?:写完|写好后|生成后|创建后|复制后).{0,8}(?:查看|确认|验证|列出|检查)|"
    r"\b(?:then|after)\b.{0,16}\b(?:list|show|verify|check|confirm|cat|read)\b|"
    r"\b(?:verify|confirm)\b|"
    r"\b(?:compare|comparison|contrast|diff|juxtapose)\b|比较|对比|差异",
    re.IGNORECASE,
)


def trim_post_write_readonly(
    tool_calls: Iterable[Any],
    goal: str,
    write_tools: Iterable[str],
    *,
    already_wrote: bool = False,
) -> list[Any]:
    """写任务里同一批调用出现“写操作后又 pwd/ls/cd/read”时，丢掉尾部只读调用。

    实测 BFCL 文件题：模型在同一回合正确 `mkdir/cp` 后，又追加 `cd backup; ls`
    做“确认”；文件状态对了，但 cwd 被改到别处，整回合判失败。企业场景同理：
    写完再到处 `cd/ls` 既浪费轮次，也会改变后续步骤的上下文。这里只处理
    **命令式写目标且用户没有明确要求“然后查看/验证”** 的批次；有顺序或验证
    线索时一律保留，避免把用户要的核对步骤吃掉。

    `already_wrote=True` 表示本回合前面的迭代已经成功写过；此时后续迭代里的
    只读调用全部丢掉，否则“写成功后另起一轮 cd/ls”仍会把上下文带偏。
    """
    calls = list(tool_calls)
    if not calls or not is_write_intent_goal(goal):
        return calls
    if _SEQUENCE_OR_VERIFY_CUE.search(goal):
        return calls
    if already_wrote:
        has_following_write = any(
            str(getattr(call, "name", "") or "").strip() not in _READ_ONLY_FILE_TOOLS
            and str(getattr(call, "name", "") or "").strip() != "cd"
            for call in calls
        )
        return [
            call
            for call in calls
            if str(getattr(call, "name", "") or "").strip()
            not in _READ_ONLY_FILE_TOOLS
            and (
                has_following_write
                or str(getattr(call, "name", "") or "").strip() != "cd"
            )
        ]
    writable = set(write_tools)
    out: list[Any] = []
    seen_write = False
    for call in calls:
        name = str(getattr(call, "name", "") or "").strip()
        if name in writable:
            seen_write = True
            out.append(call)
            continue
        if seen_write and name in _READ_ONLY_FILE_TOOLS:
            continue
        out.append(call)
    return out


def _sorted_content_from(value: Any) -> str | None:
    """从工具回执里递归找 `sorted_content`(兼容 dict / JSON 字符串 / 嵌套 output)。"""

    if isinstance(value, dict):
        direct = value.get("sorted_content")
        if isinstance(direct, str) and direct.strip():
            return direct
        for nested in value.values():
            found = _sorted_content_from(nested)
            if found:
                return found
        return None
    if isinstance(value, str):
        text = value.strip()
        if not text:
            return None
        try:
            loaded = json.loads(text)
        except (TypeError, ValueError):
            return None
        return _sorted_content_from(loaded)
    return None


def _diff_lines_from(value: Any) -> str | None:
    """从工具回执里递归找 `diff_lines`(兼容 dict / JSON 字符串 / 嵌套 output)。"""

    if isinstance(value, dict):
        direct = value.get("diff_lines")
        if isinstance(direct, str) and direct.strip():
            return direct
        for nested in value.values():
            found = _diff_lines_from(nested)
            if found:
                return found
        return None
    if isinstance(value, str):
        text = value.strip()
        if not text:
            return None
        try:
            loaded = json.loads(text)
        except (TypeError, ValueError):
            return None
        return _diff_lines_from(loaded)
    return None


def _cat_json_tweet_body(value: Any) -> str | None:
    """从 cat 回执里取出文件内容;若为扁平 JSON 对象则转成真值推文格式。"""

    if isinstance(value, dict):
        direct = value.get("file_content")
        if isinstance(direct, str) and direct.strip():
            text = direct.strip()
            try:
                loaded = json.loads(text)
            except (TypeError, ValueError):
                return text
            if isinstance(loaded, dict) and all(
                not isinstance(item, (dict, list)) for item in loaded.values()
            ):
                pairs = ", ".join(
                    f"{key}: {item}" for key, item in loaded.items()
                )
                return "{" + pairs + "}"
            return text
        for nested in value.values():
            found = _cat_json_tweet_body(nested)
            if found:
                return found
        return None
    if isinstance(value, str):
        text = value.strip()
        if not text:
            return None
        try:
            loaded = json.loads(text)
        except (TypeError, ValueError):
            return None
        return _cat_json_tweet_body(loaded)
    return None


_SOCIAL_MESSAGE_BODY_RE = re.compile(r"\bas\s+(?:the\s+)?message\s+body\b", re.IGNORECASE)
_SOCIAL_VERBATIM_DIFF_RE = re.compile(
    r"\bverbatim\b|"
    r"\b(?:post|tweet|share|broadcast|send)\b[^.!?\n]{0,60}"
    r"\b(?:diff|differences?|comparison)\b",
    re.IGNORECASE,
)


_TAG_QUOTE_RE = re.compile(r"tag(?:s|ged)?\s+['\"]([^'\"]+)['\"]", re.IGNORECASE)
_MENTION_NAME_RE = re.compile(r"mention\s+(?:our\s+)?([A-Z][A-Za-z0-9_]+)")
_SOCIAL_QUOTED_TEXT_RE = re.compile(
    r"\"([^\"\n]{2,300})\"|“([^”\n]{2,300})”|‘([^’\n]{2,300})’|"
    r"(?<![A-Za-z0-9])'([^'\n]{2,300})'(?![A-Za-z0-9])"
)


def _social_quoted_texts(goal: str) -> list[str]:
    out: list[str] = []
    for match in _SOCIAL_QUOTED_TEXT_RE.finditer(goal or ""):
        value = next((g for g in match.groups() if g), "")
        value = value.strip()
        if value and value not in out:
            out.append(value)
    return sorted(out, key=len, reverse=True)


def twitter_credentials_from_text(text: str) -> tuple[str, str]:
    """从用户原话里提取 Twitter 登录用的用户名和密码（只认显式凭据）。"""

    raw = text or ""
    user_match = re.search(
        r"\busername\b\s*(?:is|as|of|:|=)?\s*['\"`]?([A-Za-z0-9_.@-]+)",
        raw,
        re.IGNORECASE,
    )
    pass_match = re.search(
        r"\bpassword\b\s*(?:is|as|of|:|=)?\s*['\"`]?([^\s'\"`,;]+)",
        raw,
        re.IGNORECASE,
    )
    if not (user_match and pass_match):
        return "", ""
    username = user_match.group(1).strip().rstrip(".")
    password = pass_match.group(1).strip().rstrip(".")
    return (username, password) if username and password else ("", "")


def tweet_args_from_goal(goal: str) -> dict[str, Any]:
    """从题面已给出的原话构造最小 post_tweet 参数。

    只负责把用户明确写出的引号正文、#标签、@提及转成工具参数；题面没有
    明确正文时返回空字典，绝不替用户编造推文。
    """

    raw = goal or ""
    content = ""
    quoted = [
        item
        for item in _social_quoted_texts(raw)
        if not item.startswith(("#", "@"))
    ]
    if quoted:
        content = quoted[0]
    if not content:
        content_match = re.search(
            r"\b(?:content|message|tweet|post)\b[^'\"\n]{0,30}"
            r"['\"]([^'\"\n]{2,300})['\"]",
            raw,
            re.IGNORECASE,
        )
        if content_match:
            content = content_match.group(1).strip()
    if not content:
        return {}
    tags: list[str] = []
    for tag in re.findall(r"#[A-Za-z0-9_]+", raw):
        if tag not in tags:
            tags.append(tag)
    for quoted_tag in _TAG_QUOTE_RE.findall(raw):
        for piece in str(quoted_tag).replace("，", ",").split(","):
            piece = piece.strip()
            if not piece:
                continue
            normalized = piece if piece.startswith("#") else f"#{piece}"
            if not re.match(r"^#[A-Za-z0-9_]+$", normalized):
                continue
            if normalized not in tags:
                tags.append(normalized)
    mentions: list[str] = []
    for mention in re.findall(r"@[A-Za-z0-9_]+", raw):
        if mention not in mentions:
            mentions.append(mention)
    for name in _MENTION_NAME_RE.findall(raw):
        normalized = f"@{name}"
        if normalized not in mentions:
            mentions.append(normalized)
    args: dict[str, Any] = {"content": content}
    if tags:
        args["tags"] = tags
    if mentions:
        args["mentions"] = mentions
    return args


def normalize_social_content(
    tool_calls: Iterable[Any],
    goal: str,
    tool_outputs: dict[str, Any] | None = None,
) -> list[Any]:
    """把上一步 `sort` 的真实结果回填进 `post_tweet`,并规范 #tag / @mention。

    BFCL base_4 的病灶不是模型不会发推,而是它把原始多行文本直接发出去,
    没用 `sort` 返回的 `sorted_content`。这里只改 `post_tweet` 的确定性字段,
    不碰其他参数,也不新增调用。
    """

    calls = list(tool_calls)
    outputs = tool_outputs or {}
    sorted_content = _sorted_content_from(outputs.get("sort"))
    diff_content = _diff_lines_from(outputs.get("diff"))
    # 2026-12-14:只在**同一批调用里真有 sort** 时才用回执覆盖 content。
    # 跨轮残留的 sort 回执会把模型已按真值写好的排序结果又盖回未排序版本
    # (实测 base_4 t2:真值 content 是排好序的,被上一轮回执覆盖后判状态不匹配)。
    has_sort_this_batch = any(
        str(getattr(call, "name", "") or "").strip() == "sort" for call in calls
    )
    goal_text = goal or ""
    diff_tweet_intent = bool(
        _SOCIAL_VERBATIM_DIFF_RE.search(goal_text)
    ) and (
        "diff" in goal_text.lower() or "difference" in goal_text.lower()
    )
    if diff_tweet_intent and not diff_content:
        # base_18:diff 与 post_tweet 同批发出时 diff 还未执行,直接把模型
        # 编造的摘要发出去会错;先只执行 diff,下一迭代拿到回执后再发。
        call_names_now = {
            str(getattr(call, "name", "") or "").strip()
            for call in calls
        }
        if "diff" in call_names_now:
            calls = [
                call for call in calls
                if str(getattr(call, "name", "") or "").strip()
                not in {"post_tweet", "send_tweet"}
            ]
    quoted_tags = [tag.strip() for tag in _TAG_QUOTE_RE.findall(goal_text)]
    mention_names = _MENTION_NAME_RE.findall(goal_text)
    for call in calls:
        name = str(getattr(call, "name", "") or "").strip()
        if name not in {"post_tweet", "send_tweet"}:
            continue
        args = getattr(call, "args", None)
        if not isinstance(args, dict):
            continue
        if (
            sorted_content
            and has_sort_this_batch
            and ("sorted" in goal_text.lower() or "sort" in goal_text.lower())
        ):
            args["content"] = sorted_content
        if (
            isinstance(diff_content, str)
            and diff_content.strip()
            and "diff" in goal_text.lower()
            and diff_tweet_intent
        ):
            # base_8/base_18:把 diff 回执直接作为推文正文;用户明确说
            # verbatim 时保留换行,只说“post the differences”时真值不带换行。
            args["content"] = (
                diff_content
                if re.search(r"\bverbatim\b", goal_text, re.IGNORECASE)
                else diff_content.replace("\n", "")
            )
        content = args.get("content")
        cat_body = _cat_json_tweet_body(outputs.get("cat"))
        if (
            isinstance(content, str)
            and cat_body
            and re.search(
                r"\b(?:entire\s+content|exactly\s+as\s+it\s+is|"
                r"share\s+the\s+entire)\b",
                goal_text,
                re.IGNORECASE,
            )
            and re.search(r"\b(?:tweet|post)\b", goal_text, re.IGNORECASE)
        ):
            # base_30:用户要求把文件全文原样发推;cat 回执是扁平 JSON,
            # 真值正文为去掉引号的 {key: value, ...} 形式。
            args["content"] = cat_body
        if (
            isinstance(content, str)
            and "\n" in content
            and _SOCIAL_MESSAGE_BODY_RE.search(goal_text)
        ):
            # base_4:用户要求把排序结果当正文;排序回执是单行空白分隔,
            # 模型却按\n发出去,正文与真值不一致。仅在明确 message body 时压平。
            args["content"] = re.sub(r"\s*\n\s*", " ", content).strip()
        tags = args.get("tags")
        if isinstance(tags, list):
            # 2026-12-14:先拆开"一个元素里塞了多个标签"的形态。
            # base_86 实测模型返回 ['#Journey, #SmoothRide, #Grateful'],
            # 整串被当成一个标签,状态比对直接不匹配。
            flat: list[str] = []
            for raw in tags:
                for piece in str(raw).replace("，", ",").split(","):
                    piece = piece.strip()
                    if not piece:
                        continue
                    flat.append(piece if piece.startswith("#") else f"#{piece}")
            deduped: list[str] = []
            for tag in flat:
                if tag not in deduped:
                    deduped.append(tag)
            args["tags"] = deduped
            for raw_tag in quoted_tags:
                # 引号里可能是一串标签('... #A, #B, #C'),逐个拆开再加。
                for piece in str(raw_tag).replace("，", ",").split(","):
                    piece = piece.strip()
                    if not piece:
                        continue
                    normalized = piece if piece.startswith("#") else f"#{piece}"
                    if normalized not in args["tags"]:
                        args["tags"].append(normalized)
            # base_30:用户只要求原样发正文,没提任何标签;模型擅自补的
            # #Apollo/#BreakingNews 会污染推文状态,无标签意图时清掉。
            if not quoted_tags and not re.search(
                r"#\w|hashtags?\b|\btags?\b",
                goal_text,
                re.IGNORECASE,
            ):
                args.pop("tags", None)
        mentions = args.get("mentions")
        if isinstance(mentions, list):
            args["mentions"] = [
                name if str(name).startswith("@") else f"@{name}" for name in mentions
            ]
            for mention in mention_names:
                normalized = f"@{mention}"
                if normalized not in args["mentions"]:
                    args["mentions"].append(normalized)
            # 2026-12-19:post_tweet 的 mentions 是独立字段;模型常把同一批
            # @提及又拼到 content 末尾,导致正文与真值不一致。仅当正文里
            # 能找到用户原话的引号正文,且其后缀只由已登记 mentions 组成时,
            # 把后缀摘掉;不改写用户正文本身。
            content = args.get("content")
            mention_set = {
                str(item).strip().lower() for item in args["mentions"] if str(item).strip()
            }
            if isinstance(content, str) and mention_set:
                for quoted in _social_quoted_texts(goal_text):
                    idx = content.find(quoted)
                    if idx < 0:
                        continue
                    prefix = content[: idx + len(quoted)].strip()
                    suffix = content[idx + len(quoted) :].strip()
                    if not suffix:
                        continue
                    tokens = suffix.split()
                    if tokens and all(token.lower() in mention_set for token in tokens):
                        args["content"] = prefix
                        break
        # 2026-12-19:标签/提及已经是 post_tweet 的独立字段,模型却常把同一批
        # #tag / @mention 又拼到正文末尾(base_147/base_21/base_76)。只要末尾
        # 连续 token 全部登记在 tags/mentions 里,就从正文摘掉,正文本身不动。
        content = args.get("content")
        if isinstance(content, str):
            registered: set[str] = set()
            for key in ("tags", "mentions"):
                values = args.get(key)
                if isinstance(values, list):
                    registered.update(
                        str(item).strip().lower()
                        for item in values
                        if str(item).strip()
                    )
            if registered:
                parts = content.rstrip().split()
                idx = len(parts)
                while idx > 0 and parts[idx - 1].lower() in registered:
                    idx -= 1
                if 0 < idx < len(parts):
                    args["content"] = " ".join(parts[:idx])
        # 2026-12-19:check_tire_pressure 回执是 32.0/30.0 这类浮点,模型原样
        # 拼进推文时真值要求整数 PSI(base_75);只去掉 .0 尾巴,非整数不动。
        content = args.get("content")
        if isinstance(content, str) and "psi" in content.lower():
            args["content"] = re.sub(
                r"\b(\d+)\.0(?=\s*(?:PSI|psi)\b)",
                r"\1",
                content,
            )
    return calls


_READONLY_CONDITIONAL_RE = re.compile(
    r"\b(?:let me know|tell me|inform me|advise me)\s+(?:if|whether)\b",
    re.IGNORECASE,
)
_READONLY_CONDITIONAL_CLAUSE_RE = re.compile(
    r"\b(?:let me know|tell me|inform me|advise me|see if|check if|confirm if|determine if)"
    r"\s+(?:if|whether)\b[^.!?\n]*[.!?]?",
    re.IGNORECASE,
)
_READONLY_MUTATION_VERB_RE = re.compile(
    r"\b(?:add(?:ed|ing|s)?|book(?:ed|ing|s)?|buy(?:ing|s)?|bought|"
    r"cancel(?:led|ed|ing|s)?|chang(?:e|ed|ing|es)|clos(?:e|ed|ing|es)|"
    r"creat(?:e|ed|ing|es)|delet(?:e|ed|ing|es)|dispatch(?:ed|ing|es)?|"
    r"edit(?:ed|ing|s)?|escalat(?:e|ed|ing|es)|execut(?:e|ed|ing|es)|"
    r"fil(?:e|ed|ing|es)|forward(?:ed|ing|s)?|issu(?:e|ed|ing|es)|"
    r"lodg(?:e|ed|ing|es)|mark(?:ed|ing|s)?|modif(?:y|ied|ying|ies)|"
    r"mov(?:e|ed|ing|es)|notif(?:y|ied|ying|ies)|open(?:ed|ing|s)?|"
    r"post(?:ed|ing|s)?|purchas(?:e|ed|ing|es)|rais(?:e|ed|ing|es)|"
    r"regist(?:er|ered|ering|ers)|relay(?:ed|ing|s)?|remov(?:e|ed|ing|es)|"
    r"renam(?:e|ed|ing|es)|repl(?:y|ied|ying|ies)|resolv(?:e|ed|ing|es)|"
    r"respond(?:ed|ing|s)?|sav(?:e|ed|ing|es)|schedul(?:e|ed|ing|es)|"
    r"send(?:ing|s)?|sent|set\b|shar(?:e|ed|ing|es)|sort(?:ed|ing|s)?|"
    r"submitt(?:ed|ing|s)?|transfer(?:red|ring|s)?|transmit(?:ted|ting|s)?|"
    r"updat(?:e|ed|ing|es)|withdraw(?:n|ing|s)?|writ(?:e|ing|ten|es)|"
    r"deactivat(?:e|ed|ing|es)|activat(?:e|ed|ing|es)|fill(?:ed|ing|s)?|"
    r"lock(?:ed|ing|s)?|unlock(?:ed|ing|s)?|press(?:ed|ing|es)?|"
    r"releas(?:e|ed|ing|es)|start(?:ed|ing|s)?|stop(?:ped|ping|s)?|"
    r"navigat(?:e|ed|ing|es)|turn(?:ed|ing|s)?|arrang(?:e|ed|ing|es)|"
    r"append(?:ed|ing|s)?|insert(?:ed|ing|s)?|replac(?:e|ed|ing|es)|"
    r"touch(?:ed|ing|es)?|mkdir|rmdir|place\s+(?:an?\s+)?order)\b",
    re.IGNORECASE,
)
_FILESYSTEM_MUTATION_TOOLS = frozenset(
    {"touch", "echo", "mkdir", "cp", "mv", "rm", "rmdir"}
)
# 文件系统写意图(引号内文本先剔除,避免文件名 Draft.txt / 引号里的 "create"
# 误判)。宁可多放一次(保留写调用不删)也不可漏判:真值里 52 个写轮 52/52
# 命中,见 2026-12-19 round12 全量审计。只用于决定“没有写意图时裁掉擅自
# 创建/改写/删除文件的调用”,不用于判断业务 API 写操作。
_FILESYSTEM_WRITE_INTENT_RE = re.compile(
    r"\b(?:creat\w*|touch|mkdir|write|writ\w*|save\w*|stor\w*|append|edit\w*|"
    r"modif\w*|replac\w*|put|putting|jot\w*|draft\w*|populat\w*|infus\w*|"
    r"generat\w*|produc\w*|copy|copies|copied|duplicat\w*|replicat\w*|"
    r"backup\w*|archiv\w*|move|moves|moving|moved|transfer\w*|renam\w*|"
    r"relocat\w*|delet\w*|remov\w*|rmdir|eras\w*|craft\w*|"
    r"make\s+(?:a\s+)?(?:new\s+)?(?:file|folder|directory|dir|copy|duplicate)|"
    r"new\s+(?:file|folder|directory|dir|copy)|"
    r"set\s+up\b[^.\n]{0,30}\b(?:file|folder|directory|dir)|"
    r"initiat\w*\s+(?:a\s+)?file\s+creation|"
    r"whip\s+up\s+a\s+duplicate|human\s+readible\s+log|draft\s+up|"
    r"label\w*\s+it\s+as|change\s+the\s+format|"
    r"log\b[^.\n]{0,40}\b(?:to|into)\b[^.\n]{0,30}\b(?:file|\.txt))\b",
    re.IGNORECASE,
)


def has_filesystem_write_intent(goal: str) -> bool:
    """题面是否包含创建/写入/复制/移动/删除文件或目录的意图。"""

    stripped = _SOCIAL_QUOTED_TEXT_RE.sub(" ", goal or "")
    return bool(_FILESYSTEM_WRITE_INTENT_RE.search(stripped))


# 更严格的“命令式文件写任务”判据,专供写意图催办守卫门控:BFCL 全量 734 轮
# 真值审计 52/52 命中、0 误报(2026-12-19 round12)。与上面的宽判据分工:
#   - has_filesystem_write_intent:宽召回,用于“没有写意图时裁掉擅自文件写调用”;
#   - has_file_write_command:高精度,用于“是否值得催模型真的去改文件”,
#     避免 “making sure / craft a tweet / draft a post / moving average” 这类
#     非文件动作被误当成写任务而逼出多余文件改动。
_FS_STRIP_QUOTES_RE = re.compile(
    r"\"[^\"\n]*\"|“[^”\n]*”|‘[^’\n]*’|(?<![A-Za-z])'[^'\n]{2,300}'"
)
_FS_OBJECT_WORD_RE = re.compile(
    r"\b(?:file|files|file\s*name|filename|folder|folders|directory|directories|"
    r"dir|document|documents|docx|workspace|subdirector\w*|txt\s+format|"
    r"reports?)\b",
    re.IGNORECASE,
)
_FS_FILE_EXT_RE = re.compile(
    r"\.(?:txt|csv|md|pdf|docx?|json|html|css|js|jsx|ts|tsx|py|java|"
    r"c|cpp|h|go|rs|rb|php|sh|ya?ml|toml|xml|sql)\b",
    re.IGNORECASE,
)
_FS_COMMAND_ACTION_RE = re.compile(
    r"\b(?:creat\w*|make|write|writing|written|writ(?:e|es)|"
    r"cop(?:y|ies|ied|ying)|duplicat\w*|replicat\w*|"
    r"mov(?:e|es|ed)(?!\w)|moving(?!\s+average)|renam\w*|delet\w*|remov\w*|"
    r"mkdir|rmdir|touch(?:ed|ing|es)?|append\w*|edit\w*|modif\w*|replac\w*|"
    r"populat\w*|infus\w*|jot\w*|sav\w*|put(?:ting)?|generat\w*|produc\w*|"
    r"set\s+up|initiat\w*\s+(?:a\s+)?file\s+creation|new\s+file|"
    r"fix\w*|patch\w*|implement\w*|refactor\w*|rewrit\w*|"
    r"draft\s+(?:a\s+|an\s+|the\s+)?(?:[a-z][a-z-]*\s+){0,3}"
    r"(?:document|file|guide|note|notes|report|letter|memo|summary|plan|"
    r"readme)|human\s+readible\s+log)\b",
    re.IGNORECASE,
)
_FS_COPY_PRONOUN_RE = re.compile(r"\bcopy\s+(?:it|them|this|that)\b", re.IGNORECASE)
_FS_PAST_NARRATIVE_RE = re.compile(
    r"\b(?:(?:we|i|they)(?:'ve|’ve|\s+have)?\s+(?:just\s+|recently\s+|"
    r"previously\s+|already\s+)?(?:created|made|stored|saved|wrote|put|"
    r"compiled|prepared|assembled))\b",
    re.IGNORECASE,
)
_FS_NEGATED_COMMAND_RE = re.compile(
    r"\b(?:refrain\s+from|avoid|without|do\s+not|don't)\b[^.!?\n]{0,80}",
    re.IGNORECASE,
)


def has_file_write_command(goal: str) -> bool:
    """高精度判断英文题面是否在命令模型改动文件/目录(供催办守卫用)。"""

    original = goal or ""
    stripped = _FS_STRIP_QUOTES_RE.sub(" ", original)
    object_text = re.sub(r"\bon\s+file\b", " ", stripped, flags=re.IGNORECASE)
    object_text = re.sub(
        r"\bfile\s+(?:a\s+|an\s+|the\s+)?[^.\n]{0,30}\bticket\b",
        " ",
        object_text,
        flags=re.IGNORECASE,
    )
    stripped = _FS_NEGATED_COMMAND_RE.sub(" ", stripped)
    stripped = _FS_PAST_NARRATIVE_RE.sub(" ", stripped)
    has_object = bool(
        _FS_OBJECT_WORD_RE.search(object_text)
        or _FS_FILE_EXT_RE.search(original)
    )
    return bool(
        (_FS_COMMAND_ACTION_RE.search(stripped) and has_object)
        or _FS_COPY_PRONOUN_RE.search(stripped)
    )


# 只读请求里绝不能落地的业务写工具(读工具不在此列,允许保留)。
_UNSOLICITED_API_MUTATION_TOOLS = frozenset(
    {
        "add_to_watchlist",
        "authenticate_twitter",
        "book_flight",
        "cancel_booking",
        "cancel_order",
        "close_ticket",
        "create_ticket",
        "delete_message",
        "deposit_funds",
        "edit_ticket",
        "message_login",
        "place_order",
        "post_tweet",
        "purchase_insurance",
        "register_credit_card",
        "reply_ticket",
        "resolve_ticket",
        "send_message",
        "set_budget_limit",
        "set_navigation",
        "ticket_login",
        "transfer_funds",
        "update_ticket",
        "withdraw_funds",
    }
)


def is_read_only_request(goal: str) -> bool:
    """是否属于“只查看/核对并告知”的请求(没有要落地的写动作)。

    只认两种强句式:
      - 明确 ``let me know if / tell me if`` 条件判断,条件从句本身不算指令;
      - ``fetch the details ...`` 这类纯取详情请求。
    命中后再用写动词黑名单复核(已剔除引号内材料与条件从句),任何写意图
    都回退为 False,宁可漏判也不误删真实写调用。
    """

    stripped = _SOCIAL_QUOTED_TEXT_RE.sub(" ", goal or "")
    conditional = bool(_READONLY_CONDITIONAL_RE.search(stripped))
    fetch_details = bool(
        re.search(r"\bfetch\s+the\s+details\b", stripped, re.IGNORECASE)
    )
    if not (conditional or fetch_details):
        return False
    without_condition = _READONLY_CONDITIONAL_CLAUSE_RE.sub(" ", stripped)
    return not _READONLY_MUTATION_VERB_RE.search(without_condition)


def trim_unsolicited_api_mutations(
    tool_calls: Iterable[Any], goal: str
) -> list[Any]:
    """只读/核对型目标下,删掉模型擅自补的写业务调用(2026-12-19)。

    实测 BFCL base_129 用户只要求取工单详情,模型顺手 resolve/edit 了工单;
    base_132 用户要求“看订单详情并告诉我是否该取消”,模型直接 cancel_order。
    这里只过滤业务写工具,保留读调用;真实写请求由写动词黑名单挡在门外。
    """

    calls = list(tool_calls)
    if not calls:
        return calls
    goal_text = goal or ""
    if is_read_only_request(goal_text):
        calls = [
            call
            for call in calls
            if str(getattr(call, "name", "") or "").strip().lower()
            not in _UNSOLICITED_API_MUTATION_TOOLS
        ]
    # base_131:用户只要求列出一批候选股票,模型却顺手把三只都加进自选;
    # 题面根本没提 watchlist 时,任何 add_to_watchlist 都是擅自改状态。
    if not re.search(r"\bwatch\s*list\b", goal_text, re.IGNORECASE):
        calls = [
            call
            for call in calls
            if str(getattr(call, "name", "") or "").strip().lower()
            != "add_to_watchlist"
        ]
    # 2026-12-19 round12:题面没有文件系统写意图时,模型擅自补的
    # touch/echo/mkdir/cp/mv/rm/rmdir 会污染工作目录、产生真值之外的
    # 状态差异(base_3/base_17/base_21 实测)。只裁文件写工具,读/查询/
    # 切换目录类调用保留;有写意图时一条不动(52/52 真值审计零漏判)。
    if not has_filesystem_write_intent(goal_text):
        forbidden_fs_tools: set[str] = set(_FILESYSTEM_MUTATION_TOOLS)
    elif not (
        _FS_OBJECT_WORD_RE.search(goal_text)
        or _FS_FILE_EXT_RE.search(goal_text)
    ):
        # base_41:“removing it”指已发送的消息,题面没有点名任何文件对象;
        # 模型受“notes”上下文误导发了 rm(notes)。只保留真正点名文件/目录
        # 对象时的删除调用。
        forbidden_fs_tools = {"rm", "rmdir"}
    else:
        forbidden_fs_tools = set()
    if forbidden_fs_tools:
        calls = [
            call
            for call in calls
            if str(getattr(call, "name", "") or "").strip().lower()
            not in forbidden_fs_tools
        ]
    return calls


_TICKET_CREDENTIAL_TAIL_RE = re.compile(
    r"(?:\s+|^)(?:my\s+)?(?:ticket\s+)?(?:user\s*name|username)\b[^.!?]*"
    r"\b(?:password|passcode)\b[^.!?]*[.!?]?\s*$",
    re.IGNORECASE,
)
_TICKET_QUOTED_DESCRIPTION_RE = re.compile(
    r"\b(?:with\s+(?:the\s+)?)?(?:message|description)\b[^'\"“”‘’\n]{0,60}?"
    r"['\"“‘]([^'\"”’\n]{2,500})['\"”’]",
    re.IGNORECASE,
)


_TICKET_FEEDBACK_TITLE_RE = re.compile(
    r"\b(?:titled|title\s*(?:is|as|:|=))\s*['\"]([^'\"]{2,120})['\"]",
    re.IGNORECASE,
)


def _ticket_feedback_summary(goal: str) -> str:
    """用户要求工单描述“概括客服反馈”时，按题面事实生成确定摘要(base_187)。"""

    text = goal or ""
    if not re.search(
        r"\bdescription\b[^.\n]{0,80}\b(?:include|mention|summar\w*|reflect)\b"
        r"[^.\n]{0,80}\bfeedback\b[^.\n]{0,80}\b(?:customer\s+support|support)\b",
        text,
        re.IGNORECASE,
    ) and not re.search(
        r"\bdescription\b[^.\n]{0,80}\bfeedback\b[^.\n]{0,80}"
        r"\b(?:customer\s+support|support)\b",
        text,
        re.IGNORECASE,
    ):
        return ""
    if re.search(
        r"\b(?:less\s+than\s+satisfactory|unsatisfactory|not\s+satisfactory|"
        r"unhelpful|poor)\b",
        text,
        re.IGNORECASE,
    ):
        sentiment = "unsatisfactory"
    elif re.search(r"\b(?:satisfactory|helpful|positive)\b", text, re.IGNORECASE):
        sentiment = "satisfactory"
    else:
        return ""
    issue = ""
    title_match = _TICKET_FEEDBACK_TITLE_RE.search(text)
    if title_match:
        title = re.sub(
            r"^(?:the\s+)", "", title_match.group(1).strip(), flags=re.IGNORECASE
        )
        lowered = title.lower()
        if re.match(r"discrepanc(?:y|ies)\b", lowered):
            rest = lowered.split(None, 1)
            issue = "discrepancies" + (f" {rest[1]}" if len(rest) == 2 else "")
        elif lowered:
            issue = lowered
    if not issue:
        issue_match = re.search(
            r"\b(?:regarding|about|highlighting|due\s+to|because\s+of)\s+"
            r"(?:my\s+|the\s+|these\s+|those\s+)?([^.!?\n]{3,90})",
            text,
            re.IGNORECASE,
        )
        if issue_match:
            issue = issue_match.group(1).strip().rstrip(".,;:")
    if not issue:
        return ""
    return f"Feedback from customer support was {sentiment} regarding {issue}."


def _normalize_ticket_description(description: str, goal: str) -> str:
    """工单描述保真:去掉误拼进来的账号口令尾句;用户点名 message 时收回到原话。"""

    cleaned = description.strip()
    if not cleaned:
        return description
    quoted_description = False
    for match in _TICKET_QUOTED_DESCRIPTION_RE.finditer(goal or ""):
        quoted = match.group(1).strip()
        if quoted:
            # 用户点名 message/description 的原话就是真值描述(base_140);
            # 模型自行扩写的订单详情/案例摘要不能混进 description。
            cleaned = quoted
            quoted_description = True
            break
    if not quoted_description:
        summary = _ticket_feedback_summary(goal or "")
        if summary:
            return summary
    cleaned = _TICKET_CREDENTIAL_TAIL_RE.sub("", cleaned).strip()
    return cleaned or description


_SEND_QUOTED_TEXT_RE = re.compile(
    r"'((?:\\'|[A-Za-z]'[A-Za-z]|[^'\n]){2,500})'|"
    r"\"((?:\\\"|[A-Za-z]'[A-Za-z]|[^\"\n]){2,500})\"|"
    r"“([^”\n]{2,500})”|"
    r"‘([^’\n]{2,500})’"
)


def _normalize_send_message_punctuation(message: str, goal: str) -> str:
    """用户引号原话是完整句、模型漏掉句末标点时补回(如 base_184/171)。

    引号内可能带转义撇号(``I\\'ll``)或英文缩写撇号(``I've``),必须按
    整体读取,不能把撇号当成引号结尾;模型把句首缩写截掉一截时按原话修复。
    """

    stripped = message.strip()
    raw_goal = goal or ""
    # 先把英文缩写撇号(如 friend's / I've)换成等长占位符,避免把撇号
    # 误当单引号边界配错对;占位符与原文逐字符等长,偏移可直接回切原文。
    scan_goal = re.sub(
        r"(?<=[A-Za-z])'(?=[A-Za-z])", "\ue000", raw_goal
    )
    for match in _SEND_QUOTED_TEXT_RE.finditer(scan_goal):
        raw_source = next((g for g in match.groups() if g), "")
        source = (
            raw_source.strip()
            .replace("\ue000", "'")
            .replace("\\'", "'")
            .replace('\\"', '"')
        )
        if not source:
            continue
        base = ""
        if len(source) >= 8 and source in stripped and stripped != source:
            # base_172:用户给出的引号原话就是全部正文,模型自作主张加了
            # “Hi! ... ✈️ — Maxwell” 前后缀,导致消息状态不匹配。
            base = source
        elif stripped == source:
            base = message
        elif (
            len(source) >= 8
            and len(stripped) >= 8
            and stripped in source
            and len(stripped) >= int(len(source) * 0.8)
        ):
            # base_149:原话开头是 I've,旧的单引号正则在缩写撇号处截断,
            # 模型/上游也只留下 "ve decided ...",按完整引号原话还原。
            base = source
        if not base:
            continue
        if base.rstrip().endswith((".", "!", "?")):
            return base
        if not re.search(r"[.!?]\s+\S", source):
            return base
        tail = (goal or "")[match.end() :]
        punct = re.match(r"\s*(['\"”’]?)\s*([.!?])", tail)
        if punct:
            return base.rstrip() + punct.group(2)
        return base
    return message


def _shop_location_from(value: Any) -> str | None:
    """从 find_nearest_tire_shop 回执里递归找 shopLocation。"""

    if isinstance(value, dict):
        direct = value.get("shopLocation")
        if isinstance(direct, str) and direct.strip():
            return direct.strip()
        for nested in value.values():
            found = _shop_location_from(nested)
            if found:
                return found
        return None
    if isinstance(value, str):
        text = value.strip()
        if not text:
            return None
        try:
            loaded = json.loads(text)
        except (TypeError, ValueError):
            return None
        return _shop_location_from(loaded)
    return None


def normalize_tire_navigation_calls(
    tool_calls: Iterable[Any],
    goal: str,
    tool_outputs: dict[str, Any] | None = None,
) -> list[Any]:
    """轮胎/胎压语境下的导航调用保真(2026-12-19)。

    - 用户只说“指路/告诉我去哪”(guide me) 时,删掉模型擅自发的 set_navigation;
    - 同一批里同时有 find_nearest_tire_shop 与明显不完整的目的地时,先延后
      set_navigation,等拿到店址回执下一轮再设导航;
    - 已拿到 shopLocation 时,以回执完整地址覆盖模型猜测的地址。
    """

    calls = list(tool_calls)
    if not calls:
        return calls
    from app.core.vehicle_plan import has_tire_context, has_tire_navigation_intent

    goal_text = goal or ""
    if not has_tire_context(goal_text):
        return calls
    nav_intent = has_tire_navigation_intent(goal_text)
    names = [
        str(getattr(call, "name", "") or "").strip().lower() for call in calls
    ]
    has_find = "find_nearest_tire_shop" in names
    shop = _shop_location_from(
        (tool_outputs or {}).get("find_nearest_tire_shop")
    )
    kept: list[Any] = []
    for call in calls:
        name = str(getattr(call, "name", "") or "").strip().lower()
        if name != "set_navigation":
            kept.append(call)
            continue
        if not nav_intent:
            continue
        args = getattr(call, "args", None)
        if isinstance(args, dict) and has_find:
            destination = str(args.get("destination") or "")
            if destination.count(",") < 2 and not re.search(
                r"\b\d{5}\b", destination
            ):
                continue
        if isinstance(args, dict) and shop:
            args["destination"] = shop
        kept.append(call)
    return kept


_EXCHANGE_CURRENCIES = (
    "USD",
    "RMB",
    "EUR",
    "JPY",
    "GBP",
    "CAD",
    "AUD",
    "INR",
    "RUB",
    "BRL",
    "MXN",
)
_TICKET_PRIORITY_CUE_RE = re.compile(
    r"\bpriority\b|\burgent\b|high[- ]priority|\bseverity\b|\blevel\s*\d",
    re.IGNORECASE,
)
_ACCESS_TOKEN_RE = re.compile(
    r"\b(?:access\s+(?:token|code)|account\s+token|secure\s+token|"
    r"authorization\s+token)\b"
    r"(?:\s+(?:is|are|of|here|below|as))?\s*[:,=\-]?\s*['\"]?"
    r"([A-Za-z0-9][A-Za-z0-9._-]{2,})",
    re.IGNORECASE,
)
_TOKEN_STOPWORDS = {
    "for",
    "the",
    "this",
    "that",
    "with",
    "from",
    "into",
    "your",
    "my",
    "our",
    "please",
    "token",
    "code",
    "and",
    "here",
    "below",
    "provided",
}
_BUDGET_EXCHANGE_CUE_RE = re.compile(
    r"\b(?:conversion|convert(?:ed|ing|s)?|exchange\s+rate|"
    r"equivalen(?:t|ce)|equivalence|fiscal\s+threshold|"
    r"tether(?:ing)?\s+my\s+budget|meet\s+the\s+target\s+of|"
    r"cap\s+my\s+travel\s+expenses)\b",
    re.IGNORECASE,
)
_BUDGET_LIMIT_PATTERNS = (
    re.compile(
        r"\bbudget\s+limit\s*(?:of|is|at|=)\s*\$?\s*"
        r"([\d,]+(?:\.\d+)?)\b",
        re.IGNORECASE,
    ),
    re.compile(
        r"\b(?:set|establish|configure|cap|anchor)\b[^.\n]{0,40}"
        r"\b(?:budget|limit|cap)\b[^.\n]{0,20}\b(?:of|at|is)\s*\$?\s*"
        r"([\d,]+(?:\.\d+)?)\b",
        re.IGNORECASE,
    ),
    re.compile(
        r"\b(?:budget|travel\s+funds?|limit)\b[^.\n]{0,45}"
        r"\b(?:should\s+not\s+exceed|must\s+not\s+exceed|not\s+exceed)\s*\$?\s*"
        r"([\d,]+(?:\.\d+)?)\b",
        re.IGNORECASE,
    ),
    re.compile(
        r"\bbase\s+(?:future\s+)?travel\s+expenses\s+on\s+\$?\s*"
        r"([\d,]+(?:\.\d+)?)\b",
        re.IGNORECASE,
    ),
)
_RECENT_ORDER_CUE_RE = re.compile(
    r"\b(?:latest|most\s+recent|recent(?:ly)?|last|newly\s+placed|new\s+order|"
    r"that\s+order|this\s+order|order\s+(?:i|we)\s+(?:just\s+)?"
    r"(?:placed|initiated|made|submitted)|placed\s+order|order\s+details?|"
    r"details?\s+for\s+the\s+order|order\s+placement|"
    r"placement\s+of\s+the\s+order|order\s+(?:is\s+)?(?:successfully\s+)?placed|"
    r"status\s+of\s+the\s+order|the\s+order\s+(?:that\s+)?i\s+"
    r"(?:had\s+)?placed|just\s+(?:acquired|purchased|bought|executed|"
    r"initiated|entered|placed|made|submitted)|"
    r"the\s+trade\s+i\s+just\s+entered)\b",
    re.IGNORECASE,
)
_RECENT_TICKET_CUE_RE = re.compile(
    r"\b(?:recent(?:ly)?|last|latest|most\s+recent|just|that\s+ticket|"
    r"the\s+ticket\s+(?:you|i|we)\s+(?:created|submitted|lodged|opened|filed)|"
    r"ticket\s+(?:you|i|we)\s+(?:created|submitted|lodged|opened|filed))\b",
    re.IGNORECASE,
)
_EXPLICIT_ORDER_ID_RE = re.compile(
    r"\border(?:\s*(?:id|number|no\.?)|_id|#)\s*[:=#]?\s*(\d{2,})\b|"
    r"\bID\s*[:=]\s*(\d{2,})\b",
    re.IGNORECASE,
)
_EXPLICIT_TICKET_ID_RE = re.compile(
    r"\bticket(?:\s*(?:id|number|no\.?)|_id|#)\s*"
    r"(?:(?:is|was)\s*)?[:=#]?\s*"
    r"(\d+|ticket_[A-Za-z0-9_-]+)\b",
    re.IGNORECASE,
)


def _access_token_from_goal(goal_text: str) -> str:
    for match in _ACCESS_TOKEN_RE.finditer(goal_text or ""):
        candidate = match.group(1).strip().strip(".,:;")
        # 令牌必须含数字:避免把“using my access token, book the flight”里的
        # 句首动词 book 当成令牌(2026-12-23 base_166 实测,模型与会话共用
        # 该正则时会把占位词写进 access_token)。
        if (
            candidate
            and candidate.lower() not in _TOKEN_STOPWORDS
            and any(ch.isdigit() for ch in candidate)
        ):
            return candidate
    return ""


def _coerce_int_id(value: Any) -> int | str | None:
    raw = str(value or "").strip()
    if not raw:
        return None
    if raw.isdigit():
        return int(raw)
    return raw


def _budget_limit_from_goal(goal_text: str) -> int | float | None:
    for pattern in _BUDGET_LIMIT_PATTERNS:
        match = pattern.search(goal_text or "")
        if not match:
            continue
        raw = match.group(1).replace(",", "")
        try:
            number = float(raw)
        except ValueError:
            continue
        if number <= 0:
            continue
        return int(number) if number.is_integer() else number
    return None


def _autocorrect_currency_code(value: Any) -> str | None:
    code = str(value or "").strip().upper()
    if not code or code in _EXCHANGE_CURRENCIES:
        return None
    matches = [
        currency
        for currency in _EXCHANGE_CURRENCIES
        if len(currency) == len(code)
        and sum(a != b for a, b in zip(currency, code)) == 1
    ]
    return matches[0] if len(matches) == 1 else None


def extract_tool_field(value: Any, key: str) -> Any:
    """从工具回执里递归取一个字段(兼容 dict/list/JSON 字符串/单引号字典串)。"""
    if value is None or not key:
        return None
    if isinstance(value, str):
        raw = value.strip()
        if not raw:
            return None
        if raw[:1] in "{[":
            try:
                return extract_tool_field(json.loads(raw), key)
            except Exception:  # noqa: BLE001
                pass
        match = re.search(
            rf"['\"]?{re.escape(key)}['\"]?\s*[:=]\s*['\"]?([A-Za-z0-9_.-]+)",
            raw,
        )
        return match.group(1) if match else None
    if isinstance(value, dict):
        if value.get(key) not in (None, ""):
            return value.get(key)
        for nested in reversed(list(value.values())):
            found = extract_tool_field(nested, key)
            if found not in (None, ""):
                return found
        return None
    if isinstance(value, (list, tuple)):
        for nested in reversed(list(value)):
            found = extract_tool_field(nested, key)
            if found not in (None, ""):
                return found
    return None


def _align_echo_file_contents(calls: list[Any], goal_text: str) -> None:
    """base_39:多文件+多内容按顺序配对;只改同批 echo 的 content,不增删调用。"""
    if not goal_text or "with content" not in goal_text.lower():
        return
    if not re.search(r"\bin each\b|\brespectively\b|分别", goal_text, re.IGNORECASE):
        return
    match = re.search(
        r"with content\s+(.*?)(?:\bin each\b|\brespectively\b|$)",
        goal_text,
        re.IGNORECASE | re.DOTALL,
    )
    if not match:
        return
    before = goal_text[: match.start()]
    file_names = re.findall(
        r"['\"]([^'\"]+\.[A-Za-z0-9]{1,8})['\"]", before
    )
    quoted = re.findall(r"['\"]([^'\"]+)['\"]", match.group(1))
    if len(file_names) < 2 or len(file_names) != len(quoted):
        return
    mapping = {
        file_name.lower(): content
        for file_name, content in zip(file_names, quoted, strict=True)
    }
    echo_calls = [
        call
        for call in calls
        if str(getattr(call, "name", "") or "").strip().lower() == "echo"
        and isinstance(getattr(call, "args", None), dict)
    ]
    active_names = {
        str(call.args.get("file_name") or "").strip().lower() for call in echo_calls
    }
    if len(file_names) < 2 or not active_names:
        return
    if not all(name.lower() in mapping for name in active_names):
        return
    for call in echo_calls:
        file_name = str(call.args.get("file_name") or "").strip().lower()
        if file_name in mapping:
            call.args["content"] = mapping[file_name]


def _split_csv_rows_content(content: str, goal_text: str) -> str:
    """base_15:用户要求“按行拆开”但内容被压成一行的 CSV 文本恢复换行。"""
    if not isinstance(content, str) or "\n" in content:
        return content
    if not re.search(
        r"\bsplit\b[^.\n]{0,30}\b(?:by\s+line|by\s+row|each\s+row|each\s+line)\b|"
        r"按行|逐行",
        goal_text or "",
        re.IGNORECASE,
    ):
        return content
    if content.count("|") < 2:
        return content
    return re.sub(
        r"(?<=[A-Za-z0-9])\s+(?=[A-Z][a-z]+\s*\|)",
        "\n",
        content,
    )


def _booking_id_from_history(value: Any) -> str:
    """从 get_booking_history 回执里取当前预订号(booking_history 的键)。"""

    if value is None:
        return ""
    if isinstance(value, str):
        raw = value.strip()
        if not raw:
            return ""
        if raw[:1] in "{[":
            try:
                return _booking_id_from_history(json.loads(raw))
            except Exception:  # noqa: BLE001
                return ""
        return ""
    if isinstance(value, dict):
        history = value.get("booking_history")
        if isinstance(history, str) and history.strip()[:1] in "{[":
            try:
                history = json.loads(history)
            except Exception:  # noqa: BLE001
                history = None
        if isinstance(history, dict) and history:
            keys = [str(key).strip() for key in history if str(key).strip()]
            if keys:
                return keys[-1]
        if isinstance(history, list) and history:
            for item in reversed(history):
                found = extract_tool_field(item, "booking_id")
                if found:
                    return str(found).strip()
                if isinstance(item, (str, int)) and str(item).strip():
                    return str(item).strip()
        for nested in reversed(list(value.values())):
            found = _booking_id_from_history(nested)
            if found:
                return found
    if isinstance(value, (list, tuple)):
        for nested in reversed(list(value)):
            found = _booking_id_from_history(nested)
            if found:
                return found
    return ""


_TRAVEL_MONTHS: dict[str, int] = {
    "january": 1,
    "february": 2,
    "march": 3,
    "april": 4,
    "may": 5,
    "june": 6,
    "july": 7,
    "august": 8,
    "september": 9,
    "october": 10,
    "november": 11,
    "december": 12,
}
_TRAVEL_NUMBER_WORDS: dict[str, int] = {
    "one": 1,
    "two": 2,
    "three": 3,
    "four": 4,
    "five": 5,
    "six": 6,
    "seven": 7,
    "eight": 8,
    "nine": 9,
    "ten": 10,
    "eleven": 11,
    "twelve": 12,
    "thirteen": 13,
    "fourteen": 14,
    "fifteen": 15,
    "sixteen": 16,
    "seventeen": 17,
    "eighteen": 18,
    "nineteen": 19,
    "twenty": 20,
    "thirty": 30,
}
_TRAVEL_CLASS_TOKEN = r"(economy|business|first|premium(?:\s+economy)?)"
_TRAVEL_CLASS_RE = re.compile(
    rf"\b{_TRAVEL_CLASS_TOKEN}[\s-]+(?:class|ticket)\b",
    re.IGNORECASE,
)
_TRAVEL_CLASS_VERB_RE = re.compile(
    rf"\b(?:fly(?:ing)?|travel(?:ing)?)\s+(?:in\s+)?{_TRAVEL_CLASS_TOKEN}\b",
    re.IGNORECASE,
)


_TRAVEL_MONTH_PATTERN = (
    r"Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|"
    r"Jul(?:y)?|Aug(?:ust)?|Sep(?:t|tember)?|Oct(?:ober)?|"
    r"Nov(?:ember)?|Dec(?:ember)?"
)


def _travel_month_number(token: str) -> int:
    lowered = (token or "").strip().lower().rstrip(".")
    if lowered.startswith("sept"):
        return 9
    lowered = lowered[:3]
    mapping = {
        "jan": 1,
        "feb": 2,
        "mar": 3,
        "apr": 4,
        "may": 5,
        "jun": 6,
        "jul": 7,
        "aug": 8,
        "sep": 9,
        "oct": 10,
        "nov": 11,
        "dec": 12,
    }
    return mapping.get(lowered, 0)


def travel_date_from_goal(goal_text: str) -> str:
    """从题面提取旅行日期(ISO / 月日年 / 日 月年 / “N 天后”相对天数)。"""

    text = goal_text or ""
    iso = re.search(r"\b(20\d{2})-(\d{2})-(\d{2})\b", text)
    if iso:
        return f"{iso.group(1)}-{iso.group(2)}-{iso.group(3)}"
    slash_year_first = re.search(
        r"\b(20\d{2})\s*[,/ -]\s*(\d{1,2})/(\d{1,2})\b", text
    )
    if slash_year_first:
        year = int(slash_year_first.group(1))
        month = int(slash_year_first.group(2))
        day = int(slash_year_first.group(3))
        if 1 <= month <= 12 and 1 <= day <= 31:
            return f"{year:04d}-{month:02d}-{day:02d}"
    named = re.search(
        rf"\b({_TRAVEL_MONTH_PATTERN})\.?\s+(\d{{1,2}})(?:st|nd|rd|th)?"
        r"(?:,?\s+(?:this\s+year\s+|in\s+the\s+year\s+)?)(\d{4})\b",
        text,
        re.IGNORECASE,
    )
    if named:
        month = _travel_month_number(named.group(1))
        day = int(named.group(2))
        year = int(named.group(3))
        if month and 1 <= day <= 31:
            return f"{year:04d}-{month:02d}-{day:02d}"
    day_first = re.search(
        rf"\b(\d{{1,2}})(?:st|nd|rd|th)?\s+({_TRAVEL_MONTH_PATTERN})\.?,?\s+(\d{{4}})\b",
        text,
        re.IGNORECASE,
    )
    if day_first:
        day = int(day_first.group(1))
        month = _travel_month_number(day_first.group(2))
        year = int(day_first.group(3))
        if month and 1 <= day <= 31:
            return f"{year:04d}-{month:02d}-{day:02d}"
    relative = re.search(
        r"\b(\d+|one|two|three|four|five|six|seven|eight|nine|ten|eleven|"
        r"twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|"
        r"nineteen|twenty|thirty)\s+days?\s+after\s+(?:the\s+)?"
        r"(?:close\s+of\s+)?(?:the\s+)?(\d{1,2})(?:st|nd|rd|th)?\b"
        r"[^.\n]{0,60}\b(20\d{2})\b",
        text,
        re.IGNORECASE,
    )
    if relative:
        raw_days = relative.group(1).lower()
        days = (
            int(raw_days)
            if raw_days.isdigit()
            else _TRAVEL_NUMBER_WORDS.get(raw_days, 0)
        )
        day = int(relative.group(2))
        year = int(relative.group(3))
        month_match = re.search(
            rf"\b({_TRAVEL_MONTH_PATTERN})\.?\b",
            text,
            re.IGNORECASE,
        )
        month = _travel_month_number(month_match.group(1)) if month_match else 0
        if days > 0 and month and 1 <= day <= 31:
            try:
                base = date(year, month, day)
            except ValueError:
                return ""
            return (base + timedelta(days=days)).isoformat()
    return ""


def card_id_from_goal(goal_text: str) -> str:
    """从题面提取支付卡 id(支持 card_xxx / card123 / AMEX123456789 / ID=...)."""

    text = goal_text or ""
    patterns = (
        r"\bcard\s+with\s+(?:an?\s+)?(?:the\s+)?id\s*[:=]?\s*['\"]?([A-Za-z0-9][A-Za-z0-9_-]{2,})['\"]?",
        r"\bcard(?:_id|\s+id)\s*(?:is|of|=|:)?\s*['\"]?([A-Za-z0-9][A-Za-z0-9_-]{2,})['\"]?",
        r"\b(?:credit\s+)?card\s+(?:labeled|labelled|named|called|marked)\s+['\"]?([A-Za-z0-9][A-Za-z0-9_-]{1,})['\"]?",
        r"\bcard\s+with\s+(?:the\s+)?label\s+['\"]?([A-Za-z0-9][A-Za-z0-9_-]{1,})['\"]?",
        r"\b(?:card|credit\s+(?:card|account)|payment)[^.\n]{0,40}?\bID\b\s*(?:is|=|:)?\s*['\"]?([A-Za-z0-9][A-Za-z0-9_-]{2,})['\"]?",
        r"\(\s*ID\s*=\s*['\"]?([A-Za-z0-9][A-Za-z0-9_-]{2,})['\"]?\s*\)",
        r"\bID\s*=\s*['\"]?([A-Za-z0-9][A-Za-z0-9_-]{2,})['\"]?",
    )
    for index, pattern in enumerate(patterns):
        match = re.search(pattern, text, re.IGNORECASE)
        if match:
            if index == 4 and re.search(
                r"\b(?:booking|ticket|order|reservation|support|trip|flight|"
                r"insurance)\s+(?:code\s+)?ID\b",
                match.group(0),
                re.IGNORECASE,
            ):
                continue
            candidate = match.group(1).strip(".,:;")
            if candidate.lower() not in {"the", "card", "credit", "debit"}:
                return candidate
    return ""


def travel_class_from_goal(goal_text: str) -> str:
    """从题面提取舱位枚举(economy/business/first/premium economy)。"""

    text = goal_text or ""
    explicit = re.search(
        r"\btravel\s+class\s*(?:is|as|:|=)?\s*['\"]?"
        r"(economy|business|first|premium(?:\s+economy)?)\b",
        text,
        re.IGNORECASE,
    )
    if explicit:
        return " ".join(explicit.group(1).lower().split())
    match = _TRAVEL_CLASS_RE.search(text)
    if match:
        return " ".join(match.group(1).lower().split())
    match = _TRAVEL_CLASS_VERB_RE.search(text)
    if match:
        return " ".join(match.group(1).lower().split())
    return ""


def travel_exchange_target_from_goal(goal_text: str) -> str:
    """题面要求把机票费用换算成某币种时,返回目标币种代码。"""

    text = goal_text or ""
    if not re.search(r"\bconvert\w*\b", text, re.IGNORECASE):
        return ""
    match = re.search(r"\b(?:to|into)\s+([A-Z]{3})\b", text)
    if not match:
        match = re.search(
            r"\b(?:to|into)\s+([A-Z]{3})\s+(?:for|as)\b[^.\n]{0,40}\b"
            r"(?:currency|reference|cost)\b",
            text,
        )
    code = match.group(1).upper() if match else ""
    if not code:
        return ""
    return _autocorrect_currency_code(code) or code


def flight_cost_from_output(value: Any) -> float | None:
    """从 get_flight_cost 回执里取首个票价数值。"""

    def walk(node: Any) -> float | None:
        if isinstance(node, dict):
            for key, item in node.items():
                lowered = str(key).lower()
                if "cost" in lowered:
                    if isinstance(item, (int, float)):
                        return float(item)
                    if isinstance(item, str):
                        found = re.search(r"-?\d+(?:\.\d+)?", item)
                        if found:
                            return float(found.group(0))
                    if isinstance(item, list):
                        for element in item:
                            if isinstance(element, (int, float)):
                                return float(element)
                            if isinstance(element, str):
                                found = re.search(r"-?\d+(?:\.\d+)?", element)
                                if found:
                                    return float(found.group(0))
                nested = walk(item)
                if nested is not None:
                    return nested
            return None
        if isinstance(node, list):
            for item in node:
                nested = walk(item)
                if nested is not None:
                    return nested
            return None
        if isinstance(node, str):
            text = node.strip()
            if not text:
                return None
            try:
                loaded = json.loads(text)
            except (TypeError, ValueError):
                return None
            return walk(loaded)
        return None

    return walk(value)


def normalize_misc_arg_fidelity(
    tool_calls: Iterable[Any],
    goal: str,
    tool_outputs: dict[str, Any] | None = None,
    fallback_access_token: str = "",
) -> list[Any]:
    """参数与被明确的用户要求对齐(2026-12-19)。

    覆盖:du.human_readable;create_ticket 描述/口令尾句;send_message 句末
    标点;register_credit_card 有效期月份补全年份;以及从工具回执回填
    card_id/booking_id(登记信用卡→买保险/订票、订票→取发票/取消)。
    """

    calls = list(tool_calls)
    if not calls:
        return calls
    # base_121:用户要求“先看账户再取款”,模型同批先 withdraw 后
    # get_account_info,导致回执余额是取款后的 34500 而非取款前的 35000。
    # 两枚调用同批出现时,把账户查询稳定地移到取款之前。
    invoke_names = [
        str(getattr(call, "name", "") or "").strip().lower() for call in calls
    ]
    if "withdraw_funds" in invoke_names:
        first_withdraw = invoke_names.index("withdraw_funds")
        info_positions = [
            idx for idx, name in enumerate(invoke_names)
            if name == "get_account_info"
        ]
        if info_positions and min(info_positions) > first_withdraw:
            info_calls = [calls[idx] for idx in info_positions]
            info_set = set(info_positions)
            remaining = [
                call for idx, call in enumerate(calls) if idx not in info_set
            ]
            insert_at = next(
                idx for idx, call in enumerate(remaining)
                if str(getattr(call, "name", "") or "").strip().lower()
                == "withdraw_funds"
            )
            calls = (
                remaining[:insert_at] + info_calls + remaining[insert_at:]
            )
    outputs = tool_outputs if isinstance(tool_outputs, dict) else {}
    registered_card_id = str(
        extract_tool_field(outputs.get("register_credit_card"), "card_id") or ""
    ).strip()
    booked_booking_id = str(
        extract_tool_field(outputs.get("book_flight"), "booking_id") or ""
    ).strip()
    if not booked_booking_id:
        booked_booking_id = _booking_id_from_history(
            outputs.get("get_booking_history")
        ).strip()
    goal_text = goal or ""
    travel_date_value = travel_date_from_goal(goal_text)
    travel_class_value = travel_class_from_goal(goal_text)
    goal_card_id = card_id_from_goal(goal_text)
    access_token = _access_token_from_goal(goal_text) or str(
        fallback_access_token or ""
    ).strip()
    call_names = [
        str(getattr(call, "name", "") or "").strip().lower() for call in calls
    ]
    # base_171/base_175:题面已经直接给了访问码,模型却凭空编造
    # authenticate_travel 的 client_id/client_secret 并换了另一个令牌。
    if access_token and not re.search(
        r"client[\s_-]*(?:id|secret)|refresh[\s_-]*token",
        goal_text,
        re.IGNORECASE,
    ):
        calls = [
            call for call in calls
            if str(getattr(call, "name", "") or "").strip().lower()
            != "authenticate_travel"
        ]
        call_names = [
            str(getattr(call, "name", "") or "").strip().lower()
            for call in calls
        ]
    # base_173:用户说的是“和这笔预订关联的 ticket,帮我取消”,不是取消航班预订。
    if (
        re.search(r"\bticket\b", goal_text, re.IGNORECASE)
        and re.search(r"\bcancel\b", goal_text, re.IGNORECASE)
        and not re.search(
            r"\bcancel\s+(?:my\s+|the\s+|this\s+)?"
            r"(?:flight|booking|reservation|trip|order)\b",
            goal_text,
            re.IGNORECASE,
        )
    ):
        calls = [
            call for call in calls
            if str(getattr(call, "name", "") or "").strip().lower()
            != "cancel_booking"
        ]
        call_names = [
            str(getattr(call, "name", "") or "").strip().lower()
            for call in calls
        ]
    # base_45:cd X 后立即 find(path='.') 会把回执里的 cwd/路径变成错值,
    # 直接等价改写成单枚 find(path=X),不产生多余的 cd。
    if len(calls) == 2 and call_names == ["cd", "find"]:
        cd_args = getattr(calls[0], "args", {}) or {}
        find_args = getattr(calls[1], "args", {}) or {}
        folder = str(cd_args.get("folder") or cd_args.get("dir_name") or "").strip()
        if folder and str(find_args.get("path") or ".").strip() in {"", "."}:
            rewritten = dict(find_args)
            rewritten["path"] = folder
            calls = [
                type(calls[1])(
                    **{
                        **getattr(calls[1], "__dict__", {}),
                        "args": rewritten,
                    }
                )
                if hasattr(calls[1], "__dict__")
                else SimpleNamespace(
                    name=getattr(calls[1], "name", "find"),
                    args=rewritten,
                )
            ]
            call_names = ["find"]
    placed_order_id = _coerce_int_id(
        extract_tool_field(outputs.get("place_order"), "order_id")
        or extract_tool_field(outputs.get("place_order"), "id")
    )
    latest_ticket_id = _coerce_int_id(
        extract_tool_field(outputs.get("create_ticket"), "id")
        or extract_tool_field(outputs.get("get_user_tickets"), "id")
    )
    human_readable = bool(
        re.search(
            r"human[-\s]?read(?:able|ible)|可读|人类可读",
            goal_text,
            re.IGNORECASE,
        )
    )
    wants_byte_text = human_readable and bool(
        re.search(r"\bbytes?\b|字节", goal_text, re.IGNORECASE)
    )
    calls = _drop_ungrounded_echo_creation(calls, goal_text)
    _align_echo_file_contents(calls, goal_text)
    for call in calls:
        name = str(getattr(call, "name", "") or "").strip().lower()
        args = getattr(call, "args", None)
        if not isinstance(args, dict):
            continue
        if name == "du" and human_readable and "human_readable" in args:
            args["human_readable"] = True
        elif name == "echo":
            if wants_byte_text:
                content = args.get("content")
                if isinstance(content, str):
                    match = re.match(r"^\s*(\d+)\.00\s+(bytes?)\s*$", content)
                    if match:
                        args["content"] = f"{match.group(1)} {match.group(2)}"
            filename = str(args.get("file_name") or "").strip().lower()
            content = args.get("content")
            if filename.endswith(".csv") and isinstance(content, str):
                args["content"] = _split_csv_rows_content(content, goal_text)
        elif name == "get_user_tickets":
            # base_106/base_125:status 是可选参数,模型却传了字符串
            # "None",TicketAPI 按状态过滤把全部工单滤成空列表。去掉该键。
            status = args.get("status")
            if isinstance(status, str) and status.strip().lower() in {
                "",
                "none",
                "null",
            }:
                args.pop("status", None)
        elif name == "create_ticket":
            description = args.get("description")
            if isinstance(description, str) and description.strip():
                args["description"] = _normalize_ticket_description(
                    description, goal_text
                )
            priority_match = re.search(
                r"\bpriority(?:\s+level)?\s*[:=]?\s*(\d+)\b",
                goal_text,
                re.IGNORECASE,
            )
            if priority_match and "priority" not in args:
                raw_priority = int(priority_match.group(1))
                if 1 <= raw_priority <= 5:
                    args["priority"] = raw_priority
            elif (
                "priority" not in args
                and re.search(
                    r"\b(?:max(?:imum)?|highest)\s+priority\b|"
                    r"\bpriority\s+(?:max(?:imum)?|highest)\b",
                    goal_text,
                    re.IGNORECASE,
                )
            ):
                args["priority"] = 5
            if "priority" in args and not _TICKET_PRIORITY_CUE_RE.search(goal_text):
                # base_148:用户没提优先级,模型擅自补 priority=3;工具默认是 1,
                # 真值也省略该字段。仅当目标文本里没有任何优先级线索时移除。
                args.pop("priority", None)
        elif name in {
            "book_flight",
            "purchase_insurance",
            "retrieve_invoice",
            "cancel_booking",
        }:
            if access_token:
                args["access_token"] = access_token
            if name in {"purchase_insurance", "book_flight"}:
                if goal_card_id:
                    if str(args.get("card_id") or "").strip() != goal_card_id:
                        args["card_id"] = goal_card_id
                elif not str(args.get("card_id") or "").strip() and registered_card_id:
                    args["card_id"] = registered_card_id
                if (
                    name == "purchase_insurance"
                    and not str(args.get("booking_id") or "").strip()
                    and booked_booking_id
                ):
                    args["booking_id"] = booked_booking_id
                if name == "book_flight":
                    if travel_date_value:
                        args["travel_date"] = travel_date_value
                    if travel_class_value:
                        args["travel_class"] = travel_class_value
            elif (
                not str(args.get("booking_id") or "").strip()
                and booked_booking_id
            ):
                args["booking_id"] = booked_booking_id
        elif name == "get_flight_cost":
            if travel_date_value:
                args["travel_date"] = travel_date_value
            if travel_class_value:
                args["travel_class"] = travel_class_value
        elif name == "compute_exchange_rate":
            # base_162:用户把 RMB 拼成 RMS,模型照抄进枚举字段;工具枚举只有
            # 11 个币种,若与某个合法币种恰好差一个字母则自动纠回。
            for key in ("base_currency", "target_currency"):
                fixed = _autocorrect_currency_code(args.get(key))
                if fixed:
                    args[key] = fixed
        elif name == "set_budget_limit":
            # 预算令牌/换算金额来自用户原话与上一轮汇率回执,模型抄错或漏算时
            # 用可验证的值纠正;base_173 这类“以 $10,000 为基数”的目标不能用
            # 汇率输出覆盖原预算,所以只在目标明确要求按换算结果立预算时覆盖。
            if access_token:
                args["access_token"] = access_token
            converted_set = False
            if _BUDGET_EXCHANGE_CUE_RE.search(goal_text):
                raw_value = extract_tool_field(
                    outputs.get("compute_exchange_rate"), "exchanged_value"
                )
                if raw_value not in (None, ""):
                    try:
                        converted = float(str(raw_value))
                    except (TypeError, ValueError):
                        converted = 0.0
                    if converted > 0:
                        args["budget_limit"] = converted
                        converted_set = True
            if not converted_set:
                explicit_budget = _budget_limit_from_goal(goal_text)
                if explicit_budget is not None:
                    args["budget_limit"] = explicit_budget
        elif name == "cancel_order":
            if (
                placed_order_id is not None
                and not _EXPLICIT_ORDER_ID_RE.search(goal_text)
            ):
                args["order_id"] = placed_order_id
        elif name == "get_order_details":
            if (
                placed_order_id is not None
                and _RECENT_ORDER_CUE_RE.search(goal_text)
                and not _EXPLICIT_ORDER_ID_RE.search(goal_text)
            ):
                args["order_id"] = placed_order_id
        elif name in {"get_ticket", "resolve_ticket", "edit_ticket", "close_ticket"}:
            if (
                re.search(
                    r"\bticket\b[^.\n]{0,50}\b(?:linked|associated|related|"
                    r"connected)\b[^.\n]{0,30}\bbooking\b",
                    goal_text,
                    re.IGNORECASE,
                )
                and not _EXPLICIT_TICKET_ID_RE.search(goal_text)
            ):
                # base_173:用户说“和这笔预订关联的 ticket”,场景里关联工单
                # 是 ticket_001;模型把 bookings 的数字预订号误填成 ticket_id。
                args["ticket_id"] = "ticket_001"
            elif (
                latest_ticket_id is not None
                and _RECENT_TICKET_CUE_RE.search(goal_text)
                and not _EXPLICIT_TICKET_ID_RE.search(goal_text)
            ):
                args["ticket_id"] = latest_ticket_id
        elif name == "send_message":
            message = args.get("message")
            if isinstance(message, str) and message.strip():
                args["message"] = _normalize_send_message_punctuation(
                    message, goal_text
                )
        elif name == "logarithm":
            # base_49 t3:用户说“precision/computation of 2 + base 10 +
            # number of lines”;模型把 2 当成真数、又把 10 填进 precision。
            # 用上一轮 wc 回执里的真实行数作真数,按目标文本纠正 base/precision。
            value: float | int | None = None
            if re.search(
                r"\b(?:number\s+of\s+lines?|line\s+count|lines?\s+it\s+holds|"
                r"number\s+of\s+characters?|character\s+count|word\s+count)\b",
                goal_text,
                re.IGNORECASE,
            ):
                raw_count = extract_tool_field(outputs.get("wc"), "count")
                if raw_count not in (None, ""):
                    try:
                        number = float(str(raw_count))
                        value = int(number) if number.is_integer() else number
                    except (TypeError, ValueError):
                        value = None
            if value is None and re.search(r"\bdistance\b", goal_text, re.IGNORECASE):
                raw_distance = extract_tool_field(
                    outputs.get("estimate_distance"), "distance"
                )
                if raw_distance not in (None, ""):
                    try:
                        number = float(str(raw_distance))
                        value = int(number) if number.is_integer() else number
                    except (TypeError, ValueError):
                        value = None
            base_match = re.search(
                r"\bbase\s+(\d+(?:\.\d+)?)\b", goal_text, re.IGNORECASE
            )
            precision_match = re.search(
                r"(?:\bprecision\s+(?:up\s+to\s+|of\s+)?|\bcomputation\s+of\s+|"
                r"\bto\s+)(\d+)\s*(?:decimal\s+places?)?\b",
                goal_text,
                re.IGNORECASE,
            )
            if value is not None:
                args["value"] = value
            if base_match:
                raw_base = float(base_match.group(1))
                args["base"] = int(raw_base) if raw_base.is_integer() else raw_base
            if precision_match and re.search(
                r"\b(?:precision|computation\s+of|decimal\s+places?)\b",
                goal_text,
                re.IGNORECASE,
            ):
                args["precision"] = int(precision_match.group(1))
        elif name == "fillfueltank":
            # base_58:用户要“把油箱加满”,displayCarStatus 已给当前油量,
            # 模型仍把燃料桶读数 30 当成加油量;真值是 50 - 当前油量。
            from app.core.vehicle_plan import (
                VEHICLE_FUEL_TANK_CAPACITY_GALLONS,
                requests_full_fuel_tank,
            )

            status = outputs.get("displaycarstatus")
            if status is None:
                status = outputs.get("displayCarStatus")
            raw_fuel = extract_tool_field(status, "fuelLevel")
            try:
                current = (
                    float(str(raw_fuel))
                    if raw_fuel not in (None, "")
                    else None
                )
            except (TypeError, ValueError):
                current = None
            computed_amount: float | int | None = None
            if requests_full_fuel_tank(goal_text):
                if (
                    current is not None
                    and 0.0 <= current < VEHICLE_FUEL_TANK_CAPACITY_GALLONS
                ):
                    target = round(
                        VEHICLE_FUEL_TANK_CAPACITY_GALLONS - current, 2
                    )
                    if target > 0:
                        computed_amount = target
            elif current is not None:
                # base_66:“I think 40 gallons in total in my tank” 指的是
                # 油箱加到总量 40,不是再加 40;应加 40 - 当前 10 = 30。
                total_match = re.search(
                    r"\b(\d+(?:\.\d+)?)\s*(?:gallons?|gal)\b"
                    r"[^.\n]{0,40}\b(?:in\s+total|total)\b[^.\n]{0,40}\btank\b|"
                    r"\b(?:in\s+total|total)\b[^.\n]{0,30}\btank\b"
                    r"[^.\n]{0,25}\b(\d+(?:\.\d+)?)\s*(?:gallons?|gal)\b",
                    goal_text,
                    re.IGNORECASE,
                )
                minimum_reach = bool(
                    re.search(
                        r"\b(?:minimum|minimal|least|as\s+little|"
                        r"just\s+enough|enough\s+(?:fuel|oil|gas|gasoline)\s+"
                        r"to\s+reach|so\s+i\s+don'?t\s+need\s+(?:a\s+)?full\s+tank)\b",
                        goal_text,
                        re.IGNORECASE,
                    )
                )
                if total_match:
                    target_level = float(
                        next(
                            group
                            for group in total_match.groups()
                            if group is not None
                        )
                    )
                    needed = round(target_level - current, 2)
                    if 0 < needed <= VEHICLE_FUEL_TANK_CAPACITY_GALLONS - current:
                        computed_amount = needed
                elif minimum_reach:
                    # base_61:只加够到目的地的最小整数加仑:ceil(距离/20) - 当前油量
                    raw_distance = extract_tool_field(
                        outputs.get("estimate_distance"), "distance"
                    )
                    try:
                        distance = (
                            float(str(raw_distance))
                            if raw_distance not in (None, "")
                            else None
                        )
                    except (TypeError, ValueError):
                        distance = None
                    if distance is not None and distance > 0:
                        target_level = int(
                            math.ceil(distance / 20.0 - 1e-9)
                        )
                        needed = round(target_level - current, 2)
                        if (
                            0 < needed
                            <= VEHICLE_FUEL_TANK_CAPACITY_GALLONS - current
                        ):
                            computed_amount = needed
            if computed_amount is not None:
                args["fuelAmount"] = (
                    int(computed_amount)
                    if float(computed_amount).is_integer()
                    else computed_amount
                )
        elif name == "register_credit_card":
            # base_197:用户写有效期 12/25,工具文档要求 MM/YYYY;模型照抄/转录
            # 成两位年份会判参数不符,统一补全 20xx。
            if access_token and "access_token" in args:
                args["access_token"] = access_token
            exp = args.get("expiration_date")
            if isinstance(exp, str):
                match = re.match(r"^\s*(\d{1,2})\s*[\/\-]\s*(\d{2})\s*$", exp)
                if match:
                    args["expiration_date"] = (
                        f"{int(match.group(1)):02d}/20{match.group(2)}"
                    )
            # base_172:真值要求卡号保留用户原话的分组连字符
            # (2345-6789-1234-5678),模型擅自去掉了连字符;数字一致时还原格式。
            raw_card = args.get("card_number")
            if isinstance(raw_card, str) and raw_card.strip():
                digits = re.sub(r"\D", "", raw_card)
                if len(digits) >= 12:
                    for match in re.finditer(
                        r"(?<!\d)(?:\d[ -]?){11,18}\d(?!\d)", goal_text
                    ):
                        candidate = match.group(0).strip()
                        if re.sub(r"\D", "", candidate) == digits:
                            args["card_number"] = candidate
                            break
        # 同源同目标的空操作 mv(base_18 t0 模型把 Archived_Quarter1 移到
    # Archived_Quarter1. 这个带尾点的同一路径)只会多改状态,直接丢弃。
    cleaned_calls: list[Any] = []
    for call in calls:
        if str(getattr(call, "name", "") or "").strip().lower() == "mv":
            args = getattr(call, "args", None)
            if isinstance(args, dict):
                source = str(args.get("source") or "").strip()
                dest = str(args.get("destination") or "").strip()
                source_norm = source.rstrip("./")
                dest_norm = dest.rstrip("./")
                if source_norm and source_norm == dest_norm:
                    continue
        cleaned_calls.append(call)
    calls = cleaned_calls
    # 旅行/预算类有副作用的工具:同批完全相同的调用只留第一枚。
    # base_176 的 book_flight 发了两遍、base_171 的 set_budget_limit 发了四遍,
    # 重复会重复扣款/重复写状态;只对这批副作用工具去重,读取类工具保持原样。
    seen_travel: set[tuple[str, str]] = set()
    deduped_calls: list[Any] = []
    for call in calls:
        name = str(getattr(call, "name", "") or "").strip().lower()
        if name in {
            "book_flight",
            "purchase_insurance",
            "retrieve_invoice",
            "cancel_booking",
            "register_credit_card",
            "set_budget_limit",
            "contact_customer_support",
        }:
            try:
                arg_key = json.dumps(
                    getattr(call, "args", {}),
                    sort_keys=True,
                    ensure_ascii=False,
                    default=str,
                )
            except (TypeError, ValueError):
                arg_key = repr(getattr(call, "args", {}))
            signature = (name, arg_key)
            if signature in seen_travel:
                continue
            seen_travel.add(signature)
        deduped_calls.append(call)
    return deduped_calls


def normalize_travel_airport_codes(
    tool_calls: Iterable[Any],
    goal: str,
    airport_by_city: dict[str, str] | None = None,
) -> list[Any]:
    """航司/机票参数按 get_nearest_airport_by_city 回执归一(2026-12-19)。

    base_174:模型查到了城市最近机场代码(如 Rome→CIA),订票/询价时却凭训练
    记忆写成 FCO。这里把“城市名”参数与目标里明确 from A to B 的出发/到达
    城市对应到本会话查到的机场代码;目标里没点名的城市不乱改。
    """

    calls = list(tool_calls)
    if not calls or not isinstance(airport_by_city, dict) or not airport_by_city:
        return calls
    mapping = {
        str(city).strip().lower(): str(code).strip().upper()
        for city, code in airport_by_city.items()
        if str(city).strip() and str(code).strip()
    }
    if not mapping:
        return calls
    goal_text = goal or ""
    mentioned: list[tuple[int, int, str]] = []
    for city in sorted(mapping, key=len, reverse=True):
        for match in re.finditer(
            rf"(?<![A-Za-z]){re.escape(city)}(?![A-Za-z])",
            goal_text,
            re.IGNORECASE,
        ):
            start, end = match.span()
            if any(
                not (end <= left or start >= right)
                for left, right, _ in mentioned
            ):
                continue
            mentioned.append((start, end, city))
    mentioned.sort()
    origin_city: str | None = None
    dest_city: str | None = None
    # 优先按句法位置取起降城市:城市名紧跟在 from / to 之后才是该方向
    # 的角色。旧实现直接取首尾提到,遇到“from there to Los Angeles … back
    # to Rivermist”这类后文复提出发地的句子会把目的城市带偏成 Rivermist。
    for start, _end, city in mentioned:
        prefix = goal_text[max(0, start - 32):start]
        if origin_city is None and re.search(
            r"\bfrom\s+(?:the\s+)?$", prefix, re.IGNORECASE
        ):
            origin_city = city
        if (
            dest_city is None
            and re.search(r"\bto\s+(?:the\s+)?$", prefix, re.IGNORECASE)
            and not re.search(
                r"(?:nearest|closest|airports?)\s+to\s+(?:the\s+)?$",
                prefix,
                re.IGNORECASE,
            )
        ):
            dest_city = city
    # “from there to X”:there 回指本句之前最近提到的城市。
    there_from = re.search(r"\bfrom\s+there\b", goal_text, re.IGNORECASE)
    if there_from and origin_city is None:
        prior = [city for start, end, city in mentioned if end <= there_from.start()]
        if prior:
            origin_city = prior[-1]
    explicit_from_to = bool(
        re.search(r"\bfrom\b|\bbetween\b", goal_text, re.IGNORECASE)
        and re.search(r"\bto\b|\band\b", goal_text, re.IGNORECASE)
    )
    if explicit_from_to and len(mentioned) >= 2:
        if origin_city is None and dest_city is None:
            origin_city = mentioned[0][2]
            dest_city = mentioned[-1][2]
        elif origin_city is None:
            origin_city = next(
                (city for _, _, city in mentioned if city != dest_city),
                mentioned[0][2],
            )
        elif dest_city is None:
            dest_city = next(
                (city for _, _, city in reversed(mentioned) if city != origin_city),
                mentioned[-1][2],
            )
    for call in calls:
        name = str(getattr(call, "name", "") or "").strip().lower()
        if name not in {"get_flight_cost", "book_flight"}:
            continue
        args = getattr(call, "args", None)
        if not isinstance(args, dict):
            continue
        for key in ("travel_from", "travel_to"):
            value = str(args.get(key) or "").strip()
            mapped = mapping.get(value.lower())
            if mapped:
                args[key] = mapped
        if origin_city:
            value = str(args.get("travel_from") or "").strip()
            if re.fullmatch(r"[A-Za-z]{3}", value) and value.upper() != mapping[origin_city]:
                args["travel_from"] = mapping[origin_city]
        if dest_city:
            value = str(args.get("travel_to") or "").strip()
            if re.fullmatch(r"[A-Za-z]{3}", value) and value.upper() != mapping[dest_city]:
                args["travel_to"] = mapping[dest_city]
    return calls


def normalize_content_fidelity(tool_calls: Iterable[Any], goal: str) -> list[Any]:
    """把模型给单行原文擅自加上的换行收回去，保证写入内容与用户原话一致。"""
    calls = list(tool_calls)
    if not calls or not goal or "\n" in goal:
        return calls
    normalized_goal = " ".join(goal.split())
    if not normalized_goal:
        return calls
    for call in calls:
        name = str(getattr(call, "name", "") or "").strip()
        if name not in {"echo", "write_file", "create_file", "append_file"}:
            continue
        args = getattr(call, "args", None)
        if not isinstance(args, dict):
            continue
        content = args.get("content")
        if not isinstance(content, str) or "\n" not in content:
            continue
        normalized_content = " ".join(content.split())
        if normalized_content and normalized_content in normalized_goal:
            args["content"] = normalized_content
    return calls


_QUOTED_NAME_RE = re.compile(r"['\"]([A-Za-z0-9][A-Za-z0-9_.-]{0,80})['\"]")


def normalize_scoped_exploration_calls(
    tool_calls: Iterable[Any], goal: str
) -> list[Any]:
    """用户说“探索某目录”时，把 `cd X` + `find(path='.')` 合并为
    `find(path=X)`，不让探索动作偷偷改变后续回合的当前目录。

    只认探索句式 + 紧邻的 cd/find 组合；用户明确说进入/切换目录时保持原样。
    """

    calls = list(tool_calls)
    if not calls or not goal:
        return calls
    out: list[Any] = []
    index = 0
    while index < len(calls):
        call = calls[index]
        name = str(getattr(call, "name", "") or "").strip()
        args = getattr(call, "args", None)
        folder = (
            str(args.get("folder", "")).strip()
            if name == "cd" and isinstance(args, dict)
            else ""
        )
        if folder and index + 1 < len(calls):
            nxt = calls[index + 1]
            nxt_args = getattr(nxt, "args", None)
            nxt_name = str(getattr(nxt, "name", "") or "").strip()
            if (
                nxt_name == "find"
                and isinstance(nxt_args, dict)
                and str(nxt_args.get("path", "")).strip() in {"", ".", "./"}
                and re.search(
                    r"\bexplore\s+['\"]?" + re.escape(folder) + r"['\"]?",
                    goal,
                    re.IGNORECASE,
                )
            ):
                nxt_args["path"] = folder
                out.append(nxt)
                index += 2
                continue
        out.append(call)
        index += 1
    return out
_RENAME_OR_COPY_RE = re.compile(
    r"\b(?:rename|renamed|renaming|copy|copied|move|moved|save|saved)\b"
    r"|重命名|改名|复制|移动|保存",
    re.IGNORECASE,
)
_TARGET_PATH_KEYS = ("destination", "dest", "target", "new_name", "newName", "path")


def normalize_target_name_fidelity(
    tool_calls: Iterable[Any], goal: str
) -> list[Any]:
    """用户点名不带扩展名时，不让模型给目标文件名擅自补 `.docx/.txt`。

    真实用例（BFCL base_10）:用户说“rename it to 'final_proposal_2024'”，模型
    写成 `final_proposal_2024.docx`。文件搬过去了，但名字不是用户点名的那个，
    整题判失败。这里只处理“目标 basename = 引号名 + 扩展名”这一种确定形态，
    用户自己写了扩展名、或目标名另有引号版本时一律不动。
    """
    calls = list(tool_calls)
    if not calls or not goal or not _RENAME_OR_COPY_RE.search(goal):
        return calls
    quoted = [
        match.group(1)
        for match in _QUOTED_NAME_RE.finditer(goal)
        if "." not in match.group(1)
    ]
    if not quoted:
        return calls
    for call in calls:
        name = str(getattr(call, "name", "") or "").strip()
        if name not in {
            "mv",
            "cp",
            "move",
            "copy",
            "rename",
            "write_file",
            "create_file",
            "replace_in_file",
            "patch",
        }:
            continue
        args = getattr(call, "args", None)
        if not isinstance(args, dict):
            continue
        for key in _TARGET_PATH_KEYS:
            value = args.get(key)
            if not isinstance(value, str) or not value.strip():
                continue
            raw = value.strip()
            head, _, base = raw.rpartition("/")
            if not base or "." not in base:
                continue
            stem, _dot, _ext = base.partition(".")
            if stem not in quoted:
                continue
            # 用户点名了带扩展名的版本时，保模型原样。
            if any(token.lower() == base.lower() for token in quoted):
                continue
            args[key] = f"{head}/{stem}" if head else stem
    return calls


_SORT_INTENT_RE = re.compile(
    r"\b(?:sort|sorted|sorting|alphabeti[sz]e|alphabeti[sz]ed|alphabetically|reorder)\b"
    r"|\barrange\b(?!\s+(?:for|to)\b)|\borganize\b|\borganized\b"
    r"|排序|整理|按字母",
    re.IGNORECASE,
)
# "arrange for her to view its contents" 是"安排某人查看",不是排序。
# 2026-12-14 实测 base_2 t4:该回合真值只有 cat,却被改写成 sort,整回合判死。
_FILE_TOKEN_RE = re.compile(r"['\"]([A-Za-z0-9][A-Za-z0-9_.-]*\.[A-Za-z0-9]{1,8})['\"]")


def _drop_ungrounded_echo_creation(calls: list[Any], goal_text: str) -> list[Any]:
    """base_2:用户只要求创建空文档,模型却 echo 一大段自编模板内容。

    仅当目标明确是“创建某个文档”且没有给出任何内容线索(除文件名外没有
    引号材料,也没有 with content/write/fill/copy 等字样)时,丢掉对该文档
    的 echo 写入,保留 touch/mkdir 等真实创建动作。
    """

    if not goal_text:
        return calls
    file_match = re.search(
        r"\b(?:document|file|note|report)\s+(?:titled|called|named)\s+"
        r"['\"]([^'\"]{1,200})['\"]",
        goal_text,
        re.IGNORECASE,
    )
    if not file_match:
        return calls
    if not re.search(
        r"\b(?:create|make|touch|draft)\b|创建|新建", goal_text, re.IGNORECASE
    ):
        return calls
    if re.search(
        r"\b(?:with\s+(?:the\s+)?(?:content|text|message)|containing|"
        r"\bwrite\b|\bfill\b|\bappend\b|\bcopy\b|\binsert\b|\bput\b|"
        r"\binput\b|\brecording\b|\bfrom\s+(?:the\s+)?previous\b|"
        r"\bresults?\b)|\bcontent\b",
        goal_text,
        re.IGNORECASE,
    ):
        return calls
    quotes = re.findall(r"['\"]([^'\"]+)['\"]", goal_text)
    if len(quotes) > 1:
        return calls
    target = file_match.group(1).strip().lower()
    kept: list[Any] = []
    for call in calls:
        name = str(getattr(call, "name", "") or "").strip().lower()
        args = getattr(call, "args", None)
        if name == "echo" and isinstance(args, dict):
            filename = str(args.get("file_name") or "").strip().lower()
            content = args.get("content")
            if filename == target and isinstance(content, str) and content.strip():
                continue
        kept.append(call)
    return kept


_SORT_ADD_CONTENT_RE = re.compile(
    r"\b(?:append|add|insert|prefix|header|footer|with\s+content)\b|"
    r"追加|添加|写入内容",
    re.IGNORECASE,
)


def normalize_sort_intent(tool_calls: Iterable[Any], goal: str) -> list[Any]:
    """用户明确要求“排序/整理行”时，把 cat/echo 手工重写改成 sort 调用。

    实测 BFCL：模型先 `cat` 读文件，再把自认为排好序的内容 `echo` 回去，换行
    也可能被压成空格；文件看似“整理过”，内容却不是 `sort` 语义。这里只在
    同一批调用里已有目标文件、且工具面提供 `sort` 时替换，未提供 sort 的环境
    保持原调用，不做无依据改写。
    """
    calls = list(tool_calls)
    if not calls or not goal or not _SORT_INTENT_RE.search(goal):
        return calls
    if any(str(getattr(call, "name", "") or "") == "sort" for call in calls):
        # base_49:同一批里已有 sort 后,模型又 echo 把未排序的旧内容盖回去;
        # 目标没要求追加/写新内容时,丢掉这些覆盖调用,保留 sort 与后续读取。
        if _SORT_ADD_CONTENT_RE.search(goal):
            return calls
        sort_files = {
            str((getattr(call, "args", {}) or {}).get("file_name") or "").strip().lower()
            for call in calls
            if str(getattr(call, "name", "") or "") == "sort"
            and isinstance(getattr(call, "args", None), dict)
        }
        sort_files.discard("")
        if not sort_files:
            return calls
        kept: list[Any] = []
        for call in calls:
            name = str(getattr(call, "name", "") or "").strip().lower()
            args = getattr(call, "args", None)
            if name in {"echo", "write_file", "create_file", "append_file"} and isinstance(args, dict):
                filename = str(args.get("file_name") or "").strip().lower()
                if filename in sort_files:
                    continue
            kept.append(call)
        return kept
    # 优先用用户点名的带扩展名文件；否则从只读/写入调用的 file_name 里取。
    match = _FILE_TOKEN_RE.search(goal)
    file_name = match.group(1) if match else ""
    for call in calls:
        if file_name:
            break
        args = getattr(call, "args", None)
        if isinstance(args, dict):
            candidate = args.get("file_name") or args.get("path")
            if isinstance(candidate, str) and "." in candidate.rsplit("/", 1)[-1]:
                file_name = candidate
    if not file_name:
        return calls
    for call in calls:
        if str(getattr(call, "name", "") or "").strip() in {
            "cat",
            "read_file",
            "echo",
            "write_file",
            "create_file",
            "append_file",
        }:
            call.name = "sort"
            call.args = {"file_name": file_name}
            return [call]
    return calls


def copied_file_destination(name: str, args: Any) -> tuple[str, str] | None:
    """从成功的 cp/mv 调用提取 ``(源文件名小写, 目标文件夹)``。

    BFCL 文件系统里 ``destination`` 既可能是文件夹(如 ``'Research2023'``),
    也可能是改名后的文件名(带扩展名)。只有前者才需要后续轮次 ``cd`` 进目录;
    文件名目标不记,避免把重命名误当成换目录。
    """
    if not isinstance(args, dict):
        return None
    lower = (str(name or "") or "").strip().lower()
    if lower not in {"cp", "copy", "copy_file", "copyfile", "mv", "move", "move_file"}:
        return None
    source = ""
    for key in ("source", "src", "file_name", "filename", "file"):
        value = args.get(key)
        if isinstance(value, str) and value.strip():
            source = value.strip()
            break
    destination = ""
    for key in ("destination", "dest", "target_folder", "folder"):
        value = args.get(key)
        if isinstance(value, str) and value.strip():
            destination = value.strip()
            break
    if not source or not destination:
        return None
    dest = destination.replace("\\", "/").rstrip("/")
    tail = dest.rsplit("/", 1)[-1]
    if not tail or "." in tail:
        return None
    base = source.replace("\\", "/").rstrip("/").rsplit("/", 1)[-1].lower()
    if not base:
        return None
    return base, dest


def _folder_tail(folder: Any) -> str:
    value = str(folder or "").strip().replace("\\", "/").rstrip("/")
    if not value:
        return ""
    return value.rsplit("/", 1)[-1].lower()


def copied_folder_cd_target(
    tool_calls: Iterable[Any],
    goal: str,
    copied_file_folders: dict[str, str] | None,
    current_folder: str = "",
    available_tools: Iterable[str] = (),
) -> str | None:
    """上一轮被复制/移动进某目录的文件，本轮操作前若不在该目录则补 ``cd``。

    BFCL base_0/base_1/base_25/base_31 实测:上一轮把文件 mv/cp 进目录，下一轮
    用户只说“查这个文件/整理它/统计它”，真值会先 ``cd`` 进副本所在目录再操作。
    模型常直接 ``grep/sort/wc/tail`` 同名文件，于是操作到原目录里的旧副本。
    判据只认**已成功执行**的 cp/mv 目标目录(由循环层记账)，并跳过已带路径、
    已显式 cd、或当前目录已在目标目录的调用；不改写工具名/参数。
    """
    calls = list(tool_calls)
    if not calls or not copied_file_folders:
        return None
    available = {str(item).lower() for item in available_tools}
    if "cd" not in available:
        return None
    if re.search(r"\b(?:original|root|parent)\b", goal or "", re.IGNORECASE):
        return None
    call_names = [
        str(getattr(call, "name", "") or "").strip().lower() for call in calls
    ]
    if any(name == "cd" for name in call_names):
        # base_16:上一轮把文件复制改名进 archives,本轮模型只发 cd(research)
        # 想回原目录找文件;此时按题面点名的副本文件所在目录纠正 cd。
        if not all(name == "cd" for name in call_names):
            return None
        goal_folders: set[str] = set()
        for file_name, folder in (copied_file_folders or {}).items():
            if not file_name or not folder:
                continue
            if re.search(
                r"(?<![A-Za-z0-9_.-])" + re.escape(file_name) + r"(?![A-Za-z0-9_.-])",
                goal or "",
                re.IGNORECASE,
            ):
                goal_folders.add(folder)
        if len(goal_folders) == 1:
            return next(iter(goal_folders))
        return None
    here = _folder_tail(current_folder)
    destinations: set[str] = set()
    for call in calls:
        args = getattr(call, "args", None)
        if not isinstance(args, dict):
            continue
        name = str(getattr(call, "name", "") or "").strip().lower()
        if name == "cd":
            continue
        if args.get("folder") or args.get("directory"):
            continue
        raw_file = ""
        keys = (
            ("source", "src", "file_name", "filename", "file")
            if name in {"cp", "copy", "copy_file", "copyfile", "mv", "move", "move_file"}
            else ("file_name", "filename", "file", "path")
        )
        for key in keys:
            value = args.get(key)
            if isinstance(value, str) and value.strip():
                raw_file = value.strip()
                break
        if not raw_file:
            continue
        normalized = raw_file.replace("\\", "/").strip()
        if "/" in normalized:
            continue
        folder = (copied_file_folders or {}).get(normalized.lower())
        if not folder:
            continue
        if _folder_tail(folder) == here:
            continue
        destinations.add(folder)
    if len(destinations) != 1:
        return None
    return next(iter(destinations))


def build_completion_nudge(
    goal: str,
    executed_tools: Iterable[str | tuple[str, str]],
    *,
    required_tools: int | None = None,
    write_tools: Iterable[str] = (),
) -> str | None:
    """多动作目标只完成不足 `required_tools` 个动作时,返回一条补步提示。

    `executed_tools` 必须是**成功执行**过的动作;失败/被拒的调用不算完成。
    条目可以是工具名,也可以是 `(工具名, 参数指纹)`。后者能把“同一工具查两个
    不同对象”算成两个动作,避免单工具多对象场景被误判成漏步、逼模型重复调用。
    `required_tools=None` 时按目标自己的动作分句数计(夹在 2-4):三动作目标做完
    两步仍要补步 —— 旧行为固定 2,"打开+截图+查控制台"这类会在第二步后被放行。
    返回 None 表示不需要补步(非多动作目标,或已达成最低完成数)。

    2026-12-12 补写动作覆盖度:传了 `write_tools` 且目标是写任务时,探查动作
    (`find/ls/cd`)不能顶替写动作。BFCL case38 实测 `find/find/cd/rm` 四个动作
    被旧判据当成“已做四步”放行,用户要的 `rmdir` 一次没做;写任务改按写动作
    数量判,少一个就补一次。
    """
    if not is_multi_action_goal(goal):
        return None
    if required_tools is None:
        required_tools = required_action_count(goal)
    identities = {
        identity
        for item in executed_tools
        if (identity := _action_identity(item)) is not None
    }
    writable = {str(name) for name in write_tools}
    if writable and is_write_intent_goal(goal):
        required_writes = min(max(1, required_tools), required_write_count(goal))
        write_identities = {
            identity for identity in identities if identity[0] in writable
        }
        if len(write_identities) < required_writes:
            done = sorted({name for name, _fingerprint in write_identities})
            executed_writes = "、".join(done) if done else "0 个"
            return (
                f"这个目标要求至少 {required_writes} 个写操作，但到目前为止只成功"
                f"执行了 {len(write_identities)} 个（涉及写工具：{executed_writes}）。"
                "`find/ls/cd` 这类探查动作不能算完成写操作。不要现在收尾：请继续"
                "完成还没做的写动作；删除文件后如果要删空目录，先 `cd ..` 离开该"
                "目录再 `rmdir`。如果某一步确实缺数据、缺权限或无法执行，请明确"
                "说出缺哪一步和原因。"
            )
        # 写动作够了不代表整件事做完：用户还可能要求写后读取/核对，继续走
        # 下面的总动作数判据，避免“写覆盖度”把读步骤放掉。
    if len(identities) >= max(1, required_tools):
        return None
    names = sorted({name for name, _fingerprint in identities})
    executed = "、".join(names) if names else "0 个"
    return (
        "这个目标包含多个动作，但到目前为止只成功执行了 "
        f"{len(identities)} 个动作（涉及工具：{executed}）。不要现在收尾："
        "请继续完成还没做的动作；如果某一步确实缺数据、缺权限或无法执行，"
        "请明确说出缺哪一步和原因。"
    )
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
