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

_PATH_ARG_NAMES = frozenset(
    {"path", "dir", "folder", "directory", "root", "start_path", "start", "cwd"}
)

# ── 同批目录切换失败的依赖短路（2026-12-20）──────────────────────────────────
# 实测 Trae base_2：模型把 `cd('document')` 和 `touch('TeamNotes.txt')` 放在同一批
# 调用里。cd 因路径拼错失败后，touch 仍在旧目录执行成功，根目录多出一个文件，
# 后续即使自动列目录纠正了目录名，官方判分状态也已永久分叉。这里把“目录切换
# 工具失败后，同批后续依赖当前目录的文件工具必须跳过”做成纯判据，供并行/串行
# 执行两条路径统一消费，等价于给同批调用加前置依赖。
_NAV_TOOL_NAMES = frozenset(
    {
        "cd",
        "chdir",
        "change_dir",
        "changedir",
        "change_directory",
        "set_cwd",
        "set_working_directory",
    }
)

_CWD_DEPENDENT_TOOL_NAMES = frozenset(
    {
        "ls",
        "dir",
        "list",
        "list_dir",
        "list_directory",
        "list_files",
        "listdir",
        "find",
        "find_files",
        "search_files",
        "glob",
        "pwd",
        "cat",
        "head",
        "tail",
        "read",
        "read_file",
        "file_read",
        "write",
        "write_file",
        "file_write",
        "edit",
        "edit_file",
        "file_edit",
        "touch",
        "mkdir",
        "mkdirs",
        "rm",
        "rmdir",
        "delete",
        "delete_file",
        "create_file",
        "append_file",
        "mv",
        "cp",
        "move",
        "copy",
        "rename",
        "apply_patch",
        "echo",
        "sort",
        "grep",
    }
)

_CWD_PATH_ARG_KEYS = (
    "path",
    "file_path",
    "file_name",
    "filename",
    "folder",
    "directory",
    "dir",
    "root",
    "start_path",
    "start",
    "cwd",
    "src",
    "dst",
    "source",
    "destination",
    "target",
    "new_path",
    "old_path",
    "files",
    "paths",
)


def _tool_leaf_name(name: str) -> str:
    text = str(name or "").strip().lower()
    for sep in ("__", ".", ":"):
        if sep in text:
            text = text.rsplit(sep, 1)[-1]
    return text


def is_directory_navigation_tool(name: str) -> bool:
    """是否改变当前工作目录的会话导航工具。"""
    return _tool_leaf_name(name) in _NAV_TOOL_NAMES


def _collect_path_values(args: dict[str, Any]) -> list[str]:
    values: list[str] = []
    for key in _CWD_PATH_ARG_KEYS:
        raw = args.get(key)
        if isinstance(raw, str) and raw.strip():
            values.append(raw.strip())
        elif isinstance(raw, list):
            for item in raw:
                if isinstance(item, str) and item.strip():
                    values.append(item.strip())
                elif isinstance(item, dict):
                    for nested in ("path", "file_path", "file_name", "filename"):
                        val = item.get(nested)
                        if isinstance(val, str) and val.strip():
                            values.append(val.strip())
    return values


def _is_cwd_independent_path(raw: str) -> bool:
    text = raw.strip()
    if not text:
        return True
    if text.startswith(("/", "\\", "~", "$HOME", "${HOME}")):
        return True
    # Windows 盘符绝对路径，如 C:\tmp 或 C:/tmp
    return bool(re.match(r"^[A-Za-z]:[\\/]", text))


def depends_on_cwd_tool(name: str, args: dict[str, Any] | None) -> bool:
    """同批前序目录切换失败后，该调用是否必须跳过。

    仅命中文件系统工具族且参数里存在相对路径（或省略路径默认当前目录）时
    返回 True；全绝对路径的独立调用与网络/平台工具不受影响。
    """
    leaf = _tool_leaf_name(name)
    if leaf not in _CWD_DEPENDENT_TOOL_NAMES:
        return False
    values = _collect_path_values(args if isinstance(args, dict) else {})
    if not values:
        return True
    return any(not _is_cwd_independent_path(value) for value in values)


