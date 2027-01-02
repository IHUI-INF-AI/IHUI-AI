# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""checkin_codearts 单测(2027-01-01 立,华为云码道每日签到领积分)。

覆盖:
- SDK-HMAC-SHA256 金标准向量(与 api 侧 codearts-signer.test.ts 逐字同源);
- 每日签到候选筛选(排除报名礼/邀请/学生认证;多个每日签到全部领取);
- 永久 AK/SK 空 token 可签(不带 x-security-token)、STS 形态带 token;
- 只有服务端 data.status=CLAIMED 才算成功;响应 200 但未确认绝不冒绿;
- 已领/部分成功/全部失败/缺凭据/鉴权失败/挑战页/主域名 5xx 回落备用域名;
- 只读探针如实判态。
"""

from __future__ import annotations

import json
from typing import Any

import httpx
import pytest

from app.services import checkin_codearts as ca
from app.services.checkin_outbound import checkin_outbound_gate

# ---------------------------------------------------------------------------
# 金标准签名向量(取自 api tests/relay-codearts-signer.test.ts)
# ---------------------------------------------------------------------------


@pytest.mark.parametrize(
    ("raw", "want"),
    [
        ("abcXYZ019-._~", "abcXYZ019-._~"),
        ("a b", "a%20b"),
        ("$&+,:;=@", "%24%26%2B%2C%3A%3B%3D%40"),
        ("模型", "%E6%A8%A1%E5%9E%8B"),
        ("a/b", "a%2Fb"),
        ("100%", "100%25"),
    ],
)
def test_js_url_encode_golden(raw: str, want: str) -> None:
    assert ca.js_url_encode(raw) == want


@pytest.mark.parametrize(
    ("url", "want"),
    [
        ("https://h/api/v2/chat/completions", "/api/v2/chat/completions/"),
        ("https://h/", "/"),
        ("https://h", "/"),
        ("https://h/a/b/", "/a/b/"),
        ("https://h/a$b+c", "/a%24b%2Bc/"),
        ("https://h/模型 名称", "/%E6%A8%A1%E5%9E%8B%20%E5%90%8D%E7%A7%B0/"),
    ],
)
def test_canonical_uri_golden(url: str, want: str) -> None:
    from urllib.parse import urlsplit

    assert ca.canonical_uri(urlsplit(url).path) == want


@pytest.mark.parametrize(
    ("query", "want"),
    [
        ("", ""),
        ("b=2&a=1&a=0", "a=0&a=1&b=2"),
        ("z=~-._", "z=~-._"),
        ("q=a b", "q=a%20b"),
    ],
)
def test_canonical_query_golden(query: str, want: str) -> None:
    assert ca.canonical_query(query) == want


def test_sign_request_golden_vectors() -> None:
    ak, sk, sts = "HSTAAAAAAAAAAAAAAAAAAA", "sk-secret-0123456789abcdef", "sts-token-abc123"
    auth = ca.sign_request(
        access_key_id=ak,
        secret_access_key=sk,
        security_token=sts,
        method="POST",
        url="https://snap-access.cn-north-4.myhuaweicloud.com/api/v2/chat/completions",
        body='{"model":"glm-5.3-flash","stream":false}',
        headers={
            "Content-Type": "application/json",
            "X-Sdk-Date": "20260101T000000Z",
            "maas_type": "benefit",
            "model-id": "glm-5.3-flash",
            "X-Ot-Function": "  agent-general  ",
        },
    )["Authorization"]
    assert auth == (
        f"SDK-HMAC-SHA256 Access={ak}, "
        "SignedHeaders=content-type;host;maas_type;model-id;x-ot-function;x-sdk-date;x-security-token, "
        "Signature=d74d70f38c5d7e69b73c728740a2c7397a4191737d93f207d1a6f5fce49e99c4"
    )

    auth2 = ca.sign_request(
        access_key_id="AKID",
        secret_access_key="SECRET",
        security_token=None,
        method="GET",
        url="https://opengw.developer.huaweicloud.com/api/v1/user/tokens/balance?b=2&a=1&a=0",
        body='{"ignored":true}',
        headers={"X-Sdk-Date": "20260203T040506Z"},
    )["Authorization"]
    assert auth2 == (
        "SDK-HMAC-SHA256 Access=AKID, SignedHeaders=host;x-sdk-date, "
        "Signature=0acd5e903f49fd4e91d71aee6188d446d6f76863c5d8f13a4d428c0af017af45"
    )

    auth3 = ca.sign_request(
        access_key_id="AKID",
        secret_access_key="SECRET",
        security_token="TOK",
        method="POST",
        url=(
            "https://snap-access.cn-north-4.myhuaweicloud.com/api/v2/models/模型 名称/a$b+c"
            "?q=a b&z=~-._"
        ),
        body="{}",
        headers={"X-Sdk-Date": "20260304T050607Z", "x-ot-session-id": "ses_deadbeefdeadbeef"},
    )["Authorization"]
    assert auth3 == (
        "SDK-HMAC-SHA256 Access=AKID, SignedHeaders=host;x-ot-session-id;x-sdk-date;x-security-token, "
        "Signature=177aeae3dc48dc4b2dec46b1754ee2e1ea3af8d3f76044c33fe74f74df5f7224"
    )

    auth4 = ca.sign_request(
        access_key_id="AKID",
        secret_access_key="SECRET",
        security_token=None,
        method="PUT",
        url="https://snap-access.cn-north-4.myhuaweicloud.com/v1/ops/claim",
        body="",
        headers={"X-Sdk-Date": "20260405T060708Z"},
    )
    assert auth4["Authorization"] == (
        "SDK-HMAC-SHA256 Access=AKID, SignedHeaders=host;x-sdk-date, "
        "Signature=1ee2960c0fad87a352395c32d2e4cb4f1fc2755cd92d09822dea0994700f3f79"
    )
    assert "x-security-token" not in auth4


# ---------------------------------------------------------------------------
# 解析 / 候选筛选
# ---------------------------------------------------------------------------


def _item(
    campaign_id: Any = 34,
    *,
    title: str = "每日签到领50积分",
    typ: str = "USER_LOGIN",
    amount: int = 50,
    status: str = "ELIGIBLE",
    claimable: bool = True,
    trigger_event: str = "user.login",
) -> dict[str, Any]:
    return {
        "campaignId": campaign_id,
        "type": typ,
        "title": title,
        "benefitAmount": amount,
        "benefitUnit": "CREDIT",
        "status": status,
        "claimable": claimable,
        "extra": {"triggerEvent": trigger_event, "triggerMode": "MANUAL_CLAIM"},
    }


def _delivery(items: list[dict[str, Any]], *, code: int = 0, ended: int = 0) -> dict[str, Any]:
    return {
        "code": code,
        "message": "成功",
        "data": {"items": items, "endedCampaigns": [{}] * ended},
    }


def test_pick_daily_excludes_signup_and_keeps_multiple_daily() -> None:
    items = [
        ca.parse_activity(_item(1, title="Skill创新赛报名礼", amount=1000)),
        ca.parse_activity(_item(2, title="邀请好友得100积分", typ="INVITE", claimable=True)),
        ca.parse_activity(_item(3, title="学生认证礼", amount=500)),
        ca.parse_activity(_item(4, title="每日签到领50积分", amount=50)),
        ca.parse_activity(_item(5, title="赛事每日签到礼", amount=100, trigger_event="daily.sign")),
        ca.parse_activity(_item(6, title="每日登录领好礼", amount=20)),
        ca.parse_activity(_item(7, title="普通活动", typ="CONSUME", amount=5)),
    ]
    picked = ca.pick_daily([x for x in items if x is not None])
    assert [p["campaign_id"] for p in picked] == [5, 4, 6]  # 100 > 50 > 20


def test_pick_daily_empty_for_non_daily_only() -> None:
    items = [
        ca.parse_activity(_item(1, title="Skill创新赛报名礼", amount=1000)),
        ca.parse_activity(_item(2, title="邀请有礼", typ="INVITE", amount=200)),
    ]
    assert ca.pick_daily([x for x in items if x is not None]) == []


def test_parse_delivery_non_json_and_activity_invalid() -> None:
    assert ca.parse_delivery("oops")["non_json"] is True
    parsed = ca.parse_delivery({"code": "0", "data": {"items": [{"title": "缺ID"}, _item()]}})
    assert parsed["code"] == 0 and len(parsed["items"]) == 1


# ---------------------------------------------------------------------------
# 行为面:MockTransport 假上游
# ---------------------------------------------------------------------------


@pytest.fixture(autouse=True)
def _no_outbound_gate(monkeypatch: pytest.MonkeyPatch) -> None:
    async def _noop(*_args: Any, **_kwargs: Any) -> None:
        return None

    monkeypatch.setattr(checkin_outbound_gate, "before_request", _noop)
    monkeypatch.setattr(checkin_outbound_gate, "note_status", lambda *_a, **_k: None)
    monkeypatch.setattr(checkin_outbound_gate, "note_challenge", lambda *_a, **_k: None)


_DEVICE_MAP = {
    "pool_uid": "u-9001",
    "codearts_access_key_id": "AK-TEST",
    "codearts_secret_access_key": "SK-TEST",
    "codearts_domain_id": "dom-1",
}


def _empty_empty() -> None:  # pragma: no cover - 占位防误删
    return None


def _client(handler: Any) -> httpx.AsyncClient:
    return httpx.AsyncClient(transport=httpx.MockTransport(handler))


@pytest.mark.asyncio
async def test_checkin_claims_only_daily_and_confirms_status() -> None:
    seen: list[httpx.Request] = []

    def handler(request: httpx.Request) -> httpx.Response:
        seen.append(request)
        if request.url.path == "/v1/ops/delivery":
            assert request.url.params.get("channel") == "IDE"
            headers = request.headers
            assert headers["Agent-Type"] == "PromptCenter"
            assert headers["x-ot-session-id"].startswith("ses_")
            assert "x-security-token" not in headers  # 永久 AK/SK 空 token 不带
            assert headers["Authorization"].startswith("SDK-HMAC-SHA256 Access=AK-TEST, ")
            return httpx.Response(
                200,
                json=_delivery(
                    [
                        _item(34, title="每日签到领50积分", amount=50),
                        _item(35, title="Skill创新赛报名礼", amount=1000),
                    ]
                ),
            )
        if request.url.path == "/v1/ops/claim":
            body = json.loads(request.content)
            assert body["campaignId"] == 34
            assert body["channel"] == "IDE"
            assert len(body["idempotentKey"]) == 36
            return httpx.Response(
                200,
                json={"code": 0, "data": {"status": "CLAIMED", "totalAmount": 50}},
            )
        raise AssertionError(f"unexpected path {request.url.path}")

    async with _client(handler) as client:
        result = await ca.codearts_checkin_account("号1", "", _DEVICE_MAP, client=client)

    assert result["ok"] is True
    assert result["status"] == "ok"
    assert result["action"] == "claim_ok"
    assert result["credits"] == 50 and result["credits_delta"] == 50
    assert "签到成功 +50 积分" in result["message"]
    assert [r.url.path for r in seen] == ["/v1/ops/delivery", "/v1/ops/claim"]


@pytest.mark.asyncio
async def test_checkin_claims_multiple_daily_campaigns_and_sums() -> None:
    claimed_ids: list[Any] = []

    def handler(request: httpx.Request) -> httpx.Response:
        if request.url.path == "/v1/ops/delivery":
            return httpx.Response(
                200,
                json=_delivery(
                    [
                        _item(101, title="每日签到领100积分", amount=100),
                        _item(102, title="每日签到礼", amount=50),
                    ]
                ),
            )
        body = json.loads(request.content)
        claimed_ids.append(body["campaignId"])
        amount = 100 if body["campaignId"] == 101 else 50
        return httpx.Response(
            200, json={"code": 0, "data": {"status": "CLAIMED", "totalAmount": amount}}
        )

    async with _client(handler) as client:
        result = await ca.codearts_checkin_account("号2", "", _DEVICE_MAP, client=client)
    assert result["ok"] is True and result["action"] == "claim_ok"
    assert result["credits"] == 150 and result["credits_delta"] == 150
    assert sorted(claimed_ids) == [101, 102]
    assert "2 项" in result["message"]


@pytest.mark.asyncio
async def test_checkin_already_claimed_no_write_and_probe_agrees() -> None:
    calls: list[str] = []

    def handler(request: httpx.Request) -> httpx.Response:
        calls.append(request.url.path)
        return httpx.Response(
            200,
            json=_delivery([_item(34, status="CLAIMED", claimable=False, amount=50)]),
        )

    async with _client(handler) as client:
        result = await ca.codearts_checkin_account("号3", "", _DEVICE_MAP, client=client)
        probe = await ca.codearts_probe_status("号3", "", _DEVICE_MAP, client=client)

    assert result["ok"] is True and result["status"] == "already"
    assert result["action"] == "skip_already" and result["credits"] == 50
    assert calls == ["/v1/ops/delivery", "/v1/ops/delivery"]
    assert probe == (True, True, 50, "今日签到已领取（1 项）")


@pytest.mark.asyncio
async def test_probe_reports_claimable_without_writing() -> None:
    calls: list[str] = []

    def handler(request: httpx.Request) -> httpx.Response:
        calls.append(request.url.path)
        return httpx.Response(200, json=_delivery([_item(34, amount=50)]))

    async with _client(handler) as client:
        probe = await ca.codearts_probe_status("号4", "", _DEVICE_MAP, client=client)
    assert probe[0] is True and probe[1] is False and probe[2] == 50
    assert calls == ["/v1/ops/delivery"]


@pytest.mark.asyncio
async def test_claim_200_without_confirmed_status_is_not_green() -> None:
    def handler(request: httpx.Request) -> httpx.Response:
        if request.url.path == "/v1/ops/delivery":
            return httpx.Response(200, json=_delivery([_item(34, amount=50)]))
        return httpx.Response(200, json={"code": 0, "data": {"status": "PROCESSING"}})

    async with _client(handler) as client:
        result = await ca.codearts_checkin_account("号5", "", _DEVICE_MAP, client=client)
    assert result["ok"] is False
    assert result["credits"] is None and result["credits_delta"] is None
    assert "未确认到账" in result["message"]


@pytest.mark.asyncio
async def test_claim_already_code_40001_treated_as_already() -> None:
    def handler(request: httpx.Request) -> httpx.Response:
        if request.url.path == "/v1/ops/delivery":
            return httpx.Response(200, json=_delivery([_item(34, amount=50)]))
        return httpx.Response(200, json={"code": 40001, "message": "活动已领取过"})

    async with _client(handler) as client:
        result = await ca.codearts_checkin_account("号6", "", _DEVICE_MAP, client=client)
    assert result["ok"] is True and result["status"] == "already"
    assert result["action"] == "skip_already" and result["credits"] == 50


@pytest.mark.asyncio
async def test_partial_success_records_credits_but_not_settled() -> None:
    def handler(request: httpx.Request) -> httpx.Response:
        if request.url.path == "/v1/ops/delivery":
            return httpx.Response(
                200,
                json=_delivery(
                    [
                        _item(201, title="每日签到领50积分", amount=50),
                        _item(202, title="赛事每日签到礼", amount=100),
                    ]
                ),
            )
        body = json.loads(request.content)
        if body["campaignId"] == 201:
            return httpx.Response(
                200, json={"code": 0, "data": {"status": "CLAIMED", "totalAmount": 50}}
            )
        return httpx.Response(200, json={"code": 40002, "message": "已抢光"})

    async with _client(handler) as client:
        result = await ca.codearts_checkin_account("号7", "", _DEVICE_MAP, client=client)
    assert result["ok"] is False and result["status"] == "partial"
    assert result["action"] == "claim_partial"
    assert result["credits"] == 50 and result["credits_delta"] == 50
    assert "仍有 1 项未领取" in result["message"]
    assert result["credits_delta"] == 50


@pytest.mark.asyncio
async def test_missing_credentials_fails_without_network() -> None:
    def handler(request: httpx.Request) -> httpx.Response:
        raise AssertionError("should not request")

    async with _client(handler) as client:
        result = await ca.codearts_checkin_account("号8", "", {}, client=client)
    assert result["ok"] is False and "未配置 CodeArts 访问密钥" in result["message"]


@pytest.mark.asyncio
async def test_auth_failure_classified_business_error_and_sts_header_sent() -> None:
    seen_headers: list[httpx.Headers] = []

    def handler(request: httpx.Request) -> httpx.Response:
        seen_headers.append(request.headers)
        return httpx.Response(401, json={"error_code": "APIG.0301", "message": "Invalid token"})

    async with _client(handler) as client:
        result = await ca.codearts_checkin_account("号9", "sts-token", _DEVICE_MAP, client=client)
    assert result["ok"] is False
    assert result["classified_error"]["type"] == "BusinessError"
    assert result["classified_error"]["cooldown_seconds"] == 3600
    assert seen_headers[0]["x-security-token"] == "sts-token"
    assert seen_headers[0]["Authorization"].startswith("SDK-HMAC-SHA256 Access=AK-TEST, ")


@pytest.mark.asyncio
async def test_delivery_non_json_marks_challenge() -> None:
    challenged: list[str] = []

    def handler(request: httpx.Request) -> httpx.Response:
        return httpx.Response(200, text="<html>人机验证</html>", headers={"content-type": "text/html"})

    def _note(label: str = "") -> None:
        challenged.append(label)

    async with _client(handler) as client:
        # monkeypatch 实例属性在 fixture 已做,这里替换为记录桩
        ca.checkin_outbound_gate.note_challenge = _note  # type: ignore[method-assign]
        try:
            result = await ca.codearts_checkin_account("号10", "", _DEVICE_MAP, client=client)
        finally:
            ca.checkin_outbound_gate.note_challenge = lambda *_a, **_k: None  # type: ignore[method-assign]
    assert result["ok"] is False
    assert result["classified_error"] == {"type": "Challenge", "cooldown_seconds": 1800}
    assert challenged == ["codearts"]


@pytest.mark.asyncio
async def test_no_daily_candidate_does_not_claim_signup_gift() -> None:
    paths: list[str] = []

    def handler(request: httpx.Request) -> httpx.Response:
        paths.append(request.url.path)
        return httpx.Response(
            200,
            json=_delivery([_item(1, title="Skill创新赛报名礼", amount=1000)]),
        )

    async with _client(handler) as client:
        result = await ca.codearts_checkin_account("号11", "", _DEVICE_MAP, client=client)
        probe = await ca.codearts_probe_status("号11", "", _DEVICE_MAP, client=client)
    assert result["ok"] is False and "未找到每日签到活动" in result["message"]
    assert probe[0] is False and "未找到每日签到活动" in probe[3]
    assert paths == ["/v1/ops/delivery", "/v1/ops/delivery"]


@pytest.mark.asyncio
async def test_primary_5xx_falls_back_to_cn_host() -> None:
    hosts: list[str] = []

    def handler(request: httpx.Request) -> httpx.Response:
        hosts.append(request.url.host)
        if request.url.host.endswith(".com"):
            return httpx.Response(500, json={"code": 500})
        return httpx.Response(
            200, json=_delivery([_item(34, status="CLAIMED", claimable=False, amount=50)])
        )

    async with _client(handler) as client:
        result = await ca.codearts_checkin_account("号12", "", _DEVICE_MAP, client=client)
    assert result["ok"] is True and result["status"] == "already"
    assert hosts == [
        "snap-access.cn-north-4.myhuaweicloud.com",
        "snap-access.cn-north-4.myhuaweicloud.cn",
    ]


@pytest.mark.asyncio
async def test_query_credits_reads_statistics_plugin_with_ak_sk() -> None:
    """CodeArts 积分快照走官方 statistics/plugin(空 jwt 合法),不再误报 jwt 为空。"""
    seen: list[httpx.Request] = []

    def handler(request: httpx.Request) -> httpx.Response:
        seen.append(request)
        assert request.method == "GET"
        assert request.url.path == "/snap-manager/v1/statistics/plugin"
        assert request.headers["Authorization"].startswith("SDK-HMAC-SHA256 Access=AK-TEST, ")
        assert "x-security-token" not in request.headers
        return httpx.Response(
            200,
            json={
                "data": {
                    "package": {
                        "package_name_cn": "体验版",
                        "is_credit_package": True,
                        "end_date": "2027-02-28",
                    },
                    "metrics": [
                        {"name": "usageTokenChatMessages", "value": 0},
                        {
                            "name": "usageTotalPackageCredit",
                            "package_credit_amount": 100.0,
                            "package_credit_used": 10.0,
                            "package_credit_remain": 90.0,
                        },
                    ],
                }
            },
        )

    async with _client(handler) as client:
        result = await ca.codearts_query_credits("", _DEVICE_MAP, client=client)

    assert result["error"] is None
    assert result["remaining"] == 90
    assert result["package_name"] == "体验版"
    assert result["packs"] == [
        {"limit": 100, "used": 10, "expire_time": "2027-02-28", "charge_amount": 0}
    ]
    assert [r.url.path for r in seen] == ["/snap-manager/v1/statistics/plugin"]


@pytest.mark.asyncio
async def test_query_credits_fallback_metric_and_missing_credentials() -> None:
    def handler(request: httpx.Request) -> httpx.Response:
        return httpx.Response(
            200,
            json={
                "metrics": [
                    {"name": "usageTokenChatMessages", "value": 0},
                    {"name": "usageBonusPackageCredit", "package_credit_remain": "23.6"},
                ]
            },
        )

    async with _client(handler) as client:
        result = await ca.codearts_query_credits("", _DEVICE_MAP, client=client)
        no_creds = await ca.codearts_query_credits("", {"pool_uid": "u-1"}, client=client)

    assert result["error"] is None and result["remaining"] == 24
    assert no_creds["remaining"] is None
    assert "AK/SK" in no_creds["error"]


@pytest.mark.asyncio
async def test_query_credits_missing_metric_is_error_not_zero() -> None:
    def handler(request: httpx.Request) -> httpx.Response:
        return httpx.Response(200, json={"data": {"metrics": [{"name": "other"}]}})

    async with _client(handler) as client:
        result = await ca.codearts_query_credits("", _DEVICE_MAP, client=client)

    assert result["remaining"] is None
    assert "usageTotalPackageCredit" in result["error"]
