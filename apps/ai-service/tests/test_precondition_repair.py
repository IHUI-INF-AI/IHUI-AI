# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""前置条件修复提示单测（2026-12-13）。

战场：BFCL 多轮集 `startEngine` 报"Brake pedal needs to be pressed"、
`send_message` 报"Sender not logged in"，模型原地重试同一调用不补前置动作。
"""
from __future__ import annotations

from dataclasses import dataclass

from app.services.precondition_repair import (
    build_auto_list_probe,
    build_path_not_found_nudge,
    build_precondition_nudge,
    error_text_of,
    format_auto_list_observation,
)


@dataclass
class _TD:
    description: str
    parameters: dict | None = None


TOOLS = {
    "startEngine": _TD("Start the engine. Requires the brake pedal pressed and doors locked."),
    "pressBrakePedal": _TD("Press the brake pedal with a given pedal position."),
    "lockDoors": _TD("Lock or unlock the doors of the car."),
    "send_message": _TD("Send a message to a recipient."),
    "authenticate_travel": _TD("Log in to the travel platform before searching trips."),
    "search_trips": _TD("Search available trips by origin and destination."),
}


def test_brake_error_suggests_press_brake_pedal() -> None:
    note, keys = build_precondition_nudge(
        [("startEngine", "Brake pedal needs to be pressed before starting")],
        TOOLS,
        already=set(),
    )
    assert note
    assert "pressBrakePedal" in note
    assert "不要原地重复" in note
    assert len(keys) == 1


def test_login_error_suggests_authentication() -> None:
    note, _ = build_precondition_nudge(
        [("send_message", "Sender not logged in")],
        TOOLS,
        already=set(),
    )
    assert note
    assert "authenticate_travel" in note


def test_same_error_only_nudges_once() -> None:
    note, keys = build_precondition_nudge(
        [("startEngine", "Brake pedal needs to be pressed")],
        TOOLS,
        already=set(),
    )
    again, _ = build_precondition_nudge(
        [("startEngine", "Brake pedal needs to be pressed")],
        TOOLS,
        already=set(keys),
    )
    assert note and again is None


def test_plain_error_without_precondition_cue_is_ignored() -> None:
    note, keys = build_precondition_nudge(
        [("search_trips", "internal server error 500")],
        TOOLS,
        already=set(),
    )
    assert note is None and keys == []


def test_error_text_from_official_output_string() -> None:
    assert (
        error_text_of({"ok": True, "output": '{"error": "Sender not logged in"}'})
        == "Sender not logged in"
    )
    assert error_text_of("plain text failure") == "plain text failure"
    assert error_text_of({"ok": True}) == ""


FS_TOOLS = {
    "cd": _TD("Change the current working directory to the given folder."),
    "ls": _TD("List the contents of the current directory."),
    "find": _TD("Find files or directories matching a name."),
    "mkdir": _TD("Create a new directory with the specified name."),
    "touch": _TD("Create a new file in the specified directory."),
}


def test_path_not_found_nudge_suggests_listing_before_creating() -> None:
    note, keys = build_path_not_found_nudge(
        [("cd", "cd: 'document': No such file or directory")],
        FS_TOOLS,
        already=set(),
    )
    assert note
    assert "立即调用 `ls`" in note or "立即调用 `find`" in note
    assert "不要先向用户提问" in note
    assert "不要凭猜测直接新建" in note
    assert "`mkdir`" not in note
    assert "`touch`" not in note
    assert len(keys) == 1


def test_path_not_found_same_error_only_once() -> None:
    note, keys = build_path_not_found_nudge(
        [("cd", "cd: 'document': No such file or directory")],
        FS_TOOLS,
        already=set(),
    )
    again, _ = build_path_not_found_nudge(
        [("cd", "cd: 'document': No such file or directory")],
        FS_TOOLS,
        already=set(keys),
    )
    assert note and again is None


def test_non_path_error_is_ignored() -> None:
    note, keys = build_path_not_found_nudge(
        [("send_message", "Sender not logged in")],
        FS_TOOLS,
        already=set(),
    )
    assert note is None and keys == []


def test_path_nudge_falls_back_without_list_tool() -> None:
    note, _ = build_path_not_found_nudge(
        [("touch", "文件不存在")],
        {"touch": FS_TOOLS["touch"], "mkdir": FS_TOOLS["mkdir"]},
        already=set(),
    )
    assert note
    assert "不要凭猜测直接新建" in note
    assert "`mkdir`" not in note


def test_auto_list_probe_builds_minimal_ls_args_and_dedupes() -> None:
    tools = {
        "cd": _TD("Change the current working directory."),
        "ls": _TD(
            "List the contents of the current directory.",
            {"type": "object", "properties": {"a": {"type": "boolean", "default": False}}, "required": []},
        ),
    }
    plan = build_auto_list_probe(
        [("cd", {"folder": "document"}, "cd: no such directory: /document")],
        tools,
        already=set(),
    )
    assert plan is not None
    list_tool, args, failed_tool, error, key = plan
    assert (list_tool, args, failed_tool) == ("ls", {}, "cd")
    assert "no such directory" in error and key[0] == "cd"
    again = build_auto_list_probe(
        [("cd", {"folder": "document"}, "cd: no such directory: /document")],
        tools,
        already={key},
    )
    assert again is None


def test_auto_list_probe_fills_required_path_with_current_directory() -> None:
    tools = {
        "read_file": _TD("Read a file."),
        "list_directory": _TD(
            "List directory contents.",
            {
                "type": "object",
                "properties": {"path": {"type": "string"}},
                "required": ["path"],
            },
        ),
    }
    plan = build_auto_list_probe(
        [("read_file", {"path": "docs/missing.md"}, "file not found")],
        tools,
        already=set(),
    )
    assert plan is not None
    assert plan[0] == "list_directory" and plan[1] == {"path": "."}


def test_auto_list_probe_skips_non_path_error_and_unsafe_required_schema() -> None:
    tools = {
        "send_message": _TD("Send a message."),
        "ls": _TD("List the contents of the current directory."),
    }
    assert build_auto_list_probe(
        [("send_message", {}, "Sender not logged in")], tools, already=set()
    ) is None
    weird = {
        "cd": _TD("Change directory."),
        "list_dir": _TD(
            "List directory.",
            {
                "type": "object",
                "properties": {"opaque": {"type": "object"}},
                "required": ["opaque"],
            },
        ),
    }
    assert build_auto_list_probe(
        [("cd", {"folder": "document"}, "No such file or directory")],
        weird,
        already=set(),
    ) is None


def test_format_auto_list_observation_only_accepts_real_success() -> None:
    note = format_auto_list_observation(
        "ls",
        "cd",
        "no such directory: /document",
        {"ok": True, "output": '{"current_directory_content": ["documents"]}'},
    )
    assert note
    assert "系统已自动执行 `ls`" in note and "documents" in note
    assert "不要再次调用 `ls`" in note
    assert format_auto_list_observation(
        "ls", "cd", "no such directory", {"ok": False, "error": "boom"}
    ) is None


async def test_agent_loop_injects_path_nudge_after_cd_failure() -> None:
    from app.services.agent_loop_v2 import AgentLoopV2, ToolDefinition

    seen_nudges: list[str] = []
    executed: list[str] = []

    async def cd_exec(args):
        executed.append(f"cd:{args.get('folder')}")
        return {"ok": True, "output": '{"error": "cd: \'document\': No such file or directory"}'}

    async def ls_exec(args):
        executed.append("ls")
        return {"ok": True, "output": '{"current_directory_content": ["documents"]}'}

    tools = [
        ToolDefinition(
            name="cd",
            description="Change the current working directory.",
            parameters={"type": "object", "properties": {"folder": {"type": "string"}}, "required": ["folder"]},
            executor=cd_exec,
        ),
        ToolDefinition(
            name="ls",
            description="List the contents of the current directory.",
            parameters={"type": "object", "properties": {}},
            executor=ls_exec,
        ),
    ]
    call_no = 0

    async def mock_llm(messages, tools, tool_choice=None):
        nonlocal call_no
        call_no += 1
        for msg in messages:
            content = str(msg.get("content") or "")
            if "报路径不存在" in content:
                seen_nudges.append(content)
        if call_no == 1:
            return {"content": "", "tool_calls": [{"id": "c1", "name": "cd", "args": {"folder": "document"}}]}
        return {"content": "已确认目录为 documents", "tool_calls": None}

    loop = AgentLoopV2(mock_llm, tools, max_iterations=5, approval_enabled=False, enable_checkpoint=False, enable_memory=False)
    result = await loop.run([{"role": "user", "content": "Go into document folder and create TeamNotes.txt"}])
    assert result.success is True
    assert seen_nudges and "系统已自动执行 `ls`" in seen_nudges[0]
    assert "documents" in seen_nudges[0]
    assert executed == ["cd:document", "ls"]


async def test_agent_loop_falls_back_to_nudge_when_auto_list_fails() -> None:
    from app.services.agent_loop_v2 import AgentLoopV2, ToolDefinition

    seen_auto_error: list[str] = []
    ls_calls = 0

    async def cd_exec(args):
        return {"ok": True, "output": '{"error": "cd: no such directory: /document"}'}

    async def ls_exec(args):
        nonlocal ls_calls
        ls_calls += 1
        if ls_calls == 1:
            raise RuntimeError("ls backend crash")
        return {"ok": True, "output": '{"current_directory_content": ["documents"]}'}

    tools = [
        ToolDefinition(
            name="cd",
            description="Change the current working directory.",
            parameters={"type": "object", "properties": {"folder": {"type": "string"}}, "required": ["folder"]},
            executor=cd_exec,
        ),
        ToolDefinition(
            name="ls",
            description="List the contents of the current directory.",
            parameters={"type": "object", "properties": {}},
            executor=ls_exec,
        ),
    ]
    call_no = 0

    async def mock_llm(messages, tools, tool_choice=None):
        nonlocal call_no
        call_no += 1
        for msg in messages:
            content = str(msg.get("content") or "")
            if "立即调用 `ls`" in content:
                seen_auto_error.append(content)
        if call_no == 1:
            return {"content": "", "tool_calls": [{"id": "c1", "name": "cd", "args": {"folder": "document"}}]}
        if call_no == 2:
            return {"content": "", "tool_calls": [{"id": "c2", "name": "ls", "args": {}}]}
        return {"content": "已确认目录为 documents", "tool_calls": None}

    loop = AgentLoopV2(mock_llm, tools, max_iterations=5, approval_enabled=False, enable_checkpoint=False, enable_memory=False)
    result = await loop.run([{"role": "user", "content": "Go into document folder"}])
    assert result.success is True
    assert seen_auto_error, "自动列目录失败后应退回提示模型调用 ls"
    assert ls_calls == 2  # 第一次自动探测失败 + 第二次模型真实调用


def test_cwd_dependency_short_circuit_predicate() -> None:
    from app.services.precondition_repair import (
        depends_on_cwd_tool,
        is_directory_navigation_tool,
    )

    assert is_directory_navigation_tool("cd")
    assert is_directory_navigation_tool("mcp__filesystem__change_directory")
    assert not is_directory_navigation_tool("touch")
    assert depends_on_cwd_tool("touch", {"file_name": "TeamNotes.txt"})
    assert depends_on_cwd_tool("ls", {})
    assert depends_on_cwd_tool("read_file", {"path": "docs/a.md"})
    assert not depends_on_cwd_tool("read_file", {"path": "/tmp/a.md"})
    assert not depends_on_cwd_tool("write_file", {"file_path": "C:/tmp/a.md"})
    assert not depends_on_cwd_tool("post_tweet", {"content": "hi"})
    assert not depends_on_cwd_tool("mv", {"src": "/a", "dst": "/b"})


async def test_parallel_batch_skips_touch_after_failed_cd() -> None:
    from app.services.agent_loop_v2 import AgentLoopV2, ToolDefinition

    executed: list[str] = []
    seen_nudges: list[str] = []

    async def cd_exec(args):
        folder = str(args.get("folder") or "")
        executed.append(f"cd:{folder}")
        if folder == "document":
            return {"ok": True, "output": '{"error": "cd: \'document\': No such file or directory"}'}
        return {"ok": True, "output": f"current directory: {folder}"}

    async def touch_exec(args):
        executed.append(f"touch:{args.get('file_name')}")
        return {"ok": True, "output": "File created."}

    async def ls_exec(args):
        executed.append("ls")
        return {"ok": True, "output": '{"current_directory_content": ["documents"]}'}

    tools = [
        ToolDefinition(
            name="cd",
            description="Change the current working directory.",
            parameters={"type": "object", "properties": {"folder": {"type": "string"}}, "required": ["folder"]},
            executor=cd_exec,
        ),
        ToolDefinition(
            name="touch",
            description="Create an empty file in the current directory.",
            parameters={"type": "object", "properties": {"file_name": {"type": "string"}}, "required": ["file_name"]},
            executor=touch_exec,
        ),
        ToolDefinition(
            name="ls",
            description="List the contents of the current directory.",
            parameters={"type": "object", "properties": {}},
            executor=ls_exec,
        ),
    ]
    call_no = 0
    batch1_tool_messages: list[str] = []

    async def mock_llm(messages, tools, tool_choice=None):
        nonlocal call_no
        call_no += 1
        for msg in messages:
            raw_message = str(msg)
            content = str(msg.get("content") or "")
            if "报路径不存在" in content:
                seen_nudges.append(content)
            if "未执行" in raw_message or "skipped_after_failed_nav" in raw_message:
                batch1_tool_messages.append(raw_message)
        if call_no == 1:
            return {
                "content": "",
                "tool_calls": [
                    {"id": "c1", "name": "cd", "args": {"folder": "document"}},
                    {"id": "c2", "name": "touch", "args": {"file_name": "TeamNotes.txt"}},
                ],
            }
        if call_no == 2:
            return {
                "content": "",
                "tool_calls": [
                    {"id": "c3", "name": "cd", "args": {"folder": "documents"}},
                    {"id": "c4", "name": "touch", "args": {"file_name": "TeamNotes.txt"}},
                ],
            }
        return {"content": "已进入 documents 并创建 TeamNotes.txt", "tool_calls": None}

    loop = AgentLoopV2(
        mock_llm,
        tools,
        max_iterations=6,
        parallel_tool_calls=True,
        approval_enabled=False,
        enable_checkpoint=False,
        enable_memory=False,
        enable_post_run_learning=False,
    )
    result = await loop.run([{"role": "user", "content": "Go into document folder and create TeamNotes.txt"}])
    assert result.success is True
    assert seen_nudges and "系统已自动执行 `ls`" in seen_nudges[0]
    assert executed == ["cd:document", "ls", "cd:documents", "touch:TeamNotes.txt"]
    assert batch1_tool_messages
    assert any("未执行" in text for text in batch1_tool_messages)


async def test_serial_batch_skips_relative_touch_after_failed_cd() -> None:
    from app.services.agent_loop_v2 import AgentLoopV2, ToolDefinition

    executed: list[str] = []

    async def cd_exec(args):
        folder = str(args.get("folder") or "")
        executed.append(f"cd:{folder}")
        if folder == "document":
            return {"ok": True, "output": '{"error": "cd: no such directory: /document"}'}
        return {"ok": True, "output": f"current directory: {folder}"}

    async def touch_exec(args):
        executed.append(f"touch:{args.get('file_name')}")
        return {"ok": True, "output": "File created."}

    async def ls_exec(args):
        executed.append("ls")
        return {"ok": True, "output": '{"current_directory_content": ["documents"]}'}

    tools = [
        ToolDefinition(
            name="cd",
            description="Change the current working directory.",
            parameters={"type": "object", "properties": {"folder": {"type": "string"}}, "required": ["folder"]},
            executor=cd_exec,
        ),
        ToolDefinition(
            name="touch",
            description="Create an empty file in the current directory.",
            parameters={"type": "object", "properties": {"file_name": {"type": "string"}}, "required": ["file_name"]},
            executor=touch_exec,
        ),
        ToolDefinition(
            name="ls",
            description="List the contents of the current directory.",
            parameters={"type": "object", "properties": {}},
            executor=ls_exec,
        ),
    ]
    call_no = 0

    async def mock_llm(messages, tools, tool_choice=None):
        nonlocal call_no
        call_no += 1
        if call_no == 1:
            return {
                "content": "",
                "tool_calls": [
                    {"id": "c1", "name": "cd", "args": {"folder": "document"}},
                    {"id": "c2", "name": "touch", "args": {"file_name": "TeamNotes.txt"}},
                ],
            }
        if call_no == 2:
            return {
                "content": "",
                "tool_calls": [
                    {"id": "c3", "name": "cd", "args": {"folder": "documents"}},
                    {"id": "c4", "name": "touch", "args": {"file_name": "TeamNotes.txt"}},
                ],
            }
        return {"content": "done", "tool_calls": None}

    loop = AgentLoopV2(
        mock_llm,
        tools,
        max_iterations=6,
        parallel_tool_calls=False,
        approval_enabled=False,
        enable_checkpoint=False,
        enable_memory=False,
        enable_post_run_learning=False,
    )
    result = await loop.run([{"role": "user", "content": "Go into document folder and create TeamNotes.txt"}])
    assert result.success is True
    assert executed == ["cd:document", "ls", "cd:documents", "touch:TeamNotes.txt"]


# 已删除重复的旧版集成测试（由上方自动列目录用例替代）
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
