# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""前置条件修复提示（2026-12-13）。

战场：BFCL 多轮集里 `startEngine` 报"Brake pedal needs to be pressed"、
`send_message` 报"Sender not logged in"。模型经常**不补前置动作**，原地重试同一
调用，整题卡死（base_51/53/55/56）。

做法：工具失败回执里出现前置条件语义（need/must/require/not logged in/...）时，
用报错文本里的词去匹配**其它工具描述**，把最像"修复前置"的那一个工具提示给模型：
"先执行 X（描述首句），再重试原调用"。不硬编码具体工具名，换一套工具面也生效。

边界：同一 (工具, 报错签名) 只提一次，整轮最多 3 条；匹配分数不够就不提，
宁可少提示也不乱指路。
"""
from __future__ import annotations

import re
from typing import Any

_PRECONDITION_CUES = (
    "need",
    "must",
    "require",
    "not logged",
    "not authenticated",
    "please log",
    "before you",
    "first",
    "cannot",
    "not allowed",
)

_STOPWORDS = frozenset(
    (
        "the", "a", "an", "to", "of", "is", "are", "be", "before", "you", "your",
        "please", "first", "not", "and", "or", "in", "on", "for", "it", "this",
        "that", "with", "has", "have", "been", "will", "would", "should", "can",
        "could", "may", "might",
    )  # fmt: skip
)

# 前置条件语义族(2026-12-13 实测的三族 + 两个常见族):同一族里的词视为同义,
# 用来把报错文本与工具描述对上(如 "logged in" ↔ "Log in to ...")。
_INTENT_FAMILIES = (
    frozenset({"brake", "pedal"}),
    frozenset({"log", "login", "logged", "authenticate", "auth", "signin"}),
    frozenset({"lock", "door", "unlock"}),
    frozenset({"fuel", "gas", "tank"}),
    frozenset({"permission", "allowed", "grant"}),
)

_MAX_NUDGES = 3


def error_text_of(result: Any) -> str:
    """从 ToolResult.result / error 里取业务报错文本（官方类塞在 output 字符串里）。"""
    if isinstance(result, str):
        return result
    if not isinstance(result, dict):
        return ""
    for key in ("error", "message", "detail"):
        val = result.get(key)
        if isinstance(val, str) and val:
            return val
    output = result.get("output")
    if isinstance(output, str) and output.strip().startswith("{"):
        import json

        try:
            inner = json.loads(output)
        except (ValueError, TypeError):
            return ""
        if isinstance(inner, dict):
            for key in ("error", "message", "detail"):
                val = inner.get(key)
                if isinstance(val, str) and val:
                    return val
    return ""


def _tokens(text: str) -> set[str]:
    words = re.findall(r"[A-Za-z][A-Za-z0-9_]{2,}", text.lower())
    return {w for w in words if w not in _STOPWORDS}


def build_precondition_nudge(
    failed: list[tuple[str, str]],
    tools: dict[str, Any],
    *,
    already: set[tuple[str, str]],
) -> tuple[str | None, list[tuple[str, str]]]:
    """failed = [(tool_name, error_text)]；返回 (提示文本, 新增去重键)。"""
    if not failed or not tools:
        return None, []

    notes: list[str] = []
    new_keys: list[tuple[str, str]] = []
    for tool_name, error in failed:
        if len(new_keys) >= _MAX_NUDGES:
            break
        low = error.lower()
        if not any(cue in low for cue in _PRECONDITION_CUES):
            continue
        key = (tool_name, low[:60])
        if key in already or key in set(new_keys):
            continue
        err_tokens = _tokens(error)
        err_families = [fam for fam in _INTENT_FAMILIES if fam & err_tokens]
        best_name = ""
        best_score = 0
        best_desc = ""
        for name, td in tools.items():
            if name == tool_name:
                continue
            desc = str(getattr(td, "description", "") or "")
            hay = _tokens(f"{name} {desc}")
            score = len(err_tokens & hay)
            score += 2 * sum(1 for fam in err_families if fam & hay)
            if score > best_score:
                best_name, best_score, best_desc = name, score, desc
        if not best_name or best_score < 2:
            continue
        first_line = best_desc.strip().splitlines()[0][:80] if best_desc else ""
        notes.append(
            f"上一步 `{tool_name}` 失败原因：{error[:120]}。"
            f"先执行 `{best_name}`（{first_line}），再重试 `{tool_name}`；"
            "不要原地重复同一调用。"
        )
        new_keys.append(key)

    if not notes:
        return None, []
    return "\n".join(notes), new_keys


# ── 路径不存在纠偏提示（2026-12-20）──────────────────────────────────────────
# 实测 Trae / BFCL multi_turn_base_2：模型把 documents 拼成 document，cd 报
# No such file or directory 后不去列目录，反而 mkdir('document') 把错别字固化
# 成新目录，后续状态与标准答案永久分叉。做法是在路径不存在的失败回执后补一条
# 一次性提示：先列目录核对准确名称，不要凭猜测新建同名/近名路径。
_PATH_NOT_FOUND_CUES = (
    "no such file or directory",
    "no such file",
    "no such directory",
    "cannot find the path",
    "path not found",
    "file not found",
    "directory not found",
    "folder not found",
    "does not exist",
    "路径不存在",
    "目录不存在",
    "文件不存在",
)

_MUTATING_TOOL_PREFIXES = (
    "mkdir",
    "touch",
    "write",
    "create",
    "delete",
    "remove",
    "edit",
    "move",
    "rename",
)

_LIST_TOOL_NAMES = frozenset(
    {"ls", "dir", "list", "list_dir", "list_directory", "list_files", "listdir", "find", "find_files", "search_files", "glob"}
)

_LIST_DESC_HINTS = ("list", "directory", "folder", "contents", "search", "find", "files")


def build_path_not_found_nudge(
    failed: list[tuple[str, str]],
    tools: dict[str, Any],
    *,
    already: set[tuple[str, str]],
) -> tuple[str | None, list[tuple[str, str]]]:
    """failed = [(tool_name, error_text)]；返回 (提示文本, 新增去重键)。"""
    if not failed:
        return None, []

    notes: list[str] = []
    new_keys: list[tuple[str, str]] = []
    for tool_name, error in failed:
        if len(new_keys) >= _MAX_NUDGES:
            break
        low = error.lower()
        if not any(cue in low for cue in _PATH_NOT_FOUND_CUES):
            continue
        key = (tool_name, low[:60])
        if key in already or key in set(new_keys):
            continue
        best_list = ""
        best_score = 0
        for name, td in (tools or {}).items():
            if name == tool_name:
                continue
            lower_name = name.lower()
            if lower_name.startswith(_MUTATING_TOOL_PREFIXES):
                continue
            desc = str(getattr(td, "description", "") or "")
            hay = f"{lower_name} {desc}".lower()
            score = 0
            if lower_name in _LIST_TOOL_NAMES:
                score += 8
            score += sum(1 for hint in _LIST_DESC_HINTS if hint in hay)
            if score > best_score:
                best_list, best_score = name, score
        if best_list and best_score >= 2:
            hint = (
                f"下一步必须立即调用 `{best_list}` 查看当前/父目录里已有的准确名称；"
                "如果存在拼写相近的已有名称，就改用那个准确名称重试"
            )
        else:
            hint = (
                "下一步必须立即调用列目录/搜索工具查看当前/父目录里已有的准确名称"
                "（如 `ls` / `find`）；如果存在拼写相近的已有名称，就改用那个准确名称重试"
            )
        notes.append(
            f"上一步 `{tool_name}` 报路径不存在：{error[:120]}。"
            f"不要凭猜测直接新建同名或只差一两个字母的目录/文件，也不要先向用户提问；{hint}，"
            "确认确实不存在再创建。"
        )
        new_keys.append(key)

    if not notes:
        return None, []
    return "\n".join(notes), new_keys
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
