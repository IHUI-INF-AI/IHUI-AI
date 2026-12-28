# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""运行时生效值探针的判据。

立因（2026-12-05 第三十三批）：代码默认、`.env` 覆盖、实际生效值三列对账，
此前没有任何机器判据 —— 台账说已开、代码默认 true、探针判 WIRED-FN 三项全绿，
而 `.env` 里一行 `X=false` 就能让它实际不跑。
"""

from __future__ import annotations

from bench.probe_runtime_effective import (
    EffectiveRow,
    build_const_env,
    classify,
    normalize_flag,
    parse_env_file,
    scan_env_defaults,
    scan_function_empty_defaults,
)


def test_normalize_flag_maps_truthy_and_falsy() -> None:
    assert normalize_flag("TRUE") == "ON"
    assert normalize_flag("  Yes ") == "ON"
    assert normalize_flag("off") == "OFF"
    assert normalize_flag("0") == "OFF"


def test_normalize_flag_keeps_numbers() -> None:
    """数值阈值不是布尔开关，原样返回，不能被折成 ON/OFF。"""
    assert normalize_flag("100") == "100"
    assert normalize_flag("0.5") == "0.5"


def test_parse_env_file_skips_comments_and_garbage(tmp_path) -> None:
    env = tmp_path / ".env"
    env.write_text(
        "# 注释\n\nA=1\nB = 'on' \n这不是键值\n=空键\nC=true\n",
        encoding="utf-8",
    )
    parsed = parse_env_file(str(env))
    assert parsed == {"A": "1", "B": "'on'", "C": "true"}


def test_parse_env_file_missing_returns_empty(tmp_path) -> None:
    assert parse_env_file(str(tmp_path / "不存在.env")) == {}


def test_scan_env_defaults_handles_both_call_forms() -> None:
    files = {
        "a.py": [
            'x = os.environ.get("FOO_ENABLED", "1")',
            'y = os.getenv("BAR_ENABLED", "on")',
        ]
    }
    found = scan_env_defaults(files)
    assert found["FOO_ENABLED"] == ["1"]
    assert found["BAR_ENABLED"] == ["on"]


def test_scan_env_defaults_records_missing_default_as_empty() -> None:
    """没有默认值的读取（不配置就是 None）不能被当成默认值空串。"""
    files = {"a.py": ['x = os.environ.get("BAZ_ENABLED")']}
    assert scan_env_defaults(files)["BAZ_ENABLED"] == [""]


def test_scan_env_defaults_handles_multiline_call() -> None:
    """`os.environ.get(` 换行后才写 env 名与默认值 —— 逐行扫会整批漏掉。

    第三十五批的起因：38 条 NO-FIELD 里绝大多数是这一型（如 agent_loop_v2 的
    世界状态开关），逐行扫抓不到默认值，读数上看起来像「判不出」。
    """
    files = {
        "a.py": [
            "def f():",
            "    return os.environ.get(",
            '        "MULTILINE_ENABLED", "true"',
            "    ).strip().lower() in ('on', '1')",
        ]
    }
    assert scan_env_defaults(files)["MULTILINE_ENABLED"] == ["true"]


def test_scan_env_defaults_resolves_module_constant() -> None:
    """env 名存模块常量、读取时传常量 —— 本仓主流写法之一（第三十六批补上）。

    context_anchor_check / provider_capability_snapshot / compaction_canary 等
    都是这一型，只认字面量会让整类落进「判不出」。
    """
    files = {
        "a.py": [
            'ANCHOR_CHECK_ENV = "AGENT_CONTEXT_ANCHOR_CHECK_ENABLED"',
            "",
            "def f():",
            '    return os.environ.get(ANCHOR_CHECK_ENV, "true").strip().lower() in ("on",)',
        ]
    }
    assert scan_env_defaults(files)["AGENT_CONTEXT_ANCHOR_CHECK_ENABLED"] == ["true"]


def test_scan_env_defaults_ignores_non_env_constants() -> None:
    """值不是全大写 env 名的常量不能被当成 env 名。"""
    files = {
        "a.py": [
            'ACCOUNT_ENTRY = "AccountEntry"',
            'x = os.environ.get(ACCOUNT_ENTRY, "1")',
        ]
    }
    found = scan_env_defaults(files)
    assert "ACCOUNTENTRY" not in found
    assert "ACCOUNT_ENTRY" not in found


def test_classify_env_conflict_when_dotenv_contradicts_ledger() -> None:
    row = EffectiveRow(
        key="news_cron", env="NEWS_CRON_ENABLED", ledger_default="false", env_file="true"
    )
    assert classify(row) == "ENV-CONFLICT"


def test_classify_env_same_when_dotenv_matches_ledger() -> None:
    row = EffectiveRow(
        key="k", env="E_ENABLED", ledger_default="true", env_file="on"
    )
    assert classify(row) == "ENV-SAME"


def test_classify_ledger_gap_for_settings_field_mismatch() -> None:
    row = EffectiveRow(
        key="k",
        env="E_ENABLED",
        ledger_default="false",
        settings_field="e_enabled",
        settings_default="True",
    )
    assert classify(row) == "LEDGER-GAP"


def test_classify_multi_default_points_at_two_opposite_values() -> None:
    """双默认值是这一批真正抓到的那一类：AGENT_BUDGET_ENABLED 曾为 false | true。"""
    row = EffectiveRow(
        key="agent_budget",
        env="AGENT_BUDGET_ENABLED",
        ledger_default="true",
        code_default="false | true",
        code_seen=True,
    )
    assert classify(row) == "MULTI-DEFAULT"


def test_classify_code_gap_when_literal_differs_from_ledger() -> None:
    row = EffectiveRow(
        key="k",
        env="E_ENABLED",
        ledger_default="true",
        code_default="false",
        code_seen=True,
    )
    assert classify(row) == "CODE-GAP"


def test_classify_no_env_when_ledger_row_has_empty_env() -> None:
    row = EffectiveRow(key="k", env="", ledger_default="true")
    assert classify(row) == "NO-ENV"


def test_classify_empty_code_default_is_wrapper_not_gap() -> None:
    """代码读到空串不等于「默认关」。

    同一个空串，provider_capability_snapshot.fence_enabled 读出来返回 True
    （默认开），reranker._env_flag 读出来返回 False（默认关）—— 语义在调用方，
    静态扫不到就不许猜，判 WRAPPER 而不是 CODE-GAP。
    """
    row = EffectiveRow(
        key="provider_cap_snapshot_fence",
        env="PROVIDER_CAP_SNAPSHOT_FENCE_ENABLED",
        ledger_default="true",
        code_default="",
        code_seen=True,
    )
    assert classify(row) == "WRAPPER"


def test_classify_knob_for_numeric_ledger_default() -> None:
    """`0` 在 tool_budget_* 族里表示「这一维不拦」，不是布尔关。"""
    row = EffectiveRow(
        key="tool_budget_mcp_tool_limit",
        env="TOOL_BUDGET_MCP_TOOL_LIMIT",
        ledger_default="0",
    )
    assert classify(row) == "KNOB"


def test_scan_function_empty_defaults_reads_early_return() -> None:
    """默认值写在函数体早退分支里，从代码现解析，不靠人工登记。

    provider_capability_snapshot.fence_enabled 就是这一型：读到的 raw 为空时直接
    返回 True（默认开）。探针此前只能判 WRAPPER，现在能判出确切真假。
    """
    files = {
        "a.py": [
            'FENCE_ENV = "PROVIDER_CAP_SNAPSHOT_FENCE_ENABLED"',
            "",
            "def fence_enabled():",
            "    raw = os.environ.get(FENCE_ENV)",
            "    if raw is None or not raw.strip():",
            "        return True",
            "    return raw.strip().lower() not in ('0', 'off')",
        ]
    }
    found = scan_function_empty_defaults(files, build_const_env(files))
    assert found["PROVIDER_CAP_SNAPSHOT_FENCE_ENABLED"] == "true"


def test_scan_function_empty_defaults_ignores_truthiness_check() -> None:
    """`if raw: return True` 是「有值才为真」，语义正好相反，不能当成空串默认。

    放过的代价是整批结论翻面 —— 这条用例钉住 _is_empty_guard 只认判空/判 None。
    """
    files = {
        "a.py": [
            'FLAG_ENV = "SOME_FLAG_ENABLED"',
            "",
            "def f():",
            "    raw = os.environ.get(FLAG_ENV)",
            "    if raw:",
            "        return True",
            "    return False",
        ]
    }
    found = scan_function_empty_defaults(files, build_const_env(files))
    assert "SOME_FLAG_ENABLED" not in found


def test_scan_function_empty_defaults_skips_parameter_default() -> None:
    """`return default`（形参）不是固定默认值，默认值随调用点变，不能收。"""
    files = {
        "a.py": [
            'X_ENV = "SOME_X_ENABLED"',
            "",
            "def _env_flag(name, *, default=False):",
            "    raw = os.environ.get(name)",
            "    if raw is None or raw == '':",
            "        return default",
            "    return raw.strip().lower() in ('1', 'true')",
        ]
    }
    found = scan_function_empty_defaults(files, build_const_env(files))
    assert "SOME_X_ENABLED" not in found
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
