# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""Admin 账号池反代优先于官方厂商 key。

裸模型名（glm-5.4）和厂商前缀（deepseek/…、openai/…）在 llm_gateway 里会按前缀表
打到官方 key。那些 key 不是 admin 账号池。本模块把这类模型改写到本机 API 的
``/v1``，由网关按账号池选号。

已经带 workbuddy/、ihui/、ihui_relay/ 等账号池前缀的模型不再改写。
``ai_relay_key_pool`` 是平台 key 轮换，不在这里。

回环：发往网关的请求带 ``X-Ihui-Account-Pool-Only: 1``。网关账号池失败时
就地返回，不再回打 ai-service（否则 api → ai-service → api）。

放行不靠 ``IHUI_API_KEY``。每次调用现签一枚内部短期票（用途
``account-pool-chat``，主体 ``service:ai-service``），网关验票后只选运营号池。
签不出票就抛错，调用方不得改打官方 key 或平台 key 池。
"""

from __future__ import annotations

import logging
import os
import time
from typing import Any, TypedDict

logger = logging.getLogger(__name__)

# 已经是账号池句柄，再改写会变成二次路由。
# 2026-12-16 更正：workbuddy/ 从这张表移出。
#   现场：ai-service 调 workbuddy/deepseek-v3-2-volc 报 `MODEL_NOT_CONFIGURED`
#   → 原因不是号池没号（号池里 workbuddy 有 3 个健康号），是 workbuddy/ 被
#   判成「已是句柄、不再改写」，落到 `_resolve_provider` 的 workbuddy_relay 分支，
#   而 .env 的 LLM_PROVIDERS 里根本没有 workbuddy_relay 这一项 ⇒ api_key 为空。
#   实测 8802 网关（本机号池反代）直接吃 `workbuddy/deepseek-v3-2-volc` 这个名，
#   带 tools 能原生返回 tool_calls —— 所以 workbuddy/ 必须和官方厂商形态一样，
#   交给 account_pool_resolution 改写到 8802，而不是去查一个不存在的 provider 配置。
_ALREADY_POOL_PREFIXES: tuple[str, ...] = (
    "ihui/",
    "ihui_relay/",
    "byok/",
    "siliconflow-byok/",
)

# 这些前缀在 llm_gateway 里会落到官方厂商 key 或平台 key 池。
# 与 _PREFIX_TO_PROVIDER_CODE 里「官方直连」那一组对齐；不含 stepfun（已退役）
# 与 agnes（自有免费端点）。
#
# 2026-12-15 补漏（实测踩到）:这张表是**判定「该走账号池」的唯一口径**,可它当时
# 只认识十来族厂商前缀,于是网关 /v1/models 里真实存在的 spark-x2.6 / hy4flash /
# minimax-m4 / gemma-4-31b-it … 全被判成"不是池模型",直接掉到 `_resolve_provider`
# 报 `MODEL_NOT_CONFIGURED`。表现是"号池里明明有这个模型,产品却说没配置" ——
# 用户看到的是能力缺失,不是配额问题。
# 新增号池渠道时,必须拿网关清单核一遍:
#   curl -H "Authorization: Bearer $IHUI_KEY" http://127.0.0.1:8802/v1/models
# 把清单里出现、但上面这些判断都不命中的族补进来。agnes/ 与 stepfun/ 例外:
# 前者的端点不在池里,后者已退役,两者都不许改写。
_OFFICIAL_VENDOR_PREFIXES: tuple[str, ...] = (
    "glm-",
    "claude-",
    "anthropic/",
    "gpt-",
    "openai/",
    "o1-",
    "o3-",
    "o4-",
    "deepseek",
    "qwen",
    "doubao-",
    "grok-",
    "xai/",
    "gemini",
    "groq/",
    "openrouter/",
    "zhipu/",
    "siliconflow/",
    "mimo",
    "hunyuan-",
    "kimi",
    "moonshot",
    # ---- 2026-12-15 按网关清单补齐(漏一族 = 一族模型用不了) ----
    "spark-",  # spark-x2.6:实测唯一仍返回 tool_calls 的号池模型
    "space-",  # space-bunny
    "muse-",  # muse-spark-open
    "hy4",  # hy4flash / hy4std
    "minimax-",  # minimax-m4 / MiniMax-M3.1-Flash(判定前已转小写)
    "gemma-",  # gemma-4-31b-it
    "openpangu-",  # openpangu-2.1-pro
    "openai-fast",  # 裸名,不是 openai/ 形态
    "poolside/",  # poolside/laguna-xs-2.1
    "thinkingmachines/",  # thinkingmachines/inkling-2-small
    # 2026-12-16:workbuddy/ 号池句柄同样由 8802 网关承接（网关 /v1 直接吃
    # workbuddy/deepseek-v3-2-volc 这类带前缀的名字，带 tools 原生返回 tool_calls）。
    # 留在 _ALREADY_POOL_PREFIXES 会让它去查 .env 里不存在的 workbuddy_relay 配置。
    "workbuddy/",
    # 2026-12-17:raccoon/ 同理属于 admin 账号池渠道句柄（AI IDE 账号池里的
    # raccoon 适配器，网关 /v1 直接按 <平台>/<模型> 路由，带 tools 正常返回
    # tool_calls）。此前被当成“已在池里”的句柄放行，_resolve_provider 不认
    # raccoon/ 前缀 ⇒ provider API key 未配置，号池里有 3 个可用号却用不上。
    "raccoon/",
    # 2026-12-17:admin 号池其余渠道句柄同样由 8802 网关承接（实测
    # doubao/seed-lite-7b、loomy/spark-x2.6 带 tools 直接返回 tool_calls）。
    # 漏在这些前缀里会在 _resolve 报 MODEL_NOT_CONFIGURED，号池有号却用不上。
    "doubao/",
    "cursor/",
    "loomy/",
    "zcode/",
    # 2026-12-20:补齐 apps/api `RELAY_PROVIDERS` 的全部账号池渠道句柄。
    # 此前 trae/、qoder/ 等不在表里 ⇒ ai-service 回落时把它们判成默认 openai
    # 直连路径，Trae 评测请求一挂 60s 才 503（外层 4 次重试叠成 300s 客户端超时）。
    # 测试 test_account_pool_route 直接读取 relay-account-format.ts 的 RELAY_PROVIDERS
    # 做单一真相源对账，以后新增平台漏登记会当场红。
    "trae/",
    "qoder/",
    "codearts/",
    "opencode/",
    "minimax/",
    "codex/",
    "lingma/",
    "grokbot/",
)

# 与 apps/api/src/services/account-pool-gateway.ts 的头名逐字相同（HTTP 不区分大小写）。
ACCOUNT_POOL_ONLY_HEADER = "X-Ihui-Account-Pool-Only"
# 只禁止"账号池失败后由网关回打 ai-service"，不改变鉴权与选号范围。
NO_AI_FALLBACK_HEADER = "X-Ihui-No-Ai-Fallback"
# 显式强制走账号池的模型前缀：数据库里存在同名官方配置行时，普通官方厂商形态
# 会先在 _resolve_from_db 命中该行而绕过账号池；加此前缀可跳过 DB 配置直达运营池。
FORCE_POOL_PREFIX = "account-pool:"
ACCOUNT_POOL_TIMEOUT_S = 90
# relay 通道走的是网关普通选号，上游(尤其 spark-x2.6)单轮常见 30–120s。
# 2026-12-16 实测踩到:调用方传的是 30s，批量跑时每条都 APITimeoutError，
# 外观表现成"Connection error"，工具序列其实完全正确 —— 读数被超时打死。
# 120s 仍不够:装配 15 枚工具后 spark-x2.6 单轮稳定超过 120s(实测 120.029s 失败)，
# 所以给到 300s。宁可慢，也不要"看起来失败"。
ACCOUNT_POOL_RELAY_TIMEOUT_S = 300
# 内部票用途。与两侧 INTERNAL_TICKET_SCOPES 里的 account-pool-chat 同笔。
ACCOUNT_POOL_CHAT_SCOPE = "account-pool-chat"
# LiteLLM 的 OpenAI 兼容客户端拒绝空 api_key。这不是凭据，网关看到只走账号池的头时不认它。
ACCOUNT_POOL_SERVICE_BEARER = "account-pool-service"

# ---- 供给通道(2026-12-15 立) ----
# 官方厂商形态一定要走本机 8802，这一点不容许任何开关动摇。但"走在 8802 上"其实有
# 两条路，选哪条决定产品能不能活：
#   pool  :带 X-Ihui-Account-Pool-Only + 内部票。选号只看运营号池
#          (ai_relay_account_pool 中 owner_user_id IS NULL OR shared_to_ops 的号)。
#          免用户 key,但运营号池一旦没有可调度号,整条 agent 能力全死。注意
#          ai_relay_key_pool 是平台 key 轮换池,不是这里的运营号池;
#   relay :走网关普通 relay(服务端 key)。网关按「本人池 ∪ 运营池 ∪ 他人共享」
#          选号,供给面宽得多,spark-x2.6 这类不在运营池里的模型也能用。
# 默认 pool,行为逐字不变。切 relay 必须同时配 ACCOUNT_POOL_RELAY_API_KEY,
# 没配就抛错 —— 绝不因为切通道而落到官方厂商 key 上。
ACCOUNT_POOL_TRANSPORT_ENV = "ACCOUNT_POOL_TRANSPORT"
ACCOUNT_POOL_RELAY_KEY_ENV = "ACCOUNT_POOL_RELAY_API_KEY"
TRANSPORT_POOL = "pool"
TRANSPORT_RELAY = "relay"


def account_pool_transport(model: str | None = None, provider_code: str | None = None) -> str:
    """当前供给通道：``pool`` 或 ``relay``。

    优先级：
    1. 环境变量显式给了 ``pool`` / ``relay`` —— 照给（运维强制档，便于止血与复现）；
    2. 没配 relay key —— 只能 pool；
    3. **按 provider 判**（给了 provider_code 时）：该 provider 在运营池里有可用号
       才走 pool，没有就走 relay。这一步是必要的：2026-12-16 实测池里
       `enabled 且非 down` 共 9 个号（deepseek/pollinations/siliconflow/zhipu 等），
       但没有 spark 家的号 —— 只看"池里有没有号"会得出"池不空、继续走 pool"，
       然后每一条 spark-x2.6 请求照样失败。
    4. 没给 provider_code 时退回全局口径：任意 provider 有号即算池不空。
    5. 快照还没测出来（None）时保守用 pool，行为与改造前逐字一致。
    """
    raw = (os.environ.get(ACCOUNT_POOL_TRANSPORT_ENV) or "").strip().lower()
    if raw in (TRANSPORT_POOL, TRANSPORT_RELAY):
        return raw
    if not account_pool_relay_key():
        return TRANSPORT_POOL
    snapshot = _POOL_HEALTH["by_provider"]
    if snapshot is None:
        return TRANSPORT_POOL
    if provider_code:
        return TRANSPORT_POOL if pool_capacity_of(provider_code) > 0 else TRANSPORT_RELAY
    return TRANSPORT_POOL if any(n > 0 for n in snapshot.values()) else TRANSPORT_RELAY


def account_pool_relay_key() -> str:
    """普通 relay 用服务端 key。空串表示没配。"""
    return (os.environ.get(ACCOUNT_POOL_RELAY_KEY_ENV) or "").strip()


# ---- 运营池容量快照（通道自愈的判据）----
# 口径与 API 侧 accountSchedulableCondition 对齐：is_enabled = true、未被临时摘除、
# health_status 非 down、token 未过期、且属于运营池（无 owner 或已 shared_to_ops）。
# 按 provider 分组存：判"这个模型能不能在池里选到号"必须落到 provider 粒度，
# 只看总数会把"池里有别人的号"误读成"这个模型有号"。
POOL_HEALTH_TTL_S = 60.0


class _PoolHealthState(TypedDict):
    """运营池容量快照状态（两键强类型，避免 Any 漏过 mypy --strict）。"""

    by_provider: dict[str, int] | None
    checked_at: float


_POOL_HEALTH: _PoolHealthState = {"by_provider": None, "checked_at": 0.0}

# 模型侧 provider_code → 账号池表 provider_code 的别名（只补实测对不上的几对）。
_POOL_PROVIDER_ALIASES: dict[str, str] = {
    "workbuddy_relay": "workbuddy",
    "doubao_relay": "doubao",
    "qoder_relay": "qoder",
    "trae_relay": "trae",
    "raccoon_relay": "raccoon",
    "nvidia_nim": "nvidia",
}


def pool_capacity_of(provider_code: str) -> int:
    """该 provider 在运营池里有几个可选号；快照未就绪时返回 0（保守）。

    账号池表的 provider_code 与模型侧 provider_code 不是同一套命名（2026-12-16 实测）：
    池里叫 ``workbuddy``，模型侧解析出来的是 ``workbuddy_relay``。直接等值比对会让
    「池里有 3 个健康号」读成 0，从而把请求推去「要 relay API key」的直连腿，报
    `provider API key 未配置` —— 号明明在，却用不上。故按「原名 → 去 _relay 后缀 →
    别名表」三级回退，只放宽取数、不改任何判据方向。
    """
    snapshot = _POOL_HEALTH["by_provider"]
    if not snapshot:
        return 0
    code = (provider_code or "").strip().lower()
    if not code:
        return 0
    n = int(snapshot.get(code, 0))
    if n:
        return n
    alias = _POOL_PROVIDER_ALIASES.get(code)
    if alias:
        n = int(snapshot.get(alias, 0))
        if n:
            return n
    if code.endswith("_relay"):
        return int(snapshot.get(code[: -len("_relay")], 0))
    return 0


def pool_health_snapshot() -> bool | None:
    """最近一次快照的全局口径：True 有可用号 / False 空 / None 还没测过。"""
    snapshot = _POOL_HEALTH["by_provider"]
    if snapshot is None:
        return None
    return any(n > 0 for n in snapshot.values())


def set_pool_health_snapshot(snapshot: dict[str, int] | None) -> None:
    """写入快照（后台探测器与测试共用同一个入口，避免第二份真相）。

    ``snapshot`` 是 ``{provider_code: 可选号数}``；``None`` 表示"还没测过"。
    """
    _POOL_HEALTH["by_provider"] = None if snapshot is None else dict(snapshot)
    _POOL_HEALTH["checked_at"] = time.monotonic()


async def refresh_pool_health() -> dict[str, int] | None:
    """查一次运营池各 provider 的可选号数。查不到返回上次快照，不猜、也不把失败当空池。"""
    try:
        from .db_pool import get_shared_pool

        pool = await get_shared_pool()
        async with pool.acquire() as conn:
            rows = await conn.fetch(
                """
                SELECT lower(provider_code) AS provider_code, count(*) AS n
                FROM ai_relay_account_pool
                WHERE is_enabled = true
                  AND temp_unschedulable = false
                  AND health_status <> 'down'
                  AND (token_expires_at IS NULL OR token_expires_at > now())
                  AND (owner_user_id IS NULL OR shared_to_ops = true)
                GROUP BY lower(provider_code)
                """
            )
    except Exception as exc:  # noqa: BLE001 - 探测失败不能影响业务
        logger.warning("[account_pool] 运营池健康探测失败(保留上次快照): %s", exc)
        return _POOL_HEALTH["by_provider"]
    snapshot = {str(r["provider_code"]): int(r["n"]) for r in rows}
    previous = _POOL_HEALTH["by_provider"]
    set_pool_health_snapshot(snapshot)
    if previous is None:
        # 首次探测必须留一行:否则"自愈到底有没有在跑"在日志里完全看不见,
        # 排查供给故障时只能靠猜(2026-12-16 踩过)。
        # 用 warning 而不是 info 是实测结论:uvicorn 的 LOGGING_CONFIG 会把 root 的
        # handlers 清空,app.* 的 info 落到 lastResort(WARNING 起步)直接丢掉 ——
        # 2026-12-16 加了 info 却一行都搜不到,同理。首探一生只有一次,不算噪音。
        logger.warning(
            "[account_pool] 首次探测运营池:可选 provider %s(共 %d 个号)",
            sorted(snapshot.items()) or "-",
            sum(snapshot.values()),
        )
    else:
        appeared = sorted(k for k, v in snapshot.items() if v > 0 and previous.get(k, 0) <= 0)
        vanished = sorted(k for k, v in previous.items() if v > 0 and snapshot.get(k, 0) <= 0)
        if appeared or vanished:
            logger.warning(
                "[account_pool] 供给通道变化:新增可用 %s / 失效 %s(新请求按各自 provider 重算通道)",
                appeared or "-",
                vanished or "-",
            )
    return snapshot


def forced_account_pool_target(model: str | None) -> str | None:
    """``account-pool:<model>`` ⇒ 去掉前缀的模型名；否则 None。"""
    raw = (model or "").strip()
    if raw.lower().startswith(FORCE_POOL_PREFIX):
        target = raw[len(FORCE_POOL_PREFIX):].strip()
        return target or None
    return None


def gateway_model_of(model: str | None) -> str | None:
    """官方厂商形态的模型 id；已经是账号池句柄或空模型则返回 None。"""
    forced = forced_account_pool_target(model)
    if forced is not None:
        return forced
    raw = (model or "").strip()
    if not raw or raw.lower() == "auto":
        return None
    lowered = raw.lower()
    if lowered.startswith(_ALREADY_POOL_PREFIXES):
        return None
    if any(lowered.startswith(prefix) for prefix in _OFFICIAL_VENDOR_PREFIXES):
        return raw
    return None


def account_pool_gateway_base() -> str:
    """本机 admin 账号池反代的 OpenAI 兼容根（…/v1）。

    显式 URL 原样使用；显式设为 ``auto`` 时走共享自动发现（8805 首选、失败自动兜底）；
    未设置时保持历史行为：由 ``API_SERVICE_URL`` 推导。
    """
    explicit = (os.environ.get("ACCOUNT_POOL_GATEWAY_BASE") or "").strip().rstrip("/")
    if explicit and explicit.lower() != "auto":
        return explicit
    if explicit.lower() == "auto":
        from .account_pool_gateway import resolve_account_pool_gateway

        resolved = resolve_account_pool_gateway(relay_key=account_pool_relay_key())
        if resolved:
            return resolved
    from .config import settings

    root = (settings.api_service_url or "http://127.0.0.1:8802").strip().rstrip("/")
    return f"{root}/v1"


def is_account_pool_base(api_base: str | None) -> bool:
    if not api_base:
        return False
    target = api_base.strip().rstrip("/")
    if target == account_pool_gateway_base():
        return True
    raw = (os.environ.get("ACCOUNT_POOL_GATEWAY_BASE") or "").strip().lower()
    if raw in ("", "auto"):
        # auto 模式探活结果可在两次调用间切换网关：候选端点同样算账号池端点。
        from .account_pool_gateway import gateway_candidates

        return target in gateway_candidates()
    return False


def account_pool_resolution(
    model: str | None,
    provider_code: str | None = None,
    *,
    force_pool: bool = False,
) -> tuple[str, str, str] | None:
    """官方厂商形态返回 (bearer, api_base, litellm_model)。不是这类模型则 None。

    两条通道的 api_base 与 litellm_model 完全一样(都打本机 8802 的 /v1),
    差别只在 bearer:pool 用占位符 + 内部票,relay 用服务端真 key。
    `provider_code` 用于判"这个模型在运营池里有没有号",由调用方(已知 provider
    映射的地方)传入,避免本模块反向 import 出一圈循环依赖。
    """
    target = gateway_model_of(model)
    if target is None:
        return None
    base = account_pool_gateway_base()
    if not force_pool and account_pool_transport(provider_code=provider_code) == TRANSPORT_RELAY:
        relay_key = account_pool_relay_key()
        if not relay_key:
            raise ValueError(
                f"{ACCOUNT_POOL_TRANSPORT_ENV}=relay 需要 {ACCOUNT_POOL_RELAY_KEY_ENV};"
                "没配就切回 pool。绝不改打官方厂商 key。"
            )
        return relay_key, base, f"openai/{target}"
    return ACCOUNT_POOL_SERVICE_BEARER, base, f"openai/{target}"


def _raise_call_timeout(call_kwargs: dict[str, Any], floor_s: int) -> None:
    """给这次调用留足超时。短于下限就抬到下限，长于下限原样不动。"""
    timeout = call_kwargs.get("timeout") or 0
    if isinstance(timeout, (int, float)) and not isinstance(timeout, bool):
        if timeout < floor_s:
            call_kwargs["timeout"] = floor_s


def apply_account_pool_call(call_kwargs: dict[str, Any], api_base: str | None) -> None:
    """账号池反代这次调用：现签内部票，禁止回环，并给慢账号留超时。

    **通道由 bearer 判定，不重算 transport**：同一进程里可能有的模型走 pool、
    有的走 relay（按 provider 有无号各算各的），用全局重算必然错一半。
    relay 的 bearer 是服务端真 key，pool 的 bearer 是占位符
    ``ACCOUNT_POOL_SERVICE_BEARER`` —— 这是两条通道唯一稳定的区分点。

    relay 不签一次性票，但**必须照样抬高超时并禁止网关回打 ai-service**：
    少了超时下限，relay 等于没通(2026-12-16 实测:调用方传 30s，spark-x2.6 每条都超时)。
    禁止回打用独立头 ``X-Ihui-No-Ai-Fallback``，不碰只走运营池的票闸：relay 必须带
    真实 API key 鉴权，网关才能拿到用户身份并把本人名下的账号池纳入选号；账号池返回
    空结果时若没有这个头，网关会再调 ai-service /api/llm/complete，形成
    api→ai-service→api 的 150 秒回环（2026-12-21 实测）。

    pool 的票是一次性的，所以每次调用都重新签，并把 litellm 重试关掉。
    签不出票时抛错，不把这次调用放去官方 key。
    """
    if not is_account_pool_base(api_base):
        return
    bearer = str(call_kwargs.get("api_key") or "")
    if bearer and bearer != ACCOUNT_POOL_SERVICE_BEARER:
        headers = dict(call_kwargs.get("extra_headers") or {})
        headers[NO_AI_FALLBACK_HEADER] = "1"
        call_kwargs["extra_headers"] = headers
        _raise_call_timeout(call_kwargs, ACCOUNT_POOL_RELAY_TIMEOUT_S)
        # 2026-12-16 实测:litellm 的自动重试会把「120s 超时 × 3 次」叠成 362s,
        # 单轮就烧掉六分钟,而慢请求重试三次依然是慢请求。失败要尽快暴露给
        # agent loop 的续步守卫,重试策略归我们自己的降级链,不归 litellm 盲试。
        call_kwargs["num_retries"] = 0
        return
    from app.core.internal_ticket import (
        INTERNAL_SERVICE_PRINCIPAL_AI,
        require_internal_service_headers,
    )

    headers = dict(call_kwargs.get("extra_headers") or {})
    headers[ACCOUNT_POOL_ONLY_HEADER] = "1"
    headers.update(
        require_internal_service_headers(
            INTERNAL_SERVICE_PRINCIPAL_AI,
            ACCOUNT_POOL_CHAT_SCOPE,
        )
    )
    call_kwargs["extra_headers"] = headers
    # 同一张票不能给 litellm 的自动重试再用（网关验票即核销）。
    call_kwargs["num_retries"] = 0
    _raise_call_timeout(call_kwargs, ACCOUNT_POOL_TIMEOUT_S)
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
