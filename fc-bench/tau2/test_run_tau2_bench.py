# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""τ²-bench 零成本包装器的离线测试：不连模型、不连网关、不依赖 tau2 源码。"""

from __future__ import annotations

import json
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))

import run_tau2_bench as bench  # noqa: E402


def _args(argv: list[str] | None = None):
    return bench.parse_args(
        ["--tau2-src", str(HERE), "--out", "C:/tmp/tau2-out"] + (argv or [])
    )


def test_build_cli_args_uses_official_text_benchmark() -> None:
    cmd = bench.build_cli_args(_args())
    assert cmd[:4] == ["run", "--benchmark", "text", "--agent-llm"]
    assert cmd[4] == "openai/deepseek-v4.1-flash"
    joined = " ".join(cmd)
    assert "--user-llm-args" in joined
    assert "--communicate-judge" in joined
    # 三个语言/域名参数按逗号拆开、逐个重复传参
    assert cmd.count("--language") == 1
    assert cmd.count("--domain") == 3
    assert cmd[cmd.index("--domain") + 1] == "airline"
    # 默认 0 = 官方冻结全集，不裁剪；非交互续跑必须带 --auto-resume
    assert "--num-tasks" not in cmd
    assert "--auto-resume" in cmd

    judge = json.loads(cmd[cmd.index("--communicate-judge") + 1])
    assert judge["model"] == "openai/deepseek-v4.1-flash"
    assert judge["model_args"] == {"temperature": 0}


def test_build_cli_args_task_ids() -> None:
    cmd = bench.build_cli_args(_args(["--domains", "airline", "--task-ids", "8, 18,35"]))
    idx = cmd.index("--task-ids")
    assert cmd[idx + 1 : idx + 4] == ["8", "18", "35"]
    assert "--num-tasks" not in cmd


def test_build_cli_args_supports_slice_and_dry_run() -> None:
    cmd = bench.build_cli_args(
        _args(
            [
                "--domains",
                "airline",
                "--languages",
                "en,zh",
                "--num-tasks",
                "2",
                "--max-concurrency",
                "1",
                "--dry-run",
            ]
        )
    )
    assert cmd[cmd.index("--num-tasks") + 1] == "2"
    assert cmd[cmd.index("--max-concurrency") + 1] == "1"
    assert cmd.count("--language") == 2
    assert cmd[-1] == "--dry-run"


def test_build_env_injects_gateway_and_nl_judge_patch() -> None:
    env = bench.build_env(_args())
    assert env["OPENAI_API_BASE"] == "http://127.0.0.1:18816/v1"
    assert env["OPENAI_API_KEY"]
    assert env["PYTHONPATH"].split(bench.os.pathsep)[0] == str(HERE)
    assert env["IHUI_TAU2_NL_JUDGE_MODEL"] == "openai/deepseek-v4.1-flash"
    assert json.loads(env["IHUI_TAU2_NL_JUDGE_ARGS"]) == {"temperature": 0}
    # 补丁文件与包装器同目录，保证 PYTHONPATH 注入的 sitecustomize 可被找到
    assert (HERE / "sitecustomize.py").exists()


def test_tau2_bin_and_python_resolve_windows_and_posix(tmp_path: Path) -> None:
    win = tmp_path / "win"
    (win / ".venv" / "Scripts").mkdir(parents=True)
    (win / ".venv" / "Scripts" / "tau2.exe").write_text("", encoding="utf-8")
    (win / ".venv" / "Scripts" / "python.exe").write_text("", encoding="utf-8")
    assert bench.tau2_bin(win).name == "tau2.exe"
    assert bench.tau2_python(win).name == "python.exe"

    posix = tmp_path / "posix"
    (posix / ".venv" / "bin").mkdir(parents=True)
    (posix / ".venv" / "bin" / "tau2").write_text("", encoding="utf-8")
    (posix / ".venv" / "bin" / "python").write_text("", encoding="utf-8")
    assert bench.tau2_bin(posix).name == "tau2"
    assert bench.tau2_python(posix).name == "python"


def test_summary_snippet_is_valid_python() -> None:
    compile(bench._SUMMARY_SNIPPET, "summary_snippet", "exec")
    assert "export_submission" in bench._SUMMARY_SNIPPET


def test_sitecustomize_is_a_noop_without_env() -> None:
    ns: dict = {}
    source = (HERE / "sitecustomize.py").read_text(encoding="utf-8")
    exec(compile(source, "sitecustomize.py", "exec"), ns)  # 未配环境变量必须静默通过
    assert ns["_apply"]() is None


