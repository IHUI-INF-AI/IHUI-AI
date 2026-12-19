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
    build_path_not_found_nudge,
    build_precondition_nudge,
    error_text_of,
)


@dataclass
class _TD:
    description: str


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
        if call_no == 2:
            return {"content": "", "tool_calls": [{"id": "c2", "name": "ls", "args": {}}]}
        return {"content": "已确认目录为 documents", "tool_calls": None}

    loop = AgentLoopV2(mock_llm, tools, max_iterations=5, approval_enabled=False, enable_checkpoint=False, enable_memory=False)
    result = await loop.run([{"role": "user", "content": "Go into document folder and create TeamNotes.txt"}])
    assert result.success is True
    assert seen_nudges and "立即调用 `ls`" in seen_nudges[0]
    assert "ls" in executed
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
