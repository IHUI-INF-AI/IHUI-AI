# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""模型质量矩阵纯判据测试（不调模型、不联网）。"""

from __future__ import annotations

from bench.model_matrix import (
    CategoryStat,
    ModelSummary,
    judge_exit,
    pick_routing,
    render_markdown,
    summarize_model,
)


def _row(
    task_id: str,
    category: str,
    *,
    passed: bool,
    tokens: int = 100,
    duration_ms: float = 1000.0,
    error: str | None = None,
    models_seen: list[str] | None = None,
) -> dict[str, object]:
    return {
        "id": task_id,
        "category": category,
        "pass": passed,
        "tokens_used": tokens,
        "duration_ms": duration_ms,
        "error": error,
        "models_seen": models_seen or [],
    }


def test_summarize_scored_model() -> None:
    summary = summarize_model(
        "m-a",
        [
            _row("t1", "fix", passed=True, tokens=100),
            _row("t2", "fix", passed=False, tokens=300),
            _row("t3", "test", passed=True, tokens=200),
        ],
    )
    assert summary.verdict == "scored"
    assert summary.total == 3
    assert summary.passed == 2
    assert summary.pass_rate == 2 / 3
    assert summary.tokens == 600
    assert summary.categories["fix"] == CategoryStat(total=2, passed=1)
    assert summary.categories["test"] == CategoryStat(total=1, passed=1)


def test_all_errors_is_unjudged_not_zero_score() -> None:
    summary = summarize_model(
        "m-b",
        [
            _row("t1", "fix", passed=False, error="connection reset"),
            _row("t2", "fix", passed=False, error="timeout"),
        ],
    )
    assert summary.verdict == "unjudged"
    assert summary.passed == 0
    assert "全部 2 个任务异常" in summary.reason


def test_credential_failure_is_unjudged() -> None:
    rows = [_row(f"t{i}", "fix", passed=False, error="401 Unauthorized: api_key invalid") for i in range(9)]
    rows.append(_row("t9", "fix", passed=True))
    summary = summarize_model("m-c", rows)
    assert summary.verdict == "unjudged"
    assert "凭据" in summary.reason


def test_single_transient_auth_error_does_not_void_the_run() -> None:
    rows = [_row(f"t{i}", "fix", passed=True) for i in range(9)]
    rows.append(_row("t9", "fix", passed=False, error="401 Unauthorized"))
    summary = summarize_model("m-d", rows)
    assert summary.verdict == "scored"
    assert summary.passed == 9


def test_empty_results_is_unjudged() -> None:
    summary = summarize_model("m-e", [])
    assert summary.verdict == "unjudged"
    assert summary.total == 0
    assert "没有任务结果" in summary.reason


def test_routing_prefers_pass_rate_then_tokens() -> None:
    strong = summarize_model(
        "strong",
        [_row("t1", "fix", passed=True, tokens=900), _row("t2", "fix", passed=True, tokens=900)],
    )
    cheap = summarize_model(
        "cheap",
        [_row("t1", "fix", passed=True, tokens=100), _row("t2", "fix", passed=False, tokens=100)],
    )
    routing = pick_routing([cheap, strong])
    assert routing["fix"] == "strong"
    assert routing["overall"] == "strong"


def test_routing_tie_breaks_on_tokens() -> None:
    expensive = summarize_model(
        "expensive",
        [_row("t1", "fix", passed=True, tokens=900)],
    )
    cheap = summarize_model(
        "cheap",
        [_row("t1", "fix", passed=True, tokens=100)],
    )
    routing = pick_routing([expensive, cheap])
    assert routing["fix"] == "cheap"


def test_routing_skips_unjudged_and_missing_categories() -> None:
    unjudged = summarize_model("broken", [_row("t1", "fix", passed=False, error="boom")])
    only_test = summarize_model("test-only", [_row("t1", "test", passed=True)])
    routing = pick_routing([unjudged, only_test])
    assert "fix" not in routing
    assert routing["test"] == "test-only"
    assert routing["overall"] == "test-only"
    assert "broken" not in routing.values()


