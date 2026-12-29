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
    assert "cancel_reservation" in AIRLINE_GUARDRAILS
    assert "created_at >= 2024-05-14T15:00:00" in AIRLINE_GUARDRAILS
    assert "exchange_delivered_order_items" in RETAIL_GUARDRAILS
    assert "explicit \"yes\"" in RETAIL_GUARDRAILS
    assert "enable_roaming" in TELECOM_GUARDRAILS
    assert "refuel_data" in TELECOM_GUARDRAILS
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
    monkeypatch.setitem(sys.modules, "tau2", pkg_tau2)
    monkeypatch.setitem(sys.modules, "tau2.runner", pkg_runner)
    monkeypatch.setitem(sys.modules, "tau2.runner.progress", mod_progress)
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
    assert calls == [{"max_retries": 24, "retry_delay": 15.0}]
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
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
