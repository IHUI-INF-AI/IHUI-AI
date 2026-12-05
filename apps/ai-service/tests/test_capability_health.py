# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""bench/capability_health 的判据测试。

被测对象是**编排层**：它不新增判据，只把台账、放量分类、接线探针三处结论
拼成一张健康快照。所以这里测的是「拼得对不对」——
四条结构等式能各红各绿、MISSING 能把结论打成 drift、探针跑不动必须落
undetermined 而不是冒充 healthy。
"""

from __future__ import annotations

import sys
from pathlib import Path

import pytest

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from bench import capability_health as health  # noqa: E402
from bench.probe_capability_wiring import ProbeRow  # noqa: E402


def _row(key: str, default: str = "false") -> dict[str, object]:
    return {"key": key, "env": f"{key.upper()}_ENABLED", "default": default}


@pytest.fixture
def fast_scan(monkeypatch):
    """体检一次要扫 1145 个 py 文件，判据测试不该为此等几十秒。

    真扫的覆盖面由 ``test_current_tree_is_healthy`` 那条端到端用例保证。
    """
    monkeypatch.setattr(health, "load_py_files", lambda _root: {})
    return None


def test_current_tree_is_healthy():
    """当前工作树的体检结论必须是 healthy —— 台账自洽是这条命令的存在意义。"""
    report = health.run_health()
    assert report["verdict"] == health.HEALTHY, report.get("failed_checks")
    assert report["pending"] == 0
    assert report["in_rollout"] == 0
    assert report["held"] == report["dispositions"]
    assert all(not c["extra"] for c in report["structure"])


def test_structure_checks_green_on_consistent_input(monkeypatch):
    monkeypatch.setattr(health, "DISPOSITIONS", {"a": ("hold-cost", "x")})
    checks = health.structure_checks([_row("a")], {"a"})
    assert all(not c["extra"] for c in checks), checks


def test_h1_catches_disposition_without_matrix_row(monkeypatch):
    monkeypatch.setattr(health, "DISPOSITIONS", {"a": ("hold-cost", "x"), "ghost": ("hold-cost", "y")})
    checks = {c["id"]: c for c in health.structure_checks([_row("a")], {"a"})}
    assert checks["H1"]["extra"] == ["ghost"]


def test_h2_catches_disposition_on_default_on_entry(monkeypatch):
    monkeypatch.setattr(health, "DISPOSITIONS", {"a": ("hold-cost", "x")})
    checks = {c["id"]: c for c in health.structure_checks([_row("a", default="true")], set())}
    assert checks["H2"]["extra"] == ["a"]


def test_h3_and_h4_catch_held_without_disposition(monkeypatch):
    monkeypatch.setattr(health, "DISPOSITIONS", {})
    checks = {c["id"]: c for c in health.structure_checks([_row("a")], {"a"})}
    assert checks["H3"]["extra"] == ["a"]
    assert checks["H4"]["extra"] == ["a"]


def test_missing_env_makes_drift(monkeypatch, fast_scan):
    """MISSING 是「代码里找不到 env 读取点」—— 比 GHOST-FN 严重,必须打成 drift。"""
    monkeypatch.setattr(health, "DISPOSITIONS", {"a": ("hold-cost", "x")})
    monkeypatch.setattr(health, "get_capability_matrix", lambda: [_row("a")])
    monkeypatch.setattr(health, "build_plan", lambda _rows: ([], [], [_row("a")]))
    monkeypatch.setattr(
        health,
        "probe_collect",
        lambda **_kw: [ProbeRow("a", "A_ENABLED", "hold-cost", "MISSING", [], 0, [])],
    )
    report = health.run_health()
    assert report["verdict"] == health.DRIFT
    assert [m["key"] for m in report["missing"]] == ["a"]
    assert report["failed_checks"] == [], "结构应全绿,drift 只能由 MISSING 造成"


def test_ghost_fn_alone_keeps_healthy(monkeypatch, fast_scan):
    """GHOST-FN 是分类不是缺陷:有开关无调用点,理由由台账 hold-* 回答。"""
    monkeypatch.setattr(health, "DISPOSITIONS", {"a": ("hold-design", "等真实触发路径")})
    monkeypatch.setattr(health, "get_capability_matrix", lambda: [_row("a")])
    monkeypatch.setattr(health, "build_plan", lambda _rows: ([], [], [_row("a")]))
    monkeypatch.setattr(
        health,
        "probe_collect",
        lambda **_kw: [ProbeRow("a", "A_ENABLED", "hold-design", "GHOST-FN", ["f"], 0, [])],
    )
    report = health.run_health()
    assert report["verdict"] == health.HEALTHY
    assert report["ghost_fn"][0]["key"] == "a"


def test_probe_failure_is_undetermined(monkeypatch):
    """探针跑不动 ⇒ 未判定,不得冒充 healthy。"""

    def _boom(**_kw):
        raise RuntimeError("扫描根不可读")

    monkeypatch.setattr(health, "probe_collect", _boom)
    report = health.run_health()
    assert report["verdict"] == health.UNDETERMINED
    assert "扫描根不可读" in report["reason"]


def test_multi_default_makes_drift(monkeypatch, fast_scan):
    """同一开关两个不同默认值,行为取决于调用路径 —— 必须打成 drift。

    第三十三批的 AGENT_BUDGET_ENABLED 就是这一型(主循环 true / 管理端点 false)。
    """
    from bench.probe_runtime_effective import EffectiveRow

    monkeypatch.setattr(health, "DISPOSITIONS", {"a": ("hold-cost", "x")})
    monkeypatch.setattr(health, "get_capability_matrix", lambda: [_row("a")])
    monkeypatch.setattr(health, "build_plan", lambda _rows: ([], [], [_row("a")]))
    monkeypatch.setattr(
        health,
        "probe_collect",
        lambda **_kw: [ProbeRow("a", "A_ENABLED", "hold-cost", "WIRED-FN", ["f"], 2, [])],
    )
    monkeypatch.setattr(
        health,
        "runtime_collect",
        lambda **_kw: [
            EffectiveRow(
                key="a",
                env="A_ENABLED",
                ledger_default="true",
                code_default="false | true",
                verdict="MULTI-DEFAULT",
            )
        ],
    )
    report = health.run_health()
    assert report["verdict"] == health.DRIFT
    assert report["runtime_multi_default"][0]["key"] == "a"


def test_env_conflict_alone_keeps_healthy(monkeypatch, fast_scan):
    """部署方显式覆盖是选择不是缺陷(.env 里把某条打开/关掉),记录但判 healthy。"""
    from bench.probe_runtime_effective import EffectiveRow

    monkeypatch.setattr(health, "DISPOSITIONS", {"a": ("hold-cost", "x")})
    monkeypatch.setattr(health, "get_capability_matrix", lambda: [_row("a")])
    monkeypatch.setattr(health, "build_plan", lambda _rows: ([], [], [_row("a")]))
    monkeypatch.setattr(
        health,
        "probe_collect",
        lambda **_kw: [ProbeRow("a", "A_ENABLED", "hold-cost", "WIRED-FN", ["f"], 2, [])],
    )
    monkeypatch.setattr(
        health,
        "runtime_collect",
        lambda **_kw: [
            EffectiveRow(
                key="a",
                env="A_ENABLED",
                ledger_default="false",
                env_file="true",
                effective="true",
                verdict="ENV-CONFLICT",
            )
        ],
    )
    report = health.run_health()
    assert report["verdict"] == health.HEALTHY
    assert report["runtime_env_conflicts"][0]["key"] == "a"
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