def test_judge_exit_three_states() -> None:
    scored = summarize_model("ok", [_row("t1", "fix", passed=True)])
    unjudged = summarize_model("no", [_row("t1", "fix", passed=False, error="no key")])
    assert judge_exit([unjudged]) == 2
    assert judge_exit([scored]) == 0
    assert judge_exit([scored], min_pass_rate=1.1) == 1


def test_markdown_declares_scope_and_unjudged() -> None:
    scored = summarize_model("ok", [_row("t1", "fix", passed=True)])
    unjudged = summarize_model("no", [_row("t1", "fix", passed=False, error="api_key missing")])
    text = render_markdown([scored, unjudged], pick_routing([scored, unjudged]))
    assert "不计算置信区间" in text
    assert "未判定" in text
    assert "api_key missing" in text
    assert "选型建议" in text


def test_model_summary_serialization_keeps_verdict() -> None:
    summary = ModelSummary(
        model="m",
        total=2,
        passed=1,
        errors=0,
        tokens=200,
        duration_ms=2000,
        categories={"fix": CategoryStat(total=2, passed=1)},
        verdict="scored",
    )
    payload = summary.to_dict()
    assert payload["verdict"] == "scored"
    assert payload["pass_rate"] == 0.5
    assert payload["categories"]["fix"]["pass_rate"] == 0.5


def test_degraded_runs_are_not_attributable() -> None:
    """限流降级到别的模型：有分数，但不能算成名义模型的分。"""
    rows = [
        _row("t1", "fix", passed=True, models_seen=["pollinations/openai-fast"]),
        _row("t2", "fix", passed=True, models_seen=["pollinations/openai-fast"]),
    ]
    summary = summarize_model("agnes/agnes-3.0-flash", rows)
    assert summary.scored is True
    assert summary.foreign_tasks == 2
    assert summary.attributable is False
    assert pick_routing([summary]) == {}
    assert judge_exit([summary]) == 2


def test_partial_degradation_blocks_attribution() -> None:
    rows = [
        _row("t1", "fix", passed=True, models_seen=["agnes/agnes-3.0-flash"]),
        _row("t2", "fix", passed=True, models_seen=["pollinations/openai-fast"]),
    ]
    summary = summarize_model("agnes/agnes-3.0-flash", rows)
    assert summary.foreign_tasks == 1
    assert summary.degraded_ratio == 0.5
    assert summary.attributable is False


def test_same_model_different_provider_prefix_is_not_foreign() -> None:
    rows = [_row("t1", "fix", passed=True, models_seen=["openai/agnes-3.0-flash"])]
    summary = summarize_model("agnes/agnes-3.0-flash", rows)
    assert summary.foreign_tasks == 0
    assert summary.attributable is True


def test_same_model_with_punctuation_variant_is_not_foreign() -> None:
    """网关回传会把 3.0 写成 3-0；这是同一档，不是降级。"""
    rows = [_row("t1", "fix", passed=True, models_seen=["agnes-3-0-flash"])]
    summary = summarize_model("agnes/agnes-3.0-flash", rows)
    assert summary.foreign_tasks == 0
    assert summary.attributable is True


def test_missing_models_seen_is_not_foreign() -> None:
    """网关没回传实际模型时不能凭空判降级，只能按有分数处理。"""
    rows = [_row("t1", "fix", passed=True)]
    summary = summarize_model("m", rows)
    assert summary.foreign_tasks == 0
    assert summary.attributable is True


def test_markdown_lists_degraded_model_separately() -> None:
    degraded = summarize_model(
        "agnes/agnes-3.0-flash",
        [_row("t1", "fix", passed=True, models_seen=["pollinations/openai-fast"])],
    )
    text = render_markdown([degraded], pick_routing([degraded]))
    assert "降级污染" in text
    assert "不可归因" in text
    assert "pollinations/openai-fast" in text
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
