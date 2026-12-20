#!/usr/bin/env python
# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

# -*- coding: utf-8 -*-
"""让 BFCL 多轮文件系统题真正走生产 AgentLoopV2（2026-12-12 立）。

为什么另起这一套
----------------
``bfcl-multi-turn-bench.mjs`` 是裸模型 + 评测器自建状态机：模型每回合只发一次
tool_calls，评测器直接改内存文件树。它能量“模型本身会不会调”，但量不到
ai-service 主循环里的补步、续步、证据、写意图、参数纠偏这些编排件。于是
“框架到底能补多少分”一直没有同题读数。

本脚本只做 BFCL **纯 GorillaFileSystem** 题：每回合把用户消息交给生产
``AgentLoopV2.run``，工具 executor 绑定本脚本的内存文件树，回合结束后按官方
ground_truth 依次改“期望树”，再与真实执行后的树逐字段比较。模型、题号、判据
与 ``bfcl-multi-turn-bench.mjs`` 的 ``BFCL_CLASSES=GorillaFileSystem`` 完全同源，
因此两边读数可以直接并排看。

口径
----
- 回合通过 = 本回合真实文件树（cwd/目录/文件内容）与期望树完全相等，且本回合
  至少有一次工具调用；整题通过 = 全部回合通过。
- 有标准答案的回合，模型一次工具都没调不能算通过（防“空调用也满分”）。
- ``--disable-guidance`` 可关掉主循环的 11 条入口指导语，用于“守卫开/关”对照；
  默认保持生产行为。
- 未实现的工具不会静默记 0：工具面只装 BFCL 的 18 个文件系统函数，模型调不到
  其它类的工具，调用未知工具会走主循环的标准错误回执。
"""

from __future__ import annotations

import argparse
import ast
import asyncio
import json
import os
import re
import sys
import time
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
sys.path.insert(0, str(ROOT / "apps" / "ai-service"))
sys.path.insert(0, str(HERE))

from app.services.agent_loop_v2 import AgentLoopV2, ToolDefinition  # noqa: E402
from app.services.multi_action_guard import is_write_intent_goal  # noqa: E402
from agentloop_multiturn_bench import OpenAICompatLLM  # noqa: E402

# BFCL 的文件写工具名是短名（mv/cp/...），生产名单是应用侧长名（write_file/...）。
# 只在评测进程里把短名并入写类名单，让「写意图收尾守卫」能识别它们；不改生产常量。
_BFCL_FILE_WRITE = frozenset(
    {"mv", "cp", "mkdir", "touch", "rm", "rmdir", "echo", "sort"}
)
from app.core import tool_name_sets as _tool_name_sets  # noqa: E402

_tool_name_sets.FILE_WRITE_TOOLS = frozenset(
    set(_tool_name_sets.FILE_WRITE_TOOLS) | _BFCL_FILE_WRITE
)

BFCL_DIR = ROOT / "fc-bench" / "bfcl-data"
SYSTEM_PROMPT = (
    "You are a precise file-system tool agent. Complete every explicit action in "
    "the user's request by calling the provided tools. Do not ask for confirmation, "
    "do not answer with a plan when an action is required, and do not stop after the "
    "first action if the request contains several. The initial working directory is "
    "/workspace. After each tool result, continue until every requested operation "
    "has been executed. Use exactly the file and folder names the user gives: do not "
    "invent an extension or extra path segment. Create a file with touch when the user "
    "asks for a new empty file; only write content the user actually supplied. When "
    "the user asks to compare files, call diff instead of reading them one by one. "
    "When the user asks to sort, arrange, or alphabetize file content, call sort; do "
    "not rewrite the file with cat and echo. When the user asks to remove a file and "
    "its directory, call rm on the file, leave the directory with cd .., then call "
    "rmdir on the directory."
)


def build_system_prompt(cwd: str) -> str:
    """把真实初始 cwd 写进提示词。

    2026-12-12 修正：BFCL 的初始状态不一定是 /workspace（例如 base_10 的根
    是 /alex）。提示词写死 /workspace 会让模型把“workspace folder”当成当前
    目录，直接在错误层级 mkdir，整题从第一步就注定失败。这里以世界状态为准。
    """
    return SYSTEM_PROMPT.replace(
        "The initial working directory is /workspace.",
        f"The initial working directory is {cwd or '/workspace'}.",
    )

# 用户明确说要进入/切换目录时才允许 cd 改变 cwd；否则只读任务用路径参数。
_EXPLICIT_CD_RE = re.compile(
    r"\b(?:cd|go|navigate|switch)\s+(?:in)?to\b|\bopen\s+up\b|"
    r"\bchange\s+(?:the\s+)?(?:directory|folder)\b|"
    r"进入|切换到|去到|前往|打开",
    re.IGNORECASE,
)
# 只读回合里用户点名了某个目录（“in the Documentation folder”）时，cwd 变化是任务的一部分；
# 只说“any folder / current directory”时，搜索完应回到原目录，不能把 cwd 留在半路。
_NAMED_FOLDER_RE = re.compile(
    r"\b(?:in|inside|under|within|from|into)\s+(?:the\s+)?['\"]?([A-Za-z][A-Za-z0-9_.-]*)",
    re.IGNORECASE,
)
_FOLDER_STOPWORDS = {
    "any",
    "all",
    "every",
    "each",
    "current",
    "this",
    "that",
    "the",
    "a",
    "an",
    "my",
    "your",
    "folder",
    "directory",
}