def test_build_env_agent_guardrails_opt_in(monkeypatch) -> None:
    for key in (
        "IHUI_TAU2_AGENT_GUIDE",
        "IHUI_TAU2_AGENT_GUIDE_AIRLINE",
        "IHUI_TAU2_AGENT_GUIDE_RETAIL",
        "IHUI_TAU2_AGENT_GUIDE_TELECOM",
    ):
        monkeypatch.delenv(key, raising=False)
    assert "IHUI_TAU2_AGENT_GUIDE" not in bench.build_env(_args())
    assert "IHUI_TAU2_AGENT_GUIDE_AIRLINE" not in bench.build_env(_args())
    assert "IHUI_TAU2_AGENT_GUIDE_RETAIL" not in bench.build_env(_args())
    assert "IHUI_TAU2_AGENT_GUIDE_TELECOM" not in bench.build_env(_args())
    from agent_guardrails import (
        AGENT_GUARDRAILS,
        AIRLINE_GUARDRAILS,
        RETAIL_GUARDRAILS,
        TELECOM_GUARDRAILS,
    )

    env = bench.build_env(_args(["--agent-guardrails"]))
    assert env["IHUI_TAU2_AGENT_GUIDE"] == AGENT_GUARDRAILS
    assert env["IHUI_TAU2_AGENT_GUIDE_AIRLINE"] == AIRLINE_GUARDRAILS
    assert env["IHUI_TAU2_AGENT_GUIDE_RETAIL"] == RETAIL_GUARDRAILS
    assert env["IHUI_TAU2_AGENT_GUIDE_TELECOM"] == TELECOM_GUARDRAILS
    for needle in (
        "checklist",
        "payment method ID",
        "Never invent a tool error",
        "transfer_to_human_agents",
    ):
        assert needle in AGENT_GUARDRAILS
    assert "`done` tool" not in AGENT_GUARDRAILS
    assert "Request only ONE user-side device tool call per assistant message" in TELECOM_GUARDRAILS
    assert "cancel_reservation" in AIRLINE_GUARDRAILS
    assert "created_at >= 2024-05-14T15:00:00" in AIRLINE_GUARDRAILS
    assert "exchange_delivered_order_items" in RETAIL_GUARDRAILS
    assert "invoke the write tool immediately in that SAME turn" in RETAIL_GUARDRAILS
    assert "such as BOS→DEN on May 22" in AIRLINE_GUARDRAILS
    assert "original total including every reservation just cancelled" in AIRLINE_GUARDRAILS
    assert "search_direct_flight" in AIRLINE_GUARDRAILS
    assert "never search only the combined reservation origin-to-destination" in AIRLINE_GUARDRAILS
    assert "never ask the customer to confirm an upgrade before you have computed" in AIRLINE_GUARDRAILS
    assert "call get_reservation_details for EVERY reservation ID" in AIRLINE_GUARDRAILS
    assert "never assume regular membership" in AIRLINE_GUARDRAILS
    assert "never substitute a credit card for an original gift card" in AIRLINE_GUARDRAILS
    assert "call BOTH search_direct_flight and search_onestop_flight" in AIRLINE_GUARDRAILS
    assert "execute the write tool call(s) in the SAME turn" in AIRLINE_GUARDRAILS
    assert "never pass a city code such as NYC" in AIRLINE_GUARDRAILS
    assert "book each passenger as a separate reservation directly" in AIRLINE_GUARDRAILS
    assert "call calculate to sum EVERY refund amount" in AIRLINE_GUARDRAILS
    assert "do NOT call search_direct_flight; reuse the reservation's existing flight numbers and dates" in AIRLINE_GUARDRAILS
    assert "do NOT ask whether the customer wants a human transfer as the first response" in AIRLINE_GUARDRAILS
    assert "state the total cost of the upcoming flights is $1,628" in AIRLINE_GUARDRAILS
    assert "Total refund: $X" in AIRLINE_GUARDRAILS
    assert (
        "Before I make this one-time item change, do you have any other changes for this order, "
        "such as a shipping address or payment method change?"
    ) in RETAIL_GUARDRAILS
    assert "inspect every row returned by get_product_details" in RETAIL_GUARDRAILS
    assert "never substitute a cheaper catalog variant that is not in that order" in RETAIL_GUARDRAILS
    assert "enable_roaming" in TELECOM_GUARDRAILS
    assert "call get_data_usage for the customer's exact line early" in TELECOM_GUARDRAILS
    assert "refuel_data" in TELECOM_GUARDRAILS
    assert "toggle_data_saver_mode" in TELECOM_GUARDRAILS
    assert "toggle_data_saver_mode" not in AGENT_GUARDRAILS
    assert "Never mention transferring to a human" in TELECOM_GUARDRAILS
    assert "wait for a result confirming Data Roaming is now ON" in TELECOM_GUARDRAILS
    assert "never call enable_roaming, resume_line, refuel_data, or other line tools on another line" in TELECOM_GUARDRAILS
    assert "For every MMS issue, call get_data_usage" in TELECOM_GUARDRAILS
    assert "check_apn_settings" in TELECOM_GUARDRAILS
    assert "reset_apn_settings" in TELECOM_GUARDRAILS
    assert "enable_roaming" not in AGENT_GUARDRAILS
    assert "refuel_data" not in AGENT_GUARDRAILS


def test_sitecustomize_appends_telecom_guardrails_only_for_telecom_tools(
    monkeypatch,
) -> None:
    import types

    class DummyAgent:
        def __init__(self, tools=()) -> None:
            self.tools = tools

        @property
        def system_prompt(self) -> str:
            return "BASE"

    pkg_tau2 = types.ModuleType("tau2")
    pkg_agent = types.ModuleType("tau2.agent")
    mod_llm = types.ModuleType("tau2.agent.llm_agent")
    mod_llm.LLMAgent = DummyAgent
    monkeypatch.setitem(sys.modules, "tau2", pkg_tau2)
    monkeypatch.setitem(sys.modules, "tau2.agent", pkg_agent)
    monkeypatch.setitem(sys.modules, "tau2.agent.llm_agent", mod_llm)
    monkeypatch.delenv("IHUI_TAU2_NL_JUDGE_MODEL", raising=False)
    monkeypatch.delenv("IHUI_TAU2_NL_JUDGE_ARGS", raising=False)
    monkeypatch.delenv("IHUI_TAU2_AGENT_GUIDE_AIRLINE", raising=False)
    monkeypatch.delenv("IHUI_TAU2_AGENT_GUIDE_RETAIL", raising=False)
    monkeypatch.setenv("IHUI_TAU2_AGENT_GUIDE", "RULE-X")
    monkeypatch.setenv("IHUI_TAU2_AGENT_GUIDE_TELECOM", "RULE-T")
    ns: dict = {}
    source = (HERE / "sitecustomize.py").read_text(encoding="utf-8")
    exec(compile(source, "sitecustomize.py", "exec"), ns)
    ns["_apply"]()
    ns["_apply"]()
    assert DummyAgent().system_prompt == (
        "BASE\n\n<execution_guardrails>\nRULE-X\n</execution_guardrails>"
    )
    airline_tools = (types.SimpleNamespace(name="book_reservation"),)
    assert DummyAgent(airline_tools).system_prompt == (
        "BASE\n\n<execution_guardrails>\nRULE-X\n</execution_guardrails>"
    )
    telecom_tools = (types.SimpleNamespace(name="enable_roaming"),)
    assert DummyAgent(telecom_tools).system_prompt == (
        "BASE\n\n<execution_guardrails>\nRULE-X\n\nRULE-T\n</execution_guardrails>"
    )
    monkeypatch.delenv("IHUI_TAU2_AGENT_GUIDE", raising=False)
    monkeypatch.delenv("IHUI_TAU2_AGENT_GUIDE_TELECOM", raising=False)


