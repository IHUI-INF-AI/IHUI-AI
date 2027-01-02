# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""JWT 验证中间件。

与 apps/api 共享 JWT_SECRET，验证 access token 的签名与过期时间。
未配置 jwt_secret 时**默认拒绝服务**;仅当显式开启 AI_DEV_NO_AUTH=1 才跳过验证(本地开发)。
"""

import logging
from collections.abc import Awaitable, Callable
from typing import Any, cast

import jwt
from fastapi import HTTPException, Request
from starlette.middleware.base import BaseHTTPMiddleware
from starlette.responses import JSONResponse, Response

from app.core.config import settings

logger = logging.getLogger(__name__)

# 三条**不由部署配置决定**的边界(2026-09-21 O17 三通道实跑收口 + O19 agents 面收权):
#  · /.well-known/* 必须匿名可读 —— A2A / OAuth 发现协议的前提,卡片内容不含内网主机与
#    密钥。部署机 .env 一旦覆盖 JWT_PUBLIC_PATHS(pydantic-settings 以 .env 为权威值),
#    代码默认值就被整体替换 ⇒ agent-card 恒 401,严格客户端拿不到凭据前无法发现能力。
#  · 特权 router 根下的条目一律不得匿名放行 —— /api/mcp 是全部 MCP 工具的 JSON-RPC 入口
#    (O1 已把"匿名可调"定性为事故);/api/agents 是 Agent 执行面(触发 LLM 消耗、工具执行、
#    跨用户会话读写、人工审批门)。这两个 router **自身零端点级鉴权**(无 Depends、无属主
#    校验),安全性完全寄托在本中间件上,故一条目录前缀会静默覆盖该 router 现在与将来的
#    每一个端点。O19 本机实测(.env 含 /api/agents/ 时):匿名方可 ① GET /api/agents/sessions
#    列出全站会话 ② POST /api/agents/approval-response 抵达决策写入点(人工审批门可被
#    第三方自行批准) ③ 订阅 /api/agents/tasks/stream 收到他人会话实时工具事件。
#  · 兜底条目(/ 与 /api)会让整条鉴权链失效,同样剔除。
# 确需公开其中某个端点:改下面这份清单并走 code review,不得靠 .env 静默重开。
# `/api/mcp-public/wb-autopilot` 于 2026-11-10 入列(机主决策"对外曝光,任何 AI 可调用"):
# 对外远程 MCP 端点(app/routers/mcp_public.py)。与 /api/mcp(_NEVER_PUBLIC_ROOTS)不同,
# 该 router 是**专用只读白名单面**:tools/list 只回 wb_server_info/wb_action_routes 两个
# 只读工具(纯仓库数据,零凭据零 PII),写侧工具在远程面一律 -32602 不可达
# (tests/test_mcp_public.py 安全边界用例锁定),并自带 30 次/分/IP 内存限流。
# 精确路径(非目录前缀),不随 router 未来扩端点而放行。
_ALWAYS_PUBLIC: tuple[str, ...] = (
    "/.well-known/agent.json",
    "/.well-known/agent-card.json",
    "/api/mcp-public/wb-autopilot",
    # 连接器用户 OAuth 回调(2026-11-24 立):平台授权服务器把浏览器跳回该端点时,
    # 请求只带 `code`+`state`,没有也不能带用户 JWT。身份与归属完全由 state 的
    # HMAC 签名自证(connector_oauth.verify_state 校验签名/平台/owner/TTL,
    # payload 内含 user_id/tenant_id 决定令牌落库作用域),因此该端点自带鉴权,
    # 匿名穿过本中间件后仍被 state 校验拒掉 —— 变的只是"谁在拒"(与 SELF_AUTHENTICATED
    # 同型)。精确路径而非目录前缀,不随 connectors router 未来扩端点而放行。
    "/api/connectors/oauth/callback",
    # 内网端点(2026-12-06 入列):/internal/* 的唯一 router(internal_checkin_pool)
    # 每个端点都走 authorize_internal_secret_call(票/旧密钥自证),JWT 层再拦一次只会
    # 把"号池↔签到同步"整条打断 —— 本机 .env 的 JWT_PUBLIC_PATHS 未含该前缀时实测
    # 恒 401。与 SELF_AUTHENTICATED 同型:变的只是谁在拒,不是有没有拒。
    "/internal/",
    # 模型市场目录(2026-12-15 立,李总定档:模型市场全量公开浏览)。
    #
    # 事实:Web 的 `/api/llm/:path*` 由 next rewrites 直连本服务(8803),不经 api 8802
    # 的 `/api/llm/models` 路由 ⇒ 只在 8802 那侧放开匿名,**生产路径仍然是 401**,
    # 前端拿不到目录就会显示「共 0 个模型」。真正的闸在这里。
    #
    # 为什么放开是安全的(两条都已改到位,不是"大概没问题"):
    #   1. 端点只输出目录字段(id/name/provider/context_length/input_price/category/
    #      model_tier/caps/points_multiplier),不含任何密钥或账号信息;
    #   2. 端点内的受限模型过滤已在同批改为 **fail-closed**:取不到 user_id 时同样剔除
    #      `_is_restricted_model` 命中项(生产真实付费 key 模型)。改之前是
    #      `if uid and uid != "system-worker"`,匿名 = 不过滤 = 把受限清单发给任何人。
    #
    # 精确路径而非 `/api/llm/` 目录前缀:同前缀下还有 /llm/complete、/llm/verify-key、
    # /llm/models/sync(写面)等大量端面,整段放开等于把模型调用与密钥校验也对外开放。
    "/api/llm/models",
)

# router 根:该前缀下的任何条目(含精确到端点的写法)都不允许匿名可达
_NEVER_PUBLIC_ROOTS: tuple[str, ...] = ("/api/mcp", "/api/agents", "/api/rules", "/api/context")
# `/api/context` 于 2026-11-01 入列(现读依据,不是猜):那张 router 就在
# `app/services/context_engine.py`(`router = APIRouter()`),挂到 `main.py` 的
# `include_router(context_engine_router, prefix="/api/context")`。它的 7 个端点**无一处**
# 带端点级身份依赖(`grep Depends` 于该 router 零命中),身份全靠调用方**自报** query/body 里的
# `userId`,而 `GET /memory`、`DELETE /memory`、`GET /visualization` 连自报值都不看 —— 键只按
# `conversationId` 派生。本机上 8803 绑 `127.0.0.1`(同网段容器与宿主机进程可达),api→ai-service
# 这一腿又统一走系统票(`ai-service-fetch.ts` 那 8 处全传 `request=null`),所以"按主体收口"必须
# 先改出站形态,不能在这一格顺手做。本条入列挡的是**当下就能发生的那一格**:一份把
# JWT_PUBLIC_PATHS 整串替换成含 `/api/context` 的陈旧 .env,会让这些摘要/可视化面匿名可读
# (2026-10-29 的 trigger-refresh / scheduler-status 与 2026-10-29 的 /api/agents 是同一形态)。
# 本机现读 `apps/ai-service/.env:175` 仍是注释态(`# JWT_PUBLIC_PATHS=`)⇒ 对今天的行为零影响。
# `/api/rules` 于 2026-11-01 入列:那张 router 里有五格(LLM 仲裁冲突、规则试跑、效果预测、
# 学习反馈、匹配)不带端点级身份依赖 —— 一旦某份 .env 把 JWT_PUBLIC_PATHS 整串替换成含
# `/api/rules`,匿名请求就能直接驱动模型消耗并写规则反馈面(与 2026-10-29 那两条同型)。
# 本机现读 .env 第 175 行是注释态(`# JWT_PUBLIC_PATHS=`)⇒ 这一改对今天的行为零影响,
# 它挡的是"下一次整体替换配置"那一格,不是当前流量。

# 精确到端点的永不公开名单(成本面 / 调度状态面)。
# 立因(2026-10-29 实测):代码默认值已把这两条收回,但部署 .env 的
# JWT_PUBLIC_PATHS 是**整串替换**而非增量,一份陈旧 .env 就把它们静默重开了 ——
# trigger-refresh 匿名可触发 LLM 消耗,scheduler-status 匿名可读调度内部状态。
# 与 router 根同档:配置里写了也剔除;确需公开须改本清单并走 code review。
_NEVER_PUBLIC_EXACT: tuple[str, ...] = (
    "/api/admin/news/trigger-refresh",
    "/api/admin/news/scheduler-status",
    # 2027-01-02:生产 .env 仍把 /api/voice/tts 放在公开名单里,中间件跳过解析后,
    # 路由层 require_request_user_id 对任何 Bearer(含后台系统票)都判 401,免费语音
    # 合成整条链路恒 502。该端点需 JWT 保护(不再匿名暴露 TTS),配置里写了也强制剔除。
    "/api/voice/tts",
)

# 会让整条鉴权链失效的兜底放行写法
_CATCH_ALL_PUBLIC_ENTRIES: tuple[str, ...] = ("/", "/api", "/api/")


def _is_never_public(entry: str) -> bool:
    """判定一条 JWT_PUBLIC_PATHS 配置是否必须剔除(入参是配置条目,不是请求路径)。"""
    normalized = entry.strip()
    if normalized in _CATCH_ALL_PUBLIC_ENTRIES or normalized in _NEVER_PUBLIC_EXACT:
        return True
    return any(normalized == root or normalized.startswith(f"{root}/") for root in _NEVER_PUBLIC_ROOTS)


def _why_never_public(entry: str) -> str:
    normalized = entry.strip()
    if normalized in _CATCH_ALL_PUBLIC_ENTRIES:
        return "该条目会让全部 /api 路由匿名可达(等同于关闭鉴权中间件)"
    if normalized in _NEVER_PUBLIC_EXACT:
        return "该端点会消耗模型成本或泄露调度内部状态,不得匿名可达"
    return "所属 router 无端点级鉴权,匿名放行即等同于对外开放未授权执行面"


def _resolve_public_paths(raw: str) -> tuple[str, ...]:
    configured = [p.strip() for p in raw.split(",") if p.strip()]
    dropped = [p for p in configured if _is_never_public(p)]
    if dropped:
        for entry in dropped:
            logger.error(
                "[security] JWT_PUBLIC_PATHS 含 %s —— 已强制剔除:%s",
                entry,
                _why_never_public(entry),
            )
    kept = [p for p in configured if not _is_never_public(p)]
    for path in _ALWAYS_PUBLIC:
        if path not in kept:
            kept.append(path)
    return tuple(kept)


PUBLIC_PATHS = _resolve_public_paths(settings.jwt_public_paths)


class JWTAuthMiddleware(BaseHTTPMiddleware):
    """验证 Authorization: Bearer <token> 的 JWT 签名。

    - 未配置 jwt_secret 且显式开启 AI_DEV_NO_AUTH=1 时跳过(仅本地开发)
    - 未配置 jwt_secret 且未开启开关 ⇒ 500 fail-closed(不再按 node_env 推导)
    - 白名单路径跳过（health/metrics/legacy）
    - 验证失败返回 401
    - 验证成功将 userId/roleId 注入 request.state
    """

    async def dispatch(
        self, request: Request, call_next: Callable[[Request], Awaitable[Response]]
    ) -> Response:
        if not settings.jwt_secret:
            # 2026-11-01 安全强化(高危):缺 secret 不再按 node_env 推导放行。
            # 只有显式开关(AI_DEV_NO_AUTH=1)才允许跳过;否则 fail-closed 拒绝服务。
            if dev_auth_bypass_enabled():
                logger.warning(
                    "[security] JWT_SECRET 未配置且 AI_DEV_NO_AUTH=1 —— 本进程跳过鉴权(仅限本地开发)"
                )
                return await call_next(request)
            logger.error(
                "[security] JWT_SECRET 未配置且未显式开启 AI_DEV_NO_AUTH,拒绝请求(fail-closed)"
            )
            return JSONResponse(
                status_code=500,
                content={
                    "code": 500,
                    "message": "服务端安全配置错误(JWT_SECRET 缺失),拒绝服务",
                },
            )

        path = request.url.path
        # 2026-08-01 P1 安全修复:startswith 前缀匹配导致 /api/health 可绕过 /api/health-admin 等,
        # 改为:非目录路径(不以 / 结尾)用精确匹配,目录路径(以 / 结尾)用前缀匹配。
        if path in PUBLIC_PATHS or any(path.startswith(p) for p in PUBLIC_PATHS if p.endswith("/")):
            return await call_next(request)

        if request.method == "OPTIONS":
            return await call_next(request)

        # MJPEG 画面流：浏览器 <img> 不能带 Authorization 头，只能用 query token。
        # 与 WS 同口径（短票、仅这条路径、只放行 access 类型），其余 HTTP 端点仍强制 Bearer。
        if path.endswith("/mjpeg"):
            query_token = request.query_params.get("token", "").strip()
            if query_token:
                payload = self._verify_token(query_token)
                if payload is None:
                    return JSONResponse(
                        status_code=401,
                        content={"code": 401, "message": "Invalid or expired token"},
                    )
                if payload.get("type") == "refresh":
                    return JSONResponse(
                        status_code=401,
                        content={"code": 401, "message": "Refresh token cannot be used as access token"},
                    )
                user_id = principal_from_payload(payload)
                request.state.user_id = user_id
                request.state.role_id = payload.get("roleId", 0)
                request.state.jwt_payload = payload
                _bind_inbound_user_header(request, user_id)
                return await call_next(request)

        auth_header = request.headers.get("Authorization", "")
        if not auth_header.startswith("Bearer "):
            # 前端 Next.js 代理到本服务时,内存 token 为空可能仅携带 cookie。
            # 优先读 Authorization: Bearer,兜底读 HttpOnly cookie 的 auth_token。
            cookie_token = request.cookies.get("auth_token")
            if cookie_token:
                auth_header = f"Bearer {cookie_token}"
            else:
                return JSONResponse(
                    status_code=401,
                    content={"code": 401, "message": "Authentication required"},
                )

        token = auth_header[7:].strip()
        payload = self._verify_token(token)
        if payload is None:
            return JSONResponse(
                status_code=401,
                content={"code": 401, "message": "Invalid or expired token"},
            )

        if payload.get("type") == "refresh":
            return JSONResponse(
                status_code=401,
                content={"code": 401, "message": "Refresh token cannot be used as access token"},
            )

        # 兼容 apps/api 的 JWT payload:apps/api 用 setSubject(userId) 写入 sub 字段,
        # 也可能直接写 userId 字段(由 issueTokenPair 不同实现产生)。
        # 优先读 sub(JWT RFC 7519 标准),其次 userId(老格式)。
        user_id = principal_from_payload(payload)
        role_id = payload.get("roleId", 0)
        request.state.user_id = user_id
        request.state.role_id = role_id
        request.state.jwt_payload = payload
        # 安全强化(2026-11-01):客户端可整写的 x-user-id 一律覆写成本次已验签主体。
        # 判据出口只有这一份;读明文头的那三族 v1 路由走 resolve_inbound_actor,两者
        # 失效方向相同(拿不到已验证主体 ⇒ 401,绝不放行成"调用者自称的那个人")。
        _bind_inbound_user_header(request, user_id)

        return await call_next(request)

    @staticmethod
    def _verify_token(token: str) -> dict[str, Any] | None:
        try:
            payload = jwt.decode(
                token,
                settings.jwt_secret,
                algorithms=["HS256"],
                issuer=settings.jwt_issuer,
                # P1-2 修复(2026-08-06):校验 aud,apps/api 签发 access token 时 aud='ihui-ai-users'
                # (packages/auth/src/jwt.ts AUDIENCE),防跨服务 token 误用。
                audience="ihui-ai-users",
            )
            if payload.get("type") and payload["type"] != "access":
                return None
            return payload
        except jwt.ExpiredSignatureError:
            logger.debug("JWT expired")
            return None
        except jwt.InvalidTokenError as e:
            logger.debug("JWT invalid: %s", e)
            return None


def _bind_inbound_user_header(request: Request, user_id: str | None) -> None:
    """把客户端自带的 `x-user-id` 请求头**覆写**为本次已验签主体(仅在头存在时)。

    为什么在中间件做而不是只改路由:明文身份头是"客户端可整写字段",AGENTS §5 已禁
    它承载身份;但仓内已有三族 v1 路由以 `Header(alias="X-User-Id")` 形状读它,逐个改
    完仍挡不住下一族新写的端点重犯。这里在唯一的验签出口把值钉成已验证主体,读明文头
    的历史代码拿到的就是同一个人 —— 覆写不新增头(给没有该头的请求造一枚"身份"是另一种
    放开)。判据与 `app/core/inbound_identity.py` 同一方向:拿不到主体就不动。
    """
    if not user_id:
        return
    raw_headers = request.scope.get("headers")
    if not isinstance(raw_headers, list):
        return
    try:
        encoded = str(user_id).encode("latin-1")
    except (UnicodeError, ValueError):
        return
    for index, item in enumerate(raw_headers):
        try:
            name_bytes, _value_bytes = item
            name = name_bytes.decode("latin-1").lower()
        except (AttributeError, UnicodeError, ValueError):
            continue
        if name == "x-user-id":
            raw_headers[index] = (b"x-user-id", encoded)


def dev_auth_bypass_enabled() -> bool:
    """是否允许"整站不做鉴权"—— 唯一判据(2026-11-01 安全强化,高危)。

    此前中间件按 `jwt_secret 为空 + node_env == "development"` 推导放行,`auth_globally_enforced`
    与 `require_request_user_id` 又各自按同一对条件复算 ⇒ "缺一个 secret"等于"关掉鉴权 +
    全站单一 dev 身份",归属隔离整条失效。

    现在的规则:
      · `AI_DEV_NO_AUTH=1` 是唯一开关(默认关);
      · 且 `JWT_SECRET` 为空(配了真实密钥就照样验签 —— 开关不是"跳过验签"的后门);
      · `node_env` 不再参与判定(它只是文档开关/部署标识,不再能单独把鉴权关掉)。
    """
    return bool(getattr(settings, "ai_dev_no_auth", False)) and not bool(settings.jwt_secret)


async def get_current_user_id(request: Request) -> str:
    """FastAPI 依赖项：获取当前用户 ID。"""
    user_id = getattr(request.state, "user_id", None)
    if not user_id:
        raise HTTPException(status_code=401, detail="Not authenticated")
    return cast(str, user_id)


def actor_user_id(request: Request) -> str | None:
    """中间件注入的已验证主体;没有则 None(不猜、不默认放开成"人人相同")。

    与 `get_current_user_id` 读同一来源、**只在"没有时"分道**:那个是必须登录的依赖项
    (401 关死),本函数给"能解析就收紧"的归属比对面用(资源归属闸)。两处各写一份
    `getattr(request.state, "user_id", None)` 就是两份判据,将来只改一处必然漂移。
    """
    raw = getattr(request.state, "user_id", None)
    return raw if isinstance(raw, str) and raw else None


def get_current_user_id_sync(request: Request) -> str:
    """同步版：供非依赖项上下文(内部 helper)直接取 user_id。

    与 get_current_user_id 读同一来源(request.state.user_id)，但非 async，
    可在同步函数内安全调用，避免误用协程返回值。
    """
    user_id = getattr(request.state, "user_id", None)
    if not user_id:
        raise HTTPException(status_code=401, detail="Not authenticated")
    return cast(str, user_id)


# 端点级属主校验所需的身份解析。刻意不叫 get_current_user_id 的近义名:
# 二者语义差别在"未启用鉴权时怎么办",混用会同时毁掉开发可用性与生产结论。
DEV_ANONYMOUS_PRINCIPAL = "dev-anonymous"


def auth_globally_enforced() -> bool:
    """本进程是否真的在做 JWT 校验(与中间件 dispatch 的早退条件严格互补)。"""
    return not dev_auth_bypass_enabled()


def resolve_request_user_id(request: Request) -> str | None:
    """读取中间件注入的 user_id;没有则 None(不抛错,供只读/统计类端点降级使用)。"""
    user_id = getattr(request.state, "user_id", None)
    return cast(str, user_id) if user_id else None


def resolve_request_role_id(request: Request) -> int:
    """读取中间件注入的 role_id(JWT 的 roleId);取不到一律按普通用户 0 处理。

    存在的理由是 V3 #47 第二格:admin 专属能力(`mcp_server._ADMIN_ONLY_TOOLS`)的判定
    需要调用者角色,而此前各执行链各自 `int(getattr(request.state, "role_id", 0) or 0)`
    现抄一遍 —— 抄漏一个就把"管理员"降级成"普通用户"且完全不报错
    (`agents.py` 的两条主执行链当时正是这种情况,admin 经 `/api/agents/*` 永远拿不到
    `run_command`,而引擎自带工具又绕开整个矩阵,两头都不对)。

    fail-closed 是这里唯一的失败方向:非整数、负数、缺失都归一到 0,绝不"默认放开"。
    """
    raw = getattr(request.state, "role_id", None)
    if isinstance(raw, bool) or not isinstance(raw, int):
        return 0
    return raw if raw > 0 else 0


async def require_request_user_id(request: Request) -> str:
    """端点级身份依赖:解析当前调用方 user_id,解析不到即 401。

    与 get_current_user_id 的唯一差别是开发降级 —— 当本进程根本没启用 JWT 校验
    (jwt_secret 为空 + development,此时中间件自身也直接 call_next)时回落单一
    dev 身份。不这样做会让所有以 ASGI in-process 方式调用路由的既有测试
    (tests/conftest.py 的 autouse 中间件中和夹具)整片 401,而那不是安全结论。

    生产语义:只要配置了 jwt_secret,无论请求走没走白名单(PUBLIC_PATHS 命中时中间件
    不注入 user_id),缺失身份一律 401 —— 即白名单再也不可能让这类端点漏出去。
    """
    user_id = resolve_request_user_id(request)
    if user_id:
        return user_id
    if not auth_globally_enforced():
        return DEV_ANONYMOUS_PRINCIPAL
    raise HTTPException(status_code=401, detail="Not authenticated")


def principal_from_payload(payload: dict[str, Any] | None) -> str | None:
    """从已验签的 JWT payload 里取主体 id —— **唯一**一份这个抽取规则。

    存在理由:`sub` 优先、`userId` 兜底这条兼容规则原本只写在 HTTP 中间件里,而
    WebSocket 握手不走中间件、只能自己验签,于是"身份从哪来"就有两处实现。两处实现在
    本仓的失效形态永远是安静:WS 那侧漏抽一个字段,表现为"画面流能连上但会话查不到",
    比直接 401 更难归因。需要它的一侧只有 HTTP 中间件与 browser hub 的 WS 端点。
    """
    if not payload:
        return None
    subject = payload.get("sub") or payload.get("userId")
    return str(subject) if subject else None


def verify_access_token(token: str) -> dict[str, Any] | None:
    """模块级 access token 校验(供 WebSocket 握手等非 HTTP 场景手动调用)。

    - 与 JWTAuthMiddleware._verify_token 同规则:
      HS256 + issuer + type=access(拒绝 refresh/challenge)。
    - 返回 payload;无效/过期返回 None。
    """
    if not settings.jwt_secret:
        return None
    try:
        payload = jwt.decode(
            token,
            settings.jwt_secret,
            algorithms=["HS256"],
            issuer=settings.jwt_issuer,
            # P1-2 修复(2026-08-06):校验 aud='ihui-ai-users',防跨服务 token 误用
            audience="ihui-ai-users",
        )
        # P1-2(2026-08-05):type 必须是 access,拒绝 refresh 与 challenge(2FA 短期 token)
        if payload.get("type") and payload["type"] != "access":
            return None
        return payload
    except jwt.ExpiredSignatureError:
        logger.debug("JWT expired")
        return None
    except jwt.InvalidTokenError as e:
        logger.debug("JWT invalid: %s", e)
        return None
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