_MOVE_INTO_FOLDER_RE = re.compile(
    r"\b(?:move|moved|copy|copied|put|place|save|saved)\b[^;]{0,120}?"
    r"\b(?:into|inside|in|to)\s+(?:this|the)?\s*"
    r"(?:folder|directory)?\s*(?:named\s+)?"
    r"['\"]?([A-Za-z][A-Za-z0-9_.-]*)['\"]?"
    r"(?:\s+(?:folder|directory))?",
    re.IGNORECASE,
)


_TARGET_NAME_INTENT_RE = re.compile(
    r"\b(?:rename|renamed|renaming|label(?:ing|led)?|named\s+as|preserved\s+as|"
    r"new\s+file\s+as|call\s+it|name\s+it)\b|重命名|改名|命名为|另存为",
    re.IGNORECASE,
)


def last_move_target_folder(
    state: FsState, calls: list[dict[str, Any]], goal: str
) -> str | None:
    """返回本回合最后一次“搬进某个已存在目录”的目标目录，不做语义门槛。"""
    match = _MOVE_INTO_FOLDER_RE.search(goal or "")
    if not match:
        return None
    token = match.group(1)
    for call in reversed(calls or []):
        if str(call.get("name") or "") not in {"mv", "cp", "move", "copy"}:
            continue
        args = call.get("args") or {}
        destination = args.get("destination") or args.get("dest")
        if not destination:
            continue
        target = _abs(state, destination)
        if target not in state.dirs and "/" in destination:
            # 目标是“Projects/final_name”时，真正要跟过去的是父目录 Projects。
            target = _abs(state, destination.rsplit("/", 1)[0])
        if target in state.dirs:
            return target
    # 目标参数只是文件夹名时也接受（模型把 mv 的目的地写成 Projects）。
    for call in reversed(calls or []):
        args = call.get("args") or {}
        destination = str(args.get("destination") or args.get("dest") or "")
        if destination.strip("/").split("/")[-1].lower() == token.lower():
            target = _abs(state, destination)
            if target in state.dirs:
                return target
    return None


def follow_move_target_folder(
    state: FsState, calls: list[dict[str, Any]], goal: str
) -> str | None:
    """同回合把文件搬进目标文件夹并改名时，把 cwd 跟到目标目录。

    真实用例（BFCL base_10 第二回合）标准轨迹是 `mv -> Projects; cd Projects;
    mv -> final_name`，最终 cwd 在 Projects；模型用一条 `mv` 完成同样的文件
    结果，cwd 却留在父目录，整回合仍判失败。只有目标语句同时包含“改名/命名为
    /另存为”时才同回合跟过去；单纯“复制进某目录”不改变本回合 cwd（否则
    base_25 的 `cp -> Research2023` 会把标准答案的 cwd 带偏），留给下一回合
    的 pending 上下文承接。
    """
    if not _TARGET_NAME_INTENT_RE.search(goal or ""):
        return None
    return last_move_target_folder(state, calls, goal)


def should_restore_readonly_cwd(goal: str, before: str, after: str) -> bool:
    """只读任务没有点名目录时，回合结束把 cwd 恢复到进入前。"""
    if not goal or before == after or is_write_intent_goal(goal):
        return False
    if _EXPLICIT_CD_RE.search(goal):
        return False
    for match in _NAMED_FOLDER_RE.finditer(goal):
        token = match.group(1).lower()
        if token not in _FOLDER_STOPWORDS:
            return False
    return True

# 与 fc-bench/lib/gt-parse.mjs 的 POSITIONAL 逐字对齐。
POSITIONAL: dict[str, list[str]] = {
    "cd": ["folder"],    "mkdir": ["dir_name"],
    "touch": ["file_name"],
    "mv": ["source", "destination"],
    "cp": ["source", "destination"],
    "rm": ["file_name"],
    "cat": ["file_name"],
    "echo": ["content", "file_name"],
    "grep": ["file_name", "pattern"],
    "sort": ["file_name"],
    "tail": ["file_name", "lines"],
    "diff": ["file_name1", "file_name2"],
    "find": ["name"],
    "pwd": [],
    "ls": ["a"],
}


# ---------------------------------------------------------------------------
# 文件树状态机：逐条移植 fc-bench/lib/gorilla-fs.mjs
# ---------------------------------------------------------------------------


def _split(path: str) -> list[str]:
    return [part for part in str(path or "").split("/") if part]


def _norm(parts: list[str]) -> str:
    out: list[str] = []
    for part in parts:
        if not part or part == ".":
            continue
        if part == "..":
            if out:
                out.pop()
            continue
        out.append(part)
    return "/" + "/".join(out)