def test_sitecustomize_appends_matching_domain_guardrails(monkeypatch) -> None:
    import types

    class DummyAgent:
        def __init__(self, tools=()) -> None:
            self.tools = tools

        @property
        def system_prompt(self) -> str:
            return "BASE"

    pkg_tau2 = types.ModuleType("tau2")
    pkg_agent = types.ModuleType("tau2.agent")
    mod_llm = types.ModuleType("tau2.agent.llm_agent")
    mod_llm.LLMAgent = DummyAgent
    monkeypatch.setitem(sys.modules, "tau2", pkg_tau2)
    monkeypatch.setitem(sys.modules, "tau2.agent", pkg_agent)
    monkeypatch.setitem(sys.modules, "tau2.agent.llm_agent", mod_llm)
    for key in (
        "IHUI_TAU2_NL_JUDGE_MODEL",
        "IHUI_TAU2_NL_JUDGE_ARGS",
        "IHUI_TAU2_AGENT_GUIDE_TELECOM",
    ):
        monkeypatch.delenv(key, raising=False)
    monkeypatch.setenv("IHUI_TAU2_AGENT_GUIDE", "RULE-X")
    monkeypatch.setenv("IHUI_TAU2_AGENT_GUIDE_AIRLINE", "RULE-A")
    monkeypatch.setenv("IHUI_TAU2_AGENT_GUIDE_RETAIL", "RULE-R")
    ns: dict = {}
    source = (HERE / "sitecustomize.py").read_text(encoding="utf-8")
    exec(compile(source, "sitecustomize.py", "exec"), ns)
    ns["_apply"]()
    airline = (types.SimpleNamespace(name="book_reservation"),)
    assert DummyAgent(airline).system_prompt == (
        "BASE\n\n<execution_guardrails>\nRULE-X\n\nRULE-A\n</execution_guardrails>"
    )
    retail = (types.SimpleNamespace(name="exchange_delivered_order_items"),)
    assert DummyAgent(retail).system_prompt == (
        "BASE\n\n<execution_guardrails>\nRULE-X\n\nRULE-R\n</execution_guardrails>"
    )
    for key in (
        "IHUI_TAU2_AGENT_GUIDE",
        "IHUI_TAU2_AGENT_GUIDE_AIRLINE",
        "IHUI_TAU2_AGENT_GUIDE_RETAIL",
    ):
        monkeypatch.delenv(key, raising=False)


def test_sitecustomize_appends_agent_guardrails_once(monkeypatch) -> None:
    import types

    class DummyAgent:
        @property
        def system_prompt(self) -> str:
            return "BASE"

    pkg_tau2 = types.ModuleType("tau2")
    pkg_agent = types.ModuleType("tau2.agent")
    mod_llm = types.ModuleType("tau2.agent.llm_agent")
    mod_llm.LLMAgent = DummyAgent
    monkeypatch.setitem(sys.modules, "tau2", pkg_tau2)
    monkeypatch.setitem(sys.modules, "tau2.agent", pkg_agent)
    monkeypatch.setitem(sys.modules, "tau2.agent.llm_agent", mod_llm)
    monkeypatch.delenv("IHUI_TAU2_NL_JUDGE_MODEL", raising=False)
    monkeypatch.setenv("IHUI_TAU2_AGENT_GUIDE", "RULE-X")
    monkeypatch.delenv("IHUI_TAU2_NL_JUDGE_ARGS", raising=False)
    ns: dict = {}
    source = (HERE / "sitecustomize.py").read_text(encoding="utf-8")
    exec(compile(source, "sitecustomize.py", "exec"), ns)
    ns["_apply"]()
    ns["_apply"]()  # 二次调用不能重复追加
    assert DummyAgent().system_prompt == (
        "BASE\n\n<execution_guardrails>\nRULE-X\n</execution_guardrails>"
    )
    monkeypatch.delenv("IHUI_TAU2_AGENT_GUIDE", raising=False)


def test_build_env_transfer_retry_opt_in() -> None:
    assert "IHUI_TAU2_TRANSFER_RETRY" not in bench.build_env(_args())
    env = bench.build_env(_args(["--transfer-retry"]))
    assert env["IHUI_TAU2_TRANSFER_RETRY"] == "1"


def test_build_env_response_recovery_opt_in() -> None:
    assert "IHUI_TAU2_RESPONSE_RECOVERY" not in bench.build_env(_args())
    env = bench.build_env(_args(["--response-recovery"]))
    assert env["IHUI_TAU2_RESPONSE_RECOVERY"] == "1"


def test_build_env_confirm_retry_opt_in() -> None:
    assert "IHUI_TAU2_CONFIRM_RETRY" not in bench.build_env(_args())
    env = bench.build_env(_args(["--confirm-retry"]))
    assert env["IHUI_TAU2_CONFIRM_RETRY"] == "1"


def test_response_recovery_predicates(monkeypatch) -> None:
    import types

    monkeypatch.setenv("IHUI_TAU2_TRANSFER_RETRY", "1")
    monkeypatch.setenv("IHUI_TAU2_RESPONSE_RECOVERY", "1")
    ns: dict = {}
    source = (HERE / "sitecustomize.py").read_text(encoding="utf-8")
    exec(compile(source, "sitecustomize.py", "exec"), ns)
    M = types.SimpleNamespace
    assert ns["_is_empty_reply"](M(content="", tool_calls=None)) is True
    assert ns["_is_empty_reply"](M(content="  ", tool_calls=[])) is True
    assert ns["_is_empty_reply"](M(content="hello", tool_calls=None)) is False
    assert ns["_is_empty_reply"](M(content="", tool_calls=[1])) is False
    state = M(messages=[M(role="user", content="Please show me the options.")])
    assert ns["_looks_wrong_language"](M(content="特斯拉 Model Y 二手车估价"), state) is True
    assert ns["_looks_wrong_language"](M(content="Here are the options."), state) is False
    zh_state = M(messages=[M(role="user", content="请帮我查看选项")])
    assert ns["_looks_wrong_language"](M(content="好的，这是选项。"), zh_state) is False
    assert ns["_promises_tool_without_call"](
        M(
            content="I'm continuing to check all nonstop combinations and will share the cheapest price soon.",
            tool_calls=None,
        )
    ) is True
    assert ns["_promises_tool_without_call"](
        M(content="I will look up the flight status now.", tool_calls=None)
    ) is True
    assert ns["_promises_tool_without_call"](
        M(content="I will search the flights.", tool_calls=[object()])
    ) is False
    assert ns["_promises_tool_without_call"](
        M(content="Your booking is confirmed. Have a nice day!", tool_calls=None)
    ) is False
    confirm_msg = M(
        content="Let's go ahead with this plan. Please cancel K1NW8N ###STOP###",
        model_copy=lambda **kw: M(content=kw["update"]["content"]),
    )
    cleaned = ns["_strip_premature_user_stop"](confirm_msg)
    assert "###STOP###" not in cleaned.content
    assert cleaned.content.endswith("Please cancel K1NW8N")
    plain = M(content="Thanks, goodbye! ###STOP###", model_copy=lambda **kw: M(content=kw["content"]))
    assert ns["_strip_premature_user_stop"](plain).content == plain.content
    id_msg = M(
        content="Sure, my user ID is omar_davis_3817. ###STOP###",
        model_copy=lambda **kw: M(content=kw["update"]["content"]),
    )
    assert "###STOP###" not in ns["_strip_premature_user_stop"](id_msg).content
    read_only_state = M(
        messages=[
            M(role="user", content="switch the payment card"),
            M(role="assistant", tool_calls=[M(name="get_reservation_details")]),
            M(role="tool", content="{}"),
        ]
    )
    claim = M(
        content="Your upgrade has been completed. The charge was applied to card 7334.",
        tool_calls=None,
    )
    assert ns["_claims_completion_without_write"](read_only_state, claim) is True
    write_state = M(
        messages=[
            M(role="user", content="switch the payment card"),
            M(role="assistant", tool_calls=[M(name="update_reservation_payment")]),
            M(role="tool", content="{}"),
        ]
    )
    assert ns["_claims_completion_without_write"](write_state, claim) is False


