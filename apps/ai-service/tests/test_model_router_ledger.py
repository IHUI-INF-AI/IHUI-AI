# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top

"""离线路由台账接入 ModelRouter 的回归测试（纯本地、零网络）。"""

from __future__ import annotations

import json

import pytest

from app.services.model_router import ModelCapability, ModelRouter


def _write_ledger(path, rows) -> str:
    path.write_text(json.dumps(rows, ensure_ascii=False), encoding="utf-8")
    return str(path)


def _row(
    model: str,
    rate: float | None,
    graded: int,
    *,
    task: str = "bfcl-v4-multi-turn-200",
    status: str = "判定",
    mtime: float = 1.0,
) -> dict:
    return {
        "model": model,
        "route": model.split("/", 1)[0] if "/" in model else "admin-pool",
        "task": task,
        "passed": round((rate or 0.0) * graded),
        "total": graded,
        "graded": graded,
        "skipped": 0,
        "aborted": False,
        "status": status,
        "rate": rate,
        "file": "fixture.json",
        "mtime": mtime,
    }


def test_ledger_loader_filters_judged_multiturn_rows(tmp_path, monkeypatch):
    ledger = tmp_path / "ledger.json"
    _write_ledger(
        ledger,
        [
            _row("m-strong", 0.9, 200, mtime=2.0),
            _row("m-strong", 0.2, 50, mtime=1.0),
            _row("m-strong", 0.5, 100, mtime=3.0),
            _row("m-weak", 0.4, 100),
            _row("m-unjudged", 0.0, 0, status="未判定"),
            _row("m-other-task", 1.0, 50, task="product-regression-50"),
        ],
    )
    monkeypatch.setenv("LLM_MODEL_ROUTE_LEDGER_PATH", str(ledger))
    ModelRouter._read_tool_rates_cached.cache_clear()

    rates = ModelRouter._load_tool_rates()

    # 同一模型多行时取覆盖面更大的读数（200 题优于 100/50 题）
    assert rates == {"m-strong": (0.9, 200), "m-weak": (0.4, 100)}


def test_missing_or_corrupt_ledger_degrades_to_empty(tmp_path, monkeypatch):
    monkeypatch.setenv("LLM_MODEL_ROUTE_LEDGER_PATH", str(tmp_path / "missing.json"))
    assert ModelRouter._load_tool_rates() == {}

    corrupt = tmp_path / "corrupt.json"
    corrupt.write_text("{not json", encoding="utf-8")
    monkeypatch.setenv("LLM_MODEL_ROUTE_LEDGER_PATH", str(corrupt))
    assert ModelRouter._load_tool_rates() == {}

    ledger = tmp_path / "ledger.json"
    _write_ledger(ledger, [_row("m-strong", 0.9, 200)])
    monkeypatch.setenv("LLM_MODEL_ROUTE_LEDGER_PATH", str(ledger))
    monkeypatch.setenv("LLM_MODEL_ROUTE_LEDGER_ENABLED", "false")
    assert ModelRouter._load_tool_rates() == {}


def _cap(model_id: str, *, rate: float | None, graded: int) -> ModelCapability:
    return ModelCapability(
        model_id=model_id,
        name=model_id,
        context_length=128000,
        reasoning_power=5,
        speed_tps=60,
        input_price=0.0,
        output_price=0.0,
        supports_tools=True,
        tool_success_rate=rate,
        tool_success_graded=graded,
    )


def test_route_prefers_empirical_tool_rate_only_for_tool_tasks():
    router = ModelRouter(
        models=[
            _cap("m-weak", rate=0.2, graded=200),
            _cap("m-strong", rate=0.9, graded=200),
        ]
    )
    tool_decision = router.route("查一下订单", token_count=20, has_tools=True)
    plain_decision = router.route("你好", token_count=20, has_tools=False)

    assert tool_decision.selected_model == "m-strong"
    # 不涉及工具时保持原有稳定顺序，凭据证据不干扰普通对话
    assert plain_decision.selected_model == "m-weak"


def test_route_shrinks_small_samples_below_proven_model():
    router = ModelRouter(
        models=[
            _cap("lucky-one", rate=1.0, graded=1),
            _cap("proven-60", rate=0.6, graded=200),
        ]
    )
    decision = router.route("帮我调用工具", token_count=20, has_tools=True)

    assert decision.selected_model == "proven-60"


@pytest.fixture
def stub_catalog(monkeypatch):
    import app.services.model_catalog as catalog
    from app.services.model_availability import model_availability

    monkeypatch.setattr(catalog, "annotate_models", lambda models, now=None: models)
    monkeypatch.setattr(
        model_availability, "get_available_models", lambda models: list(models)
    )


def test_from_catalog_attaches_ledger_evidence(tmp_path, monkeypatch, stub_catalog):
    ledger = tmp_path / "ledger.json"
    _write_ledger(
        ledger,
        [
            _row("provider/strong", 0.78, 200),
            _row("provider/weak", 0.3, 200),
        ],
    )
    monkeypatch.setenv("LLM_MODEL_ROUTE_LEDGER_PATH", str(ledger))
    models = [
        {
            "id": "provider/weak",
            "name": "Weak",
            "category": "chat",
            "model_tier": "latest",
            "context_length": 128000,
            "input_price": 0.1,
            "caps": {"supports_tools": True},
        },
        {
            "id": "provider/strong",
            "name": "Strong",
            "category": "chat",
            "model_tier": "latest",
            "context_length": 128000,
            "input_price": 0.1,
            "caps": {"supports_tools": True},
        },
    ]

    router = ModelRouter.from_catalog(models=models)
    strong = router.get_model_info("provider/strong")
    assert strong is not None
    assert strong.tool_success_rate == pytest.approx(0.78)
    assert strong.tool_success_graded == 200
    assert router.route("查订单", token_count=50, has_tools=True).selected_model == "provider/strong"


def test_gateway_cost_aware_routing_consumes_ledger(
    tmp_path, monkeypatch, stub_catalog
):
    from app.core.llm_gateway import _apply_cost_aware_routing

    ledger = tmp_path / "ledger.json"
    _write_ledger(
        ledger,
        [
            _row("provider/strong", 0.78, 200),
            _row("provider/weak", 0.3, 200),
        ],
    )
    monkeypatch.setenv("LLM_MODEL_ROUTE_LEDGER_PATH", str(ledger))
    pool = {
        "provider/weak": {
            "id": "provider/weak",
            "name": "Weak",
            "category": "chat",
            "model_tier": "latest",
            "context_length": 128000,
            "input_price": 0.1,
            "caps": {"supports_tools": True},
        },
        "provider/strong": {
            "id": "provider/strong",
            "name": "Strong",
            "category": "chat",
            "model_tier": "latest",
            "context_length": 128000,
            "input_price": 0.1,
            "caps": {"supports_tools": True},
        },
    }
    candidates = ["provider/weak", "provider/strong"]

    with_ledger = _apply_cost_aware_routing(
        candidates, pool, "帮我查一下订单", has_tools=True, budget_usd=None
    )

    assert with_ledger == ["provider/strong", "provider/weak"]

    monkeypatch.setenv("LLM_MODEL_ROUTE_LEDGER_PATH", str(tmp_path / "missing.json"))
    without_ledger = _apply_cost_aware_routing(
        candidates, pool, "帮我查一下订单", has_tools=True, budget_usd=None
    )
    assert without_ledger == candidates