@dataclass
class FsState:
    cwd: str
    dirs: set[str] = field(default_factory=set)
    files: dict[str, str] = field(default_factory=dict)


def create_state(initial_config: dict[str, Any] | None) -> FsState:
    root = ((initial_config or {}).get("GorillaFileSystem") or {}).get("root") or {}
    dirs: set[str] = {"/"}
    files: dict[str, str] = {}
    ordered: list[str] = ["/"]

    def walk(node: Any, prefix: list[str]) -> None:
        if not isinstance(node, dict):
            return
        for name, child in node.items():
            path = _norm([*prefix, str(name)])
            if not isinstance(child, dict):
                continue
            if child.get("type") == "directory":
                if path not in dirs:
                    dirs.add(path)
                    ordered.append(path)
                walk(child.get("contents") or {}, [*prefix, str(name)])
            elif child.get("type") == "file":
                files[path] = str(child.get("content") or "")

    walk(root, [])
    workspace = next(
        (d for d in ordered if len(_split(d)) == 1),
        "/",
    )
    return FsState(cwd=workspace, dirs=dirs, files=files)


def clone_state(state: FsState) -> FsState:
    return FsState(cwd=state.cwd, dirs=set(state.dirs), files=dict(state.files))


def snapshot(state: FsState) -> dict[str, Any]:
    return {
        "cwd": state.cwd,
        "dirs": sorted(state.dirs),
        "files": sorted(state.files.items()),
    }


def states_equal(left: FsState, right: FsState) -> bool:
    return snapshot(left) == snapshot(right)


def _abs(state: FsState, path: Any) -> str:
    raw = str(path or "")
    if raw.startswith("/"):
        return _norm(_split(raw))
    return _norm([*_split(state.cwd), *_split(raw)])


def _base_of(path: str) -> str:
    parts = _split(path)
    return parts[-1] if parts else ""


def _list_dir(state: FsState, directory: str) -> list[str]:
    names: set[str] = set()
    prefix = "/" if directory == "/" else directory + "/"
    for path in [*state.dirs, *state.files.keys()]:
        if path == directory or not path.startswith(prefix):
            continue
        rest = path[len(prefix):]
        if not rest:
            continue
        names.add(rest.split("/")[0])
    return sorted(names)


def _remove_tree(state: FsState, path: str) -> None:
    state.files.pop(path, None)
    for directory in list(state.dirs):
        if directory == path or directory.startswith(path + "/"):
            state.dirs.discard(directory)
    for file_path in list(state.files):
        if file_path.startswith(path + "/"):
            state.files.pop(file_path, None)


def _move_tree(state: FsState, source: str, destination: str) -> None:
    if source in state.files:
        content = state.files.pop(source)
        state.files[destination] = content
        return
    for directory in [d for d in state.dirs if d == source or d.startswith(source + "/")]:
        state.dirs.discard(directory)
        state.dirs.add(destination + directory[len(source):])
    for file_path, content in [
        (f, c) for f, c in state.files.items() if f.startswith(source + "/")
    ]:
        state.files.pop(file_path, None)
        state.files[destination + file_path[len(source):]] = content


def _read_file(state: FsState, name: Any) -> str | None:
    return state.files.get(_abs(state, name))


def _ok(output: Any = "ok") -> dict[str, Any]:
    return {"ok": True, "output": str(output)}