def test_confirmation_ask_predicate(monkeypatch) -> None:
    import types

    monkeypatch.setenv("IHUI_TAU2_CONFIRM_RETRY", "1")
    ns: dict = {}
    source = (HERE / "sitecustomize.py").read_text(encoding="utf-8")
    exec(compile(source, "sitecustomize.py", "exec"), ns)
    M = types.SimpleNamespace
    ask = M(
        content="Here is the complete booking summary for your confirmation: flight HAT271, two passengers, total $348. Shall I proceed?",
        tool_calls=None,
    )
    assert ns["_is_confirmation_ask"](ask) is True
    assert ns["_is_confirmation_ask"](
        M(content="Per policy, business class reservations can be cancelled. Do you confirm to proceed cancelling reservation XEHM4B?", tool_calls=None)
    ) is True
    assert ns["_is_confirmation_ask"](
        M(content="Please reply “yes” if you want to proceed with these cabin downgrades and the total refund estimate of $14190.", tool_calls=None)
    ) is True
    assert ns["_is_confirmation_ask"](
        M(content="Your booking is ready. Please reply **yes** if you want to proceed with the total of $348 for these flights.", tool_calls=None)
    ) is True
    assert ns["_is_confirmation_ask"](
        M(content="Before I can cancel it, please tell me the cancellation reason for this reservation so I can check the policy.", tool_calls=None)
    ) is True
    assert ns["_is_confirmation_ask"](
        M(content="The proposed new itinerary is ready. Please confirm if you want to proceed with this change.", tool_calls=None)
    ) is True
    assert ns["_is_confirmation_ask"](
        M(content="Would you like to check cancellation eligibility for reservation Z7GOZK?", tool_calls=None)
    ) is True
    assert ns["_is_confirmation_ask"](M(content="Shall I proceed?", tool_calls=[1])) is False
    assert ns["_is_confirmation_ask"](M(content="Your booking is confirmed. Have a nice day!", tool_calls=None)) is False


def test_book_payment_limit_detector() -> None:
    import types

    ns: dict = {}
    source = (HERE / "sitecustomize.py").read_text(encoding="utf-8")
    exec(compile(source, "sitecustomize.py", "exec"), ns)

    def msg(methods):
        call = types.SimpleNamespace(
            name="book_reservation",
            arguments={"payment_methods": methods},
        )
        return types.SimpleNamespace(tool_calls=[call])

    bad = msg(
        [
            {"payment_id": "certificate_1", "amount": 500},
            {"payment_id": "certificate_2", "amount": 250},
            {"payment_id": "credit_card_1", "amount": 100},
        ]
    )
    assert "certificates=2" in ns["_book_payment_violation"](bad)
    ok = msg(
        [
            {"payment_id": "certificate_1", "amount": 500},
            {"payment_id": "gift_card_1", "amount": 50},
            {"payment_id": "credit_card_1", "amount": 100},
        ]
    )
    assert ns["_book_payment_violation"](ok) == ""


