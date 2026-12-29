# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""响应脱敏中间件(2026-07-22 立,与 api 端 plugins/response-sanitizer.ts 对等)。

递归将响应 JSON 中的敏感字段(api_key / secret / token / password / twoFactorSecret)
替换为 "***",防止敏感信息泄露到 HTTP 响应。

设计:
- 仅处理 2xx + application/json 响应(SSE / 流式响应跳过)
- 字段名大小写不敏感,子串匹配(如 passwordHash / refreshToken 均命中)
- 脱敏失败 fail-open(不影响正常响应)
- 数据主体访问自身数据时可设 request.state.skip_response_sanitization = True 跳过

P0-5m(2026-07-30):增加白名单 SAFE_KEYS,保护 LLM usage 字段(prompt_tokens /
completion_tokens / total_tokens)不被 "token" 子串规则误伤。这些字段是调用方
必需的计费数据,脱敏会导致 /v1/chat/completions 响应 usage 为空。
"""
from __future__ import annotations

import json
import logging
from collections.abc import Awaitable, Callable
from typing import Any

from starlette.middleware.base import BaseHTTPMiddleware
from starlette.requests import Request
from starlette.responses import Response

logger = logging.getLogger(__name__)

# 敏感字段名集合(小写,子串匹配)
SENSITIVE_KEYS: set[str] = {
    "api_key",
    "secret",
    "token",
    "password",
    "twofactorsecret",
    # 2026-09-09 P1 补漏:camelCase 键名小写后与 snake_case 规则不匹配,
    # apiKey/accessKey/privateKey 等此前可原样透出。
    "apikey",
    "accesskey",
    "privatekey",
    "authorization",
    "credential",
    "cookie",
    # 2026-09-10 修正:sessionid 不脱敏——它是客户端资源句柄(debug/agent-runtime 的
    # status/cancel/resume/attach 等路由靠它拼 URL),掩码直接破坏 API 且无安全收益
    # (会话标识由服务端签发、本就回传给同一客户端)。sessionkey 保留(名字偏秘密,
    # 业务代码零出现,误伤面为零)。
    "sessionkey",
}

# 白名单:即便命中敏感规则也不脱敏(LLM usage 计量字段,调用方必需)
# P0-5m(2026-07-30):prompt_tokens 等含 "token" 子串会被误伤,导致 usage 返回 ***
# L5-12(2026-08-12):tokenUsage(agent-runtime TokenUsageChart 数据)含 "token"
# 子串被误伤 → 整个值脱敏为 ***;补充白名单。
SAFE_KEYS: set[str] = {
    "prompt_tokens",
    "completion_tokens",
    "total_tokens",
    "tokenusage",
    "token_usage",
    # B10(2026-09-25):cookie_count 是计数值(len(cookies),见 routers/browser_hub.py
    # SessionInfo 契约 cookie_count: int),不是 cookie 内容;"cookie" 子串规则曾把它
    # 打成 "***",CI e2e-browser-hub 首跑抓到 typeof 变 string。与 prompt_tokens 同型
    # 误伤(P0-5m)。cookie 真内容(cookie / cookies / cookie_string)仍照常脱敏。
    "cookie_count",
    # B11(2026-09-29):cookieHealth 是健康度元数据对象(level / days_since_verified /
    # last_verified_at / predicted_expiry,见 services/publish/account_state.py 的
    # cookie_health_payload),不含任何 cookie 内容;"cookie" 子串规则把整个对象打成
    # "***",前端 CookieHealthIndicator 悬浮详情读 days_since_verified 变 undefined,
    # .toFixed() 抛 TypeError → 整页落 error boundary("页面加载时发生错误")。
    # 与 cookie_count 同族误伤。cookie 真内容仍照常脱敏。
    "cookiehealth",
    "cookie_health",
    # 2026-11-11:模型实测能力里的 context.tokens 是针测规模(整数),不是密钥;
    # 全库同名 "tokens" 字段均为计量值(仓库内无 "tokens": [...] 的密钥列表),误伤面为零。
    "tokens",
    # 2026-11-23:连接器的 credential_source 是来源枚举(platform_env / public / 空串),
    # 不含任何凭据内容;"credential" 子串规则曾把它整个打成 "***",前端据此判断托管来源
    # 时会读到掩码。真正的 app_id/app_secret 等凭据键仍照常脱敏。
    "credential_source",
    # 2026-12-05:成本预检的 token 计量字段(estimatedTokensIn/Out)是预检数字,
    # 不是凭据;此前被 "token" 子串误伤成 "***",前端只能读到字符串。按 SAFE_KEYS
    # 既有语义放行,凭据本体(secret/token 值)仍照常脱敏。
    "estimatedtokensin",
    "estimatedtokensout",
    "estimatedtokensoutlow",
    "estimatedtokensouthigh",
    "estimatedtokenslow",
    "estimatedtokenshigh",
    # 2026-12-05:usageDetail 的 camelCase 计量键同样是计费数据,不是凭据。
    "prompttokens",
    "completiontokens",
    "totaltokens",
    "reasoningtokens",
    "cachereadtokens",
    "cachewritetokens",
    # 2026-12-05:首字耗时是性能计量,不是凭据。
    "firsttokenms",
    # 2026-12-16:RN 真机「用量统计」抓到 `/api/v1/ai/usage/{quota,stats}` 的
    # used_tokens / total_input_tokens / total_output_tokens 与 breakdown 内的
    # input_tokens / output_tokens 被 "token" 子串规则整值打成 "***",
    # 前端 formatTokens 只能把它当字符串原样渲染,页面显示「已用 *** / 输入 *** / 输出 ***」。
    # 这些是**本人自己的 token 计量数字**,该端点不返回任何凭据;按 SAFE_KEYS 既有语义放行。
    # 注意:裸 "token" / "tokens" 之外的凭据键(access_token/refresh_token)仍照常脱敏。
    # 两语言各持一份白名单,已加 parity 门禁 scripts/check-response-mask-safe-keys-parity.mjs
    # 防再次分叉(本次 bug 的根因就是两边各改各的)。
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

MASK = "***"

# 不应从原响应复制的 header(由 Response 自动设置)
_SKIP_HEADERS: set[str] = {
    "content-length",
    "content-type",
    "transfer-encoding",
}


def _is_sensitive_key(key: str) -> bool:
    """判断字段名是否命中敏感规则(子串匹配,大小写不敏感)。

    P0-5m(2026-07-30):白名单优先,SAFE_KEYS 中的字段名即便命中敏感规则也不脱敏。
    """
    lower = key.lower()
    # 白名单优先(LLM usage 计量字段)
    if lower in SAFE_KEYS:
        return False
    return any(k in lower for k in SENSITIVE_KEYS)


def _sanitize_response(data: Any) -> Any:
    """递归脱敏:命中敏感字段名的值替换为 ***,其余递归处理。

    返回新对象(不改原对象)。对于敏感字段的值,无论类型(字符串/对象/数组)
    都统一替换为 "***"(对齐 TS 端 maskValue 行为)。
    """
    if isinstance(data, list):
        return [_sanitize_response(item) for item in data]
    if isinstance(data, dict):
        result: dict[str, Any] = {}
        for k, v in data.items():
            if _is_sensitive_key(k):
                result[k] = MASK
            else:
                result[k] = _sanitize_response(v)
        return result
    return data


class ResponseSanitizerMiddleware(BaseHTTPMiddleware):
    """响应脱敏中间件 — 拦截 JSON 响应,递归替换敏感字段值为 ***。"""

    async def dispatch(
        self, request: Request, call_next: Callable[[Request], Awaitable[Response]]
    ) -> Response:
        response = await call_next(request)

        # 2026-12-01: `/api/mcp/tools` 返回的是工具 JSON Schema，不是业务数据。
        # 字段名 spreadsheets_token 等会命中 "token" 子串，被替换成 "***" 后
        # schema 变成 {"type":"object","properties":{"spreadsheet_token":"***"}}，
        # OpenAI 兼容模型直接 400（Tool parameters 不是 object）。schema 本身不含
        # 凭据值，必须原样返回；工具调用结果仍照常脱敏。
        if request.url.path.rstrip("/") == "/api/mcp/tools":
            return response

        # 数据主体访问自身数据时跳过脱敏(GDPR 导出等场景)
        if getattr(request.state, "skip_response_sanitization", False):
            return response

        # 仅处理 2xx
        if not (200 <= response.status_code < 300):
            return response

        content_type = response.headers.get("content-type", "")
        # 仅处理 JSON,跳过 SSE
        if "application/json" not in content_type or "text/event-stream" in content_type:
            return response

        # 消费响应 body(流式 → 缓冲到内存)
        # 注:StreamingResponse 才有 body_iterator;普通 Response 没有。
        # 用 getattr + Any 处理两种情况(mypy 严格模式下 Response 类型不含该属性)。
        body_iter = getattr(response, "body_iterator", None)
        if body_iter is None:
            return response
        body_chunks: list[bytes] = []
        async for chunk in body_iter:
            if isinstance(chunk, str):
                chunk = chunk.encode("utf-8")
            body_chunks.append(chunk)
        body_bytes = b"".join(body_chunks)

        if not body_bytes:
            return response

        try:
            data = json.loads(body_bytes)
            masked = _sanitize_response(data)
            new_body = json.dumps(masked, ensure_ascii=False).encode("utf-8")
        except (json.JSONDecodeError, UnicodeDecodeError, TypeError):
            # 脱敏失败不影响正常响应(fail-open)
            return response

        # 构建新响应(保留原 header,更新 content-length)
        new_response = Response(
            content=new_body,
            status_code=response.status_code,
            media_type="application/json",
        )
        for key, value in response.headers.items():
            if key.lower() not in _SKIP_HEADERS:
                new_response.headers[key] = value

        return new_response


def setup_response_sanitizer_middleware(app: Any) -> None:
    """注册响应脱敏中间件到 FastAPI app。"""
    app.add_middleware(ResponseSanitizerMiddleware)
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