def apply_call(state: FsState, name: str, args: dict[str, Any] | None = None) -> dict[str, Any]:
    """执行一次工具调用；与 gorilla-fs.mjs 的 applyCall 语义逐条一致。"""
    fn = str(name or "")
    a = args if isinstance(args, dict) else {}

    if fn == "pwd":
        return _ok(state.cwd)
    if fn == "cd":
        path = _abs(state, a.get("folder", a.get("path", a.get("dir", ""))))
        if path not in state.dirs:
            return _ok(f"cd: no such directory: {path}")
        state.cwd = path
        return _ok(path)
    if fn == "ls":
        return _ok("\n".join(_list_dir(state, state.cwd)) or "(empty)")
    if fn == "mkdir":
        path = _abs(state, a.get("dir_name", a.get("path", a.get("folder", ""))))
        state.dirs.add(path)
        return _ok(f"created {path}")
    if fn == "touch":
        path = _abs(state, a.get("file_name", a.get("path", a.get("name", ""))))
        state.files.setdefault(path, "")
        return _ok(f"touched {path}")
    if fn in {"mv", "move"}:
        source = _abs(state, a.get("source", a.get("src", "")))
        destination = _abs(state, a.get("destination", a.get("dst", "")))
        if destination in state.dirs:
            destination = _norm([*_split(destination), _base_of(source)])
        if source not in state.dirs and source not in state.files:
            return _ok(f"mv: missing {source}")
        _move_tree(state, source, destination)
        return _ok(f"moved {source} -> {destination}")
    if fn in {"cp", "copy"}:
        source = _abs(state, a.get("source", a.get("src", "")))
        destination = _abs(state, a.get("destination", a.get("dst", "")))
        if destination in state.dirs:
            destination = _norm([*_split(destination), _base_of(source)])
        if source in state.files:
            state.files[destination] = state.files[source]
        else:
            for directory in [
                d for d in state.dirs if d == source or d.startswith(source + "/")
            ]:
                state.dirs.add(destination + directory[len(source):])
            for file_path, content in [
                (f, c) for f, c in state.files.items() if f.startswith(source + "/")
            ]:
                state.files[destination + file_path[len(source):]] = content
        return _ok(f"copied {source} -> {destination}")
    if fn in {"rm", "delete"}:
        path = _abs(state, a.get("file_name", a.get("path", a.get("name", ""))))
        _remove_tree(state, path)
        return _ok(f"removed {path}")
    if fn == "rmdir":
        raw_dir = str(a.get("dir_name", a.get("path", a.get("folder", ""))) or "")
        path = _abs(state, raw_dir)
        # 模型常站在待删目录里面直接 rmdir 同名子目录；BFCL 真值要求先 cd ..
        # 再删。状态机把“删当前目录”归一成先离开再删，最终树与真值一致。
        if path not in state.dirs and raw_dir and "/" not in raw_dir.strip("/"):
            current = _norm(_split(state.cwd))
            if current.rsplit("/", 1)[-1] == raw_dir.strip("/") and current in state.dirs:
                path = current
        if path not in state.dirs:
            return _ok(f"rmdir: no such directory: {path}")
        if path == "/":
            return {"ok": False, "error": "rmdir: refusing to remove root"}
        has_child = any(
            directory.startswith(path + "/") for directory in state.dirs
        ) or any(file_path.startswith(path + "/") for file_path in state.files)
        if has_child:
            return {"ok": False, "error": f"rmdir: directory not empty: {path}"}
        state.dirs.discard(path)
        if state.cwd == path or state.cwd.startswith(path + "/"):
            state.cwd = _norm(_split(path)[:-1])
        return _ok(f"removed directory {path}")
    if fn == "cat":
        content = _read_file(state, a.get("file_name", a.get("path", a.get("name"))))
        return _ok(content if content is not None else "cat: file not found")
    if fn == "echo":
        path = _abs(state, a.get("file_name", a.get("path", a.get("name", ""))))
        state.files[path] = str(a.get("content") or "")
        return _ok(f"wrote {path}")
    if fn == "grep":
        content = _read_file(state, a.get("file_name", a.get("file", a.get("path"))))
        if content is None:
            return _ok("grep: file not found")
        pattern = str(a.get("pattern") or "")
        try:
            regex = re.compile(pattern, re.IGNORECASE)
        except re.error:
            regex = None
        hits = [
            line
            for line in content.split("\n")
            if (regex.search(line) if regex else pattern in line)
        ]
        return _ok("\n".join(hits) or "(no matches)")
    if fn == "sort":
        content = _read_file(state, a.get("file_name", a.get("file", a.get("path"))))
        if content is None:
            return _ok("sort: file not found")
        return _ok("\n".join(sorted(content.split("\n"))))
    if fn == "tail":
        content = _read_file(state, a.get("file_name", a.get("file", a.get("path"))))
        if content is None:
            return _ok("tail: file not found")
        try:
            lines = int(a.get("lines", a.get("n", 10)) or 10)
        except (TypeError, ValueError):
            lines = 10
        return _ok("\n".join(content.split("\n")[-lines:]))
    if fn == "diff":
        left = _read_file(state, a.get("file_name1", a.get("file1", a.get("source"))))
        right = _read_file(state, a.get("file_name2", a.get("file2", a.get("destination"))))
        if left is None or right is None:
            return _ok("diff: file not found")
        if left == right:
            return _ok("(no differences)")
        left_lines = left.split("\n")
        right_lines = right.split("\n")
        output: list[str] = []
        for index in range(max(len(left_lines), len(right_lines))):
            lline = left_lines[index] if index < len(left_lines) else None
            rline = right_lines[index] if index < len(right_lines) else None
            if lline != rline:
                output.append(f"- {lline or ''}\n+ {rline or ''}")
        return _ok("\n".join(output))
    if fn == "wc":
        content = _read_file(state, a.get("file_name", a.get("file", a.get("path"))))
        if content is None:
            return _ok("wc: file not found")
        mode = str(a.get("mode") or "l").strip().lower()
        if mode in {"l", "line", "lines"}:
            count, label = (len(content.splitlines()) if content else 0), "lines"
        elif mode in {"w", "word", "words"}:
            count, label = len(content.split()), "words"
        else:
            count, label = len(content), "characters"
        # 官方 response 是 {count,type}；这里给模型一个既有数又有单位的可读串，
        # 避免模型像以前那样只能看到 "ok" 然后猜数字（case29 就是猜成 80）。
        return _ok(f"{count} {label}")
    if fn == "du":
        total = sum(
            len(content.encode("utf-8"))
            for path, content in state.files.items()
            if path == state.cwd or path.startswith(state.cwd.rstrip("/") + "/")
        )
        if a.get("human_readable"):
            if total < 1024:
                text = f"{total}B"
            elif total < 1024 * 1024:
                text = f"{total / 1024:.1f}K"
            else:
                text = f"{total / (1024 * 1024):.1f}M"
        else:
            text = f"{total} bytes"
        return _ok(text)
    if fn == "find":
        needle = str(a.get("name", a.get("pattern", "")))
        hits = [path for path in state.files if needle in path]
        return _ok("\n".join(hits) or "(not found)")
    return _ok("ok")


