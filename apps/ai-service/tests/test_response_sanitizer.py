# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""response_sanitizer.py 单元测试:响应脱敏中间件。

测试覆盖:
- _is_sensitive_key:敏感字段识别(子串匹配 / 大小写不敏感 / 边界)
- _sanitize_response:递归脱敏(嵌套 dict / list / 标量 / 不变原对象 / 任意类型值)
- ResponseSanitizerMiddleware:HTTP 行为(2xx 脱敏 / 非 2xx 放行 / SSE 跳过 / skip 标志 / 空 body / header 保留)
- setup 函数:中间件注册
"""
from __future__ import annotations

from httpx import ASGITransport, AsyncClient
from starlette.applications import Starlette
from starlette.responses import JSONResponse, Response, StreamingResponse

from app.middleware.response_sanitizer import (
    MASK,
    SAFE_KEYS,
    SENSITIVE_KEYS,
    ResponseSanitizerMiddleware,
    _is_sensitive_key,
    _sanitize_response,
    setup_response_sanitizer_middleware,
)

# =============================================================================
# _is_sensitive_key — 敏感字段识别
# =============================================================================


def test_is_sensitive_key_api_key():
    assert _is_sensitive_key("api_key") is True


def test_is_sensitive_key_password_substring():
    """passwordHash 命中 'password' 子串。"""
    assert _is_sensitive_key("passwordHash") is True


def test_is_sensitive_key_token_substring():
    """refreshToken 命中 'token' 子串。"""
    assert _is_sensitive_key("refreshToken") is True


def test_is_sensitive_key_case_insensitive():
    assert _is_sensitive_key("API_KEY") is True
    assert _is_sensitive_key("Password") is True


def test_is_sensitive_key_secret():
    assert _is_sensitive_key("client_secret") is True


def test_is_sensitive_key_twofactorsecret():
    assert _is_sensitive_key("twoFactorSecret") is True


def test_is_sensitive_key_safe_key_returns_false():
    assert _is_sensitive_key("username") is False
    assert _is_sensitive_key("email") is False


def test_cost_estimate_range_fields_are_not_masked():
    """2026-12-05:预检区间字段是计量数字,不是凭据,不能被 token 子串误伤。"""
    data = {
        "estimatedTokensOutLow": 134,
        "estimatedTokensOutHigh": 407,
        "estimatedTokensLow": 1581,
        "estimatedTokensHigh": 1854,
        "estimatedCostUsdLow": 0.001816,
    }
    result = _sanitize_response(data)
    assert result == data


def test_is_sensitive_key_empty_string_returns_false():
    assert _is_sensitive_key("") is False


def test_is_sensitive_key_camelcase_apikey_not_matched():
    """'ApiKey'.lower()='apikey' 命中 camelCase 补漏规则(2026-09-09 090ddf17f 起
    camelCase 敏感键纳入脱敏,修复此前明文透出)。"""
    assert _is_sensitive_key("ApiKey") is True


# =============================================================================
# _sanitize_response — 递归脱敏
# =============================================================================


def test_sanitize_flat_dict_masks_sensitive():
    data = {"name": "alice", "api_key": "sk-123"}
    result = _sanitize_response(data)
    assert result["api_key"] == MASK
    assert result["name"] == "alice"


def test_sanitize_nested_dict_masks_sensitive():
    data = {"user": {"name": "bob", "password": "hidden", "safe": "ok"}}
    result = _sanitize_response(data)
    assert result["user"]["password"] == MASK
    assert result["user"]["name"] == "bob"
    assert result["user"]["safe"] == "ok"


def test_sanitize_list_of_dicts_masks_sensitive():
    data = [{"token": "tok1"}, {"token": "tok2", "name": "item"}]
    result = _sanitize_response(data)
    assert result[0]["token"] == MASK
    assert result[1]["token"] == MASK
    assert result[1]["name"] == "item"


def test_sanitize_deeply_nested_dict():
    data = {"a": {"b": {"c": {"secret": "hidden"}}}}
    result = _sanitize_response(data)
    assert result["a"]["b"]["c"]["secret"] == MASK


def test_sanitize_preserves_scalar_values():
    assert _sanitize_response("plain string") == "plain string"
    assert _sanitize_response(42) == 42
    assert _sanitize_response(3.14) == 3.14
    assert _sanitize_response(None) is None
    assert _sanitize_response(True) is True


def test_sanitize_does_not_mutate_original():
    data = {"api_key": "sk-123", "nested": {"token": "tok"}}
    original = {"api_key": "sk-123", "nested": {"token": "tok"}}
    _sanitize_response(data)
    assert data == original


def test_sanitize_masks_value_regardless_of_type():
    """敏感字段的值无论类型(字符串/数字/对象/数组)都替换为 ***。"""
    data = {
        "password": "string",
        "token": 12345,
        "secret": {"nested": "dict"},
        "api_key": ["a", "b"],
    }
    result = _sanitize_response(data)
    assert result["password"] == MASK
    assert result["token"] == MASK
    assert result["secret"] == MASK
    assert result["api_key"] == MASK


def test_sanitize_no_sensitive_fields_returns_equal():
    data = {"a": 1, "b": "hello", "c": [1, 2, 3], "d": {"e": "f"}}
    result = _sanitize_response(data)
    assert result == data


def test_sanitize_empty_structures():
    assert _sanitize_response({}) == {}
    assert _sanitize_response([]) == []


def test_sanitize_mask_constant_value():
    assert MASK == "***"


# =============================================================================
# ResponseSanitizerMiddleware — HTTP 行为(async httpx + ASGITransport)
# =============================================================================


def _make_response_sanitizer_app() -> Starlette:
    app = Starlette()

    async def json_endpoint(request):
        return JSONResponse({
            "user": "alice",
            "api_key": "sk-secret-123",
            "nested": {"password": "hidden", "safe": "ok"},
            "items": [{"token": "tok-abc", "name": "item1"}],
        })

    async def error_endpoint(request):
        return JSONResponse({"error": "bad", "api_key": "leaked"}, status_code=500)

    async def sse_endpoint(request):
        async def gen():
            yield b'data: {"api_key": "leaked"}\n\n'

        return StreamingResponse(gen(), media_type="text/event-stream")

    async def skip_endpoint(request):
        request.state.skip_response_sanitization = True
        return JSONResponse({"api_key": "sk-not-masked"})

    async def empty_endpoint(request):
        return Response(content=b"", status_code=200, media_type="application/json")

    async def header_endpoint(request):
        resp = JSONResponse({"api_key": "sk"})
        resp.headers["X-Custom"] = "kept"
        return resp

    app.add_route("/json", json_endpoint, methods=["GET"])
    app.add_route("/error", error_endpoint, methods=["GET"])
    app.add_route("/sse", sse_endpoint, methods=["GET"])
    app.add_route("/skip", skip_endpoint, methods=["GET"])
    app.add_route("/empty", empty_endpoint, methods=["GET"])
    app.add_route("/header", header_endpoint, methods=["GET"])
    app.add_middleware(ResponseSanitizerMiddleware)
    return app


async def test_middleware_masks_sensitive_fields_in_json():
    app = _make_response_sanitizer_app()
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as ac:
        resp = await ac.get("/json")
    assert resp.status_code == 200
    body = resp.json()
    assert body["user"] == "alice"
    assert body["api_key"] == MASK
    assert body["nested"]["password"] == MASK
    assert body["nested"]["safe"] == "ok"
    assert body["items"][0]["token"] == MASK
    assert body["items"][0]["name"] == "item1"


async def test_middleware_passes_non_2xx_unmasked():
    app = _make_response_sanitizer_app()
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as ac:
        resp = await ac.get("/error")
    assert resp.status_code == 500
    body = resp.json()
    assert body["error"] == "bad"
    assert body["api_key"] == "leaked"  # 非 2xx 不脱敏


async def test_middleware_skips_sse_response():
    app = _make_response_sanitizer_app()
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as ac:
        resp = await ac.get("/sse")
    assert resp.status_code == 200
    assert "text/event-stream" in resp.headers.get("content-type", "")
    # SSE body 不被 JSON 解析/脱敏,api_key 原样保留
    assert b"api_key" in resp.content


async def test_middleware_skips_when_flag_set():
    app = _make_response_sanitizer_app()
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as ac:
        resp = await ac.get("/skip")
    assert resp.status_code == 200
    assert resp.json()["api_key"] == "sk-not-masked"


async def test_middleware_handles_empty_body():
    app = _make_response_sanitizer_app()
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as ac:
        resp = await ac.get("/empty")
    assert resp.status_code == 200
    assert resp.content == b""


async def test_middleware_preserves_custom_headers():
    app = _make_response_sanitizer_app()
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as ac:
        resp = await ac.get("/header")
    assert resp.status_code == 200
    assert resp.headers["x-custom"] == "kept"
    assert resp.json()["api_key"] == MASK


async def test_middleware_updates_content_length_after_mask():
    """脱敏后 body 长度变化,content-length 应反映新 body。"""
    app = _make_response_sanitizer_app()
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as ac:
        resp = await ac.get("/json")
    new_len = int(resp.headers.get("content-length", "0"))
    assert new_len > 0
    assert new_len == len(resp.content)


# =============================================================================
# setup 函数 + 常量
# =============================================================================


def test_setup_response_sanitizer_middleware_registers():
    app = Starlette()
    setup_response_sanitizer_middleware(app)
    assert len(app.user_middleware) >= 1


def test_sensitive_keys_set_contents():
    assert "api_key" in SENSITIVE_KEYS
    assert "secret" in SENSITIVE_KEYS
    assert "token" in SENSITIVE_KEYS
    assert "password" in SENSITIVE_KEYS
    assert "twofactorsecret" in SENSITIVE_KEYS


def test_is_sensitive_key_tokenusage_safe():
    """L5-12(2026-08-12):tokenUsage(含 token 子串)进白名单不脱敏。"""
    from app.middleware.response_sanitizer import _is_sensitive_key

    assert _is_sensitive_key("tokenUsage") is False
    assert _is_sensitive_key("token_usage") is False
    # 纯敏感字段仍应脱敏(白名单只保护计量字段)
    assert _is_sensitive_key("refreshToken") is True
    assert _is_sensitive_key("api_key") is True


def test_is_sensitive_key_cookie_count_safe():
    """B10(2026-09-25):cookie_count 是计数(len(cookies)),不是 cookie 内容。

    CI e2e-browser-hub 首跑抓到:"cookie" 子串规则把浏览器会话信息里的
    cookie_count 从数字打成 "***"(typeof 变 string,
    apps/ai-service/app/routers/browser_hub.py:70 Pydantic 契约 cookie_count: int)。
    与 P0-5m 对 prompt_tokens 的同型误伤,白名单只放计数键。
    """
    assert _is_sensitive_key("cookie_count") is False
    # 计数经递归脱敏后必须仍是数字原值(生产方 GET /api/browser/sessions/{id} 的线格式)
    assert _sanitize_response({"data": {"session_id": "x", "cookie_count": 0}}) == {
        "data": {"session_id": "x", "cookie_count": 0}
    }
    # 反向对照:cookie 真内容仍必须被脱敏,白名单不得开出泄密口子
    assert _is_sensitive_key("cookie") is True
    assert _is_sensitive_key("cookies") is True
    assert _is_sensitive_key("cookie_string") is True
    assert _is_sensitive_key("cookie_header") is True
    assert _sanitize_response({"cookie": "session=abc123"}) == {"cookie": MASK}


def test_is_sensitive_key_cookie_health_safe():
    """B11(2026-09-29):cookieHealth 是健康度元数据对象,不是 cookie 内容。

    "cookie" 子串规则把 /api/publish/accounts/health-summary 响应里每个
    cookieHealth 对象(level / days_since_verified / last_verified_at /
    predicted_expiry,见 services/publish/account_state.py cookie_health_payload)
    整个打成 "***";前端 CookieHealthIndicator 悬浮详情读 days_since_verified 得
    undefined,.toFixed() 抛 TypeError → 整页落 error boundary(生产实机抓到,
    [browser] [main-route-error] Cannot read properties of undefined (reading
    'toFixed') at CookieHealthIndicator.tsx:216)。与 B10 cookie_count 同族误伤。
    """
    assert _is_sensitive_key("cookieHealth") is False
    assert _is_sensitive_key("cookie_health") is False
    # health-summary 线格式:整个对象必须原样穿透脱敏
    ch = {
        "account_id": 5,
        "platform": "zhihu",
        "level": "expiring",
        "days_since_verified": 9.3,
        "last_verified_at": "2026-09-20T12:00:00+00:00",
        "predicted_expiry": "2026-09-28T12:00:00+00:00",
    }
    assert _sanitize_response({"data": {"items": [{"accountId": 5, "cookieHealth": ch}]}}) == {
        "data": {"items": [{"accountId": 5, "cookieHealth": ch}]}
    }
    # 反向对照:cookie 真内容不因本白名单漏网
    assert _is_sensitive_key("cookie") is True
    assert _sanitize_response({"cookieHealth": ch, "cookies": ["a=1"]}) == {
        "cookieHealth": ch,
        "cookies": MASK,
    }


def test_is_sensitive_key_credential_source_safe():
    """2026-11-23:连接器 credential_source 是来源枚举,不是凭据内容。

    "credential" 子串规则曾把 platform_env/public 整个打成 "***",前端据此
    判断托管来源时读到掩码。真正的 credential / credentials 键仍必须脱敏。
    """
    assert _is_sensitive_key("credential_source") is False
    body = {"managed": True, "credential_source": "platform_env"}
    assert _sanitize_response(body) == body
    # 反向对照:凭据本体不因本白名单漏网
    assert _is_sensitive_key("credential") is True
    assert _is_sensitive_key("credentials") is True
    assert _sanitize_response({"credentials": {"token": "x"}}) == {
        "credentials": MASK
    }
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠


# =============================================================================
# 2026-12-16:用量统计端点的 token 计量字段(真机抓到 used_tokens 被打码)
# =============================================================================


def test_usage_metering_keys_not_masked():
    """`/api/v1/ai/usage/{quota,stats}` 的计量数字不得被打成 "***"。

    真机 2026-12-16:RN「用量统计」页「已用」显示 `***`。根因即本文件所在中间件把
    used_tokens / total_input_tokens / total_output_tokens 按 "token" 子串整值打码,
    前端 formatTokens 收到字符串只能原样渲染。这些都是本人自己的计费数字,不是凭据。
    """
    quota = {
        "user_id": "30763d9f-a4c4-4f0c-84c3-16d6b8a67c35",
        "used_tokens": 12345,
        "quota_limit": 10_000_000,
        "remaining": 9_987_655,
        "usage_percent": 0.12,
    }
    stats = {
        "days": 30,
        "total_tokens": 12345,
        "total_input_tokens": 12000,
        "total_output_tokens": 345,
        "total_cost": 0.42,
        "total_calls": 7,
        "daily_breakdown": {
            "2026-12-16": {
                "input_tokens": 12000,
                "output_tokens": 345,
                "total_tokens": 12345,
                "cost": 0.42,
                "calls": 7,
            }
        },
    }
    assert _sanitize_response(quota) == quota
    assert _sanitize_response(stats) == stats


def test_usage_credential_keys_still_masked():
    """同一次白名单放行不得连带放走凭据本体。"""
    for key in ("access_token", "refresh_token", "token", "api_key", "secret"):
        assert _is_sensitive_key(key) is True, key
    assert _sanitize_response({"access_token": "abc", "used_tokens": 1}) == {
        "access_token": MASK,
        "used_tokens": 1,
    }


def test_safe_keys_parity_with_typescript_sanitizer():
    """跨语言 parity:同族计量键必须在 TS 与 Python 两份白名单里都存在。

    本次 bug 的直接成因是两语言各持一份 SAFE_KEYS 且各自漏改 —— 单语言单测全绿,
    真实响应仍是 "***"。这里直接读 TS 源文件比对,任一侧漏登记即红。
    """
    from pathlib import Path

    ts_path = Path(__file__).resolve().parents[3] / "apps" / "api" / "src" / "plugins" / "response-sanitizer.ts"
    assert ts_path.is_file(), f"TS 脱敏白名单源文件缺失:{ts_path}"
    ts_text = ts_path.read_text(encoding="utf-8")
    # 只取 SAFE_KEYS 块,避免把 DEFAULT_SENSITIVE_KEYS 里的敏感词误当白名单
    start = ts_text.index("export const SAFE_KEYS")
    end = ts_text.index("])", start)
    ts_block = ts_text[start:end]
    ts_keys = set(__import__("re").findall(r"'([^']+)'", ts_block))

    required = {
        "used_tokens",
        "usedtokens",
        "total_input_tokens",
        "totalinputtokens",
        "total_output_tokens",
        "totaloutputtokens",
        "input_tokens",
        "inputtokens",
        "output_tokens",
        "outputtokens",
    }
    assert required <= ts_keys, f"TS SAFE_KEYS 缺少:{sorted(required - ts_keys)}"
    assert required <= SAFE_KEYS, f"Python SAFE_KEYS 缺少:{sorted(required - SAFE_KEYS)}"
    # 白名单本身必须是全小写,否则子串匹配口径不一致
    assert all(k == k.lower() for k in ts_keys | SAFE_KEYS)