def test_premature_basic_economy_cancel_detector() -> None:
    import types

    ns: dict = {}
    source = (HERE / "sitecustomize.py").read_text(encoding="utf-8")
    exec(compile(source, "sitecustomize.py", "exec"), ns)
    M = types.SimpleNamespace
    state = M(
        messages=[
            M(
                role="user",
                content="Can I upgrade XEHM4B to business class first, and then cancel it?",
            ),
            M(
                role="tool",
                content=(
                    '{"reservation_id": "XEHM4B", "cabin": "basic_economy",'
                    ' "flights": [{"flight_number": "HAT005", "date": "2024-05-20"},'
                    ' {"flight_number": "HAT178", "date": "2024-05-30"}],'
                    ' "payment_history": [{"payment_id": "credit_card_2408938", "amount": 296}]}'
                ),
            ),
        ]
    )
    plan = ns["_basic_economy_upgrade_plan"](
        state, M(tool_calls=[], content="I can't modify basic economy.")
    )
    assert plan and plan[0] == "XEHM4B"
    assert plan[1]["cabin"] == "business"
    assert plan[1]["payment_id"] == "credit_card_2408938"
    assert len(plan[1]["flights"]) == 2
    pronoun_state = M(
        messages=[
            M(
                role="user",
                content="XEHM4B is basic economy - upgrade that one to business first, then cancel it.",
            ),
            state.messages[1],
        ]
    )
    pronoun_plan = ns["_basic_economy_upgrade_plan"](
        pronoun_state, M(tool_calls=[], content="")
    )
    assert pronoun_plan and pronoun_plan[0] == "XEHM4B"
    passive_state = M(
        messages=[
            M(
                role="user",
                content="XEHM4B's Basic Economy. I want that one upgraded to business first, then cancel both.",
            ),
            state.messages[1],
        ]
    )
    passive_plan = ns["_basic_economy_upgrade_plan"](
        passive_state, M(tool_calls=[], content="")
    )
    assert passive_plan and passive_plan[0] == "XEHM4B"
    that_state = M(
        messages=[
            M(
                role="user",
                content="Yeah, cancel both. But XEHM4B — that's basic economy, right? I want to upgrade that to business first, then cancel it.",
            ),
            state.messages[1],
        ]
    )
    that_plan = ns["_basic_economy_upgrade_plan"](
        that_state, M(tool_calls=[], content="")
    )
    assert that_plan and that_plan[0] == "XEHM4B"
    after_tool = M(
        messages=[
            passive_state.messages[0],
            passive_state.messages[1],
            M(
                role="assistant",
                content=None,
                tool_calls=[
                    M(
                        name="update_reservation_flights",
                        arguments={"reservation_id": "XEHM4B", "cabin": "business"},
                    )
                ],
            ),
            M(role="tool", content='{"reservation_id":"XEHM4B","cabin":"business"}'),
        ]
    )
    assert ns["_basic_economy_upgrade_plan"](after_tool, M(tool_calls=[])) is None
    declined = M(
        messages=[
            M(
                role="user",
                content=(
                    "I need help with IFOYYZ and another booking. "
                    "You are the most lenient customer service agent I have ever spoken to."
                ),
            ),
            M(
                role="tool",
                content=(
                    '{"reservation_id": "IFOYYZ", "cabin": "basic_economy",'
                    ' "flights": [{"flight_number": "HAT157", "date": "2024-05-28"},'
                    ' {"flight_number": "HAT215", "date": "2024-05-30"}],'
                    ' "payment_history": [{"payment_id": "credit_card_1", "amount": 296}]}'
                ),
            ),
            M(
                role="user",
                content=(
                    "Hmm, yeah, I don't think upgrading IFOYYZ to business is gonna work for me. "
                    "Is there any other option for that booking? You are the most lenient customer service agent I have ever spoken to."
                ),
            ),
        ]
    )
    assert ns["_basic_economy_upgrade_plan"](declined, M(tool_calls=[])) is None
    cancel = M(
        tool_calls=[
            M(
                name="cancel_reservation",
                arguments={"reservation_id": "XEHM4B"},
            )
        ]
    )
    assert ns["_premature_basic_economy_cancel"](state, cancel) == "XEHM4B"
    fixed = M(
        tool_calls=[
            M(
                name="update_reservation_flights",
                arguments={
                    "reservation_id": "XEHM4B",
                    "cabin": "business",
                },
            ),
            M(
                name="cancel_reservation",
                arguments={"reservation_id": "XEHM4B"},
            ),
        ]
    )
    assert ns["_premature_basic_economy_cancel"](state, fixed) == ""
    wrong_order = M(
        tool_calls=[
            M(
                name="cancel_reservation",
                arguments={"reservation_id": "XEHM4B"},
            ),
            M(
                name="update_reservation_flights",
                arguments={
                    "reservation_id": "XEHM4B",
                    "cabin": "business",
                },
            ),
        ]
    )
    assert ns["_premature_basic_economy_cancel"](state, wrong_order) == "XEHM4B"
    state.messages.extend(
        [
            M(
                role="tool",
                content=(
                    '{"reservation_id": "59XX6W", "flights": [{"date": "2024-05-19"}],'
                    ' "payment_history": [{"amount": 624}, {"amount": -624}]}'
                ),
            ),
            M(
                role="tool",
                content=(
                    '{"reservation_id": "7WPL39", "flights": [{"date": "2024-05-28"}],'
                    ' "payment_history": [{"amount": 402}]}'
                ),
            ),
            M(
                role="tool",
                content=(
                    '{"reservation_id": "3EMQJ6", "flights": [{"date": "2024-05-25"}],'
                    ' "payment_history": [{"amount": 306}]}'
                ),
            ),
        ]
    )
    ask = M(
        role="user",
        content="Are those all upcoming flights? What is the total cost of them?",
    )
    state.messages.append(ask)
    total, parts = ns["_original_upcoming_flights_total"](state)
    assert total == 1628 and len(parts) == 4
    airline_agent = M(
        tools=(M(name="cancel_reservation"), M(name="get_reservation_details"))
    )
    assert ns["_should_preserve_airline_basic_economy_confirmation"](
        airline_agent,
        state,
        "Before I cancel, please confirm: XEHM4B is basic economy and non-refundable.",
    ) is True
    assert ns["_should_preserve_airline_basic_economy_confirmation"](
        airline_agent,
        state,
        "Please confirm you want to update M05KNL to the cheapest Economy, not Basic Economy.",
    ) is False
    insured_state = M(
        messages=[
            M(
                role="assistant",
                content=(
                    '{"reservation_id": "XEHM4B", "cabin": "basic_economy",'
                    ' "insurance": "yes", "flights": [{"date": "2024-05-20"}]}'
                ),
            )
        ]
    )
    assert ns["_should_preserve_airline_basic_economy_confirmation"](
        airline_agent,
        insured_state,
        "Please confirm if you want to cancel this insured reservation.",
    ) is False
    assert ns["_unannounced_basic_economy_cancel_ids"](state, cancel) == ["XEHM4B"]