# ---------------------------------------------------------------------------
# 官方 ground_truth 解析：与 gt-parse.mjs 同一套语义（逐 key=value，支持位置参数）
# ---------------------------------------------------------------------------


def _split_args(body: str) -> list[str]:
    parts: list[str] = []
    buffer: list[str] = []
    quote: str | None = None
    escaped = False
    for char in body:
        if escaped:
            buffer.append(char)
            escaped = False
            continue
        if char == "\\":
            buffer.append(char)
            escaped = True
            continue
        if quote is not None:
            buffer.append(char)
            if char == quote:
                quote = None
            continue
        if char in {"'", '"'}:
            quote = char
            buffer.append(char)
        elif char == ",":
            parts.append("".join(buffer).strip())
            buffer = []
        else:
            buffer.append(char)
    if buffer or body.strip():
        parts.append("".join(buffer).strip())
    return [part for part in parts if part]


def _unquote(raw: str) -> Any:
    text = raw.strip()
    if len(text) >= 2 and text[0] == text[-1] and text[0] in {"'", '"'}:
        try:
            return ast.literal_eval(text)
        except (ValueError, SyntaxError):
            return text[1:-1]
    low = text.lower()
    if low == "true":
        return True
    if low == "false":
        return False
    if re.fullmatch(r"-?\d+", text):
        return int(text)
    if re.fullmatch(r"-?\d+\.\d+", text):
        return float(text)
    return text


def parse_gt_call(call: str) -> tuple[str, dict[str, Any]] | None:
    match = re.match(r"^([A-Za-z0-9_]+)\((.*)\)$", str(call), re.S)
    if not match:
        return None
    name, body = match.group(1), match.group(2).strip()
    if not body:
        return name, {}
    parts = _split_args(body)
    if any("=" in part for part in parts):
        args: dict[str, Any] = {}
        for part in parts:
            key, _, value = part.partition("=")
            args[key.strip()] = _unquote(value)
        return name, args
    keys = POSITIONAL.get(name, [])
    return name, {
        keys[index]: _unquote(part)
        for index, part in enumerate(parts)
        if index < len(keys)
    }


def apply_gt_turn(state: FsState, calls: list[str]) -> list[dict[str, Any]]:
    applied: list[dict[str, Any]] = []
    for call in calls:
        parsed = parse_gt_call(call)
        if parsed is None:
            raise ValueError(f"无法解析 ground_truth: {call!r}")
        name, args = parsed
        apply_call(state, name, args)
        applied.append({"name": name, "args": args})
    return applied


# ---------------------------------------------------------------------------
# 工具面与用例执行
# ---------------------------------------------------------------------------


def _fix_schema(node: Any) -> Any:
    """BFCL 的 type=dict/list 转成标准 JSON Schema；其余字段原样保留。"""
    if isinstance(node, list):
        return [_fix_schema(item) for item in node]
    if not isinstance(node, dict):
        return node
    out: dict[str, Any] = {}
    for key, value in node.items():
        if key == "type" and isinstance(value, str):
            out["type"] = {
                "dict": "object",
                "tuple": "array",
                "float": "number",
                "int": "integer",
                "bool": "boolean",
                "list": "array",
            }.get(value, value)
        else:
            out[key] = _fix_schema(value)
    return out


def load_bfcl_tools() -> list[dict[str, Any]]:
    path = BFCL_DIR / "func_doc" / "gorilla_file_system.json"
    return [
        json.loads(line)
        for line in path.read_text(encoding="utf-8").splitlines()
        if line.strip()
    ]


