# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
# mypy: disable-error-code="no-untyped-def"

"""语音链路直连 LLM(2026-12-01 立)。

为什么绕过 LiteLLM:同一台 8812 网关、同一个模型、同一段提示实测 ——
  · 直连 httpx 流式:首字 1734ms
  · 经 LiteLLM 流式:首字 5251ms(多出的 3.5 秒来自适配层/重试/成本表)
实时语音的首响就是产品生命线,所以这一条走直连;其它场景继续用 llm_gateway
(厂商适配、故障转移、计费、埋点都在那一层,不能为语音让路)。

接口只做 OpenAI 兼容(/v1/chat/completions + SSE):凡能进 LLM_PROVIDERS 的
provider 都命中这一种形态,不需要逐家适配。
"""

from __future__ import annotations

import asyncio
import contextlib
import json
import logging
import os
import time
from collections.abc import AsyncIterator
from typing import Any

import httpx

from .config import settings

logger = logging.getLogger(__name__)

# 默认取运维预设的 LITELLM_MODEL(本机 = ihui_relay/DeepSeek-V4.1-Flash),
# 但直连要的是"真实模型名 + provider 的 base/key",所以这里按 "/" 拆。
_DEFAULT_PROVIDER = "ihui_relay"
_DEFAULT_TIMEOUT = httpx.Timeout(connect=10.0, read=120.0, write=10.0, pool=10.0)

# 语音每轮都是一次短请求,首响里最不该花的就是"重新建一条连接"。
# 2026-12-03:原先每个请求 `async with httpx.AsyncClient(...)`,等于每句话都新建
# 连接池、重建 TCP、丢一次 keep-alive。改成进程级共享 client,连接常驻复用。
# 不做 close():这是长驻服务的常驻连接池,退出时由进程回收。
_shared_client: httpx.AsyncClient | None = None


def _client() -> httpx.AsyncClient:
    global _shared_client
    if _shared_client is None or _shared_client.is_closed:
        _shared_client = httpx.AsyncClient(
            timeout=_DEFAULT_TIMEOUT,
            limits=httpx.Limits(max_keepalive_connections=16, keepalive_expiry=180.0),
        )
    return _shared_client


@contextlib.asynccontextmanager
async def _conn():
    """借出共享连接,但**不**在退出时关闭它(关闭等于又回到每句重连)。"""
    yield _client()


_local_client: httpx.AsyncClient | None = None


def _loopback_client() -> httpx.AsyncClient:
    """本机账号池网关专用连接池:绕过系统代理,避免 localhost 被代理拖慢/502。"""
    global _local_client
    if _local_client is None or _local_client.is_closed:
        _local_client = httpx.AsyncClient(
            timeout=_DEFAULT_TIMEOUT,
            limits=httpx.Limits(max_keepalive_connections=16, keepalive_expiry=180.0),
            trust_env=False,
        )
    return _local_client


@contextlib.asynccontextmanager
async def _loopback_conn():
    yield _loopback_client()


def _resolved_model_id(model: str | None) -> str:
    """解析实际要用的模型 id：显式模型与配置模型都跳过退役档，兜底走唯一真相源。"""
    raw = (model or "").strip()
    settings_model = str(getattr(settings, "litellm_model", "") or "").strip()
    try:
        from .default_model import default_chat_model, is_retired_model
    except Exception:  # noqa: BLE001 - 解析失败保持旧行为，由调用方兜底
        return raw or settings_model
    if raw and not is_retired_model(raw):
        return raw
    if settings_model and not is_retired_model(settings_model):
        return settings_model
    return default_chat_model(settings_model).strip()