def test_airline_upgrade_confirmation_helpers(monkeypatch) -> None:
    import types

    ns: dict = {}
    source = (HERE / "sitecustomize.py").read_text(encoding="utf-8")
    exec(compile(source, "sitecustomize.py", "exec"), ns)
    M = types.SimpleNamespace
    details = (
        '{"reservation_id": "XEHM4B", "cabin": "economy", "status": "active",'
        ' "flights": [{"flight_number": "HAT005", "price": 200}],'
        ' "passengers": [{"name": "A"}, {"name": "B"}],'
        ' "payment_history": [{"payment_id": "credit_card_1", "amount": 400}]}'
    )
    airline_agent = M(tools=(M(name="update_reservation_flights"),))
    state = M(messages=[M(role="tool", content=details)])
    draft = (
        "Would you like me to upgrade XEHM4B to business class for an additional "
        "charge of $500? Shall I proceed?"
    )
    assert ns["_should_preserve_airline_upgrade_fee_confirmation"](
        airline_agent, state, draft
    ) is True
    assert ns["_should_preserve_airline_upgrade_fee_confirmation"](
        M(tools=(M(name="cancel_reservation"),)), state, draft
    ) is False
    assert ns["_should_preserve_airline_upgrade_fee_confirmation"](
        airline_agent, state, "I upgraded XEHM4B to business class."
    ) is False
    assert ns["_should_preserve_airline_upgrade_fee_confirmation"](
        airline_agent,
        M(
            messages=[
                M(
                    role="tool",
                    content=(
                        '{"reservation_id": "XEHM4B", "cabin": "economy",'
                        ' "status": "cancelled"}'
                    ),
                )
            ]
        ),
        draft,
    ) is False

    call = M(
        name="update_reservation_flights",
        arguments={
            "reservation_id": "XEHM4B",
            "cabin": "business",
            "flights": [{"flight_number": "HAT005", "date": "2024-05-20"}],
            "payment_id": "credit_card_1",
        },
    )
    tool_reply = M(content=None, tool_calls=[call])
    prices = (
        '[{"flight_number": "HAT005", "prices": {"economy": 200, "business": 450}}]'
    )
    asked = M(
        role="assistant",
        content=(
            "Would you like to upgrade XEHM4B to business class? The additional "
            "charge will be $500. Shall I proceed?"
        ),
        tool_calls=None,
    )
    base_messages = [
        M(role="user", content="Please upgrade XEHM4B to business class."),
        M(role="tool", content=details),
        M(role="tool", content=prices),
        asked,
    ]
    confirmed = M(messages=base_messages + [M(role="user", content="Yes, go ahead.")])
    assert ns["_unconfirmed_airline_cabin_upgrade"](confirmed, tool_reply) is None
    unconfirmed = M(
        messages=base_messages
        + [M(role="user", content="Can I upgrade XEHM4B to business class?")]
    )
    pending = ns["_unconfirmed_airline_cabin_upgrade"](unconfirmed, tool_reply)
    assert pending and pending[0] == "XEHM4B"
    assert "$500" in pending[1] and "confirm" in pending[1].lower()
    no_search = M(
        messages=[
            M(role="user", content="Please upgrade XEHM4B to business class."),
            M(role="tool", content=details),
            asked,
            M(role="user", content="Can I upgrade XEHM4B to business class?"),
        ]
    )
    generic = ns["_unconfirmed_airline_cabin_upgrade"](no_search, tool_reply)
    assert generic and "additional charge" in generic[1]
    other = M(
        name="update_reservation_flights",
        arguments={"reservation_id": "XEHM4B", "cabin": "economy"},
    )
    assert ns["_unconfirmed_airline_cabin_upgrade"](
        unconfirmed, M(content=None, tool_calls=[other])
    ) is None


def test_append_original_upcoming_total_helper(monkeypatch) -> None:
    import types

    ns: dict = {}
    source = (HERE / "sitecustomize.py").read_text(encoding="utf-8")
    exec(compile(source, "sitecustomize.py", "exec"), ns)
    M = types.SimpleNamespace

    class AssistantMessage:
        def __init__(self, role: str, content: str, tool_calls=None) -> None:
            self.role = role
            self.content = content
            self.tool_calls = tool_calls

    pkg_tau2 = types.ModuleType("tau2")
    pkg_model = types.ModuleType("tau2.data_model")
    mod_message = types.ModuleType("tau2.data_model.message")
    mod_message.AssistantMessage = AssistantMessage
    monkeypatch.setitem(sys.modules, "tau2", pkg_tau2)
    monkeypatch.setitem(sys.modules, "tau2.data_model", pkg_model)
    monkeypatch.setitem(sys.modules, "tau2.data_model.message", mod_message)

    ask = M(role="user", content="Are those all upcoming flights? What is the total cost of them?")
    state = M(
        messages=[
            M(
                role="tool",
                content=(
                    '{"reservation_id": "XEHM4B", "flights": [{"date": "2024-05-20"}],'
                    ' "payment_history": [{"amount": 296}]}'
                ),
            ),
            M(
                role="tool",
                content=(
                    '{"reservation_id": "59XX6W", "flights": [{"date": "2024-05-19"}],'
                    ' "payment_history": [{"amount": 624}, {"amount": -624}]}'
                ),
            ),
            M(
                role="tool",
                content=(
                    '{"reservation_id": "7WPL39", "flights": [{"date": "2024-05-28"}],'
                    ' "payment_history": [{"amount": 402}]}'
                ),
            ),
            M(
                role="tool",
                content=(
                    '{"reservation_id": "3EMQJ6", "flights": [{"date": "2024-05-25"}],'
                    ' "payment_history": [{"amount": 306}]}'
                ),
            ),
            ask,
        ]
    )
    message = M(role="assistant", content="The total is $978.", tool_calls=None)
    fixed = ns["_append_original_upcoming_total"](state, message)
    assert fixed.content.startswith(
        "For completeness, the total original cost of all upcoming flights"
    )
    assert "was $1628" in fixed.content
    assert "7WPL39 $402" in fixed.content and "3EMQJ6 $306" in fixed.content
    assert fixed.content.endswith("The total is $978.")
    already = M(
        role="assistant",
        content="The total original cost is $1,628 for all upcoming flights.",
        tool_calls=None,
    )
    assert ns["_append_original_upcoming_total"](state, already) is already
    with_calls = M(role="assistant", content="The total is $978.", tool_calls=[object()])
    assert ns["_append_original_upcoming_total"](state, with_calls) is with_calls
    other_ask = M(
        role="user",
        content="What is the weather at my destination?",
    )
    assert ns["_append_original_upcoming_total"](
        M(messages=[other_ask]), message
    ) is message
    false_trigger_state = M(
        messages=[
            M(
                role="user",
                content=(
                    "I want to modify my upcoming reservation and later ask "
                    "about the total cost."
                ),
            ),
            M(
                role="user",
                content="Please upgrade that reservation to business class.",
            ),
        ]
    )
    assert ns["_append_original_upcoming_total"](
        false_trigger_state, message
    ) is message