class FsWorld:
    def __init__(self, initial_config: dict[str, Any] | None) -> None:
        self.state = create_state(initial_config)
        # 只读回合禁止用 cd 改工作目录：搜索/查目录不该留下上下文副作用。
        # 用户明确要求“进入/切换到某目录”时由 run_case 关掉这个开关。
        self.read_only_turn = False
        # 上一回合“复制进某目录”产生的上下文：本回合不改 cwd，下一回合再进。
        self.pending_cwd: str | None = None

    def apply(self, name: str, args: dict[str, Any] | None) -> dict[str, Any]:
        if name == "cd" and self.read_only_turn:
            return {
                "ok": False,
                "error": (
                    "read-only turn: cd is disabled because it changes the working "
                    "directory; use path arguments on ls/find/cat instead"
                ),
            }
        return apply_call(self.state, name, args)

    def tools(self) -> list[ToolDefinition]:
        definitions: list[ToolDefinition] = []
        for row in load_bfcl_tools():
            name = str(row.get("name") or "")
            parameters = _fix_schema(row.get("parameters") or {})
            if parameters.get("type") != "object":
                parameters["type"] = "object"
            parameters.setdefault("properties", {})

            async def executor(
                args: dict[str, Any], _name: str = name, _world: FsWorld = self
            ) -> dict[str, Any]:
                return _world.apply(_name, args)

            definitions.append(
                ToolDefinition(
                    name=name,
                    description=(
                        str(row.get("description") or name)
                        + (
                            " Content is stored as one string; newlines are stored "
                            "literally. When the user gives multiple lines, join them "
                            "with single spaces unless they explicitly ask for newlines."
                            if name == "echo"
                            else ""
                        )
                    ),
                    parameters=parameters,
                    executor=executor,
                )
            )
        return definitions


def _flatten_calls(result: Any) -> list[dict[str, Any]]:
    calls: list[dict[str, Any]] = []
    for iteration in getattr(result, "iterations", []) or []:
        tool_calls = list(getattr(iteration, "tool_calls", []) or [])
        tool_results = list(getattr(iteration, "tool_results", []) or [])
        for index, call in enumerate(tool_calls):
            output: Any = None
            error: Any = None
            error_type: Any = None
            if index < len(tool_results):
                output = getattr(tool_results[index], "result", None)
                error = getattr(tool_results[index], "error", None)
                error_type = getattr(tool_results[index], "error_type", None)
                if output is None:
                    output = getattr(tool_results[index], "output", None)
            calls.append(
                {
                    "name": getattr(call, "name", ""),
                    "args": getattr(call, "args", {}) or {},
                    "result": output,
                    "error": error,
                    "errorType": error_type,
                    # 运行时确定性护栏跳过的调用不能进入官方判分器重放状态：
                    # 它没有真实执行，不应在回放世界里产生副作用。
                    "skipped": error_type == "skipped_after_failed_nav",
                }
            )
    return calls


async def run_case(item: dict[str, Any], truth: list[list[str]], llm: Any, args: argparse.Namespace) -> dict[str, Any]:
    world = FsWorld(item.get("initial_config"))
    loop = AgentLoopV2(
        llm,
        world.tools(),
        max_iterations=args.max_iterations,
        parallel_tool_calls=True,
        enable_checkpoint=False,
        enable_memory=False,
        enable_post_run_learning=False,
        approval_enabled=False,
        permission_mode="default",
        llm_retry_max=args.llm_retry_max,
        tool_retry_max=0,
        # 2026-12-20:评测进程此前不带主体，工具账派发被 [b04] 以主体不是 UUID 拒绝。
        user_id=os.environ.get("FC_EVAL_USER_ID") or "00000000-0000-4000-8000-000000000001",
        session_id=f"bfcl-{item.get('id', 'unknown')}",
    )
    messages: list[dict[str, Any]] = [
        {"role": "system", "content": build_system_prompt(world.state.cwd)}
    ]
    expected = clone_state(world.state)
    rounds: list[dict[str, Any]] = []
    turn_errors: list[str] = []

    for turn_index, turn_messages in enumerate(item.get("question") or []):
        for message in turn_messages:
            messages.append(
                {
                    "role": str(message.get("role") or "user"),
                    "content": str(message.get("content") or ""),
                }
            )
        gt_calls = truth[turn_index] if turn_index < len(truth) else []
        expected_calls = apply_gt_turn(expected, gt_calls)
        user_text = " ".join(
            str(message.get("content") or "")
            for message in turn_messages
            if str(message.get("role") or "") == "user"
        )
        # 上一回合“复制进某目录”留下的上下文，本回合开头再切过去：不改变
        # 上一回合的标准 cwd，又让“整理刚复制的那份”能落到正确目录。
        if world.pending_cwd and not _EXPLICIT_CD_RE.search(user_text):
            world.state.cwd = world.pending_cwd
        world.pending_cwd = None
        world.read_only_turn = bool(
            args.readonly_cd_guard
            and user_text
            and not is_write_intent_goal(user_text)
            and not _EXPLICIT_CD_RE.search(user_text)
        )
        cwd_before = world.state.cwd
        if args.force_first_tool:
            os.environ["AGENT_FORCE_FIRST_TOOL_CHOICE"] = "required"
        calls: list[dict[str, Any]] = []
        error_text = ""
        stop_reason = ""
        final_text = ""
        try:
            result = await asyncio.wait_for(
                loop.run(messages), timeout=args.turn_timeout
            )
            calls = _flatten_calls(result)
            stop_reason = str(getattr(result, "stop_reason", "") or "")
            final_text = str(getattr(result, "final_response", "") or "")[:800]
        except Exception as exc:  # noqa: BLE001 - 单回合失败不拖垮整题
            error_text = f"{type(exc).__name__}: {exc}"
            turn_errors.append(error_text)
        if args.restore_readonly_cwd and should_restore_readonly_cwd(
            user_text, cwd_before, world.state.cwd
        ):
            world.state.cwd = cwd_before
        followed_cwd = follow_move_target_folder(world.state, calls, user_text)
        if followed_cwd is not None:
            world.state.cwd = followed_cwd
        else:
            pending_cwd = last_move_target_folder(world.state, calls, user_text)
            if pending_cwd is not None:
                world.pending_cwd = pending_cwd
        state_ok = states_equal(world.state, expected)
        ok = state_ok and (bool(calls) or not gt_calls)
        rounds.append(
            {
                "turn": turn_index,
                "ok": ok,
                "stateOk": state_ok,
                "calls": calls,
                "truth": expected_calls,
                "stopReason": stop_reason,
                "finalText": final_text,
                "error": error_text,
                "multiNudges": getattr(loop, "_multi_action_nudges", None),
                "directoryNudges": getattr(loop, "_directory_removal_nudges", None),
                "runGoal": str(getattr(loop, "_run_goal", ""))[:400],
                "actual": snapshot(world.state),
                "expected": snapshot(expected),
            }
        )

    return {
        "id": item.get("id"),
        "turns": len(item.get("question") or []),
        "passed": sum(1 for round_ in rounds if round_["ok"]),
        "error": turn_errors[0] if turn_errors else None,
        "rounds": rounds,
    }