def _pick_list_tool(tools: dict[str, Any], *, exclude_name: str) -> str:
    """从工具面里选最像只读列目录/搜索的工具；写类前缀一律排除。"""
    best_list = ""
    best_score = 0
    for name, td in (tools or {}).items():
        if name == exclude_name:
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
    return best_list if best_score >= 2 else ""


def _build_list_probe_args(tool: Any, failed_args: dict[str, Any]) -> dict[str, Any] | None:
    """按目标工具的 JSON Schema 构造最小只读列目录入参。

    BFCL 的 `ls` 没有必填参数，直接传 `{}`；通用工具若把 path/dir/folder
    标成必填，则给当前目录 `.`（不去猜模型刚才拼错的路径）。遇到无法安全
    填写的必填字段返回 None，退回原来的“提示模型自己列目录”路径。
    """
    params = getattr(tool, "parameters", None)
    if not isinstance(params, dict):
        return {}
    required = params.get("required")
    if not isinstance(required, list):
        return {}
    props = params.get("properties")
    if not isinstance(props, dict):
        props = {}
    args: dict[str, Any] = {}
    for field in required:
        if not isinstance(field, str) or not field:
            return None
        prop = props.get(field) if isinstance(props.get(field), dict) else {}
        if "default" in prop:
            args[field] = prop.get("default")
            continue
        kind = str(prop.get("type") or "").lower()
        lname = field.lower()
        if kind == "boolean":
            args[field] = False
        elif kind == "string":
            if lname in _PATH_ARG_NAMES:
                args[field] = "."
            elif lname in {"name", "query", "pattern", "prefix"} and failed_args:
                candidate = next(
                    (
                        str(v).rstrip("/").rsplit("/", 1)[-1]
                        for v in failed_args.values()
                        if isinstance(v, str) and v.strip()
                    ),
                    "",
                )
                if not candidate:
                    return None
                args[field] = candidate
            else:
                return None
        elif kind == "integer":
            args[field] = 0
        elif kind == "array":
            args[field] = []
        else:
            return None
    return args


def build_auto_list_probe(
    failed: list[tuple[str, dict[str, Any], str]],
    tools: dict[str, Any],
    *,
    already: set[tuple[str, str]],
) -> tuple[str, dict[str, Any], str, str, tuple[str, str]] | None:
    """路径不存在时，构造一次程序侧只读列目录调用。

    返回 ``(list_tool, args, failed_tool, error, dedupe_key)``；无安全候选或
    已探测过返回 None，调用方应继续走原有提示护栏。
    """
    for tool_name, args, error in failed:
        low = str(error or "").lower()
        if not any(cue in low for cue in _PATH_NOT_FOUND_CUES):
            continue
        key = (tool_name, low[:60])
        if key in already:
            continue
        list_tool = _pick_list_tool(tools, exclude_name=tool_name)
        if not list_tool:
            continue
        probe_args = _build_list_probe_args(
            tools.get(list_tool), args if isinstance(args, dict) else {}
        )
        if probe_args is None:
            continue
        return list_tool, probe_args, tool_name, str(error or ""), key
    return None


def format_auto_list_observation(
    list_tool: str,
    failed_tool: str,
    error: str,
    result: Any,
    *,
    max_chars: int = 2000,
) -> str | None:
    """把程序侧自动列目录结果整理成给模型的观察消息；失败/空结果返回 None。"""
    if isinstance(result, dict):
        if result.get("ok") is False or result.get("error"):
            return None
        output = result.get("output")
        if output is None:
            output = result
    else:
        output = result
    if isinstance(output, str):
        text = output
    else:
        import json

        try:
            text = json.dumps(output, ensure_ascii=False, default=str)
        except (TypeError, ValueError):
            text = repr(output)
    text = text.strip()
    if not text:
        return None
    if len(text) > max_chars:
        text = text[:max_chars] + "…(truncated)"
    return (
        f"上一步 `{failed_tool}` 报路径不存在：{str(error or '')[:120]}。"
        f"系统已自动执行 `{list_tool}` 核对当前目录，真实结果：{text}。"
        "请直接依据上面真实存在的名称继续（存在拼写相近的目录/文件就改用准确名称），"
        "不要凭猜测新建近名目录/文件，不要再次调用 "
        f"`{list_tool}` 重复确认，也不要停下来向用户确认，直接继续完成任务。"
    )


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
        best_list = _pick_list_tool(tools, exclude_name=tool_name)
        if best_list:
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
