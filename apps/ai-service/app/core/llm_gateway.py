# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
# mypy: disable-error-code="arg-type, no-redef, return-value, union-attr, unused-ignore"

"""LiteLLM 网关。

配置优先级:ai_model_config 表(ownerUuid/providerCode 匹配) > .env 环境变量 > stub 降级。
无 key 时降级为 stub(返回固定响应),便于本地开发与测试。
支持流式输出(litellm.acompletion stream=True),stub 模式下模拟分块。
"""

import ast
import asyncio
import base64
import hashlib
import json
import logging
import os
import re
import socket
import textwrap
import time
import urllib.parse
import uuid
from collections.abc import AsyncIterator
from collections.abc import AsyncIterator as AsyncIteratorType
from contextlib import asynccontextmanager
from contextlib import suppress as _ctx_suppress
from pathlib import Path
from typing import TYPE_CHECKING, Any, NamedTuple, cast

import asyncpg
import httpx

from ..middleware.llm_metrics import (
    LLM_FALLBACK_FAILURE,
    LLM_FALLBACK_SUCCESS,
    LLM_FALLBACK_TRIGGERED,
    LLM_TOKEN_COMPACTION_FAILURE,
    LLM_TOKEN_COMPACTION_RATIO,
    LLM_TOKEN_COMPACTION_SUCCESS,
    LLM_TOKEN_COMPACTION_TRIGGERED,
    classify_fallback_reason,
    describe_quota_error,
    is_quota_exhaustion_error,
    llm_error_status,
    llm_stream_interrupt_total,
    record_llm_outcome,
    record_user_request,
)
from ..services.tls_stealth import create_stealth_client
from .config import settings
from .context_compaction import estimate_messages_tokens, estimate_tokens
from .db_pool import get_shared_pool
from .model_pricing import estimate_cost_usd, is_model_price_known
from .provider_caps import (
    apply_provider_headers,
    apply_provider_overrides,
    filter_call_kwargs,
    get_provider_cap,
)
from .provider_slots import provider_slot
from .relay_errors import (
    could_be_relay_error_prefix,
    is_relay_error_body,
    relay_error_message,
)
from .tool_capability import (
    detect_pseudo_tool_trace,
    is_empirically_tool_capable,
    record_tool_capability_verdict,
)
from .usage_cache import normalize_usage

# Combo 多级 fallback 路由器(2026-07-30 立,P0-1 Combo 接入 LLM 调用链)
# 延迟导入避免循环依赖(combo_router.py 内部反向 import llm_gateway)
_COMBO_ROUTER = None  # type: Any | None


def _get_combo_router() -> Any:
    """懒加载 ComboRouter 单例(避免循环导入)。"""
    global _COMBO_ROUTER
    if _COMBO_ROUTER is None:
        try:
            from ..services.combo_router import combo_router
            _COMBO_ROUTER = combo_router
        except ImportError as e:
            logger.warning("ComboRouter 加载失败,P0-1 Combo fallback 不可用: %s", e)
            _COMBO_ROUTER = False  # 标记加载失败,避免重复尝试
    return _COMBO_ROUTER

# TEMP-FIX(ai-feed): 循环导入临时绕过(llm_gateway → providers → base_provider → llm_gateway)
# 跑完 LLM 批处理后回退。原代码:
# from ..providers import get_provider as _get_native_provider
# from ..providers.base_provider import BaseProvider, ProviderError
if TYPE_CHECKING:
    from ..providers.base_provider import BaseProvider

logger = logging.getLogger(__name__)


def _emit_llm_call_log(
    *,
    billing_user_id: str | None,
    model: str,
    provider: str,
    status: str,
    messages: list[dict[str, Any]] | None = None,
    response_text: str | None = None,
    usage: dict[str, Any] | None = None,
    duration_seconds: float | None = None,
    ttft_seconds: float | None = None,
    cost_usd: float | None = None,
    cost_source: str | None = None,
    http_status: object = None,
    error_message: str | None = None,
    error_kind: str | None = None,
    key_pool_id: str | None = None,
    config_id: int | None = None,
    attempt: int = 0,
    call_route: str = "direct",
    leg_primary: str | None = None,
    combo_name: str | None = None,
    native_adapter: bool = False,
    model_requested: str | None = None,
    usage_estimated: bool = False,
    conversation_id: str | None = None,
) -> None:
    """llm_call_logs 逐条落库分发(2026-10-22 立,AI 网关逐条落库票)。

    - **缺主体不写**:billing_user_id 为空(或非 str)时直接返回,连任务都不创建,
      一条 INSERT 都不会发出(§5 认证不等于授权;越权用例锁"副作用没发生")。
    - core → services 只有函数级 import(红线:async core 不得模块级依赖 services,
      见 astream 原生分支对 async_gen_close 的同款注释)。
    - 任何异常只 warn —— 落库层坏了不能把对话链路带崩(audit_service 同款契约)。
    """
    if not billing_user_id or not isinstance(billing_user_id, str):
        return
    try:
        from ..services.llm_call_log_writer import (
            LlmCallLogFields,
            prompt_from_messages,
            schedule_llm_call_log,
        )

        schedule_llm_call_log(
            LlmCallLogFields(
                user_id=billing_user_id,
                model=model,
                status=status,
                prompt=prompt_from_messages(messages or []),
                response=response_text,
                usage=usage or {},
                provider_code=provider,
                latency_ms=(
                    int(max(duration_seconds, 0.0) * 1000)
                    if duration_seconds is not None
                    else 0
                ),
                error_message=error_message,
                error_kind=error_kind,
                http_status=http_status if isinstance(http_status, int) else None,
                ttft_ms=(
                    int(ttft_seconds * 1000)
                    if ttft_seconds is not None and ttft_seconds >= 0
                    else None
                ),
                cost_usd=cost_usd,
                cost_source=cost_source,
                key_pool_id=key_pool_id,
                config_id=config_id,
                config_source="key_pool" if key_pool_id else "byok_or_env",
                attempt=attempt,
                call_route=call_route,
                leg_primary=leg_primary,
                combo_name=combo_name,
                native_adapter=native_adapter,
                model_requested=model_requested,
                usage_estimated=usage_estimated,
                conversation_id=conversation_id,
            )
        )
    except Exception as e:
        logger.warning("llm_call_logs 落库分发失败(忽略,不阻塞业务): %s", e)


# ============================================================================
# (2026-10-24)ihui_relay api_base 自动检测已移除
# ============================================================================
# 原 _IHUI_RELAY_BASES 与 _detect_ihui_relay_base
# (TCP 竞速选端点)随 SwiftAPI(极速API)弃用一并删除:供应商已停止运营、key 已吊销,
# prod .env 亦无 IHUI_RELAY_API_KEY,ihui/ 前缀模型已从 default_models.json 与
# free_provider_registry 移除(见 2026-10-24 弃用提交)。


def _is_stream_timeout_guard(chunk: Any) -> bool:
    """识别上游流式降级的超时占位 chunk。

    特征(2026-09-18 实测):上游「流式+工具调用」模式整体降级时,约 45s 后仅回
    id="chatcmpl-timeout-guard" 的占位 chunk(delta.content 形如
    "[req_xxx] [model]\\n**Request exceeded ...**"),随后直接 [DONE];
    同参数非流式请求完全正常。命中后由 astream 自动回退非流式重试。
    该行为不限于任一上游,保留为通用防护。
    """
    return getattr(chunk, "id", None) == "chatcmpl-timeout-guard"


# LLM 出站代理(2026-07-30 立):settings.llm_proxy_url 非空时写入 os.environ,
# litellm 底层 httpx 自动读取 HTTP_PROXY/HTTPS_PROXY,无需在每个调用处传 proxy 参数
# 国内服务器访问 OpenAI/Anthropic/OpenRouter 等境外 provider 时必须配置
_PROXY_ENV_NAMES = (
    "HTTP_PROXY",
    "HTTPS_PROXY",
    "ALL_PROXY",
    "http_proxy",
    "https_proxy",
    "all_proxy",
)
_LOOPBACK_PROXY_HOSTS = frozenset({"127.0.0.1", "localhost", "::1"})
_WARNED_DEAD_PROXIES: set[str] = set()


def _loopback_proxy_unreachable(proxy_url: str, timeout: float = 0.35) -> bool:
    """仅当代理指向本机回环且 TCP 连不上时返回 True；远端代理不做直连改写。"""
    raw = (proxy_url or "").strip()
    if not raw:
        return False
    try:
        parsed = urllib.parse.urlsplit(raw if "://" in raw else f"http://{raw}")
        host = (parsed.hostname or "").lower()
        if host not in _LOOPBACK_PROXY_HOSTS:
            return False
        port = parsed.port or (443 if parsed.scheme == "https" else 80)
        with socket.create_connection((host, port), timeout=timeout):
            return False
    except (OSError, ValueError):
        return True


def sanitize_dead_proxy_env() -> bool:
    """清除指向失联本机代理的进程代理变量，避免 LiteLLM 全量请求卡死在死端口。

    生产机 run-ai.ps1 会给 ai-service 预设 HTTP(S)_PROXY=127.0.0.1:7897，
    但代理进程退出/未随服务启动时，所有 litellm 补全都会 Connection refused，
    健康问答只能退回本地结构知识。本机代理已失联时改走直连；远端代理保持原样。
    """
    removed = False
    checked: dict[str, bool] = {}
    for name in _PROXY_ENV_NAMES:
        value = os.environ.get(name, "").strip()
        if not value:
            continue
        # Windows 下 os.environ 键大小写不敏感，HTTP_PROXY/http_proxy 会指向同一值；
        # 同一地址只探测一次，避免对单连接测试监听或被限流的代理重复发起连接。
        if value not in checked:
            checked[value] = _loopback_proxy_unreachable(value)
        if checked[value]:
            os.environ.pop(name, None)
            removed = True
            if value not in _WARNED_DEAD_PROXIES:
                _WARNED_DEAD_PROXIES.add(value)
                logger.warning("检测到本机 LLM 代理不可达(%s)，已清除失效代理变量并改为直连", value)
    return removed


_llm_proxy = settings.llm_proxy_url.strip()
if _llm_proxy:
    os.environ.setdefault("HTTP_PROXY", _llm_proxy)
    os.environ.setdefault("HTTPS_PROXY", _llm_proxy)
    os.environ.setdefault("http_proxy", _llm_proxy)
    os.environ.setdefault("https_proxy", _llm_proxy)
    # 本地运行时(ollama/lmstudio 等)绝不走代理:出站代理会拒绝转发 127.0.0.1 ⇒ 直接 502
    # (2026-12-08 本机实测:ollama 服务已起、直连 /v1/chat/completions 通,iHUI 侧仍 502)
    _local_no_proxy = ("127.0.0.1", "localhost", "::1")
    _current_no_proxy = os.environ.get("NO_PROXY") or os.environ.get("no_proxy") or ""
    _entries = [p.strip() for p in _current_no_proxy.split(",") if p.strip()]
    for _host in _local_no_proxy:
        if _host not in _entries:
            _entries.append(_host)
    _merged_no_proxy = ",".join(_entries)
    os.environ["NO_PROXY"] = _merged_no_proxy
    os.environ["no_proxy"] = _merged_no_proxy
    logger.info("LLM 出站代理已启用: %s（本地地址绕行: %s）", _llm_proxy, _merged_no_proxy)
    # 2026-12-09:不再保留显式 proxy 常量。显式 proxy= 会让 httpx 忽略 NO_PROXY,
    # 本地 ollama 因此被代理收走(代理拒绝转发 127.0.0.1 ⇒ 502)。
    if _loopback_proxy_unreachable(_llm_proxy):
        logger.warning("配置的 LLM 出站代理不可达(%s)，本次按直连出网", _llm_proxy)
        _llm_proxy = ""
# 进程继承或 .env 残留的失效本机代理同样清掉，避免 litellm 读环境变量后全部失败。
sanitize_dead_proxy_env()


# 全局共享 httpx.AsyncClient(连接池复用,避免每次请求新建 client)
# provider 通过 get_http_client() 获取,在 main.py lifespan shutdown 中 close_http_client()
_http_client: httpx.AsyncClient | None = None


def get_http_client() -> httpx.AsyncClient:
    """获取全局共享 httpx.AsyncClient(懒初始化,连接池复用,自动应用 LLM 代理)。

    P3-1(2026-07-30):用 create_stealth_client() 替代普通 httpx.AsyncClient,
    全局 client 含 stealth 头(UA 伪装 + Accept 随机化),降低 WAF 拦截概率。
    厂商原生适配器(providers/*)通过本函数获取 client,自动继承 stealth 能力。
    """
    global _http_client
    if _http_client is None:
        # P3-1:用 stealth client 工厂(含 UA 伪装 + 默认浏览器头)
        # proxy 优先用全局 llm_proxy_url(LiteLLM 也读这个 env var)
        # 2026-12-09:proxy 交给 HTTP_PROXY/HTTPS_PROXY + NO_PROXY 分流。
        # 显式 proxy= 会让 httpx 忽略 NO_PROXY ⇒ ollama(127.0.0.1)也被代理收走并 502。
        # 2026-12-11:未显式配置 llm_proxy_url 时 trust_env=False。Windows 注册表
        # 里残留的失效代理(127.0.0.1:7897)会被 httpx 默认读取，导致所有原生
        # provider 请求 Connection error；配置了 llm_proxy_url 时仍走环境代理，
        # 保持生产服务器出站代理不变。
        _http_client = create_stealth_client(
            timeout=60.0, trust_env=bool(_llm_proxy)
        )
    return _http_client


async def close_http_client() -> None:
    """关闭全局 httpx.AsyncClient(main.py shutdown 调用)。

    先置空引用再关闭(2026-09-18 顺序相关 flake 根治):跨事件循环场景下
    (测试每个用例新建 loop,前一用例在旧 loop 里创建的全局 client 归属已
    关闭的 loop)``aclose()`` 会抛 RuntimeError("Event loop is closed");
    旧实现先 await 再置空,异常会让引用残留,后续 get_http_client() 拿到
    坏 client(实测 test_native_fc_e2e_real → test_tls_stealth 顺序复现)。
    关闭失败只降级告警:client 本体随旧 loop 销毁,不影响下次重建。
    """
    global _http_client
    client, _http_client = _http_client, None
    if client is None:
        return
    try:
        await client.aclose()
        logger.info("global httpx.AsyncClient closed")
    except Exception as e:  # noqa: BLE001 - 关闭失败降级,不影响调用方
        logger.warning("httpx.AsyncClient 关闭异常(跨 loop 场景可忽略): %s", e)


# 修复(2026-07-28):复用 app.core.db_pool 共享 pool,避免 14 个独立 pool 打满 max_connections。
# 保留 _get_pool 函数签名(向后兼容),内部委托给 get_shared_pool()。
async def _get_pool() -> asyncpg.Pool:
    """获取 asyncpg 连接池(复用 app.core.db_pool 共享 pool)。"""
    return await get_shared_pool()


# P0-5c(2026-07-30):中转站 Key 池选择器(查 ai_relay_key_pool 表,多 key 负载均衡 + 故障转移)
# 模块级导入安全:key_pool_selector.py 内部对 llm_gateway 符号用懒导入,无循环依赖
from ..services.key_pool_selector import KeyPoolSelector
from .account_pool_route import (
    account_pool_resolution,
    apply_account_pool_call,
    forced_account_pool_target,
    gateway_model_of,
    is_account_pool_base,
)

# ---------------------------------------------------------------------------
# 解密失败告警去重(2026-10-18 立)
#
# 现场:一份解不开的密文**每被读一次**就 WARN 一次 —— 实测 agnes 一条坏数据半小时刷出
# 190 条一模一样的 "解密 api_key_enc 失败:(空)",既刷屏又**没说是哪个 provider**
# (可观测性等于零:运营看到了 190 条告警,却答不出是哪一家的 key 坏了)。
#
# 现在:按密文指纹去重,首次必报且带 provider 名;重复静默。整体清点交给启动时的
# `audit_undecryptable_configs()`,那里一次性报出全量名单 —— 单条不再重复,全局不丢。
# ---------------------------------------------------------------------------
_UNDECRYPTABLE_REPORTED: set[str] = set()


def _try_decrypt_payload(api_key_enc: str) -> tuple[str | None, str | None]:
    """解密的唯一实现(纯函数),返回 (plaintext, error)。两者恰有一个非 None。

    `plaintext is None 且 error is None` 只在本函数认定"这是明文而非密文"时出现错误,
    故约定:明文路径直接返回 (值, None);解密路径成功返回 (值, None)、失败返回 (None, 原因)。
    """
    try:
        payload = json.loads(api_key_enc)
        if not (isinstance(payload, dict) and all(k in payload for k in ("iv", "ciphertext", "tag"))):
            # JSON 解析成功但不是加密 dict(可能是 JSON 字符串带引号)→ 返回解析后的值
            if isinstance(payload, str):
                return payload.strip().strip('"').strip("'"), None
            return api_key_enc, None
    except (json.JSONDecodeError, TypeError):
        # 非 JSON 格式,视为明文(同时 strip 首尾引号/空白,防御 seed 脚本引号包裹)
        return api_key_enc.strip().strip('"').strip("'"), None

    key_str = settings.credentials_encryption_key
    if not key_str or len(key_str) < 32:
        return None, f"credentials_encryption_key 未配置或长度不足 32(当前 {len(key_str or '')})"
    try:
        from cryptography.hazmat.primitives.ciphers.aead import AESGCM

        from app.core.cred_key_ring import credential_aes_keys

        keys = credential_aes_keys(key_str)
        if not keys:
            return None, "credentials_encryption_key 前 32 字节未落在完整字符边界上"
        iv = base64.b64decode(payload["iv"])
        ciphertext = base64.b64decode(payload["ciphertext"])
        tag = base64.b64decode(payload["tag"])
        last_err: Exception | None = None
        plaintext = None
        for key in keys:
            try:
                plaintext = AESGCM(key).decrypt(iv, ciphertext + tag, None).decode("utf-8")
                break
            except Exception as e:  # noqa: BLE001 —— 试下一把历史钥
                last_err = e
        if plaintext is None:
            raise last_err or ValueError("no key candidate")
        # P0-5m(2026-07-30):strip 首尾引号(防御 seed 脚本把 key 用 JSON.stringify 包裹导致引号残留)
        return plaintext.strip().strip('"').strip("'"), None
    except Exception as e:
        return None, f"{type(e).__name__}: {e}"


def _decrypt_api_key(api_key_enc: str | None, provider: str = "") -> str | None:
    """解密 ai_model_config.api_key_enc。

    格式:JSON {"iv","ciphertext","tag"} base64,AES-256-GCM(与 apps/api/utils/crypto.ts 对应)。
    向后兼容:非加密 payload 格式视为明文。

    provider 只用于日志归因(同一份坏密文会被读很多次,不带名字等于没人知道是谁坏了)。
    """
    if not api_key_enc:
        return None
    value, err = _try_decrypt_payload(api_key_enc)
    if err is None:
        return value
    fingerprint = hashlib.sha256(api_key_enc.encode("utf-8", "replace")).hexdigest()[:12]
    if fingerprint not in _UNDECRYPTABLE_REPORTED:
        _UNDECRYPTABLE_REPORTED.add(fingerprint)
        logger.warning(
            "解密 api_key_enc 失败(provider=%s, 密文指纹=%s): %s => 该行已降级到 .env 明文配置;"
            "同一份密文后续不再重复告警,完整名单见启动时的 [credential-audit] 清点"
            "(多半是历史密钥遗留,需要重录或用原密钥重新加密)",
            provider or "-", fingerprint, err,
        )
    return None


async def audit_undecryptable_configs() -> int:
    """启动时清点:启用 + 带密文、但用当前密钥**解不开**的配置行。

    为什么必须有这一格:2026-10-18 实测 28 行启用配置里 **27 行**解不开(历史密钥遗留,
    密文长度显示其中 23 行疑似真 key ⇒ 不能删,丢了就没了),而失败此前只散落在每次调用
    的一条 WARNING 里 —— 刷屏又让人看不全。现在启动报一次全量名单:数量 + provider 列表 +
    一条可直接执行的取证命令,单条路径则保持静默。

    返回解不开的行数(0 = 全部可解)。查询失败返回 -1(不静默:查不到 ≠ 没问题)。
    """
    try:
        pool = await _get_pool()
        async with pool.acquire() as conn:
            rows = await conn.fetch(
                """SELECT provider_code, api_key_enc
                   FROM ai_model_config
                   WHERE enabled = true AND owner_uuid IS NULL AND api_key_enc IS NOT NULL
                   ORDER BY provider_code"""
            )
    except Exception as e:  # noqa: BLE001
        logger.warning("[credential-audit] 清点失败(不阻塞启动): %s", e)
        return -1

    bad: list[str] = []
    for row in rows:
        _value, err = _try_decrypt_payload(row["api_key_enc"])
        if err is not None:
            bad.append(row["provider_code"])
            # 顺手把指纹登记进去重集 ⇒ 后续调用路径不再重复 WARN(启动时已报过)
            _UNDECRYPTABLE_REPORTED.add(
                hashlib.sha256(row["api_key_enc"].encode("utf-8", "replace")).hexdigest()[:12]
            )

    # ⚠ 字符纪律:日志 handler 在 Windows 下按 GBK(cp936)编码 stdout,`⇒`(U+21D2)/
    #   `✓`(U+2713) 等不在 GBK 里的字符会在写盘时抛 UnicodeEncodeError,而 logging 会把
    #   这个异常**吞掉**——表现为"这一行凭空消失",既没报错也没日志(本条当初就是这样
    #   整体丢过一次)。故本文件所有日志文本只用 ASCII + GBK 覆盖的中文/标点。
    if not bad:
        logger.info("[credential-audit] %d 行启用配置全部可解密(OK)", len(rows))
        return 0
    logger.warning(
        "[credential-audit] %d/%d 行启用配置的 api_key_enc [用当前密钥解不开] => 这些 provider "
        "已降级到 .env 明文配置(或判未配置)。多半是历史密钥遗留:密文仍在库里、没有丢,拿到原密钥即可恢复;"
        "确认作废的请在管理端重录。名单:%s。取证:psql -c \"SELECT provider_code, length(api_key_enc) "
        "FROM ai_model_config WHERE enabled AND owner_uuid IS NULL AND api_key_enc IS NOT NULL;\"",
        len(bad), len(rows), ", ".join(bad),
    )
    return len(bad)


_PREFIX_TO_PROVIDER_CODE: dict[str, str] = {
    # 2026-07 扩展:覆盖 LiteLLM 支持的所有 LLM 厂商前缀
    # BYOK 平台模式(2026-07-30):用户自带 key 的私有配置统一用 byok/ 前缀,
    # _resolve_from_db 会按 owner_uuid 优先匹配用户私有 aiModelConfig。
    "byok/": "byok",
    "siliconflow-byok/": "siliconflow-byok",
    # 国内
    "stepfun/": "stepfun",
    "agnes/": "agnes",
    "workbuddy/": "workbuddy_relay",
    # 2026-12-01 自建号池反代(本机 8812 网关 /v1):缺这条则 _model_to_provider_code
    # 落到默认 'openai',provider 判定错乱(日志里 provider=unknown、降级判定全失效、
    # 埋点也记不到真实来源)。
    "ihui_relay/": "ihui_relay",
    # 2026-12-11:号池短前缀 ihui/glm-5.3 同属 ihui_relay。缺这条会落默认
    # 'openai' → 用错 key/端点(test_resolve_provider_ihui_relay 直接钉住)。
    # 不会误伤 ihui_relay/*:第 5 个字符是 '_' 不是 '/',startswith('ihui/') 为假。
    "ihui/": "ihui_relay",
    # 2026-12-14:SwiftAPI(极速API)两条腿。模型在 ai_model_config_models 里存裸名,
    # 目录构建时加前缀区分分组(国模按量 / GPT 福利互斥,共用一把 key 会 404);
    # 调用时 _resolve_from_db 按 provider_code 取对应配置行的 key/base。
    "swiftapi/": "swiftapi",
    "swiftapi_gpt/": "swiftapi_gpt",
    # 2026-12-14:外模按量 / Claude 福利 / 生图分组,各自独立 key,不能共用前缀
    "swiftapi_foreign/": "swiftapi_foreign",
    "swiftapi_claude/": "swiftapi_claude",
    "swiftapi_image/": "swiftapi_image",
    "qwen": "qwen",
    "qwen-": "qwen",
    # 小米 MiMo 官方 /v1/models 返回裸名(mimo-v2.5 等,无 vendor 前缀)。缺这条则
    # _model_to_provider_code 落到默认 'openai',_resolve_from_db 查不到 ai_model_config
    # 里的 mimo 行 → 列表里能选中但一调用即 LiteLLM "LLM Provider NOT provided" 502。
    "mimo": "mimo",
    "mimo-": "mimo",
    # agnes 官方回裸名(agnes-2.0-flash / agnes-3.0-flash);缺这条则 `_resolve_from_db` 按
    # 'openai' 查不到行、`_resolve_provider` 落到 openai 默认位 → 选择器里看得见即 502。
    "agnes": "agnes",
    "agnes-": "agnes",
    "doubao-": "doubao",
    "hunyuan-": "hunyuan",
    "glm-": "zhipu",
    "volcengine-": "volcengine",
    "moonshot-": "moonshot",
    "kimi-": "moonshot",
    "deepseek-": "deepseek",
    "ernie-": "wenxin",
    "abab": "minimax",
    "minimax-": "minimax",
    "baichuan-": "baichuan",
    "spark-": "spark",
    "yi-": "yi",
    "internlm": "internlm",
    "sensenova-": "sensenova",
    "skywork-": "skywork",
    "jimeng-": "jimeng",
    "kling-": "kling",
    "luyala-": "luyala",
    # 免费无 key provider(2026-07-30 P0-5p 补充)
    "pollinations/": "pollinations",
    "llm7/": "llm7",
    "hf-qwen/": "hf_qwen",
    # 国际原厂
    "groq/": "groq",
    "gemini/": "gemini",
    "gemini-": "google",
    "openrouter/": "openrouter",
    "anthropic/": "anthropic",
    "claude-": "anthropic",
    "claude": "anthropic",
    "gpt-": "openai",
    "o1-": "openai",
    "o3-": "openai",
    "o4-": "openai",
    "openai/": "openai",
    # 云 / 聚合平台
    "ollama/": "ollama",
    "azure/": "azure",
    "bedrock/": "bedrock",
    "watsonx/": "ibm",
    "vertex/": "vertexai",
    "huggingface/": "huggingface",
    "replicate/": "replicate",
    "together-": "togetherai",
    "cerebras/": "cerebras",
    "sambanova/": "sambanova",
    "deepinfra/": "deepinfra",
    "friendli/": "friendli",
    "anyscale/": "anyscale",
    "infermatic/": "infermatic",
    "fireworks/": "fireworksai",
    "leptonai/": "leptonai",
    "featherless/": "featherless",
    "parasail/": "parasail",
    "openwebui/": "openwebui",
    "lmstudio/": "lmstudio",
    "llamacpp/": "llamacpp",
    # 第三方模型系列(走对应厂商)
    "command-": "cohere",
    "sonar-": "perplexity",
    "grok-": "xai",
    "mistral-": "mistral",
    "mistral/": "mistral",
    "codestral-": "mistral",
    "pixtral-": "mistral",
    "jamba-": "ai21",
    "stability-": "stability",
    "phi-": "microsoft",
    "nemotron-": "nvidia",
    "llama-": "meta",
    "gemma-": "gemma",
    "amazon-nova-": "aws",
    "inflection-": "inflection",
    "snowflake-": "snowflake",
    "stablelm-": "stability",
    "nous-": "nous",
    "ornith-": "ornith",
    "codebrain-": "codebrain",
    "mai-": "mai",
    # LiteLLM OpenAI 兼容聚合(免厂商专属 key)
    "novita/": "novita",
    "lambda/": "lambda",
    "baseten/": "baseten",
    "crusoe/": "crusoe",
    "targon/": "targon",
    "centml/": "centml",
    "nebius/": "nebius",
    "siliconcloud/": "siliconflow",
    "siliconflow/": "siliconflow",
    "modelscope/": "modelscope",
    "ppio/": "ppio",
    "bailian/": "bailian",
    "baai/": "baai",
    "tii/": "tii",
    "liquid/": "liquid",
    "ai2/": "ai2",
    "upstage/": "upstage",
    "hyperbolic/": "hyperbolic",
    # 2026-07-22 接入:免费 / 试用 credits provider(参考 cheahjs/free-llm-api-resources)
    "cloudflare/": "cloudflare_workers_ai",
    "@cf/": "cloudflare_workers_ai",
    "nvidia/": "nvidia_nim",
    "github/": "github_models",
    "vercel/": "vercel_ai_gateway",
    "opencode/": "opencode_zen",
    "modal/": "modal",
    "inferencenet/": "inferencenet",
    "nlpcloud/": "nlpcloud",
    "scaleway/": "scaleway",
    "alibaba-intl/": "alibaba_intl",
    # 2026-07-24 接入:14 个免费 LLM provider 内化
    # cerebras/ mistral/ mistral- codestral- pixtral- huggingface/ command- 已存在,不重复加
    "cohere/": "cohere",  # 补充 cohere/ 前缀(现有只有 command- 前缀)
    "zai/": "zai",
    "kilo/": "kilo",
    "ovh/": "ovh",
    "aihorde/": "aihorde",
    "reka/": "reka",
    "routeway/": "routeway",
    "bazaarlink/": "bazaarlink",
    "ainative/": "ainative",
}


def _llm_responses_headers_enabled_from_env() -> bool:
    """Responses 模型级 header 注入开关(批58 接线,遵循统一工程规范)。

    2026-12-05 起默认 on:这条路径同时挂着「original 图像 detail 档能力闸」
    (`_apply_original_image_detail_policy`)。闸默认关的时候,厂商不支持 original
    档也照原样把原图发出去,上游要么 400、要么自行降采样,而账面写着有闸——
    这正是要根治的静默失真。beta 特性头只在 `LLM_CODEX_BETA_FEATURES` 非空时才产出,
    默认空环境头集合与接线前逐字节一致。需要逐字节回滚时显式设 false。
    """
    return os.environ.get("LLM_RESPONSES_HEADERS_ENABLED", "true").strip().lower() in (
        "on", "1", "true", "yes",
    )


def _llm_responses_assembly_enabled_from_env() -> bool:
    """Responses 请求装配开关(批58 接线,遵循统一工程规范)。

    2026-12-05 第三十九批:默认值由 off 改为 on,与台账对齐。台账第二十一批已把
    default 改成 true(理由:装配层无条件放量,真正的行为闸是
    llm_concurrent_reasoning_summaries —— 它默认关,build_stream_options 因此恒返回
    None,本开关单独打开不写任何键,逐字节等价),但代码默认值留在 false。
    这是第二十五批 MCP_OFFICE_TOOLS_ENABLED、第三十五批 MCP_PERMISSION_PROFILES
    的同型问题: 台账说已放量、代码没打开,而 test_gateway_wiring_58b 里
    「默认应为 True」那条一直是红的(全量 pytest 没跑,没人发现)。

    默认 on:装配层走 build_stream_options,三条件不齐备时恒返回 None ⇒ 不写键;
    设 false 即回滚到「完全不进装配」。
    """
    return os.environ.get("LLM_RESPONSES_ASSEMBLY_ENABLED", "true").strip().lower() in (
        "on", "1", "true", "yes",
    )


def _llm_provider_config_enabled_from_env() -> bool:
    """provider 强类型配置归一开关(批58 接线)。

    2026-12-05 放量第三批第三组：默认 **on**（经 ProviderConfig 校验并去掉
    api_base 末尾斜杠，避免拼接出 //v1 双斜杠；校验失败降级返回原值）；
    显式设 false 即回滚为原样透传。
    """
    return os.environ.get("LLM_PROVIDER_CONFIG_ENABLED", "true").strip().lower() in (
        "on", "1", "true", "yes",
    )


def _apply_responses_headers(
    call_kwargs: dict[str, Any],
) -> None:
    """批58:Responses 出站装配路径的唯一入口(header 注入 + original 图像档能力闸)。

    两格都挂在这里,是因为 complete/astream 两处调用点只认这一个函数;
    任何异常均降级跳过,绝不改变既有头、绝不阻塞请求。
    """
    _apply_codex_response_headers(call_kwargs)
    _apply_original_image_detail_policy(call_kwargs)


def _apply_codex_response_headers(call_kwargs: dict[str, Any]) -> None:
    """批58:把 build_responses_headers 产出的头并入 call_kwargs['extra_headers']。

    与 apply_provider_headers 一样合并在调用方 kwargs 之后,避免被整体覆盖;
    任何异常均降级跳过,绝不改变既有头、绝不阻塞请求。
    """
    try:
        from app.core.responses_headers import build_responses_headers

        beta_raw = os.environ.get("LLM_CODEX_BETA_FEATURES", "")
        beta_features = [s.strip() for s in beta_raw.split(",") if s.strip()]
        turn_state = os.environ.get("LLM_CODEX_TURN_STATE", "").strip() or None
        extra = build_responses_headers(beta_features=beta_features, turn_state=turn_state)
        if not extra:
            return
        merged = dict(call_kwargs.get("extra_headers") or {})
        merged.update(extra)
        call_kwargs["extra_headers"] = merged
    except Exception as e:  # noqa: BLE001 - 头注入失败降级跳过
        logger.warning("responses_headers 注入失败(降级跳过): %s", e)


def _apply_original_image_detail_policy(call_kwargs: dict[str, Any]) -> None:
    """原图档能力闸:厂商不支持 original 时,发出去之前把该档降为默认档。

    判据实现**不在本文件**(§0.6):`responses_headers` 的 can_request_original_image_detail /
    normalize_output_image_detail / sanitize_original_image_detail 自批58 起零生产调用方,
    网关照原样把 detail=original 发给不支持的厂商 = 静默失真(上游 400 或自行重采样,
    而账面以为有闸)。本函数只做 kwargs 侧的取值与留痕,判定一次也没有复写。

    provider 归因刻意用 `_explicit_provider_code_of` 而**不是** `_model_to_provider_code`:
    后者把不认识的前缀兜底成 'openai',那等于让每一个未归因模型默认拿到原图档
    (同一理由见 `_explicit_provider_code_of` 头注与 `_metrics_provider`)。未归因 ⇒ 名单外
    ⇒ 降档,失效方向恒为"少发一档画质",不是"少发一次判定"。
    """
    try:
        from app.core.responses_headers import (
            DEFAULT_IMAGE_DETAIL,
            sanitize_messages_original_image_detail,
        )

        messages = call_kwargs.get("messages")
        if not isinstance(messages, list):
            return
        provider_code = _explicit_provider_code_of(str(call_kwargs.get("model") or ""))
        downgraded = sanitize_messages_original_image_detail(messages, provider_code)
        if downgraded:
            logger.info(
                "[image_detail] provider=%s 不在 original 支持名单,%d 个图像条目已降为 %s",
                provider_code or "<未归因>",
                downgraded,
                DEFAULT_IMAGE_DETAIL,
            )
    except Exception as e:  # noqa: BLE001 - 降档失败降级跳过,绝不阻塞请求
        logger.warning("original image detail 降档失败(降级跳过): %s", e)


def _is_openai_family_model(model: str) -> bool:
    """按 vendor 前缀判定是否 OpenAI 系（2026-12-05 第三十九批）。

    改前是「非 anthropic/ 且不含 gemini/ 即 OpenAI」，deepseek/qwen/moonshot/doubao
    这些兼容网关全被当成 OpenAI，一开行为闸就给他们发非标 stream_options 键（400 风险）。
    台账第二十一批的放量理由里写了「已改成按 _PREFIX_TO_PROVIDER_CODE 查表」，
    但代码一直没改，test_gateway_wiring_58b 里那条第三方用例因此长期是红的。

    规则：有前缀按表查，命中 openai 才算；查不到的一律不算（未知网关宁可不发）。
    裸名只有 gpt-/o1/o3/chatgpt- 算 OpenAI。
    """
    if "/" in model:
        prefix = model.split("/", 1)[0] + "/"
        return _PREFIX_TO_PROVIDER_CODE.get(prefix) == "openai"
    return model.startswith(("gpt-", "o1", "o3", "chatgpt-"))


def _apply_responses_stream_options(call_kwargs: dict[str, Any]) -> None:
    """批58:流式装配处追加 build_stream_options 产出的流选项。

    仅在三个条件(并发推理摘要开关开启 + OpenAI 系 + 存在推理摘要)齐备时才产出
    非空值;未产出时不写键(逐字节等价)。异常降级跳过。
    """
    try:
        from app.core.responses_request_assembly import build_stream_options

        model = str(call_kwargs.get("model") or "")
        is_openai = _is_openai_family_model(model)
        opts = build_stream_options(
            concurrent_reasoning_summaries_enabled=os.environ.get(
                "LLM_CONCURRENT_REASONING_SUMMARIES", "false"
            ).strip().lower()
            in ("on", "1", "true", "yes"),
            is_openai=is_openai,
            reasoning_summary_present=bool(call_kwargs.get("reasoning_effort")),
        )
        if opts:
            call_kwargs["stream_options"] = opts
    except Exception as e:  # noqa: BLE001 - 流选项注入失败降级跳过
        logger.warning("responses stream_options 注入失败(降级跳过): %s", e)


def _normalize_provider_api_base(api_base: str | None) -> str | None:
    """批58:经 ProviderConfig 强类型校验归一门禁 api_base(去末尾斜杠)。

    off 由调用方保证不进入此函数;校验失败时返回原值(降级,绝不改坏地址)。
    """
    try:
        from app.core.provider_config import ProviderConfig

        cfg = ProviderConfig(api_base=api_base)
        return cfg.api_base
    except Exception as e:  # noqa: BLE001 - 校验失败降级返回原值
        logger.warning("provider_config 归一失败(降级返回原值): %s", e)
        return api_base


def _explicit_provider_code_of(model: str) -> str:
    """模型 ID 显式命中的 provider_code;未命中前缀表返回空串。

    额度标记是全局状态,不能把无法归因的模型兜底算到 openai 头上
    (那会误伤一整家厂商的可用性判定),故与 _model_to_provider_code 的默认值区分。
    """
    m = model.lower()
    for prefix, code in _PREFIX_TO_PROVIDER_CODE.items():
        if m.startswith(prefix):
            return code
    return ""


def _model_to_provider_code(model: str) -> str:
    return _explicit_provider_code_of(model) or "openai"


def _degrade_openai_compat_messages(
    messages: list[dict[str, Any]], provider_code: str
) -> list[dict[str, Any]]:
    """把内部消息降级成第三方 OpenAI 兼容通道能收的形态(2026-12-01 立)。

    两处不兼容,实测都会被严格 schema 打回 400
    (`body/messages/N/role must be equal to one of the allowed values`):
      · `role="developer"` —— 内部用它注入时间提醒 / AGENTS.md / 权限说明 /
        guardian 策略(见 current_time_reminder、agents_md、permissions_instructions),
        这套命名只有 OpenAI 自家认;
      · `role="tool"` 与 `assistant.tool_calls` —— 自建 /v1 的 schema 只放行
        system/user/assistant(apps/api/src/routes/v1-ai-core.ts),号池渠道本身也不支持
        function calling。

    降级口径(只在传输层,内部消息结构不动):developer→system;tool 结果转成 user
    文本;assistant.tool_calls 剥离但保留其 content(为空时填一句占位),保证对话链
    不断。官方 openai provider 原样透传(那里 developer/tool 都是合法且更强的写法)。
    无改动时返回原列表(引用不变,便于逐字节回归)。
    """
    if provider_code == "openai":
        return messages
    degraded: list[dict[str, Any]] = []
    changed = False
    for message in messages:
        if not isinstance(message, dict):
            degraded.append(message)
            continue
        role = message.get("role")
        if role == "developer":
            degraded.append({**message, "role": "system"})
            changed = True
        elif role == "tool":
            content = message.get("content")
            if not isinstance(content, str):
                content = "" if content is None else str(content)
            degraded.append({"role": "user", "content": f"[工具结果] {content}"})
            changed = True
        elif role == "assistant" and (message.get("tool_calls") or message.get("function_call")):
            stripped = {
                k: v
                for k, v in message.items()
                if k not in ("tool_calls", "function_call")
            }
            if not stripped.get("content"):
                stripped["content"] = "(已调用工具)"
            degraded.append(stripped)
            changed = True
        else:
            degraded.append(message)
    return degraded if changed else messages


def _metrics_provider(model: str) -> str:
    """埋点用的 provider 标签。

    刻意不复用 _model_to_provider_code:它把不认识的前缀兜底成 'openai',
    那样一整家厂商的失败会记到 openai 头上(可用性判定同样的坑,见
    _explicit_provider_code_of 的注释)。取不到显式前缀就归 'unknown'。
    """
    return _explicit_provider_code_of(model) or "unknown"


def _is_zero_cost_model(model: str) -> bool:
    """该模型是否属于"零成本、无需 API key"的 provider。

    用于 complete/astream 的 key 前置校验:这类 provider 的 `_resolve` 正常返回
    `api_key=None`(如 pollinations),旧逻辑会无条件抛 MODEL_NOT_CONFIGURED,
    导致目录里明明在展示、真实调用却必然 422。这里只回答"是不是 zero_cost",
    不做任何网络探测;是否真能调通仍由上游返回决定。
    """
    provider = _free_provider_entry(_explicit_provider_code_of(model) or "")
    return bool(provider and provider.zero_cost)


def _free_provider_entry(provider_code: str) -> Any | None:
    """按 provider_code 取免费 provider 登记项;取不到返回 None。

    同一份 `free_provider_registry` 既回答 zero_cost,也提供无 key 厂商的默认
    api_base(如 pollinations 的 `https://text.pollinations.ai/openai`)。
    `settings.get_provider_config` 对未写进 LLM_PROVIDERS 的免费厂商只返回空配置,
    旧代码因此把 api_base 丢成 None、请求打到 api.openai.com 上,表现为 5xx/超时。
    """
    try:
        # 延迟导入:free_provider_registry 与本模块无循环依赖,但保持模块加载轻量。
        from ..services.free_provider_registry import free_provider_registry

        return free_provider_registry.get_by_code(provider_code)
    except Exception:
        return None


def _estimate_cost_usd(model: str, usage: dict[str, Any] | None) -> float | None:
    """litellm 价表算不出成本时的第二档来源(项目自己的价目单一来源)。

    为什么必须补这一档:litellm 的公开价表只覆盖它有适配器的厂商,本机在用的
    agnes/stepfun/lmstudio 全部 "This model isn't mapped yet" —— completion_cost
    当场抛异常、成本恒为 None,于是 Prometheus 上 ihui_llm_cost_usd_total 保留
    30 天 0 时序,大屏按它算成本的 8 块面板整片 No data。
    model_pricing 是 ai-cost 扣费 / usageDetail / cost_ledger 共用的同一口径,
    不是另起一套估算。

    provider 必须显式传:价目解析的第三档是厂商级兜底,不传 provider 就退到
    全局默认价(1.0/3.0 per 1M),把 ollama/lmstudio 这类零价本地运行时算出
    根本不存在的成本。已确认的免费路由(`:free`)或模型级零价返回 0.0,让调用
    日志留下“明确 0 元”痕迹;无法确认价格仍返回 None(宁缺毋假)。

    第四道闸门同向:模型级价目没命中、厂商又认不出来(_metrics_provider 归
    unknown)时,价目源只能落到全局默认价 —— 那是给一个来路不明的厂商编单价,
    不记。带前缀的裸名(如 gpt-4o)命中模型级价目,不受这条影响。
    """
    usage = usage or {}
    # 零成本免 key 的免费路由（如 pollinations/llm7/aihorde）调用本身不花钱，
    # 必须留下“明确 0 元”的成本痕迹，不能因为没有价目表记录成未知成本 NULL。
    if _is_zero_cost_model(model):
        return 0.0
    provider = _metrics_provider(model)
    if provider == "unknown" and not is_model_price_known(model):
        return None
    try:
        cost = estimate_cost_usd(
            model,
            int(usage.get("prompt_tokens") or 0),
            int(usage.get("completion_tokens") or 0),
            provider,
        )
    except Exception as e:  # 观测层不许把业务带崩
        logger.warning("成本估算失败(忽略): %s", e)
        return None
    value = float(cost.get("cost_usd") or 0.0)
    if value > 0:
        return value
    # 免费路由/已知零价模型是“已留痕的 0 元”，返回 0.0 让调用日志写 0 而非 NULL；
    # 未知厂商/无法确认的价格仍返回 None（调用方按未知处理，不伪装成零成本）。
    if is_model_price_known(model):
        return 0.0
    return None


# ============================================================================
# 厂商归属:DB 实证优先于名字前缀(2026-09-22 批次 60 立)
# ============================================================================
# _PREFIX_TO_PROVIDER_CODE 是"看模型名长什么样猜厂商",对不带 vendor 路径的裸名必然出错:
# mimo-v2.5-free 在库里只挂在 provider_code='opencode_zen'(base https://opencode.ai/zen/v1)
# 名下,按裸前缀判成 mimo 后打到小米公网端点 → 上游回 "Unsupported model mimo-v2.5-free"。
# 故归属判定固定三级:显式厂商路径 > ai_model_config 实证 > 名字前缀兜底。
# 前缀层原样保留:这是全链路热路径,DB 不可用/查不到时必须逐字节退回改动前的行为。

_PROVIDER_OWNERSHIP_TTL = 300  # 模型同步 6h 一轮,5 分钟够跟上新行
_PROVIDER_OWNERSHIP_MAX = 512  # 键是调用方传入的模型串,给上限防爆;整表清,不做 LRU
_provider_ownership_cache: dict[str, tuple[str, float]] = {}


def _declared_provider_code_of(model: str) -> str:
    """模型 ID 里用户**显式写出**的厂商(只认 `vendor/` 这类含斜杠的路径前缀)。

    裸名规则("qwen" / "mimo-" / "glm-")是"按名字猜",不构成用户点名,
    所以只有含斜杠前缀才享有"压倒 DB 实证"的优先级
    (openrouter/… 不能被 DB 猜成别的厂商,agnes/… 同理)。
    """
    m = (model or "").lower()
    for prefix, code in _PREFIX_TO_PROVIDER_CODE.items():
        if "/" in prefix and m.startswith(prefix):
            return code
    return ""


def _provider_looks_unavailable(provider_code: str) -> bool:
    """该厂商此刻是否明显调不通(刚判欠费 / ping 判 DOWN / 未配置)。

    只用于**同序裁决**(多行命中时挑哪个归属),不是过滤条件:
    全都不可用时仍返回排序第一的 provider —— 归属是"这一行属于谁"的事实,
    不该随 ping 结果漂移,否则同一次故障里归因会来回变。
    """
    from ..services.model_availability import ProviderHealthStatus, model_availability

    if model_availability.is_provider_quota_blocked(provider_code):
        return True
    return model_availability.get_provider_health(provider_code).status in (
        ProviderHealthStatus.DOWN,
        ProviderHealthStatus.NOT_CONFIGURED,
    )


async def _query_provider_ownership(model: str) -> str:
    """一次带 JOIN 的查询:这个 model_id 实际存在于哪个已启用的全局配置行。

    表与条件与 _find_quota_alternate_channels 完全一致(ai_model_config_models ⋈
    ai_model_config,enabled + owner_uuid IS NULL)。不使用 m.is_relay_public:
    那一列是"进不进模型选择器"的展示开关,不是"这一行是否存在"的归属事实。
    """
    bare = model.split("/", 1)[-1] if "/" in model else model
    # 查询键保留原始大小写(DB 里存的就是厂商返回的原始 model_id,如 Qwen/Qwen3-Max)
    keys = [model] if bare == model else [model, bare]
    try:
        pool = await _get_pool()
        async with pool.acquire() as conn:
            rows = await conn.fetch(
                """SELECT c.provider_code, m.model_id
                   FROM ai_model_config_models m
                   JOIN ai_model_config c ON m.config_id = c.id
                   WHERE m.enabled = true AND c.enabled = true AND c.owner_uuid IS NULL
                     AND m.model_id = ANY($1::text[])
                   ORDER BY c.sort_order NULLS LAST, m.relay_sort_order
                   LIMIT 40""",
                keys,
            )
    except Exception as e:
        logger.warning("[provider-ownership] 查询失败(model=%s),退回名字前缀判定: %s", model, e)
        return ""

    # 排序键:① 整串精确匹配优先于"去厂商路径后的末段匹配"(用户给的就是整串时不该被别家抢走)
    #       ② 可用性(欠费/DOWN 的厂商排后面,同一 model_id 常同时挂在多家名下)
    #       ③ SQL 已给的 (c.sort_order, m.relay_sort_order) —— 与 /llm/models 同序
    ranked: list[tuple[int, int, int, str]] = []
    lowered = model.lower()
    for idx, row in enumerate(rows):
        code = str(row["provider_code"] or "")
        if not code:
            continue
        exact = 0 if str(row["model_id"] or "").lower() == lowered else 1
        ranked.append((exact, 1 if _provider_looks_unavailable(code) else 0, idx, code))
    return min(ranked)[3] if ranked else ""


def _cache_provider_ownership(model: str, code: str, now: float) -> None:
    """写归属缓存(未命中也写空串,避免热路径反复打 DB)。"""
    if len(_provider_ownership_cache) >= _PROVIDER_OWNERSHIP_MAX:
        _provider_ownership_cache.clear()
    _provider_ownership_cache[model] = (code, now + _PROVIDER_OWNERSHIP_TTL)


async def _db_provider_code_for_model(model: str) -> str:
    """带进程内 TTL 缓存的归属查询(缓存键小写:同一 ID 的大小写变体不各查一次)。"""
    raw = (model or "").strip()
    if not raw:
        return ""
    key = raw.lower()
    cached = _provider_ownership_cache.get(key)
    now = time.time()
    if cached and cached[1] > now:
        return cached[0]
    code = await _query_provider_ownership(raw)
    _cache_provider_ownership(key, code, now)
    return code


async def _resolve_provider_code(model: str) -> str:
    """权威归属:显式厂商路径 > DB 实证 > 名字前缀;返回 "" 表示无法归因。

    与 _explicit_provider_code_of 同语义(不兜底成 openai),供额度归因使用;
    需要 openai 兜底的调用方自行 `or "openai"`(见 _resolve_from_db)。
    """
    return (
        _declared_provider_code_of(model)
        or await _db_provider_code_for_model(model)
        or _explicit_provider_code_of(model)
    )


# ============================================================================
# 账号额度耗尽 → 跨厂商换通道(2026-09-22 批次 59 立)
# ============================================================================
# 判据在 ..middleware.llm_metrics.is_quota_exhaustion_error(状态码 + 额度错误码双条件)。
# 降级本身走既有 FallbackRouter.complete_with_fallback(唯一一条换通道链路),这里只
# 为额度这一类补一份"同一模型在其他厂商的可用通道"候选来源。

# 兜底路径不宜无界放大请求数(每次尝试都是真实上游调用)
_MAX_QUOTA_FAILOVER_CHANNELS = 5


def _provider_prefix_for_code(provider_code: str) -> str | None:
    """provider_code → 模型 ID 前缀(反查 _PREFIX_TO_PROVIDER_CODE + 正查回环校验)。

    只接受带 '/' 的路径前缀("qwen" 这类裸模型名规则不能当前缀用),且拼出的 ID 必须
    能被 _model_to_provider_code 反解回同一 provider,否则丢弃该候选。
    """
    for prefix, code in _PREFIX_TO_PROVIDER_CODE.items():
        if code != provider_code or not prefix.endswith("/"):
            continue
        if _model_to_provider_code(f"{prefix}x") == provider_code:
            return prefix
    return None


async def _find_quota_alternate_channels(
    model_id: str,
    exclude_providers: set[str],
) -> list[str]:
    """同一模型在其他厂商的可用通道(额度耗尽时改道用)。

    数据源与 /llm/models 同表(ai_model_config_models JOIN ai_model_config),因此
    "不充值也能调到 qwen 系"的既有替代通道(openrouter / siliconflow …)
    无需任何新配置即可被复用。DB 不可用时返回空列表 —— 行为等同于未启用该特性。
    """
    bare_model = model_id.split("/", 1)[-1] if "/" in model_id else model_id
    if not bare_model:
        return []
    try:
        pool = await _get_pool()
        async with pool.acquire() as conn:
            rows = await conn.fetch(
                """SELECT c.provider_code, m.model_id
                   FROM ai_model_config_models m
                   JOIN ai_model_config c ON m.config_id = c.id
                   WHERE m.enabled = true AND c.enabled = true AND c.owner_uuid IS NULL
                     AND (m.model_id = $1 OR m.model_id LIKE '%/' || $1)
                   ORDER BY c.sort_order NULLS LAST, m.id
                   LIMIT 40""",
                bare_model,
            )
    except Exception as e:
        logger.warning("[quota-failover] 查询替代通道失败(model=%s): %s", model_id, e)
        return []

    # 延迟导入避免循环(llm_gateway ↔ model_availability),与 _resolve_auto_model 同源
    from ..services.model_availability import model_availability

    channels: list[str] = []
    seen: set[str] = {model_id}
    for row in rows:
        provider_code = str(row["provider_code"] or "")
        if not provider_code or provider_code in exclude_providers:
            continue
        if model_availability.is_provider_quota_blocked(provider_code):
            continue
        prefix = _provider_prefix_for_code(provider_code)
        if not prefix:
            continue
        candidate = f"{prefix}{str(row['model_id'])}"
        if candidate in seen or any(candidate.startswith(p) for p in _LOCAL_PREFIXES):
            continue
        seen.add(candidate)
        channels.append(candidate)
        if len(channels) >= _MAX_QUOTA_FAILOVER_CHANNELS:
            break
    return channels


# ============================================================================
# 额度耗尽 → 同族等效模型降级(2026-09-22 批次 60 立)
# ============================================================================
# 批次 59 只换"同名其他厂商",qwen-plus 在别家没有同名通道时用户仍只能看到一个报错。
# 这里补第二档:同名通道全部用尽后,挑同族(family 词干相同)且当前可用的替代模型。
# 硬性约束是"不许静默替换" —— 换道结果必须经既有 fallback 事件 / model 字段回给调用方。

_MAX_QUOTA_EQUIVALENT_CHANNELS = 3
_MIN_FAMILY_STEM_LEN = 3  # 'yi' 这类短词干 LIKE 会命中一大片,宁可不换

# 额度耗尽的稳定错误码(命名对齐既有 MODEL_NOT_CONFIGURED / BUDGET_EXHAUSTED 先例;
# apps/api/src/routes/ai-chat-stream.ts 把上游 {errorCode,message} 原样透传,前端按码精准提示)
PROVIDER_QUOTA_EXHAUSTED = "PROVIDER_QUOTA_EXHAUSTED"
# fallback 事件 reason 的取值:同名换厂商仍是 'quota',换到不同模型才加 '_equivalent' 后缀
FALLBACK_REASON_QUOTA_EQUIVALENT = "quota_equivalent"

_TIER_RANK: dict[str, int] = {"latest": 0, "standard": 1, "legacy": 2}
# 家族词干:模型名开头那段连续字母(model_catalog 的 family 里 'qwen' / 'mimo' / 'deepseek')
_RE_FAMILY_STEM = re.compile(r"^[a-z]+")


def _generation_rank(origin: str | None, candidate: str | None) -> int:
    """代次接近度:0=同大版本,1=任一侧无版本信息(不可比,不奖励也不惩罚),2=不同大版本。

    只比大版本:qwen3-max 的替代取 qwen3.5-flash 仍然同代,而掉到 qwen-plus
    是跨代降级(能力差距明显),放后面。
    """
    if not origin or not candidate:
        return 1
    return 0 if origin.split(".", 1)[0] == candidate.split(".", 1)[0] else 2


def _family_stem(model_name: str) -> str:
    """家族词干:取 model_catalog 判出的 family 开头那段字母。

    为什么不用 family 原值:qwen-plus 的 family 就是 'qwen-plus'(名字里没有版本号,
    family 退化成整名),拿它当家族判据只能匹配到同名模型,等效降级等于没做;
    取词干后 qwen-plus / qwen3-max / qwen3.5-397b-a17b 同归 'qwen' 家族。
    """
    from ..services.model_catalog import classify_model

    family = classify_model(model_name).family or ""
    m = _RE_FAMILY_STEM.match(family.lower())
    stem = m.group(0) if m else ""
    return stem if len(stem) >= _MIN_FAMILY_STEM_LEN else ""


async def _find_quota_equivalent_channels(
    model_id: str,
    exclude_providers: set[str],
) -> list[str]:
    """同族等效替代(同名通道全部用尽后再退一档)。

    筛选:同 family 词干 + 不是原模型本身 + 厂商未被判欠费 + model_availability
    判"当前可用"(未配 key / DOWN 的厂商直接排除)。

    排序即优先级:① 免费额度通道(zero_cost / free_tier)优先 —— 本分支的起因就是
    "账号没钱",换到另一家也要挑不额外烧钱的;② 代次接近度(同大版本 > 任一侧无版本
    信息 > 跨大版本) —— qwen3-max 的替代应当还是 qwen3.x,而不是掉到 qwen-plus;
    ③ 代次档位 latest > standard > legacy;④ 以上全同时保持 SQL 的
    (c.sort_order, m.relay_sort_order) —— 与 /llm/models 同序,结果可测。
    """
    bare = model_id.split("/", 1)[-1] if "/" in model_id else model_id
    stem = _family_stem(bare)
    if not stem:
        return []
    try:
        pool = await _get_pool()
        async with pool.acquire() as conn:
            # family 是 model_catalog 的算法概念,SQL 算不出来:用词干做粗筛(同一张表同一套
            # enabled/owner_uuid 条件),再由 _family_stem 逐行精确判定,误命中不会漏进结果。
            rows = await conn.fetch(
                """SELECT c.provider_code, m.model_id
                   FROM ai_model_config_models m
                   JOIN ai_model_config c ON m.config_id = c.id
                   WHERE m.enabled = true AND c.enabled = true AND c.owner_uuid IS NULL
                     AND m.model_id ILIKE '%' || $1 || '%'
                   ORDER BY c.sort_order NULLS LAST, m.relay_sort_order
                   LIMIT 200""",
                stem,
            )
    except Exception as e:
        logger.warning("[quota-equivalent] 同族模型查询失败(model=%s): %s", model_id, e)
        return []

    from ..services.free_provider_registry import free_provider_registry
    from ..services.model_availability import model_availability
    from ..services.model_catalog import classify_model

    scored: list[tuple[int, int, int, int, str]] = []
    seen: set[str] = set()
    # 只用于诊断:命中 SQL 粗筛却被逐出的行数。没有它,"为什么没给我换到可用通道"
    # 在日志里完全看不出来(实测:进程刚起完、模型同步未跑完时全部候选会被可用性闸排除)。
    dropped_unavailable = 0
    origin_generation = classify_model(bare).generation
    for idx, row in enumerate(rows):
        provider_code = str(row["provider_code"] or "")
        db_model = str(row["model_id"] or "")
        if not provider_code or provider_code in exclude_providers:
            continue
        if model_availability.is_provider_quota_blocked(provider_code):
            continue
        cand_bare = db_model.rsplit("/", 1)[-1]
        if not cand_bare or cand_bare.lower() == bare.lower():
            continue  # 同名属于第一档(跨厂商同名通道),不在这里重复
        if _family_stem(cand_bare) != stem:
            continue
        prefix = _provider_prefix_for_code(provider_code)
        if not prefix:
            continue
        candidate = f"{prefix}{db_model}"
        if candidate.lower() in seen or any(candidate.startswith(p) for p in _LOCAL_PREFIXES):
            continue
        if not model_availability.is_model_available(candidate):
            dropped_unavailable += 1
            continue
        seen.add(candidate.lower())
        provider = free_provider_registry.get_by_code(provider_code)
        free_rank = 0 if provider is not None and (provider.zero_cost or provider.free_tier) else 1
        cls = classify_model(cand_bare)
        gen_rank = _generation_rank(origin_generation, cls.generation)
        scored.append((free_rank, gen_rank, _TIER_RANK.get(cls.tier.value, 2), idx, candidate))
    scored.sort()
    if not scored and rows:
        logger.info(
            "[quota-equivalent] %s 粗筛命中 %d 行同族候选,全部被逐出:"
            " 可用性闸未放行=%d,其他原因(未配 key/前缀不可路由/同名/家族词干不符)=%d",
            model_id,
            len(rows),
            dropped_unavailable,
            len(rows) - len(scored) - dropped_unavailable,
        )
    return [c for _, _, _, _, c in scored[:_MAX_QUOTA_EQUIVALENT_CHANNELS]]


# ============================================================================
# 跨厂商自动路由(2026-08-06 立,用户反馈"应该是自动切换所有可使用的模型")
# ============================================================================
# 触发条件:model == 'auto' 或 model 为空
# 策略:从 model_availability 拿全厂商可用模型清单,按 tier 优先级选择
#   - tier 3(标准)→ tier 1(经济)→ tier 10(高级)→ tier 30(旗舰)→ free
#   - 优先 zero_cost / LOCAL(免费),其次 cheap plan(stepfun/agnes),最后按需升级
#   - tool calling 场景:有 tools 参数时优先选支持 function calling 的模型
# 兜底:无可用模型时回退 settings.litellm_model
# ============================================================================

# 模型名关键词 → 推断该模型是否支持 function calling
_TOOL_CALLING_KEYWORDS = (
    "gpt-", "o1", "o3", "claude-3", "claude-3.5", "claude-3.7", "claude-sonnet-4",
    "gemini-1.5", "gemini-2", "gemini-3", "qwen2", "qwen3", "deepseek", "glm-4", "kimi",
    "step-2", "step-3", "mistral", "llama-3.1", "llama-3.2", "llama-3.3",
    "command-r", "phi-3", "phi-4", "gemma-2",
)

# 模型名关键词 → auto 路由的内部优先级(只用于挑便宜/能力档,不是计费倍率;
# 计费与展示的唯一来源是 DB `ai_model_config_models.points_multiplier`)
_AUTO_TIER_HINTS: list[tuple[tuple[str, ...], int]] = [
    # (关键词, tier) 顺序敏感,优先匹配更具体
    (("opus", "gpt-5", "o1-preview", "o3", "thinking", "kimi-k3"), 30),
    (("sonnet", "gpt-4o", "gpt-4.1", "gpt-4-turbo", "claude-3-opus",
      "gemini-pro", "gemini-2.5-pro", "deepseek-r1", "qwen-max",
      "glm-4-plus", "glm-5", "claude-sonnet"), 10),
    (("deepseek", "qwen-plus", "glm-4", "command-r-plus", "llama-3.1-70b",
      "llama-3.3-70b", "mixtral-8x22b"), 3),
    (("flash", "lite", "mini", "nano", "haiku", "small",
      "gemma", "llama-3.1-8b", "llama-3.2-3b"), 1),
]

# zero_cost provider 前缀(免费模型,无 key 即可调用,且 ping 通过)
# 2026-08-06 修复:移除 LOCAL provider(ollama/lmstudio/llamacpp)——本地服务可用性
# model_availability 无法准确判定(is_model_available 对 LOCAL 直接返回 True,仅 UI 显示用),
# auto 路由选了会 MODEL_NOT_CONFIGURED。LOCAL 模型用户可手动选,auto 优先 zero_cost + 已配 key。
_AUTO_FREE_PREFIXES = (
    "@cf/", "pollinations/", "llm7/", "aihorde/", "opencode/",
)
# LOCAL provider 前缀(本地 LLM)。
# 2026-08-06 ~ 2026-10-17:is_model_available 对 LOCAL 恒 True(UI 显示用),本地服务
# 未必在跑,auto 路由整体排除,避免选了不可用模型。
# 2026-10-18(票85①):local_provider_health 探针落地,LOCAL 改为"探针实证 available
# 才进 auto 池"(见 _resolve_auto_model 内 _local_auto_eligible);unavailable/
# undetermined 仍排除 —— 判据从"没有"升级成"实证过",不是回到旧态。
_LOCAL_PREFIXES = ("ollama/", "lmstudio/", "llamacpp/", "vllm/")


class _AutoCandidatePlan(NamedTuple):
    """auto 候选组装结果(票85②;各字段供主链路与放宽分支分格消费)。"""

    candidates: list[str]
    local_pool: list[str]
    premium_top: str
    relaxed: list[str]


def _local_auto_eligible(model_id: str, health: Any) -> bool:
    """LOCAL 模型进 auto 池的唯一判据(票85①):探针实证 available 才 True。

    非 LOCAL 前缀不归本判据管(恒 True);unavailable/undetermined 一律 False ——
    与 2026-08-06 整体移除 LOCAL 的理由同源:auto 不选判不了的东西。
    health 参数注入(local_provider_health 单例),单测不碰真网络。
    """
    if not any(model_id.startswith(p) for p in _LOCAL_PREFIXES):
        return True
    return bool(health.is_available(model_id.split("/", 1)[0]))


def _assemble_auto_candidates(
    available: list[dict[str, Any]],
    *,
    edge_first_local: bool,
    default_chain: list[str],
) -> "_AutoCandidatePlan":
    """auto 候选链组装(纯函数,票85② 从 _resolve_auto_model 提出)。

    分桶规则与 2026-08-06 版逐字保持:default 链 > free > cheap(tier 升序取 5)>
    premium(min tier 一枚兜底);_AUTO_ROUTE_EXCLUDED 在桶前剔除。
    边缘优先(edge_first_local=True,票85②):「探针实证可用」的本地模型插到
    **候选最前**(tier 升序,小模型省资源)—— 运维开这个开关本身就是偏好声明;
    云部署保持默认关,行为与旧版完全一致。
    """
    free_pool: list[str] = []
    cheap_pool: list[dict[str, Any]] = []  # tier 1-3
    premium_pool: list[dict[str, Any]] = []  # tier 10-30
    for m in available:
        mid = m["id"]
        # 显式排除本部署不可用的 gpt-4o 与共享日额度不可控的 OpenRouter 免费档
        if _is_auto_route_excluded(mid):
            continue
        if any(mid.startswith(p) or mid.startswith(p.rstrip("/"))
               for p in _AUTO_FREE_PREFIXES):
            free_pool.append(mid)
            continue
        tier = _infer_tier_from_model_id(mid)
        if tier >= 10:
            premium_pool.append({"id": mid, "tier": tier})
        else:
            cheap_pool.append({"id": mid, "tier": tier})

    local_pool: list[str] = []
    if edge_first_local:
        local_pool = sorted(
            (
                m["id"]
                for m in available
                if any(m["id"].startswith(p) for p in _LOCAL_PREFIXES)
            ),
            key=lambda mid: (_infer_tier_from_model_id(mid), mid),
        )

    candidates: list[str] = []
    candidates.extend(local_pool)
    # 默认优先使用运维预设的可靠模型(settings.litellm_model),避免 auto 路由误选
    # 不可达 / 未配置 key 的社区免费 provider(opencode_zen/llm7/pollinations/aihorde/@cf 等,
    # 本部署均不在 LLM_PROVIDERS 配置,选中即 MODEL_NOT_CONFIGURED)。免费模型仍可在 UI 手动选择。
    candidates.extend(
        m for m in default_chain if not _is_auto_route_excluded(m)
    )
    candidates.extend(free_pool)
    candidates.extend(x["id"] for x in sorted(cheap_pool, key=lambda x: x["tier"])[:5])
    # 高级模型保留 1 个作为最后兜底(用于前面 cheap/free 全部失败的极端场景)
    premium_top = min(premium_pool, key=lambda x: x["tier"])["id"] if premium_pool else ""
    if premium_top:
        candidates.append(premium_top)
    # 链兜底可能与 free 池成员重合(如 @cf/ 前缀),去重保序
    candidates = list(dict.fromkeys(candidates))
    # tool calling 放宽池(全被筛掉时的退路):free + cheap 前 3(旧版行为),
    # 边缘优先时本地实证可用者一并保留(边缘实例的 free/cheap 云池常不可用)。
    relaxed = list(dict.fromkeys(local_pool + free_pool + [c["id"] for c in cheap_pool[:3]]))
    return _AutoCandidatePlan(
        candidates=candidates,
        local_pool=local_pool,
        premium_top=premium_top,
        relaxed=relaxed,
    )

# 自动路由显式排除模型(2026-09-05 立):本部署 openai key 无余额(no credits)且
# agnes 聚合端点无 gpt-4o 通道,任何把任务升级到 gpt-4o 的尝试都会失败
# (Connection error / No available channel)。auto-route 直接选 stepfun 稳定模型即可,
# 避免无效升级 + 兜底重试浪费。仅影响 auto 路由候选;显式指定 gpt-4o 的请求仍走
# FallbackRouter(gpt-4o -> stepfun/step-3.7-flash 兜底)。
# D208(2026-10-01)补:llm7/gpt-oss:20b 上游 InternalServerError(D150 真机探针实证,
# 新注册用户默认链被 auto-route 重排选中后首条消息直接报错),从 auto 候选集排除;
# 显式指定仍可走(手工选择行为不变)。
_AUTO_ROUTE_EXCLUDED = ("gpt-4o", "openai/gpt-4o", "llm7/gpt-oss:20b")


def _is_auto_route_excluded(model_id: str | None) -> bool:
    """auto 路由排除判据。

    OpenRouter `:free` 与付费档共用账号每日 1000 次免费额度(失败也计),
    会随用量耗尽后整族 429,不适合作为自动路由候选;显式选择仍走
    FallbackRouter 兜底。静态排除口径与运行期 model_availability 的
    额度降级互补,保证 "自动" 不会把默认流量导向额度不可控的免费档。
    """
    mid = str(model_id or "")
    if mid in _AUTO_ROUTE_EXCLUDED:
        return True
    from .default_model import is_openrouter_free_model

    return is_openrouter_free_model(mid)


def _openrouter_free_quota_exhausted(model_id: str) -> bool:
    """OpenRouter 免费档实时额度探测已判耗尽时,跳过首跳直接走 FallbackRouter。"""
    try:
        from .default_model import is_openrouter_free_model

        if not is_openrouter_free_model(model_id):
            return False
        from ..services.model_availability import model_availability

        return model_availability.is_openrouter_free_quota_exhausted()
    except Exception:  # noqa: BLE001 - 探测服务异常不影响正常调用
        return False


def _auto_fallback_model() -> str:
    """auto 路由全池不可用时的兜底:跳过退役模型与被排除的 OpenRouter 免费档。"""
    from .default_model import is_retired_model

    for m in _default_model_chain():
        if m and not is_retired_model(m) and not _is_auto_route_excluded(m):
            return m
    from .default_model import _LAST_RESORT_CHAIN

    for m in _LAST_RESORT_CHAIN:
        if m and not is_retired_model(m) and not _is_auto_route_excluded(m):
            return m
    return "pollinations/openai-fast"

# 失败可转移错误码(2026-11-26 立):auto / 首选模型出问题时,只要还没吐字,
# 就交给 FallbackRouter 换下一个 —— 不再只认 LLM_ERROR。
# MODEL_NOT_CONFIGURED:provider key 缺失或占位符,换一个能解析 key 的模型即可恢复;
# PROVIDER_NOT_IMPLEMENTED:该厂未实现,同属「这个不行换下一个」语义。
# 只放宽 FallbackRouter 的入闸;ComboRouter 仍是显式配置链,闸门不变。
_STREAM_FALLBACK_TRIGGER_CODES: frozenset[str] = frozenset(
    {"LLM_ERROR", "MODEL_NOT_CONFIGURED", "PROVIDER_NOT_IMPLEMENTED"}
)


def _default_model_chain() -> list[str]:
    """默认模型链(首选 + 同族兜底,D208 2026-10-01)。

    首选 settings.litellm_model(运维预设,D150 实测健康档 gemini/gemini-3.8-flash),
    兜底 settings.litellm_fallback_model(同轮实测健康档 @cf/zai-org/glm-4.7-flash),
    去重去空;两者均未配置时回退历史硬编码档。
    """
    chain: list[str] = []
    from .default_model import is_retired_model

    for m in (settings.litellm_model, settings.litellm_fallback_model):
        if m and m not in chain and not is_retired_model(m):
            chain.append(m)
    if chain:
        return chain
    # 单一真相源(2026-12-11):两个配置键**都为空**时的末位腿,直接取
    # `default_model._LAST_RESORT_CHAIN`,不在本文件另抄一份字面量(AGENTS §0.6)。
    # 改前这里抄的是 ["ihui_relay/raccoon/sn-qwen4-max", "workbuddy/deepseek-v4-flash"] ——
    # 与 default_model 那份(raccoon qwen4-max + raccoon sensenova lite)、
    # apps/api 的 TS 那份(agnes ×2)三处互不相同,任一上游变动都要人工改三处,必然漂移。
    # 延迟 import:两侧同属 core,本模块不在 import 期耦合 default_model。
    from .default_model import _LAST_RESORT_CHAIN

    return [m for m in _LAST_RESORT_CHAIN if not is_retired_model(m)]


def _infer_tier_from_model_id(model_id: str) -> int:
    """根据 model_id 关键词推断 tier(0=免费 / 1=经济 / 3=标准 / 10=高级 / 30=旗舰)。"""
    mid = (model_id or "").lower()
    for keywords, tier in _AUTO_TIER_HINTS:
        if any(k in mid for k in keywords):
            return tier
    return 3  # 默认标准档


def _supports_tool_calling(model_id: str) -> bool:
    """根据 model_id 关键词推断是否支持 function calling(旧启发,现仅作缺元数据时的兜底)。"""
    mid = (model_id or "").lower()
    return any(k in mid for k in _TOOL_CALLING_KEYWORDS)


def _model_declares_tools(model_id: str, meta: dict[str, Any] | None) -> bool:
    """auto 路由 tools 候选过滤的唯一判据(2026-12-16 立)。

    立因:原实现只查 `_supports_tool_calling` 的陈旧关键词表(glm-4 / claude-3 /
    llama-3.1 …),2026-12-16 实测 61 个网关模型里 38 个被误杀(含 claude-opus-5-5、
    glm-5.4、spark-x2.6、grok-4.7、doubao-seed、minimax-m4、step-5、nemotron 等,
    只因为名字不含旧代关键词);复杂任务升级到 premium_top 后又被 filter 丢掉,只能
    落进"放宽 function calling"退路。

    真相源取 default_models.json 条目自带的 `caps.supports_tools`(auto 候选池本身就
    是从这份 JSON 组装的 —— 同一份数据,不再另立第二张判定表);条目缺 caps 字段时
    才回退旧关键词启发。注意:这只是"纸面声明"层,运行期对 tool_calls 是否真吐出来
    的实证判据仍在 tool_capability.is_empirically_tool_capable(带 tools 的故障转移)。
    """
    caps = (meta or {}).get("caps")
    if isinstance(caps, dict):
        declared = caps.get("supports_tools")
        if isinstance(declared, bool):
            return declared
    return _supports_tool_calling(model_id)


def _model_declares_vision(model_id: str, meta: dict[str, Any] | None) -> bool:
    """auto 路由图片请求的视觉能力判据(与 model_router._to_capability 同源口径)。

    优先用上游派生的 `capabilities.vision`,其次 `caps.supports_vision`,最后
    `category == "vision"`;缺元数据返回 False。不再按模型名猜:图片请求选中纯文本
    模型时,上游会丢掉图片并回一句"请发图片",表面成功但看屏摘要为空。
    """
    if not isinstance(meta, dict):
        return False
    capabilities = meta.get("capabilities")
    if isinstance(capabilities, dict):
        derived = capabilities.get("vision")
        if isinstance(derived, bool):
            return derived
    caps = meta.get("caps")
    if isinstance(caps, dict):
        declared = caps.get("supports_vision")
        if isinstance(declared, bool):
            return declared
    return str(meta.get("category") or "") == "vision"


def _messages_have_images(messages: list[dict[str, Any]] | None) -> bool:
    """判断消息里是否含 OpenAI/Anthropic 风格的图片块。"""
    for message in messages or []:
        if not isinstance(message, dict):
            continue
        content = message.get("content")
        if not isinstance(content, list):
            continue
        for part in content:
            if not isinstance(part, dict):
                continue
            part_type = str(part.get("type") or "").lower()
            if part_type in ("image", "image_url", "input_image"):
                return True
            if part.get("image_url"):
                return True
    return False



# ============================================================================
# D16:成本感知智能路由接线(2026-09-25 立)
# ----------------------------------------------------------------------------
# `app/services/model_router.py` 早已具备 assess_complexity / route / route_live /
# from_catalog / budget_usd 五块能力,但生产链只调了 assess_complexity ⇒
# "选哪个模型"仍走静态优先级,成本感知与预算降级对用户不可达。以下三个入口把
# route_live()/from_catalog() 接进 `_resolve_auto_model` 的候选池收口处。
#
# 安全前提(不可放宽):路由器**只能在网关已经过滤过的候选池里重排**,不得引入
# 池外模型 —— from_catalog 在过滤后为空时会兜底回 DEFAULT_MODELS(gpt-4o 等本部署
# 明确不可用的模型,见 _AUTO_ROUTE_EXCLUDED 注释),所以决策结果必须回查池成员,
# 不在池内即维持既有顺序。路由层任何异常同样只维持既有结果:一次路由失败绝不
# 能变成一次用户请求失败。
# ============================================================================

def _model_router_wiring_enabled() -> bool:
    """成本感知路由接线开关(D16)。

    默认 on:实测本部署默认目录/凭据状态下,路由器给出的首选与接线前
    `candidates[0]`(运维预设 settings.litellm_model)**逐字相同**(由
    tests/test_model_router_wiring.py::test_real_catalog_path_consumed_and_safe 钉住),
    所以默认启用不构成行为回退;真正的差异只在目录带上真实价格后才会显现。
    设为 off/0/false/no 即逐字回到接线前的选择顺序(应急回退通道,无需改码)。
    """
    return os.environ.get("LLM_MODEL_ROUTER_WIRING_ENABLED", "true").strip().lower() in (
        "on", "1", "true", "yes",
    )


def _auto_route_budget_usd_from_env() -> float | None:
    """本轮 auto 路由的花费上限(美元),来自 LLM_AUTO_ROUTE_BUDGET_USD。

    未设 / 非数 / 非正 ⇒ None(不施加预算降级,行为与未加该参数前一致)。
    """
    raw = os.environ.get("LLM_AUTO_ROUTE_BUDGET_USD", "").strip()
    if not raw:
        return None
    try:
        value = float(raw)
    except ValueError:
        logger.warning("[auto-route] LLM_AUTO_ROUTE_BUDGET_USD=%r 无法解析,忽略预算降级", raw)
        return None
    return value if value > 0 else None


def _apply_cost_aware_routing(
    candidates: list[str],
    models_by_id: dict[str, dict[str, Any]],
    prompt_text: str,
    *,
    has_tools: bool,
    budget_usd: float | None,
) -> list[str]:
    """用 ModelRouter 对**已有候选池**做成本感知重排,返回新的候选顺序。

    - 入参 `candidates` 即接线前网关已经过可用性/LOCAL/预设过滤的有序候选;
      本函数只会重排它,绝不新增、绝不删除 ⇒ 决策不可能指向池外(不可调用)的模型。
    - `budget_usd` 给出时走 `route(budget_usd=...)`(预算降级会把选择往下截,
      并在全部超预算时落到最便宜档 + `budget_exceeded=True`,据实 warn);
      未给出时走语义化的实时入口 `route_live()`。
    - 开关关闭 / 候选不足 2 / 目录取不到 / 决策模型不在池内 / 任何异常
      ⇒ 原样返回入参列表(降级不阻塞)。
    """
    original = list(candidates)
    if len(original) < 2 or not _model_router_wiring_enabled():
        return original
    try:
        from ..services.model_router import ModelRouter

        pool = [models_by_id[mid] for mid in original if mid in models_by_id]
        if len(pool) < 2:
            return original
        token_count = max(0, len(prompt_text) // 4)
        router = ModelRouter.from_catalog(models=pool)
        kwargs: dict[str, Any] = {
            "prompt": prompt_text[:20000],  # 截断避免超大 prompt 评估开销(与 assess_complexity 同口径)
            "token_count": token_count,
            "has_tools": has_tools,
            "has_code": "```" in prompt_text,
        }
        if budget_usd is None:
            decision = router.route_live(**kwargs)
        else:
            decision = router.route(**kwargs, budget_usd=budget_usd)
        picked = decision.selected_model
        if picked not in set(original):
            # from_catalog 兜底会带回 DEFAULT_MODELS(本部署不可用),这里必须挡住
            logger.info(
                "[auto-route] 成本感知路由决策 %r 不在可用候选池内,维持既有顺序", picked
            )
            return original
        if decision.budget_exceeded:
            logger.warning(
                "[auto-route] 预算 $%g 已超且无更省可选,落到最便宜档 %r (est_cost=$%.6f)",
                budget_usd or 0.0, picked, decision.estimated_cost,
            )
        else:
            logger.info(
                "[auto-route] 成本感知路由 %r -> %r (complexity=%s, est_cost=$%.6f, "
                "budget=%s, reason=%s)",
                original[0], picked, decision.complexity.value, decision.estimated_cost,
                f"${budget_usd:g}" if budget_usd is not None else "none", decision.reason,
            )
        if picked == original[0]:
            return original
        return [picked] + [c for c in original if c != picked]
    except Exception as e:  # noqa: BLE001 - 路由失败绝不允许打穿到用户请求
        logger.warning("[auto-route] 成本感知路由失败,维持既有顺序(降级): %s", e)
        return original


async def _resolve_auto_model(
    has_tools: bool = False,
    messages: list[dict[str, Any]] | None = None,
    budget_usd: float | None = None,
) -> str:
    """跨厂商自动路由:从 model_availability 全量可用模型中选最优。

    选择策略(2026-08-06 立;第 2 条 2026-10-18 票85① 修订):
    1. 调用 model_availability.get_available_models() 拿全量可用模型(已过滤 DOWN provider)
    2. 优先 zero_cost / LOCAL(完全免费;LOCAL 仅限本地探针实证 available 者,
       unavailable/undetermined 仍排除)
    3. 按 tier 选最小可用档(0/1 → 3 → 10 → 30,逐步升级,避免一开始就烧高级模型)
    4. tool calling 场景(has_tools=True):在前 3 名候选中筛掉不支持 function calling 的
    5. D16(2026-09-25):对上面收口出的候选池再做一次**成本感知重排**
       (model_router.route_live()/route(budget_usd=)),只重排不扩池
    6. 全部失败:回退 settings.litellm_model(由运维预设,通常是稳定的 plan 套餐模型)

    `budget_usd` 缺省时取环境变量 LLM_AUTO_ROUTE_BUDGET_USD(未设即不施预算)。

    行为日志:返回前 logger.info 记录「auto → X」便于审计,生产环境可观测路由决策。
    """
    fallback = _auto_fallback_model()
    try:
        # 延迟导入避免循环(llm_gateway ↔ model_availability)
        from ..services.model_availability import model_availability
        from .provider_caps import get_provider_cap

        # 加载 default_models.json(保留完整条目:D16 起 model_router 需要
        # context_length / input_price / caps 等元数据做成本感知打分)
        default_file = Path(__file__).resolve().parent.parent / "data" / "default_models.json"
        all_models: list[dict[str, Any]] = []
        if default_file.exists():
            try:
                raw = json.loads(
                    await asyncio.to_thread(default_file.read_text, encoding="utf-8")
                )
                for m in raw.get("models", []):
                    if isinstance(m, dict) and m.get("id"):
                        all_models.append(m)
            except Exception as e:
                logger.warning("[auto-route] 读取 default_models.json 失败: %s", e)
        models_by_id: dict[str, dict[str, Any]] = {
            str(m["id"]): m for m in all_models if m.get("id")
        }

        # 票85①:LOCAL 模型从"整体排除"改为"探针实证 available 才进 auto 池"。
        # 先对候选里出现过的本地 provider 批量补探(带 TTL 缓存,通常 0 个真请求),
        # 过滤里只放行实证可用者;unavailable/undetermined 仍排除 —— 与 2026-08-06
        # 移除 LOCAL 的理由同源:auto 不选判不了的东西,失败的账单是用户付。
        from ..services.local_provider_health import local_provider_health as _local_health

        local_codes = sorted(
            {
                m["id"].split("/", 1)[0]
                for m in all_models
                if any(m["id"].startswith(p) for p in _LOCAL_PREFIXES)
            }
        )
        if local_codes:
            await _local_health.ensure_probed(local_codes)

        # 过滤:只保留 model_availability 判定为可用的;LOCAL 按 _local_auto_eligible 实证放行
        available = [
            m
            for m in all_models
            if model_availability.is_model_available(m["id"])
            and _local_auto_eligible(m["id"], _local_health)
        ]
        if not available:
            logger.info("[auto-route] 无可用模型,降级到 settings.litellm_model=%r", fallback)
            return fallback

        # 分桶 + 组装候选链(纯函数 _assemble_auto_candidates,票85② 提出便于单测)
        plan = _assemble_auto_candidates(
            available,
            edge_first_local=settings.edge_first_local,
            default_chain=_default_model_chain(),
        )
        candidates = plan.candidates
        if plan.local_pool:
            logger.info(
                "[auto-route] edge-first: %d 个实证可用本地模型排入候选最前 %s",
                len(plan.local_pool),
                plan.local_pool,
            )

        # L5-6(2026-08-12):任务复杂度感知路由——复杂/专家任务跳过免费与廉价模型,
        # 直接给高级模型(能力匹配),简单任务维持免费优先(成本优先)。
        # 评估失败/无高级模型时静默维持原候选(降级不阻塞)。
        prompt_text = ""
        if messages:
            for m in messages:
                if isinstance(m, dict) and isinstance(m.get("content"), str):
                    prompt_text += m["content"] + "\n"
        try:
            from ..services.model_router import TaskComplexity, model_router

            complexity = model_router.assess_complexity(
                prompt=prompt_text[:20000],  # 截断避免超大 prompt 评估开销
                token_count=max(0, len(prompt_text) // 4),
                has_tools=has_tools,
            )
            if complexity in (TaskComplexity.COMPLEX, TaskComplexity.EXPERT):
                if plan.premium_top:
                    candidates = [plan.premium_top]
                    logger.info(
                        "[auto-route] 任务复杂度=%s,路由升级到高级模型 %s",
                        complexity.value, candidates[0],
                    )
        except Exception as e:
            logger.debug("[auto-route] 复杂度评估失败,维持原路由(降级): %s", e)

        # tool calling 场景:筛掉不支持 function calling 的模型
        has_vision = _messages_have_images(messages)
        if has_tools and candidates:
            len(candidates)
            tool_candidates: list[str] = []
            for c in candidates:
                # 优先用 default_models.json 的 caps.supports_tools(与候选池同一份数据,
                # 2026-12-16:旧关键词表曾误杀 38/61 个现代模型),缺元数据才回退关键词;
                # 再调 provider_caps 二次确认(provider 级权威)
                if not _model_declares_tools(c, models_by_id.get(c)):
                    continue
                # 从 model id 推断 provider_code,查 cap
                provider_code = _model_to_provider_code(c)
                cap = get_provider_cap(provider_code)
                if cap.supports_tools:
                    tool_candidates.append(c)
            if tool_candidates:
                candidates = tool_candidates
            else:
                # 全部被过滤:放宽,不强制 function calling(池由组装器给出,票85②)
                logger.warning(
                    "[auto-route] tool calling 场景下无可用模型,放宽 function calling 限制"
                )
                candidates = plan.relaxed
                if not candidates:
                    return fallback

        # 图片请求:只允许视觉模型(2026-12-29 修)。此前把图片发给纯文本模型时,
        # 上游会静默丢掉图片并回"请发图片",看屏摘要为空却被当作回答成功;
        # 若复杂度/高级模型升级或候选池收口已把视觉模型挤掉,从可用池按视觉能力补回。
        if has_vision:
            vision_candidates = [
                c
                for c in candidates
                if _model_declares_vision(c, models_by_id.get(c))
            ]
            if not vision_candidates:
                vision_candidates = [
                    str(m["id"])
                    for m in available
                    if _model_declares_vision(str(m["id"]), m)
                ]
            if vision_candidates:
                candidates = vision_candidates
                logger.info(
                    "[auto-route] 图片请求筛选视觉模型: %s",
                    candidates[:5],
                )
            else:
                logger.warning(
                    "[auto-route] 图片请求无可用视觉模型,维持原候选(可能丢失图片)"
                )

        # D16(2026-09-25):成本感知智能路由 —— 对上一步收口出的候选池做重排
        # (model_router.route_live()/route(budget_usd=))。只重排不扩池,
        # 失败/决策模型不在池内一律维持既有顺序,绝不让一次路由失败变成请求失败。
        if budget_usd is None:
            budget_usd = _auto_route_budget_usd_from_env()
        candidates = _apply_cost_aware_routing(
            candidates,
            models_by_id,
            prompt_text,
            has_tools=has_tools,
            budget_usd=budget_usd,
        )

        chosen = candidates[0] if candidates else fallback
        # 日志只打印当下真取得到的量:三个分桶池(free/cheap/premium)在票85② 重构后
        # 已收进 plan(纯函数内部局部变量),此处不再引用它们 —— 引用不存在的局部名会
        # NameError 被外层 except 吞成"自动路由失败",使每次成功路由都降级到 fallback。
        logger.info(
            "[auto-route] auto → %r (candidates=%d, relaxed=%d, premium_present=%s, has_tools=%s)",
            chosen, len(candidates), len(plan.relaxed),
            bool(plan.premium_top), has_tools,
        )
        return chosen
    except Exception as e:
        logger.warning("[auto-route] 自动路由失败,降级到 fallback=%r: %s", fallback, e)
        return fallback


# 免费/试用 credits provider 的 endpoint 解析表(2026-08-01 立,P0 Phase A H2)。
# 替代旧硬编码 nvidia/cloudflare 前缀条件判断,新增 provider 只需加 entry。
# prefix → (provider_code, default_api_base, require_full_api_base, strip_prefix)
# - require_full_api_base=True:api_base 必须配置完整 URL(如 Cloudflare 含 account_id)
# - strip_prefix=True:real_model 去掉前缀(cloudflare/x → x);False:保留原样(@cf/x → @cf/x)
_FREE_PROVIDER_ENDPOINT_RESOLVERS: dict[str, tuple[str, str | None, bool, bool]] = {
    "cloudflare/": ("cloudflare", None, True, True),
    "@cf/": ("cloudflare", None, True, False),
    "nvidia/": ("nvidia", "https://integrate.api.nvidia.com/v1", False, True),
    "github/": ("github", "https://models.inference.ai.azure.com", False, True),
    "vercel/": ("vercel", "https://ai-gateway.vercel.sh/v1", False, True),
    "opencode/": ("opencode", "https://opencode.ai/zen/v1", False, True),
    "modal/": ("modal", "https://modal.com/v1", False, True),
    "inferencenet/": ("inference_net", "https://api.inference.net/v1", False, True),
    "nlpcloud/": ("nlp_cloud", "https://api.nlpcloud.io/v1", False, True),
    "scaleway/": ("scaleway", "https://api.scaleway.ai/ai-platform/v1", False, True),
    "alibaba-intl/": ("alibaba_intl", "https://bailian-intl.alibabacloud.com/compatible-mode/v1", False, True),
    # 2026-09-18:HF Victor 免费公共端点(Qwen3.8-Flash-Next),免 key("none"),端点生命周期短(可能 paused)
    "hf-qwen/": ("hf_qwen", "https://pnywsahxhac1qjbo.us-east-2.aws.endpoints.huggingface.cloud/v1", False, True),
}


_PLACEHOLDER_MIN_KEY_LEN = 16
_PLACEHOLDER_KEY_PATTERNS = (
    "placeholder",
    "your-key",
    "your_key",
    "yourkey",
    "sk-place",
    "change-me",
    "changeme",
    "replace-me",
    "replace_me",
    "example",
    "dummy",
    "todo",
    "xxxx",
    "<",
    ">",
)


def mask_api_key(api_key: str | None) -> str:
    """只暴露前 4 位 + 长度,禁止把 key 本体写进日志。"""
    if not api_key:
        return "<empty>"
    return f"{api_key[:4]}…(len={len(api_key)})"


def placeholder_key_reason(api_key: str | None) -> str | None:
    """识别占位符/伪 key;返回原因串,None 表示看起来像真 key。

    fail-closed:识别过程出任何异常都按"占位符"处理(视为未配置),
    绝不因为识别失败而把假 key 当成真的打去上游换一个 401。
    """
    try:
        if not isinstance(api_key, str):
            return "not_string"
        key = api_key.strip()
        if not key:
            return "empty"
        if len(key) < _PLACEHOLDER_MIN_KEY_LEN:
            return f"too_short(len={len(key)})"
        lowered = key.lower()
        for pattern in _PLACEHOLDER_KEY_PATTERNS:
            if pattern in lowered:
                return f"pattern:{pattern}"
        return None
    except Exception as e:  # noqa: BLE001 - fail-closed 兜底
        return f"detect_error:{type(e).__name__}"


async def _paid_model_allowed_for_resolve(provider_code: str, model: str) -> bool:
    """付费通道授权门适配点(独立函数便于单元测试整体替换)。"""
    from .paid_channel_policy import is_paid_model_allowed

    return await is_paid_model_allowed(provider_code, model)


async def _resolve_from_db(
    model: str,
    owner_uuid: str | None = None,
    *,
    owner_only: bool = False,
) -> tuple[str | None, str | None, str | None, int | None] | None:
    """从 ai_model_config 表查询配置,返回 (api_key, api_base, litellm_model, config_id) 或 None。

    优先 owner_uuid 匹配的用户私有配置,兜底 owner_uuid IS NULL 的全局配置。
    owner_only=True 时只查用户私有配置,不回落平台全局配置(付费通道授权门用)。
    config_id = 命中的那一行 ai_model_config.id(bigint),供 llm_call_logs.config_id
    落库使用(2026-10-23 立,"这次调用用的是哪条 provider 配置"可回溯);
    读的是同一行同一次查询,不另开一条 SQL,取不到就是 None。
    """
    provider_code = await _resolve_provider_code(model) or "openai"
    try:
        pool = await _get_pool()
        async with pool.acquire() as conn:
            if owner_uuid and owner_only:
                row = await conn.fetchrow(
                    """SELECT id, api_key_enc, base_url, api_format
                       FROM ai_model_config
                       WHERE enabled = true AND provider_code = $1
                         AND owner_uuid = $2
                       ORDER BY sort_order ASC, id ASC
                       LIMIT 1""",
                    provider_code,
                    owner_uuid,
                )
            elif owner_uuid:
                row = await conn.fetchrow(
                    """SELECT id, api_key_enc, base_url, api_format
                       FROM ai_model_config
                       WHERE enabled = true AND provider_code = $1
                         AND (owner_uuid IS NULL OR owner_uuid = $2)
                       ORDER BY owner_uuid DESC NULLS LAST, sort_order ASC, id ASC
                       LIMIT 1""",
                    provider_code,
                    owner_uuid,
                )
            else:
                row = await conn.fetchrow(
                    """SELECT id, api_key_enc, base_url, api_format
                       FROM ai_model_config
                       WHERE enabled = true AND provider_code = $1 AND owner_uuid IS NULL
                       ORDER BY sort_order ASC, id ASC
                       LIMIT 1""",
                    provider_code,
                )
        if not row:
            return None
        # 命中的配置行 id:llm_call_logs.config_id 的唯一实证来源(同一行同一次查询)。
        # bool 是 int 的子类,必须显式排除;非正数/非整数一律 None(宁缺毋假)。
        raw_config_id = row["id"]
        config_id: int | None = (
            raw_config_id
            if isinstance(raw_config_id, int)
            and not isinstance(raw_config_id, bool)
            and raw_config_id > 0
            else None
        )
        # 带上 provider_code:坏密文会被读到很多次,日志不带名字等于没人知道是哪一家坏了
        api_key = _decrypt_api_key(row["api_key_enc"], provider_code)
        if not api_key:
            return None
        # H7(Phase D):占位符 key 不覆盖 .env
        # 解密后的 api_key 若为占位符(以 '<' 开头 / 含 placeholder / sk-place... / 明显过短 / 空)
        # 一律视为**未配置**,返回 None 让调用方按既有优先级回落(号池 → .env 真 key)。
        # 回落链留痕:记下是哪一家、哪一把 key 因为占位符被跳过(只打前 4 位 + 长度)。
        placeholder_reason = placeholder_key_reason(api_key)
        if placeholder_reason:
            logger.warning(
                "[key-fallback] provider=%s 的库内 api_key 是占位符(reason=%s, key=%s) => 视为未配置,回落 env/号池",
                provider_code,
                placeholder_reason,
                mask_api_key(api_key),
            )
            return None
        base_url = row["base_url"] or None
        api_format = row["api_format"] or "openai_chat"
        real_model = model.split("/", 1)[1] if "/" in model else model
        if api_format == "anthropic_messages":
            litellm_model = model if "/" in model else f"anthropic/{model}"
        elif provider_code == "openrouter":
            # P0-5m(2026-07-30):OpenRouter 需要走 LiteLLM 原生 openrouter/ 路由,
            # 不能转成 openai/(否则 LiteLLM 走 OpenAI 路由不传 Auth header)。
            # 归属改由 DB 实证后,模型串可能只是 'qwen/qwen3-max'(库里存的路径形态),
            # 此时必须补上 openrouter/ 才能被 LiteLLM 认出来。
            litellm_model = model if model.lower().startswith("openrouter/") else f"openrouter/{model}"
        else:
            litellm_model = f"openai/{real_model}"
        return api_key, base_url, litellm_model, config_id
    except Exception as e:
        logger.warning("从 ai_model_config 查询失败(provider=%s): %s", provider_code, e)
        return None


def trim_messages(
    messages: list[dict[str, Any]],
    window: int | None = None,
) -> list[dict[str, Any]]:
    """Sliding window 修剪消息列表,防止长对话超出上下文窗口。

    规则:
    1. 始终保留 system 消息(可能有多条,顺序不变)
    2. 保留最后 N 轮 user/assistant 配对(一轮 = 1 user + 1 assistant)
    3. 若最后一条是 user/tool(等待回复的当前输入),始终保留

    Args:
        messages: 原始消息列表。
        window: 保留轮数,None 时用 settings.chat_history_window(默认 6)。

    Returns:
        修剪后的消息列表。
    """
    n = window if window is not None else settings.chat_history_window
    if n <= 0 or len(messages) <= 1:
        return list(messages)

    system_msgs: list[dict[str, Any]] = []
    turn_msgs: list[dict[str, Any]] = []
    for m in messages:
        role = m.get("role")
        if role == "system":
            system_msgs.append(m)
        else:
            turn_msgs.append(m)

    if not turn_msgs:
        return list(messages)

    # 保留最后 N*2 条 turn(user/assistant/tool),确保配对完整
    max_keep = n * 2
    last_msg_role = turn_msgs[-1].get("role")
    is_current_input = last_msg_role in ("user", "tool")

    if len(turn_msgs) <= max_keep + (1 if is_current_input else 0):
        trimmed_turns = turn_msgs
    else:
        if is_current_input:
            current = turn_msgs[-1]
            history = turn_msgs[-max_keep - 1 : -1]
            trimmed_turns = history + [current]
        else:
            trimmed_turns = turn_msgs[-max_keep:]

    return system_msgs + trimmed_turns


_VALID_ROLES = {"system", "user", "assistant"}

# AIS-002:原生适配器 done 事件里表示"上游异常结束/内容被拦截"的 finishReason
# (openai 的 content_filter、gemini 的 SAFETY/… )。length/MAX_TOKENS 属截断提示
# (G-425 只透传给端上判断),不在此列,避免把正常截断流整体判失败。
_NATIVE_ERROR_FINISH_REASONS = frozenset({
    "error",
    "failed",
    "content_filter",
    "safety",
    "recitation",
    "blocklist",
    "prohibited_content",
    "spii",
})

# AIS-009:Gemini 原生 usageMetadata 的 camelCase 键。原生路径的 usage 需要归一后
# 才能被下游(usage 帧/试用额度/记账)按 snake_case 消费;仅当出现这些键时替换
# 下发 usage,纯 snake_case 帧原样透传(不追加归一键,行为零变化)。
_GEMINI_NATIVE_USAGE_KEYS = frozenset({
    "promptTokenCount",
    "candidatesTokenCount",
    "cachedContentTokenCount",
    "totalTokenCount",
})


def _normalize_agent_tool_calls(tool_calls: Any) -> Any:
    """把 agent loop 自定义 tool_calls 形态 {id,name,args} 转成 OpenAI 原生形态。

    OpenAI 原生: [{id, type:"function", function:{name, arguments: JSON字符串}}]
    AgentLoopV2 自定义: [{id, name, args: dict}](消息累积与旧 checkpoint 的存储形态)

    已是 OpenAI 形态(含 "function" 键)或无法识别的项原样返回,交由下游处理。
    """
    if not isinstance(tool_calls, list):
        return tool_calls
    out: list[dict[str, Any]] = []
    for tc in tool_calls:
        if not isinstance(tc, dict):
            out.append(tc)
            continue
        if "function" in tc:
            out.append(tc)
            continue
        name = tc.get("name")
        if not isinstance(name, str) or not name:
            out.append(tc)
            continue
        args = tc.get("args")
        if isinstance(args, str):
            arguments = args
        elif args is not None:
            try:
                arguments = json.dumps(args, ensure_ascii=False)
            except (TypeError, ValueError):
                arguments = "{}"
        else:
            arguments = "{}"
        out.append({
            "id": tc.get("id", ""),
            "type": "function",
            "function": {"name": name, "arguments": arguments},
        })
    return out


def _is_agent_loop_messages(messages: list[dict[str, Any]]) -> bool:
    """判定是否 agent loop 内部消息流(tool role 或自定义 assistant.tool_calls)。

    tool role 只由 AgentLoopV2 累积产生(chat API 入口无 tool role);自定义
    {id,name,args} 形态的 assistant.tool_calls 也只出现在 AgentLoopV2 消息累积
    与旧 checkpoint。命中时 complete() 走 agent 专用修复路径(保留 tool role +
    归一化 tool_calls),否则走原 repair_messages(过滤 tool role,兼容 chat API)。
    """
    for m in messages:
        if not isinstance(m, dict):
            continue
        if m.get("role") == "tool":
            return True
        if m.get("role") == "assistant":
            tcs = m.get("tool_calls")
            if isinstance(tcs, list) and tcs:
                first = tcs[0]
                if isinstance(first, dict) and "function" not in first:
                    return True
    return False


def _repair_agent_loop_messages(
    messages: list[dict[str, Any]],
) -> tuple[list[dict[str, Any]], int]:
    """agent loop 消息流专用修复:保留 tool role 与消息次序,归一化 tool_calls 形态。

    与 repair_messages(面向 chat API)的关键差异:
    - 不按 _VALID_ROLES 过滤:tool role 必须保留,否则第 2 轮起工具结果到不了 LLM;
    - 不去重连续相同 role:并行工具结果是连续多条 tool 消息且各自带 tool_call_id,
      合并会打乱 tool_call_id ↔ assistant.tool_calls 的对应关系;
    - 不重排首尾:agent loop 自建消息序,user 开头 / tool 结尾均合法;
    - 空 content 只清 system/user(结构性垃圾),assistant 可能只带 tool_calls
      (content 为空但必须保留以维持 tool_call 配对),tool 消息全部保留。

    Returns:
        (repaired, repair_count) — repair_count≈修复/丢弃动作数。
    """
    cleaned: list[dict[str, Any]] = []
    for m in messages:
        if not isinstance(m, dict):
            continue  # 非 dict 结构性垃圾,丢弃(与 repair_messages 同策略)
        role = m.get("role")
        if role not in ("system", "user", "assistant", "tool"):
            continue
        if role in ("system", "user"):
            content = m.get("content")
            # 2026-11-21 补刀:user 可以是**多模态 list**(openai vision 形态:
            # [{"type":"text"},{"type":"image_url"}])—— 早先只认 str 会把整条图片
            # 用户消息当"空 content"丢弃,read_image 之后图片根本到不了 LLM。
            if isinstance(content, str):
                if content.strip() == "":
                    continue
            elif isinstance(content, list):
                if not content:
                    continue
            else:
                continue
        out = dict(m)
        if role == "assistant" and out.get("tool_calls"):
            out["tool_calls"] = _normalize_agent_tool_calls(out["tool_calls"])
        cleaned.append(out)
    return cleaned, len(messages) - len(cleaned)


def repair_messages(
    messages: list[dict[str, Any]], keep_trailing_user: bool = False
) -> tuple[list[dict[str, Any]], int, list[str]]:
    """修复 messages 数组结构异常(P38 跨端同步,与 @ihui/types/message-repair 同源)。

    防御性兜底:在 trim_messages 之前调用,处理来自 API 的 messages 数组结构异常,
    避免 LLM 400 错误。注意:本函数过滤 tool role(tool role 只在 agent_loop 内部用,
    不应出现在 API 入口)。

    修复规则:
      1. 过滤非法 role(只保留 system/user/assistant)
      2. 过滤空 content(空字符串/纯空白)
      3. 去重连续相同 role(合并 content,用 \\n\\n 连接)
      4. 确保首条是 system 或 user(丢弃开头的 assistant)
      5. 移除末尾无响应的 user 消息(前面有 assistant 响应时才移除,首轮 user 保留)
         ⚠️ LLM 请求链路必须传 keep_trailing_user=True:末尾 user 是"当前正在发送的
         输入"而非 interjection 残留,移除会导致模型只看到旧上下文、回复旧内容。

    Args:
        messages: 待修复的消息数组。
        keep_trailing_user: 保留末尾的 user 消息(跳过 Rule 5)。LLM 请求链路必须为 True。

    Returns:
        (repaired, removed, reasons) 三元组。
    """
    reasons: list[str] = []
    removed = 0

    # Rule 1+2:过滤非法 role + 空 content
    cleaned: list[dict[str, Any]] = []
    for m in messages:
        if not isinstance(m, dict):
            removed += 1
            continue
        role = m.get("role")
        if role not in _VALID_ROLES:
            reasons.append(f"移除非法 role: {role}")
            removed += 1
            continue
        content = m.get("content")
        # 2026-11-21:多模态 user 的 content 是 list([{"type":"text"},{"type":"image_url"}])
        # —— 只认 str 会把它当空 content 删掉,图片消息在 chat API 入口整条消失。
        if isinstance(content, str):
            if content.strip() == "":
                reasons.append(f"移除空 content(role={role})")
                removed += 1
                continue
        elif isinstance(content, list):
            if not content:
                reasons.append(f"移除空 content(role={role})")
                removed += 1
                continue
        else:
            reasons.append(f"移除空 content(role={role})")
            removed += 1
            continue
        cleaned.append(dict(m))

    # Rule 3:去重连续相同 role(合并 content)
    deduped: list[dict[str, Any]] = []
    for m in cleaned:
        if (
            deduped
            and deduped[-1].get("role") == m.get("role")
            # 2026-11-21:只在两侧都是字符串时才合并;多模态 list 合并会把
            # 文本与 image_url 拼成脏值(且丢掉视觉段),必须原样分成两条。
            and isinstance(deduped[-1].get("content"), str)
            and isinstance(m.get("content"), str)
        ):
            reasons.append(f"合并连续 {m.get('role')} 消息")
            deduped[-1]["content"] = f"{deduped[-1].get('content', '')}\n\n{m.get('content', '')}"
        else:
            deduped.append(m)
    cleaned = deduped

    # Rule 4:确保首条是 system 或 user(丢弃开头的 assistant)
    while cleaned and cleaned[0].get("role") == "assistant":
        reasons.append("移除开头的 assistant 消息(无前置 user)")
        cleaned.pop(0)
        removed += 1

    # Rule 5:移除末尾无响应的 user 消息(前面有 assistant 响应时才移除,首轮 user 保留)
    # LLM 请求链路必须传 keep_trailing_user=True,否则当前输入会被误删
    if not keep_trailing_user and cleaned and cleaned[-1].get("role") == "user":
        has_assistant = any(m.get("role") == "assistant" for m in cleaned)
        if has_assistant:
            reasons.append("移除末尾无 assistant 响应的 user 消息(可能是 interjection 残留)")
            cleaned.pop()
            removed += 1

    return cleaned, removed, reasons


# ============================================================================
# P3-3 OpenRouter 403 代理 + failover 辅助函数(2026-07-30 立)
# ============================================================================


def _is_openrouter_403_error(model: str, error: Exception) -> bool:
    """检测是否为 OpenRouter 403 错误(可 failover 到 agnes)。

    OpenRouter 对国内 IP / 非浏览器 UA 常返回 403 Forbidden(Cloudflare WAF),
    本函数从错误类型 + 错误消息双维度判断是否为可 failover 的 403 错误。

    Args:
        model: 模型名(需以 openrouter/ 开头才考虑 failover)。
        error: LiteLLM 抛出的异常。

    Returns:
        True 表示是 OpenRouter 403 错误,可 failover 到 agnes。
    """
    if not model.lower().startswith("openrouter/"):
        return False
    err_msg = str(error).lower()
    # 错误消息特征:含 "403" / "forbidden" / "access denied"
    if "403" in err_msg or "forbidden" in err_msg or "access denied" in err_msg:
        return True
    # LiteLLM 异常类型特征:AuthenticationError / PermissionDeniedError
    err_type = type(error).__name__.lower()
    return bool("auth" in err_type or "forbidden" in err_type or "permission" in err_type)


def _failover_openrouter_to_agnes(model: str) -> str | None:
    """将 openrouter/<model> 转换为 agnes/<model>(用于 403 failover)。

    Args:
        model: 原始模型名(如 openrouter/llama-3.3-70b)。

    Returns:
        agnes/ 前缀的模型名(如 agnes/llama-3.3-70b),或 None(无法转换)。
    """
    if not model.lower().startswith("openrouter/"):
        return None
    real_model = model.split("/", 1)[1] if "/" in model else model
    return f"agnes/{real_model}"


# OpenRouter 专用代理锁(2026-08-01 P0 修复):
# 防止并发 OpenRouter 请求通过 os.environ 互相干扰 + 泄漏代理设置给非 OpenRouter 请求。
# asyncio.Lock 串行化 env var 的 set/restore,确保同一时刻只有一个 OpenRouter 请求持有代理。
_openrouter_proxy_lock = asyncio.Lock()


@asynccontextmanager
async def _openrouter_proxy_context(model: str) -> AsyncIteratorType[None]:
    """临时为 OpenRouter 请求设置专用代理(P3-3,2026-08-01 P0 并发修复)。

    LiteLLM 底层 httpx 读取 HTTPS_PROXY / HTTP_PROXY env var,
    本函数在 openrouter/ 前缀调用期间临时设置 settings.openrouter_proxy_url,
    调用结束后恢复原值。仅对 openrouter/ 前缀模型生效,其他模型直接 yield。

    并发安全:asyncio.Lock 串行化 env var 修改,防止并发 OpenRouter 请求互相覆盖
    saved_https/saved_http 导致代理永久泄漏给非 OpenRouter 请求。

    Args:
        model: 模型名(仅 openrouter/ 前缀触发代理设置)。

    Yields:
        None(上下文管理器无返回值)。
    """
    if not model.lower().startswith("openrouter/"):
        yield
        return
    proxy_url = settings.openrouter_proxy_url.strip()
    if not proxy_url:
        yield
        return
    if _loopback_proxy_unreachable(proxy_url):
        if proxy_url not in _WARNED_DEAD_PROXIES:
            _WARNED_DEAD_PROXIES.add(proxy_url)
            logger.warning("OpenRouter 专用代理不可达(%s)，本次跳过代理直接出网", proxy_url)
        yield
        return
    # 串行化:同一时刻只有一个 OpenRouter 请求持有代理 env var
    async with _openrouter_proxy_lock:
        # 保存原值(可能为 None,即未设置)
        saved_https = os.environ.get("HTTPS_PROXY")
        saved_http = os.environ.get("HTTP_PROXY")
        try:
            os.environ["HTTPS_PROXY"] = proxy_url
            os.environ["HTTP_PROXY"] = proxy_url
            logger.debug("OpenRouter 专用代理已设置: %s", proxy_url)
            yield
        finally:
            # 恢复原值(原值可能为 None → pop 掉;原值非 None → 还原)
            if saved_https is not None:
                os.environ["HTTPS_PROXY"] = saved_https
            else:
                os.environ.pop("HTTPS_PROXY", None)
            if saved_http is not None:
                os.environ["HTTP_PROXY"] = saved_http
            else:
                os.environ.pop("HTTP_PROXY", None)


# ============================================================================
# stub 判定(第二层)厂商 env key 单一来源(2026-08-31 立)
# ============================================================================
# LLMGateway._is_stub_mode 的 os.environ 层与 tests/conftest.py 环境隔离共用此列表。
# 此前 conftest 维护一份副本,漏 CLOUDFLARE_API_TOKEN / NVIDIA_API_KEY /
# OPENCODE_ZEN_KEY / GITHUB_TOKEN 等免费 provider key → .env 含这些 key 时
# conftest 未清空 → stub 测试被误判非 stub(pre-flight 422)而批量失败。
# 新增厂商 key 只改这里,禁止在别处复制列表。
VENDOR_ENV_KEYS: list[str] = [
    # 国际原厂
    "OPENAI_API_KEY", "ANTHROPIC_API_KEY", "GROQ_API_KEY", "GEMINI_API_KEY",
    "OPENROUTER_API_KEY", "COHERE_API_KEY", "MISTRAL_API_KEY", "XAI_API_KEY",
    "PERPLEXITY_API_KEY", "DEEPSEEK_API_KEY", "TOGETHERAI_API_KEY",
    "HUGGINGFACE_API_KEY", "REPLICATE_API_KEY", "AI21_API_KEY",
    "FIREWORKS_API_KEY", "WATSONX_API_KEY", "UPSTAGE_API_KEY",
    # 国内厂商
    "DASHSCOPE_API_KEY",  # 阿里通义
    "ZHIPUAI_API_KEY",  # 智谱
    "MOONSHOT_API_KEY",
    "BAIDU_API_KEY",  # 文心
    "YI_API_KEY",  # 零一万物
    "MINIMAX_API_KEY",  # MiniMax
    "SPARK_API_KEY",  # 讯飞星火
    "BAICHUAN_API_KEY",
    "HUNYUAN_API_KEY",  # 腾讯混元
    "STEPFUN_API_KEY",
    "AGNES_API_KEY",
    "DOUBAO_API_KEY",  # 字节豆包(火山方舟)
    "ARK_API_KEY",  # 火山方舟(即梦 Seedream/Seedance 图像视频)
    "ARK_ACCESS_KEY", "ARK_SECRET_KEY",  # 火山引擎视觉服务 V4 签名
    "KLING_ACCESS_KEY", "KLING_SECRET_KEY",  # 快手可灵(JWT AK/SK)
    # 云 / 聚合平台
    "AZURE_OPENAI_API_KEY", "AZURE_API_KEY",
    "AWS_ACCESS_KEY_ID", "AWS_BEDROCK_API_KEY",
    "VERTEX_API_KEY", "VERTEX_AI_API_KEY",
    "OLLAMA_API_BASE",  # 本地 ollama 不需 key,有 base 即激活
    "ANTHROPIC_VERTEX_API_KEY",
    # OpenAI 兼容聚合
    "NOVITA_API_KEY", "LAMBDA_API_KEY", "BASETEN_API_KEY",
    "CEREBRAS_API_KEY", "SAMBANOVA_API_KEY", "DEEPINFRA_API_KEY",
    "FRIENDLI_API_KEY", "ANYSCALE_API_KEY", "LEPTONAI_API_KEY",
    "PPIO_API_KEY", "SILICONCLOUD_API_KEY", "MODELSCOPE_API_KEY",
    "NEBIUS_API_KEY", "FEATHERLESS_API_KEY", "PARASAIL_API_KEY",
    "OPENWEBUI_API_KEY", "LMSTUDIO_API_KEY", "LLAMACPP_API_BASE",
    # 2026-07-22 接入:免费 / 试用 credits provider(参考 cheahjs/free-llm-api-resources)
    "CLOUDFLARE_API_TOKEN",  # Workers AI(需配合 CLOUDFLARE_ACCOUNT_ID)
    "NVIDIA_API_KEY",  # NIM
    "GITHUB_TOKEN",  # GitHub Models
    "VERCEL_AI_GATEWAY_KEY",  # Vercel AI Gateway
    "OPENCODE_ZEN_KEY",  # OpenCode Zen
    "MODAL_API_KEY",  # Modal
    "INFERENCE_NET_API_KEY",  # Inference.net
    "NLP_CLOUD_API_KEY",  # NLP Cloud
    "SCALEWAY_API_KEY",  # Scaleway
    "ALIBABA_INTL_API_KEY",  # Alibaba Cloud International Model Studio
    # 2026-07-24 接入:14 个免费 LLM provider 内化
    # CEREBRAS_API_KEY / MISTRAL_API_KEY / COHERE_API_KEY / HUGGINGFACE_API_KEY 已在上方存在,不重复加
    "ZAI_API_KEY",  # Z.ai / 智谱 OpenAI 兼容
    "KILO_API_BASE",  # Kilo Gateway(keyless,有 base 即激活)
    "POLLINATIONS_API_BASE",  # Pollinations(keyless)
    "LLM7_API_KEY",  # LLM7(可选 key)
    "OVH_API_BASE",  # OVH AI Endpoints(keyless)
    "AIHORDE_API_KEY",  # AI Horde(默认匿名 key)
    "REKA_API_KEY",  # Reka(每月免费 credit)
    "ROUTEWAY_API_KEY",  # Routeway(:free 后缀模型免费)
    "BAZAARLINK_API_KEY",  # BazaarLink(auto:free 路由)
    "AINATIVE_API_KEY",  # AINative Studio(每月 ~10M tokens 免费)
]


# ============================================================================
# 文本工具调用协议（2026-11-30 立）
# ----------------------------------------------------------------------------
# 豆包网页会话（doubao_web / doubao-web/...）不返回 OpenAI 原生 tool_calls。
# 但工具执行器、权限、账本都在本服务内，不需要模型原生 function calling 也能用：
# 把工具 schema 写进 system prompt，要求模型用固定标记输出 JSON；网关解析后
# 还原成 OpenAI tool_calls 形状交给 conversation_service 的工具循环执行，工具
# 结果再以 user 消息回灌。这样 doubao_web 也能跑总管四件套，代价是多一层文本
# 解析，复杂多步稳定性弱于原生 tool_calls，因此限制单轮调用数并严格校验工具名。
# 2026-12-11:号池族(/v1 只放行 system/user/assistant)全部并入文本协议桥。
# 此前只拦 doubao-web/qoder,而 raccoon/swiftapi/workbuddy 这些号池腿一旦落到
# 带 tools 的请求,模型只会把调用写进正文、系统不解析 ⇒ 零执行且被判"应调未调"。
# ihui_relay/ 覆盖 ihui_relay/raccoon/*、ihui_relay/qoder/* 与全部号池腿。
_TEXT_TOOL_PROTOCOL_MODEL_PREFIXES = (
    "doubao-web/",
    "qoder/",
    "ihui_relay/",
    "workbuddy/",
    "swiftapi/",
)
_TEXT_TOOL_CALL_OPEN = "[[TOOL_CALL]]"
_TEXT_TOOL_CALL_CLOSE = "[[/TOOL_CALL]]"
_TEXT_TOOL_CALL_MAX_PER_TURN = 8
# 2026-12-05:Trae/Qoder 后端原生用 XML 表达调用(见 _parse_text_tool_payload_text 的
# XML 分支)。尖括号按常量拼,避免源码里出现连续闭合标签形态。
_XML_OPEN_FN = "<" + "function="
_XML_OPEN_PARAM = "<" + "parameter="
_XML_CLOSE_FN = "<" + "/function>"
_XML_CLOSE_PARAM = "<" + "/parameter>"
# 2026-12-05:Trae/Qoder 后端模型报的工具名是 Claude Code 那一套(Bash/Glob/Read/Edit…),
# 不是我们的注册名。别名只在文本协议解析这一层生效 —— 原生 tool_calls 仍按我们的
# 名字严格校验(模型直接报我们的名字照样唯一可用),这里只是把它的方言翻译过来。
_CLAUDE_TOOL_ALIASES: dict[str, str] = {
    "Bash": "run_command",
    "Shell": "run_command",
    "Read": "read_file",
    "Write": "write_file",
    "Edit": "file_edit",
    "MultiEdit": "file_edit",
    "Grep": "search_codebase",
    "Glob": "search_codebase",
    "LS": "list_files",
    "List": "list_files",
    "TodoWrite": "todo_write",
    "TodoRead": "todo_read",
}
# 参数名也有方言:Claude Code 的 Read/Write 传 file_path,我们这两件统一用 path。
# file_edit 本身就是 file_path,天然对齐,故只需覆盖两件。
_CLAUDE_ARG_ALIASES: dict[str, dict[str, str]] = {
    "read_file": {"file_path": "path"},
    "write_file": {"file_path": "path"},
}
# 2026-12-11 实测(qoder/qmodel_latest 走文本桥):模型直接吐 Claude Code 的**裸标签**
#   <Read> <file_path>D:\...\README.md</file_path> <limit>1</limit> </Read>
# 它既不是 [[TOOL_CALL]] 也不是 <tool>/<invoke>,旧解析整段落进正文 ⇒ 模型明明调了、
# 宿主听不见。这里只认 _CLAUDE_TOOL_ALIASES 里的名字(Read/Write/Edit/Glob/…),
# 普通正文里的 <div>/<p> 不会被误吞;工具名再过一遍白名单才采纳。
_TEXT_TOOL_ALIAS_TAG_RE = re.compile(
    r"<(" + "|".join(re.escape(k) for k in _CLAUDE_TOOL_ALIASES) + r")\s*>(.*?)</\1>",
    re.DOTALL | re.IGNORECASE,
)
_ALIAS_PARAM_TAG_RE = re.compile(r"<([A-Za-z_][\w.\-]*)\s*>(.*?)</\1>", re.DOTALL)
# GLM/智谱 的文本工具调用方言(2026-12-15 实测 GLM-5.4 经网关返回):
#   <tool_call>workspace_agents<arg_key>action</arg_key><arg_value>create</arg_value>
#   <arg_key>name</arg_key><arg_value>数据助手</arg_value></tool_call>
# 与 `<tool_call>{json}</tool_call>` 不是同一种形态:工具名**裸写**在标签里,
# 参数是 <arg_key>/<arg_value> 成对出现。旧解析把这段当 payload 文本喂给
# `_parse_text_tool_payload_text`,它按 JSON 解必然失败 ⇒ 整块落进正文,
# 模型明明调了工具、宿主听不见,用户还会在气泡里看到原始 XML。
_GLM_TOOL_CALL_RE = re.compile(
    r"<tool_call>\s*([A-Za-z_][\w\-.]*)\s*"
    r"((?:<arg_key>.*?</arg_key>\s*<arg_value>.*?</arg_value>\s*)*)"
    r"</tool_call>",
    re.DOTALL | re.IGNORECASE,
)
_GLM_ARG_RE = re.compile(
    r"<arg_key>\s*(.*?)\s*</arg_key>\s*<arg_value>\s*(.*?)\s*</arg_value>",
    re.DOTALL | re.IGNORECASE,
)
# DeepSeek V3.2/V4 工具通道异常时把调用写进正文的 DSML 方言(2026-12-16 实测
# via-agent 的 fc-golden-047 正文泄漏原始标记,调用没被执行,最终答复污染):
# 包裹标签可能是 calls / tool_calls / function_calls,也可能直接吐 invoke 块。
# 标记含全角竖线 U+FF5C;用拼接构造,避免源码出现连续闭合标签形态。
_DSML_BAR = "\uff5cDSML\uff5c"
_DSML_OPEN = "<" + _DSML_BAR
_DSML_CLOSE = "</" + _DSML_BAR
_DSML_WRAPPER_TAG = r"(?:calls|tool_calls|function_calls)"
_DSML_WRAPPER_RE = re.compile(
    re.escape(_DSML_OPEN)
    + r"\s*"
    + _DSML_WRAPPER_TAG
    + r"\s*>(.*?)"
    + re.escape(_DSML_CLOSE)
    + r"\s*"
    + _DSML_WRAPPER_TAG
    + r"\s*>",
    re.DOTALL | re.IGNORECASE,
)
_DSML_INVOKE_RE = re.compile(
    re.escape(_DSML_OPEN)
    + r"\s*invoke\s+name=[\"']([^\"']+)[\"']\s*>(.*?)"
    + re.escape(_DSML_CLOSE)
    + r"\s*invoke\s*>",
    re.DOTALL | re.IGNORECASE,
)
_DSML_PARAM_RE = re.compile(
    re.escape(_DSML_OPEN)
    + r"\s*parameter\s+name=[\"']([^\"']+)[\"']"
    + r"(?:\s+string=[\"'](true|false)[\"'])?\s*>(.*?)"
    + re.escape(_DSML_CLOSE)
    + r"\s*parameter\s*>",
    re.DOTALL | re.IGNORECASE,
)
_DSML_STRAY_WRAPPER_RE = re.compile(
    r"(?im)^[ \t]*"
    + re.escape(_DSML_OPEN)
    + r"\s*"
    + _DSML_WRAPPER_TAG
    + r"\s*>[ \t]*\r?\n?"
)
_DSML_STRAY_WRAPPER_CLOSE_RE = re.compile(
    r"(?im)^[ \t]*"
    + re.escape(_DSML_CLOSE)
    + r"\s*"
    + _DSML_WRAPPER_TAG
    + r"\s*>[ \t]*\r?\n?"
)


def _normalize_dsml_markers(text: str) -> str:
    """把 DSML 标记的常见变体归一到标准形态(双杠/缺前杠/ASCII 管道)。"""
    out = text.replace("\uff5c\uff5cDSML\uff5c\uff5c", _DSML_BAR)
    flags = re.IGNORECASE
    out = re.sub(r"<\s*DSML\s*\uff5c", lambda _m: _DSML_OPEN, out, flags=flags)
    out = re.sub(r"</\s*DSML\s*\uff5c", lambda _m: _DSML_CLOSE, out, flags=flags)
    out = re.sub(r"<\s*\|\s*DSML\s*\|\s*", lambda _m: _DSML_OPEN, out, flags=flags)
    out = re.sub(r"</\s*\|\s*DSML\s*\|\s*", lambda _m: _DSML_CLOSE, out, flags=flags)
    return out


def _parse_dsml_invoke_body(
    body: str, raw_name: str, allowed_names: set[str]
) -> tuple[str, dict[str, Any]] | None:
    name = _CLAUDE_TOOL_ALIASES.get(raw_name.strip(), raw_name.strip())
    if not name or name not in allowed_names:
        return None
    args: dict[str, Any] = {}
    for pm in _DSML_PARAM_RE.finditer(body):
        key = (pm.group(1) or "").strip()
        if not key:
            continue
        as_json = (pm.group(2) or "").lower() == "false"
        raw = pm.group(3) or ""
        if as_json:
            try:
                args[key] = json.loads(raw)
            except (json.JSONDecodeError, ValueError):
                args[key] = raw
        else:
            args[key] = raw.strip()
    if not args and body.strip().startswith("{"):
        try:
            loaded = json.loads(body.strip())
        except (json.JSONDecodeError, ValueError):
            loaded = None
        if isinstance(loaded, dict):
            args = loaded
    return name, _normalize_text_tool_args(name, args)


def _parse_dsml_tool_blocks(
    text: str, allowed_names: set[str]
) -> tuple[list[tuple[int, int]], list[tuple[str, dict[str, Any]]]]:
    """解析 DSML 方言的工具块,返回 (待清理 spans, 调用列表)。"""
    spans: list[tuple[int, int]] = []
    out: list[tuple[str, dict[str, Any]]] = []
    for wm in _DSML_WRAPPER_RE.finditer(text):
        inner_calls = [
            parsed
            for im in _DSML_INVOKE_RE.finditer(wm.group(1) or "")
            if (parsed := _parse_dsml_invoke_body(im.group(2) or "", im.group(1) or "", allowed_names))
        ]
        if inner_calls:
            spans.append(wm.span())
            out.extend(inner_calls)
    for im in _DSML_INVOKE_RE.finditer(text):
        if any(start <= im.start() and im.end() <= end for start, end in spans):
            continue
        parsed = _parse_dsml_invoke_body(
            im.group(2) or "", im.group(1) or "", allowed_names
        )
        if parsed:
            spans.append(im.span())
            out.append(parsed)
    return spans, out
_TEXT_TOOL_BLOCK_PATTERNS = (
    # 2026-12-05:<tool_calls>/<tool_use> 外层必须先切出来,内层方言才有机会被
    # _parse_xml_tool_blocks 认领(否则整段落进正文,调用凭空消失)。
    re.compile(r"<tool_calls>(.*?)<" + "/tool_calls>", re.DOTALL | re.IGNORECASE),
    re.compile(r"<tool_use>(.*?)<" + "/tool_use>", re.DOTALL | re.IGNORECASE),
    re.compile(
        re.escape(_TEXT_TOOL_CALL_OPEN) + r"(.*?)" + re.escape(_TEXT_TOOL_CALL_CLOSE),
        re.DOTALL,
    ),
    # 2026-12-05 实测(search-deep-import 第 10 轮):模型用**同一个开标签收尾**
    #   [[TOOL_CALL]] {"name":"file_edit",...} [[TOOL_CALL]]
    # 不写 [[/TOOL_CALL]]。旧正则只认斜杠闭合 ⇒ 整块没被提取,模型明明定位对了、
    # 也把补丁写对了,却一次都没执行,最终 0 检查通过判 FAIL。
    # 闭合二选一:斜杠形态优先(上一条),非斜杠形态在这里兜住;payload 仍是
    # 两个标签之间那一段,提取后正文的清理走同一份 spans,不会留残标。
    re.compile(
        re.escape(_TEXT_TOOL_CALL_OPEN)
        + r"(.*?)(?:"
        + re.escape(_TEXT_TOOL_CALL_CLOSE)
        + r"|"
        + re.escape(_TEXT_TOOL_CALL_OPEN)
        + r")",
        re.DOTALL,
    ),
    re.compile(r"<tool_call>(.*?)</tool_call>", re.DOTALL | re.IGNORECASE),
    re.compile(r"```(?:tool_call|json)\s*(.*?)```", re.DOTALL | re.IGNORECASE),
    # 2026-11-30 实测:豆包会把标记写成 `TOOL_CALL` + 无语言代码块 + YAML 风格
    # （name: xxx / arguments: {...}）。这种块必须整段吃掉，不能把 TOOL_CALL 残留到正文。
    re.compile(
        r"\bTOOL_CALL\b[^\n]*\n\s*```[^\n]*\n(.*?)```",
        re.DOTALL | re.IGNORECASE,
    ),
    # 2026-11-30 深度内测:豆包还会省掉双方括号和代码块，直接写成
    #   TOOL_CALL
    #   name: master_memory
    #   arguments:
    #   {...}
    #   TOOL_CALL
    # 这类裸标签块必须能解析；否则模型会把工具调用原文当最终答复返回。
    re.compile(
        r"(?ims)^[ \t]*TOOL_CALL[ \t]*\r?\n(.*?)\r?\n[ \t]*TOOL_CALL[ \t]*(?=\r?\n|$)"
    ),
)
_TEXT_TOOL_FENCED_BLOCK_RE = re.compile(r"```[^\n]*\n(.*?)```", re.DOTALL)


def _is_text_tool_protocol_model(model: str | None) -> bool:
    return bool(model) and str(model).startswith(_TEXT_TOOL_PROTOCOL_MODEL_PREFIXES)


# ---- 号池腿的文本工具协议桥白名单(2026-12-16 立) ----
# 现场:裸名 `glm-5.4` 经本机号池反代(127.0.0.1:8802/v1),带 182 枚工具,13 条用例
# 里 10 条判词都是 `called=[] · 未调用任何工具` —— 号池 `/v1` 只放行
# system/user/assistant,工具定义在到达模型前就被剥掉,模型只能纯文本作答。
# 同族的 `ihui_relay/*` 早已走文本桥(_TEXT_TOOL_PROTOCOL_MODEL_PREFIXES),这里把
# 「已实证不透传 tools 的号池族」并入同一判据,让它们也走桥(把 schema 渲染进提示词,
# 再从未解析正文里把 tool_calls 还原出来)。
# 白名单必须可配:spark-x2.6 这类实测仍会返回 tool_calls 的号池模型**不得**进名单,
# 否则等于白白把原生工具调用降级成文本解析。
_POOL_TOOL_BRIDGE_ENV = "ACCOUNT_POOL_TOOL_BRIDGE_MODELS"
_POOL_TOOL_BRIDGE_DEFAULT = "glm-"


def _pool_tool_bridge_prefixes() -> tuple[str, ...]:
    raw = (os.environ.get(_POOL_TOOL_BRIDGE_ENV) or "").strip() or _POOL_TOOL_BRIDGE_DEFAULT
    return tuple(p.strip().lower() for p in raw.split(",") if p.strip())


def _should_text_bridge_tools(model: str | None) -> bool:
    """该模型带 tools 时是否必须走文本工具协议桥。"""
    if _is_text_tool_protocol_model(model):
        return True
    name = (model or "").strip().lower()
    if not name:
        return False
    return any(name.startswith(prefix) for prefix in _pool_tool_bridge_prefixes())


def _build_text_tool_protocol(tools: list[dict[str, Any]]) -> str:
    """把 OpenAI tools schema 压成提示词，要求模型用固定标记输出调用。

    2026-11-30 真实验证：豆包网页在只看到 read_file/write_file 两条业务工具时
    会稳定调用 write_file；一旦再被注入 get_tool_schema/read_tool_output/
    get_context_remaining 三条宿主辅助工具，它就会回答“没有可调用工具”并拒绝
    执行。辅助工具不是业务能力，文本协议已经把完整 schema 直接告诉了模型，
    这里必须过滤，避免帮助工具把真正的业务工具挤出模型注意力。
    """
    helper_names = {
        "get_tool_schema",
        "read_tool_output",
        "get_context_remaining",
    }
    specs: list[dict[str, Any]] = []
    for tool in tools:
        if not isinstance(tool, dict):
            continue
        fn = tool.get("function") if isinstance(tool.get("function"), dict) else tool
        name = str(fn.get("name") or "").strip()
        if not name or name in helper_names:
            continue
        specs.append(
            {
                "name": name,
                "description": str(fn.get("description") or "")[:500],
                "parameters": fn.get("parameters") or {"type": "object", "properties": {}},
            }
        )
    schema_text = json.dumps(specs, ensure_ascii=False, separators=(",", ":"))
    return (
        "## 工具调用协议（必须遵守）\n"
        "你可以使用以下工具（JSON Schema）：\n"
        f"{schema_text}\n\n"
        "这些工具已经由宿主挂载并可用；不要回答“工具不存在 / 未注册 / 当前环境不可用”，"
        "也不要用 execute_defer_tool、函数调用语法或 TOOL_CALL 代码块代替协议。\n"
        "需要调用工具时，不要用自然语言描述调用，也不要伪造工具结果；"
        "只输出下面这种标记块（一次可以输出多个）：\n"
        f'{_TEXT_TOOL_CALL_OPEN}{{"name":"工具名","arguments":{{...}}}}{_TEXT_TOOL_CALL_CLOSE}\n'
        "示例（原样照这个形状）：\n"
        f'{_TEXT_TOOL_CALL_OPEN}{{"name":"agent_ops","arguments":{{"action":"health"}}}}{_TEXT_TOOL_CALL_CLOSE}\n'
        "规则：\n"
        "1. name 必须是上面列出的工具名之一；arguments 必须是 JSON 对象。\n"
        "2. 不需要工具时，直接正常回答，不要输出标记块。\n"
        "3. 工具执行结果会以「[工具结果]」开头的用户消息回灌；拿到结果后直接给最终答复，"
        "不要重复调用已经成功的工具。\n"
        "4. 标记块必须严格使用双方括号 [[TOOL_CALL]] 和 [[/TOOL_CALL]]；"
        "不要省略闭合标记，不要把 name/arguments 写成 YAML 文本，也不要只输出裸 TOOL_CALL 行。\n"
        "5. 不要自己编造工具执行结果，也不要把标记块写进最终答复。\n"
        "6. 涉及实时或外部信息（今天/天气/新闻/股价/最新版本等）且清单含 "
        "search_web 或 web_search 时，必须调用它查证；不要凭记忆编造，"
        "更不要回答“没有联网工具/接口”。"
    )


def _text_tool_result_summary(name: str, content: str) -> str:
    """给文本协议的工具结果加一行可读摘要。

    2026-11-30 深度内测：模型拿到 memory_search 的嵌套 JSON 后，实际结果第一条
    已经命中，却在最终答复里说「未命中」。原始 JSON 对 doubao_web 来说信息密度
    太低，这里先把 ok/action/条数/前几条正文提炼出来，再附完整 JSON；不改变工具
    结果本身，也不替模型判断相关性。
    """
    try:
        payload = json.loads(content)
    except (json.JSONDecodeError, TypeError, ValueError):
        return ""
    if not isinstance(payload, dict):
        return ""

    bits: list[str] = []
    ok = payload.get("ok")
    if isinstance(ok, bool):
        bits.append("ok=true" if ok else "ok=false")
    action = payload.get("action")
    if isinstance(action, str) and action:
        bits.append(f"action={action}")
    error = payload.get("error")
    if isinstance(error, dict) and error.get("code"):
        bits.append(f"error={error.get('code')}")
    data = payload.get("data")
    if isinstance(data, dict):
        items = data.get("items")
        if isinstance(items, list):
            bits.append(f"items={len(items)}")
            if name == "master_memory" and action == "memory_search":
                shown: list[str] = []
                for index, item in enumerate(items[:5], start=1):
                    entry = item.get("entry") if isinstance(item, dict) else None
                    text = ""
                    if isinstance(entry, dict):
                        text = str(entry.get("content") or "")
                    elif isinstance(item, dict):
                        text = str(item.get("content") or "")
                    if not text:
                        continue
                    score = item.get("score") if isinstance(item, dict) else None
                    suffix = f"，score={score}" if score is not None else ""
                    shown.append(f"{index}.{text[:100]}{suffix}")
                if shown:
                    bits.append("命中：" + "；".join(shown))
        total = data.get("total")
        if isinstance(total, int):
            bits.append(f"total={total}")
        for key in ("runId", "run_id", "status", "id"):
            value = data.get(key)
            if isinstance(value, (str, int)) and value:
                bits.append(f"{key}={value}")
    if not bits:
        return ""
    return "摘要：" + "，".join(bits)


def _text_tool_messages(
    messages: list[dict[str, Any]], tools: list[dict[str, Any]]
) -> list[dict[str, Any]]:
    """把原生 tool_calls / tool role 消息改写成纯文本协议可吃的消息序列。"""
    converted: list[dict[str, Any]] = []
    for message in messages:
        if not isinstance(message, dict):
            continue
        role = str(message.get("role") or "")
        if role == "assistant" and message.get("tool_calls"):
            content = str(message.get("content") or "").strip()
            # 2026-12-16:历史里的 assistant(tool_calls) 必须回写成协议规定的
            # [[TOOL_CALL]] 标记块 —— 旧实现写人类占位「[已发起工具调用：…]」,
            # 模型照着历史模仿,把占位当纯正文吐出来(fc-golden-006 连续 45 次),
            # 解析器认不出 ⇒ 零调用、最终答复全是占位文本。
            blocks: list[str] = []
            for call in message.get("tool_calls") or []:
                fn = call.get("function") if isinstance(call, dict) else None
                name = str(fn.get("name") or "").strip() if isinstance(fn, dict) else ""
                if not name:
                    continue
                raw_args = fn.get("arguments") if isinstance(fn, dict) else None
                args_obj: dict[str, Any] = {}
                if isinstance(raw_args, dict):
                    args_obj = raw_args
                elif isinstance(raw_args, str) and raw_args.strip():
                    try:
                        loaded = json.loads(raw_args)
                    except (json.JSONDecodeError, ValueError):
                        loaded = None
                    if isinstance(loaded, dict):
                        args_obj = loaded
                payload = json.dumps(
                    {"name": name, "arguments": args_obj},
                    ensure_ascii=False,
                    separators=(",", ":"),
                )
                blocks.append(
                    f"{_TEXT_TOOL_CALL_OPEN}{payload}{_TEXT_TOOL_CALL_CLOSE}"
                )
            call_text = "\n".join(blocks)
            if call_text:
                content = f"{content}\n\n{call_text}".strip() if content else call_text
            converted.append({"role": "assistant", "content": content})
        elif role == "tool":
            name = str(message.get("name") or "工具")
            content = str(message.get("content") or "")
            summary = _text_tool_result_summary(name, content)
            hint = f"[工具结果：{name}]\n{summary}\n{content}" if summary else f"[工具结果：{name}]\n{content}"
            converted.append({"role": "user", "content": hint})
        else:
            converted.append(dict(message))

    protocol = _build_text_tool_protocol(tools)
    if converted and converted[0].get("role") == "system":
        converted[0]["content"] = (
            str(converted[0].get("content") or "") + "\n\n" + protocol
        )
    else:
        converted.insert(0, {"role": "system", "content": protocol})
    return converted


def _coerce_text_tool_payload(
    payload: Any, allowed_names: set[str]
) -> list[tuple[str, dict[str, Any]]]:
    """把模型输出的 JSON 载荷归一化成 (工具名, 参数) 列表；不合法直接丢弃。"""
    if isinstance(payload, list):
        result: list[tuple[str, dict[str, Any]]] = []
        for item in payload:
            result.extend(_coerce_text_tool_payload(item, allowed_names))
        return result
    if isinstance(payload, dict) and isinstance(payload.get("tool_calls"), list):
        result = []
        for item in payload["tool_calls"]:
            result.extend(_coerce_text_tool_payload(item, allowed_names))
        return result
    if not isinstance(payload, dict):
        return []
    name = payload.get("name") or payload.get("tool") or payload.get("tool_name")
    if not name and isinstance(payload.get("function"), dict):
        name = payload["function"].get("name")
    if not isinstance(name, str) or name not in allowed_names:
        return []
    raw_args = payload.get("arguments")
    if raw_args is None:
        raw_args = payload.get("args")
    if raw_args is None and isinstance(payload.get("function"), dict):
        raw_args = payload["function"].get("arguments")
    if isinstance(raw_args, str):
        try:
            raw_args = json.loads(raw_args) if raw_args.strip() else {}
        except (json.JSONDecodeError, ValueError):
            return []
    if raw_args is None:
        raw_args = {}
    if not isinstance(raw_args, dict):
        return []
    return [(name, raw_args)]


_XML_TOOL_OPEN = "<" + "tool>"
_XML_TOOL_CLOSE = "<" + "/tool>"
_XML_TOOL_NAME_OPEN = "<" + "name>"
_XML_TOOL_NAME_CLOSE = "<" + "/name>"
_XML_TOOL_ARGS_OPEN = "<" + "arguments>"
_XML_TOOL_ARGS_CLOSE = "<" + "/arguments>"
_XML_INVOKE_OPEN = "<" + "invoke"
_XML_INVOKE_CLOSE = "<" + "/invoke>"
_XML_PARAM_OPEN = "<" + "parameter"
_XML_PARAM_CLOSE = "<" + "/parameter>"

_XML_TOOL_BLOCK_RE = re.compile(
    re.escape(_XML_TOOL_OPEN) + r"(.*?)" + re.escape(_XML_TOOL_CLOSE),
    re.DOTALL | re.IGNORECASE,
)
_XML_TOOL_NAME_RE = re.compile(
    re.escape(_XML_TOOL_NAME_OPEN)
    + r"\s*([A-Za-z_][\w.\-]*)\s*"
    + re.escape(_XML_TOOL_NAME_CLOSE),
    re.IGNORECASE,
)
_XML_TOOL_ARGS_RE = re.compile(
    re.escape(_XML_TOOL_ARGS_OPEN) + r"(.*?)" + re.escape(_XML_TOOL_ARGS_CLOSE),
    re.DOTALL | re.IGNORECASE,
)
_XML_INVOKE_RE = re.compile(
    re.escape(_XML_INVOKE_OPEN)
    + r"\s+name=[\"\']([^\"\']+)[\"\']\s*>(.*?)"
    + re.escape(_XML_INVOKE_CLOSE),
    re.DOTALL | re.IGNORECASE,
)
_XML_PARAM_RE = re.compile(
    re.escape(_XML_PARAM_OPEN)
    + r"\s+name=[\"\']([^\"\']+)[\"\']\s*>(.*?)"
    + re.escape(_XML_PARAM_CLOSE),
    re.DOTALL | re.IGNORECASE,
)


def _normalize_text_tool_args(name: str, args: dict[str, Any]) -> dict[str, Any]:
    """文本协议层参数归一(各方言共用):别名、Glob 语义、嵌套 arguments 展开。"""
    if name == "search_codebase" and not args.get("query") and args.get("pattern"):
        args["query"] = (
            str(args["pattern"]).replace("\\", "/").rstrip("/").split("/")[-1]
        )
    packed = args.get("arguments")
    if isinstance(packed, dict) and len(args) <= 2:
        flattened = {k: v for k, v in args.items() if k not in ("arguments", "name")}
        flattened.update(packed)
        args = flattened
    for src_key, dst in _CLAUDE_ARG_ALIASES.get(name, {}).items():
        if src_key in args and dst not in args:
            args[dst] = args.pop(src_key)
    return args


def _parse_xml_tool_blocks(
    payload_text: str, allowed_names: set[str]
) -> list[tuple[str, dict[str, Any]]]:
    """解析 <tool>…</tool> 与 <invoke name=…> 两种块(2026-12-05 实测方言)。

    search-deep-import 有一轮连吐 7 个 <tool><name>…</name> 块,宿主一个都没认,
    模型收不到任何回执就继续退化;这里认领它,格式错误才不会静默。
    返回空 = 这段不是这两种方言(交给既有解析继续)。
    """
    text = payload_text or ""
    out: list[tuple[str, dict[str, Any]]] = []
    for m in _XML_TOOL_BLOCK_RE.finditer(text):
        seg = m.group(1)
        nm = _XML_TOOL_NAME_RE.search(seg)
        if not nm:
            continue
        raw_name = nm.group(1).strip()
        name = _CLAUDE_TOOL_ALIASES.get(raw_name, raw_name)
        if name not in allowed_names:
            continue
        args: dict[str, Any] = {}
        am = _XML_TOOL_ARGS_RE.search(seg)
        if am:
            raw = am.group(1).strip()
            if raw.startswith(("{", "[")):
                try:
                    loaded = json.loads(raw)
                except (json.JSONDecodeError, ValueError):
                    loaded = None
                if isinstance(loaded, dict):
                    args = loaded
        out.append((name, _normalize_text_tool_args(name, args)))
    for m in _XML_INVOKE_RE.finditer(text):
        raw_name = m.group(1).strip()
        name = _CLAUDE_TOOL_ALIASES.get(raw_name, raw_name)
        if name not in allowed_names:
            continue
        args = {}
        for pm in _XML_PARAM_RE.finditer(m.group(2)):
            args[pm.group(1).strip()] = pm.group(2).strip()
        out.append((name, _normalize_text_tool_args(name, args)))
    return out


def _parse_loose_js_literal(text: str) -> Any:
    """把误写成 JS 对象字面量的工具载荷转成 dict/list，只做静态 AST 转换。

    真实病例：模型把 ``{"tool_calls":[...]}`` 里的参数值写成未加引号的 JS
    标识符或函数调用（如 ``initialStateObject``、``applyMiddleware('x')``），
    标准 JSON 解析失败。这里用 AST 把 Name 当字符串、函数调用保留源码文本，
    不执行任何代码；出现不支持语法一律返回 None，避免误吞普通正文。
    """
    if not text or len(text) > 20000:
        return None
    try:
        tree = ast.parse(text, mode="eval")
    except (SyntaxError, ValueError, RecursionError):
        return None

    def convert(node: ast.AST) -> Any:
        if isinstance(node, ast.Constant):
            return node.value
        if isinstance(node, ast.Dict):
            out: dict[str, Any] = {}
            for key_node, value_node in zip(node.keys, node.values):
                if not isinstance(key_node, ast.Constant) or not isinstance(
                    key_node.value, str
                ):
                    raise ValueError("non-string dict key")
                out[key_node.value] = convert(value_node)
            return out
        if isinstance(node, ast.List):
            return [convert(item) for item in node.elts]
        if isinstance(node, ast.Name):
            if node.id == "true":
                return True
            if node.id == "false":
                return False
            if node.id in {"null", "undefined"}:
                return None
            return node.id
        if isinstance(node, ast.Call):
            segment = ast.get_source_segment(text, node)
            if not segment:
                raise ValueError("missing call segment")
            return segment
        if (
            isinstance(node, ast.UnaryOp)
            and isinstance(node.op, ast.USub)
            and isinstance(node.operand, ast.Constant)
            and isinstance(node.operand.value, (int, float))
        ):
            return -node.operand.value
        raise ValueError("unsupported node")

    try:
        return convert(tree.body)
    except (ValueError, TypeError, RecursionError):
        return None


def _parse_text_tool_payload_text(
    payload_text: str, allowed_names: set[str]
) -> list[tuple[str, dict[str, Any]]]:
    """解析一个工具块内容：JSON、JSON 数组，或豆包常见的 YAML 风格 name/arguments。"""
    text = (payload_text or "").strip()
    if not text:
        return []
    text = re.sub(r"(?is)^\s*(?:TOOL_CALL|tool_call)\s*:?\s*", "", text).strip()
    # 2026-12-05:先让 <tool>/<invoke> 两种块认领,认不到再走下面的既有分支。
    if _XML_TOOL_OPEN in text or _XML_INVOKE_OPEN in text:
        xml_calls = _parse_xml_tool_blocks(text, allowed_names)
        if xml_calls:
            return xml_calls
    # 2026-12-05:Trae/Qoder 类上游的原生调用格式(见模块级 _XML_* 常量)。
    # 这类通道不回 OpenAI tool_calls,但这段 XML 就是它的调用表达;不解析等于
    # 模型说了、宿主没听见 —— bench 实测 content 里有完整的 list_files 调用,
    # tool_calls 却是空数组,于是被记成"零工具调用"。
    # 工具名还会用 Claude Code 那套(Bash/Glob/Read/Edit),先过别名表再判白名单;
    # 别名只在本层生效,原生 tool_calls 仍按我们的名字严格校验。
    if text.startswith(_XML_OPEN_FN):
        close_at = text.rfind(_XML_CLOSE_FN)
        head_end = text.find(">")
        if close_at > 0 and head_end > 0:
            raw_name = text[len(_XML_OPEN_FN):head_end].strip()
            body = text[head_end + 1:close_at]
            name = _CLAUDE_TOOL_ALIASES.get(raw_name, raw_name)
            if name and name in allowed_names and body.strip():
                args: dict[str, Any] = {}
                for chunk in body.split(_XML_OPEN_PARAM)[1:]:
                    key_end = chunk.find(">")
                    if key_end <= 0:
                        continue
                    key = chunk[:key_end].strip()
                    rest = chunk[key_end + 1:]
                    stop = rest.find(_XML_CLOSE_PARAM)
                    raw = (rest[:stop] if stop >= 0 else rest).strip()
                    if raw in ("true", "false"):
                        args[key] = raw == "true"
                    elif re.fullmatch(r"-?\d{1,18}", raw):
                        args[key] = int(raw)
                    elif raw.startswith(("{", "[")):
                        try:
                            args[key] = json.loads(raw)
                        except (json.JSONDecodeError, ValueError):
                            args[key] = raw
                    else:
                        args[key] = raw
                # Glob 语义适配:模型给 pattern="**/test_all.py" 却没有 query,
                # 而 search_codebase 的检索词是 query(文件名腿也认它)。补 basename。
                if (
                    name == "search_codebase"
                    and not args.get("query")
                    and args.get("pattern")
                ):
                    args["query"] = (
                        str(args["pattern"]).replace("\\", "/").rstrip("/").split("/")[-1]
                    )
                # 有些上游把真参数再包一层:arguments 里放 JSON,name 重复工具名。
                # 实测(orch-cross-file-rename ITER 8)read_file 因此拿到空 path、
                # 报「路径为空」,一整轮白费。只在"除了 arguments/name 没有别的键"
                # 时展开,避免误吞真的叫 arguments 的业务参数。
                packed = args.get("arguments")
                if isinstance(packed, dict) and len(args) <= 2:
                    flattened = {
                        k: v for k, v in args.items() if k not in ("arguments", "name")
                    }
                    flattened.update(packed)
                    args = flattened
                # 参数名方言归一:file_path -> path(仅此两件,见 _CLAUDE_ARG_ALIASES)
                for src, dst in _CLAUDE_ARG_ALIASES.get(name, {}).items():
                    if src in args and dst not in args:
                        args[dst] = args.pop(src)
                return [(name, args)]
    if text.startswith(("{", "[")):
        try:
            payload = json.loads(text)
        except (json.JSONDecodeError, ValueError):
            payload = None
        if payload is None:
            payload = _parse_loose_js_literal(text)
        if payload is not None:
            return _coerce_text_tool_payload(payload, allowed_names)

    name_match = re.search(
        r"(?im)^[ \t]*(?:name|tool_name)[ \t]*[:\s][ \t]*[\"']?([A-Za-z_][\w.\-]*)[\"']?",
        text,
    )
    if not name_match:
        return []
    name = name_match.group(1)
    if name not in allowed_names:
        return []
    args_match = re.search(
        r"(?im)^[ \t]*(?:arguments|args)[ \t]*(?::[ \t]*|[ \t]*\r?\n|[ \t]*)",
        text,
    )
    if not args_match:
        return [(name, {})]
    raw_args = textwrap.dedent(text[args_match.end():]).strip()
    if raw_args.startswith("`") and raw_args.endswith("`"):
        raw_args = raw_args.strip("`").strip()
    if not raw_args:
        return [(name, {})]
    try:
        args_obj, _ = json.JSONDecoder().raw_decode(raw_args)
    except (json.JSONDecodeError, ValueError):
        # 2026-11-30 深度内测:豆包还会把 arguments 写成纯 YAML 映射，
        # 例如 `action: memory_search\nscope: user\nquery: 豆包链路`。
        # 这不是 JSON，但语义完整；用 safe_load 解析，避免把整次工具调用丢掉。
        try:
            import yaml  # type: ignore[import-not-found]

            loaded = yaml.safe_load(raw_args)
        except Exception:  # noqa: BLE001 - 缺 PyYAML 或 YAML 非法都落回失败
            loaded = None
        if isinstance(loaded, dict):
            return [(name, {str(k): v for k, v in loaded.items()})]
        return []
    if not isinstance(args_obj, dict):
        return []
    return [(name, args_obj)]


_TEXT_FORMAT_HINT = (
    "[宿主提示] 上面这段工具调用没有被执行：格式无法识别。"
    "本次会话只接受 JSON 形式的文本调用，例如 "
    + "[[TOOL_CALL]]"
    + '{"name":"read_file","arguments":{"path":"a.py"}}'
    + "[[/TOOL_CALL]]"
    + " 。请按这个格式重发，不要重复输出同样的标签；若不需要工具就直接给结论。"
)

# 出现任一标记 = 模型确实在尝试调工具(而不是正文里随手举例)。
_TEXT_TOOL_ATTEMPT_MARKERS: tuple[str, ...] = (
    "[[TOOL_CALL]]",
    "<tool_call",
    "<tool_calls",
    "<function=",
    "<invoke",
    "\uff5cdsml\uff5c",
)


def _with_format_hint(content: str) -> str:
    """解析不到调用时,若内容里确有调用意图,把"没被识别"说给模型听。

    2026-12-05 实测(search-deep-import):模型连吐 7 个空 <tool_call> 开标签,
    因为宿主对格式错误零反馈 —— 它以为发出了、只是没结果,于是继续照原样重试。
    静默丢弃是最贵的失败方式:不是没做到,是不知道没做到。
    """
    text = content or ""
    if not text.strip():
        return content
    lowered = text.lower()
    if not any(m.lower() in lowered for m in _TEXT_TOOL_ATTEMPT_MARKERS):
        return content
    return text.rstrip() + "\n\n" + _TEXT_FORMAT_HINT


def _parse_text_tool_calls(
    content: str, allowed_names: set[str]
) -> tuple[str, list[dict[str, Any]]]:
    """解析文本工具调用，返回 (去掉标记后的正文, OpenAI tool_calls 列表)。"""
    original = content or ""
    if "\uff5cdsml\uff5c" in original.lower() or "dsml" in original.lower():
        original = _normalize_dsml_markers(original)
    spans: list[tuple[int, int]] = []
    parsed: list[tuple[str, dict[str, Any]]] = []

    # 2026-12-16:DSML 方言(DeepSeek V3.2/V4 经号池正文吐原始调用标记)。
    # 先认领整块并清理,否则工具调不成、正文还把标记展示给用户。
    dsml_spans, dsml_calls = _parse_dsml_tool_blocks(original, allowed_names)
    if dsml_calls:
        spans.extend(dsml_spans)
        parsed.extend(dsml_calls)

    # 2026-12-11:Claude Code 裸标签方言(见模块级 _TEXT_TOOL_ALIAS_TAG_RE)。
    # 先于通用块处理:裸标签不带 <name>,通用块解析器拿不到工具名。
    for match in _TEXT_TOOL_ALIAS_TAG_RE.finditer(original):
        if any(start <= match.start() and match.end() <= end for start, end in spans):
            continue
        raw_name = match.group(1)
        name = _CLAUDE_TOOL_ALIASES.get(raw_name, raw_name)
        if name not in allowed_names:
            continue
        alias_args: dict[str, Any] = {}
        for pm in _ALIAS_PARAM_TAG_RE.finditer(match.group(2)):
            key = pm.group(1).strip()
            raw = pm.group(2).strip()
            if raw in ("true", "false"):
                alias_args[key] = raw == "true"
            elif re.fullmatch(r"-?\d{1,18}", raw):
                alias_args[key] = int(raw)
            elif raw.startswith(("{", "[")):
                try:
                    alias_args[key] = json.loads(raw)
                except (json.JSONDecodeError, ValueError):
                    alias_args[key] = raw
            elif raw:
                alias_args[key] = raw
        if not alias_args:
            continue
        spans.append(match.span())
        parsed.append((name, _normalize_text_tool_args(name, alias_args)))

    for match in _GLM_TOOL_CALL_RE.finditer(original):
        if any(start <= match.start() and match.end() <= end for start, end in spans):
            continue
        glm_name = (match.group(1) or "").strip()
        if not glm_name or glm_name not in allowed_names:
            continue
        glm_args: dict[str, Any] = {}
        for km in _GLM_ARG_RE.finditer(match.group(2) or ""):
            key = (km.group(1) or "").strip()
            raw = (km.group(2) or "").strip()
            if not key:
                continue
            if raw in ("true", "false"):
                glm_args[key] = raw == "true"
            elif re.fullmatch(r"-?\d{1,18}", raw):
                glm_args[key] = int(raw)
            elif raw.startswith(("{", "[")):
                try:
                    glm_args[key] = json.loads(raw)
                except (json.JSONDecodeError, ValueError):
                    glm_args[key] = raw
            elif raw:
                glm_args[key] = raw
        spans.append(match.span())
        parsed.append((glm_name, _normalize_text_tool_args(glm_name, glm_args)))

    for pattern in _TEXT_TOOL_BLOCK_PATTERNS:
        for match in pattern.finditer(original):
            if any(start <= match.start() and match.end() <= end for start, end in spans):
                continue
            payload_text = (match.group(1) or "").strip()
            calls = _parse_text_tool_payload_text(payload_text, allowed_names)
            if not calls:
                continue
            spans.append(match.span())
            parsed.extend(calls)

    # 无标签的代码块里也可能只有 name/arguments；只在解析成功时吞掉该块，
    # 普通 JSON 示例不会被误删。
    for match in _TEXT_TOOL_FENCED_BLOCK_RE.finditer(original):
        if any(start <= match.start() and match.end() <= end for start, end in spans):
            continue
        calls = _parse_text_tool_payload_text(match.group(1), allowed_names)
        if not calls:
            continue
        spans.append(match.span())
        parsed.extend(calls)

    # 模型有时会直接吐裸 JSON（尤其只有一个调用时）；只在完全没有标记块时兜底，
    # 避免把正文里的普通 JSON 误判成工具调用。
    stripped = original.strip()
    raw_whole_json = False
    if not parsed and not spans and stripped.startswith(("{", "[")):
        raw_calls = _parse_text_tool_payload_text(stripped, allowed_names)
        if raw_calls:
            parsed.extend(raw_calls)
            raw_whole_json = True

    if not parsed:
        return _with_format_hint(original), []

    cleaned = original
    for start, end in sorted(spans, reverse=True):
        cleaned = cleaned[:start] + cleaned[end:]
    if raw_whole_json:
        cleaned = ""
    if parsed:
        # 模型只吐了半截外层包裹标签(未闭合)时,调用已被认领,别把残标留在正文。
        cleaned = _DSML_STRAY_WRAPPER_RE.sub("", cleaned)
        cleaned = _DSML_STRAY_WRAPPER_CLOSE_RE.sub("", cleaned)
    cleaned = cleaned.strip()

    calls: list[dict[str, Any]] = []
    for name, arguments in parsed[:_TEXT_TOOL_CALL_MAX_PER_TURN]:
        calls.append(
            {
                "id": f"call_{uuid.uuid4().hex}",
                "type": "function",
                "function": {
                    "name": name,
                    "arguments": json.dumps(arguments, ensure_ascii=False),
                },
            }
        )
    return cleaned, calls


class LLMGateway:
    """LLM 调用网关,封装 LiteLLM 并提供 stub 降级。"""

    # 2026-08-01 P0 修复:移除 _current_key_pool_id 类属性(共享可变状态),
    # 改为 _resolve 直接返回 key_pool_id 作为元组第 4 个元素,消除并发脆弱性。

    @staticmethod
    def _is_stub_mode() -> bool:
        """未配置任何 .env API key 时为 stub 模式(仍可被 DB 配置覆盖)。

        2026-07 扩展:覆盖 LiteLLM 支持的所有厂商 .env key,任一存在即视为"已配置"。
        直接读 os.environ 而非 settings 字段,避免给 Pydantic Settings 加 30+ 字段。
        注意:key 已用任何厂商(国内/国际/云/聚合)即解除 stub,无需重启。
        """
        # 第一层:LLM_PROVIDERS JSON 配置(7 个核心 OpenAI 兼容厂商,任一有 api_key 即非 stub)
        # 阶段 3 主体(2026-07-26):扁平字段已删除,统一走 get_provider_config
        if any(
            settings.get_provider_config(name).api_key
            for name in ("openai", "anthropic", "groq", "gemini", "openrouter", "agnes", "stepfun")
        ):
            return False
        # P1 修复(2026-08-06): 遍历 LLM_PROVIDERS 全量 provider,任一配置了 api_key
        # 即非 stub —— 避免固定 7 名列表漏掉 cloudflare/nvidia/mistral 等已配置厂商,
        # 导致 .env 实际已配置 key 仍误判 stub 模式。
        if settings.llm_providers:
            try:
                all_providers = json.loads(settings.llm_providers)
                if isinstance(all_providers, dict) and any(
                    isinstance(cfg, dict)
                    and (cfg.get("api_key") or cfg.get("apiKey") or cfg.get("token"))
                    for cfg in all_providers.values()
                ):
                    return False
            except (json.JSONDecodeError, TypeError, ValueError):
                pass  # 解析失败走下一层 os.environ 判断
        # 第二层:os.environ 检查所有 LiteLLM 一等公民厂商 key
        # 用户在 .env 直接配 GROQ_API_KEY / XAI_API_KEY / DEEPSEEK_API_KEY 等也立即激活
        # 前缀列表对应 _PREFIX_TO_PROVIDER_CODE 全部 30+ 厂商
        # 第二层:vendor key 列表已提取为模块级 VENDOR_ENV_KEYS(conftest 单一来源引用)
        return not any(os.environ.get(k) for k in VENDOR_ENV_KEYS)

    @staticmethod
    def _resolve_provider(model: str) -> tuple[str | None, str | None, str | None]:
        """根据 model 前缀匹配 .env provider,返回 (api_key, api_base, litellm_model)。

        2026-07-25 改造:统一走 settings.get_provider_config(name),优先 LLM_PROVIDERS
        JSON 配置,降级旧扁平字段(向后兼容)。新增 provider 只需改 .env,零代码改动。

        前缀约定:
        - stepfun/*  → STEPFUN_API_KEY + STEPFUN_API_BASE(OpenAI 兼容)
        - agnes/*    → AGNES_API_KEY + AGNES_API_BASE(OpenAI 兼容)
        - groq/*     → GROQ_API_KEY(LiteLLM 原生)
        - gemini/*   → GEMINI_API_KEY(Google AI Studio OpenAI 兼容接口,走 openai/<real_model>)
        - openrouter/* → OPENROUTER_API_KEY(LiteLLM 原生)
        - claude-*/anthropic/* → ANTHROPIC_API_KEY(LiteLLM 原生)
        - ollama/*   → OLLAMA_API_BASE(LiteLLM 原生,默认 http://localhost:11434)
        - azure/*    → AZURE_API_KEY + AZURE_API_BASE + AZURE_API_VERSION(LiteLLM 原生)
        - bedrock/*  → AWS_ACCESS_KEY_ID 等(LiteLLM 原生)
        - gpt-*/o1-* 等 → OPENAI_API_KEY(默认)
        """
        # 2026-08-06 立:'auto' 或空 model 走跨厂商自动路由(用户反馈"应该是自动切换所有可使用的模型")
        # 修复历史:之前 fallback 到 settings.litellm_model(默认 stepfun/step-router-v1),
        # step-router-v1 是 Step 厂家路由只路由 Step 内部模型,违背"全模型智能路由"语义。
        # D208 更正(2026-10-01):默认链首选已换 gemini/gemini-3.8-flash、同族兜底
        # @cf/zai-org/glm-4.7-flash(D150 真机探针实证原默认链对普通用户断裂,见
        # d150-runtime-reconciliation.md §六①);本处占位值同步走 _default_model_chain()。
        # 注:_resolve_provider 是 sync staticmethod,真正的 auto 解析在
        # LLMGateway.complete() / astream() 入口处执行,解析完成后再调 _resolve_provider。
        if model == "auto" or not model:
            real_model = (
                settings.litellm_model
                or settings.litellm_fallback_model
                # 2026-12-07:末位占位改为号池实测腿(原 agnes 已摘除)
                or "ihui_relay/raccoon/sn-sensenova-6-8-flash-lite"
            )
            logger.info("[llm_gateway] model=%r 占位(实际路由在 complete() 入口处理),占位模型 %r",
                       model, real_model)
            model = real_model
        m = model.lower()
        if m.startswith("stepfun/"):
            real_model = model.split("/", 1)[1]
            cfg = settings.get_provider_config("stepfun")
            return cfg.api_key, cfg.api_base, f"openai/{real_model}"
        if m.startswith("agnes/"):
            real_model = model.split("/", 1)[1]
            cfg = settings.get_provider_config("agnes")
            return cfg.api_key, cfg.api_base, f"openai/{real_model}"
        if m.startswith("workbuddy/"):
            # 项目自有中转站(账号池):模型串保持 workbuddy/ 前缀,由中转站路由到账号池
            cfg = settings.get_provider_config("workbuddy_relay")
            return cfg.api_key, cfg.api_base, f"openai/{model}"
        if m.startswith("ihui_relay/"):
            # 本机号池反代(2026-12-01 立):`ihui_relay/<真实模型名>` → 去掉前缀发给
            # 本机 API 网关的 /v1(client/model 按 model_id 精确查号池渠道)。
            # 与 workbuddy/ 分支的差别:那边模型串要**保留**前缀(中转站按前缀二次路由),
            # 这边必须**去掉**(网关只认裸 model_id,带前缀会查不到渠道行)。
            real_model = model.split("/", 1)[1]
            cfg = settings.get_provider_config("ihui_relay")
            return cfg.api_key, cfg.api_base, f"openai/{real_model}"
        if m.startswith("ihui/"):
            # 2026-12-11:短前缀 `ihui/<model>` 同属号池(见 _PREFIX_TO_PROVIDER_CODE)。
            # 与 ihui_relay/ 的差别:本形态**保留**整串(网关按 ihui/<model> 二次路由,
            # tests/test_llm_gateway.py::test_resolve_provider_ihui_relay 直接钉住)。
            cfg = settings.get_provider_config("ihui_relay")
            return cfg.api_key, cfg.api_base, f"openai/{model}"
        if m.startswith("groq/"):
            cfg = settings.get_provider_config("groq")
            return cfg.api_key, cfg.api_base or None, model
        # xAI(Grok 官方,OpenAI 兼容):裸名 grok-* 走 xai/ 的 env 配置;
        # 必须补 openai/ 前缀,否则 LiteLLM 按裸名报 "LLM Provider NOT provided"
        if m.startswith("grok-") or m.startswith("xai/"):
            real_model = model.split("/", 1)[1] if "/" in model else model
            cfg = settings.get_provider_config("xai")
            return (
                cfg.api_key or None,
                cfg.api_base or "https://api.x.ai/v1",
                f"openai/{real_model}",
            )
        if m.startswith("gemini/"):
            # 2026-08-02 接入 Google AI Studio:走 OpenAI 兼容接口
            # api_base = https://generativelanguage.googleapis.com/v1beta/openai
            # 模型名去 gemini/ 前缀(如 gemini/gemini-2.5-flash → gemini-2.5-flash)
            real_model = model.split("/", 1)[1]
            cfg = settings.get_provider_config("gemini")
            return cfg.api_key, cfg.api_base, f"openai/{real_model}"
        if m.startswith("openrouter/"):
            cfg = settings.get_provider_config("openrouter")
            return cfg.api_key, cfg.api_base or None, model
        if m.startswith("claude-") or m.startswith("anthropic/"):
            cfg = settings.get_provider_config("anthropic")
            return cfg.api_key, cfg.api_base or None, model
        if m.startswith("ollama/"):
            return settings.ollama_api_key or None, settings.ollama_api_base, model
        if m.startswith("lmstudio/"):
            return settings.lmstudio_api_key or "lm-studio", settings.lmstudio_api_base, model
        if m.startswith("llamacpp/"):
            return None, settings.llamacpp_api_base, model
        if m.startswith("azure/"):
            return settings.azure_api_key or None, settings.azure_api_base or None, model
        if m.startswith("bedrock/"):
            return settings.aws_access_key_id or None, None, model
        # 2026-07-22 接入:免费 / 试用 credits provider(均为 OpenAI 兼容,走 LiteLLM openai/{model} 路径)
        # 2026-08-01 重构(P0 Phase A H2):消灭硬编码 nvidia/cloudflare 前缀判断,改为 dict 查表
        # 新增 provider 只需在 _FREE_PROVIDER_ENDPOINT_RESOLVERS 加 entry,零代码改动
        for prefix, (code, default_base, require_base, strip_prefix) in _FREE_PROVIDER_ENDPOINT_RESOLVERS.items():
            if m.startswith(prefix):
                real_model = model.split("/", 1)[1] if strip_prefix else model
                cfg = settings.get_provider_config(code)
                if require_base:
                    # Cloudflare Workers AI:cloudflare_account_id 字段已删除,api_base 必须配置完整 URL
                    # (含 account_id,如 https://api.cloudflare.com/client/v4/accounts/{account_id}/ai/v1)
                    if not cfg.api_key or not cfg.api_base:
                        return None, None, real_model
                    return cfg.api_key, cfg.api_base, f"openai/{real_model}"
                return cfg.api_key or None, cfg.api_base or default_base, f"openai/{real_model}"
        # 2026-08-13 修复:deepseek-chat/deepseek-reasoner 无前缀,key 配置在 deepseek provider。
        # 此前落到 openai 默认分支 → LiteLLM "Provider NOT provided" 502,模型列表可选但一调用即失败。
        if m.startswith("deepseek-"):
            real_model = model.split("/", 1)[1] if "/" in model else model
            cfg = settings.get_provider_config("deepseek")
            return cfg.api_key or None, cfg.api_base or "https://api.deepseek.com", f"openai/{real_model}"
        # 2026-08-13 修复:glm-4-plus/glm-5 无前缀,key 配置在 zhipu(智谱),此前同样 502。
        if m.startswith("glm-"):
            real_model = model.split("/", 1)[1] if "/" in model else model
            cfg = settings.get_provider_config("zhipu")
            return cfg.api_key or None, cfg.api_base or "https://open.bigmodel.cn/api/paas/v4", f"openai/{real_model}"
        # 2026-09-21 同型修复:模型选择器发的是裸 id(/llm/models 的 m.id),而这两家的模型名
        # 不带 vendor 前缀(qwen-plus / mimo-v2.5),此前落到末尾 openai 默认分支 →
        # LiteLLM "LLM Provider NOT provided" 502,列表里选得到、一调用即失败。
        # LLM_PROVIDERS 里这两家只配了 api_key 没配 api_base,故默认值写死在代码里。
        if m.startswith("qwen"):
            real_model = model.split("/", 1)[1] if "/" in model else model
            cfg = settings.get_provider_config("qwen")
            return (
                cfg.api_key or None,
                cfg.api_base or "https://dashscope.aliyuncs.com/compatible-mode/v1",
                f"openai/{real_model}",
            )
        if m.startswith("mimo"):
            real_model = model.split("/", 1)[1] if "/" in model else model
            cfg = settings.get_provider_config("mimo")
            return (
                cfg.api_key or None,
                cfg.api_base or "https://api.xiaomimimo.com/v1",
                f"openai/{real_model}",
            )
        if m.startswith("agnes"):
            real_model = model.split("/", 1)[1] if "/" in model else model
            cfg = settings.get_provider_config("agnes")
            return (
                cfg.api_key or None,
                cfg.api_base or "https://api.agnes-ai.cn/v1",
                f"openai/{real_model}",
            )
        # 2026-07-24 接入:10 个免费 LLM provider 内化(均为 OpenAI 兼容)
        if m.startswith("cerebras/"):
            real_model = model.split("/", 1)[1]
            cfg = settings.get_provider_config("cerebras")
            return cfg.api_key or None, cfg.api_base or "https://api.cerebras.ai/v1", f"openai/{real_model}"
        if m.startswith("mistral/") or m.startswith("mistral-") or m.startswith("codestral-") or m.startswith("pixtral-"):
            real_model = model.split("/", 1)[1] if "/" in model else model
            cfg = settings.get_provider_config("mistral")
            return cfg.api_key or None, cfg.api_base or "https://api.mistral.ai/v1", f"openai/{real_model}"
        if m.startswith("cohere/"):
            real_model = model.split("/", 1)[1]
            cfg = settings.get_provider_config("cohere")
            return cfg.api_key or None, cfg.api_base or "https://api.cohere.ai/v1", f"openai/{real_model}"
        if m.startswith("huggingface/"):
            real_model = model.split("/", 1)[1]
            cfg = settings.get_provider_config("huggingface")
            return cfg.api_key or None, cfg.api_base or "https://router.huggingface.co/v1", f"openai/{real_model}"
        if m.startswith("zai/"):
            real_model = model.split("/", 1)[1]
            cfg = settings.get_provider_config("zai")
            return cfg.api_key or None, cfg.api_base or "https://open.bigmodel.cn/api/paas/v4", f"openai/{real_model}"
        # keyless provider:无需 key,有 base_url 即可用
        if m.startswith("kilo/"):
            real_model = model.split("/", 1)[1]
            cfg = settings.get_provider_config("kilo")
            return None, cfg.api_base, f"openai/{real_model}"
        if m.startswith("pollinations/"):
            real_model = model.split("/", 1)[1]
            cfg = settings.get_provider_config("pollinations")
            # LLM_PROVIDERS 未登记该免费厂商时 api_base 为空,必须回落到
            # free_provider_registry 的默认地址,否则 LiteLLM 会打 api.openai.com。
            entry = _free_provider_entry("pollinations")
            base = cfg.api_base or (entry.default_base_url if entry else None)
            return None, base, f"openai/{real_model}"
        if m.startswith("llm7/"):
            real_model = model.split("/", 1)[1]
            cfg = settings.get_provider_config("llm7")
            return cfg.api_key or None, cfg.api_base, f"openai/{real_model}"
        if m.startswith("ovh/"):
            real_model = model.split("/", 1)[1]
            cfg = settings.get_provider_config("ovh")
            return None, cfg.api_base, f"openai/{real_model}"
        if m.startswith("aihorde/"):
            real_model = model.split("/", 1)[1]
            cfg = settings.get_provider_config("aihorde")
            return cfg.api_key or "0000000000", cfg.api_base, f"openai/{real_model}"
        # Reka(每月免费 credit,OpenAI 兼容;reka-flash-3 / reka-edge-2603)
        if m.startswith("reka/"):
            real_model = model.split("/", 1)[1]
            cfg = settings.get_provider_config("reka")
            return cfg.api_key or None, cfg.api_base or "https://api.reka.ai/v1", f"openai/{real_model}"
        # Routeway(OpenAI 兼容聚合,:free 后缀模型 $0)
        if m.startswith("routeway/"):
            real_model = model.split("/", 1)[1]
            cfg = settings.get_provider_config("routeway")
            return cfg.api_key or None, cfg.api_base or "https://api.routeway.ai/v1", f"openai/{real_model}"
        # BazaarLink(OpenAI 兼容聚合,auto:free 路由零成本)
        if m.startswith("bazaarlink/"):
            real_model = model.split("/", 1)[1]
            cfg = settings.get_provider_config("bazaarlink")
            return cfg.api_key or None, cfg.api_base or "https://bazaarlink.ai/api/v1", f"openai/{real_model}"
        # AINative Studio(OpenAI 兼容聚合,每月 ~10M tokens 免费)
        if m.startswith("ainative/"):
            real_model = model.split("/", 1)[1]
            cfg = settings.get_provider_config("ainative")
            return cfg.api_key or None, cfg.api_base or "https://api.ainative.studio/api/v1", f"openai/{real_model}"
        cfg = settings.get_provider_config("openai")
        return cfg.api_key or None, cfg.api_base or None, model

# ============================================================================
# 批 58:provider_config 强类型配置接线(env LLM_PROVIDER_CONFIG_ENABLED,默认 off)
# ============================================================================


    async def _get_provider(
        self,
        model: str,
        owner_uuid: str | None = None,
    ) -> "BaseProvider | None":
        """根据模型前缀返回厂商原生适配器(可选增强)。

        适配器封装厂商特有能力(function calling 格式 / system prompt / safety_settings),
        未配置 API key 或无匹配前缀时返回 None,调用方应 fallback 到 LiteLLM。

        Args:
            model: 模型名称(含厂商前缀,如 stepfun/step-3.7-flash)。
            owner_uuid: 用户 UUID,用于匹配 ai_model_config 表私有配置。

        Returns:
            BaseProvider 实例或 None(无 key / 无匹配前缀 → fallback LiteLLM)。
        """
        if self._is_stub_mode():
            db_result = await _resolve_from_db(model, owner_uuid)
            if not db_result:
                return None
            api_key, api_base = db_result[0], db_result[1]
        else:
            api_key, api_base, _, _, _ = await self._resolve(model, owner_uuid)
        if not api_key:
            return None
        # 账号池反代已经改写到本机 /v1。原生适配器会按厂商直连官方端点，这里必须让路。
        if is_account_pool_base(api_base):
            return None
        # 批 58:on 时用 ProviderConfig 强类型校验归一 api_base(去末尾斜杠);off 原样透传
        if _llm_provider_config_enabled_from_env():
            api_base = _normalize_provider_api_base(api_base)
        try:
            # TEMP-FIX(ai-feed): lazy import 绕过循环导入,跑完回退
            from ..providers import get_provider as _get_native_provider
            return _get_native_provider(model, api_key, api_base)
        except Exception as e:
            logger.warning("厂商适配器初始化失败(model=%s): %s, fallback LiteLLM", model, e)
            return None

    async def _resolve(
        self,
        model: str,
        owner_uuid: str | None = None,
    ) -> tuple[str | None, str | None, str | None, str | None, int | None]:
        """优先 BYOK → admin 账号池反代。官方厂商形态到此为止，不再落到平台 key 池或 .env。

        1. BYOK 用户私有配置(_resolve_from_db 查 ai_model_config WHERE owner_uuid=?)
        2. admin 账号池反代(account_pool_route:官方厂商形态改写到本机 /v1，内部短期票)
           官方形态命中后不再往下走。签票失败由 apply_account_pool_call 抛错。
        3. 仅非官方形态才继续:平台 key 池(ai_relay_key_pool，不是 admin 账号池)
        4. 再不行才 .env 单 key(_resolve_provider)

        Returns:
            (api_key, api_base, litellm_model, key_pool_id, config_id)
            key_pool_id 非空表示命中平台 key 池,供 complete/astream 故障转移标记用。
            config_id 非空表示 key/base 来自哪一行 ai_model_config(llm_call_logs.config_id);
            账号池反代、平台 key 池与环境变量兜底都没有配置行 ⇒ None。
            2026-08-01 P0 修复:改为返回值而非设置类属性,消除并发共享状态。
        """
        # 显式 account-pool: 前缀跳过 DB 配置，强制由运营池承接（用于规避
        # DB 内失效/挂起的官方 key 配置行，同时仍走零成本账号池路径）。
        forced_target = forced_account_pool_target(model)
        if forced_target is not None:
            forced_provider = KeyPoolSelector.model_to_provider_code(forced_target)
            forced_hit = account_pool_resolution(
                forced_target,
                provider_code=forced_provider,
                force_pool=True,
            )
            if forced_hit is not None:
                gateway_key, gateway_base, gateway_model = forced_hit
                return gateway_key, gateway_base, gateway_model, None, None
            raise ValueError(
                f"account-pool 强制账号池模型未命中反代路由: {forced_target}"
            )

        # 1. BYOK 用户私有配置(付费通道授权门:仅用户自己的 key 直接放行)
        private_result = (
            await _resolve_from_db(model, owner_uuid, owner_only=True)
            if owner_uuid
            else None
        )
        if private_result:
            api_key, api_base, litellm_model, config_id = private_result
            return (api_key, api_base, litellm_model, None, config_id)

        # 1b. 平台全局配置:必须过「付费通道授权门」——未授权/非指定模型直接跳过,
        # 继续尝试免费的账号池路径;全部免费路径都不可用时再抛明确未授权错误。
        paid_blocked_provider: str | None = None
        db_result = await _resolve_from_db(model, None)
        if db_result:
            provider_code_db = await _resolve_provider_code(model) or "openai"
            if await _paid_model_allowed_for_resolve(provider_code_db, model):
                api_key, api_base, litellm_model, config_id = db_result
                return (api_key, api_base, litellm_model, None, config_id)
            paid_blocked_provider = provider_code_db
            logger.warning(
                "[paid-policy] 跳过未授权的平台付费配置 provider=%s model=%s config_id=%s",
                provider_code_db,
                model,
                db_result[3] if len(db_result) > 3 else None,
            )

        # 2. admin 账号池反代:官方厂商形态先走本机 /v1 选号
        # 这里的三元组是 (api_key, api_base, litellm_model)，不能占用下面平台 key 池的 pool_key。
        # provider_code 必须传:通道自愈要按"这个 provider 在运营池里有没有号"判,
        # 只看池里总数会把"别人家的号"误读成"这个模型有号"。
        account_hit = account_pool_resolution(
            model,
            provider_code=KeyPoolSelector.model_to_provider_code(model),
        )
        if account_hit is not None:
            gateway_key, gateway_base, gateway_model = account_hit
            return gateway_key, gateway_base, gateway_model, None, None
        if gateway_model_of(model) is not None:
            raise ValueError(
                "官方厂商模型必须走 admin 账号池反代,不能改打官方 key 或平台 key 池"
            )

        # 3. 平台 key 池(不是 admin 账号池):查 ai_relay_key_pool
        provider_code = KeyPoolSelector.model_to_provider_code(model)
        from .paid_channel_policy import PaidChannelNotAuthorizedError

        if await _paid_model_allowed_for_resolve(provider_code, model):
            pool_key = await KeyPoolSelector.select_key(provider_code)
            if pool_key is not None:
                # base_url 仍从 .env provider config 读(号池只管 key 轮换)
                # litellm_model 走 _resolve_provider 的前缀处理(去前缀 + 加 openai/ 等)
                cfg = settings.get_provider_config(provider_code)
                _, _, litellm_model = self._resolve_provider(model)
                return pool_key["api_key"], cfg.api_base or None, litellm_model, pool_key["key_pool_id"], None
        else:
            paid_blocked_provider = paid_blocked_provider or provider_code
            logger.warning(
                "[paid-policy] 跳过未授权的平台付费 key 池 provider=%s model=%s",
                provider_code,
                model,
            )

        # 4. .env 单 key 兜底(同样受付费通道授权门约束)
        env_resolved = self._resolve_provider(model)
        api_key_env, _api_base_env, _litellm_model_env = env_resolved
        if api_key_env:
            env_provider = (
                await _resolve_provider_code(model)
                or _model_to_provider_code(model)
                or provider_code
                or "openai"
            )
            if not await _paid_model_allowed_for_resolve(env_provider, model):
                paid_blocked_provider = paid_blocked_provider or env_provider
                logger.warning(
                    "[paid-policy] 跳过未授权的平台付费环境变量通道 provider=%s model=%s",
                    env_provider,
                    model,
                )
                raise PaidChannelNotAuthorizedError(model, paid_blocked_provider)
        if paid_blocked_provider:
            raise PaidChannelNotAuthorizedError(model, paid_blocked_provider)
        return (*env_resolved, None, None)

    async def _apply_token_compaction(
        self,
        messages: list[dict[str, Any]],
        model: str,
        *,
        has_tools: bool = False,
    ) -> tuple[list[dict[str, Any]], dict[str, Any] | None]:
        """可选 token 压缩步骤:trim_messages 之后、litellm.acompletion 之前。

        启用条件(全部满足):
        1. settings.token_compaction_enabled == True(默认 False,getattr 安全读取)
        2. messages 总 token 数 > settings.token_compaction_min_tokens(默认 2000)
        3. 非 stub 模式(stub 模式返回模拟响应,无需压缩)
        4. 不含 tools 参数(function calling 对消息结构敏感,压缩可能破坏 tool_calls)

        Args:
            messages: trim_messages 后的消息列表(不会被修改,内部会做深拷贝)
            model: 模型名(用于 Prometheus 指标标签)
            has_tools: 是否含 tools 参数(True 时跳过压缩,保护 function calling)

        Returns:
            (compressed_messages, compaction_info) 二元组:
            - 启用且成功:compressed_messages 为压缩后消息,info 含 original/compressed/ratio/strategy
            - 未启用或跳过:返回原 messages,info 为 None
            - 压缩失败:降级用原 messages(不阻塞主流程),info 为 None
        """
        enabled = bool(getattr(settings, "token_compaction_enabled", False))
        if not enabled:
            return messages, None

        # stub 模式返回模拟响应,无需压缩
        if self._is_stub_mode():
            return messages, None

        # tools 调用对消息结构敏感,压缩可能破坏 function calling
        if has_tools:
            return messages, None

        # 阈值检查:总 token 数 ≤ min_tokens 时不压缩
        min_tokens = int(getattr(settings, "token_compaction_min_tokens", 2000))
        total_tokens = estimate_messages_tokens(messages)
        if total_tokens <= min_tokens:
            return messages, None

        # 延迟导入避免 token_compaction 模块在 stub 模式下加载 tiktoken(首次 ~50ms)
        from ..services.token_compaction import (
            CompactionStrategy,
            token_compactor,
        )

        strategy = CompactionStrategy.RTK_CAVEMAN
        strategy_str = strategy.value
        try:
            LLM_TOKEN_COMPACTION_TRIGGERED.labels(strategy=strategy_str, model=model).inc()
            # 2026-12-16:压缩是纯 CPU/同步计算(tiktoken + RTK 扫描),放到工作线程执行,
            # 即使大上下文耗时也在秒级内,不阻塞事件循环拖死同实例其他并发请求。
            result = await asyncio.to_thread(
                token_compactor.compact_messages,
                messages,
                strategy=strategy,
                keep_recent=6,
            )
            LLM_TOKEN_COMPACTION_SUCCESS.labels(strategy=strategy_str, model=model).inc()
            LLM_TOKEN_COMPACTION_RATIO.labels(strategy=strategy_str).observe(
                result.compression_ratio
            )
            info: dict[str, Any] = {
                "original_tokens": result.original_tokens,
                "compressed_tokens": result.compressed_tokens,
                "compression_ratio": result.compression_ratio,
                "strategy": strategy_str,
            }
            # Message 类型 dict[str, object] → dict[str, Any](运行时同形状,
            # litellm 期望 list[dict[str, Any]];cast 而非深拷贝,避免无谓开销)
            return cast(list[dict[str, Any]], result.compressed_messages), info
        except Exception as e:
            logger.warning(
                "Token compaction 失败,降级用原 messages(model=%s): %s",
                model,
                e,
            )
            try:
                LLM_TOKEN_COMPACTION_FAILURE.labels(
                    strategy=strategy_str,
                    model=model,
                    reason=type(e).__name__,
                ).inc()
            except Exception as metric_err:
                logger.warning("LLM_TOKEN_COMPACTION_FAILURE 指标记录失败(忽略): %s", metric_err)
            return messages, None

    async def _emit_model_reroute(
        self, requested: str | None, resolved: str
    ) -> None:
        """ModelReroute 事件(2026-09-18 第三批,遵循统一工程规范)。

        auto 路由把请求模型改道到实际模型时发出,客户端与
        审计侧可感知"实际用了哪个模型";失败降级绝不影响主链路。
        """
        try:
            from ..services.hook_engine import hook_engine

            with _ctx_suppress(Exception):
                await hook_engine.emit(
                    "model.reroute",
                    {"requested": requested, "resolved": resolved},
                )
        except Exception:  # noqa: BLE001 - 事件发射绝不阻塞推理主链路
            pass

    async def _complete_with_text_tool_protocol(
        self,
        messages: list[dict[str, Any]],
        model: str,
        tools: list[dict[str, Any]],
        tool_choice: str | dict[str, Any] | None,
        *,
        owner_uuid: str | None = None,
        billing_user_id: str | None = None,
        conversation_id: str | None = None,
        _call_route: str = "direct",
        _call_route_primary: str | None = None,
        _combo_name: str | None = None,
        _skip_fallback: bool = False,
        _pool_retry: int = 0,
        **kwargs: Any,
    ) -> dict[str, Any]:
        """doubao_web 的文本工具协议桥：提示词注入 → 解析 → 还原 tool_calls。"""
        if tool_choice == "none":
            return await self.complete(
                messages,
                model=model,
                owner_uuid=owner_uuid,
                billing_user_id=billing_user_id,
                conversation_id=conversation_id,
                _call_route=_call_route,
                _call_route_primary=_call_route_primary,
                _combo_name=_combo_name,
                _skip_fallback=_skip_fallback,
                _pool_retry=_pool_retry,
                **kwargs,
            )
        prepared = _text_tool_messages(messages, tools)
        allowed_names = {
            str((tool.get("function") or {}).get("name") or "")
            for tool in tools
            if isinstance(tool, dict)
        }
        allowed_names.discard("")
        result = await self.complete(
            prepared,
            model=model,
            owner_uuid=owner_uuid,
            billing_user_id=billing_user_id,
            conversation_id=conversation_id,
            _call_route=_call_route,
            _call_route_primary=_call_route_primary,
            _combo_name=_combo_name,
            _skip_fallback=_skip_fallback,
            _pool_retry=_pool_retry,
            **kwargs,
        )
        content = str(result.get("content") or "")
        cleaned, calls = _parse_text_tool_calls(content, allowed_names)
        result["text_tool_bridge"] = True
        if calls:
            result["content"] = cleaned
            result["tool_calls"] = calls
            logger.info("[text-tool-bridge] model=%s parsed=%d", model, len(calls))
            # 2026-12-11:桥解析成功 = 该端点工具能力实证成立,写回 supported。
            # 历史"伪调用判失败"(tool_call_empirical=false)会因此翻正,
            # 故障转移重新把它当可选腿,而不是永久拉黑。
            try:
                _bridge_provider = await _resolve_provider_code(model)
                await record_tool_capability_verdict(
                    model_id=model,
                    provider_code=_bridge_provider,
                    verdict="supported",
                    trace_kind="text_tool_bridge",
                    source="runtime",
                )
            except Exception as _bridge_err:  # noqa: BLE001 - 落库失败不拖垮请求
                logger.debug(
                    "[text-tool-bridge] 实证回写失败(model=%s): %s", model, _bridge_err
                )
        elif not content.strip():
            # 2026-12-12:空正文 + 零调用 = 上游既没按协议输出、也没给正文。
            # 客户端会收到 content="" 且无 tool_calls 的"空成功",无从判断是模型
            # 不想调还是链路坏了 —— 留痕,别让这种静默失败只活在下游的疑惑里。
            logger.warning("[text-tool-bridge] empty content model=%s", model)
        return result

    async def complete(
        self,
        messages: list[dict[str, Any]],
        model: str | None = None,
        *,
        owner_uuid: str | None = None,
        billing_user_id: str | None = None,
        conversation_id: str | None = None,
        _call_route: str = "direct",
        _call_route_primary: str | None = None,
        _combo_name: str | None = None,
        _skip_fallback: bool = False,
        _pool_retry: int = 0,
        **kwargs: Any,
    ) -> dict[str, Any]:
        """调用 LLM 完成对话。

        Args:
            messages: OpenAI 格式的消息列表。
            model: 模型名称,为空则使用默认模型。
            owner_uuid: 用户 UUID,用于匹配 ai_model_config 表私有配置(语义=配置归属者)。
            billing_user_id: **鉴权主体**(JWT 派生的 user_id,由 router 层显式下传)。
                llm_call_logs.user_id 只认这一个来源——§5「认证不等于授权」:不从
                owner_uuid 反推、不信客户端自报;缺主体 ⇒ 本次调用不写流水行。
            conversation_id: 会话标识(流水表 conversation_id 列,可空)。
            _call_route/_call_route_primary/_combo_name: 内部参数,标记本次上游
                调用是"哪条腿"(direct/fallback/combo/native/key_pool_retry/
                openrouter_failover)、由哪个 primary 改道而来、所属 combo 链名,
                进 llm_call_logs.metadata(无迁移授权,新维度全落 jsonb)。
            _skip_fallback: 内部参数,True 时跳过 FallbackRouter(防递归)。
            _pool_retry: 内部参数,号池故障转移重试计数(最多 3 次)。
            **kwargs: 透传给 litellm 的额外参数。

        Returns:
            包含 content/model/usage/stub 字段的字典。
        """
        # 代理进程可能中途退出：每次补全前复核本机代理仍可达，失联则清环境变量直连。
        sanitize_dead_proxy_env()
        # 2026-08-06 立:'auto' 模型走跨厂商自动路由(用户反馈"应该是自动切换所有可使用的模型")
        # 历史:之前 fallback 到 settings.litellm_model(默认 stepfun/step-router-v1),
        #       step-router-v1 只在 Step 厂家内部路由,不跨厂商,违背"全模型智能路由"语义。
        # 修复:调 _resolve_auto_model 从 model_availability 全量可用模型池选最优,
        #       优先 zero_cost / LOCAL → cheap plan → premium,tool calling 场景额外筛 function calling 支持。
        # D208 更正(2026-10-01):候选池头部改种默认链(首选 gemini/gemini-3.8-flash +
        #       同族兜底 @cf/zai-org/glm-4.7-flash),llm7/gpt-oss:20b 因上游
        #       InternalServerError(D150 实证)进入 _AUTO_ROUTE_EXCLUDED,不再参与 auto。
        if not model or model == "auto":
            used_model = await _resolve_auto_model(
                has_tools=bool(kwargs.get("tools")),
                messages=messages,
            )
            # ModelReroute:改道可观测(2026-09-18 第三批)
            await self._emit_model_reroute(model, used_model)
        else:
            used_model = model
        # 豆包网页会话没有原生 tool_calls：带 tools 时改走文本工具协议桥。
        # 只拦显式 doubao-web/ 模型；auto 路由不走这里（auto 会自己筛支持 function calling 的模型）。
        if _should_text_bridge_tools(used_model) and kwargs.get("tools"):
            protocol_tools = kwargs.pop("tools")
            protocol_choice = kwargs.pop("tool_choice", None)
            logger.info("[tool_bridge] hit model=%s tools=%s", used_model, len(protocol_tools or []))
            return await self._complete_with_text_tool_protocol(
                messages,
                used_model,
                protocol_tools,
                protocol_choice,
                owner_uuid=owner_uuid,
                billing_user_id=billing_user_id,
                conversation_id=conversation_id,
                _call_route=_call_route,
                _call_route_primary=_call_route_primary,
                _combo_name=_combo_name,
                _skip_fallback=_skip_fallback,
                _pool_retry=_pool_retry,
                **kwargs,
            )
        # 带 tools 的请求:后续伪工具痕迹判据与故障转移过滤都以它为准
        _has_tools = bool(kwargs.get("tools"))
        # P38 跨端同步:先修复结构异常,再修剪窗口(防御性兜底,与 API /chat/stream 同源)
        # keep_trailing_user=True: 末尾 user 是当前发送的输入,必须保留
        # agent loop 内部消息流(tool role / 自定义 tool_calls)走专用修复:
        # 保留 tool 结果并归一化 assistant.tool_calls 为 OpenAI 原生形态,否则
        # 第 2 轮起请求必 400(此前 tool 结果被剥 + tool_calls 缺 type/function)。
        # chat API 消息(无 tool role)走原 repair_messages,行为不变。
        if _is_agent_loop_messages(messages):
            repaired_messages, repair_removed = _repair_agent_loop_messages(messages)
            if repair_removed > 0:
                logger.info("agent_loop repair 修复 %d 条异常消息", repair_removed)
        else:
            repaired_messages, repair_removed, _ = repair_messages(messages, keep_trailing_user=True)
            if repair_removed > 0:
                logger.info("repair_messages 修复 %d 条异常消息", repair_removed)
        trimmed_messages = trim_messages(repaired_messages)

        # 可选 token 压缩(P3-1,token_compaction.py 集成):
        # 在 trim_messages 之后、litellm.acompletion 之前调用,压缩长上下文。
        # 启用条件:settings.token_compaction_enabled=True 且 token 数 > 阈值 且 非 stub 且无 tools
        # 失败时降级用原 messages,不阻塞主流程
        trimmed_messages, compaction_info = await self._apply_token_compaction(
            trimmed_messages, used_model, has_tools="tools" in kwargs
        )

        # 厂商原生适配器(可选增强):当请求含 tools(function calling)时,
        # 优先用厂商原生 API 以保留格式差异(Anthropic tool_use / Gemini functionDeclarations 等),
        # 失败时 fallback 到 LiteLLM 通用路径。
        if "tools" in kwargs and not self._is_stub_mode() and forced_account_pool_target(used_model) is None:
            provider = await self._get_provider(used_model, owner_uuid)
            if provider is not None:
                # TEMP-FIX(ai-feed): lazy import 绕过循环导入,跑完回退
                from ..providers.base_provider import ProviderError
                _native_metrics_t0 = time.perf_counter()
                _native_provider_code = _model_to_provider_code(used_model)
                try:
                    # P1 修复(2026-08-06): 用浅拷贝再 pop,避免破坏原 kwargs,
                    # 防止 ProviderError fallback 到 LiteLLM 时 tools 丢失导致 function calling 失效。
                    # 2026-10-20 修复:原生适配器调用此前未过 provider_slot 并发闸,
                    # stepfun 带 tools 的非流式主路径直接冲过免费档并发帽 5 → 429 自伤。
                    # 与 LiteLLM 分支(L2545)对齐:用闸包住整次上游调用。
                    provider_kwargs = dict(kwargs)
                    tools = provider_kwargs.pop("tools", None)
                    async with provider_slot(_native_provider_code):
                        native_result = await provider.complete(
                            trimmed_messages, used_model, tools=tools, **provider_kwargs
                        )
                    # AIS-067:先判业务错误再记账。部分 provider(Gemini 安全拦截等)
                    # 以 {"error": True, ...} 表示失败,旧实现无条件 status='ok' + 记成本,
                    # 拦截被计为成功且无 fallback;这里转为 ProviderError 走 LiteLLM fallback。
                    if native_result.get("error"):
                        raise ProviderError(
                            f"厂商适配器业务错误(model={used_model}): "
                            f"{str(native_result.get('message') or native_result.get('error'))[:300]}",
                            502,
                        )
                    if is_relay_error_body(str(native_result.get("content") or "")):
                        raise ProviderError(
                            "上游网关返回错误正文: "
                            + relay_error_message(str(native_result.get("content") or ""))[:300],
                            502,
                        )
                    # 观测收口(2026-10-18):原生适配器路径此前直接 return、零埋点——
                    # 调用次数/token/延迟/成本全不入 ihui_llm_*,与 LiteLLM 路径双标。
                    # 成本用 _estimate_cost_usd 第二档估算(与 LiteLLM 路径同口径),
                    # 取不到传 None(宁缺毋假);失败仍 fallback LiteLLM 不受影响。
                    _native_usage = native_result.get("usage") or {}
                    record_llm_outcome(
                        _metrics_provider(used_model),
                        used_model,
                        status='ok',
                        usage=_native_usage,
                        duration_seconds=time.perf_counter() - _native_metrics_t0,
                        cost_usd=_estimate_cost_usd(used_model, _native_usage),
                    )
                    _emit_llm_call_log(
                        billing_user_id=billing_user_id,
                        model=used_model,
                        provider=_metrics_provider(used_model),
                        status="success",
                        messages=trimmed_messages,
                        response_text=native_result.get("content"),
                        usage=_native_usage,
                        duration_seconds=time.perf_counter() - _native_metrics_t0,
                        cost_usd=_estimate_cost_usd(used_model, _native_usage),
                        cost_source="price_table",
                        key_pool_id=None,
                        attempt=_pool_retry,
                        call_route="native",
                        leg_primary=_call_route_primary,
                        combo_name=_combo_name,
                        native_adapter=True,
                        model_requested=model,
                        conversation_id=conversation_id,
                    )
                    return native_result
                except ProviderError as e:
                    logger.warning(
                        "厂商适配器调用失败(model=%s): %s, fallback LiteLLM",
                        used_model,
                        e,
                    )
                except Exception as e:  # noqa: BLE001 - 原生适配器异常统一降级
                    # AIS-065:原生适配器不只抛 ProviderError(httpx/JSON/取值错误
                    # 会直接冒到路由成 500),旧实现只捕 ProviderError ⇒ fallback 失效。
                    # 这里统一降级;CancelledError 属 BaseException 不会被吞。
                    logger.warning(
                        "厂商适配器异常(model=%s, %s): %s, fallback LiteLLM",
                        used_model,
                        type(e).__name__,
                        e,
                    )

        if self._is_stub_mode():
            db_result = await _resolve_from_db(used_model, owner_uuid)
            if not db_result:
                last_user = ""
                for msg in reversed(messages):
                    if msg.get("role") == "user":
                        last_user = str(msg.get("content", ""))
                        break
                return {
                    "content": (
                        "[stub] AI 服务未配置 API key,返回模拟响应。"
                        f"最后一条用户消息: {last_user[:200]}"
                    ),
                    "model": used_model,
                    "usage": {"prompt_tokens": 0, "completion_tokens": 0, "total_tokens": 0},
                    "stub": True,
                }
            api_key, api_base, real_model, current_config_id = db_result
            current_key_pool_id: str | None = None
        else:
            api_key, api_base, real_model, current_key_pool_id, current_config_id = (
                await self._resolve(used_model, owner_uuid)
            )

        _metrics_t0 = time.perf_counter()
        try:
            import litellm

            if _openrouter_free_quota_exhausted(used_model):
                raise RuntimeError(
                    "HTTP 429 quota exceeded: OpenRouter 免费模型今日额度已用尽"
                )
            if not api_key:
                # 零成本 provider(pollinations/llm7/aihorde 等)本来就不需要 key,
                # `_resolve` 返回 None 是正常形态;不能按"未配置"直接 422。
                # 传占位符而不是空值:非流式 LiteLLM 需要显式 api_key 才肯发 OpenAI 兼容请求。
                if _is_zero_cost_model(used_model):
                    api_key = "no-key-required"
                else:
                    raise ValueError(
                        f"模型 {used_model} 对应的 provider API key 未配置,请在 .env 或 ai_model_config 表中设置"
                    )
            call_kwargs: dict[str, Any] = {"model": real_model, "messages": trimmed_messages}
            call_kwargs["api_key"] = api_key
            if api_base:
                call_kwargs["api_base"] = api_base
            # 按 provider capability 设默认 timeout(NVIDIA NIM=120s / Cloudflare=60s / 其他=30s)
            # 替代旧硬编码 nvidia 前缀 120s timeout 判断(P0 Phase A)
            provider_code = _model_to_provider_code(used_model)
            # admin 账号池反代是 OpenAI 兼容网关,工具参数要原样到达选号层。
            # 按原厂商(如 zhipu)过滤会把 tools 拆掉,或按 ihui_relay 改走文本桥。
            if is_account_pool_base(api_base):
                provider_code = "openai"
            # developer/tool 角色降级(2026-12-01):第三方兼容网关只认 system/user/assistant。
            call_kwargs["messages"] = _degrade_openai_compat_messages(
                call_kwargs["messages"], provider_code
            )
            cap = get_provider_cap(provider_code)
            call_kwargs["timeout"] = cap.default_timeout
            # 第十七批(遵循统一工程规范):provider 级韧性参数取代
            # 全局硬编码 num_retries=2 —— 排队型与低延迟 provider 不再同档。
            # 只补调用方没显式给的键,显式值永远优先。
            apply_provider_overrides(call_kwargs, provider_code)
            call_kwargs.update(kwargs)
            # 表头必须在调用方 kwargs 合并之后再合,否则会被调用方的
            # extra_headers 整个覆盖掉(env_headers 的值只存在于服务端环境变量)
            apply_provider_headers(call_kwargs, provider_code)
            # 批58:Responses 模型级 header 注入(默认 off,on 时才追加)
            if _llm_responses_headers_enabled_from_env():
                _apply_responses_headers(call_kwargs)
            # 按 capability 过滤不支持的参数(stream_usage/tools/response_format/temperature)
            filter_call_kwargs(call_kwargs, provider_code, used_model)
            apply_account_pool_call(call_kwargs, api_base)
            # P3-3(2026-07-30):openrouter/ 前缀请求临时设置专用代理
            # 2026-08-01 P0:改为 async with + asyncio.Lock 防止并发 env var 竞态
            # 2026-10-19:provider_slot 并发槽(灭自伤:stepfun 免费档上游并发 5,
            # 本系统打到 6 ⇒ concurrency reached ⇒ combo 全灭)。闸在代理上下文
            # 外层:排队期间不占代理 env var,也不占上游连接。
            async with provider_slot(provider_code):
                async with _openrouter_proxy_context(used_model):
                    response = await litellm.acompletion(**call_kwargs)
            usage = response.usage
            usage_dict: dict[str, Any] = {}
            if usage is not None:
                usage_dict = (
                    usage.model_dump() if hasattr(usage, "model_dump") else dict(usage)
                )
            # P0-①(2026-09-18):LiteLLM 路径 usage 归一化——各厂商缓存字段
            # (OpenAI prompt_tokens_details.cached_tokens / Anthropic cache_read_*)
            # 统一为 cached_tokens/cache_creation_tokens,供 cost_ledger 缓存计价。
            usage_dict = normalize_usage(usage_dict)
            result: dict[str, Any] = {
                "content": response.choices[0].message.content,
                "model": response.model or used_model,
                "usage": usage_dict,
                "stub": False,
            }
            # G-200(2026-10-07):非流式调用也要把上游结束原因交出去——AgentLoopV2
            # 的续写判据在非流式/重试降级轮同样要问"这一轮是不是被 max_tokens 截断"。
            # 取不到/为空则不写键(缺席 = 判据不成立 = 不续写,绝不折成 stop)。
            _finish_reason = getattr(response.choices[0], "finish_reason", None)
            if _finish_reason:
                result["finish_reason"] = str(_finish_reason)
            # P3-1 token 压缩信息(仅在压缩启用且成功时存在,前端/监控可读)
            if compaction_info is not None:
                result["compaction"] = compaction_info
            reasoning = getattr(response.choices[0].message, "reasoning_content", None)
            if reasoning:
                result["reasoning"] = reasoning
            # 2026-08-07 修复(stepfun 推理模型兼容):推理模型的 message.content 常为空,
            # 实际回复在 reasoning_content。ai_tutor 等 JSON 服务依赖 content,
            # content 为空会导致 _extract_json('') 解析失败 → 返回空 answer。
            # 降级策略:content 为空且 reasoning 存在时,用 reasoning 兜底 content。
            if not (result.get("content") or "").strip() and reasoning:
                result["content"] = reasoning
            # 网关/号池把失败原因写成普通正文（`[error] ...`）时，不能当成功回复
            # 返回并记 healthy；抛出后走统一失败分支/降级链，由调用方逐级换模型。
            if is_relay_error_body(str(result.get("content") or "")):
                raise RuntimeError(
                    "上游网关返回错误正文: "
                    + relay_error_message(str(result.get("content") or ""))[:300]
                )
            # 提取 tool_calls(OpenAI function calling 格式)
            raw_tool_calls = getattr(response.choices[0].message, "tool_calls", None)
            if raw_tool_calls:
                converted_tool_calls = []
                for tc in raw_tool_calls:
                    item = {
                        "id": getattr(tc, "id", ""),
                        "type": "function",
                        "function": {
                            "name": tc.function.name,
                            "arguments": tc.function.arguments or "",
                        },
                    }
                    # Gemini 3 工具调用要求回传 thought_signature（extra_content）；
                    # LiteLLM 可能把它放在属性或 model_extra 中，透传避免第二轮丢签 400。
                    extra = getattr(tc, "extra_content", None)
                    if extra is None:
                        model_extra = getattr(tc, "model_extra", None)
                        if isinstance(model_extra, dict):
                            extra = model_extra.get("extra_content")
                    if extra:
                        item["extra_content"] = extra
                    converted_tool_calls.append(item)
                result["tool_calls"] = converted_tool_calls
            # P0-5c:号池 key 调用成功 → 标记 healthy(恢复 degraded/unknown 状态)
            if current_key_pool_id:
                await KeyPoolSelector.mark_key_healthy(current_key_pool_id)
            # 观测收口(2026-10-17 立):此前 record_llm_call 定义了却零调用点,
            # 生产 Prometheus 上 ihui_llm_* 全仓 30 天 0 条时序,AI 大屏整片 No data。
            # 成本取不到时传 None(宁缺毋假),不影响业务。
            _cost_usd: float | None = None
            _cost_source: str | None = None
            try:
                _cost_usd = float(litellm.completion_cost(completion_response=response))
                _cost_source = "litellm"
            except Exception:
                _cost_usd = None
            if not _cost_usd:
                _cost_usd = _estimate_cost_usd(used_model, usage_dict)
                _cost_source = "price_table" if _cost_usd else None
            record_llm_outcome(
                _metrics_provider(used_model),
                used_model,
                status='ok',
                usage=usage_dict,
                duration_seconds=time.perf_counter() - _metrics_t0,
                cost_usd=_cost_usd,
            )
            _emit_llm_call_log(
                billing_user_id=billing_user_id,
                model=used_model,
                provider=_metrics_provider(used_model),
                status="success",
                messages=trimmed_messages,
                response_text=result.get("content"),
                usage=usage_dict,
                duration_seconds=time.perf_counter() - _metrics_t0,
                cost_usd=_cost_usd,
                cost_source=_cost_source,
                key_pool_id=current_key_pool_id,
                config_id=current_config_id,
                attempt=_pool_retry,
                call_route=_call_route,
                leg_primary=_call_route_primary,
                combo_name=_combo_name,
                model_requested=model,
                conversation_id=conversation_id,
            )
            # 应调未调判据(2026-11-08):带 tools 却拿回 tool_calls=null,且正文出现伪工具
            # 调用痕迹(<tool_call> / <function= / 声称已执行且附代码块或路径)→ 判该端点工具
            # 能力不成立:记一次实证失败并直接换到"实证支持工具调用"的模型,不在本端点重试。
            # 注意:不带痕迹的纯文本回答不算失败(模型可以合法地不需要工具)。
            if _has_tools and not result.get("tool_calls"):
                _trace = detect_pseudo_tool_trace(str(result.get("content") or ""))
                if _trace:
                    _provider_code = await _resolve_provider_code(used_model)
                    await record_tool_capability_verdict(
                        model_id=used_model,
                        provider_code=_provider_code,
                        verdict="failed",
                        trace_kind=_trace,
                        source="runtime",
                    )
                    logger.warning(
                        "LLM 端点应调未调(model=%s, provider=%s, trace=%s):"
                        "带 tools 却无 tool_calls,判工具能力不成立",
                        used_model, _provider_code, _trace,
                    )
                    if _skip_fallback:
                        return {
                            "content": "",
                            "model": used_model,
                            "stub": False,
                            "error": True,
                            "errorCode": "MODEL_TOOL_CAPABILITY_UNVERIFIED",
                            "errorMessage": (
                                f"端点返回伪工具调用痕迹({_trace})且无实证工具能力,"
                                "拒绝把文本当作执行结果"
                            ),
                        }
                    fb_result = await fallback_router.complete_with_fallback(
                        trimmed_messages,
                        used_model,
                        primary_error=f"pseudo_tool_trace:{_trace}",
                        billing_user_id=billing_user_id,
                        conversation_id=conversation_id,
                        tools=kwargs.get("tools"),
                    )
                    if not fb_result.get("error"):
                        fb_result["fallback_used"] = True
                        fb_result["fallback_primary"] = used_model
                        return fb_result
                    return {
                        "content": "",
                        "model": used_model,
                        "stub": False,
                        "error": True,
                        "errorCode": "MODEL_TOOL_CAPABILITY_UNVERIFIED",
                        "errorMessage": (
                            f"端点返回伪工具调用痕迹({_trace}),且无实证支持的故障转移模型: "
                            f"{fb_result.get('error') or fb_result.get('errorMessage') or '无可用候选'}"
                        ),
                    }
            return result
        except Exception as e:
            # 观测收口:换 key 递归/换模型 fallback 会各自再记一次,所以
            # ihui_llm_calls_total 的量纲是"上游尝试次数",不是会话次数。
            _err_status = llm_error_status(e)
            # 观测可诊断性修复(2026-10-20):此前只把错误写入指标、不记日志,
            # 导致 agnes 等无号池 provider 返回 4xx 时异常文本被静默丢弃
            # (指标里 agnes 4xx 累加却零日志可溯源)。此处统一在错误处理入口
            # 记一条 warning(含 model/provider/状态码),确保每次上游失败至少
            # 有一条可检索文本轨迹,不依赖后续号池/故障转移分支是否命中。
            _http_status = getattr(e, "status_code", None) or getattr(
                getattr(e, "response", None), "status_code", None
            )
            logger.warning(
                "LLM 上游调用失败(model=%s, provider=%s, status=%s, http=%s): %s",
                used_model,
                _metrics_provider(used_model),
                _err_status,
                _http_status,
                str(e)[:300],
            )
            # 当场记账(2026-11-18 立,与流式失败分支同一出口、同一判据)
            try:
                from ..services.model_health import model_health as _mh

                _mh.record_runtime_failure(
                    str(used_model), str(e), int(_http_status or 0)
                )
            except Exception as _mh_err:  # pragma: no cover
                logger.debug("[model-health] runtime failure record skipped: %s", _mh_err)
            record_llm_outcome(
                _metrics_provider(used_model),
                used_model,
                status=(
                    'timeout'
                    if _err_status == 'timeout'
                    else 'connection'
                    if _err_status == 'connection'
                    else 'error'
                ),
                duration_seconds=time.perf_counter() - _metrics_t0,
                error_status=_err_status,
            )
            # 失败归因文案与错误码(safe_msg/err_code 计算上提:失败流水行要落
            # **脱敏后**的文本,而不是另起第二份脱敏/归因判据——同一段计算同时喂
            # 流水行与后面的 fallback/combo 分支闸门,口径唯一。)
            safe_msg = str(e)
            err_code = "LLM_ERROR"
            if "API key 未配置" in safe_msg or "未配置" in safe_msg:
                err_code = "MODEL_NOT_CONFIGURED"
            elif "NotImplemented" in safe_msg:
                err_code = "PROVIDER_NOT_IMPLEMENTED"
            else:
                for key_field in ("api_key", "apikey", "authorization"):
                    if key_field in safe_msg.lower():
                        safe_msg = f"LLM 调用失败(含敏感信息已脱敏): {type(e).__name__}"
                        break
            # 流水收口(失败路径同样逐条落行,不丢):换 key/换模型会各自再落一行,
            # 与 ihui_llm_calls_total 的"上游尝试次数"量纲一致。
            _emit_llm_call_log(
                billing_user_id=billing_user_id,
                model=used_model,
                provider=_metrics_provider(used_model),
                status="error",
                messages=trimmed_messages,
                duration_seconds=time.perf_counter() - _metrics_t0,
                http_status=_http_status,
                error_message=safe_msg,
                error_kind=_err_status,
                key_pool_id=current_key_pool_id,
                config_id=current_config_id,
                attempt=_pool_retry,
                call_route=_call_route,
                leg_primary=_call_route_primary,
                combo_name=_combo_name,
                model_requested=model,
                conversation_id=conversation_id,
            )
            # P0-5c:号池故障转移 — 标记失败 + 递归重试(最多 3 次,换 key 再试)
            # 重试优先于 FallbackRouter/ComboRouter(同模型换 key < 换模型兜底)
            # AIS-070:加错误类型过滤与退避。旧实现对任意异常(400 参数/401 鉴权/
            # 上下文超限/超时)都烧满 3 个 key 并把好 key 标 failed;429 连打还会
            # 放大封禁。现在只对"换 key 有意义"的错误(429/5xx/超时/网络/无状态码)
            # 重试,并按服务端 Retry-After hint(ProviderError.retry_after_s)退避,
            # 无 hint 用 0.5s 起步的指数退避(封顶 30s)。
            _pool_err_retryable = (
                _http_status is None
                or _http_status >= 500
                or _http_status == 429
                or _err_status in ("timeout", "connection")
            )
            if current_key_pool_id is not None and _pool_retry < 3:
                if not _pool_err_retryable:
                    logger.info(
                        "[key_pool] key %s 错误类型(http=%s, kind=%s)换 key 无意义,不再重试",
                        current_key_pool_id, _http_status, _err_status,
                    )
                else:
                    await KeyPoolSelector.mark_key_failed(current_key_pool_id, str(e))
                    _retry_hint_s = getattr(e, "retry_after_s", None)
                    _backoff = (
                        max(0.5, min(float(_retry_hint_s), 30.0))
                        if _retry_hint_s
                        else min(0.5 * (2 ** _pool_retry), 30.0)
                    )
                    logger.info(
                        "[key_pool] key %s 失败(retry %d/3),退避 %.1fs 后换 key 重试: %s",
                        current_key_pool_id, _pool_retry + 1, _backoff, str(e)[:200],
                    )
                    await asyncio.sleep(_backoff)
                    return await self.complete(
                        messages,
                        model=model,
                        owner_uuid=owner_uuid,
                        billing_user_id=billing_user_id,
                        conversation_id=conversation_id,
                        _call_route=_call_route,
                        _call_route_primary=_call_route_primary,
                        _combo_name=_combo_name,
                        _skip_fallback=_skip_fallback,
                        _pool_retry=_pool_retry + 1,
                        **kwargs,
                    )
            # P3-3 OpenRouter 403 failover(2026-07-30):openrouter/<model> 返回 403 时,
            # 自动 failover 到 agnes/<model>(同模型换 provider,优先于 FallbackRouter 换模型)
            # _is_openrouter_403_error 天然防递归:agnes/ 前缀不匹配 openrouter/ 判断
            if (
                settings.openrouter_failover_to_agnes
                and _is_openrouter_403_error(used_model, e)
                and not _skip_fallback
            ):
                agnes_model = _failover_openrouter_to_agnes(used_model)
                if agnes_model:
                    logger.info(
                        "OpenRouter 403 failover: %s → %s",
                        used_model, agnes_model,
                    )
                    try:
                        LLM_FALLBACK_TRIGGERED.labels(
                            primary_model=used_model,
                            backup_model=agnes_model,
                            reason="openrouter_403",
                        ).inc()
                    except Exception as metric_err:
                        logger.warning("LLM_FALLBACK 指标记录失败(忽略): %s", metric_err)
                    return await self.complete(
                        messages,
                        model=agnes_model,
                        owner_uuid=owner_uuid,
                        billing_user_id=billing_user_id,
                        conversation_id=conversation_id,
                        _call_route="openrouter_failover",
                        _call_route_primary=used_model,
                        _combo_name=_combo_name,
                        **kwargs,
                    )
            # FallbackRouter 接入:LLM_ERROR 且未跳过 fallback 时,
            # 自动尝试 fallbacks 配置中的备用 provider(如 stepfun 故障 → agnes 兜底)
            # 额度耗尽时即使没配静态 fallbacks 也要进(候选由替代通道动态补齐)
            quota_exhausted_hit = False
            if (
                err_code in _STREAM_FALLBACK_TRIGGER_CODES
                and not _skip_fallback
                and (
                    fallback_router._configs
                    or fallback_router._default_fallbacks
                    or is_quota_exhaustion_error(e)
                )
            ):
                fb_result = await fallback_router.complete_with_fallback(
                    trimmed_messages, used_model, primary_error=e,
                    billing_user_id=billing_user_id,
                    conversation_id=conversation_id,
                    combo_name=_combo_name,
                    tools=kwargs.get("tools"),
                )
                if not fb_result.get("error"):
                    fb_result["fallback_used"] = True
                    fb_result["fallback_primary"] = used_model
                    # P3-2 指标埋点:fallback 触发 + 成功
                    backup_model = fb_result.get("model", "unknown")
                    try:
                        LLM_FALLBACK_TRIGGERED.labels(
                            primary_model=used_model,
                            backup_model=backup_model,
                            reason=classify_fallback_reason(e),
                        ).inc()
                        LLM_FALLBACK_SUCCESS.labels(
                            primary_model=used_model,
                            backup_model=backup_model,
                        ).inc()
                    except Exception as metric_err:
                        logger.warning("LLM_FALLBACK 指标记录失败(忽略): %s", metric_err)
                    return fb_result
                # P3-2 指标埋点:fallback 触发 + 失败(所有备用 provider 均失败)
                try:
                    LLM_FALLBACK_TRIGGERED.labels(
                        primary_model=used_model,
                        backup_model="all_failed",
                        reason=classify_fallback_reason(e),
                    ).inc()
                    LLM_FALLBACK_FAILURE.labels(
                        primary_model=used_model,
                        backup_model="all_failed",
                    ).inc()
                except Exception as metric_err:
                    logger.warning("LLM_FALLBACK 指标记录失败(忽略): %s", metric_err)
                if fb_result.get("quota_exhausted"):
                    # 透传"哪家、因为什么",否则调用方只看到主通道那一条上游错误
                    safe_msg = f"{safe_msg} | {fb_result.get('error')}"
                    # 单独标记而非直接改 err_code:err_code 还兼作下面 ComboRouter 分支的闸门,
                    # combo 是显式配置的多级链,额度穷尽后仍应照试。
                    quota_exhausted_hit = True

            # P0-1 Combo 多级 fallback 接入(2026-07-30 立,超越 OmniRoute):
            # FallbackRouter 单层 fallback 失败后,若 primary model 在某个 combo 链中,
            # 尝试 ComboRouter(priority/cheapest/fusion 三策略)。ComboRouter 内部会
            # 透传 _skip_fallback=True 防递归。
            if err_code == "LLM_ERROR" and not _skip_fallback:
                combo = _get_combo_router()
                if combo:
                    # 找到 primary 所属的 combo 链(若配置了)
                    combo_name = combo.find_combo_for_model(used_model)
                    if combo_name:
                        logger.info(
                            "Combo fallback 触发: primary=%s combo=%s",
                            used_model, combo_name,
                        )
                        try:
                            combo_result = cast(
                                "dict[str, Any]",
                                await combo.route_with_combo(
                                    messages=trimmed_messages,
                                    combo_name=combo_name,
                                    primary=used_model,
                                    billing_user_id=billing_user_id,
                                    conversation_id=conversation_id,
                                    _call_route="combo",
                                    _call_route_primary=used_model,
                                    _combo_name=combo_name,
                                    **kwargs,
                                ),
                            )
                            if not combo_result.get("error"):
                                combo_result["combo_used"] = combo_name
                                combo_result["combo_primary"] = used_model
                                return combo_result
                            logger.warning(
                                "Combo fallback 全部失败(combo=%s): %s",
                                combo_name,
                                combo_result.get("error") or combo_result.get("error_message"),
                            )
                        except Exception as combo_err:
                            logger.warning(
                                "Combo fallback 异常(combo=%s): %s",
                                combo_name, combo_err,
                            )
            return {
                "content": "",
                "model": used_model,
                "usage": {},
                "stub": False,
                "error": True,
                "error_message": safe_msg,
                # 只在"确实因额度且同名+同族改道已穷尽"时给稳定码;普通 LLM 错误不受影响
                "errorCode": PROVIDER_QUOTA_EXHAUSTED if quota_exhausted_hit else err_code,
            }

    async def structured_completion(
        self,
        messages: list[dict[str, Any]],
        schema: dict[str, Any],
        model: str | None = None,
        *,
        owner_uuid: str | None = None,
        schema_name: str = "structured_response",
        max_retries: int = 1,
    ) -> dict[str, Any]:
        """强制 LLM 返回符合 JSON Schema 的结构化输出(G2 字典化闭环 PoC)。

        走 OpenAI 原生 `response_format: { type: "json_schema" }` 协议(其他厂商通过
        LiteLLM 适配)。返回解析后的 dict + 强 schema 校验,失败时返回 error dict(由
        调用方决定降级策略)。

        Args:
            messages: OpenAI 格式消息列表。
            schema: JSON Schema(Draft-07 子集),约束 LLM 输出结构。
            model: 模型名称,为空则使用默认模型。
            owner_uuid: 用户 UUID(走 ai_model_config 私有配置)。
            schema_name: schema 标识符(部分厂商用 name 区分不同 schema)。
            max_retries: 解析失败时的重试次数(不含首次)。

        Returns:
            成功:`{"tasks": [...], ...}` 解析后的 dict(无 error 字段)。
            失败:`{"error": True, "error_message": "..."}` 错误 dict。
        """
        # OpenAI 原生 json_schema 协议(LiteLLM 透传给各厂商)
        response_format = {
            "type": "json_schema",
            "json_schema": {
                "name": schema_name,
                "schema": schema,
                "strict": True,
            },
        }

        last_error: str = ""
        for attempt in range(max_retries + 1):
            result = await self.complete(
                messages,
                model=model,
                owner_uuid=owner_uuid,
                response_format=response_format,
            )

            if result.get("error"):
                last_error = result.get("error_message", "LLM 调用失败")
                if attempt < max_retries:
                    continue
                return {"error": True, "error_message": last_error}

            content = result.get("content", "")
            if not content:
                last_error = "LLM 返回空内容"
                if attempt < max_retries:
                    continue
                return {"error": True, "error_message": last_error}

            try:
                parsed = json.loads(content)
            except (json.JSONDecodeError, TypeError) as e:
                last_error = f"JSON 解析失败: {e}"
                if attempt < max_retries:
                    continue
                return {"error": True, "error_message": last_error}

            if not isinstance(parsed, dict):
                last_error = f"JSON 顶层非 object,实际类型: {type(parsed).__name__}"
                if attempt < max_retries:
                    continue
                return {"error": True, "error_message": last_error}

            # required 字段校验(JSON Schema 强制约束)
            if isinstance(schema, dict):
                required = schema.get("required", [])
                missing = [k for k in required if k not in parsed]
                if missing:
                    last_error = f"missing required fields: {missing}"
                    if attempt < max_retries:
                        continue
                    return {"error": True, "error_message": last_error}

                # additionalProperties: False 校验
                if schema.get("additionalProperties") is False:
                    allowed = set(schema.get("properties", {}).keys())
                    extra = [k for k in parsed if k not in allowed]
                    if extra:
                        last_error = f"unexpected fields: {extra}"
                        if attempt < max_retries:
                            continue
                        return {"error": True, "error_message": last_error}

            return parsed

        return {"error": True, "error_message": last_error or "unknown"}

    async def _astream_fallback_events(
        self,
        trimmed_messages: list[dict[str, Any]],
        used_model: str,
        error_message: str,
        *,
        billing_user_id: str | None = None,
        conversation_id: str | None = None,
        combo_name: str | None = None,
        tools: list[dict[str, Any]] | None = None,
    ) -> AsyncIterator[dict[str, Any]]:
        """流式主路径失败(未发任何 chunk)时的 FallbackRouter 兜底事件流。

        2026-08-22 立:厂商原生适配器路径(stepfun/* 必走 / 带 tools)此前直接透传
        error 事件并 return,绕过 LiteLLM 路径的流式兜底契约,导致默认模型
        stepfun/* 流式失败时零兜底。本 helper 与 LiteLLM 路径 except 块中的
        fallback 分支保持同一事件契约:
          fallback 通知事件(P4-2,前端感知模型切换)
          → chunk(10 字符/块)
          → done(fallback_used=True, fallback_primary=主模型);
        兜底不可用 / 全部失败时透传 error 事件(errorCode=LLM_ERROR)。
        """
        error_evt = {"type": "error", "message": error_message, "errorCode": "LLM_ERROR"}
        if (
            not fallback_router._configs
            and not fallback_router._default_fallbacks
            and not is_quota_exhaustion_error(error_message)
        ):
            yield error_evt
            return
        fb_reason = classify_fallback_reason(Exception(error_message))
        try:
            fb_result = await fallback_router.complete_with_fallback(
                trimmed_messages, used_model, primary_error=error_message,
                billing_user_id=billing_user_id,
                conversation_id=conversation_id,
                combo_name=combo_name,
                tools=tools,
            )
            if not fb_result.get("error"):
                fb_content = fb_result.get("content", "") or ""
                backup_model = fb_result.get("model", "unknown")
                try:
                    LLM_FALLBACK_TRIGGERED.labels(
                        primary_model=used_model,
                        backup_model=backup_model,
                        reason=fb_reason,
                    ).inc()
                    LLM_FALLBACK_SUCCESS.labels(
                        primary_model=used_model,
                        backup_model=backup_model,
                    ).inc()
                except Exception as metric_err:
                    logger.warning("LLM_FALLBACK 指标记录失败(忽略): %s", metric_err)
                # P4-2: 提前发送 fallback 通知事件,让前端感知模型切换(与 LiteLLM 路径一致)
                yield {
                    "type": "fallback",
                    "primary_model": used_model,
                    "backup_model": backup_model,
                    # 换到同族等效模型时 reason 变 'quota_equivalent'(既有字段,不新增键)
                    "reason": str(fb_result.get("fallback_reason") or fb_reason),
                }
                chunk_size = 10
                for i in range(0, len(fb_content), chunk_size):
                    yield {"type": "chunk", "content": fb_content[i : i + chunk_size]}
                yield {
                    "type": "done",
                    "model": backup_model,
                    "usage": fb_result.get("usage", {}),
                    "stub": False,
                    "fallback_used": True,
                    "fallback_primary": used_model,
                }
                return
            # 所有 fallback 均失败 → 指标埋点 + 透传原 error
            if fb_result.get("quota_exhausted"):
                # 透传"哪家、因为什么",否则调用方只看到主通道那一条上游错误
                error_evt = {
                    **error_evt,
                    "message": f"{error_message} | {fb_result.get('error')}",
                    "errorCode": str(fb_result.get("errorCode") or PROVIDER_QUOTA_EXHAUSTED),
                }
            try:
                LLM_FALLBACK_TRIGGERED.labels(
                    primary_model=used_model,
                    backup_model="all_failed",
                    reason=fb_reason,
                ).inc()
                LLM_FALLBACK_FAILURE.labels(
                    primary_model=used_model,
                    backup_model="all_failed",
                ).inc()
            except Exception as metric_err:
                logger.warning("LLM_FALLBACK 指标记录失败(忽略): %s", metric_err)
        except Exception as fb_err:
            logger.warning("astream fallback 失败: %s", fb_err)
            try:
                LLM_FALLBACK_TRIGGERED.labels(
                    primary_model=used_model,
                    backup_model="all_failed",
                    reason=fb_reason,
                ).inc()
                LLM_FALLBACK_FAILURE.labels(
                    primary_model=used_model,
                    backup_model="all_failed",
                ).inc()
            except Exception as metric_err:
                logger.warning("LLM_FALLBACK 指标记录失败(忽略): %s", metric_err)
        yield error_evt

    # 2026-08-29 修复:流式 tool_calls 分片累积函数(供 astream 两条路径共用)。
    # 此前 openai/stepfun 原生适配器把 {"type": "tool_call", "tool_calls": [分片]} 直接透传,
    # litellm 路径直接忽略 delta.tool_calls,导致调用方拿不到完整工具参数。
    # 统一改为按 index 累积,由 astream 在流结束前以完整 tool_calls 事件产出。
    @staticmethod
    def _normalize_tool_call_fragments(
        acc: dict[int, dict[str, Any]],
        fragments: list[Any],
    ) -> list[tuple[int, dict[str, Any]]]:
        """把单批 tool_calls 分片归一为 `(index, dict)` 序列。

        2026-11-05 立(逐分片直推):index 分配判据**只有这一份** —— `_accumulate_tool_calls`
        与 `tool_call_args_stream` 逐片腿共用,避免两处对「缺 index 的分片」分配出不同下标,
        导致前端按 index 建的卡片与完整 tool_calls 终态错配。返回的 dict 必带 index 键。

        支持两种分片形态:
        - provider 适配器产出的 dict 列表(openai_provider/stepfun_provider 的 tool_call 事件);
        - litellm delta.tool_calls 对象列表(遍历时归一化为 dict 再处理)。

        Args:
            acc: 累积字典 {index: 已合并的工具调用 dict},用于缺 index 时分配递增序号。
            fragments: 单个 chunk 内的 tool_calls 分片列表。
        """
        out: list[tuple[int, dict[str, Any]]] = []
        for frag in fragments:
            if frag is None:
                continue
            if not isinstance(frag, dict):
                # litellm delta.tool_calls 为对象 → 归一化为 dict
                fn = getattr(frag, "function", None)
                frag = {
                    "index": getattr(frag, "index", 0),
                    "id": getattr(frag, "id", None),
                    "type": getattr(frag, "type", None),
                    "function": {
                        "name": getattr(fn, "name", None) if fn is not None else None,
                        "arguments": getattr(fn, "arguments", None) if fn is not None else None,
                    },
                }
            try:
                idx = int(frag.get("index", 0))
            except (TypeError, ValueError):
                idx = 0
            # 2026-08-29 修复:非 OpenAI 分片格式(gemini/ollama 等)不带 index 字段,
            # 且一次事件给完整调用。若多个调用全部落到 index 0 会互相覆盖(name 被覆盖、
            # arguments 被错误拼接),故缺 index 时自动分配递增序号。
            if "index" not in frag or frag.get("index") is None:
                idx = max(acc.keys()) + 1 if acc else 0
                frag = {**frag, "index": idx}
            out.append((idx, frag))
        return out

    @staticmethod
    def _tool_call_args_delta_frames(
        store: dict[int, Any],
        normalized: list[tuple[int, dict[str, Any]]],
        *,
        provider: str = '',
        model: str = '',
        start_ts: float | None = None,
    ) -> list[dict[str, Any]]:
        """逐片直推腿:每片 arguments 到达即产一条 `tool-call-args-delta` 事件。

        复用 app/utils/tool_call_args.py 的 `accumulate_tool_call_arguments`(标准库自研的
        流式 JSON 修复),残缺/截断的 arguments 也能给出当前最好可用的部分对象,前端
        ToolCallCard 因此可在流未结束时渐进渲染入参。store 按本次 astream 调用独立持有,
        绝不跨会话共享。事件名与 payload 字段由 sse_contract.py 的契约看护。

        2026-11-05 可观测性:每批帧产出后上报埋点(分片数 + 首片时延),让生产可见
        "渐进渲染是否真在发生"。provider/model 由调用点透传,start_ts 取本轮 astream 开启时刻。
        """
        # 函数级 import:core 不模块级依赖 utils 之外的应用层,且与本仓既有
        # 「函数级 import 防环」写法同形。
        from app.utils.tool_call_args import accumulate_tool_call_arguments

        frames: list[dict[str, Any]] = []
        for idx, frag in normalized:
            fn = frag.get("function") or {}
            fn = fn if isinstance(fn, dict) else {}
            name = fn.get("name") or ""
            piece = fn.get("arguments") or ""
            if not isinstance(piece, str):
                # 与 _accumulate_tool_calls 同款:gemini/ollama 等形态 arguments 为 dict
                try:
                    piece = json.dumps(piece, ensure_ascii=False)
                except (TypeError, ValueError):
                    piece = ""
            state = accumulate_tool_call_arguments(store, idx, name, piece)
            frames.append({
                "type": "tool-call-args-delta",
                "index": idx,
                "id": frag.get("id") or "",
                "name": name,
                "args": state.get("args"),
                "argsComplete": bool(state.get("complete")),
                "argsPartial": bool(state.get("partial")),
            })
        # 2026-11-05 可观测性:分片数 + 首片时延(从流开启到本批首片;单批时首片≈末片)。
        if frames:
            try:
                from app.middleware.llm_metrics import record_tool_call_args_delta

                _first_byte = (
                    time.perf_counter() - start_ts
                    if start_ts is not None
                    else 0.0
                )
                record_tool_call_args_delta(
                    provider=provider,
                    model=model,
                    frame_count=len(frames),
                    first_byte_seconds=_first_byte,
                )
            except Exception:  # 埋点失败绝不阻断主链路(与 llm_metrics 其他埋点同纪律)
                logger.debug("tool-call-args-delta 指标上报失败(已忽略)")
        return frames

    @staticmethod
    def _accumulate_tool_calls(
        acc: dict[int, dict[str, Any]],
        fragments: list[Any],
    ) -> None:
        """累积流式 tool_calls 分片为完整工具调用列表。

        OpenAI 流式 function calling 分片规则:
        - 同一 index 的首个分片携带 id/type/function.name,arguments 从首段开始;
        - 后续分片仅含该 index 的 arguments 增量片段(可能跨多个 chunk);
        - 因此同 index 的 id/type 直接覆盖,function.name 直接覆盖,function.arguments 字符串拼接。

        Args:
            acc: 累积字典 {index: 已合并的工具调用 dict},调用方在流开始时初始化。
            fragments: 单个 chunk 内的 tool_calls 分片列表。
        """
        for idx, frag in LLMGateway._normalize_tool_call_fragments(acc, fragments):
            entry = acc.setdefault(idx, {
                "index": idx,
                "id": "",
                "type": "function",
                "function": {"name": "", "arguments": ""},
            })
            if frag.get("id"):
                entry["id"] = frag["id"]
            if frag.get("type"):
                entry["type"] = frag["type"]
            fn = frag.get("function") or {}
            if isinstance(fn, dict):
                if fn.get("name"):
                    entry["function"]["name"] = fn["name"]
                arg_piece = fn.get("arguments") or ""
                if not isinstance(arg_piece, str):
                    # 非 OpenAI 流式分片(gemini/ollama 等)arguments 为 dict → 序列化拼接
                    try:
                        arg_piece = json.dumps(arg_piece, ensure_ascii=False)
                    except (TypeError, ValueError):
                        arg_piece = ""
                if arg_piece:
                    entry["function"]["arguments"] += arg_piece

    async def astream(
        self,
        messages: list[dict[str, Any]],
        model: str | None = None,
        *,
        owner_uuid: str | None = None,
        billing_user_id: str | None = None,
        conversation_id: str | None = None,
        # 2026-11-05 立(逐分片直推):默认 False ⇒ 逐片事件一帧不产,既有 astream
        # 消费方与断言零行为变化。需要渐进渲染的通道(llm.py generic 原生 FC 转发)
        # 显式置 True,每片 arguments 到达即多产一条 tool-call-args-delta。
        tool_call_args_stream: bool = False,
        _call_route: str = "direct",
        _call_route_primary: str | None = None,
        _combo_name: str | None = None,
        _pool_retry: int = 0,
        _skip_fallback: bool = False,
        **kwargs: Any,
    ) -> AsyncIterator[dict[str, Any]]:
        """流式调用 LLM,逐 token 产出。

        Args:
            billing_user_id: 鉴权主体,由 router 层显式下传(§5 认证不等于授权);
                缺主体 ⇒ 本次调用不写 llm_call_logs 行。
            conversation_id: 会话标识(llm_call_logs.conversation_id 列,可空)。
            _call_route/_call_route_primary/_combo_name: 内部参数,命中腿标记,
                进 llm_call_logs.metadata(见 services/llm_call_log_writer.py 键清单)。

        Yields:
            - {"type": "chunk", "content": "token 文本"}
            - {"type": "done", "model": ..., "usage": ..., "stub": bool}
            - {"type": "error", "message": ...}
        """
        # 与 complete 同源：本机代理失联时切直连，避免流式通道整体连接被拒。
        sanitize_dead_proxy_env()
        # 2026-08-06 立:'auto' 模型走跨厂商自动路由(用户反馈"应该是自动切换所有可使用的模型")
        # 历史:之前 fallback 到 settings.litellm_model(默认 stepfun/step-router-v1),
        #       step-router-v1 只在 Step 厂家内部路由,不跨厂商,违背"全模型智能路由"语义。
        # 修复:调 _resolve_auto_model 从 model_availability 全量可用模型池选最优,
        #       优先 zero_cost / LOCAL → cheap plan → premium,tool calling 场景额外筛 function calling 支持。
        # D208 更正(2026-10-01):与 complete() 同源,候选池头部改种默认链
        #       (gemini/gemini-3.8-flash + @cf/zai-org/glm-4.7-flash 兜底),llm7 已排除。
        if not model or model == "auto":
            used_model = await _resolve_auto_model(
                has_tools=bool(kwargs.get("tools")),
                messages=messages,
            )
        else:
            used_model = model
        # P38 跨端同步:先修复结构异常,再修剪窗口(防御性兜底,与 complete() 同源)。
        # agent loop 消息流(tool role / 自定义 tool_calls)走专用修复(见 complete()),
        # chat API 消息走原 repair_messages,行为不变。
        if _is_agent_loop_messages(messages):
            repaired_messages, repair_removed = _repair_agent_loop_messages(messages)
            if repair_removed > 0:
                logger.info("agent_loop repair 修复 %d 条异常消息(astream)", repair_removed)
        else:
            repaired_messages, repair_removed, _ = repair_messages(messages, keep_trailing_user=True)
            if repair_removed > 0:
                logger.info("repair_messages 修复 %d 条异常消息(astream)", repair_removed)
        trimmed_messages = trim_messages(repaired_messages)

        # 可选 token 压缩(P3-1,与 complete() 同源):流式也要支持压缩
        trimmed_messages, compaction_info = await self._apply_token_compaction(
            trimmed_messages, used_model, has_tools="tools" in kwargs
        )

        # #21(2026-12-03 立):开流前下发**真实请求侧**输入估算。
        # 这里已经拿到 ai-service 注入完的 system/workspace/交付物提示词与最终消息,
        # 再叠加 tools 定义,才是模型实际吃到的 prompt;网关层看不到 ai-service 注入的
        # 大段 system prompt,只能算出 40 余 token,会在首字时造成 42→2.1k 的断崖。
        # 本帧只用于前端流内展示,不参与结算,权威 usage 仍由流尾覆盖。
        _est_prompt = 0
        _est_tools = kwargs.get("tools")
        try:
            import litellm as _litellm_est

            _est_prompt = int(
                _litellm_est.token_counter(model=used_model, messages=trimmed_messages)
            )
            if _est_tools:
                _est_prompt += int(
                    _litellm_est.token_counter(
                        model=used_model,
                        text=json.dumps(_est_tools, ensure_ascii=False),
                    )
                )
        except Exception as _est_err:  # noqa: BLE001 - 估算失败不能挡住主聊天
            # provider 前缀模型(agnes/、pollinations/ 等)未必有 litellm 分词器,
            # 精确分词失败时退回项目内与 TS 完全同源的 cl100k BPE 估算。
            try:
                _est_prompt = int(estimate_messages_tokens(trimmed_messages))
                if _est_tools:
                    _est_prompt += max(
                        1, len(json.dumps(_est_tools, ensure_ascii=False)) // 4
                    )
            except Exception:
                _est_prompt = 0
            logger.debug("usage_estimate 精确分词失败,已退回 BPE 估算: %s", _est_err)
        if _est_prompt > 0:
            yield {
                "type": "usage_estimate",
                "promptTokens": _est_prompt,
                "estimated": True,
            }

        # 厂商原生适配器(可选增强):tools 存在或 StepFun 模型时优先用厂商原生流式 API。
        # StepFun 的 LiteLLM 集成存在 buffering 问题,直接使用原生 httpx 流式可确保逐 chunk 输出。
        provider_code = _model_to_provider_code(used_model)
        if (("tools" in kwargs) or provider_code == "stepfun") and not self._is_stub_mode():
            provider = await self._get_provider(used_model, owner_uuid)
            if provider is not None:
                # P1 修复(2026-08-06): 用浅拷贝再 pop,避免破坏原 kwargs 的 tools,
                # 确保后续 LiteLLM 路径仍能透传 tools(function calling)。
                provider_kwargs = dict(kwargs)
                tools = provider_kwargs.pop("tools", None)
                astream_iter = provider.astream(
                    trimmed_messages, used_model, tools=tools, **provider_kwargs
                )
                # 2026-08-22 修复:原生适配器路径此前直接透传全部事件并 return,
                # error 事件绕过 LiteLLM 路径的流式兜底契约(默认模型 stepfun/* 必走
                # 本路径,流式失败时零兜底)。对齐契约:未发任何 chunk 前收到 error →
                # _astream_fallback_events 兜底;已发 chunk 后的 error 透传(不可撤回)。
                native_sent_content = False
                # 2026-08-29 修复:tool_calls 分片累积(此前把分片事件直接透传,
                # 调用方拿不到完整参数)。分片不透传,循环结束后统一 yield。
                native_tool_acc: dict[int, dict[str, Any]] = {}
                # 逐分片直推腿:按本次 astream 调用独立持有,不跨会话共享。
                native_tool_args_store: dict[int, Any] = {}
                # 观测收口(2026-10-18):原生流式路径此前零埋点(调用/token/成本
                # 全不入 ihui_llm_*,与 LiteLLM 流式路径双标)。usage 由厂商适配器
                # 的 done 事件携带(如 alibaba_dashscope yield {"type":"done","usage":...}),
                # 取不到时以 litellm.token_counter 估算兜底(与 LiteLLM 流式路径同款)。
                _native_metrics_t0 = time.perf_counter()
                _native_final_usage: dict[str, Any] | None = None
                # usage 是否来自上游 done 事件(决定流水行 metadata.usage_estimated;
                # 兜底 token_counter 估算才是 estimated,不冒充上游真值)
                _native_usage_from_upstream = False
                # 2026-10-19 修复:原生流式分支此前只置 native_sent_content,
                # 未测量首 token 耗时,导致 ihui_llm_ttft_seconds 在 stepfun/工具
                # 原生路径上永不产出(与 LiteLLM 分支双标)。首个内容事件即记 TTFT。
                _native_ttft: float | None = None
                # AIS-002/003:终态信号显式记录。上游"已发内容后再报 error"与
                # "从未发 done"都不是成功,不能按正常耗尽记账/落 success 流水。
                _native_errored = False
                _native_error_message = ""
                _native_saw_done = False
                # AIS-002:是否已经透传过 error 事件(决定收口时要不要补终态帧)
                _native_error_frame_sent = False
                # 借来的异步生成器必须"谁借谁关":下面 error→fallback 分支那句
                # `yield …; return` 就是把 astream_iter 弃在半路的一型 —— 它此刻仍停在
                # provider 的 `async with client.stream(...)` 内部(见
                # app/providers/anthropic_provider.py 的 astream),不显式 aclose 就只能等
                # GC + loop.shutdown_asyncgens 才走它的 finally,连接留在半读态。
                # 唯一关停出口见 app/services/async_gen_close.py(幂等 + 绝不掩盖原异常)。
                # 函数级 import 是刻意的:core 不得模块级依赖 services(同 executor_switch.py
                # 的"红线 2"写法),否则 app.services/__init__ 反 import 本模块成环。
                from app.services.async_gen_close import aclose_async_gen

                try:
                    # 2026-10-20 修复:原生流式主路径此前未过 provider_slot 并发闸,
                    # stepfun 流式主流量直接冲过免费档并发帽 5 → 429 自伤。
                    # 与 LiteLLM 分支(L3304)对齐:闸包住整段流式消费(连接建立→流结束),
                    # 这才是真实的"在途请求"计数;只包 provider.astream(...) 调用会因
                    # 异步生成器惰性而不占闸(连接实际在首次 anext 才建立)。
                    async with provider_slot(provider_code):
                        async for evt in astream_iter:
                            # 2026-10-20 修复:原生流式错误事件此前无文本日志,
                            # 直接 fallback 兜底,导致 stepfun/agnes 4xx 在计数器涨但日志搜不到。
                            if isinstance(evt, dict) and evt.get("type") == "error":
                                logger.warning(
                                    "LLM 原生流式错误事件(model=%s, provider=%s, sent_before=%s): %s",
                                    used_model,
                                    _metrics_provider(used_model),
                                    native_sent_content,
                                    str(evt.get("message", ""))[:300],
                                )
                                _native_errored = True
                                _native_error_frame_sent = True
                                _native_error_message = str(
                                    evt.get("message", "") or ""
                                )[:2000]
                            if (
                                isinstance(evt, dict)
                                and evt.get("type") == "error"
                                and not native_sent_content
                            ):
                                # 流水收口(原生流式失败腿):本腿失败落一行(error),
                                # 兜底腿由 _astream_fallback_events 内部的 complete
                                # 各自再落行(尝试数口径,与指标一致)。
                                _emit_llm_call_log(
                                    billing_user_id=billing_user_id,
                                    model=used_model,
                                    provider=_metrics_provider(used_model),
                                    status="error",
                                    messages=trimmed_messages,
                                    duration_seconds=time.perf_counter() - _native_metrics_t0,
                                    error_message=str(evt.get("message", "") or "")[:2000],
                                    attempt=_pool_retry,
                                    call_route="native",
                                    leg_primary=_call_route_primary,
                                    combo_name=_combo_name,
                                    native_adapter=True,
                                    model_requested=model,
                                    conversation_id=conversation_id,
                                )
                                # 调用方显式接管降级链（总管 master fallback_models）时，
                                # 这里只把原生错误帧透传出去，不再自作主张切默认兜底模型：
                                # 否则内置兜底可能返回工具降级文本，绕过总管的逐候选切换。
                                if not _skip_fallback:
                                    async for fb_evt in self._astream_fallback_events(
                                        trimmed_messages,
                                        used_model,
                                        str(evt.get("message", "")) or "native provider stream failed",
                                        **(
                                            {
                                                "billing_user_id": billing_user_id,
                                                "conversation_id": conversation_id,
                                                "combo_name": _combo_name,
                                            }
                                            if billing_user_id
                                            else {}
                                        ),
                                        tools=kwargs.get("tools"),
                                    ):
                                        yield fb_evt
                                    return
                            if isinstance(evt, dict) and evt.get("type") == "tool_call":
                                # 2026-08-29 修复:tool_call 分片按 index 累积,不透传。
                                # 2026-11-05:开启逐分片直推时,先按同一份归一化判据取
                                # (index, frag),逐片产 args 态帧,再用**带 index 的同一批
                                # frag** 累积 —— 两腿下标恒一致,前端卡片不会错配。
                                _native_frags = evt.get("tool_calls") or []
                                if tool_call_args_stream:
                                    _normalized = self._normalize_tool_call_fragments(
                                        native_tool_acc, _native_frags
                                    )
                                    for _delta in self._tool_call_args_delta_frames(
                                        native_tool_args_store,
                                        _normalized,
                                        provider=_metrics_provider(used_model),
                                        model=used_model,
                                        start_ts=_native_metrics_t0,
                                    ):
                                        yield _delta
                                    self._accumulate_tool_calls(
                                        native_tool_acc, [f for _, f in _normalized]
                                    )
                                else:
                                    self._accumulate_tool_calls(native_tool_acc, _native_frags)
                                continue
                            if isinstance(evt, dict) and evt.get("type") in ("chunk", "reasoning"):
                                native_sent_content = True
                                if _native_ttft is None:
                                    _native_ttft = time.perf_counter() - _native_metrics_t0
                            if isinstance(evt, dict) and evt.get("type") == "done":
                                _native_saw_done = True
                                # AIS-002:上游以 done 帧收尾但 finishReason 表示
                                # 异常结束/内容被拦截时,同样不能按成功记账。
                                _native_fr = str(
                                    evt.get("finishReason")
                                    or evt.get("finish_reason")
                                    or ""
                                ).strip()
                                if _native_fr.lower() in _NATIVE_ERROR_FINISH_REASONS:
                                    _native_errored = True
                                    _native_error_message = _native_error_message or (
                                        f"native stream finishReason={_native_fr}"
                                    )
                            if isinstance(evt, dict) and evt.get("usage"):
                                _native_usage_raw = evt["usage"]
                                _native_final_usage = normalize_usage(_native_usage_raw)
                                _native_usage_from_upstream = True
                                # AIS-009:记账已经用归一结果,但下发帧此前仍是厂商原生
                                # 形态(Gemini camelCase)⇒ 下游 usage 帧/试用额度取不到
                                # prompt_tokens/total_tokens 恒 0。这里替换成归一 usage;
                                # 纯 snake_case 帧不替换,保持原有下发行为。
                                if isinstance(_native_usage_raw, dict) and any(
                                    _key in _native_usage_raw
                                    for _key in _GEMINI_NATIVE_USAGE_KEYS
                                ):
                                    evt = {**evt, "usage": _native_final_usage}
                            yield evt
                except Exception as exc:  # noqa: BLE001 - 上游生成器异常统一按失败收口
                    # AIS-002:provider 生成器可能先 yield 内容再 raise(而非产出
                    # error 事件)。旧实现让异常直接冒出 astream,调用方既拿不到终态帧、
                    # 也无从区分"正常结束"与"截断"。已产出内容 ⇒ 记失败并补终态帧;
                    # 未产出内容 ⇒ 维持原异常语义,交给路由层既有 fallback/错误处理。
                    if not native_sent_content:
                        raise
                    _native_errored = True
                    _native_error_message = f"{type(exc).__name__}: {exc}"[:2000]
                    logger.warning(
                        "LLM 原生流式异常(model=%s, provider=%s, sent_before=%s): %s",
                        used_model,
                        _metrics_provider(used_model),
                        native_sent_content,
                        _native_error_message,
                    )
                finally:
                    # return / 正常耗尽 / 消费者提前收流(GeneratorExit)三条出口都走这里;
                    # 已耗尽时 aclose 是合法 no-op,不会对正常完成路径做"二次回滚"。
                    await aclose_async_gen(
                        astream_iter, label="llm_gateway.astream native provider"
                    )
                # 观测收口(2026-10-18):正常耗尽的出口统一补埋点(错误出口已由
                # fallback/外层 except 各自记账,不在此重复);usage 取不到时
                # litellm.token_counter 估算兜底,成本走 _estimate_cost_usd 同口径。
                if _native_errored:
                    # AIS-002:已发内容后上游报 error 仍是失败 —— 旧实现无条件按
                    # "正常耗尽"记 status=ok 并落 success 流水,把失败请求计入
                    # 可用性/健康度与成本口径。这里改为 error,且不再写 success 行。
                    _native_err_usage = _native_final_usage or {}
                    record_llm_outcome(
                        _metrics_provider(used_model),
                        used_model,
                        status='error',
                        usage=_native_err_usage,
                        duration_seconds=time.perf_counter() - _native_metrics_t0,
                        ttft_seconds=_native_ttft,
                        cost_usd=_estimate_cost_usd(used_model, _native_err_usage),
                    )
                    _emit_llm_call_log(
                        billing_user_id=billing_user_id,
                        model=used_model,
                        provider=_metrics_provider(used_model),
                        status="error",
                        messages=trimmed_messages,
                        response_text=None,
                        usage=_native_err_usage,
                        duration_seconds=time.perf_counter() - _native_metrics_t0,
                        ttft_seconds=_native_ttft,
                        cost_usd=_estimate_cost_usd(used_model, _native_err_usage),
                        cost_source="price_table",
                        attempt=_pool_retry,
                        call_route="native",
                        leg_primary=_call_route_primary,
                        combo_name=_combo_name,
                        native_adapter=True,
                        model_requested=model,
                        conversation_id=conversation_id,
                        error_message=_native_error_message or "native stream error",
                    )
                    if native_tool_acc:
                        yield {
                            "type": "tool_calls",
                            "tool_calls": [
                                native_tool_acc[k] for k in sorted(native_tool_acc)
                            ],
                        }
                    if not _native_saw_done and not _native_error_frame_sent:
                        # AIS-002:异常路径没有 provider 的 error 帧可透传,这里补一条
                        # error 作为流终态,调用方才能区分"正常结束"与"中途截断"。
                        # error 事件路径已透传过 error 帧,不重复发。
                        yield {
                            "type": "error",
                            "message": _native_error_message
                            or "native stream error",
                        }
                    return
                if _native_final_usage is None:
                    try:
                        import litellm as _litellm_for_counter

                        _native_final_usage = {
                            "prompt_tokens": _litellm_for_counter.token_counter(
                                messages=trimmed_messages
                            ),
                        }
                    except Exception:
                        _native_final_usage = {}
                _native_usage_estimated = not _native_usage_from_upstream
                record_llm_outcome(
                    _metrics_provider(used_model),
                    used_model,
                    status='ok',
                    usage=_native_final_usage,
                    duration_seconds=time.perf_counter() - _native_metrics_t0,
                    ttft_seconds=_native_ttft,
                    cost_usd=_estimate_cost_usd(used_model, _native_final_usage),
                )
                _emit_llm_call_log(
                    billing_user_id=billing_user_id,
                    model=used_model,
                    provider=_metrics_provider(used_model),
                    status="success",
                    messages=trimmed_messages,
                    # response 原文:原生流式路径逐事件透传、未在本层累积文本,
                    # 如实落 NULL(response 列可空;不拿空串冒充"回复是空的")。
                    response_text=None,
                    usage=_native_final_usage,
                    duration_seconds=time.perf_counter() - _native_metrics_t0,
                    ttft_seconds=_native_ttft,
                    cost_usd=_estimate_cost_usd(used_model, _native_final_usage),
                    cost_source="price_table",
                    attempt=_pool_retry,
                    call_route="native",
                    leg_primary=_call_route_primary,
                    combo_name=_combo_name,
                    native_adapter=True,
                    model_requested=model,
                    usage_estimated=_native_usage_estimated,
                    conversation_id=conversation_id,
                )
                # 2026-08-29 修复:流结束前统一产出累积后的完整 tool_calls(按 index 排序)
                if native_tool_acc:
                    yield {
                        "type": "tool_calls",
                        "tool_calls": [native_tool_acc[k] for k in sorted(native_tool_acc)],
                    }
                if not _native_saw_done:
                    # AIS-003:多数原生 provider(openrouter/anthropic 等)不保证发 done——
                    # 上游未返回 usage chunk / 少发终止帧时生成器正常耗尽,旧实现直接
                    # return,llm.py 永远等不到终帧。这里统一合成 done(usage 取估算),
                    # 客户端才能区分"正常结束"与"被截断",收尾记账/中断判定不失效。
                    yield {
                        "type": "done",
                        "model": used_model,
                        "usage": _native_final_usage or {},
                        "stub": False,
                    }
                return

        if self._is_stub_mode():
            db_result = await _resolve_from_db(used_model, owner_uuid)
            if not db_result:
                result = await self.complete(
                    messages,
                    model=model,
                    owner_uuid=owner_uuid,
                    billing_user_id=billing_user_id,
                    conversation_id=conversation_id,
                    _call_route=_call_route,
                    _call_route_primary=_call_route_primary,
                    _combo_name=_combo_name,
                )
                content = result.get("content", "")
                chunk_size = 10
                for i in range(0, len(content), chunk_size):
                    yield {"type": "chunk", "content": content[i : i + chunk_size]}
                # P0-B(2026-09-18):stub 兜底转发 complete 的 tool_calls(此前只转发
                # content,function calling 场景经 astream 会静默丢工具调用,与
                # complete() 契约不一致;对齐原生适配器/litellm 路径的聚合 tool_calls
                # 事件形状)。
                if result.get("tool_calls"):
                    yield {"type": "tool_calls", "tool_calls": result["tool_calls"]}
                yield {
                    "type": "done",
                    "model": result.get("model", used_model),
                    "usage": result.get("usage", {}),
                    "stub": True,
                }
                return
            api_key, api_base, real_model, current_config_id = db_result
            current_key_pool_id: str | None = None
        else:
            api_key, api_base, real_model, current_key_pool_id, current_config_id = (
                await self._resolve(used_model, owner_uuid)
            )

        # 累积 content/reasoning,用于 provider 不返回 stream_usage 时估算 token
        # 必须在 try 块之前初始化:若 try 内 import/raise 在赋值前抛异常,
        # except 块需引用 accumulated_content 判断是否已发送 chunk(决定是否 fallback)
        # (2026-07-27 修复 UnboundLocalError:之前在 try 内 line 1048 赋值,
        #  litellm import 失败或 api_key 校验 raise 时 except 引用未定义变量)
        accumulated_content = ""
        accumulated_reasoning = ""
        _metrics_t0 = time.perf_counter()
        _ttft_seconds: float | None = None
        try:
            import litellm

            if _openrouter_free_quota_exhausted(used_model):
                raise RuntimeError(
                    "HTTP 429 quota exceeded: OpenRouter 免费模型今日额度已用尽"
                )
            if not api_key:
                # 同 complete():零成本 provider 无 key 是正常形态,不能按未配置抛错。
                if _is_zero_cost_model(used_model):
                    api_key = "no-key-required"
                else:
                    raise ValueError(
                        f"模型 {used_model} 对应的 provider API key 未配置,请在 .env 或 ai_model_config 表中设置"
                    )
            call_kwargs: dict[str, Any] = {
                "model": real_model,
                "messages": trimmed_messages,
                "stream": True,
            }
            # 默认开启 stream_usage 用于流式 usage 统计,
            # 不支持的 provider(NVIDIA/StepFun/Agnes/Ollama/CF)由下方 filter_call_kwargs 自动移除
            call_kwargs["stream_usage"] = True
            # 按 provider capability 设默认 timeout(NVIDIA NIM=120s / Cloudflare=60s / 其他=30s)
            # 替代旧硬编码 nvidia 前缀 120s timeout 判断(P0 Phase A)
            provider_code = _model_to_provider_code(used_model)
            # 与 complete() 同一口径:账号池反代按 OpenAI 兼容网关保留 tools。
            if is_account_pool_base(api_base):
                provider_code = "openai"
            # developer/tool 角色降级(2026-12-01):第三方兼容网关只认 system/user/assistant。
            call_kwargs["messages"] = _degrade_openai_compat_messages(
                call_kwargs["messages"], provider_code
            )
            cap = get_provider_cap(provider_code)
            call_kwargs["timeout"] = cap.default_timeout
            # 免费 provider (api_key 为占位符) 不传 api_key,走匿名访问避免 402
            if api_key and api_key not in ("no-key-required", "free"):
                call_kwargs["api_key"] = api_key
            if api_base:
                # 批58:LLM_PROVIDER_CONFIG_ENABLED on 时经强类型配置归一(去末尾斜杠)
                call_kwargs["api_base"] = (
                    _normalize_provider_api_base(api_base)
                    if _llm_provider_config_enabled_from_env()
                    else api_base
                )
            call_kwargs.update(kwargs)
            # 批58:Responses header 注入 + 流式装配流选项(默认 off,on 时才追加)
            if _llm_responses_headers_enabled_from_env():
                _apply_responses_headers(call_kwargs)
            if _llm_responses_assembly_enabled_from_env():
                _apply_responses_stream_options(call_kwargs)
            # 文本工具协议桥(2026-12-11):号池族流式同样只吐正文,
            # 请求侧把 tools 渲染进 system,响应侧在流尾统一解析
            # (与 complete 非流式共用 _text_tool_messages / _parse_text_tool_calls)。
            _text_tool_bridge = False
            _bridge_allowed_names: set[str] = set()
            if _should_text_bridge_tools(used_model) and call_kwargs.get("tools"):
                _bridge_tools = call_kwargs.pop("tools")
                logger.info(
                    "[tool_bridge] hit stream model=%s tools=%s",
                    used_model,
                    len(_bridge_tools or []),
                )
                call_kwargs.pop("tool_choice", None)
                call_kwargs["messages"] = _text_tool_messages(
                    call_kwargs["messages"], _bridge_tools
                )
                _bridge_allowed_names = {
                    str((t.get("function") or {}).get("name") or "")
                    for t in _bridge_tools
                    if isinstance(t, dict)
                }
                _bridge_allowed_names.discard("")
                _text_tool_bridge = True
            # 按 capability 过滤不支持的参数(stream_usage/tools/response_format/temperature)
            filter_call_kwargs(call_kwargs, provider_code, used_model)
            apply_account_pool_call(call_kwargs, api_base)
            # P3-3(2026-07-30):openrouter/ 前缀请求临时设置专用代理
            # 2026-08-01 P0:改为 async with + asyncio.Lock 防止并发 env var 竞态
            # 2026-10-19:provider_slot 并发槽(同 complete 路径理由)
            async with provider_slot(provider_code):
                async with _openrouter_proxy_context(used_model):
                    response = await litellm.acompletion(**call_kwargs)
            final_model = used_model
            final_usage: dict[str, Any] = {}
            # P0 修复:try/finally 确保客户端断开时显式关闭 litellm 响应流,防止 httpx 连接泄漏
            # 客户端中途断开 → GeneratorExit 从 async for 抛出,finally 仍会执行 aclose
            _stream_debug = True  # Force enable SSE debug logging
            _stream_last = time.perf_counter()
            _stream_count = 0
            # 2026-08-29 修复:litellm 流式 tool_calls 分片累积器(带 tools 的 astream 用),
            # 循环内累积 delta.tool_calls,流结束前统一以 tool_calls 事件产出。
            litellm_tool_acc: dict[int, dict[str, Any]] = {}
            # 逐分片直推腿:与 native 路径同形,按本次调用独立持有。
            litellm_tool_args_store: dict[int, Any] = {}
            _guard_fallback = False
            # G-425(2026-10-07 立,默认档"只提示"):最后一个非空 finish_reason(litellm
            # 在最终 chunk 的 choices[0].finish_reason 上给 length/stop/tool_calls/…),
            # 随 done 帧透传给端上判截断;缺席 = 上游没给,不造值。
            _finish_reason_seen: str | None = None
            # 网关错误正文守卫：首块先扣住，确认不是 `[error]`/`[错误]` 再吐给
            # 前端；确认是错误正文就清空已累计内容并按失败走降级链，避免把错误
            # 当模型回复展示并记成功。
            _relay_error_text = ""
            _pending_prefix = ""
            try:
                # D-AI-2 首 token / 中间帧独立超时(2026-11-13):此前只有 litellm 请求级
                # cap.default_timeout(L3973)整体闸,async for chunk 循环内无帧间超时 ——
                # 上游"首字节前挂死"或"发了若干帧后停止推进"两种卡死形态都只能等整体
                # timeout 兜底(慢且不区分阶段)。这里把 `async for chunk in response`
                # 改为手动驱动 __anext__ + asyncio.wait_for 包超时:首帧(含 TTFT)用更短
                # 的 _first_frame_timeout,后续帧用 _inter_frame_timeout。超时抛
                # asyncio.TimeoutError,落入本函数下方已有的 except Exception 统一收口
                # (partial_done/error 帧 + 流水 + 指标),不破坏现有整体 timeout 语义 ——
                # 帧 timeout 是"更快触发"的更细粒度闸,整体 cap.default_timeout 仍在。
                # _err_status_s 判据会把它归为 timeout 档(record_llm_outcome status='timeout')。
                _first_frame_timeout = min(cap.default_timeout, 30.0)
                _inter_frame_timeout = min(cap.default_timeout, 60.0)
                _chunk_iter = response.__aiter__()
                _awaiting_first_frame = True
                while True:
                    try:
                        chunk = await asyncio.wait_for(
                            _chunk_iter.__anext__(),
                            timeout=(
                                _first_frame_timeout
                                if _awaiting_first_frame
                                else _inter_frame_timeout
                            ),
                        )
                    except StopAsyncIteration:
                        break
                    _awaiting_first_frame = False
                    if _is_stream_timeout_guard(chunk):
                        # 极速API 流式+tools 降级:45s 后仅回超时占位块。
                        # 放弃该流(下方 finally 关闭底层连接),改走非流式回退。
                        _guard_fallback = True
                        llm_stream_interrupt_total.labels(
                            provider=_metrics_provider(used_model),
                            model=used_model,
                            reason='timeout_guard',
                        ).inc()
                        logger.warning(
                            "[llm_gateway] %s 流式返回 timeout-guard 占位(上游流式降级),自动回退非流式",
                            used_model,
                        )
                        break
                    if hasattr(chunk, "choices") and chunk.choices:
                        delta = chunk.choices[0].delta
                        # G-425:记最后一个非空 finish_reason(流式末帧才带,usage 帧 choices 可能为空)
                        _fr = getattr(chunk.choices[0], "finish_reason", None)
                        if _fr:
                            _finish_reason_seen = str(_fr)
                        token = getattr(delta, "content", None)
                        if token:
                            was_first = not accumulated_content
                            accumulated_content += token
                            if is_relay_error_body(accumulated_content):
                                _relay_error_text = accumulated_content
                                break
                            if _ttft_seconds is None:
                                _ttft_seconds = time.perf_counter() - _metrics_t0
                            if _stream_debug:
                                _stream_count += 1
                                now = time.perf_counter()
                                logger.debug(
                                    "[SSE-DEBUG] backend chunk #%s interval=%.1fms token=%r",
                                    _stream_count,
                                    (now - _stream_last) * 1000,
                                    token,
                                )
                                _stream_last = now
                            # 文本协议桥:正文先进缓冲,流尾解析后再交付(否则用户先看到代码块)
                            if not _text_tool_bridge:
                                if was_first:
                                    _pending_prefix = token
                                elif _pending_prefix:
                                    _pending_prefix += token
                                if _pending_prefix:
                                    if not could_be_relay_error_prefix(_pending_prefix):
                                        yield {"type": "chunk", "content": _pending_prefix}
                                        _pending_prefix = ""
                                else:
                                    yield {"type": "chunk", "content": token}
                        reasoning_token = getattr(delta, "reasoning_content", None)
                        if reasoning_token:
                            accumulated_reasoning += reasoning_token
                            yield {"type": "reasoning", "content": reasoning_token}
                        # 2026-08-29 修复:litellm 路径此前忽略 delta.tool_calls,
                        # 带 tools 的 astream 拿不到 LLM 工具决策。分片按 index 累积。
                        delta_tool_calls = getattr(delta, "tool_calls", None)
                        if delta_tool_calls:
                            if tool_call_args_stream:
                                # litellm 分片是对象列表,归一化判据与累积腿共用一份
                                _normalized = self._normalize_tool_call_fragments(
                                    litellm_tool_acc, delta_tool_calls
                                )
                                for _delta in self._tool_call_args_delta_frames(
                                    litellm_tool_args_store,
                                    _normalized,
                                    provider=_metrics_provider(used_model),
                                    model=used_model,
                                    start_ts=_metrics_t0,
                                ):
                                    yield _delta
                                self._accumulate_tool_calls(
                                    litellm_tool_acc, [f for _, f in _normalized]
                                )
                            else:
                                self._accumulate_tool_calls(litellm_tool_acc, delta_tool_calls)
                    if hasattr(chunk, "usage") and chunk.usage:
                        try:
                            final_usage = (
                                chunk.usage.model_dump()
                                if hasattr(chunk.usage, "model_dump")
                                else dict(chunk.usage)
                            )
                        except Exception as e:
                            logger.debug("chunk usage 序列化失败: %s", e)
                    if hasattr(chunk, "model") and chunk.model:
                        final_model = chunk.model
            except GeneratorExit:
                # 客户端断开:消费者 aclose() 本生成器,GeneratorExit 抛在上面 yield 处。
                # 它不是 Exception,下面流式失败的 except Exception 抓不到 ⇒ 声明里
                # 的 client_disconnect 一档从来没有过样本(ihui_llm_stream_interrupt_total
                # 保留窗内 0 时序)。这里只加计数再原样 raise,不改 aclose 语义;
                # 落在本 try 内 = 上游流尚未跑完,与"terminated before the upstream
                # finished"的字面定义一致,done 事件已发出后的收流不会计到这里。
                llm_stream_interrupt_total.labels(
                    provider=_metrics_provider(used_model),
                    model=used_model,
                    reason='client_disconnect',
                ).inc()
                raise
            finally:
                # 显式关闭流式响应,释放底层 httpx 连接(优先 aclose,降级 close)
                try:
                    aclose = getattr(response, "aclose", None)
                    if aclose is not None:
                        await aclose()
                    else:
                        close = getattr(response, "close", None)
                        if close is not None:
                            close()
                except Exception:
                    pass  # 已关闭或关闭失败不阻塞
            if _relay_error_text:
                accumulated_content = ""
                accumulated_reasoning = ""
                raise RuntimeError(
                    "上游网关返回错误正文: "
                    + relay_error_message(_relay_error_text)[:300]
                )
            if _pending_prefix and not _text_tool_bridge:
                yield {"type": "chunk", "content": _pending_prefix}
                _pending_prefix = ""
            if _guard_fallback:
                # 流式降级回退(2026-09-18 立):同一参数改非流式重试(上游非流式路径
                # 正常),结果包装成等价事件流(content 分片/reasoning/tool_calls/
                # usage),复用下方统一的 tool_calls 产出、usage 兜底与 done 事件逻辑。
                fb_kwargs = {
                    k: v for k, v in call_kwargs.items() if k not in ("stream", "stream_usage")
                }
                fb_kwargs["stream"] = False
                # 上一张内部票已被这次流式请求核销，非流式重试必须另签一枚。
                apply_account_pool_call(fb_kwargs, api_base)
                # 2026-10-19:fallback 也过并发槽(它打的是同一个 provider,
                # 不占槽就等于主路径的闸对它无效)。
                async with provider_slot(provider_code):
                    async with _openrouter_proxy_context(used_model):
                        fb_resp = await litellm.acompletion(**fb_kwargs)
                fb_msg = fb_resp.choices[0].message
                fb_content = getattr(fb_msg, "content", None) or ""
                if is_relay_error_body(fb_content):
                    accumulated_content = ""
                    accumulated_reasoning = ""
                    raise RuntimeError(
                        "上游网关返回错误正文: "
                        + relay_error_message(fb_content)[:300]
                    )
                _FB_CHUNK_SIZE = 64
                for i in range(0, len(fb_content), _FB_CHUNK_SIZE):
                    seg = fb_content[i : i + _FB_CHUNK_SIZE]
                    accumulated_content += seg
                    if not _text_tool_bridge:
                        yield {"type": "chunk", "content": seg}
                fb_reasoning = getattr(fb_msg, "reasoning_content", None)
                if fb_reasoning:
                    accumulated_reasoning += fb_reasoning
                    yield {"type": "reasoning", "content": fb_reasoning}
                fb_tools = getattr(fb_msg, "tool_calls", None)
                if fb_tools:
                    # 非流式完整 tool_calls 对象无 index,累积器自动分配递增序号
                    self._accumulate_tool_calls(litellm_tool_acc, fb_tools)
                if getattr(fb_resp, "usage", None):
                    try:
                        final_usage = (
                            fb_resp.usage.model_dump()
                            if hasattr(fb_resp.usage, "model_dump")
                            else dict(fb_resp.usage)
                        )
                    except Exception as e:
                        logger.debug("回退 usage 序列化失败: %s", e)
                if getattr(fb_resp, "model", None):
                    final_model = fb_resp.model
                logger.info(
                    "[llm_gateway] %s 非流式回退完成(content=%d chars, tools=%d)",
                    used_model,
                    len(fb_content),
                    len(fb_tools) if fb_tools else 0,
                )
            # 2026-08-29 修复:tool_calls 分片累积完成后,在 done 事件之前统一产出完整列表
            if litellm_tool_acc:
                yield {
                    "type": "tool_calls",
                    "tool_calls": [litellm_tool_acc[k] for k in sorted(litellm_tool_acc)],
                }
            elif _text_tool_bridge and accumulated_content:
                # 文本协议桥(2026-12-11):号池流式只吐正文。解析后:
                # 有调用 → 先交付清理后的正文,再产出 tool_calls 事件;
                # 无调用 → 把缓冲的正文一整段补发(客户端看到的就是正常回复)。
                _bridged_content, _bridged_calls = _parse_text_tool_calls(
                    accumulated_content, _bridge_allowed_names
                )
                accumulated_content = _bridged_content
                _fb_chunk = 64
                for _i in range(0, len(accumulated_content), _fb_chunk):
                    yield {
                        "type": "chunk",
                        "content": accumulated_content[_i : _i + _fb_chunk],
                    }
                if _bridged_calls:
                    yield {"type": "tool_calls", "tool_calls": _bridged_calls}
                    # 2026-12-11:流式桥解析成功同样回写实证(与非流式同源),
                    # 让历史 false 的号池模型在故障转移里重新可选。
                    try:
                        _bridge_provider = await _resolve_provider_code(used_model)
                        await record_tool_capability_verdict(
                            model_id=used_model,
                            provider_code=_bridge_provider,
                            verdict="supported",
                            trace_kind="text_tool_bridge",
                            source="runtime",
                        )
                    except Exception as _bridge_err:  # noqa: BLE001 - 落库失败不拖垮流
                        logger.debug(
                            "[text-tool-bridge] 流式实证回写失败(model=%s): %s",
                            used_model,
                            _bridge_err,
                        )
            # provider 不返回 stream_usage(如 StepFun)时,用 litellm.token_counter 估算兜底
            if not final_usage:
                try:
                    est_model = real_model or used_model
                    prompt_tokens = litellm.token_counter(model=est_model, messages=trimmed_messages)
                    completion_tokens = litellm.token_counter(
                        model=est_model, text=accumulated_content + accumulated_reasoning
                    )
                    final_usage = {
                        "prompt_tokens": prompt_tokens,
                        "completion_tokens": completion_tokens,
                        "total_tokens": prompt_tokens + completion_tokens,
                        "estimated": True,
                    }
                    logger.info(
                        "provider 未返回 stream_usage,已用 token_counter 估算: %s",
                        final_usage,
                    )
                except Exception as est_err:
                    logger.warning("token_counter 估算失败,usage 保持空: %s", est_err)
            # P0-5c:号池 key 调用成功 → 标记 healthy(恢复 degraded/unknown 状态)
            if current_key_pool_id:
                await KeyPoolSelector.mark_key_healthy(current_key_pool_id)
            # 观测收口(流式成功):TTFT 只在真流式首 token 处量,降级回退不冒充 TTFT。
            _stream_cost: float | None = None
            _stream_cost_source: str | None = None
            try:
                if final_usage:
                    _stream_cost = float(
                        litellm.completion_cost(
                            model=final_model,
                            prompt_tokens=int(final_usage.get("prompt_tokens") or 0),
                            completion_tokens=int(final_usage.get("completion_tokens") or 0),
                        )
                    )
                    _stream_cost_source = "litellm" if _stream_cost else None
            except Exception:
                _stream_cost = None
            if not _stream_cost:
                _stream_cost = _estimate_cost_usd(used_model, final_usage)
                _stream_cost_source = "price_table" if _stream_cost else None
            record_llm_outcome(
                _metrics_provider(used_model),
                used_model,
                status='ok',
                usage=final_usage,
                duration_seconds=time.perf_counter() - _metrics_t0,
                ttft_seconds=_ttft_seconds,
                cost_usd=_stream_cost,
            )
            # 流水收口(流式成功):一行 = 一次上游流式尝试(token 四维/成本/TTFT/
            # key 池腿别逐条可回溯;缺主体时 _emit 直接返回,零副作用)。
            _emit_llm_call_log(
                billing_user_id=billing_user_id,
                model=used_model,
                provider=_metrics_provider(used_model),
                status="success",
                messages=trimmed_messages,
                response_text=accumulated_content or None,
                usage=final_usage,
                duration_seconds=time.perf_counter() - _metrics_t0,
                ttft_seconds=_ttft_seconds,
                cost_usd=_stream_cost,
                cost_source=_stream_cost_source,
                key_pool_id=current_key_pool_id,
                config_id=current_config_id,
                attempt=_pool_retry,
                call_route=_call_route,
                leg_primary=_call_route_primary,
                combo_name=_combo_name,
                model_requested=model,
                usage_estimated=bool(final_usage.get("estimated")),
                conversation_id=conversation_id,
            )
            # 用户级收口(2026-10-19):流式完整跑完 = 一个用户请求成功一次。
            # 非流式走 AuditMiddleware,此处不双计(见 llm_metrics 头注)。
            record_user_request('stream', 'ok')
            yield {
                "type": "done",
                "model": final_model,
                "usage": final_usage,
                "stub": False,
                # G-425:finish/stop reason 随 done 帧透传(缺席不带键,不造值)
                **({"finishReason": _finish_reason_seen} if _finish_reason_seen else {}),
                **({"compaction": compaction_info} if compaction_info is not None else {}),
            }
        except Exception as e:
            # 观测收口(流式失败):已发过 chunk 的失败同时是"流中断"(内容被截断),
            # 与前端 partial_done 同一判据,不另立第二套口径。
            _err_status_s = llm_error_status(e)
            # 观测可诊断性修复(2026-10-20):同 complete() 路径,流式上游失败
            # 此前只入指标不记日志;无号池且未发过 chunk 的 agnes 4xx 会被静默
            # (号池分支要 current_key_pool_id 非空才记,流式中断分支要已发过
            # chunk 才记,两个分支都漏掉"首个 chunk 就 4xx"的场景)。
            # 在错误处理入口补一条 warning(含 model/provider/状态码)。
            _http_status_s = getattr(e, "status_code", None) or getattr(
                getattr(e, "response", None), "status_code", None
            )
            logger.warning(
                "LLM 流式上游调用失败(model=%s, provider=%s, status=%s, http=%s): %s",
                used_model,
                _metrics_provider(used_model),
                _err_status_s,
                _http_status_s,
                str(e)[:300],
            )
            # 当场记账(2026-11-18 立):上游明确判死(额度耗尽/模型下线)时立刻把该模型
            # 打回 model_health 的 down 档,下一轮 /llm/models 就把它从选择器里摘掉,
            # 不必等最长 30 分钟的定时探测。限流(429)只记原因、不改档位,
            # 免得一次抖动把整家模型抹掉(判据与探测同源,见 record_runtime_failure)。
            try:
                from ..services.model_health import model_health as _mh

                _mh.record_runtime_failure(
                    str(used_model), str(e), int(_http_status_s or 0)
                )
            except Exception as _mh_err:  # pragma: no cover - 记账失败不影响主流程
                logger.debug("[model-health] runtime failure record skipped: %s", _mh_err)
            record_llm_outcome(
                _metrics_provider(used_model),
                used_model,
                status=(
                    'timeout'
                    if _err_status_s == 'timeout'
                    else 'connection'
                    if _err_status_s == 'connection'
                    else 'error'
                ),
                duration_seconds=time.perf_counter() - _metrics_t0,
                error_status=_err_status_s,
                interrupt_reason=(
                    'upstream_error' if (accumulated_content or accumulated_reasoning) else None
                ),
            )
            # 用户级收口(2026-10-19):入口 200 但流中途炸 = 用户感知失败。
            # attempt 级上面已记(可能多条),这里只记一条,和中间件的 complete 对称。
            record_user_request('stream', 'failed')
            safe_msg = str(e)
            err_code = "LLM_ERROR"
            if "API key 未配置" in safe_msg or "未配置" in safe_msg:
                err_code = "MODEL_NOT_CONFIGURED"
            elif "NotImplemented" in safe_msg:
                err_code = "PROVIDER_NOT_IMPLEMENTED"
            else:
                for key_field in ("api_key", "apikey", "authorization"):
                    if key_field in safe_msg.lower():
                        safe_msg = f"LLM 流式调用失败(含敏感信息已脱敏): {type(e).__name__}"
                        break
            # 流水收口(流式失败):失败行逐条落库(流中断也算失败行,
            # 已发出的部分内容由 metadata.call_route 与 error_kind 定位)。
            _emit_llm_call_log(
                billing_user_id=billing_user_id,
                model=used_model,
                provider=_metrics_provider(used_model),
                status="error",
                messages=trimmed_messages,
                response_text=accumulated_content or None,
                duration_seconds=time.perf_counter() - _metrics_t0,
                ttft_seconds=_ttft_seconds,
                http_status=_http_status_s,
                error_message=safe_msg,
                error_kind=_err_status_s,
                key_pool_id=current_key_pool_id,
                config_id=current_config_id,
                attempt=_pool_retry,
                call_route=_call_route,
                leg_primary=_call_route_primary,
                combo_name=_combo_name,
                model_requested=model,
                conversation_id=conversation_id,
            )
            # 流式中断标记:已发过 chunk 的流式调用失败时,不可中途切换 provider,
            # 标记 partial_done 让前端知道流被异常截断(收到的是部分内容),避免半截内容 + error 的混淆
            if accumulated_content or accumulated_reasoning:
                logger.warning(
                    "astream 流式中断:已发 content_len=%d reasoning_len=%d,异常=%s: %s,标记 partial_done",
                    len(accumulated_content), len(accumulated_reasoning), type(e).__name__, safe_msg,
                )
                # P0-5c:号池 key 流式中断 → 仍标记失败(下次选 key 时降级)
                if current_key_pool_id:
                    await KeyPoolSelector.mark_key_failed(current_key_pool_id, str(e))
                yield {
                    "type": "partial_done",
                    "fallback_applied": False,
                    "reason": "stream_interrupted",
                    "model": used_model,
                    # AIS 流式中断原因透出(2026-11-13):此前已发内容后的上游异常只回笼统
                    # stream_interrupted,safe_msg/err_code(上面 L4291-4301 已算好,含脱敏)
                    # 不透出 ⇒ 限流/内容过滤/HTTP 状态全部丢失,前端无法区分失败原因。
                    # 与 native 腿(L3835-3843 补 error 帧)对齐:这里在 partial_done 上
                    # 附带 errorCode + 已脱敏的 message,再补一条 error 帧作终态。
                    # 脱敏红线:只透 safe_msg(必要时已替换为"含敏感信息已脱敏"形态),
                    # 绝不透原始异常对象 / str(e)。
                    "errorCode": err_code,
                    "message": safe_msg,
                }
                yield {
                    "type": "error",
                    "message": safe_msg,
                    "errorCode": err_code,
                }
                return
            # P0-5c:号池故障转移 — 标记失败 + 递归重试(最多 3 次,换 key 再试)
            # 仅在未发送任何 chunk 时重试(已发送 chunk 不可撤回,无法中途换 key)
            # 重试优先于 FallbackRouter(同模型换 key < 换模型兜底)
            if (
                current_key_pool_id is not None
                and _pool_retry < 3
                and not accumulated_content
                and not accumulated_reasoning
            ):
                await KeyPoolSelector.mark_key_failed(current_key_pool_id, str(e))
                logger.info(
                    "[key_pool] astream key %s 失败(retry %d/3),换 key 重试: %s",
                    current_key_pool_id, _pool_retry + 1, str(e)[:200],
                )
                # D34(2026-09-22,G-44):把"正在第 N/M 次重试"交到流上,界面才能出重试条
                # 而不是静默等待。字段严格取契约声明的四项(sse_contract.py /
                # packages/shared/src/sse/contract.ts 的 retry_scheduled);本路径是
                # **换 key 立即重试**,故 retryInMs=0(带退避延迟的那条在
                # agent_loop_v2 的 decide_stream_retry 侧,属 D39,未在此伪造延迟)。
                _retry_status = getattr(e, "status_code", None) or getattr(
                    getattr(e, "response", None), "status_code", None
                )
                yield {
                    "type": "retry_scheduled",
                    "attempt": _pool_retry + 1,
                    "maxRetries": 3,
                    "retryInMs": 0,
                    "httpStatus": _retry_status if isinstance(_retry_status, int) else None,
                }
                # D-AI-1 取消传播修复(2026-11-13):这条 `async for evt in self.astream(...)`
                # 是递归转发腿 —— 内层 astream 是**独立的异步生成器**,客户端断开时
                # GeneratorExit 只关掉外层(本生成器),内层不会自动 aclose,上游连接留在
                # 半读态白烧 token。与 native 腿(L3646/L3787)同形:谁借谁关,finally 里
                # 显式 aclose_async_gen。函数级 import 理由同 L3644(core 不模块级依赖 services)。
                from app.services.async_gen_close import aclose_async_gen

                _retry_gen = self.astream(
                    messages,
                    model=model,
                    owner_uuid=owner_uuid,
                    billing_user_id=billing_user_id,
                    conversation_id=conversation_id,
                    _call_route=_call_route,
                    _call_route_primary=_call_route_primary,
                    _combo_name=_combo_name,
                    _pool_retry=_pool_retry + 1,
                    **kwargs,
                )
                try:
                    async for evt in _retry_gen:
                        yield evt
                finally:
                    await aclose_async_gen(_retry_gen, label="astream.key_pool_retry")
                return
            # P3-3 OpenRouter 403 failover(2026-07-30):openrouter/<model> 返回 403 时,
            # 自动 failover 到 agnes/<model>(仅未发送 chunk 时,已发送 chunk 不可撤回)
            # _is_openrouter_403_error 天然防递归:agnes/ 前缀不匹配 openrouter/ 判断
            if (
                settings.openrouter_failover_to_agnes
                and _is_openrouter_403_error(used_model, e)
                and not accumulated_content
                and not accumulated_reasoning
            ):
                agnes_model = _failover_openrouter_to_agnes(used_model)
                if agnes_model:
                    logger.info(
                        "astream OpenRouter 403 failover: %s → %s",
                        used_model, agnes_model,
                    )
                    try:
                        LLM_FALLBACK_TRIGGERED.labels(
                            primary_model=used_model,
                            backup_model=agnes_model,
                            reason="openrouter_403",
                        ).inc()
                    except Exception as metric_err:
                        logger.warning("LLM_FALLBACK 指标记录失败(忽略): %s", metric_err)
                    yield {
                        "type": "fallback",
                        "primary_model": used_model,
                        "backup_model": agnes_model,
                        "reason": "openrouter_403",
                    }
                    # D-AI-1 取消传播修复(2026-11-13):openrouter→agnes failover 的转发腿,
                    # 与上面 key-pool 重试腿同型同修 —— 内层 self.astream 是独立异步生成器,
                    # 客户端断开时 GeneratorExit 只关外层,内层须显式 aclose,否则 agnes 上游
                    # 连接留半读态白烧 token。复用 aclose_async_gen(本函数上方已 import)。
                    _agnes_gen = self.astream(
                        messages,
                        model=agnes_model,
                        owner_uuid=owner_uuid,
                        billing_user_id=billing_user_id,
                        conversation_id=conversation_id,
                        _call_route="openrouter_failover",
                        _call_route_primary=used_model,
                        _combo_name=_combo_name,
                        **kwargs,
                    )
                    try:
                        async for evt in _agnes_gen:
                            yield evt
                    finally:
                        await aclose_async_gen(_agnes_gen, label="astream.openrouter_failover")
                    return
            # 流式 fallback:仅在未发送任何 chunk 时尝试 fallback provider
            # (已发送 chunk 不可撤回,无法中途切换 provider)
            if (
                not _skip_fallback
                and err_code in _STREAM_FALLBACK_TRIGGER_CODES
                and not accumulated_content
                and not accumulated_reasoning
                and (
                    fallback_router._configs
                    or fallback_router._default_fallbacks
                    or is_quota_exhaustion_error(e)
                )
            ):
                fb_reason = classify_fallback_reason(e)
                try:
                    fb_result = await fallback_router.complete_with_fallback(
                        trimmed_messages, used_model, primary_error=e,
                        billing_user_id=billing_user_id,
                        conversation_id=conversation_id,
                        combo_name=_combo_name,
                        tools=kwargs.get("tools"),
                    )
                    if not fb_result.get("error"):
                        # fallback 返回的是完整结果(非流式),拆成 chunk 产出
                        fb_content = fb_result.get("content", "") or ""
                        backup_model = fb_result.get("model", "unknown")
                        # P3-2 指标埋点:fallback 触发 + 成功
                        try:
                            LLM_FALLBACK_TRIGGERED.labels(
                                primary_model=used_model,
                                backup_model=backup_model,
                                reason=fb_reason,
                            ).inc()
                            LLM_FALLBACK_SUCCESS.labels(
                                primary_model=used_model,
                                backup_model=backup_model,
                            ).inc()
                        except Exception as metric_err:
                            logger.warning("LLM_FALLBACK 指标记录失败(忽略): %s", metric_err)
                        # P4-2: 提前发送 fallback 通知事件,让前端感知模型切换
                        # 在 chunk 产出之前 yield,前端据此展示"已切换到备用模型"横幅
                        yield {
                            "type": "fallback",
                            "primary_model": used_model,
                            "backup_model": backup_model,
                            # 换到同族等效模型时 reason 变 'quota_equivalent'(既有字段,不新增键)
                            "reason": str(fb_result.get("fallback_reason") or fb_reason),
                        }
                        chunk_size = 10
                        for i in range(0, len(fb_content), chunk_size):
                            yield {"type": "chunk", "content": fb_content[i : i + chunk_size]}
                        yield {
                            "type": "done",
                            "model": backup_model,
                            "usage": fb_result.get("usage", {}),
                            "stub": False,
                            "fallback_used": True,
                            "fallback_primary": used_model,
                        }
                        return
                    # P3-2 指标埋点:fallback 触发 + 失败(所有备用 provider 均失败)
                    try:
                        LLM_FALLBACK_TRIGGERED.labels(
                            primary_model=used_model,
                            backup_model="all_failed",
                            reason=fb_reason,
                        ).inc()
                        LLM_FALLBACK_FAILURE.labels(
                            primary_model=used_model,
                            backup_model="all_failed",
                        ).inc()
                    except Exception as metric_err:
                        logger.warning("LLM_FALLBACK 指标记录失败(忽略): %s", metric_err)
                    if fb_result.get("quota_exhausted"):
                        # 透传"哪家、因为什么",否则调用方只看到主通道那一条上游错误
                        safe_msg = f"{safe_msg} | {fb_result.get('error')}"
                        # 稳定错误码:仅"确因额度且同名+同族改道已穷尽"时替换 LLM_ERROR
                        err_code = str(
                            fb_result.get("errorCode") or PROVIDER_QUOTA_EXHAUSTED
                        )
                except Exception as fb_err:
                    logger.warning("astream fallback 失败: %s", fb_err)
                    # P3-2 指标埋点:fallback 触发 + 失败(fallback_router 自身抛异常)
                    try:
                        LLM_FALLBACK_TRIGGERED.labels(
                            primary_model=used_model,
                            backup_model="all_failed",
                            reason=fb_reason,
                        ).inc()
                        LLM_FALLBACK_FAILURE.labels(
                            primary_model=used_model,
                            backup_model="all_failed",
                        ).inc()
                    except Exception as metric_err:
                        logger.warning("LLM_FALLBACK 指标记录失败(忽略): %s", metric_err)
            yield {"type": "error", "message": safe_msg, "errorCode": err_code}

    async def embed(
        self,
        text: str,
        model: str | None = None,
        *,
        allow_local_fallback: bool = False,
    ) -> list[float]:
        """生成文本的嵌入向量。

        stub 模式下返回确定性哈希向量(便于测试,无语义意义)。

        `allow_local_fallback=True` 专供长期记忆等"离线也必须可用"的调用点:
        远端 embedding 不可用(欠费/无凭据/离线)时降级为 1536 维 local-hash,
        并写 WARNING 留痕;默认 False,其他调用方仍按原语义抛错,避免把降级
        向量冒充在线质量。
        """
        used_model = model or getattr(settings, "embedding_model", "text-embedding-3-small")

        if self._is_stub_mode():
            if allow_local_fallback:
                return self.embed_local_fallback(text)
            import hashlib

            vector = []
            for i in range(384):
                h = hashlib.sha256(f"{text}:{i}".encode()).hexdigest()
                vector.append((int(h[:8], 16) % 1000) / 1000.0)
            return vector

        import litellm

        # OpenAI 默认 embedding 没有凭据时，litellm.aembedding 会先拉远端模型
        # 价格表（本机网络下可卡 40s+）再报 Missing credentials。既然调用方
        # 明确允许离线回落，这里先做凭据预检，直接走 local-hash，避免无意义等待。
        if allow_local_fallback and used_model.startswith(("text-embedding-", "openai/")):
            configured = bool(
                os.environ.get("OPENAI_API_KEY", "").strip()
                or os.environ.get("EMBEDDING_API_KEY", "").strip()
            )
            if not configured:
                logger.warning(
                    "embedding 远端未配置凭据，直接降级 local-hash(%s)", used_model
                )
                return self.embed_local_fallback(text)

        try:
            from .paid_channel_policy import (
                PaidChannelNotAuthorizedError,
                assert_paid_model_allowed,
            )

            provider_code = await _resolve_provider_code(used_model)
            try:
                await assert_paid_model_allowed(provider_code, used_model)
            except PaidChannelNotAuthorizedError:
                if allow_local_fallback:
                    return self.embed_local_fallback(text)
                raise
            response = await litellm.aembedding(model=used_model, input=text)
            vector = cast(list[float], response.data[0]["embedding"])
        except PaidChannelNotAuthorizedError:
            raise
        except Exception as error:
            if not allow_local_fallback:
                raise
            logger.warning(
                "embedding 远端不可用,降级 local-hash(%s): %s", used_model, error
            )
            return self.embed_local_fallback(text)
        if allow_local_fallback and len(vector) != self.LOCAL_EMBEDDING_DIM:
            logger.warning(
                "embedding 维度 %s 与 pgvector %s 不一致,降级 local-hash",
                len(vector),
                self.LOCAL_EMBEDDING_DIM,
            )
            return self.embed_local_fallback(text)
        return vector

    # ---------------------------------------------------------------------------
    # G7 本地 embedding 回落档(2026-10-31,goal-b42,遵循统一工程规范
    # `-local_embedding -embedding_storage_type=sqlite_vec` 命令行常量,T2 §8-G7)。
    # 对侧把本地向量化做成常开能力;本仓形态是"远端优先、离线可识别回落":
    # pgvector 列固定 1536 维,非 1536 维的本地神经模型(bge 等)结构上不可入列,
    # 因此零依赖回落 = char-trigram 哈希投影(hashing trick,确定性可测)。
    # 语义精度远低于神经向量 —— 消费方必须把来源标注随行带出(local-hash),
    # 不得冒充在线质量(§0.3);检索退化由 hybrid 的 keyword 腿兜底。
    # ---------------------------------------------------------------------------

    LOCAL_EMBEDDING_DIM = 1536
    LOCAL_EMBEDDING_PROVIDER = "local-hash"

    def embed_local_fallback(self, text: str) -> list[float]:
        """本地确定性向量:char-trigram hashing 到 1536 维并 L2 归一化。

        同一文本恒得同一向量(离线可复现);零派生进程、零网络、零第三方依赖。
        空文本返回全零向量(调用方按 L2=0 判无效,如实落空,不编造方向)。
        """
        import hashlib
        import math
        import re as _re

        dim = self.LOCAL_EMBEDDING_DIM
        cleaned = _re.sub(r"[^0-9a-zA-Z一-鿿]+", " ", (text or "").lower())
        padded = f" {cleaned.strip()} "
        buckets = [0.0] * dim
        trigrams = [padded[i : i + 3] for i in range(max(0, len(padded) - 2))]
        if not trigrams:
            return buckets
        for tg in trigrams:
            digest = hashlib.sha1(tg.encode("utf-8")).hexdigest()  # noqa: S324 — 非安全用途,哈希投影
            idx = int(digest[:8], 16) % dim
            sign = 1.0 if int(digest[8:10], 16) % 2 == 0 else -1.0
            buckets[idx] += sign
        norm = math.sqrt(sum(b * b for b in buckets))
        if norm <= 0.0:
            return [0.0] * dim
        return [b / norm for b in buckets]


llm_gateway = LLMGateway()


# ---------------------------------------------------------------------------
# MoA / Fallback / CredentialPool(P2-2,对齐 Hermes Agent provider 扩展)
# ---------------------------------------------------------------------------


class MoARouter:
    """Mixture of Agents 路由器 — 多模型出方案 + 聚合。

    对齐 packages/types 的 MoaPreset 契约:
    - preset.models 中 role=proposer 的模型并行出方案
    - role=aggregator 的模型聚合所有 proposer 方案
    - role=critic 的模型对聚合结果做批判(可选,本轮未实现)
    """

    def __init__(self) -> None:
        self._presets: dict[str, dict[str, Any]] = {}

    def register_preset(self, name: str, preset: dict[str, Any]) -> None:
        """注册 MoA 预设。"""
        self._presets[name] = preset

    def list_presets(self) -> list[dict[str, Any]]:
        """列出所有预设。"""
        return list(self._presets.values())

    async def complete(self, messages: list[dict[str, Any]], preset_name: str) -> dict[str, Any]:
        """MoA 推理:多 proposer 出方案 → aggregator 聚合。

        流程:
        1. 取 preset.models 中 role=proposer 的模型,并行调用各自出方案
        2. 取 role=aggregator 的模型,把所有 proposer 方案喂给它聚合
        3. role=critic 的模型对聚合结果做批判(可选,本轮透传不实现)
        4. 返回最终聚合结果
        """
        import asyncio as _asyncio

        preset = self._presets.get(preset_name)
        if not preset:
            return {"content": "", "error": f"preset not found: {preset_name}"}

        models = preset.get("models", [])
        proposers = [m for m in models if m.get("role") == "proposer"]
        aggregators = [m for m in models if m.get("role") == "aggregator"]

        if not proposers:
            return {"content": "", "error": "no proposer models in preset"}

        # 1. 并行出方案(return_exceptions=True 防止单个失败导致整体崩溃)
        proposals = await _asyncio.gather(*[
            llm_gateway.complete(messages, model=m["model"])
            for m in proposers
        ], return_exceptions=True)

        # 2. 聚合(有 aggregator 时综合,无 aggregator 时取第一个成功方案)
        if aggregators:
            agg_model = aggregators[0]["model"]
            proposal_texts = [
                p.get("content", "") for p in proposals
                if isinstance(p, dict) and p.get("content")
            ]
            if not proposal_texts:
                return {"content": "", "error": "all proposers returned empty"}
            agg_messages = messages + [{
                "role": "user",
                "content": (
                    "以下是多个模型的回答,请综合给出最佳答案:\n\n"
                    + "\n\n---\n\n".join(proposal_texts)
                ),
            }]
            return await llm_gateway.complete(agg_messages, model=agg_model)

        # 无 aggregator:返回第一个非异常方案
        for p in proposals:
            if isinstance(p, dict) and not p.get("error"):
                return p
        return {"content": "", "error": "all proposers failed"}


# P2 修复:fallback 阶段单次请求级 token budget 上限,防止超大 prompt 重发到 fallback provider
# 粗略估算:1 token ≈ 4 字符(中英文混合),32K token 上限 ≈ 128K 字符
_MAX_FALLBACK_PROMPT_CHARS = 128_000
# 静态兜底链全部失败后,最多再补几个动态候选(每次都是真实上游调用,不外扩成风暴)
_MAX_DYNAMIC_FALLBACK_CANDIDATES = 3


def _catalog_context_capacity(model: dict[str, Any]) -> int | None:
    """从目录条目读取上下文窗口(token);未知/非法返回 None(不臆测)。"""
    raw = model.get("context_length")
    if not isinstance(raw, (int, float)) or isinstance(raw, bool) or raw <= 0:
        caps = model.get("caps")
        raw = caps.get("max_context") if isinstance(caps, dict) else None
    if isinstance(raw, (int, float)) and not isinstance(raw, bool) and raw > 0:
        return int(raw)
    return None


def _catalog_is_non_chat(model: dict[str, Any]) -> bool:
    """图像/视频/音频/向量类模型不能拿来当文本对话兜底。"""
    category = str(model.get("category") or "chat").strip().lower()
    if category and category != "chat":
        return True
    tags = model.get("tags")
    if isinstance(tags, list):
        lowered = {str(tag).strip().lower() for tag in tags}
        if lowered & {"image", "video", "audio", "embedding", "rerank", "tts", "asr"}:
            return True
    return False


async def _dynamic_fallback_models(
    primary: str,
    *,
    limit: int = _MAX_DYNAMIC_FALLBACK_CANDIDATES,
    required_tokens: int | None = None,
    requires_tools: bool = False,
) -> list[str]:
    """静态兜底链用尽后,从当前可用模型目录里补一批跨厂商候选(零新增配置)。

    2026-12-20 实测:出厂默认兜底链只挂了 workbuddy/deepseek-v4-flash,
    当 primary 就是它、或它的账号池全员冷却时,静态候选为空/全败 ⇒ 即便
    目录里还有别的可用厂商也只能整单失败。这里复用 auto 路由同一份目录与
    可用性判据,按同一排序取前几个,排除 primary/本地模型;任何异常都只回空表,
    绝不让候选解析问题盖住原本的静态兜底链路。

    2026-12-20 二次实测:动态候选 pollinations/openai-fast 被真实调用返回 413
    「Prompt too long ... 16,000 characters max」——它是图像/短对话免费档,目录此前
    误登 128K。兜底候选必须按请求真实体量过滤:带 tools 时跳过明确不支持工具的模型,
    估算 token 超过目录窗口(预留 512 回复余量)的跳过,图像/视频/向量类也跳过。
    """
    try:
        from ..services.model_availability import model_availability

        default_file = Path(__file__).resolve().parent.parent / "data" / "default_models.json"
        if not default_file.exists():
            return []
        raw = json.loads(
            await asyncio.to_thread(default_file.read_text, encoding="utf-8")
        )
        all_models = [
            m for m in raw.get("models", [])
            if isinstance(m, dict) and m.get("id")
        ]
        by_id = {str(m["id"]): m for m in all_models}
        available = [
            m for m in all_models
            if not any(str(m["id"]).startswith(p) for p in _LOCAL_PREFIXES)
            and model_availability.is_model_available(str(m["id"]))
        ]
        if not available:
            return []
        plan = _assemble_auto_candidates(
            available,
            edge_first_local=False,
            default_chain=_default_model_chain(),
        )
        picked: list[str] = []
        for mid in plan.candidates:
            model_id = str(mid or "")
            if not model_id or model_id == primary or model_id in picked:
                continue
            if model_id in _AUTO_ROUTE_EXCLUDED:
                continue
            if any(model_id.startswith(p) for p in _LOCAL_PREFIXES):
                continue
            if not model_availability.is_model_available(model_id):
                continue
            meta = by_id.get(model_id)
            if meta is None:
                continue
            if meta.get("dynamic_fallback_disabled") is True:
                continue
            if _catalog_is_non_chat(meta):
                continue
            caps = meta.get("caps")
            if requires_tools and isinstance(caps, dict) and caps.get("supports_tools") is False:
                continue
            capacity = _catalog_context_capacity(meta)
            if required_tokens and capacity is not None and capacity < required_tokens + 512:
                continue
            picked.append(model_id)
            if len(picked) >= limit:
                break
        return picked
    except Exception as e:  # noqa: BLE001 - 动态候选只是兜底增强,失败不得盖住静态链
        logger.warning("[fallback-dynamic] 动态兜底候选解析失败(忽略): %s", e)
        return []


class FallbackRouter:
    """Provider 故障转移路由器。

    对齐 packages/types 的 ProviderFallbackConfig 契约:
    - 先调 primary provider
    - 失败且错误类型在 triggerOnError 中时,依次尝试 fallbacks
    - 全部失败返回错误
    """

    def __init__(self) -> None:
        self._configs: dict[str, dict[str, Any]] = {}
        # 2026-12-04 立:出厂默认兜底链。此前 _configs 为空时 complete/astream 的
        # fallback 触发条件直接放行(不进候选),号池里除少数 configure 过专有链的模型外
        # 一旦 429/超时/退役就整体失败。口径:在线 API 模型为主,ollama 只在测试与
        # 用户自配本地模型时使用,绝不进默认链/兜底链。configure()/set_default_fallbacks()
        # 均可覆盖本默认;置空表即关闭。
        # 2026-12-24:原默认兜底只有 workbuddy/deepseek-v4-flash,WorkBuddy 号池耗尽(402)
        # 时等于没有兜底;改走已验证可用的豆包免费池 → WorkBuddy 免费档 → Pollinations,
        # 与 default_model._LAST_RESORT_CHAIN 同口径,均零采购成本且互不共享额度。
        self._default_fallbacks: list[str] = [
            "doubao/person-deepseek-v4-1-flash-261017",
            "workbuddy/hy4flash-free",
            "pollinations/openai-fast",
        ]
        # 2026-12-04 立:号池强模型降级链。千问4(Qwen4-Max)全线失败(额度耗尽/上游 5xx/
        # 桥断)时,同一号池里的 MiniMax-M4 兜底 —— 同一套凭据、同一条网关,不需要任何
        # 额外 key。只在 primary 完全失败时触发(FallbackRouter 语义),正常请求零影响。
        # 后续 configure() 可覆盖本专有链。
        # 2026-12-12:qoder 上游网关 8s 硬超时,同族 mmodel_latest 一样越线;
        # 专有链改为快速可用的 workbuddy(带 fallback 标记,调用方可见)。
        self._configs.setdefault(
            "ihui_relay/qoder/qmodel_latest",
            {"fallbacks": ["workbuddy/deepseek-v4-flash"]},
        )

    def set_default_fallbacks(self, models: list[str]) -> None:
        """设置出厂默认兜底链(传空表关闭)。"""
        self._default_fallbacks = [m for m in models if isinstance(m, str)]

    def configure(self, provider: str, config: dict[str, Any]) -> None:
        """配置故障转移。"""
        self._configs[provider] = config

    def get_config(self, provider: str) -> dict[str, Any]:
        """获取故障转移配置。"""
        return self._configs.get(provider, {})

    async def complete_with_fallback(
        self,
        messages: list[dict[str, Any]],
        primary: str,
        *,
        primary_error: BaseException | str | None = None,
        billing_user_id: str | None = None,
        conversation_id: str | None = None,
        combo_name: str | None = None,
        tools: list[dict[str, Any]] | None = None,
    ) -> dict[str, Any]:
        """带故障转移的推理。

        primary 已在 llm_gateway.complete() 的 except 块中失败,此处只尝试 fallbacks。
        传 _skip_fallback=True 防止 fallback provider 失败时再次触发 fallback_router(防递归)。

        1. 依次尝试 fallbacks 列表中的 provider
        2. 全部失败返回错误

        P2 修复(防重试放大):
        - 单次请求级 token budget 检查:prompt 超大(>128K 字符)时直接拒绝 fallback,
          避免无谓消耗 fallback 配额(主 provider 可能因 prompt 超限失败,fallback 同样会失败)。
        - fallback 阶段禁用 LiteLLM 重试(num_retries=0):原 complete() 默认 num_retries=2,
          N 个 fallback provider × 2 次重试 = 2N 次请求,主+fallback 双故障时形成重试放大。
          fallback 是兜底路径,失败应快速返回错误,不重试。

        额度耗尽专用分支(2026-09-22 批次 59):primary_error 被判为账号额度类错误时,
        把同一模型在其他厂商的可用通道也送进候选,并把"已确认没钱"的厂商记进本请求黑名单
        —— 欠费是厂商级状态,换 key 或重试同一家都不可能有结果。

        批次 60 补第二档:同名通道全部用尽后,再退到"同族等效模型"
        (_find_quota_equivalent_channels)。顺序 = 同名其他通道 > 同族替代 > 报错;
        换到不同模型时结果带 fallback_reason='quota_equivalent',绝不静默替换。
        三条都失败时按 `模型[厂商]=错误码` 点名归因,并回 PROVIDER_QUOTA_EXHAUSTED
        错误码供前端精准提示。
        """
        config = self._configs.get(primary, {})
        candidates: list[str] = [
            str(p) for p in config.get("fallbacks", []) if isinstance(p, str)
        ]
        # 2026-12-04 立:专有链为空时接出厂默认链(排除 primary 自身)。
        if not candidates and self._default_fallbacks:
            candidates = [m for m in self._default_fallbacks if m != primary]
            logger.info(
                "[fallback-default] %s 无专有链,启用出厂默认候选=%s", primary, candidates
            )

        # P2 修复:单次请求级 token budget 检查
        # 粗略估算 messages 总字符数,超过 128K 字符(≈32K token)直接拒绝 fallback
        total_chars = sum(
            len(str(m.get("content", ""))) for m in messages if isinstance(m, dict)
        )
        if total_chars > _MAX_FALLBACK_PROMPT_CHARS:
            logger.warning(
                "complete_with_fallback 拒绝重发超大 prompt"
                "(total_chars=%d > %d),避免 fallback 配额耗尽(primary=%s)",
                total_chars, _MAX_FALLBACK_PROMPT_CHARS, primary,
            )
            return {
                "content": "",
                "error": (
                    f"prompt too large for fallback"
                    f" (total_chars={total_chars} > {_MAX_FALLBACK_PROMPT_CHARS})"
                ),
            }

        # 延迟导入避免循环(llm_gateway ↔ model_availability)
        from ..services.model_availability import model_availability

        quota_hit = is_quota_exhaustion_error(primary_error)
        blocked_providers: set[str] = set()
        primary_provider = ""
        if quota_hit:
            primary_provider = await _resolve_provider_code(primary)
            if primary_provider:
                blocked_providers.add(primary_provider)
                await model_availability.mark_provider_quota_exhausted(
                    primary_provider, describe_quota_error(primary_error)
                )
            # 同名模型换厂商优先于通用默认兜底链：用户选的是 qwen3-max，
            # 先给它找另一家仍在线的同款模型，找不到再退到不相关的兜底模型。
            quota_alternates = await _find_quota_alternate_channels(
                primary, blocked_providers
            )
            if quota_alternates:
                candidates = list(quota_alternates) + [
                    c for c in candidates if c not in quota_alternates
                ]
            logger.info(
                "[quota-failover] %s 额度耗尽,替代通道=%s(跳过厂商=%s)",
                primary, quota_alternates, sorted(blocked_providers) or "-",
            )

        # 第二档(同族等效)惰性加载:同名通道里任一能成就不必多打一次 DB,
        # 也保证优先级严格为 同名其他通道 > 同族替代 > 报错。
        equivalents: list[str] = []
        equivalents_loaded = not quota_hit

        # 带 tools 的故障转移(2026-11-08):只允许落到"实证支持工具调用"的模型。
        # 元数据 supports_tool_call 不可信(上游可把工具调用写成文本),因此这里查
        # tool_call_empirical=true;未实证(null)一律跳过,宁可不换也不换成假工具端点。
        has_tools = bool(tools)
        required_tokens = estimate_messages_tokens(messages)
        if has_tools and tools:
            try:
                required_tokens += estimate_tokens(
                    json.dumps(tools, ensure_ascii=False, default=str)
                )
            except (TypeError, ValueError):
                pass
        verified_attempted = 0

        last_error: str | None = None
        attempts: list[str] = []
        attempted: set[str] = set()
        # 运维显式把专有链与出厂默认链都清空 = 关闭兜底,此时不启用动态候补。
        dynamic_allowed = bool(config.get("fallbacks") or self._default_fallbacks)
        dynamic_loaded = not dynamic_allowed
        cursor = 0
        while True:
            if cursor >= len(candidates):
                if not dynamic_loaded:
                    dynamic_loaded = True
                    dynamic = await _dynamic_fallback_models(
                        primary,
                        required_tokens=required_tokens,
                        requires_tools=has_tools,
                    )
                    dynamic = [
                        m for m in dynamic
                        if m != primary and m not in candidates and m not in attempted
                    ]
                    if dynamic:
                        logger.info(
                            "[fallback-dynamic] %s 静态兜底已用尽,动态候补=%s",
                            primary, dynamic,
                        )
                        candidates.extend(dynamic)
                        continue
                if equivalents_loaded:
                    break
                equivalents_loaded = True
                equivalents = await _find_quota_equivalent_channels(
                    primary, blocked_providers
                )
                if equivalents:
                    logger.info(
                        "[quota-equivalent] %s 无可用同名通道,同族等效候选=%s",
                        primary, equivalents,
                    )
                candidates.extend(equivalents)
                continue
            provider = candidates[cursor]
            cursor += 1
            if provider in attempted:
                continue
            attempted.add(provider)
            # 非额度分支保持纯前缀归因(provider_code 只服务于额度黑名单与点名归因,
            # 不参与该分支的返回文案)—— 普通故障转移不得因为归属查询多打一次 DB。
            provider_code = (
                await _resolve_provider_code(provider)
                if (quota_hit or has_tools)
                else _explicit_provider_code_of(provider)
            )
            if provider_code and provider_code in blocked_providers:
                continue
            if has_tools and not await is_empirically_tool_capable(provider, provider_code):
                attempts.append(f"{provider}[{provider_code or '-'}]=未实证工具能力")
                logger.info(
                    "[tool-failover] 跳过未实证工具能力的候选: %s[%s]",
                    provider, provider_code or "-",
                )
                continue
            if has_tools:
                verified_attempted += 1
            try:
                # P2 修复:fallback 阶段 num_retries=0,防止重试放大
                # 主 provider 已失败,fallback 也失败时重试只是浪费资源,应快速返回错误
                # 逐条落库(2026-10-22):fallback 腿同样带主体下传,每腿一行;
                # call_route='fallback' + leg_primary 指回失败的 primary。
                # tools 必须随腿透传(2026-11-08):此前 fallback 腿丢掉 tools,
                # 端点即使支持 function calling 也只会"没有工具可用"地回文本。
                _call_kwargs: dict[str, Any] = {"tools": tools} if has_tools else {}
                result = await llm_gateway.complete(
                    messages, model=provider, _skip_fallback=True,
                    num_retries=0,
                    billing_user_id=billing_user_id,
                    conversation_id=conversation_id,
                    _call_route="fallback",
                    _call_route_primary=primary,
                    _combo_name=combo_name,
                    **_call_kwargs,
                )
                if not result.get("error"):
                    if provider in equivalents:
                        # 不许静默替换:换到不同模型时把这一点标出来,
                        # 由 astream 的 fallback 事件 reason / complete 的 fallback_reason 回给调用方
                        result["fallback_reason"] = FALLBACK_REASON_QUOTA_EQUIVALENT
                    # 2026-12-12:任何故障转移都必须可追溯 —— 非流式响应头
                    # x-ihui-fallback-from / x-ihui-served-model 由此派生,
                    # 调用方永远知道"请求的模型"与"实际服务的模型"不是同一个。
                    result["fallback_used"] = True
                    result["fallback_primary"] = primary
                    return result
                last_error = (
                    result.get("error_message")
                    or result.get("errorMessage")
                    or result.get("error")
                )
            except Exception as e:
                last_error = str(e)
            err_text = str(last_error or "")
            provider_quota = bool(provider_code) and is_quota_exhaustion_error(err_text)
            if provider_quota:
                await model_availability.mark_provider_quota_exhausted(
                    provider_code, describe_quota_error(err_text)
                )
                blocked_providers.add(provider_code)
            reason = describe_quota_error(err_text) if provider_quota else "其他错误"
            attempts.append(f"{provider}[{provider_code or '-'}]={reason}")

        if has_tools and verified_attempted == 0:
            # 带 tools 却没有任何实证通过的候选。
            # 2026-12-04 立:直接失败会把"号池里没有工具实证模型"变成用户可见的
            # "模型服务暂时不可用"。这里先做一次有界纯文本降级重试(不传 tools),
            # 成功则返回并标 tool_degraded=True,让前端能把"工具降级"如实告知;
            # 全部失败才回到原来的显式失败(绝不拿未实证端点的文本冒充工具调用成功)。
            # 2026-12-04 修:primary 也参与纯文本降级,且排最前 —— 号池强模型(千问4)
            # 经本机桥不支持 OpenAI tools,但纯文本推理正是它的强项;旧逻辑 `candidate
            # == primary: continue` 把用户显式配置的"推理大脑"直接让给免费小模型,
            # 与配置意图相反。带 tools 的主循环仍严格跳过未实证端点(不拿假工具冒充)。
            for candidate in [primary, *[c for c in candidates if c != primary]]:
                try:
                    degraded = await llm_gateway.complete(
                        messages,
                        model=candidate,
                        _skip_fallback=True,
                        num_retries=0,
                        billing_user_id=billing_user_id,
                        conversation_id=conversation_id,
                        _call_route="fallback_notools",
                        _call_route_primary=primary,
                        _combo_name=combo_name,
                    )
                    if not degraded.get("error"):
                        degraded["tool_degraded"] = True
                        degraded["fallback_used"] = True
                        degraded["fallback_primary"] = primary
                        logger.warning(
                            "[tool-degrade] 无实证工具候选,纯文本降级成功: %s (primary=%s)",
                            candidate, primary,
                        )
                        return degraded
                except Exception as degrade_err:
                    logger.info(
                        "[tool-degrade] 纯文本降级失败: %s -> %s", candidate, degrade_err
                    )
            # 带 tools 却没有任何实证通过的候选:显式失败,绝不"换到某个未实证端点"
            # 然后拿一段文本当成功返回(那正是 2026-11-08 假成功的发生方式)。
            return {
                "content": "",
                "error": (
                    "带 tools 请求的故障转移没有实证支持工具调用的候选: "
                    + "; ".join(attempts or [f"{primary}[{primary_provider or '-'}]=primary 失败"])
                ),
                "errorCode": "MODEL_TOOL_CAPABILITY_UNVERIFIED",
                "tool_capability_unverified": True,
            }
        if quota_hit:
            trail = [f"{primary}[{primary_provider or '-'}]={describe_quota_error(primary_error)}"]
            trail.extend(attempts)
            return {
                "content": "",
                "error": "所有通道均因账号额度耗尽失败: " + "; ".join(trail),
                "quota_exhausted": True,
                "errorCode": PROVIDER_QUOTA_EXHAUSTED,
            }
        return {"content": "", "error": f"all fallbacks failed: {last_error}"}


class CredentialPool:
    """凭证池 — 多 API key 轮询。

    对齐 packages/types 的 CredentialPoolConfig 契约:
    - round_robin 策略:按顺序轮询
    - random 策略:随机选择
    """

    def __init__(self) -> None:
        self._pools: dict[str, dict[str, Any]] = {}

    def configure(
        self, provider: str, keys: list[str], strategy: str = "round_robin"
    ) -> None:
        """配置凭证池。"""
        self._pools[provider] = {"keys": keys, "index": 0, "strategy": strategy}

    def get_key(self, provider: str) -> str | None:
        """获取下一个 key(按轮询策略)。"""
        pool = self._pools.get(provider)
        if not pool or not pool["keys"]:
            return None
        keys = pool["keys"]
        if pool["strategy"] == "random":
            import random
            return cast(str, random.choice(keys))
        # round_robin(默认)
        key = keys[pool["index"] % len(keys)]
        pool["index"] += 1
        return cast(str, key)

    def get_pool_info(self, provider: str) -> dict[str, Any]:
        """获取凭证池信息(不含实际 key)。"""
        pool = self._pools.get(provider)
        if not pool:
            return {}
        return {
            "key_count": len(pool["keys"]),
            "strategy": pool["strategy"],
            "current_index": pool["index"],
        }


moa_router = MoARouter()
fallback_router = FallbackRouter()
credential_pool = CredentialPool()
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