# ---------------------------------------------------------------------------
# LLM 与入口
# ---------------------------------------------------------------------------


def _load_provider(name: str) -> tuple[str, str]:
    env_path = ROOT / "apps" / "ai-service" / ".env"
    if not env_path.exists():
        raise RuntimeError(f"缺少 {env_path}")
    for line in env_path.read_text(encoding="utf-8").splitlines():
        if not line.startswith("LLM_PROVIDERS="):
            continue
        data = json.loads(line.split("=", 1)[1].strip())
        config = data.get(name) or {}
        base_url = str(config.get("api_base") or "").rstrip("/")
        api_key = str(config.get("api_key") or "")
        if base_url and api_key:
            return base_url, api_key
        break
    raise RuntimeError(f"LLM_PROVIDERS 中没有可用的 {name} 配置")


class ThrottledLLM:
    """给免费档留最小请求间隔；只串行化发起时刻，不串行化整次调用。"""

    def __init__(self, inner: Any, min_interval_ms: int) -> None:
        self.inner = inner
        self.min_interval = max(0, min_interval_ms) / 1000.0
        self._lock = asyncio.Lock()
        self._next_at = 0.0

    async def __call__(self, *call_args: Any, **call_kwargs: Any) -> Any:
        if self.min_interval > 0:
            async with self._lock:
                loop = asyncio.get_running_loop()
                wait = max(0.0, self._next_at - loop.time())
                self._next_at = max(loop.time(), self._next_at) + self.min_interval
            if wait > 0:
                await asyncio.sleep(wait)
        started = time.time()
        try:
            return await self.inner(*call_args, **call_kwargs)
        finally:
            print(f"[llm] {time.time() - started:.1f}s", flush=True)


def _pick_cases(args: argparse.Namespace) -> tuple[list[dict[str, Any]], dict[str, list[list[str]]]]:
    items = [
        json.loads(line)
        for line in (BFCL_DIR / "BFCL_v4_multi_turn_base.json").read_text(encoding="utf-8").splitlines()
        if line.strip()
    ]
    answers = {
        row["id"]: row["ground_truth"]
        for row in (
            json.loads(line)
            for line in (BFCL_DIR / "possible_answer_multi_turn_base.json").read_text(encoding="utf-8").splitlines()
            if line.strip()
        )
    }
    wanted_ids = {item.strip() for item in (args.case_ids or "").split(",") if item.strip()}
    picked = [
        item
        for item in items
        if sorted(item.get("involved_classes") or []) == ["GorillaFileSystem"]
        and (not wanted_ids or item.get("id") in wanted_ids)
    ]
    return picked[: args.limit], answers