def _split_model(model: str | None) -> tuple[str, str]:
    """把 `ihui_relay/DeepSeek-V4.1-Flash` 拆成 (provider, 真实模型名)。

    无前缀时按默认 provider 处理,模型名原样使用 —— 与 llm_gateway 的
    `provider/模型` 约定一致,不另立规矩。
    """
    raw = _resolved_model_id(model)
    if "/" in raw:
        provider, real = raw.split("/", 1)
        return provider or _DEFAULT_PROVIDER, real
    return _DEFAULT_PROVIDER, raw


def _credentials(provider: str) -> tuple[str, str, str] | None:
    """取 (api_base, key, secret);配置缺失返回 None(调用方走引擎兜底)。

    凭据形态两种都吃:双因子(`ihui_xxx` + `sk_yyy`)与单凭据组合(`ihui_xxx.sk_yyy`)。
    组合形态在这里拆开,请求头按 api /v1 的要求同时带 Authorization 与 X-Api-Secret。
    """
    cfg = settings.get_provider_config(provider)
    base = (getattr(cfg, "api_base", None) or "").rstrip("/")
    token = (getattr(cfg, "api_key", None) or "").strip()
    if not base or not token:
        return None
    if "." in token and token.startswith("ihui_"):
        key, secret = token.split(".", 1)
        return base, key, secret
    return base, token, ""


def _account_pool_route(model: str | None) -> tuple[str, str, str] | None:
    """账号池模型解析(单一真相源 account_pool_route);非池模型返回 None。"""
    provider, real = _split_model(model)
    from .account_pool_route import account_pool_resolution

    return account_pool_resolution(f"{provider}/{real}", provider)


def available(model: str | None = None) -> bool:
    """直连是否可用(只看配置,不探网)。账号池模型走本机 8802,不要求厂商 key。"""
    provider, _ = _split_model(model)
    if _credentials(provider) is not None:
        return True
    try:
        return _account_pool_route(model) is not None
    except Exception as exc:  # noqa: BLE001 - 解析失败只代表直连不可用,交由引擎兜底
        logger.warning("[voice-direct] 账号池路由解析失败: %s", exc)
        return False


# ── 本机保底直连(2026-12-03 立) ───────────────────────────────────────────
# 主通道可能是任何 provider:在线服务商会欠费、会限流、会下线模型(实测过得出的):
#   · agnes 余额剩 0.000044 美元,一次请求要 0.000100 ⇒ 403 insufficient quota
#   · 号池 148 个模型里只有 3 个真出字,首字 1.4~1.6 秒
# 主通道一挂,若直接退到引擎,引擎用的还是同一份 LLM_PROVIDERS ⇒ 同一条路再挂一次,
# 用户听到的是沉默。所以这里留一条**不依赖外网、不依赖余额**的本机通路:
# 本机 llama.cpp 始终在 8807 上跑着,它坏的概率远低于任何外部服务。
#
# 只在主通道"一段都没吐出来"时才用(用户已经听到开头就不该重来一遍)。
_LOCAL_FALLBACK_BASE = (
    os.environ.get("VOICE_LOCAL_FALLBACK_BASE") or "http://127.0.0.1:8807/v1"
).rstrip("/")
_LOCAL_FALLBACK_MODEL = os.environ.get("VOICE_LOCAL_FALLBACK_MODEL") or "local"


def current_base(model: str | None = None) -> str:
    """主通道当前指向的 api_base(未配则空串)。保底判断"是不是本来就在本地"用。"""
    provider, _ = _split_model(model)
    cfg = settings.get_provider_config(provider)
    return (getattr(cfg, "api_base", None) or "").rstrip("/")


def local_fallback_worth_trying(model: str | None = None) -> bool:
    """主通道已经指向本机时,保底就是同一台机器 —— 再打一次纯属白等。"""
    return current_base(model) != _LOCAL_FALLBACK_BASE


_LOCAL_FALLBACK_PROBE_TIMEOUT_S = float(
    os.environ.get("VOICE_LOCAL_FALLBACK_PROBE_TIMEOUT_SECONDS") or "0.15"
)
_LOCAL_FALLBACK_PROBE_TTL_S = float(
    os.environ.get("VOICE_LOCAL_FALLBACK_PROBE_TTL_SECONDS") or "60"
)
_local_fallback_checked_at = 0.0
_local_fallback_ok = False