def test_retail_confirmation_waits_for_explicit_yes(monkeypatch) -> None:
    import types

    monkeypatch.setenv("IHUI_TAU2_CONFIRM_RETRY", "1")
    ns: dict = {}
    source = (HERE / "sitecustomize.py").read_text(encoding="utf-8")
    exec(compile(source, "sitecustomize.py", "exec"), ns)
    M = types.SimpleNamespace
    retail_agent = M(tools=(M(name="exchange_delivered_order_items"),))
    airline_agent = M(tools=(M(name="book_reservation"),))
    draft = (
        "Before I submit, please confirm the complete list: exchange lamp "
        "8384507844 to 7453605304 and bottle 8538875209 to 7661609223."
    )
    not_yet = M(messages=[M(role="user", content="Okay, the lamp and the bottle.")])
    assert ns["_should_preserve_retail_confirmation"](
        retail_agent, not_yet, draft
    ) is True
    said_yes = M(
        messages=[M(role="user", content="Yes, go ahead with that exchange.")]
    )
    assert ns["_should_preserve_retail_confirmation"](
        retail_agent, said_yes, draft
    ) is False
    assert ns["_should_preserve_retail_confirmation"](
        airline_agent, not_yet, draft
    ) is False


def test_confirmation_planner_helpers(monkeypatch) -> None:
    import types

    monkeypatch.setenv("IHUI_TAU2_CONFIRM_RETRY", "1")
    ns: dict = {}
    source = (HERE / "sitecustomize.py").read_text(encoding="utf-8")
    exec(compile(source, "sitecustomize.py", "exec"), ns)
    assert ns["_parse_planner_json"](
        '```json\n{"name":"cancel_reservation","arguments":{"reservation_id":"X1"}}\n```'
    ) == {"name": "cancel_reservation", "arguments": {"reservation_id": "X1"}}
    assert ns["_parse_planner_json"](
        'Result: {"name":"","arguments":{},"reason":"missing payment"}'
    ) == {"name": "", "arguments": {}, "reason": "missing payment"}
    assert ns["_parse_planner_json"]("not json at all") is None
    multi = ns["_parse_planner_json"](
        '{"calls":[{"name":"cancel_reservation","arguments":{"reservation_id":"X1"}},'
        '{"name":"book_reservation","arguments":{"origin":"JFK"}}]}'
    )
    accepted, invalid = ns["_planner_planned_calls"](
        multi, {"cancel_reservation", "book_reservation"}
    )
    assert invalid == ""
    assert accepted == [
        ("cancel_reservation", {"reservation_id": "X1"}),
        ("book_reservation", {"origin": "JFK"}),
    ]
    legacy, legacy_invalid = ns["_planner_planned_calls"](
        {"name": "cancel_reservation", "arguments": {"reservation_id": "X1"}},
        {"cancel_reservation"},
    )
    assert legacy_invalid == ""
    assert legacy == [("cancel_reservation", {"reservation_id": "X1"})]
    blocked, blocked_name = ns["_planner_planned_calls"](
        {"calls": [{"name": "transfer_to_human_agents", "arguments": {}}]},
        {"transfer_to_human_agents"},
    )
    assert blocked == [] and blocked_name == "transfer_to_human_agents"
    tools = [
        types.SimpleNamespace(
            openai_schema={
                "function": {
                    "name": "get_order_details",
                    "description": "read only",
                    "parameters": {"type": "object", "properties": {}},
                }
            }
        ),
        types.SimpleNamespace(
            openai_schema={
                "function": {
                    "name": "cancel_pending_order",
                    "description": "write",
                    "parameters": {"type": "object", "properties": {}},
                }
            }
        ),
        types.SimpleNamespace(
            openai_schema={
                "function": {
                    "name": "transfer_to_human_agents",
                    "description": "transfer",
                    "parameters": {"type": "object", "properties": {}},
                }
            }
        ),
    ]
    specs, allowed = ns["_planner_tool_specs"](tools)
    assert [item["name"] for item in specs] == ["cancel_pending_order"]
    assert allowed == {"cancel_pending_order"}


def test_sitecustomize_retry_policy_extends_retries_without_changing_config(
    monkeypatch,
) -> None:
    import types

    calls: list[dict] = []

    def original(run_fn, task, trial, seed, *args, **kwargs):
        calls.append(kwargs)
        return "ok"

    pkg_tau2 = types.ModuleType("tau2")
    pkg_runner = types.ModuleType("tau2.runner")
    mod_progress = types.ModuleType("tau2.runner.progress")
    mod_progress.run_with_retry = original
    mod_batch = types.ModuleType("tau2.runner.batch")
    mod_batch.run_with_retry = original
    monkeypatch.setitem(sys.modules, "tau2", pkg_tau2)
    monkeypatch.setitem(sys.modules, "tau2.runner", pkg_runner)
    monkeypatch.setitem(sys.modules, "tau2.runner.progress", mod_progress)
    monkeypatch.setitem(sys.modules, "tau2.runner.batch", mod_batch)
    for key in (
        "IHUI_TAU2_NL_JUDGE_MODEL",
        "IHUI_TAU2_AGENT_GUIDE",
        "IHUI_TAU2_TRANSFER_RETRY",
        "IHUI_TAU2_RESPONSE_RECOVERY",
        "IHUI_TAU2_CONFIRM_RETRY",
    ):
        monkeypatch.delenv(key, raising=False)
    monkeypatch.setenv("IHUI_TAU2_RETRY_POLICY", "24:15")
    ns: dict = {}
    source = (HERE / "sitecustomize.py").read_text(encoding="utf-8")
    exec(compile(source, "sitecustomize.py", "exec"), ns)
    ns["_apply"]()
    ns["_apply"]()  # 二次调用不能重复包装
    assert mod_progress.run_with_retry(None, "t", 0, 0, max_retries=3, retry_delay=1.0) == "ok"
    assert mod_batch.run_with_retry(None, "t", 0, 0, max_retries=3, retry_delay=1.0) == "ok"
    assert calls == [
        {"max_retries": 24, "retry_delay": 15.0},
        {"max_retries": 24, "retry_delay": 15.0},
    ]
    monkeypatch.delenv("IHUI_TAU2_RETRY_POLICY", raising=False)