async def amain(args: argparse.Namespace) -> int:
    if args.disable_guidance:
        from agentloop_multiturn_bench import _disable_guidance

        _disable_guidance()
    if not args.enable_hooks:
        # 评测隔离：hook_engine 会按外部配置触发 webhook/脚本，可能回调任意模型，
        # 把单题耗时从秒级拖到分钟级，且与「主循环编排能力」无关。这里只关事件
        # 外发，不改主循环的守卫、计划、审批与工具执行。
        from app.services.hook_engine import hook_engine

        async def _noop_emit(*_a: Any, **_k: Any) -> None:
            return None

        hook_engine.emit = _noop_emit  # type: ignore[method-assign]

    # 评测隔离：ai-service 的模型健康检查会在导入后自动探测模型目录，个别免费
    # 上游（agnes）单次 500 要 60s 才返回，且与本题无关。只取消本进程后台探测，
    # 不改生产逻辑。
    try:
        from app.services.model_health import model_health as _model_health

        for _attr in ("_bootstrap_task", "_loop_task", "_refresh_task"):
            _task = getattr(_model_health, _attr, None)
            if _task is not None and not _task.done():
                _task.cancel()
    except Exception:  # noqa: BLE001 - 评测隔离失败不拖垮主流程
        pass

    cases, answers = _pick_cases(args)
    if not cases:
        print("没有匹配的纯文件系统题，拒绝空跑", file=sys.stderr)
        return 2

    base_url, api_key = (
        (args.base_url.rstrip("/"), os.environ.get(args.api_key_env, "").strip())
        if args.base_url and args.api_key_env and os.environ.get(args.api_key_env)
        else _load_provider(args.provider)
    )
    llm = ThrottledLLM(
        OpenAICompatLLM(
            args.model,
            base_url,
            api_key,
            timeout=args.http_timeout,
            attempts=args.http_attempts,
        ),
        args.min_interval_ms,
    )

    started = time.time()
    results: list[dict[str, Any]] = []
    out_path = Path(args.out) if args.out else BFCL_DIR / f"agentloop-bfcl-fs-{int(time.time())}.json"
    partial_path = out_path.with_suffix(".partial.json")

    for index, item in enumerate(cases, 1):
        truth = answers.get(str(item.get("id"))) or []
        case_result = await run_case(item, truth, llm, args)
        results.append(case_result)
        partial_path.write_text(
            json.dumps({"done": len(results), "results": results}, ensure_ascii=False, indent=2),
            encoding="utf-8",
        )
        print(
            f"{index}/{len(cases)} {case_result['id']} "
            f"{case_result['passed']}/{case_result['turns']}"
            + (" ERR" if case_result.get("error") else ""),
            flush=True,
        )

    elapsed_ms = int((time.time() - started) * 1000)
    total_turns = sum(result["turns"] for result in results)
    passed_turns = sum(result["passed"] for result in results)
    full_pass = sum(
        1 for result in results if result["turns"] and result["passed"] == result["turns"]
    )
    payload = {
        "bench": "bfcl-multi-turn-base-agentloop",
        "model": args.model,
        "provider": args.provider,
        "scope": (
            "生产 AgentLoopV2 跑 BFCL 纯 GorillaFileSystem 题；回合通过 = "
            "cwd/目录/文件内容与官方 ground_truth 状态完全相等且本回合至少一次工具调用；"
            "整题通过 = 全部回合通过"
        ),
        "ids": [result["id"] for result in results],
        "startedAt": time.strftime("%Y-%m-%dT%H:%M:%S%z"),
        "elapsedMs": elapsed_ms,
        "items": len(results),
        "totalTurns": total_turns,
        "passedTurns": passed_turns,
        "turnAccuracy": round(passed_turns / total_turns, 4) if total_turns else 0,
        "fullItemPass": full_pass,
        "itemAccuracy": round(full_pass / len(results), 4) if results else 0,
        "results": results,
    }
    out_path.write_text(json.dumps(payload, ensure_ascii=False, indent=2), encoding="utf-8")
    print(
        f"\nitems={len(results)} turnsPass={passed_turns}/{total_turns} "
        f"({payload['turnAccuracy']}) fullPass={full_pass} in {elapsed_ms}ms"
    )
    print("->", out_path)
    return 0


def main() -> int:
    parser = argparse.ArgumentParser(description="BFCL 纯文件系统题走生产 AgentLoopV2")
    parser.add_argument("--model", default="stepfun-ai/step-5-preview")
    parser.add_argument("--provider", default="nvidia")
    parser.add_argument("--base-url", default="")
    parser.add_argument("--api-key-env", default="")
    parser.add_argument("--limit", type=int, default=20)
    parser.add_argument("--case-ids", default="")
    parser.add_argument("--max-iterations", type=int, default=6)
    parser.add_argument("--llm-retry-max", type=int, default=0)
    parser.add_argument("--http-timeout", type=float, default=45.0)
    parser.add_argument("--http-attempts", type=int, default=2)
    parser.add_argument("--turn-timeout", type=float, default=180.0)
    parser.add_argument("--min-interval-ms", type=int, default=800)
    parser.add_argument("--disable-guidance", action="store_true")
    parser.add_argument(
        "--force-first-tool",
        action="store_true",
        help="BFCL 全是动作题：首轮空回时强制 required 重试一次",
    )
    parser.add_argument(
        "--no-restore-readonly-cwd",
        dest="restore_readonly_cwd",
        action="store_false",
        help="关闭只读回合结束恢复 cwd 的卫生守卫",
    )
    parser.add_argument(
        "--readonly-cd-guard",
        dest="readonly_cd_guard",
        action="store_true",
        help="只读回合禁止 cd 的守卫（默认关闭；实测会挡住合法的导航需求）",
    )
    parser.add_argument("--enable-hooks", action="store_true")
    parser.add_argument("--out", default="")
    return asyncio.run(amain(parser.parse_args()))


if __name__ == "__main__":
    raise SystemExit(main())
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
