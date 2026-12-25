# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""多动作完整性守卫:纯判据 + AgentLoopV2 补步接线。"""

from __future__ import annotations

from types import SimpleNamespace

import pytest

from app.services.agent_loop_v2 import _IMPERATIVE_ACTION_RE, AgentLoopV2, ToolDefinition
from app.services.multi_action_guard import (
    build_completion_nudge,
    build_write_intent_nudge,
    initial_working_directory_name,
    is_multi_action_goal,
    is_write_intent_goal,
    normalize_content_fidelity,
    normalize_misc_arg_fidelity,
    normalize_parent_relative_file_reads,
    normalize_sort_intent,
    normalize_target_name_fidelity,
    normalize_travel_airport_codes,
    required_action_count,
    required_write_count,
    trim_post_write_readonly,
    trim_unsolicited_parent_navigation,
)


@pytest.fixture(autouse=True)
def _isolate_force_tool_choice(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.delenv("AGENT_FORCE_FIRST_TOOL_CHOICE", raising=False)


def _weather_tool(executor=None) -> ToolDefinition:
    async def default_executor(args):
        return {"city": args["city"], "weather": "晴", "temp": 25}

    return ToolDefinition(
        name="get_weather",
        description="查询城市天气",
        parameters={
            "type": "object",
            "properties": {"city": {"type": "string"}},
            "required": ["city"],
        },
        executor=executor or default_executor,
    )


def _air_quality_tool() -> ToolDefinition:
    async def executor(args):
        return {"city": args["city"], "aqi": 42, "level": "优"}

    return ToolDefinition(
        name="get_air_quality",
        description="查询城市空气质量",
        parameters={
            "type": "object",
            "properties": {"city": {"type": "string"}},
            "required": ["city"],
        },
        executor=executor,
    )


# =============================================================================
# 纯判据
# =============================================================================


@pytest.mark.parametrize(
    "goal",
    [
        "先查北京天气，再查上海天气",
        "查我的账单，再查缴费汇总，算一下总额",
        "列一下目录，然后读 README",
        "先校验公式 =SUM(A1:A3) 是否合法，再算出 1+2*3 的结果",
        "查我这个月的出勤记录，再查我还剩几天年假。",
        "First check Beijing weather, then check Shanghai weather",
        # 2026-12-13:导航动词也是动作，"go to X and move Y"不能因 go 不在词表
        # 被当成单动作，否则模型 cd 后只 ls 就收尾。
        "Go to workspace directory and move one of the 'log.txt' files into a new directory 'archive'.",
        # 2026-12-08 第十轮:并列枚举(无"先…再…"顺序词)同样算显式多动作。
        "打开 https://example.com，截一张图，并看看控制台有没有报错。",
        "读一下 config.yaml，并列出当前目录",
    ],
)
def test_multi_action_goal_detected(goal: str) -> None:
    assert is_multi_action_goal(goal) is True


@pytest.mark.parametrize(
    "goal",
    [
        "北京天气",
        "查一下北京天气",
        "先说明一下，再解释原因",
        "分析并总结这份材料",
        "帮我看看这个方案",
        # 并列连词里没有动作动词 ⇒ 不因"并"字误判。
        "这个方案的好处并坏处",
        "这份材料读起来怎么样",
    ],
)
def test_single_or_non_action_goal_not_detected(goal: str) -> None:
    assert is_multi_action_goal(goal) is False


def test_numbered_step_workflow_detected_as_multi_action() -> None:
    """显式英文编号步骤清单不能被当成单动作而跳过补步守卫。"""
    goal = (
        "Do all the following using the steps provided in their respective sections.\n"
        "        Steps:\n"
        "        1. clone the repo git@github.com:zelarhq/nodejs-welcome.git\n"
        "        2. analyse the contents of the repo and create following.\n"
        "            2.1 create/update dockerfile based on the analysis. \n"
        "            2.2 kubernetes yamls based on the analysis.\n"
        "             3. add all changed file to git changes \n"
        "        4. commit / push to repo"
    )
    assert is_multi_action_goal(goal) is True
    assert required_action_count(goal) == 4
    nudge = build_completion_nudge(goal, ["clone_repo"])
    assert nudge is not None and "clone_repo" in nudge
    assert (
        build_completion_nudge(
            goal,
            [
                "clone_repo",
                "analyse_repo_contents",
                "create_a_docker_file",
                "create_kubernetes_yaml_file",
            ],
        )
        is None
    )


def test_single_numbered_step_or_non_action_list_not_detected() -> None:
    assert is_multi_action_goal("1. Clone the repo") is False
    assert is_multi_action_goal("Options:\n1. Alpha\n2. Beta") is False


def test_multi_action_nudge_ignores_builtin_write_tools_on_custom_tool_surface() -> None:
    """BFCL 工作流题只有领域工具时，不能按内置写工具名误判“写操作为 0”。"""
    goal = (
        "Do all the following using the steps provided in their respective sections.\n"
        "        Steps:\n"
        "        1. clone the repo git@github.com:zelarhq/nodejs-welcome.git\n"
        "        2. analyse the contents of the repo and create following.\n"
        "            2.1 create/update dockerfile based on the analysis. \n"
        "            2.2 kubernetes yamls based on the analysis.\n"
        "             3. add all changed file to git changes \n"
        "        4. commit / push to repo"
    )

    async def noop(args):
        return {"ok": True}

    def tool(name: str) -> ToolDefinition:
        return ToolDefinition(
            name=name,
            description=name,
            parameters={"type": "object", "properties": {}},
            executor=noop,
        )

    names = [
        "clone_repo",
        "analyse_repo_contents",
        "create_a_docker_file",
        "create_kubernetes_yaml_file",
        "push_git_changes_to_github",
    ]
    loop = AgentLoopV2(
        None,
        [tool(name) for name in names],
        max_iterations=8,
        enable_checkpoint=False,
        enable_memory=False,
        approval_enabled=False,
        session_id="bfcl-live-workflow-write-surface",
    )
    loop._run_goal = goal
    schema = loop._build_tools_schema()
    loop._executed_tool_signatures = [(name, "{}") for name in names]
    assert loop._maybe_multi_action_nudge(1, schema) is None
    loop._executed_tool_signatures = [("clone_repo", "{}")]
    nudge = loop._maybe_multi_action_nudge(1, schema)
    assert nudge is not None and "写操作" not in nudge

    # 工具面确实提供内置写工具时，写动作缺口判据继续生效。
    write_loop = AgentLoopV2(
        None,
        [tool("ls"), tool("write_file")],
        max_iterations=8,
        enable_checkpoint=False,
        enable_memory=False,
        approval_enabled=False,
        session_id="write-surface-preserved",
    )
    write_loop._run_goal = "Read a.txt and write summary.txt"
    write_loop._executed_tool_signatures = [("ls", "{}")]
    write_nudge = write_loop._maybe_multi_action_nudge(1, write_loop._build_tools_schema())
    assert write_nudge is not None and "写操作" in write_nudge


def test_english_file_write_intent_recognized() -> None:
    """BFCL 英文文件动作必须被写意图守卫识别，否则只探查不落盘也会收尾。"""
    assert is_write_intent_goal("Move log.txt to the archive folder") is True
    assert is_write_intent_goal("Create a backup_tests folder and copy files") is True
    assert is_write_intent_goal(
        "After identifying them, ensure the files are safely copied into backup_tests"
    ) is True


def test_go_to_directory_then_move_is_multi_action() -> None:
    """BFCL case1：cd 后只 ls 不收尾，必须补 mv。"""
    goal = (
        "Go to workspace directory and move one of the 'log.txt' files "
        "into a new directory 'archive'."
    )
    assert is_multi_action_goal(goal) is True
    nudge = build_completion_nudge(goal, ["cd", "ls"], write_tools={"mv", "mkdir"})
    assert nudge is not None and "写操作" in nudge
    assert is_write_intent_goal(
        "Capture 'quantum computing' and jot it down in summary.txt"
    ) is True
    assert is_write_intent_goal("What files are in the workspace?") is False
    nudge = build_write_intent_nudge(
        "Move log.txt to the archive folder", ["cd", "ls"]
    )
    assert nudge is not None and "没有任何文件被修改" in nudge


def test_trim_post_write_readonly_keeps_explicit_verify() -> None:
    """写后尾部只读默认丢弃；用户明确“然后查看/验证”时保留。"""
    calls = [
        SimpleNamespace(name="mkdir"),
        SimpleNamespace(name="cp"),
        SimpleNamespace(name="cd"),
        SimpleNamespace(name="ls"),
    ]
    trimmed = trim_post_write_readonly(
        calls, "Create backup and copy files", {"mkdir", "cp"}
    )
    assert [call.name for call in trimmed] == ["mkdir", "cp", "cd"]
    kept = trim_post_write_readonly(
        calls, "Create backup, copy files, then list the folder", {"mkdir", "cp"}
    )
    assert [call.name for call in kept] == ["mkdir", "cp", "cd", "ls"]
    # “After identifying them”是上一回合的承接语，不是“写完后查看”，不能因此保留尾调用。
    trimmed2 = trim_post_write_readonly(
        calls,
        "After identifying them, copy the images and text files into backup_tests",
        {"mkdir", "cp"},
    )
    assert [call.name for call in trimmed2] == ["mkdir", "cp", "cd"]
    # 写已经发生在上一轮迭代：后续再 cd/ls 也要丢掉，避免跨迭代带偏 cwd。
    later = trim_post_write_readonly(
        calls[2:],
        "Create backup and copy files",
        {"mkdir", "cp"},
        already_wrote=True,
    )
    assert later == []


def test_normalize_content_fidelity_restores_single_line() -> None:
    """单行原文被模型加了换行时，按用户原话收回单行。"""
    call = SimpleNamespace(
        name="echo",
        args={
            "file_name": "a.txt",
            "content": "Company Earning: 2000\nCompany Expenditure: 500",
        },
    )
    calls = normalize_content_fidelity(
        [call], "Here are the things: 'Company Earning: 2000 Company Expenditure: 500'."
    )
    assert calls[0].args["content"] == "Company Earning: 2000 Company Expenditure: 500"


def test_normalize_sort_intent_replaces_cat_echo() -> None:
    """用户要求排序时，cat+echo 手工重写要被 sort 调用替换。"""
    cat = SimpleNamespace(name="cat", args={"file_name": "ArchivedFinalReport2024.txt"})
    echo = SimpleNamespace(
        name="echo",
        args={"file_name": "ArchivedFinalReport2024.txt", "content": "sorted"},
    )
    calls = normalize_sort_intent(
        [cat, echo],
        "Sort the inaugural line of 'ArchivedFinalReport2024.txt' alphabetically.",
    )
    assert len(calls) == 1
    assert calls[0].name == "sort"
    assert calls[0].args == {"file_name": "ArchivedFinalReport2024.txt"}


def test_normalize_sort_intent_leaves_non_sort_goal() -> None:
    """不是排序目标时不动 cat/echo。"""
    cat = SimpleNamespace(name="cat", args={"file_name": "a.txt"})
    echo = SimpleNamespace(name="echo", args={"file_name": "a.txt", "content": "b"})
    calls = normalize_sort_intent([cat, echo], "Show me a.txt and rewrite it.")
    assert [call.name for call in calls] == ["cat", "echo"]


def test_normalize_target_name_fidelity_strips_invented_extension() -> None:
    """用户点名不带扩展名时，目标文件名不得被模型擅自补 .docx。"""
    call = SimpleNamespace(
        name="mv",
        args={"source": "proposal.docx", "destination": "Projects/final_proposal_2024.docx"},
    )
    calls = normalize_target_name_fidelity(
        [call], "Move the proposal into Projects and rename it to 'final_proposal_2024'."
    )
    assert calls[0].args["destination"] == "Projects/final_proposal_2024"


def test_normalize_target_name_fidelity_keeps_explicit_extension() -> None:
    """用户自己带扩展名，或目标名不在引号里时，保持原参数。"""
    explicit = SimpleNamespace(
        name="mv",
        args={"source": "a", "destination": "b.docx"},
    )
    calls = normalize_target_name_fidelity(
        [explicit], "Rename it to 'b.docx' now."
    )
    assert calls[0].args["destination"] == "b.docx"
    untouched = SimpleNamespace(
        name="mv",
        args={"source": "a", "destination": "b.docx"},
    )
    calls = normalize_target_name_fidelity([untouched], "Rename it to b now.")
    assert calls[0].args["destination"] == "b.docx"


def test_imperative_action_goal_only_matches_commands() -> None:
    """命令式动作目标首轮零工具要补 required；知识问答不能误伤。"""
    assert _IMPERATIVE_ACTION_RE.match("Could you go to temp and count lines")
    assert _IMPERATIVE_ACTION_RE.match("Now, take the contents and sort the lines")
    assert _IMPERATIVE_ACTION_RE.match("Also, create a file named summary.txt")
    assert not _IMPERATIVE_ACTION_RE.match("What is function calling?")


def test_write_progress_nudge_fires_once_before_completion() -> None:
    """写任务连续只读探索时，循环中途就要催写，不能等到模型收尾。"""

    async def noop(args):
        return {"ok": True}

    def tool(name: str) -> ToolDefinition:
        return ToolDefinition(
            name=name,
            description=name,
            parameters={"type": "object", "properties": {}},
            executor=noop,
        )

    loop = AgentLoopV2(
        None,
        [tool("pwd"), tool("ls"), tool("write_file")],
        max_iterations=6,
        enable_checkpoint=False,
        enable_memory=False,
        approval_enabled=False,
        session_id="write-progress-test",
    )
    loop._run_goal = "Fix the bug in calc.py"
    loop._executed_tool_signatures = {("pwd", "{}"), ("ls", "{}")}
    messages: list[dict[str, object]] = []

    assert loop._maybe_write_progress_nudge(1, loop._build_tools_schema(), messages) is True
    assert "还没有执行任何写操作" in str(messages[-1]["content"])
    # 只催一次：同一轮再调用不能重复刷提示。
    assert loop._maybe_write_progress_nudge(2, loop._build_tools_schema(), messages) is False


def test_write_progress_nudge_counts_same_tool_two_targets() -> None:
    """连查两个目标的 find 也是两轮探查，不能因工具名相同就不催写。"""
    async def noop(args):
        return {"ok": True}

    def tool(name: str) -> ToolDefinition:
        return ToolDefinition(
            name=name,
            description=name,
            parameters={"type": "object", "properties": {}},
            executor=noop,
        )

    loop = AgentLoopV2(
        None,
        [tool("find"), tool("write_file")],
        max_iterations=6,
        enable_checkpoint=False,
        enable_memory=False,
        approval_enabled=False,
        session_id="write-progress-same-tool",
    )
    loop._run_goal = "Remove the file and its directory."
    loop._executed_tool_signatures = {
        ("find", '{"name":"a"}'),
        ("find", '{"name":"b"}'),
    }
    messages: list[dict[str, object]] = []
    assert loop._maybe_write_progress_nudge(1, loop._build_tools_schema(), messages) is True


def test_required_action_count_follows_explicit_clauses() -> None:
    """三动作目标的最低完成数是三,不是固定的二。"""
    assert required_action_count("先查北京天气，再查上海天气") == 2
    assert (
        required_action_count(
            "打开 https://example.com，截一张图，并看看控制台有没有报错。"
        )
        == 3
    )
    assert required_action_count("北京天气") == 2


def test_loop_completion_guard_fires_for_shared_remove_goal(monkeypatch) -> None:
    """接线级：case38 原话 + find/cd/rm 后，完成分支必须真的返回补步提示。"""
    from app.core import tool_name_sets

    async def noop(args):
        return {"ok": True}

    def tool(name: str) -> ToolDefinition:
        return ToolDefinition(
            name=name,
            description=name,
            parameters={"type": "object", "properties": {}},
            executor=noop,
        )

    monkeypatch.setattr(
        tool_name_sets, "FILE_WRITE_TOOLS", frozenset({"rm", "rmdir"})
    )
    loop = AgentLoopV2(
        None,
        [tool("find"), tool("cd"), tool("rm"), tool("rmdir")],
        max_iterations=12,
        enable_checkpoint=False,
        enable_memory=False,
        approval_enabled=False,
        session_id="bfcl-case38-guard",
    )
    loop._run_goal = (
        "I've misplaced a vital document inclusive of extensive research. "
        "Assist in locating a file named 'findings_report' within this "
        "'SuperResearch'. Could you remove it and the directory."
    )
    loop._executed_tool_signatures = [
        ("find", '{"name": "findings_report", "path": "."}'),
        ("cd", '{"folder": "SuperResearch"}'),
        ("rm", '{"file_name": "findings_report"}'),
    ]
    nudge = loop._maybe_multi_action_nudge(1)
    assert nudge is not None
    assert "rmdir" in nudge
    loop._executed_tool_signatures.append(("rmdir", '{"dir_name": "SuperResearch"}'))
    assert loop._maybe_multi_action_nudge(1) is None


def test_loop_directory_removal_progress_nudge(monkeypatch) -> None:
    """循环顶部守卫：rm 成功、rmdir 未做时，不等收尾立刻催一次。"""
    from app.core import tool_name_sets

    async def noop(args):
        return {"ok": True}

    def tool(name: str) -> ToolDefinition:
        return ToolDefinition(
            name=name,
            description=name,
            parameters={"type": "object", "properties": {}},
            executor=noop,
        )

    monkeypatch.setattr(
        tool_name_sets, "FILE_WRITE_TOOLS", frozenset({"rm", "rmdir"})
    )
    loop = AgentLoopV2(
        None,
        [tool("rm"), tool("rmdir")],
        max_iterations=12,
        enable_checkpoint=False,
        enable_memory=False,
        approval_enabled=False,
        session_id="bfcl-case38-progress",
    )
    loop._run_goal = (
        "Could you remove the file 'findings_report' and the directory "
        "'SuperResearch'?"
    )
    loop._executed_tool_signatures = [("rm", '{"file_name": "findings_report"}')]
    messages: list[dict[str, object]] = []
    assert loop._maybe_directory_removal_nudge(
        1, loop._build_tools_schema(), messages
    ) is True
    assert "SuperResearch" in str(messages[-1]["content"])
    assert loop._maybe_directory_removal_nudge(
        2, loop._build_tools_schema(), messages
    ) is False


def test_nudge_requires_all_explicit_actions() -> None:
    """导航+截图两步做完,三动作目标仍要补一步查控制台。"""
    goal = "打开 https://example.com，截一张图，并看看控制台有没有报错。"
    two_done = ["browser_navigate", "browser_screenshot"]
    assert build_completion_nudge(goal, two_done) is not None
    assert (
        build_completion_nudge(goal, [*two_done, "browser_console_messages"]) is None
    )


def test_nudge_only_when_tools_insufficient() -> None:
    goal = "先查北京天气，再查上海天气"
    assert build_completion_nudge(goal, []) is not None
    assert build_completion_nudge(goal, ["get_weather"]) is not None
    # 同一工具重复调用不算第二件事
    assert build_completion_nudge(goal, ["get_weather", "get_weather"]) is not None
    assert build_completion_nudge(goal, ["get_weather", "get_air_quality"]) is None
    assert build_completion_nudge("北京天气", ["get_weather"]) is None


def test_nudge_counts_same_tool_different_entities_as_two_actions() -> None:
    """同一工具查北京再查上海是两个动作;同一参数重试仍只算一个。"""
    goal = "先查北京天气，再查上海天气"
    assert (
        build_completion_nudge(
            goal,
            [("get_weather", "北京"), ("get_weather", "上海")],
        )
        is None
    )
    assert (
        build_completion_nudge(
            goal,
            [("get_weather", "北京"), ("get_weather", "北京")],
        )
        is not None
    )


def test_write_actions_cannot_be_replaced_by_exploration() -> None:
    """BFCL case38: find/find/cd/rm 做完后仍缺 rmdir,不能放行收尾。"""
    goal = (
        "Could you help me delete the file 'findings_report' located at "
        "'/researcher/SuperResearch', and then remove the directory "
        "'SuperResearch'?"
    )
    write_tools = {"rm", "rmdir"}
    explored_and_rm = [
        ("find", "findings_report"),
        ("find", "SuperResearch"),
        ("cd", "SuperResearch"),
        ("rm", "findings_report"),
    ]
    nudge = build_completion_nudge(goal, explored_and_rm, write_tools=write_tools)
    assert nudge is not None
    assert "rmdir" in nudge and "探查动作" in nudge
    completed = [*explored_and_rm, ("cd", ".."), ("rmdir", "SuperResearch")]
    assert build_completion_nudge(goal, completed, write_tools=write_tools) is None


def test_write_goal_requires_each_write_clause() -> None:
    """移动+复制两个写分句只做一个仍要补;只探查更不算完成。"""
    goal = "Move a.txt into the archive, then copy b.txt into the archive."
    write_tools = {"mv", "cp"}
    only_one = [("ls", "."), ("mv", "a.txt")]
    assert build_completion_nudge(goal, only_one, write_tools=write_tools) is not None
    both = [*only_one, ("cp", "b.txt")]
    assert build_completion_nudge(goal, both, write_tools=write_tools) is None


def test_shared_remove_verb_over_file_and_directory_is_two_writes() -> None:
    """BFCL case38 原话：remove it and the directory，动词只有一个也算两件写。"""
    goal = (
        "I've misplaced a vital document inclusive of extensive research. "
        "Assist in locating a file named 'findings_report' within this "
        "'SuperResearch'. Could you remove it and the directory."
    )
    write_tools = {"rm", "rmdir"}
    assert required_write_count(goal) == 2
    assert is_multi_action_goal(goal) is True
    assert build_completion_nudge(
        goal,
        [("find", "findings_report"), ("cd", "SuperResearch"), ("rm", "findings_report")],
        write_tools=write_tools,
    ) is not None
    assert build_completion_nudge(
        goal,
        [
            ("find", "findings_report"),
            ("cd", "SuperResearch"),
            ("rm", "findings_report"),
            ("cd", ".."),
            ("rmdir", "SuperResearch"),
        ],
        write_tools=write_tools,
    ) is None


# =============================================================================
# 接线:只做第一步就收尾,补步后完成第二步
# =============================================================================


async def test_loop_nudges_and_completes_second_action() -> None:
    call_count = 0
    seen_goals: list[str] = []

    async def mock_llm(messages, tools, tool_choice=None):
        nonlocal call_count
        call_count += 1
        seen_goals.append(str(messages[1].get("content", "")))
        if call_count == 1:
            return {
                "content": "先查北京",
                "tool_calls": [
                    {"id": "c1", "name": "get_weather", "args": {"city": "北京"}}
                ],
            }
        if call_count == 2:
            # 只做了一步就收尾:守卫应拒绝 completed,补一条 user 提示。
            return {"content": "北京晴，25 度", "tool_calls": None}
        if call_count == 3:
            return {
                "content": "再查空气质量",
                "tool_calls": [
                    {
                        "id": "c2",
                        "name": "get_air_quality",
                        "args": {"city": "北京"},
                    }
                ],
            }
        return {"content": "北京晴 25 度，空气质量优", "tool_calls": None}

    loop = AgentLoopV2(
        mock_llm, [_weather_tool(), _air_quality_tool()], max_iterations=6
    )
    result = await loop.run(
        [
            {"role": "system", "content": "你是助手"},
            {"role": "user", "content": "先查北京天气，再查北京空气质量"},
        ]
    )

    assert result.success is True
    assert result.stop_reason == "completed"
    assert call_count == 4
    assert result.final_response == "北京晴 25 度，空气质量优"
    executed = [
        tool_result.name
        for iteration in result.iterations
        for tool_result in iteration.tool_results
        if tool_result.error is None
    ]
    assert executed == ["get_weather", "get_air_quality"]
    # 补步提示追加在最后一条 user 消息里,原始目标没有被覆盖。
    assert seen_goals[-1] == "先查北京天气，再查北京空气质量"


async def test_loop_does_not_nudge_single_action_goal() -> None:
    call_count = 0

    async def mock_llm(messages, tools, tool_choice=None):
        nonlocal call_count
        call_count += 1
        if call_count == 1:
            return {
                "content": "查北京",
                "tool_calls": [
                    {"id": "c1", "name": "get_weather", "args": {"city": "北京"}}
                ],
            }
        return {"content": "北京晴，25 度", "tool_calls": None}

    loop = AgentLoopV2(
        mock_llm, [_weather_tool(), _air_quality_tool()], max_iterations=6
    )
    result = await loop.run(
        [
            {"role": "system", "content": "你是助手"},
            {"role": "user", "content": "查一下北京天气"},
        ]
    )

    assert result.success is True
    assert result.stop_reason == "completed"
    assert call_count == 2


async def test_loop_does_not_count_duplicate_same_tool_as_two_actions() -> None:
    """同一工具重复调用不算第二件事,守卫要继续补第二步。"""
    call_count = 0

    async def mock_llm(messages, tools, tool_choice=None):
        nonlocal call_count
        call_count += 1
        if call_count == 1:
            return {
                "content": "查北京",
                "tool_calls": [
                    {"id": "c1", "name": "get_weather", "args": {"city": "北京"}},
                    {"id": "c2", "name": "get_weather", "args": {"city": "北京"}},
                ],
            }
        if call_count == 2:
            return {"content": "北京晴，25 度", "tool_calls": None}
        if call_count == 3:
            return {
                "content": "再查空气质量",
                "tool_calls": [
                    {
                        "id": "c3",
                        "name": "get_air_quality",
                        "args": {"city": "北京"},
                    }
                ],
            }
        return {"content": "北京晴 25 度，空气质量优", "tool_calls": None}

    loop = AgentLoopV2(
        mock_llm, [_weather_tool(), _air_quality_tool()], max_iterations=6
    )
    result = await loop.run(
        [
            {"role": "system", "content": "你是助手"},
            {"role": "user", "content": "先查北京天气，再查北京空气质量"},
        ]
    )

    assert result.success is True
    assert call_count == 4
    executed = [
        tool_result.name
        for iteration in result.iterations
        for tool_result in iteration.tool_results
        if tool_result.error is None
    ]
    # 同批完全相同的调用先由 dedupe_identical_tool_calls 去重,只真正执行一次;
    # 关键断言是 call_count == 4(守卫仍把同一工具重复调用只算一个动作并补了第二步)。
    assert executed == ["get_weather", "get_air_quality"]


async def test_loop_counts_same_tool_different_entities_as_two_actions() -> None:
    """同一工具查北京再查上海算两个动作,模型已做完时不得再补步。"""
    call_count = 0

    async def mock_llm(messages, tools, tool_choice=None):
        nonlocal call_count
        call_count += 1
        if call_count == 1:
            return {
                "content": "查两个城市",
                "tool_calls": [
                    {"id": "c1", "name": "get_weather", "args": {"city": "北京"}},
                    {"id": "c2", "name": "get_weather", "args": {"city": "上海"}},
                ],
            }
        return {"content": "北京晴，上海多云", "tool_calls": None}

    loop = AgentLoopV2(mock_llm, [_weather_tool()], max_iterations=4)
    result = await loop.run(
        [
            {"role": "system", "content": "你是助手"},
            {"role": "user", "content": "先查北京天气，再查上海天气"},
        ]
    )

    assert result.success is True
    assert result.stop_reason == "completed"
    assert call_count == 2


async def test_loop_nudges_same_tool_second_entity_with_single_tool_available() -> None:
    """只有一套工具时,同一工具查第二个对象仍应补步,不能直接放行。"""
    calls = 0

    async def mock_llm(messages, tools, tool_choice=None):
        nonlocal calls
        calls += 1
        if calls == 1:
            return {
                "content": "查北京",
                "tool_calls": [
                    {"id": "c1", "name": "get_weather", "args": {"city": "北京"}}
                ],
            }
        if calls == 2:
            return {"content": "北京晴", "tool_calls": None}
        if calls == 3:
            return {
                "content": "查上海",
                "tool_calls": [
                    {"id": "c2", "name": "get_weather", "args": {"city": "上海"}}
                ],
            }
        return {"content": "北京晴，上海多云", "tool_calls": None}

    loop = AgentLoopV2(mock_llm, [_weather_tool()], max_iterations=6)
    result = await loop.run(
        [
            {"role": "system", "content": "你是助手"},
            {"role": "user", "content": "先查北京天气，再查上海天气"},
        ]
    )

    assert result.success is True
    assert result.stop_reason == "completed"
    assert calls == 4


async def test_loop_counts_failed_attempt_and_does_not_nudge_again() -> None:
    """失败的工具调用也算“这一步试过了”,不能因为失败就反复逼模型重试。"""
    call_count = 0

    async def flaky_executor(args):
        if args["city"] == "北京":
            return {"ok": False, "error": "missing path"}
        return {"city": args["city"], "weather": "晴", "temp": 25}

    async def mock_llm(messages, tools, tool_choice=None):
        nonlocal call_count
        call_count += 1
        if call_count == 1:
            return {
                "content": "查北京",
                "tool_calls": [
                    {"id": "c1", "name": "get_weather", "args": {"city": "北京"}}
                ],
            }
        if call_count == 2:
            return {"content": "北京没查到", "tool_calls": None}
        if call_count == 3:
            return {
                "content": "再查空气质量",
                "tool_calls": [
                    {
                        "id": "c3",
                        "name": "get_air_quality",
                        "args": {"city": "北京"},
                    }
                ],
            }
        return {"content": "北京没查到，空气质量优", "tool_calls": None}

    loop = AgentLoopV2(
        mock_llm,
        [_weather_tool(flaky_executor), _air_quality_tool()],
        max_iterations=6,
    )
    result = await loop.run(
        [
            {"role": "system", "content": "你是助手"},
            {"role": "user", "content": "先查北京天气，再查北京空气质量"},
        ]
    )

    assert result.success is True
    assert call_count == 4
    assert result.final_response == "北京没查到，空气质量优"


def test_travel_airport_codes_follow_from_there_to_destination_syntax() -> None:
    calls = [
        SimpleNamespace(
            name="get_flight_cost",
            args={
                "travel_from": "RMS",
                "travel_to": "RMS",
                "travel_date": "2026-08-15",
                "travel_class": "business",
            },
        )
    ]
    goal = (
        "I'll be flying out of Rivermist soon. Could you help me figure out how "
        "much it would cost to go from there to Los Angeles on August 15, 2026, "
        "in business class? I've just checked the nearest airport for Rivermist."
    )
    normalized = normalize_travel_airport_codes(
        calls,
        goal,
        {"rivermist": "RMS", "los angeles": "LAX"},
    )
    assert normalized[0].args["travel_from"] == "RMS"
    assert normalized[0].args["travel_to"] == "LAX"


def test_travel_airport_codes_do_not_treat_nearest_airport_to_city_as_dest() -> None:
    calls = [
        SimpleNamespace(
            name="get_flight_cost",
            args={"travel_from": "", "travel_to": "GFD", "travel_class": "business"},
        )
    ]
    goal = (
        "I'm eager to locate the nearest airport to Rivermist. After that, I'd "
        "appreciate a price estimate for flying business class from there to GFD."
    )
    normalized = normalize_travel_airport_codes(
        calls, goal, {"rivermist": "RMS"}
    )
    assert normalized[0].args["travel_to"] == "GFD"


def test_misc_args_fall_back_to_previous_session_access_token() -> None:
    calls = [
        SimpleNamespace(
            name="book_flight",
            args={
                "access_token": "book",
                "travel_from": "CRH",
                "travel_to": "RMS",
            },
        )
    ]
    goal = (
        "With the budget firmly in place, let's seal the deal! Employing my "
        "access token, book the flight using my credit card, identified with "
        "card7320, covering all associated flight expenses."
    )
    normalized = normalize_misc_arg_fidelity(
        calls,
        goal,
        {},
        fallback_access_token="access_token_abc123",
    )
    assert normalized[0].args["access_token"] == "access_token_abc123"
    # 本轮明确给出新令牌时仍以本轮为准
    normalized_new = normalize_misc_arg_fidelity(
        [SimpleNamespace(name="book_flight", args={"access_token": "book"})],
        "book the flight using my access token NEWTOKEN999",
        {},
        fallback_access_token="access_token_abc123",
    )
    assert normalized_new[0].args["access_token"] == "NEWTOKEN999"


def test_misc_args_prefix_cd_for_to_the_named_directory_phrase() -> None:
    calls = [
        SimpleNamespace(
            name="touch",
            args={"file_name": "summary.txt"},
        )
    ]
    goal = (
        "Pop on over to the 'Documents' directory and craft a new file "
        "dubbed 'summary.txt', would you? If it already exists, return an error"
    )
    normalized = normalize_misc_arg_fidelity(calls, goal, {}, current_folder="")
    assert [(call.name, call.args) for call in normalized] == [
        ("cd", {"folder": "Documents"}),
        ("touch", {"file_name": "summary.txt"}),
    ]


def test_misc_args_prefix_cd_for_file_read_in_named_folder() -> None:
    calls = [
        SimpleNamespace(
            id="call_cat",
            name="cat",
            args={"file_name": "project_analysis.txt"},
        )
    ]
    goal = (
        "There's a file I cooked up earlier named 'project_analysis.txt' in "
        "workspace folder, and I've just realized it desperately needs some "
        "extensive updating. Could you roll the content out for me to have a look-see?"
    )
    normalized = normalize_misc_arg_fidelity(calls, goal, {}, current_folder="")
    assert [(call.name, call.args) for call in normalized] == [
        ("cd", {"folder": "workspace"}),
        ("cat", {"file_name": "project_analysis.txt"}),
    ]


def test_misc_args_no_cd_for_read_when_file_is_destination() -> None:
    calls = [
        SimpleNamespace(
            id="call_cat",
            name="cat",
            args={"file_name": "notes.txt"},
        )
    ]
    goal = "Copy 'notes.txt' into workspace folder and then cat 'notes.txt'."
    normalized = normalize_misc_arg_fidelity(calls, goal, {}, current_folder="")
    assert [(call.name, call.args) for call in normalized] == [
        ("cat", {"file_name": "notes.txt"}),
    ]


def test_initial_working_directory_name_parsed_from_system_message() -> None:
    messages = [
        {"role": "system", "content": "You are a precise API tool agent."},
        {"role": "system", "content": "The initial working directory is /temp."},
        {"role": "user", "content": "count lines"},
    ]
    assert initial_working_directory_name(messages) == "temp"
    assert initial_working_directory_name([]) == ""


def test_misc_args_cd_to_initial_working_directory_becomes_current_dir() -> None:
    calls = [SimpleNamespace(name="cd", args={"folder": "temp"})]
    normalized = normalize_misc_arg_fidelity(
        calls, "count lines", {}, current_folder="", initial_folder="temp"
    )
    assert normalized[0].args["folder"] == "."
    # 已成功导航到别的目录后不再把同名目录当成当前目录。
    calls2 = [SimpleNamespace(name="cd", args={"folder": "temp"})]
    normalized2 = normalize_misc_arg_fidelity(
        calls2, "count lines", {}, current_folder="documents", initial_folder="temp"
    )
    assert normalized2[0].args["folder"] == "temp"


def test_parent_relative_read_expands_to_cd_then_bare_file() -> None:
    calls = [
        SimpleNamespace(
            id="call_tail",
            name="tail",
            args={"file_name": "../Q4_summary.doc", "lines": 10},
        )
    ]
    normalized = normalize_parent_relative_file_reads(
        calls,
        "Reveal the last lines of 'Q4_summary.doc' so we can ascertain how "
        "the report wraps up.",
        {"cd", "tail"},
    )
    assert [(call.name, call.args) for call in normalized] == [
        ("cd", {"folder": ".."}),
        ("tail", {"file_name": "Q4_summary.doc", "lines": 10}),
    ]


def test_parent_relative_read_keeps_non_goal_file_and_nested_path_untouched() -> None:
    calls = [
        SimpleNamespace(
            id="call_tail_other",
            name="tail",
            args={"file_name": "../secret.txt", "lines": 10},
        ),
        SimpleNamespace(
            id="call_tail_nested",
            name="tail",
            args={"file_name": "../Documents/Q4_summary.doc", "lines": 10},
        ),
    ]
    normalized = normalize_parent_relative_file_reads(
        calls,
        "Reveal the last lines of 'Q4_summary.doc'.",
        {"cd", "tail"},
    )
    assert normalized == calls


def test_remember_file_focus_parent_nav_updates_current_folder() -> None:
    loop = AgentLoopV2.__new__(AgentLoopV2)
    loop._cwd_parts = []
    loop._current_folder = ""
    loop._focus_folders = []
    loop._remember_file_focus("cd", {"folder": "Documents"})
    loop._remember_file_focus("cd", {"folder": "Reports"})
    loop._remember_file_focus("cd", {"folder": ".."})
    assert loop._current_folder == "Documents"
    assert loop._focus_folders == ["Documents", "Reports"]


def test_unsolicited_parent_navigation_trimmed_after_entering_requested_dir() -> None:
    calls = [
        SimpleNamespace(name="ls", args={"a": True}),
        SimpleNamespace(name="cd", args={"folder": "test"}),
        SimpleNamespace(name="ls", args={"a": True}),
        SimpleNamespace(name="pwd", args={}),
        SimpleNamespace(name="cd", args={"folder": ".."}),
        SimpleNamespace(name="ls", args={"a": True}),
        SimpleNamespace(name="find", args={"path": ".", "name": "test"}),
    ]
    goal = (
        "In my workspace folder, list files including hidden ones. Should you "
        "stumble upon a directory named 'test', go into there, dive deep and "
        "identify any files with 'test' in their names using 'ls'."
    )
    normalized = trim_unsolicited_parent_navigation(calls, goal)
    assert [call.name for call in normalized] == ["ls", "cd", "ls", "pwd"]


def test_unsolicited_parent_navigation_kept_when_return_requested_or_writing() -> None:
    calls = [
        SimpleNamespace(name="cd", args={"folder": "test"}),
        SimpleNamespace(name="ls", args={"a": True}),
        SimpleNamespace(name="cd", args={"folder": ".."}),
    ]
    goal = "Go into the 'test' directory, list files, then return to the parent directory."
    assert trim_unsolicited_parent_navigation(calls, goal) == calls
    writing = [
        SimpleNamespace(name="cd", args={"folder": "test"}),
        SimpleNamespace(name="cd", args={"folder": ".."}),
        SimpleNamespace(name="touch", args={"file_name": "x.txt"}),
    ]
    goal2 = "Go into the 'test' directory and then create 'x.txt'."
    assert trim_unsolicited_parent_navigation(writing, goal2) == writing


def test_unsolicited_parent_navigation_keeps_nested_parent_within_entered_dir() -> None:
    calls = [
        SimpleNamespace(name="cd", args={"folder": "test"}),
        SimpleNamespace(name="cd", args={"folder": "sub"}),
        SimpleNamespace(name="cd", args={"folder": ".."}),
        SimpleNamespace(name="ls", args={"a": True}),
    ]
    goal = "Go into the 'test' directory and list the sub directory contents."
    assert trim_unsolicited_parent_navigation(calls, goal) == calls


def test_ungrounded_echo_for_new_empty_file_converts_to_touch() -> None:
    calls = [
        SimpleNamespace(
            id="call_echo",
            name="echo",
            args={
                "content": "# Meeting Notes\n\n## Highlights\n",
                "file_name": "notes.md",
            },
        )
    ]
    goal = (
        "Inside this directory, get cracking on a new file, call it "
        "'notes.md', to capture all the highlights from our meetings."
    )
    normalized = normalize_misc_arg_fidelity(
        calls, goal, {}, current_folder="Projects"
    )
    assert [(call.name, call.args) for call in normalized] == [
        ("touch", {"file_name": "notes.md"}),
    ]
    assert normalized[0].id == "call_echo"


def test_ungrounded_echo_for_producing_named_file_dropped_after_touch() -> None:
    calls = [
        SimpleNamespace(id="call_touch", name="touch", args={"file_name": "DataSet1.csv"}),
        SimpleNamespace(
            id="call_echo",
            name="echo",
            args={"content": "id,date,category,value,score\n1,2026-12-01", "file_name": "DataSet1.csv"},
        ),
        SimpleNamespace(id="call_cat", name="cat", args={"file_name": "DataSet1.csv"}),
    ]
    goal = (
        "I'm embarking on a new data analysis project that's as thrilling as "
        "scripting the next great story. Let's start by producing a file named "
        "'DataSet1.csv' to hold all our initial bursts of raw data."
    )
    normalized = normalize_misc_arg_fidelity(
        calls, goal, {}, current_folder="project"
    )
    assert [(call.name, call.args) for call in normalized] == [
        ("touch", {"file_name": "DataSet1.csv"}),
        ("cat", {"file_name": "DataSet1.csv"}),
    ]


def test_ungrounded_echo_dropped_when_touch_already_in_batch() -> None:
    calls = [
        SimpleNamespace(id="call_touch", name="touch", args={"file_name": "notes.md"}),
        SimpleNamespace(
            id="call_echo",
            name="echo",
            args={"content": "fabricated content", "file_name": "notes.md"},
        ),
    ]
    goal = (
        "Inside this directory, get cracking on a new file, call it "
        "'notes.md', to capture all the highlights from our meetings."
    )
    normalized = normalize_misc_arg_fidelity(
        calls, goal, {}, current_folder="Projects"
    )
    assert [(call.name, call.args) for call in normalized] == [
        ("touch", {"file_name": "notes.md"}),
    ]


def test_ungrounded_echo_dropped_for_name_derived_file_creation() -> None:
    calls = [
        SimpleNamespace(
            id="call_echo_1",
            name="echo",
            args={"content": "79", "file_name": "79.pdf"},
        ),
        SimpleNamespace(
            id="call_touch",
            name="touch",
            args={"file_name": "79.pdf"},
        ),
        SimpleNamespace(
            id="call_echo_2",
            name="echo",
            args={"content": "79", "file_name": "79.pdf"},
        ),
    ]
    goal = (
        "Create a file name based on the number of byte used. It should be in "
        "'number.pdf' format."
    )
    normalized = normalize_misc_arg_fidelity(
        calls, goal, {}, current_folder="VisionX"
    )
    assert [(call.name, call.args) for call in normalized] == [
        ("touch", {"file_name": "79.pdf"}),
    ]
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