async def local_fallback_reachable() -> bool:
    """本机 llama 保底是否真的在监听（结果缓存 TTL，失败也不拖慢道歉帧）。

    2026-12-28 生产实测：8807 没有本机 llama 进程时，直连候选全失败后仍会走
    stream_reply_local，Windows 回环拒连要白等约 2 秒才吐出“抱歉”，
    正好落在用户最需要立刻听到说明的失败路径上。这里先用短超时探测一次端口，
    把“死端口”结论缓存 60 秒；不可达就跳过本机保底，直接发可朗读说明。
    """
    global _local_fallback_checked_at, _local_fallback_ok
    now = time.monotonic()
    if now - _local_fallback_checked_at < _LOCAL_FALLBACK_PROBE_TTL_S:
        return _local_fallback_ok
    from urllib.parse import urlsplit

    parts = urlsplit(_LOCAL_FALLBACK_BASE)
    host = parts.hostname or "127.0.0.1"
    port = parts.port or (443 if parts.scheme == "https" else 80)
    task: asyncio.Task[Any] = asyncio.ensure_future(asyncio.open_connection(host, port))
    try:
        done, _ = await asyncio.wait({task}, timeout=_LOCAL_FALLBACK_PROBE_TIMEOUT_S)
    except asyncio.CancelledError:
        task.cancel()
        raise
    ok = False
    if task in done:
        try:
            _reader, writer = task.result()
            writer.close()
            ok = True
        except Exception:  # noqa: BLE001 - 端口不可达按无本机保底处理
            ok = False
    else:
        task.cancel()

        def _consume(t: asyncio.Future[Any]) -> None:
            if not t.cancelled():
                with contextlib.suppress(Exception):
                    t.exception()

        task.add_done_callback(_consume)
    _local_fallback_checked_at = time.monotonic()
    _local_fallback_ok = ok
    if not ok:
        logger.info("[voice-direct] 本机保底 %s 不可达,跳过 llama 回落", _LOCAL_FALLBACK_BASE)
    return ok


# ── 主通道失败冷却(2026-12-03 立) ─────────────────────────────────────────
# 实测:主通道欠费时每句话都要先吃一次 403(约 0.9~1.3 秒)才轮到本机保底。
# 用户连问三句就白等三次。所以在"主通道已经确认不可用"的一段时间内,
# 直接跳过它走本机 —— 冷却到期自动重试主通道,不用人工干预。
_PRIMARY_COOLDOWN_SECONDS = float(os.environ.get("VOICE_PRIMARY_COOLDOWN_SECONDS") or "60")
_last_failure_at: float = 0.0


def note_primary_failure() -> None:
    """主通道刚失败过一次,记下来让后续请求短期内直接走保底。"""
    global _last_failure_at
    _last_failure_at = time.monotonic()


def _in_cooldown() -> bool:
    return _last_failure_at > 0 and (time.monotonic() - _last_failure_at) < _PRIMARY_COOLDOWN_SECONDS


