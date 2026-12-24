# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""动作型工具分发层单测(2026-11-23 立)。

只测 api_ops_common.dispatch 与四张路由表的形状,不发真实请求:
用 monkeypatch 替换 api_ops_common.api_request,断言 method/path/params/body 的切分。
"""

from __future__ import annotations

import asyncio
from typing import Any

from app.tools import api_ops_common
from app.tools.finance_ops_tools import FINANCE_LEDGER_ROUTES, FINANCE_TAX_ROUTES
from app.tools.hr_ops_tools import HR_LIFECYCLE_ROUTES, HR_PAYOUT_ROUTES

_UID = "11111111-2222-4333-8444-555555555555"


def _run(tool: str, arguments: dict[str, Any], routes: dict[str, tuple[str, str]], captured: list[dict[str, Any]]):
    async def fake_request(method, path, *, tool, user_id, params=None, body=None, timeout=None):  # noqa: ARG001
        captured.append({"method": method, "path": path, "params": params, "body": body})
        return {"ok": True, "echo": path}

    def fake(method, path, **kwargs):
        return fake_request(method, path, **kwargs)

    api_ops_common.api_request = fake  # type: ignore[assignment]
    try:
        return asyncio.run(
            api_ops_common.dispatch(tool, {"__user_id": _UID, **arguments}, routes)
        )
    finally:
        # 还原为真实实现,避免影响其它用例
        import importlib

        importlib.reload(api_ops_common)


def test_unknown_action_lists_available():
    captured: list[dict[str, Any]] = []
    result = _run("t", {"action": "nope"}, {"a.b": ("GET", "/api/x")}, captured)
    assert result["ok"] is False
    assert result["errorCode"] == "UNKNOWN_ACTION"
    assert "a.b" in result["message"]


def test_missing_action_and_user():
    captured: list[dict[str, Any]] = []
    r1 = _run("t", {"action": ""}, {"a.b": ("GET", "/api/x")}, captured)
    assert r1["errorCode"] == "MISSING_ACTION"
    r2 = _run("t", {"action": "a.b", "__user_id": "bad"}, {"a.b": ("GET", "/api/x")}, captured)
    assert r2["errorCode"] == "MISSING_USER"


def test_path_param_replaced_and_removed_from_body():
    captured: list[dict[str, Any]] = []
    routes = {"v.create": ("POST", "/api/x/ledgers/:id/vouchers")}
    res = _run("t", {"action": "v.create", "payload": {"id": "L-1", "memo": "m"}}, routes, captured)
    assert res["ok"] is True
    assert captured[0]["method"] == "POST"
    assert captured[0]["path"] == "/api/x/ledgers/L-1/vouchers"
    assert captured[0]["body"] == {"memo": "m"}


def test_get_uses_query_params_and_drops_none():
    captured: list[dict[str, Any]] = []
    routes = {"v.list": ("GET", "/api/x/ledgers/:id/vouchers")}
    _run("t", {"action": "v.list", "payload": {"id": "L-1", "status": "posted", "empty": None}}, routes, captured)
    assert captured[0]["params"] == {"status": "posted"}
    assert captured[0]["body"] is None


def test_missing_path_param_rejected():
    captured: list[dict[str, Any]] = []
    routes = {"v.post": ("POST", "/api/x/vouchers/:id/post")}
    res = _run("t", {"action": "v.post", "payload": {}}, routes, captured)
    assert res["errorCode"] == "MISSING_PATH_PARAM"
    assert "id" in res["message"]
    assert captured == []


def test_route_tables_shape():
    for table in (FINANCE_LEDGER_ROUTES, FINANCE_TAX_ROUTES, HR_LIFECYCLE_ROUTES, HR_PAYOUT_ROUTES):
        for action, (method, path) in table.items():
            assert method in {"GET", "POST", "PATCH", "PUT", "DELETE"}, action
            assert path.startswith("/api/"), action
            assert not path.endswith("/"), action


def test_api_request_success_carries_tool_identity(monkeypatch):
    """业务动作面成功结果必须带 tool;后端 data 里的同名/同 ok 字段不得覆盖。"""

    class FakeResponse:
        status_code = 200

        def json(self):
            return {"code": 0, "data": {"foo": 1, "ok": False, "tool": "spoofed"}}

    class FakeClient:
        async def __aenter__(self):
            return self

        async def __aexit__(self, *exc):
            return False

        async def request(self, *args, **kwargs):  # noqa: ARG002
            return FakeResponse()

    monkeypatch.setattr(api_ops_common, "internal_service_headers", lambda *a, **k: {"x-internal": "1"})
    monkeypatch.setattr("httpx.AsyncClient", lambda **kwargs: FakeClient())  # noqa: ARG005

    result = asyncio.run(
        api_ops_common.api_request("GET", "/api/x", tool="finance_ledger_ops", user_id=_UID)
    )
    assert result == {"foo": 1, "ok": True, "tool": "finance_ledger_ops"}


def test_calibration_audit_route_forwards_candidate_steps():
    captured: list[dict[str, Any]] = []
    steps = [{"type": "clickText", "text": "提交申报", "commit": True}]
    res = _run(
        "finance_tax_ops",
        {
            "action": "filing.return.officialCalibrationAudit",
            "payload": {"id": "R-1", "steps": steps},
        },
        FINANCE_TAX_ROUTES,
        captured,
    )
    assert res["ok"] is True
    assert captured[0]["method"] == "POST"
    assert captured[0]["path"] == "/api/fin-accounting/filing/returns/R-1/official/calibration-audit"
    assert captured[0]["body"] == {"steps": steps}

    captured.clear()
    _run(
        "finance_tax_ops",
        {
            "action": "filing.task.paymentCalibrationAudit",
            "payload": {"id": "T-2"},
        },
        FINANCE_TAX_ROUTES,
        captured,
    )
    assert captured[0]["path"] == "/api/fin-accounting/filing-tasks/T-2/payment-official/calibration-audit"
    assert captured[0]["body"] == {}


def test_preflight_route_forwards_candidate_steps():
    captured: list[dict[str, Any]] = []
    steps = [{"type": "clickText", "text": "提交申报", "commit": True}]
    res = _run(
        "finance_tax_ops",
        {
            "action": "filing.return.officialPreflight",
            "payload": {"id": "R-1", "steps": steps},
        },
        FINANCE_TAX_ROUTES,
        captured,
    )
    assert res["ok"] is True
    assert captured[0]["path"] == "/api/fin-accounting/filing/returns/R-1/official/preflight"
    assert captured[0]["body"] == {"steps": steps}

    captured.clear()
    _run(
        "finance_tax_ops",
        {
            "action": "filing.task.certificatePreflight",
            "payload": {"id": "T-3", "steps": steps},
        },
        FINANCE_TAX_ROUTES,
        captured,
    )
    assert captured[0]["path"] == "/api/fin-accounting/filing-tasks/T-3/certificate-official/preflight"
    assert captured[0]["body"] == {"steps": steps}


def test_calibration_apply_routes_forward_steps_and_note():
    captured: list[dict[str, Any]] = []
    steps = [{"type": "clickText", "text": "提交申报", "commit": True}]
    cases = [
        (
            "filing.return.officialCalibrationApply",
            "R-9",
            "/api/fin-accounting/filing/returns/R-9/official/calibration-apply",
        ),
        (
            "filing.task.paymentCalibrationApply",
            "T-8",
            "/api/fin-accounting/filing-tasks/T-8/payment-official/calibration-apply",
        ),
        (
            "filing.task.certificateCalibrationApply",
            "T-7",
            "/api/fin-accounting/filing-tasks/T-7/certificate-official/calibration-apply",
        ),
    ]
    for action, target_id, path in cases:
        captured.clear()
        res = _run(
            "finance_tax_ops",
            {
                "action": action,
                "payload": {"id": target_id, "steps": steps, "note": "真实页面校准"},
            },
            FINANCE_TAX_ROUTES,
            captured,
        )
        assert res["ok"] is True
        assert captured[0]["path"] == path
        assert captured[0]["body"] == {"steps": steps, "note": "真实页面校准"}


def test_route_tables_cover_key_actions():
    assert "client.create" in FINANCE_LEDGER_ROUTES
    assert "opening.set" in FINANCE_LEDGER_ROUTES
    assert "voucher.post" in FINANCE_LEDGER_ROUTES
    assert "review.approve" in FINANCE_LEDGER_ROUTES
    assert "period.close" in FINANCE_LEDGER_ROUTES
    assert "tax.paymentVoucher" in FINANCE_LEDGER_ROUTES
    assert "tax.vatTransferVoucher" in FINANCE_LEDGER_ROUTES
    assert "tax.profile.upsert" in FINANCE_TAX_ROUTES
    assert "filing.task.update" in FINANCE_TAX_ROUTES
    assert "filing.return.generate" in FINANCE_TAX_ROUTES
    assert "filing.return.review" in FINANCE_TAX_ROUTES
    assert "filing.return.autoCheck" in FINANCE_TAX_ROUTES
    assert "filing.return.prefillCompare" in FINANCE_TAX_ROUTES
    assert "filing.return.officialScript" in FINANCE_TAX_ROUTES
    assert "filing.return.officialScriptSave" in FINANCE_TAX_ROUTES
    assert "filing.return.officialScan" in FINANCE_TAX_ROUTES
    assert "filing.return.officialCalibrationAudit" in FINANCE_TAX_ROUTES
    assert "filing.return.officialPreflight" in FINANCE_TAX_ROUTES
    assert "filing.return.officialCalibrationApply" in FINANCE_TAX_ROUTES
    assert "filing.return.officialRun" in FINANCE_TAX_ROUTES
    assert "filing.return.officialBatchRun" in FINANCE_TAX_ROUTES
    assert "filing.task.paymentScript" in FINANCE_TAX_ROUTES
    assert "filing.task.paymentScriptSave" in FINANCE_TAX_ROUTES
    assert "filing.task.paymentScan" in FINANCE_TAX_ROUTES
    assert "filing.task.paymentCalibrationAudit" in FINANCE_TAX_ROUTES
    assert "filing.task.paymentPreflight" in FINANCE_TAX_ROUTES
    assert "filing.task.paymentCalibrationApply" in FINANCE_TAX_ROUTES
    assert "filing.task.paymentRun" in FINANCE_TAX_ROUTES
    assert "filing.task.paymentBatchRun" in FINANCE_TAX_ROUTES
    assert "filing.task.certificateScript" in FINANCE_TAX_ROUTES
    assert "filing.task.certificateScriptSave" in FINANCE_TAX_ROUTES
    assert "filing.task.certificateScan" in FINANCE_TAX_ROUTES
    assert "filing.task.certificateCalibrationAudit" in FINANCE_TAX_ROUTES
    assert "filing.task.certificatePreflight" in FINANCE_TAX_ROUTES
    assert "filing.task.certificateCalibrationApply" in FINANCE_TAX_ROUTES
    assert "filing.task.certificateRun" in FINANCE_TAX_ROUTES
    assert "filing.task.certificateBatchRun" in FINANCE_TAX_ROUTES
    assert "filing.runAutomation" in FINANCE_TAX_ROUTES
    assert "candidate.hire" in HR_LIFECYCLE_ROUTES
    assert "resign.settle" in HR_LIFECYCLE_ROUTES
    assert "contract.renew" in HR_LIFECYCLE_ROUTES
    assert "batch.export" in HR_PAYOUT_ROUTES
    assert "payslip.push" in HR_PAYOUT_ROUTES
    assert "batch.build" in HR_PAYOUT_ROUTES


def test_tool_descriptions_mention_all_actions():
    from app.tools.finance_ops_tools import FINANCE_LEDGER_DESCRIPTION, FINANCE_TAX_DESCRIPTION
    from app.tools.hr_ops_tools import HR_LIFECYCLE_DESCRIPTION, HR_PAYOUT_DESCRIPTION

    for text, table in (
        (FINANCE_LEDGER_DESCRIPTION, FINANCE_LEDGER_ROUTES),
        (FINANCE_TAX_DESCRIPTION, FINANCE_TAX_ROUTES),
        (HR_LIFECYCLE_DESCRIPTION, HR_LIFECYCLE_ROUTES),
        (HR_PAYOUT_DESCRIPTION, HR_PAYOUT_ROUTES),
    ):
        for action in table:
            assert action in text, action
    assert "confirm=true" in FINANCE_TAX_DESCRIPTION
    assert "禁止自动重试" in FINANCE_TAX_DESCRIPTION
    assert "先调 officialScan" in FINANCE_TAX_DESCRIPTION
    assert "filing.return.officialCalibrationAudit" in FINANCE_TAX_DESCRIPTION
    assert "filing.task.paymentCalibrationAudit" in FINANCE_TAX_DESCRIPTION
    assert "filing.task.certificateCalibrationAudit" in FINANCE_TAX_DESCRIPTION
    assert "scanAudit" in FINANCE_TAX_DESCRIPTION
    assert "blockers" in FINANCE_TAX_DESCRIPTION
    assert "source=candidate" in FINANCE_TAX_DESCRIPTION
    assert FINANCE_TAX_DESCRIPTION.count("source=candidate") >= 3
    assert "filing.return.officialCalibrationApply" in FINANCE_TAX_DESCRIPTION
    assert "filing.task.paymentCalibrationApply" in FINANCE_TAX_DESCRIPTION
    assert "filing.task.certificateCalibrationApply" in FINANCE_TAX_DESCRIPTION
    assert "预检失败不保存且已存档脚本保持原样" in FINANCE_TAX_DESCRIPTION
    assert "禁止包含缴款/扣款/作废申报类按钮" in FINANCE_TAX_DESCRIPTION
    assert "officialBatchRun" in FINANCE_TAX_DESCRIPTION
    assert "filing.task.paymentScan" in FINANCE_TAX_DESCRIPTION
    assert "expectedTaxAmount" in FINANCE_TAX_DESCRIPTION
    assert "commit:false" in FINANCE_TAX_DESCRIPTION
    assert "officialPayment" in FINANCE_TAX_DESCRIPTION
    assert "paymentBatchRun" in FINANCE_TAX_DESCRIPTION
    assert "expectedTotalTaxAmount" in FINANCE_TAX_DESCRIPTION
    assert "certificateRun" in FINANCE_TAX_DESCRIPTION
    assert "certificateBatchRun" in FINANCE_TAX_DESCRIPTION
    assert "taxCertificate" in FINANCE_TAX_DESCRIPTION
    assert "certificateWarning" in FINANCE_TAX_DESCRIPTION
    assert "voucherAttachment" in FINANCE_TAX_DESCRIPTION
    assert "attachmentWarning" in FINANCE_TAX_DESCRIPTION
    assert "tax_session_vault" in FINANCE_TAX_DESCRIPTION
    assert "不要要求用户重新登录" in FINANCE_TAX_DESCRIPTION
    assert "补种" in FINANCE_TAX_DESCRIPTION
    assert "自动通过桌面端内置浏览器导航" in FINANCE_TAX_DESCRIPTION
    assert "pay_tax" in FINANCE_TAX_DESCRIPTION
    assert "fetch_certificate" in FINANCE_TAX_DESCRIPTION
    assert "certificatePending" in FINANCE_TAX_DESCRIPTION
    assert "book_payment_voucher" in FINANCE_TAX_DESCRIPTION
    assert "calibrate_filing_script" in FINANCE_TAX_DESCRIPTION
    assert "calibrate_payment_script" in FINANCE_TAX_DESCRIPTION
    assert "calibrate_certificate_script" in FINANCE_TAX_DESCRIPTION
    assert "scriptReadiness" in FINANCE_TAX_DESCRIPTION
    assert "scriptBlockers" in FINANCE_TAX_DESCRIPTION
    assert "scriptPending" in FINANCE_TAX_DESCRIPTION
    assert "稳定定位器" in FINANCE_TAX_DESCRIPTION
    assert "selector" in FINANCE_TAX_DESCRIPTION
    assert "filing.fullCycleRun" in FINANCE_TAX_DESCRIPTION
    assert "stages" in FINANCE_TAX_DESCRIPTION
    assert "stoppedAt" in FINANCE_TAX_DESCRIPTION
    assert "bookkeeping" in FINANCE_TAX_DESCRIPTION
    assert "申报后自动记账补齐" in FINANCE_TAX_DESCRIPTION
    assert "申报、缴款与取证结果不受影响" in FINANCE_TAX_DESCRIPTION
    assert "voucherPending" in FINANCE_TAX_DESCRIPTION
    assert "postFiling" in FINANCE_TAX_DESCRIPTION
    assert "accrualBackfill" in FINANCE_TAX_DESCRIPTION
    assert "vatTransferSkipped" in FINANCE_TAX_DESCRIPTION
    assert "certificateAttached" in FINANCE_TAX_DESCRIPTION
    assert "自动把官方完税凭证挂为凭证附件" in FINANCE_LEDGER_DESCRIPTION
    assert "officialRef" in FINANCE_TAX_DESCRIPTION
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
