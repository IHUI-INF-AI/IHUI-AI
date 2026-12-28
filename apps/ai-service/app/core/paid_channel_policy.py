# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""平台付费模型通道授权门（2026-12-22 立）。

背景：平台自动化评测曾在管理员未同意的情况下走 SwiftAPI 付费通道批量调用
glm-5.4，把账号余额扣成负数。这里建立 fail-closed 的代码级硬闸：

1. 默认拒绝一切平台付费通道（system_configs 无配置、配置损坏、查询失败都按拒绝）；
2. 只有管理员在配置中开启总开关，并明确列出的「平台渠道 + 模型」才允许调用；
3. 评测影子实例（AGENT_EVAL_SHADOW=1）永远禁止走平台付费通道，只许免费/账号池；
4. 免费/本地/账号池 provider 不受影响。

策略唯一真相源存 system_configs.key = 'ai_paid_channel_policy'（JSON），
与 apps/api/src/services/ai-paid-channel-policy.ts 共用同一份数据结构。
"""

from __future__ import annotations

import json
import logging
import time
from contextlib import contextmanager
from contextvars import ContextVar
from typing import Any, Iterator

logger = logging.getLogger(__name__)

POLICY_KEY = "ai_paid_channel_policy"
_POLICY_CACHE_TTL_S = 5.0
_CACHE: tuple[float, dict[str, Any]] | None = None

# 明确零成本 / 本地 / 账号池类 provider：不触发付费授权门。
NON_PAID_PROVIDER_CODES = frozenset(
    {
        "agnes",
        "aihorde",
        "cloudflare",
        "cloudflare_workers_ai",
        "custom",
        "github_models",
        "huggingface",
        "llamacpp",
        "llm7",
        "lmstudio",
        "mock",
        "ollama",
        "opencode",
        "opencode_zen",
        "pollinations",
        "qoder",
        "vllm",
        "xinference",
        "reka",
        "routeway",
        "bazaarlink",
        "ainative",
        "ovh",
        "nlpcloud",
        "scaleway",
        "alibaba-intl",
        # 账号池反代（免用户 key，零平台付费开销）
        "codearts",
        "codex",
        "cursor",
        "doubao",
        "grokbot",
        "ihui",
        "ihui_relay",
        "lingma",
        "loomy",
        "minimax",
        "raccoon",
        "trae",
        "workbuddy",
        "workbuddy_relay",
        "zcode",
    }
)

# 平台采购成本为 0 的具体模型（智谱官方长期免费档，ai_model_config_models 成本为 0）。
# 智谱同一 provider 下还有 glm-5.2/glm-5 等付费模型，不能放行整个 provider 或 glm- 前缀。
FREE_MODEL_NAMES = frozenset(
    {
        "glm-4.5-flash",
        "glm-4-flash-250414",
        "glm-4.1v-thinking-flash",
        "glm-4v-flash",
        "glm-z1-flash",
    }
)

FREE_MODEL_PREFIXES = (
    "cloudflare/",
    "@cf/",
    "github/",
    "huggingface/",
    "pollinations/",
    "llm7/",
    "ovh/",
    "aihorde/",
    "reka/",
    "routeway/",
    "bazaarlink/",
    "ainative/",
    "opencode/",
    "vercel/",
    "modal/",
    "inferencenet/",
    "nlpcloud/",
    "scaleway/",
    "alibaba-intl/",
)


class PaidChannelNotAuthorizedError(ValueError):
    """平台付费模型未获得管理员授权时抛出；路由层据此回 403。"""

    code = "PAID_CHANNEL_NOT_AUTHORIZED"
    status_code = 403

    def __init__(self, model: str, provider_code: str = "", reason: str = "") -> None:
        self.model = model
        self.provider_code = provider_code
        detail = reason or f"平台付费模型「{model}」尚未获得管理员授权，已拦截"
        super().__init__(detail)

    def to_payload(self) -> dict[str, Any]:
        """统一 403 响应体，与 Node 侧 paidChannelDeniedResponse 同构。"""
        return {
            "code": 403,
            "message": str(self),
            "errorCode": self.code,
            "providerCode": self.provider_code or "unknown",
            "modelId": self.model or "",
        }


def _default_policy() -> dict[str, Any]:
    return {
        "allow_paid_channels": False,
        "allowed_models": [],
        "note": "",
        "updated_at": "",
        "updated_by": "",
    }


def clear_paid_channel_policy_cache() -> None:
    global _CACHE
    _CACHE = None


def parse_paid_channel_policy(raw: Any) -> dict[str, Any]:
    """解析策略；任何缺失/损坏/未知形态都 fail-closed 回落为全部拒绝。"""
    policy = _default_policy()
    if raw is None:
        return policy
    data: Any = raw
    if isinstance(raw, str):
        try:
            data = json.loads(raw)
        except (TypeError, ValueError):
            return policy
    if not isinstance(data, dict):
        return policy

    policy["allow_paid_channels"] = data.get("allowPaidChannels") is True
    allowed: list[dict[str, str]] = []
    seen: set[tuple[str, str]] = set()
    raw_allowed = data.get("allowedModels")
    if isinstance(raw_allowed, list):
        for item in raw_allowed:
            if not isinstance(item, dict):
                continue
            provider = str(item.get("providerCode") or "").strip().lower()
            model_id = str(item.get("modelId") or "").strip()
            if not provider or not model_id:
                continue
            key = (provider, model_id.lower())
            if key in seen:
                continue
            seen.add(key)
            allowed.append({"provider_code": provider, "model_id": model_id})
    policy["allowed_models"] = allowed
    policy["note"] = str(data.get("note") or "")[:500]
    policy["updated_at"] = str(data.get("updatedAt") or "")
    policy["updated_by"] = str(data.get("updatedBy") or "")
    return policy


async def load_paid_channel_policy(*, force_refresh: bool = False) -> dict[str, Any]:
    """读取最新策略；DB 异常时按全部拒绝处理并缓存短时间，避免放大故障。"""
    global _CACHE
    now = time.monotonic()
    if not force_refresh and _CACHE is not None and now - _CACHE[0] < _POLICY_CACHE_TTL_S:
        return _CACHE[1]
    policy = _default_policy()
    try:
        from .db_pool import get_shared_pool

        pool = await get_shared_pool()
        async with pool.acquire() as conn:
            row = await conn.fetchrow(
                "SELECT value FROM system_configs WHERE key = $1 LIMIT 1",
                POLICY_KEY,
            )
        policy = parse_paid_channel_policy(row["value"] if row else None)
    except Exception as e:  # noqa: BLE001 - fail-closed
        logger.warning("[paid-policy] 读取授权配置失败，按全部拒绝处理: %s", e)
        policy = _default_policy()
    _CACHE = (now, policy)
    return policy


def _normalize_model_names(model: str) -> set[str]:
    raw = (model or "").strip().lower()
    if not raw:
        return set()
    names = {raw}
    if "/" in raw:
        names.add(raw.rsplit("/", 1)[-1])
    return {n for n in names if n}


def is_model_in_allowlist(
    policy: dict[str, Any],
    provider_code: str,
    model: str,
) -> bool:
    provider = (provider_code or "").strip().lower()
    if not provider:
        return False
    candidate_names = _normalize_model_names(model)
    if not candidate_names:
        return False
    for item in policy.get("allowed_models") or []:
        if str(item.get("provider_code") or "").strip().lower() != provider:
            continue
        allowed_names = _normalize_model_names(str(item.get("model_id") or ""))
        if candidate_names & allowed_names:
            return True
    return False


def is_non_paid_provider(provider_code: str, model: str = "") -> bool:
    provider = (provider_code or "").strip().lower()
    if provider in NON_PAID_PROVIDER_CODES:
        return True
    lowered_model = (model or "").strip().lower()
    if any(lowered_model.startswith(prefix) for prefix in FREE_MODEL_PREFIXES):
        return True
    # OpenRouter 等聚合渠道的零价变体（与 apps/api free-provider-prefixes.ts 同口径）。
    if lowered_model.endswith(":free"):
        return True
    # 精确命中平台零采购成本模型（带不带 provider 前缀都放行，避免误放行同厂商付费模型）。
    if lowered_model in FREE_MODEL_NAMES or lowered_model.rsplit("/", 1)[-1] in FREE_MODEL_NAMES:
        return True
    # 模型前缀显式属于免费/本地 provider 时同样放行。
    if "/" in lowered_model and lowered_model.split("/", 1)[0] in NON_PAID_PROVIDER_CODES:
        return True
    return False


def _is_eval_instance() -> bool:
    try:
        from .eval_shadow import env_enabled

        return env_enabled()
    except Exception:
        return False


# 运行时单次同意票（2026-12-22 立）：管理员在确认弹窗勾选模型后，apps/api 签一枚
# 2 分钟短票并绑定当前用户；只在本轮请求上下文内生效，不写全局策略表，到期自动失效。
_PAID_CONSENT_AUDIENCE = "ihui-paid-channel-consent"
_PAID_CONSENT_TYPE = "paid-channel-consent"
_PAID_CONSENT_CTX: ContextVar[list[dict[str, str]] | None] = ContextVar(
    "paid_channel_consent", default=None
)


def verify_paid_consent_token(
    token: str | None,
    owner_uuid: str | None,
    *,
    trust_unbound_subject: bool = False,
) -> list[dict[str, str]] | None:
    """验证单次同意票；任何缺失/验签失败/主体不符都返回 None（fail-closed）。

    ``trust_unbound_subject`` 仅供已鉴权的内部 system-worker 调用使用：apps/api
    用系统票据代调 ai-service 时，真实操作人已由 Node 侧校验，这里仍需验签、
    验类型/受众/有效期，但不再拿占位 system_owner_uuid 去比对短票主体。
    """
    raw = (token or "").strip()
    owner = str(owner_uuid or "").strip()
    if not raw or (not owner and not trust_unbound_subject):
        return None
    try:
        import jwt

        from .config import settings

        secret = getattr(settings, "jwt_secret", "") or ""
        if not secret:
            return None
        payload = jwt.decode(
            raw,
            secret,
            algorithms=["HS256"],
            audience=_PAID_CONSENT_AUDIENCE,
        )
    except Exception:  # noqa: BLE001 - 票无效一律按未同意处理
        return None
    if not isinstance(payload, dict) or payload.get("type") != _PAID_CONSENT_TYPE:
        return None
    subject = str(payload.get("sub") or "").strip()
    if not subject:
        return None
    if owner and subject != owner:
        return None
    raw_models = payload.get("allowedModels")
    if not isinstance(raw_models, list):
        return None
    allowed: list[dict[str, str]] = []
    for item in raw_models[:64]:
        if not isinstance(item, dict):
            continue
        provider = str(item.get("providerCode") or "").strip().lower()
        model_id = str(item.get("modelId") or "").strip()
        if not provider or not model_id:
            continue
        allowed.append({"provider_code": provider, "model_id": model_id})
    return allowed or None


def bind_paid_consent(
    token: str | None,
    owner_uuid: str | None,
    *,
    trust_unbound_subject: bool = False,
) -> None:
    """把已验签的单次同意票绑定到当前异步上下文（流式生成器任务内使用）。"""
    _PAID_CONSENT_CTX.set(
        verify_paid_consent_token(
            token, owner_uuid, trust_unbound_subject=trust_unbound_subject
        )
    )


@contextmanager
def paid_consent_scope(
    token: str | None,
    owner_uuid: str | None,
    *,
    trust_unbound_subject: bool = False,
) -> Iterator[None]:
    """在同步/非流式调用期间临时启用单次同意票，退出时恢复上下文。"""
    reset = _PAID_CONSENT_CTX.set(
        verify_paid_consent_token(
            token, owner_uuid, trust_unbound_subject=trust_unbound_subject
        )
    )
    try:
        yield
    finally:
        _PAID_CONSENT_CTX.reset(reset)


class PaidConsentContextMiddleware:
    """纯 ASGI 中间件：把请求头的单次同意票绑定到本次请求的异步上下文。

    注册顺序需位于 JWTAuthMiddleware 内侧（先注册本中间件，再注册 JWT），
    这样进入本中间件时 ``scope["state"]["user_id"]`` 已被鉴权中间件写入，
    可校验短票主体；纯 ASGI 形态不会包一层 BaseHTTPMiddleware，避免干扰 SSE 流。
    """

    def __init__(self, app: Any) -> None:
        self.app = app

    async def __call__(self, scope: dict[str, Any], receive: Any, send: Any) -> None:
        if scope.get("type") != "http":
            await self.app(scope, receive, send)
            return
        headers = {
            key.decode("latin-1").lower(): value.decode("latin-1")
            for key, value in scope.get("headers") or []
        }
        token = headers.get("x-ihui-paid-consent")
        state = scope.get("state") or {}
        uid = state.get("user_id")
        if str(uid) == "system-worker":
            # 内部系统票据代调：真实操作人已在 API 网关校验过，这里只验短票
            # 签名/受众/有效期与所选模型，不再用占位 system_owner_uuid 比对主体。
            with paid_consent_scope(token, None, trust_unbound_subject=True):
                await self.app(scope, receive, send)
            return
        owner = str(uid) if uid else None
        with paid_consent_scope(token, owner):
            await self.app(scope, receive, send)


def is_model_in_consent(provider_code: str, model: str) -> bool:
    """当前请求上下文里的单次同意票是否覆盖该 provider + model。"""
    allowed = _PAID_CONSENT_CTX.get()
    if not allowed:
        return False
    provider = (provider_code or "").strip().lower()
    if not provider:
        return False
    candidate_names = _normalize_model_names(model)
    if not candidate_names:
        return False
    for item in allowed:
        if item["provider_code"] != provider:
            continue
        if candidate_names & _normalize_model_names(item["model_id"]):
            return True
    return False


async def is_paid_model_allowed(provider_code: str, model: str) -> bool:
    """平台付费通道是否允许本次调用；免费/本地/账号池路径直接放行。"""
    if is_non_paid_provider(provider_code, model):
        return True
    if _is_eval_instance():
        return False
    policy = await load_paid_channel_policy()
    if not policy.get("allow_paid_channels"):
        return False
    return is_model_in_allowlist(policy, provider_code, model)


async def assert_paid_model_allowed(
    provider_code: str,
    model: str,
) -> None:
    if await is_paid_model_allowed(provider_code, model):
        return
    if _is_eval_instance():
        raise PaidChannelNotAuthorizedError(
            model,
            provider_code,
            f"评测/自动化任务禁止使用平台付费模型「{model}」，请改用免费模型或账号池",
        )
    if is_model_in_consent(provider_code, model):
        return
    raise PaidChannelNotAuthorizedError(model, provider_code)
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