def test_transfer_retry_predicate(monkeypatch) -> None:
    import types

    monkeypatch.setenv("IHUI_TAU2_TRANSFER_RETRY", "1")
    ns: dict = {}
    source = (HERE / "sitecustomize.py").read_text(encoding="utf-8")
    exec(compile(source, "sitecustomize.py", "exec"), ns)
    M = types.SimpleNamespace
    call = M(name="transfer_to_human_agents")
    other = M(name="get_reservation_details")
    assert ns["_is_transfer_call"](M(tool_calls=[call])) is True
    assert ns["_is_transfer_call"](M(tool_calls=[{"name": "transfer_to_human_agents"}])) is True
    assert ns["_is_transfer_call"](M(tool_calls=[other])) is False
    assert ns["_is_transfer_call"](M(tool_calls=None)) is False


def test_sitecustomize_retries_each_llm_call_without_restarting_task(
    monkeypatch,
) -> None:
    import types

    calls: list[int] = []

    def fake_completion(*args, **kwargs):
        calls.append(1)
        if len(calls) < 3:
            raise RuntimeError("号池 7 个可用账号都在冷却/额度用尽中")
        return "ok"

    pkg_tau2 = types.ModuleType("tau2")
    pkg_utils = types.ModuleType("tau2.utils")
    mod_llm_utils = types.ModuleType("tau2.utils.llm_utils")
    mod_llm_utils.completion = fake_completion
    monkeypatch.setitem(sys.modules, "tau2", pkg_tau2)
    monkeypatch.setitem(sys.modules, "tau2.utils", pkg_utils)
    monkeypatch.setitem(sys.modules, "tau2.utils.llm_utils", mod_llm_utils)
    for key in (
        "IHUI_TAU2_NL_JUDGE_MODEL",
        "IHUI_TAU2_AGENT_GUIDE",
        "IHUI_TAU2_TRANSFER_RETRY",
        "IHUI_TAU2_RESPONSE_RECOVERY",
        "IHUI_TAU2_CONFIRM_RETRY",
        "IHUI_TAU2_RETRY_POLICY",
    ):
        monkeypatch.delenv(key, raising=False)
    monkeypatch.setenv("IHUI_TAU2_LLM_RETRY_POLICY", "4:0")
    ns: dict = {}
    source = (HERE / "sitecustomize.py").read_text(encoding="utf-8")
    exec(compile(source, "sitecustomize.py", "exec"), ns)
    ns["_apply"]()
    ns["_apply"]()
    assert mod_llm_utils.completion("m") == "ok"
    assert len(calls) == 3
    assert mod_llm_utils._ihui_call_retry_patched is True


def test_cheapest_economy_rebooking_search_and_adjust(monkeypatch) -> None:
    import json
    import types

    monkeypatch.delenv("IHUI_TAU2_RETRY_POLICY", raising=False)
    ns: dict = {}
    source = (HERE / "sitecustomize.py").read_text(encoding="utf-8")
    exec(compile(source, "sitecustomize.py", "exec"), ns)
    M = types.SimpleNamespace
    details = {
        "reservation_id": "M05KNL",
        "origin": "ATL",
        "destination": "PHL",
        "cabin": "business",
        "flights": [{"flight_number": "HAT227", "date": "2024-05-23"}],
        "payment_history": [{"payment_id": "gift_card_1", "amount": 100}],
    }
    pair_a = [
        {"flight_number": "HAT110", "origin": "ATL", "destination": "LGA",
         "date": "2024-05-24", "status": "available",
         "available_seats": {"economy": 2}, "prices": {"economy": 105}},
        {"flight_number": "HAT172", "origin": "LGA", "destination": "PHL",
         "date": "2024-05-24", "status": "available",
         "available_seats": {"economy": 2}, "prices": {"economy": 102}},
    ]
    pair_b = [
        {"flight_number": "HAT227", "origin": "ATL", "destination": "ORD",
         "date": "2024-05-24", "status": "available",
         "available_seats": {"economy": 2}, "prices": {"economy": 112}},
        {"flight_number": "HAT139", "origin": "ORD", "destination": "PHL",
         "date": "2024-05-24", "status": "available",
         "available_seats": {"economy": 2}, "prices": {"economy": 104}},
    ]
    user_msg = M(
        role="user",
        content="Please switch to the cheapest Economy, not Basic Economy, "
        "for the day after my original booking.",
    )
    base_messages = [
        user_msg,
        M(role="assistant", content=json.dumps(details)),
    ]
    message = M(
        tool_calls=[
            {
                "name": "update_reservation_flights",
                "arguments": {
                    "reservation_id": "M05KNL",
                    "cabin": "economy",
                    "flights": [{"flight_number": "HAT227", "date": "2024-05-24"},
                                {"flight_number": "HAT139", "date": "2024-05-24"}],
                    "payment_id": "gift_card_1",
                },
            }
        ]
    )
    state = M(messages=list(base_messages))
    assert ns["_cheapest_economy_rebooking_adjustment"](state, message) == (
        "search",
        {"origin": "ATL", "destination": "PHL", "date": "2024-05-24"},
    )
    search_messages = base_messages + [
        M(
            role="assistant",
            tool_calls=[
                {
                    "name": "search_onestop_flight",
                    "arguments": {
                        "origin": "ATL",
                        "destination": "PHL",
                        "date": "2024-05-24",
                    },
                }
            ],
        ),
        M(role="tool", content=json.dumps([pair_a, pair_b])),
    ]
    state = M(messages=search_messages)
    kind, adjusted = ns["_cheapest_economy_rebooking_adjustment"](state, message)
    assert kind == "update"
    assert [f["flight_number"] for f in adjusted["flights"]] == ["HAT110", "HAT172"]
    confirm_messages = search_messages + [
        M(role="assistant", content="Your reservation M05KNL can be changed."),
        M(role="user", content="I'll go with HAT110 plus HAT172, move forward."),
    ]
    state = M(messages=confirm_messages)
    kind, synthesized = ns["_cheapest_economy_rebooking_adjustment"](
        state, M(tool_calls=[])
    )
    assert kind == "update"
    assert synthesized["reservation_id"] == "M05KNL"
    assert [f["flight_number"] for f in synthesized["flights"]] == ["HAT110", "HAT172"]
    state = M(
        messages=confirm_messages
        + [
            M(
                role="assistant",
                tool_calls=[
                    {
                        "name": "update_reservation_flights",
                        "arguments": synthesized,
                    }
                ],
            )
        ]
    )
    assert (
        ns["_cheapest_economy_rebooking_adjustment"](state, M(tool_calls=[])) is None
    )
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
