# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 商用须遵守 LICENSE（源码开放；生产使用与对外服务需商业授权）。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""两代制退役判据用例(2026-12-03)。"""

from __future__ import annotations

from app.services.model_legacy_retire import plan_legacy_retirements


def _row(
    row_id: int,
    model_id: str,
    *,
    config_id: int = 1,
    provider: str = "acme",
    public: bool = True,
    enabled: bool = True,
    default: bool = False,
    tags: list[str] | None = None,
) -> dict:
    return {
        "id": row_id,
        "config_id": config_id,
        "provider_code": provider,
        "model_id": model_id,
        "tags": tags or [],
        "is_relay_public": public,
        "enabled": enabled,
        "is_default": default,
        "metadata": {},
    }


def test_third_generation_is_planned_with_successor() -> None:
    rows = [
        _row(1, "acme-5.3-pro"),
        _row(2, "acme-5.2-flash"),
        _row(3, "acme-5.1-lite"),
    ]
    plans = plan_legacy_retirements(rows)
    assert len(plans) == 1
    plan = plans[0]
    assert plan.model_id == "acme-5.1-lite"
    assert plan.generation == "5.1"
    assert plan.successor_id in {"acme-5.2-flash", "acme-5.3-pro"}
    # 保留窗口只含 5.3 / 5.2
    assert plan.keep_versions == ("5.3", "5.2")


def test_two_generations_are_all_kept() -> None:
    rows = [_row(1, "acme-5.3-pro"), _row(2, "acme-5.2-flash")]
    assert plan_legacy_retirements(rows) == []


def test_same_version_spellings_do_not_count_twice() -> None:
    """`3-1` 与 `3.1` 是同一代:不能因为字面不同就误判"三代并存"。"""
    rows = [
        _row(1, "acme-3-1-pro"),
        _row(2, "acme-3.1-flash"),
        _row(3, "acme-2.5-lite"),
    ]
    assert plan_legacy_retirements(rows) == []


def test_configs_are_isolated() -> None:
    """不同 provider 配置各自算代次:A 家的旧代不因 B 家有新代而被退役。"""
    rows = [
        _row(1, "acme-5.3", config_id=1, provider="alpha"),
        _row(2, "acme-5.2", config_id=1, provider="alpha"),
        _row(3, "acme-5.1", config_id=1, provider="alpha"),
        _row(4, "acme-4.0", config_id=2, provider="beta"),
        _row(5, "acme-3.0", config_id=2, provider="beta"),
    ]
    plans = plan_legacy_retirements(rows)
    assert [p.model_id for p in plans] == ["acme-5.1"]


def test_unversioned_and_middleware_are_skipped() -> None:
    rows = [
        _row(1, "acme-5.3"),
        _row(2, "acme-5.2"),
        _row(3, "acme-5.1"),
        _row(4, "acme-chat"),
        _row(5, "acme-embed-5.0"),
    ]
    plans = plan_legacy_retirements(rows)
    assert [p.model_id for p in plans] == ["acme-5.1"]


def test_successor_prefers_same_category_and_enabled() -> None:
    rows = [
        _row(1, "acme-5.3-pro", tags=["chat"]),
        _row(2, "acme-5.3-image", tags=["image"]),
        _row(3, "acme-5.2-pro", tags=["chat"]),
        _row(4, "acme-5.1-pro", public=True, tags=["chat"]),
        _row(5, "acme-5.1-image", public=True, tags=["image"]),
    ]
    plans = plan_legacy_retirements(rows)
    assert len(plans) == 2
    by_id = {p.model_id: p for p in plans}
    assert by_id["acme-5.1-pro"].successor_id == "acme-5.2-pro"
    assert by_id["acme-5.1-image"].successor_id == "acme-5.3-image"


def test_swiftapi_groups_are_exempt_from_retirement() -> None:
    """SwiftAPI 整组买断:同一账号下不同代模型都是商品,不能被两代制自动退役。"""
    rows = [
        _row(1, "acme-5.3", provider="swiftapi_foreign"),
        _row(2, "acme-5.2", provider="swiftapi_foreign"),
        _row(3, "acme-5.1", provider="swiftapi_foreign"),
        _row(4, "acme-5.3", config_id=2, provider="swiftapi_image"),
        _row(5, "acme-5.2", config_id=2, provider="swiftapi_image"),
        _row(6, "acme-5.1", config_id=2, provider="swiftapi_image"),
    ]
    assert plan_legacy_retirements(rows) == []


def test_pinned_models_are_exempt_from_retirement() -> None:
    """管理员钉住(metadata.model_sync_pin=true)的免费可用档不得被自动退役隐藏。"""
    rows = [
        _row(1, "acme-5.3-pro"),
        _row(2, "acme-5.2-flash"),
        _row(3, "acme-5.1-lite"),
    ]
    rows[2]["metadata"] = {"model_sync_pin": True}
    assert plan_legacy_retirements(rows) == []
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
