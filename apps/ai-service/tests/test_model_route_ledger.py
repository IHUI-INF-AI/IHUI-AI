# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""零付费模型路由台账 CLI 的回归锁（2026-12-17 立）。"""

from __future__ import annotations

import importlib.util
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
_LEDGER = ROOT / "scripts" / "model_route_ledger.py"


def _load():
    spec = importlib.util.spec_from_file_location("model_route_ledger", _LEDGER)
    mod = importlib.util.module_from_spec(spec)
    assert spec.loader is not None
    # dataclass 在 3.12 依赖 sys.modules[cls.__module__]，importlib 手工加载必须自登记。
    sys.modules[spec.name] = mod
    spec.loader.exec_module(mod)
    return mod


ledger = _load()


def _write(tmp_path: Path, name: str, payload: dict) -> Path:
    p = tmp_path / name
    p.write_text(json.dumps(payload, ensure_ascii=False), encoding="utf-8")
    return p


def test_parse_golden_result_row_fields(tmp_path):
    p = _write(
        tmp_path,
        "fc-golden-shadow-full50-20261217.json",
        {
            "model": "workbuddy/hy4flash",
            "passed": 38,
            "total": 50,
            "graded": 44,
            "skipped_count": 6,
            "aborted_due_to_supply": True,
        },
    )
    row = ledger.parse_result(p, json.loads(p.read_text(encoding="utf-8")))
    assert row is not None
    assert row.model == "workbuddy/hy4flash"
    assert row.route == "workbuddy"
    assert row.task == ledger.TASK_PRODUCT
    assert (row.passed, row.graded, row.skipped) == (38, 44, 6)
    assert row.status == "判定"
    assert row.rate == round(38 / 44, 4)


def test_zero_graded_result_is_undetermined(tmp_path):
    p = _write(
        tmp_path,
        "fc-shadow-p0fix-036c.json",
        {"model": "workbuddy/hy4flash", "passed": 0, "total": 0, "graded": 0, "skipped_count": 0},
    )
    row = ledger.parse_result(p, json.loads(p.read_text(encoding="utf-8")))
    assert row is not None
    assert row.status == "未判定"
    assert row.rate is None


def test_agentic_result_uses_bench_suite_task_name(tmp_path):
    p = _write(
        tmp_path,
        "agentic-web-base-smoke-20261217.json",
        {
            "bench": "bfcl-v4-agentic-web-search",
            "suite": "web_search_base",
            "total_cases": 100,
            "executed": 100,
            "passed": 80,
            "accuracy": 0.8,
            "aborted_due_to_supply": False,
            "model": "workbuddy/hy4flash",
        },
    )
    row = ledger.parse_result(p, json.loads(p.read_text(encoding="utf-8")))
    assert row is not None
    assert row.task == "bfcl-v4-agentic-web-search/web_search_base"
    assert row.rate == 0.8
    assert row.graded == 100


def test_full200_result_uses_full_item_pass(tmp_path):
    p = _write(
        tmp_path,
        "agentloop-bfcl-full200-glm54-merged.json",
        {"model": "glm-5.4", "items": 200, "fullItemPass": 134, "score200": 67.0},
    )
    row = ledger.parse_result(p, json.loads(p.read_text(encoding="utf-8")))
    assert row is not None
    assert row.task == ledger.TASK_FULL200
    assert row.route == "admin-pool"
    assert (row.passed, row.graded) == (134, 200)
    assert row.rate == round(134 / 200, 4)


def test_single_turn_full_result_uses_total_valid_and_infra(tmp_path):
    p = _write(
        tmp_path,
        "single-all13-full-20261223.json",
        {
            "bench": "bfcl-v4-single-turn-full",
            "model": "doubao/person-glm-5-4",
            "total": 3641,
            "valid": 2980,
            "infra": 0,
        },
    )
    row = ledger.parse_result(p, json.loads(p.read_text(encoding="utf-8")))
    assert row is not None
    assert row.task == ledger.TASK_SINGLE_FULL
    assert row.route == "doubao"
    assert (row.passed, row.graded, row.skipped) == (2980, 3641, 0)
    assert row.status == "判定"
    assert row.rate == round(2980 / 3641, 4)


def test_summarize_prefers_latest_judged_reading():
    older = ledger._row("workbuddy/hy4flash", ledger.TASK_PRODUCT, 30, 50, 40, 10, False, "a.json", 1.0)
    aborted = ledger._row("workbuddy/hy4flash", ledger.TASK_PRODUCT, 0, 50, 0, 50, True, "b.json", 3.0)
    judged = ledger._row("workbuddy/hy4flash", ledger.TASK_PRODUCT, 38, 50, 44, 6, True, "c.json", 2.0)
    rows = ledger.summarize([older, aborted, judged])
    assert len(rows) == 1
    assert rows[0].file == "c.json"
    assert rows[0].passed == 38


def test_summarize_prefers_full_coverage_over_newer_subset():
    full = ledger._row("workbuddy/hy4flash", ledger.TASK_PRODUCT, 38, 50, 44, 6, True, "full50.json", 1.0)
    subset = ledger._row("workbuddy/hy4flash", ledger.TASK_PRODUCT, 0, 1, 1, 0, False, "subset.json", 9.0)
    rows = ledger.summarize([full, subset])
    assert len(rows) == 1
    assert rows[0].file == "full50.json"
    assert rows[0].passed == 38


def test_cli_json_and_markdown_output(tmp_path, capsys):
    _write(
        tmp_path,
        "fc-golden-shadow-full50-20261217.json",
        {"model": "workbuddy/hy4flash", "passed": 38, "total": 50, "graded": 44, "skipped_count": 6},
    )
    _write(
        tmp_path,
        "agentloop-bfcl-full200-glm54.json",
        {"model": "glm-5.4", "items": 200, "fullItemPass": 134},
    )

    assert ledger.main(["--dir", str(tmp_path), "--json"]) == 0
    parsed = json.loads(capsys.readouterr().out)
    assert {row["task"] for row in parsed} == {ledger.TASK_PRODUCT, ledger.TASK_FULL200}
    by_model = {row["model"]: row for row in parsed}
    assert by_model["workbuddy/hy4flash"]["rate"] == round(38 / 44, 4)
    assert by_model["glm-5.4"]["rate"] == round(134 / 200, 4)

    assert ledger.main(["--dir", str(tmp_path)]) == 0
    md = capsys.readouterr().out
    assert "| 模型 | 路由 | 任务类型 | 通过/可判 | 成功率 | 状态 | 来源 |" in md
    assert "| workbuddy/hy4flash | workbuddy | product-regression-50 | 38/44 | 86.4% |" in md
    assert "| glm-5.4 | admin-pool | bfcl-v4-multi-turn-200 | 134/200 | 67.0% |" in md


def test_repo_results_dir_loads_non_empty():
    rows = ledger.load_rows(ledger.DEFAULT_RESULTS_DIR)
    assert len(rows) > 0
    tasks = {r.task for r in rows}
    assert ledger.TASK_PRODUCT in tasks
    assert ledger.TASK_FULL200 in tasks