async def stream_reply_local(
    messages: list[dict[str, Any]],
    *,
    max_tokens: int = 512,
    temperature: float = 0.7,
) -> AsyncIterator[str]:
    """本机 llama.cpp 保底直连(OpenAI 兼容,不需要 key)。"""
    payload = {
        "model": _LOCAL_FALLBACK_MODEL,
        "messages": messages,
        "stream": True,
        "max_tokens": max_tokens,
        "temperature": temperature,
    }
    # 本机 llama 必须绕过系统代理:生产曾因 localhost 被代理拖住,8807 没起时
    # 单次失败也要白等 ~2 秒,把本已吃紧的首响预算又削掉一截。
    async with _loopback_conn() as client:
        async with client.stream(
            "POST", f"{_LOCAL_FALLBACK_BASE}/chat/completions", json=payload
        ) as resp:
            if resp.status_code != 200:
                body = (await resp.aread()).decode("utf-8", "ignore")[:200]
                raise RuntimeError(f"本机保底 {resp.status_code}: {body}")
            async for line in resp.aiter_lines():
                if not line or not line.startswith("data:"):
                    continue
                data = line[5:].strip()
                if data == "[DONE]":
                    break
                try:
                    obj = json.loads(data)
                except ValueError:
                    continue
                delta = ((obj.get("choices") or [{}])[0].get("delta") or {})
                piece = delta.get("content") or ""
                if piece:
                    yield piece


async def stream_reply(
    messages: list[dict[str, Any]],
    *,
    model: str | None = None,
    max_tokens: int = 512,
    temperature: float = 0.7,
) -> AsyncIterator[str]:
    """逐段产出正文(跳过 reasoning_content,语音只念正文)。

    失败一律抛异常,由调用方决定"回落到引擎"还是"直接报错" —— 这里不做静默降级,
    否则空回复会被当成正常结果。
    """
    resolved_model = _resolved_model_id(model)
    provider, real_model = _split_model(resolved_model)
    canonical_model = f"{provider}/{real_model}"
    from .paid_channel_policy import assert_paid_model_allowed

    await assert_paid_model_allowed(provider, canonical_model)
    pool = _account_pool_route(canonical_model)
    if pool is not None:
        bearer, base, gateway_model = pool
        pool_model = (
            gateway_model.split("/", 1)[1]
            if gateway_model.startswith("openai/")
            else gateway_model
        )
        pool_call: dict[str, Any] = {
            "api_key": bearer,
            "api_base": base,
            "extra_headers": {},
        }
        from .account_pool_route import apply_account_pool_call

        apply_account_pool_call(pool_call, base)
        headers = {"Content-Type": "application/json"}
        headers.update(pool_call.get("extra_headers") or {})
        headers["Authorization"] = f"Bearer {pool_call.get('api_key') or bearer}"
        base = str(pool_call.get("api_base") or base)
        request_model = pool_model
    else:
        creds = _credentials(provider)
        if creds is None:
            raise RuntimeError(f"provider {provider} 未配置 api_base/api_key")
        if _in_cooldown() and local_fallback_worth_trying(resolved_model):
            # 刚失败过:直接抛,让调用方立刻走本机保底,不再白等一次超时/403。
            raise RuntimeError(
                f"主通道 {provider} 处于失败冷却期({_PRIMARY_COOLDOWN_SECONDS:.0f}s),直接走本机保底"
            )
        base, key, secret = creds
        headers = {"Content-Type": "application/json"}
        if key:
            headers["Authorization"] = f"Bearer {key}"
        if secret:
            headers["X-Api-Secret"] = secret
        request_model = real_model

    payload = {
        "model": request_model,
        "messages": messages,
        "stream": True,
        "max_tokens": max_tokens,
        "temperature": temperature,
    }

    client_ctx = _loopback_conn() if pool is not None else _conn()
    async with client_ctx as client:
        async with client.stream(
            "POST", f"{base}/chat/completions", json=payload, headers=headers
        ) as resp:
            if resp.status_code != 200:
                body = (await resp.aread()).decode("utf-8", "ignore")[:200]
                raise RuntimeError(f"上游 {resp.status_code}: {body}")
            async for line in resp.aiter_lines():
                if not line or not line.startswith("data:"):
                    continue
                data = line[5:].strip()
                if data == "[DONE]":
                    break
                try:
                    obj = json.loads(data)
                except ValueError:
                    continue
                delta = ((obj.get("choices") or [{}])[0].get("delta") or {})
                piece = delta.get("content") or ""
                if piece:
                    yield piece
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
