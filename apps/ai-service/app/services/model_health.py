# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""模型级连通探测(2026-11-07 立,用户规则:测不通的模型不进选择器列表)。

与 model_availability 的分工:
- model_availability 是 **provider 级**健康检查(看整家厂商 /v1/models 或推理 ping,
  一家厂商里任一模型通就判整家 HEALTHY ⇒ 单个模型坏死仍会继续显示,用户实测踩到)。
- 本模块是 **模型级**探测:对目录里每个候选模型发一次 max_tokens=8 的流式请求
  (SSE 首块解析成功即流式达标;失败再退回非流式 max_tokens=1),
  明确模型级错误(404/模型不存在/余额耗尽)一次即隐藏,其余失败连续两次才隐藏,
  由 /llm/models 过滤掉。
- 2026-11-11 起额外实测工具调用(每可用模型 +1 请求)与长上下文(每轮预算 1 个、
  7 天轮转);三项能力只标注、不参与隐藏判定。

设计要点:
- 只探测「已通过 provider 级可用性过滤」的候选(未配 key 的厂商不浪费请求)。
- 探测候选由 /llm/models 通过 observe_catalog() 注册(即用户实际可见目录),
  页面没访问过时不探测;首个目录注册后最多 60s 内自动开跑。
- 每 30 分钟自动全量复测;GET /llm/models/refresh/status 供前端手动刷新轮询。
- 429/401/402/403 属账户级错误,不据此隐藏单个模型(那是 provider 级判定的职责,
  否则一次限流就能把整家模型全抹掉);但同一模型连续两次账户级鉴权失败(401/403)
  仍会降级为 down(等待复测恢复),避免失效 key 永久显示 healthy。
- 状态是进程内缓存,超过 STATUS_TTL_S 未复测的状态自动失效(避免一次偶发失败永久隐藏)。
- stub 模式不探测也不过滤(本地开发无 key)。

上游清单联动(2026-11-09 立,机主要求「刷新模型列表 / 定时自动刷新是否好使时,
同时也要获取上游模型、更新模型」):
- 单靠本模块的连通探测只能"隐藏"坏模型,既拉不到上游新上架的模型,也不会把上游
  已下架的行从 DB 清掉 ⇒ 用户点刷新看到的是旧目录。故一次完整刷新编排为
  「上游清单同步 → 重建候选目录 → 模型级探测」三步,由 _start_refresh 单一出口启动。
- 上游同步复用 ModelSyncService.sync_all_providers():其 _upsert_models_to_db 已完成
  新增 INSERT 与下架物理 DELETE(2026-11-08 起),本模块不复制第二份同步判据(§0.6)。
- 手动刷新(POST /llm/models/refresh)强制触发同步,但带 60s 防抖,避免连点把上游
  /v1/models 打成限流;自动轮次每 30 分钟一轮,只在距上次同步 >= 5 小时的那一轮
  顺带同步(即机主口中的「每五小时自动刷新」档),同步失败则短退避 5 分钟再试。
- 上游同步失败/进行中绝不阻断健康探测;状态经 get_status().upstream_sync 暴露,
  且 running 覆盖整个编排(含同步阶段),前端轮询结束才重拉 /llm/models 就能看到
  新上架模型、下架模型也已从库里清走。
"""

from __future__ import annotations

import asyncio
import contextlib
import json
import logging
import os
import re
import time
from dataclasses import dataclass, replace
from pathlib import Path
from typing import Any
from urllib.parse import quote, urlsplit

import httpx

from ..core.relay_errors import is_relay_error_body
from .free_provider_registry import ProviderCategory, free_provider_registry
from .model_availability import (
    _ZERO_COST_CODES,
    _infer_provider_code,
    _to_llm_providers_name,
)

logger = logging.getLogger(__name__)


def _invalidate_llm_catalog_caches() -> None:
    """尽力通知 /llm/models 作废响应与目录快照缓存(延迟导入防循环依赖)。"""
    try:
        from ..routers.llm import invalidate_model_catalog_caches

        invalidate_model_catalog_caches()
    except Exception:  # pragma: no cover - 测试或独立调用时路由未必已加载
        pass

# 自动复测间隔(秒)— 用户要求每半小时跑一遍
PROBE_INTERVAL_S = 1800
# 自动轮次里「顺带同步上游清单」的节流窗(秒)= 机主口中的每五小时档。
# 探测每 30 分钟一轮,但全量同步要打所有 provider 的 /v1/models,不必每轮都跑。
UPSTREAM_SYNC_INTERVAL_S = 5 * 3600
# 手动刷新的同步防抖窗(秒):连点刷新时不重复打上游,但不影响健康探测照常跑。
UPSTREAM_SYNC_MANUAL_DEBOUNCE_S = 60.0
# 上游同步失败后的退避窗(秒):失败不按 5 小时记,下一轮自动探测时即可重试。
UPSTREAM_SYNC_RETRY_S = 5 * 60.0
# 复用「已在跑的上游同步」时等待其落库的上限(秒):超时则沿用现有目录继续探测,
# 不让手动刷新被一个卡死的同步无限拖住。
UPSTREAM_SYNC_WAIT_S = 180.0
# 单模型探测超时(秒)— 与 provider 级 ping 对齐,避免把 9-16s 的慢模型误杀
PROBE_TIMEOUT_S = 20.0
# 并发上限(控制对同一厂商的请求密度,避免把探测自己打成 429)
# 2026-11-11:8 → 4。每轮每模型已从 1 个请求变成 2 个(可用性+工具),8 并发时
# 平台中转账号池成片 ReadTimeout / 429,能力只能记"未知",探测本身成了噪声源。
PROBE_CONCURRENCY = 4
# 工具探测单独的超时:中转账号池慢,20s 会把"慢但支持"误记成未知;
# 流式判定要等整段输出收完,推理模型常超过 45s,故给 90s。
_TOOL_PROBE_TIMEOUT_S = 90.0
# 状态有效期(秒)— 超过两轮未复测则不再据此隐藏模型
STATUS_TTL_S = PROBE_INTERVAL_S * 2
# 线上失败回写的去重窗(秒):一次流式请求会带多轮重试,同一模型同一原因
# 只写一次,避免把落盘文件刷成流水账(2026-11-18 立)。
_RUNTIME_FAILURE_DEDUP_S = 30.0
# 同一模型连续失败次数达到此值才隐藏(仅 404 属模型级明确错误,可一次隐藏)
MAX_CONSECUTIVE_FAILURES = 2
# 目录扫描轮询步长(秒)/ 没有任何候选时不空转
_IDLE_POLL_S = 60
# 进程启动自举目录前等待 provider 级首轮刷新的上限(秒)
_BOOTSTRAP_WAIT_S = 90.0
# 自举失败/目录为空时的重试间隔(秒),避免空转打 DB
_BOOTSTRAP_RETRY_S = 60.0
# 账户级错误码:不据此隐藏单个模型
_ACCOUNT_LEVEL_STATUS = frozenset({401, 402, 403, 429})
# 上游 id 需要剥离的网关前缀(与实际调用路由对齐)
_STRIP_PREFIXES = (
    "gemini/",
    "agnes/",
    "nvidia/",
    "openrouter/",
    "stepfun/",
    "workbuddy/",
    "groq/",
    "scaleway/",
    "vercel/",
)
# 不是 OpenAI 兼容协议(或需要特殊账号参数)的 provider:不做直连探测,避免误判
_PROBE_SKIP_CODES = frozenset({"aihorde", "anthropic", "doubao_web"})

# 2027-01-01 立(2027-01-02 升级为真协议探活):这些用途的模型不是聊天补全协议
# (图像生成走 images、语音识别走 audio/transcriptions、语音合成/向量/重排/审核各有
# 专用端点或请求结构)。模型级探活绝不能发 /chat/completions:实测 Cloudflare
# flux-1-schnell 报 "Additional or unevaluated properties '/messages'"、whisper 报
# "required properties at '/' are 'audio'" 会被误判 down;Gemini TTS 走聊天接口每轮
# 还会额外发无用工具探针烧免费额度后被判 quota down。
# 也不能像早先那样直接返回 ok=True(等于只靠 provider 健康 + 目录在册冒充模型健康:
# SwiftAPI 密钥失效时 6 个图像模型仍被标 healthy)。
# 现在的做法是**零计费协议探活**:按厂商真实协议发一次必然被参数校验拒绝的请求
# (缺 input/prompt 或空 body),或用只读的模型元数据/模型清单接口;上游在推理前就
# 返回 4xx 校验错误(而不是 401/404/无路由),即证明「凭据有效 + 模型在册 + 协议可达」。
# 分类单源取 model_catalog.NON_CONVERSATIONAL_CATEGORIES;music 是目录额外音频分类。
def _non_chat_probe_categories() -> frozenset[str]:
    from .model_catalog import NON_CONVERSATIONAL_CATEGORIES

    values = {str(getattr(c, "value", c)) for c in NON_CONVERSATIONAL_CATEGORIES}
    values.add("music")
    return frozenset(values)


def _conversational_categories() -> frozenset[str]:
    """对话类用途(chat/vision),复用 model_catalog 的单一分类口径。

    非对话模型走各自的零计费协议探活,不再按聊天协议判死也不再无条件标 healthy;
    工具调用、长上下文针测和 caps_verified 仍只对对话类有意义,否则媒体模型会被拉去
    发 16k chat 或工具请求,白白消耗额度并留下假的能力失败。
    """
    from .model_catalog import CONVERSATIONAL_CATEGORIES

    return frozenset(str(getattr(c, "value", c)) for c in CONVERSATIONAL_CATEGORIES)
# 错误文案里的账户级关键词:余额不足/配额/限流/鉴权失败(即使 HTTP 400 也不能据此隐藏模型)
_ACCOUNT_LEVEL_KEYWORDS = (
    "credit balance",
    "insufficient",
    "quota",
    "billing",
    "balance",
    "rate limit",
    "invalid api key",
    "api key not valid",
    "incorrect api key",
    "invalid key",
    "unauthorized",
    "authentication",
    "permission denied",
    "access denied",
    "not authorized",
    # 国内厂商中文文案(HTTP 400 也常见):避免把账户级错误当模型死亡
    "余额不足",
    "账户余额",
    "欠费",
    "配额",
    "限流",
    "频率限制",
    "鉴权失败",
    "认证失败",
    "未授权",
    "无权访问",
    "无效的api",
    "无效的密钥",
    "密钥无效",
    "无效密钥",
)
# 余额耗尽类文案:虽属账户级,但模型确实调不通 ⇒ 一次即隐藏
_BALANCE_EXHAUSTED_KEYWORDS = (
    "insufficient account balance",
    "insufficient_balance",
    "insufficient_quota",
    "no credits remaining",
    "credit balance",
    "insufficient balance",
    "not enough balance",
    "need positive balance",
    "run out of credits",
    "out of credits",
    "spending-limit",
    "personal-team-blocked",
    "add credits",
    "overdue-payment",
    "overdue payment",
    "account is in good standing",
    # 2026-11-18 立(真机实证):Cloudflare Workers AI 免费额度用尽只回一句
    # "you have used up your daily free allocation of 10,000 neurons, please upgrade …",
    # 上文所有词一条都不命中 ⇒ 被归成"账户级" ⇒ 既不隐藏也不标注,
    # 用户点下去必 429。额度耗尽按既有设计属"模型确实调不通"档,一次即隐藏。
    "used up your daily free allocation",
    "daily free allocation",
    "upgrade to cloudflare",
    "exceeded your quota",
    "quota has been exceeded",
    "quota exceeded",
    "free tier limit",
    "monthly limit reached",
    "额度已用尽",
    "额度用尽",
    "配额已用尽",
    "余额不足",
    "额度不足",
    "剩余额度",
    "欠费",
    "账户余额",
)
# 400/403/422/200 文案里的"模型不存在/不可用"语义:命中允许一次隐藏
_MODEL_NOT_FOUND_KEYWORDS = (
    "model not found",
    "model_not_found",
    "no route for that uri",
    "model not exist",
    "model does not exist",
    "invalid model",
    "unknown model",
    "no such model",
    "not a valid model",
    "unsupported model",
    "model is unavailable",
    "model unavailable",
    "no longer available",
    "decommissioned",
    "is not available on the",
    "model agreement",
    "use /v1/responses instead",
    "not allowed to access",
    "access-denied",
    "accessdenied.unpurchased",
    "only available on agentic harnesses",
    # WorkBuddy 上游 code=11102:账号池里没有这个模型的 service info(没开通/已下线)。
    # 2026-11-12 实测 hy4-preview-x / minimax-m3 / hunyuan-2.0-thinking 三个都回这条,
    # 一直记"未知"会让界面上永远挂着"长上下文未验证",实际是上游没这个服务。
    "service info not found",
    "service not found",
    "服务信息不存在",
    "模型不存在",
    "模型无效",
    "模型不可用",
    "未找到模型",
    "不支持的模型",
    "模型已下线",
)
# 落盘/返回前脱敏:上游错误文案可能回显 key 片段
_SECRET_RE = re.compile(
    r"(?:sk[-_][A-Za-z0-9_-]{6,}|Bearer\s+[A-Za-z0-9._-]{6,}"
    r"|(?:api[_-]?key|token)[\"'=:\s]+[A-Za-z0-9._-]{6,})",
    re.IGNORECASE,
)


def _redact_secrets(text: str) -> str:
    """把错误文案里的密钥片段替换掉(状态文件与日志不落明文 key)。"""
    return _SECRET_RE.sub("[REDACTED]", text or "")


def _opt_bool(value: Any) -> bool | None:
    """状态文件里的三态布尔:只认真正的 JSON bool,其余一律视为未知。"""
    return value if isinstance(value, bool) else None


def _classify_error(text: str, status_code: int) -> tuple[bool, bool]:
    """把上游错误分类为 (account_level, model_level)。

    - account_level: 限流/鉴权等账户级问题,不据此隐藏单个模型
    - model_level: 上游明确不认识/已下线该模型,一次即隐藏
    - 余额耗尽单独归类:虽属账户级,但模型确实调不通 ⇒ 一次即隐藏
    """
    lowered = (text or "").lower()
    balance_exhausted = any(k in lowered for k in _BALANCE_EXHAUSTED_KEYWORDS)
    model_keyword = any(k in lowered for k in _MODEL_NOT_FOUND_KEYWORDS)
    # 模型级明确不可用的文案优先于状态码:403 也可能是"该模型不在当前套餐内"
    model_level = status_code == 404 or balance_exhausted or model_keyword
    account_level = (
        any(k in lowered for k in _ACCOUNT_LEVEL_KEYWORDS) or status_code in _ACCOUNT_LEVEL_STATUS
    ) and not model_level
    return account_level, model_level


# 硬失败档:这些原因在半天内不许凭 TTL 复活(额度按日结算/密钥不会自己好/模型不会自己回来)。
# 普通 down 仍用 STATUS_TTL_S 快速自愈 —— 一次网络抖动不该让模型半天不可选。
_HARD_FAILURE_REASONS = frozenset({"quota", "auth", "model_missing"})
_HARD_FAILURE_TTL_S = 6 * 3600


def _is_infra_error(text: str) -> bool:
    """传输层/基础设施错误(连不上、代理、超时、协议中断)。

    2026-11-22 立:这类错误说明"这次没连上",不说明"这个模型不存在"。把它当成
    模型死亡会让一条网络抖动永久写进健康状态,界面上表现为"密钥失效"。
    """
    lowered = (text or "").lower()
    return any(
        k in lowered
        for k in (
            "connecterror",
            "all connection attempts failed",
            "connecttimeout",
            "pooltimeout",
            "readtimeout",
            "writetimeout",
            "proxyerror",
            "remoteprotocolerror",
            "readerror",
            "writeerror",
            "toomanyredirects",
            "connection reset",
        )
    )


def _reason_of(text: str, status_code: int) -> str:
    """把上游错误归到一个**原因档**(空串 = 不归因,不记账)。

    2026-11-18 立:与 `_classify_error` 共用同一批关键词常量(不立第二份口径),
    但回答的是另一个问题 —— 前者答"要不要隐藏这个模型",这里答"为什么调不通"。
    探测与线上失败回写都走本函数,保证同一句错误在两条路径上得到同一档。
    """
    lowered = (text or "").lower()
    if status_code == 404 or any(k in lowered for k in _MODEL_NOT_FOUND_KEYWORDS):
        return "model_missing"
    if any(k in lowered for k in _BALANCE_EXHAUSTED_KEYWORDS):
        return "quota"
    if status_code in (401, 403):
        return "auth"
    if status_code == 429 or any(k in lowered for k in _ACCOUNT_LEVEL_KEYWORDS):
        return "rate_limit"
    return ""


def _ttl_of(state: ModelProbeState) -> float:
    """该状态的有效期:硬失败档给半天,其余沿用 STATUS_TTL_S。"""
    return _HARD_FAILURE_TTL_S if state.reason in _HARD_FAILURE_REASONS else STATUS_TTL_S


# base 不含 /v1 的 OpenAI 兼容厂商(直接拼 /chat/completions)
_NO_V1_BASE_CODES = frozenset({"perplexity"})
# 健康状态落盘文件:重启后立即沿用上一轮结论,避免死模型在首轮探测完成前重新出现
_STATE_FILE = Path(__file__).resolve().parents[2] / "data" / "model_health_state.json"


@dataclass
class ModelProbeState:
    """单个模型的最近一次探测结果(可用性 + 已实测能力)。"""

    status: str = "pending"  # pending / healthy / down
    checked_at: float = 0.0
    error: str = ""
    latency_ms: int = 0
    consecutive_failures: int = 0
    # 2026-11-18 立:线上真实请求失败的原因分档(供前端分"额度已尽/密钥失效/限流"
    # 三段展示,而不是只给一句"未验证")。空串=探测结论,非运行时回写。
    reason: str = ""
    # 2026-11-11 立:用户要求把验收标准从"端口活着"提升到实测能力。
    # 三项能力只做标注,不参与 filter_available 的 down 判定(不支持 ≠ 隐藏)。
    stream_ok: bool | None = None
    stream_ttft_ms: int = 0
    tools_ok: bool | None = None
    tools_error: str = ""
    context_tokens: int = 0
    context_ok: bool | None = None
    context_error: str = ""
    context_checked_at: float = 0.0


@dataclass
class ProbeOutcome:
    """一次模型级探测的完整结论(可用性 + 流式/工具能力)。"""

    ok: bool
    http_status: int = 0
    latency_ms: int = 0
    error: str = ""
    account_level: bool = False
    model_level: bool = False
    stream_ok: bool | None = None
    stream_ttft_ms: int = 0
    tools_ok: bool | None = None
    tools_error: str = ""


@dataclass
class _ProbeTarget:
    """探测所需的连接信息(可用性 / 工具 / 长上下文共用)。"""

    code: str
    chat_url: str
    headers: dict[str, str]
    proxy: str | None
    upstream_model: str


def _strip_upstream_prefix(model_id: str, provider_code: str) -> str:
    """把网关暴露的模型 id 还原成上游 API 认识的模型名。

    Cloudflare 的 "@cf/..." 前缀是上游名字本身的一部分,不能剥。
    """
    if provider_code == "cloudflare_workers_ai" or model_id.startswith("@cf/"):
        return model_id
    prefixes = (f"{provider_code}/", *_STRIP_PREFIXES)
    for prefix in prefixes:
        if prefix and model_id.startswith(prefix):
            return model_id[len(prefix):]
    return model_id


def _relay_keeps_full_id(provider_code: str) -> bool:
    """relay 网关按目录里的完整 id 路由,直连厂商才需要剥掉网关前缀。

    自家账号池 relay(workbuddy_relay 等)的白名单按带厂商前缀的 id 登记
    (如 workbuddy/*),剥成 kimi-k3-1 会被 403「模型不在白名单」拒绝 ——
    可用性探测曾用完整 id 复测兜底,但工具/长上下文探测没有兜底,于是整家
    平台模型的能力结论都被这个 403 污染。统一在这里决定,三处探测共用。
    """
    return provider_code.endswith("_relay")


def _resolve_credentials(provider_code: str) -> tuple[str, str]:
    """返回 (api_key, api_base);与 model_availability 的 provider 级 ping 同源。"""
    from ..core.config import settings
    from .model_availability import model_availability

    cfg = settings.get_provider_config(_to_llm_providers_name(provider_code))
    api_key = (cfg.api_key or "").strip()
    api_base = (cfg.api_base or "").strip()
    provider = free_provider_registry.get_by_code(provider_code)
    if provider and not api_base:
        api_base = (provider.default_base_url or "").strip()
    if not api_key and provider:
        for env_var in provider.key_env_vars:
            val = os.environ.get(env_var, "").strip()
            if val and not val.startswith(("http://", "https://")):
                api_key = val
                break
    # 2026-12-31 修:只在管理端「模型配置」(ai_model_config)保存的全局
    # provider 凭据同样可用于模型级探活,否则 SwiftAPI 等通道会被判无凭据跳过。
    if not api_key or not api_base:
        db_key, db_base = model_availability.get_db_credentials(provider_code)
        if not api_key:
            api_key = db_key
        if not api_base:
            api_base = db_base
    return api_key, api_base


def _chat_url(api_base: str, provider_code: str = "") -> str:
    base = api_base.rstrip("/")
    # 配置里已经写全了 chat 路径(常见误配):直接用,避免拼出 /chat/completions/chat/completions
    if base.endswith("/chat/completions"):
        return base
    if provider_code in _NO_V1_BASE_CODES:
        return f"{base}/chat/completions"
    if base.endswith(("/v1", "/openai", "/v4")):
        return f"{base}/chat/completions"
    return f"{base}/v1/chat/completions"


def _needs_completion_tokens(body: str) -> bool:
    """判断 400 是否因为推理模型不接受 max_tokens(OpenAI o1/o3/o4 等)。"""
    lowered = body.lower()
    if "max_completion_tokens" in lowered:
        return True
    return "max_tokens" in lowered and (
        "unsupported" in lowered or "not supported" in lowered
    )


def _needs_stream(body: str) -> bool:
    """判断 400 是否因为该模型只接受流式调用(非流式会被直接拒绝)。"""
    lowered = body.lower()
    return "stream" in lowered and any(
        k in lowered
        for k in (
            "must be true",
            "only support",
            "not supported",
            "requires stream",
            "stream=true",
            "stream mode",
            "streaming is required",
        )
    )


# 流式探测被拒后仍值得用非流式复测的状态码:多为"不支持流式参数/工具参数"类拒绝,
# 不代表模型不可用;404/401/402/429 等明确不可用或账户级问题不复测,省一次请求。
_STREAM_FALLBACK_STATUS = frozenset({400, 405, 422, 501})
# 工具调用探测用量:极简 function tool + 512 tokens,成本可忽略。
# 不能压到 64:推理模型会先把预算花在思考上,截断后根本没机会发 tool_calls,
# 实测会把 kimi-k3/k2.7 这类明确支持工具的模型误判成"未实际触发"。
# 工具探测判 false 前的确认间隔:并发压力下账号池会回纯文本/半截流,
# 一次就落"不支持"会把可用模型标签打错(2026-11-12 实测 14 个 workbuddy 被误判)。
_TOOL_PROBE_RETRY_DELAY_S = 0.6
_TOOL_PROBE_MAX_TOKENS = 512
# 长上下文针测的输出预算:验证码本身只有十几个字符,但推理模型会先花预算思考。
# 24 → 256 治住了"还没开口就被截断";2026-11-12 实测 256 仍不够——
# nemotron-3.5-lightning / dots-3-note 这两个推理模型 256 全花在思考上,
# 可见回复为空,一直停在"未判定"。再抬到 1024:16k 预填充的成本远大于这 1024,
# 而"能答出来"才是这条针测唯一要判的事实。
_CONTEXT_PROBE_MAX_TOKENS = 1024
# 长上下文针测的超时:16k token 预填充比 ping 慢,给 6 倍预算(120s)。
# 免费推理模型在 16k 预填充下首字常要 60s 以上,3 倍会把"慢但可用"记成未知。
CONTEXT_PROBE_TIMEOUT_S = PROBE_TIMEOUT_S * 6
# 首轮覆盖上限:状态清空/首次部署时「从未测过」的模型一次性测完(16k 预填充成本可忽略),
# 避免前端挂着一整天的"长上下文未验证";显式配置 MODEL_HEALTH_CONTEXT_PROBES_PER_CYCLE 时以配置为准。
_INITIAL_COVERAGE_MAX = 48
# 长上下文针测并发:16k 预填充很慢,串行会把首轮覆盖拖到几十分钟;3 并发与可用性探测同档。
_CONTEXT_PROBE_CONCURRENCY = 3
# 判定"请求内容与工具/function 有关"的关键词(400/422 时区分能力缺失与协议错误)。
_TOOL_KEYWORDS = ("tool", "function", "tools", "functions")
# 未通过结论的最小复测间隔(小时):防止配成 0 后每轮(30 分钟)都把失败模型重打一遍,
# 把上游限流打成雪崩;1 小时 = 每两轮一次,足够让修完的上游在当天自愈。
_MIN_CONTEXT_RETRY_HOURS = 1.0


def _env_int(name: str, default: int, minimum: int = 1) -> int:
    """读取正整数环境变量;非法值回退默认值(不因误配让探测逻辑崩溃)。"""
    raw = os.environ.get(name)
    if raw is None or not str(raw).strip():
        return default
    try:
        return max(minimum, int(str(raw).strip()))
    except ValueError:
        return default


def _env_float(name: str, default: float, minimum: float = 0.0) -> float:
    raw = os.environ.get(name)
    if raw is None or not str(raw).strip():
        return default
    try:
        return max(minimum, float(str(raw).strip()))
    except ValueError:
        return default


def _context_probe_tokens() -> int:
    return _env_int("MODEL_HEALTH_CONTEXT_PROBE_TOKENS", 16000, minimum=256)


def _context_probe_days() -> float:
    """长上下文结论的复测周期(天),只作用于**已通过**的模型。

    通过的结论稳定,7 天复测一次足够;未通过/未判定的结论不能跟着一起吃
    7 天 TTL —— 2026-11-12 实测踩过:relay 回环 bug 让 19 个模型在几小时内
    拿到 `false`/`null`,修完代码后这些结论仍然挂在状态文件里不肯退场,
    界面就一直显示"长上下文未验证"。所以失败档走 `_context_retry_days()`。
    """
    return _env_float("MODEL_HEALTH_CONTEXT_PROBE_DAYS", 7.0, minimum=0.0)


def _context_retry_days() -> float:
    """未通过/未判定结论的复测周期(天):默认 1 天,让修完的上游能自己洗白。"""
    return _env_float(
        "MODEL_HEALTH_CONTEXT_RETRY_DAYS",
        1.0,
        minimum=_MIN_CONTEXT_RETRY_HOURS / 24,
    )


def _context_probes_per_cycle() -> int:
    # 0 = 暂停长上下文针测(省钱开关)。
    # 默认 3:16k 预填充单次成本仍可忽略,而 40 多个可用模型的首次覆盖若按 1 个/轮
    # 要跑将近一天,用户在前端只能看到零星几个模型有长上下文结论。
    return _env_int("MODEL_HEALTH_CONTEXT_PROBES_PER_CYCLE", 3, minimum=0)


def _context_budget_explicit() -> bool:
    """机主是否显式配置了每轮预算:显式配置时一切以配置为准(含首轮加速)。"""
    return bool((os.environ.get("MODEL_HEALTH_CONTEXT_PROBES_PER_CYCLE") or "").strip())


def _build_probe_target(model_id: str, provider_hint: str) -> _ProbeTarget | None:
    """解析探测目标;返回 None 表示该模型不由本模块直连探测。

    跳过条件与原 _probe_model 完全一致(非 OpenAI 兼容 / 本地 provider /
    无 base / 无凭据),避免把无法探测的模型误判为 down。
    """
    from ..core.config import settings

    hint_code = provider_hint.strip()
    code = _infer_provider_code(model_id) or hint_code
    if not code:
        return None
    if code in _PROBE_SKIP_CODES:
        return None
    provider = free_provider_registry.get_by_code(code)
    if provider and provider.category == ProviderCategory.LOCAL:
        return None
    if not provider and not hint_code:
        return None

    api_key, api_base = _resolve_credentials(code)
    # 推断厂商没有凭据、但目录条目登记了另一个厂商:改用条目登记的厂商,
    # 避免用错误厂商的 key/base 探测(裸模型名跨厂商重名时会被误判成 down)。
    if (
        (not api_base or (not api_key and code not in _ZERO_COST_CODES))
        and hint_code
        and hint_code != code
    ):
        h_key, h_base = _resolve_credentials(hint_code)
        if h_base and (h_key or hint_code in _ZERO_COST_CODES):
            code, api_key, api_base = hint_code, h_key, h_base
    if not api_base:
        return None
    if not api_key and code not in _ZERO_COST_CODES:
        return None

    headers: dict[str, str] = {"Content-Type": "application/json"}
    if api_key:
        headers["Authorization"] = f"Bearer {api_key}"
    try:
        from ..core.provider_caps import resolve_provider_headers

        headers.update(resolve_provider_headers(code))
    except Exception:
        pass

    proxy = (
        (settings.sync_proxy_url_by_provider.get(code) or settings.sync_proxy_url or "").strip()
    ) or None
    return _ProbeTarget(
        code=code,
        chat_url=_chat_url(api_base, code),
        headers=headers,
        proxy=proxy,
        upstream_model=(
            model_id if _relay_keeps_full_id(code) else _strip_upstream_prefix(model_id, code)
        ),
    )


# ---------------------------------------------------------------------------
# 非对话模型零计费协议探活(2027-01-02 立)
#
# 判定顺序固定为:账户级/模型级错误分类 → 协议校验拒绝(ok) → 其他失败。
# 校验拒绝只认该协议真实返回过的文案特征,避免把协议不匹配或 401/404 误判健康;
# 所有请求都不带 prompt/input/audio/messages 等推理输入,上游在推理前即拒绝,零计费。
# ---------------------------------------------------------------------------


def _modality_base(chat_url: str) -> str:
    """从聊天补全地址还原厂商基础地址(去掉 /chat/completions 后缀)。"""
    base = (chat_url or "").rstrip("/")
    suffix = "/chat/completions"
    if base.endswith(suffix):
        base = base[: -len(suffix)]
    return base


def _extract_model_ids(payload: str) -> set[str]:
    """从 /models 响应里抽取模型名(兼容 OpenAI/通用中转/数组三种结构)。"""
    try:
        data = json.loads(payload or "")
    except Exception:
        return set()
    items: Any = data
    if isinstance(data, dict):
        items = []
        for key in ("data", "models", "result", "items"):
            value = data.get(key)
            if isinstance(value, list):
                items = value
                break
    if not isinstance(items, list):
        return set()
    out: set[str] = set()
    for item in items:
        if isinstance(item, str) and item.strip():
            out.add(item.strip())
        elif isinstance(item, dict):
            for key in ("id", "model", "name"):
                value = item.get(key)
                if isinstance(value, str) and value.strip():
                    out.add(value.strip())
                    break
    return out


def _model_in_list(model_id: str, upstream_model: str, ids: set[str]) -> bool:
    """模型清单是否包含目标模型(按全名、去前缀裸名或 / 后缀三种口径对齐)。"""
    candidates = {
        item.strip().lower()
        for item in (model_id, upstream_model, upstream_model.rsplit("/", 1)[-1])
        if item and item.strip()
    }
    lowered = {item.lower() for item in ids}
    return any(entry in candidates or entry.rsplit("/", 1)[-1] in candidates for entry in lowered)


def _is_modality_validation_rejection(protocol: str, status: int, text: str) -> bool:
    """上游的 4xx 回执是否是「请求参数不合法」而非「模型/凭据有问题」。"""
    if status not in (400, 422):
        return False
    lowered = (text or "").lower()
    if protocol in ("qwen_embedding", "qwen_rerank"):
        return "input" in lowered and any(
            key in lowered
            for key in (
                "should not be null",
                "field required",
                "required",
                "missing",
                "invalid",
                "不能为空",
                "必填",
            )
        )
    if protocol == "cloudflare_run":
        return any(
            key in lowered
            for key in (
                "bad input",
                "invalid input",
                "required properties",
                "required property",
            )
        )
    if protocol == "openai_image":
        return "prompt" in lowered and any(
            key in lowered
            for key in ("required", "missing", "invalid", "不能为空", "必填", "参数")
        )
    return False


def _modality_ok(status: int, started: float) -> ProbeOutcome:
    return ProbeOutcome(
        ok=True,
        http_status=status,
        latency_ms=int((time.monotonic() - started) * 1000),
    )


def _modality_fail(
    status: int,
    text: str,
    started: float,
    *,
    force_model_level: bool = False,
    message: str = "",
) -> ProbeOutcome:
    raw = text or ""
    account_level, model_level = _classify_error(raw, status)
    if force_model_level:
        model_level = True
    if model_level:
        account_level = False
    body = raw[:180].replace("\n", " ")
    error = message or f"HTTP {status}: {body}"
    return ProbeOutcome(
        ok=False,
        http_status=status,
        latency_ms=int((time.monotonic() - started) * 1000),
        error=_redact_secrets(error)[:200],
        account_level=account_level,
        model_level=model_level,
    )


def _judge_modality(protocol: str, status: int, text: str, started: float) -> ProbeOutcome:
    """非对话协议探活统一判定:成功/校验拒绝→健康;账户/模型/未识别错误→失败。"""
    if 200 <= status < 300:
        return _modality_ok(status, started)
    account_level, model_level = _classify_error(text or "", status)
    if (
        not account_level
        and not model_level
        and _is_modality_validation_rejection(protocol, status, text)
    ):
        return _modality_ok(status, started)
    return _modality_fail(status, text, started)


def _merge_modality_headers(
    base_headers: dict[str, str],
    extra_headers: dict[str, str] | None,
) -> dict[str, str]:
    """合并探针请求头;Gemini 原生接口只认 x-goog-api-key,不能同时携带 Bearer。

    生产实测:带 Authorization: Bearer <key> 再附 x-goog-api-key 会被 Google 401
    "API keys are not supported by this API. Expected OAuth2 access token...";
    改为只保留 x-goog-api-key 后同一 key 返回 200 模型元数据。
    """
    headers = dict(base_headers)
    if not extra_headers:
        return headers
    if any(key.lower() == "x-goog-api-key" for key in extra_headers):
        headers = {k: v for k, v in headers.items() if k.lower() != "authorization"}
    headers.update(extra_headers)
    return headers


async def _send_modality_request(
    target: _ProbeTarget,
    method: str,
    url: str,
    body: dict[str, Any] | None = None,
    extra_headers: dict[str, str] | None = None,
) -> tuple[int, str]:
    """执行一次协议探针请求;独立成函数便于单测替换为确定性回执。"""
    headers = _merge_modality_headers(target.headers, extra_headers)
    async with httpx.AsyncClient(
        timeout=PROBE_TIMEOUT_S,
        proxy=target.proxy,
        follow_redirects=True,
    ) as client:
        if method.upper() == "GET":
            resp = await client.get(url, headers=headers)
        else:
            resp = await client.post(url, headers=headers, json=body or {})
        return resp.status_code, resp.text or ""


def _gemini_metadata_ok(text: str) -> bool:
    try:
        data = json.loads(text or "")
    except Exception:
        return False
    return (
        isinstance(data, dict)
        and isinstance(data.get("name"), str)
        and data["name"].startswith("models/")
    )


_LOCAL_MEDIA_PROVIDER = "ihui_local_media"


async def _probe_local_media_model(
    model_id: str,
    category: str,
    started: float,
) -> ProbeOutcome | None:
    """本地零成本媒体模型的真机就绪探活(2027-01-02 立)。

    这些模型不经过任何外部厂商、也不需要 API key,不能拿"平台健康 + 目录在册"
    冒充模型健康;逐档核对本机真实依赖、模型文件与编码器(全部零推理开销,
    不发起付费请求、不消耗外部额度):

    - piper-zh-huayan-tts: 本地 Piper ONNX 模型文件 + piper/onnxruntime 包在位
    - edge-xiaoxiao-tts: 微软免费 edge-tts 声线清单只读接口可达且含目标声线
    - sensevoice-small-asr: 本地 SenseVoiceSmall 模型与 tokens 在位 + sherpa-onnx 可导入
    - rapidocr-zh: 本地 RapidOCR 引擎能真实初始化(模型随包)
    - agnes-video-local: 本机 OpenCV/PIL/中文字体与 H.264/MP4 编码器可真实开写
    """
    lowered = (model_id or "").strip().lower()
    bare = lowered.rsplit("/", 1)[-1]
    if not lowered.startswith(f"{_LOCAL_MEDIA_PROVIDER}/") and bare not in {
        "piper-zh-huayan-tts",
        "edge-xiaoxiao-tts",
        "sensevoice-small-asr",
        "rapidocr-zh",
        "agnes-video-local",
    }:
        return None

    def _ok() -> ProbeOutcome:
        return _modality_ok(200, started)

    def _fail(message: str) -> ProbeOutcome:
        return _modality_fail(0, "", started, force_model_level=True, message=message)

    def _has_module(name: str) -> bool:
        import importlib.util

        return importlib.util.find_spec(name) is not None

    try:
        if bare == "piper-zh-huayan-tts":
            from ..core import tts_piper

            if not tts_piper.available():
                return _fail("本地 Piper 中文语音模型文件缺失(PIPER_MODEL_PATH 指向的文件不存在)")
            if not _has_module("piper") or not _has_module("onnxruntime"):
                return _fail("本地 Piper 语音合成依赖缺失(需要 piper 与 onnxruntime)")
            return _ok()

        if bare == "edge-xiaoxiao-tts":
            if not _has_module("edge_tts"):
                return _fail("免费 edge-tts 语音合成依赖缺失")
            import edge_tts

            try:
                voices = await asyncio.wait_for(edge_tts.list_voices(), timeout=6.0)
            except asyncio.TimeoutError:
                return _fail("微软免费语音声线清单探测超时(6s)")
            names = {
                str(item.get("ShortName") or "")
                for item in (voices or [])
                if isinstance(item, dict)
            }
            if "zh-CN-XiaoxiaoNeural" in names:
                return _ok()
            return _fail("微软免费语音声线清单未包含 zh-CN-XiaoxiaoNeural")

        if bare == "sensevoice-small-asr":
            if not _has_module("sherpa_onnx"):
                return _fail("本地语音识别依赖缺失(sherpa-onnx)")
            from ..routers import voice_stt

            configured = getattr(voice_stt, "_sensevoice_configured", None)
            if not callable(configured) or not configured():
                return _fail("本地 SenseVoiceSmall 模型文件或开关未就绪(SENSEVOICE_*)")
            return _ok()

        if bare == "rapidocr-zh":
            from .sag2_lexical import ocr_text

            if not _has_module("rapidocr_onnxruntime"):
                return _fail("本地 OCR 依赖缺失(rapidocr-onnxruntime)")
            try:
                engine, reason = await asyncio.wait_for(
                    asyncio.to_thread(ocr_text._get_rapid), timeout=20.0
                )
            except asyncio.TimeoutError:
                return _fail("本地 RapidOCR 引擎初始化超时(20s)")
            if engine is None:
                return _fail(f"本地 RapidOCR 引擎未就绪: {reason or '未知原因'}")
            return _ok()

        if bare == "agnes-video-local":
            from . import local_video

            ready, reason = await asyncio.to_thread(local_video.available)
            if ready:
                return _ok()
            return _fail(f"本地视频渲染引擎未就绪: {reason or '未知原因'}")
    except Exception as e:  # noqa: BLE001 - 探活异常必须判失败并留因,不能抛上去
        return _fail(f"本地媒体探活异常: {type(e).__name__}: {e}")

    return _fail(f"本地媒体模型未登记探活: {model_id or category}")


async def _probe_non_chat_model(
    model_id: str,
    provider_hint: str,
    category: str,
) -> ProbeOutcome:
    """非对话模型模型级探活入口:只按真实协议发零计费请求,不再直接返回健康。"""
    started = time.monotonic()
    local_outcome = await _probe_local_media_model(model_id, category, started)
    if local_outcome is not None:
        return local_outcome
    target = _build_probe_target(model_id, provider_hint)
    if target is None:
        return _modality_fail(
            0,
            "",
            started,
            message="非对话模型无法验证:缺少可用的厂商凭据或直连端点",
        )
    try:
        return await _dispatch_non_chat_probe(model_id, category, target, started)
    except Exception as e:  # 传输层抖动不立即判死(与聊天探针同口径)
        return ProbeOutcome(
            ok=False,
            latency_ms=int((time.monotonic() - started) * 1000),
            error=_redact_secrets(f"{type(e).__name__}: {e}")[:200],
        )


async def _dispatch_non_chat_probe(
    model_id: str,
    category: str,
    target: _ProbeTarget,
    started: float,
) -> ProbeOutcome:
    """按厂商/用途分派协议探针;已知厂商逐一覆盖,未知厂商退回 /models 清单核验。"""
    base = _modality_base(target.chat_url)
    code = target.code

    if code == "gemini":
        # Gemini 原生模型元数据只读接口:不产生推理,200=模型在册,404=不存在。
        native_base = base[: -len("/openai")] if base.endswith("/openai") else base
        model_name = quote(target.upstream_model, safe="-._~")
        url = f"{native_base}/models/{model_name}"
        extra: dict[str, str] = {}
        auth = target.headers.get("Authorization", "")
        if auth.lower().startswith("bearer "):
            extra["x-goog-api-key"] = auth[7:].strip()
        status, text = await _send_modality_request(target, "GET", url, None, extra)
        if status == 200 and _gemini_metadata_ok(text):
            return _modality_ok(status, started)
        if status == 200:
            return _modality_fail(
                status,
                text,
                started,
                message="HTTP 200: Gemini 模型元数据缺少 name 字段",
            )
        return _modality_fail(status, text, started)

    if code == "pollinations" and category == "image":
        # 免费图像通道零计费清单:image.pollinations.ai/models 返回字符串数组(如 ["sana"])。
        # 只读模型清单核验在册,绝不调用生成端点;清单里没有目标模型即模型级判死。
        image_base = os.environ.get(
            "POLLINATIONS_IMAGE_BASE", "https://image.pollinations.ai"
        ).rstrip("/")
        status, text = await _send_modality_request(target, "GET", f"{image_base}/models", None)
        if status == 200:
            ids = _extract_model_ids(text)
            if ids:
                if _model_in_list(model_id, target.upstream_model, ids):
                    return _modality_ok(status, started)
                return _modality_fail(
                    404,
                    text,
                    started,
                    force_model_level=True,
                    message=f"HTTP 404: model not found in /models: {target.upstream_model}",
                )
            return _modality_fail(
                status,
                text,
                started,
                message="HTTP 200: /models 未返回可解析的模型清单",
            )
        return _modality_fail(status, text, started)

    if code == "qwen" and category in ("embedding", "rerank"):
        # 只对向量/重排走缺参校验探活;图像/语音等其它分类不能拿 /embeddings 的
        # 400 校验错冒充健康,统一落到后面的 /models 在册核验。 
        if category == "rerank":
            parsed = urlsplit(base)
            host = parsed.hostname or ""
            if host == "dashscope.aliyuncs.com" or host.endswith(".aliyuncs.com"):
                url = (
                    f"{parsed.scheme}://{parsed.netloc}"
                    "/api/v1/services/rerank/text-rerank/text-rerank"
                )
            else:
                url = f"{base}/reranks"
            protocol = "qwen_rerank"
        else:
            url = f"{base}/embeddings"
            protocol = "qwen_embedding"
        # 故意不带 input:有效模型回 400 校验错,不存在回 404 model_not_found。
        status, text = await _send_modality_request(
            target,
            "POST",
            url,
            {"model": target.upstream_model},
        )
        return _judge_modality(protocol, status, text, started)

    if code == "cloudflare_workers_ai":
        # Workers AI REST:POST /ai/run/{model};空 body 在推理前被结构校验拒绝。
        root = base[: -len("/v1")] if base.endswith("/v1") else base
        safe_model = quote(target.upstream_model, safe="@/.-_~")
        url = f"{root}/run/{safe_model}"
        status, text = await _send_modality_request(target, "POST", url, {})
        return _judge_modality("cloudflare_run", status, text, started)

    if code == "swiftapi_image" and category == "image":
        # 优先只读模型清单(必然零计费);清单不可用时才退回缺 prompt 的无效生图请求。
        status, text = await _send_modality_request(target, "GET", f"{base}/models", None)
        if status == 200:
            ids = _extract_model_ids(text)
            if ids:
                if _model_in_list(model_id, target.upstream_model, ids):
                    return _modality_ok(status, started)
                return _modality_fail(
                    404,
                    text,
                    started,
                    force_model_level=True,
                    message=f"HTTP 404: model not found in /models: {target.upstream_model}",
                )
            return _modality_fail(
                status,
                text,
                started,
                message="HTTP 200: /models 未返回可解析的模型清单",
            )
        if status in (404, 405, 501):
            status, text = await _send_modality_request(
                target,
                "POST",
                f"{base}/images/generations",
                {"model": target.upstream_model},
            )
            return _judge_modality("openai_image", status, text, started)
        return _modality_fail(status, text, started)

    # 未知厂商的兜底:只读 /models 清单核验凭据与模型在册,不做任何推理请求。
    status, text = await _send_modality_request(target, "GET", f"{base}/models", None)
    if status == 200:
        ids = _extract_model_ids(text)
        if ids:
            if _model_in_list(model_id, target.upstream_model, ids):
                return _modality_ok(status, started)
            return _modality_fail(
                404,
                text,
                started,
                force_model_level=True,
                message=f"HTTP 404: model not found in /models: {target.upstream_model}",
            )
        return _modality_fail(
            status,
            text,
            started,
            message="HTTP 200: /models 未返回可解析的模型清单",
        )
    if category in ("embedding", "image") and status in (404, 405, 501):
        if category == "embedding":
            url = f"{base}/embeddings"
            protocol = "qwen_embedding"
        else:
            url = f"{base}/images/generations"
            protocol = "openai_image"
        status, text = await _send_modality_request(
            target,
            "POST",
            url,
            {"model": target.upstream_model},
        )
        return _judge_modality(protocol, status, text, started)
    return _modality_fail(status, text, started)


def _sse_chunk_has_content(line: str) -> bool:
    """判断一行 SSE 是否是"可解析出 choices/delta"的有效内容块。

    只看 `data:` 行;`[DONE]`、心跳、注释行不算。收到任意一条即证明流式链路可用。
    """
    stripped = (line or "").strip()
    if not stripped.startswith("data:"):
        return False
    data_str = stripped[5:].strip()
    if not data_str or data_str == "[DONE]":
        return False
    try:
        data = json.loads(data_str)
    except Exception:
        return False
    if not isinstance(data, dict) or data.get("error"):
        return False
    choices = data.get("choices")
    if not isinstance(choices, list) or not choices or not isinstance(choices[0], dict):
        return False
    first = choices[0]
    return isinstance(first.get("delta"), dict) or isinstance(first.get("message"), dict)


def _evaluate_200_body(raw_text: str) -> tuple[bool, str, bool, bool]:
    """校验 HTTP 200 的响应体,返回 (ok, error, account_level, model_level)。

    部分代理/厂商把错误包在 HTTP 200 里(HTML 网关页 / error 字段 / 空 choices),
    必须逐项校验,不能只看状态码。
    """
    text = raw_text or ""
    if text.lstrip().lower().startswith("<"):
        return False, "HTTP 200 但返回 HTML 页面(疑似网关/代理劫持)", True, False
    try:
        data = json.loads(text)
    except Exception:
        data = None
    err_payload: Any = None
    if isinstance(data, dict):
        if data.get("error") or data.get("errors") or data.get("success") is False:
            err_payload = data
        else:
            code_val = data.get("code")
            if isinstance(code_val, int) and code_val != 0 and not data.get("choices"):
                err_payload = data
    elif (
        isinstance(data, list)
        and data
        and isinstance(data[0], dict)
        and data[0].get("error")
    ):
        err_payload = data[0]
    if err_payload is not None:
        full_detail = _redact_secrets(json.dumps(err_payload, ensure_ascii=False))
        account_level, model_level = _classify_error(full_detail, 200)
        return False, f"HTTP 200 但响应体报错: {full_detail[:150]}", account_level, model_level
    if isinstance(data, dict):
        choices = data.get("choices")
        if isinstance(choices, list) and not choices:
            return False, "HTTP 200 但 choices 为空", False, False
    return True, "", False, False


def _judge_tools_response(status_code: int, raw_text: str) -> tuple[bool | None, str]:
    """把工具调用探测结果判为 True / False / None(未知)。

    - 200 且有 tool_calls ⇒ True
    - 200 但没调用 / 400·422 明确报错含 tool/function ⇒ False
    - 5xx / 鉴权 / 限流 ⇒ None(未知,不能误判为不支持)
    """
    text = raw_text or ""
    lowered = text.lower()
    body = _redact_secrets(text[:200].replace("\n", " "))
    if status_code == 200:
        try:
            data = json.loads(text)
        except Exception:
            return False, "HTTP 200 但工具探测响应无法解析"
        if not isinstance(data, dict):
            return False, "HTTP 200 但工具探测响应格式异常"
        if data.get("error"):
            if any(k in lowered for k in _TOOL_KEYWORDS):
                return False, f"HTTP 200 但响应体报错: {body[:150]}"
            return None, f"HTTP 200 但响应体报错: {body[:150]}"
        choices = data.get("choices")
        if not isinstance(choices, list) or not choices or not isinstance(choices[0], dict):
            return False, "HTTP 200 但工具探测 choices 为空"
        message = choices[0].get("message")
        calls = message.get("tool_calls") if isinstance(message, dict) else None
        if isinstance(calls, list) and calls:
            return True, ""
        if choices[0].get("finish_reason") == "length":
            # 输出被 max_tokens 截断 ⇒ 无法判定(推理模型可能还在思考阶段),
            # 记"未知"而不是"不支持",避免在界面上给可用模型打错标签。
            return None, "输出被 max_tokens 截断,工具调用未判定"
        return False, "声明支持工具调用但未实际触发"
    if status_code in (400, 422) and any(k in lowered for k in _TOOL_KEYWORDS):
        return False, f"HTTP {status_code}: {body[:150]}"
    return None, (f"HTTP {status_code}: {body[:150]}" if body else "")


def _judge_tools_stream(status_code: int, body: str) -> tuple[bool | None, str]:
    """从流式响应里判定工具调用是否真的发生。

    - 任一 `delta.tool_calls` 带非空 function.name(或老式 function_call)⇒ 支持;
    - `finish_reason=tool_calls` ⇒ 支持;
    - 流正常结束却没有任何工具帧 ⇒ 不支持;
    - 分片到了但函数名始终为空 / 被 max_tokens 截断 / 无有效帧 ⇒ 未判定;
    - 非 200 沿用非流式判据(5xx、429 记未知)。
    """
    if status_code != 200:
        return _judge_tools_response(status_code, body)
    seen_chunk = False
    finish = ""
    empty_name_only = False
    for line in (body or "").splitlines():
        line = line.strip()
        if not line.startswith("data:"):
            continue
        data = line[5:].strip()
        if not data or data == "[DONE]":
            continue
        try:
            chunk = json.loads(data)
        except Exception:
            continue
        choices = chunk.get("choices") if isinstance(chunk, dict) else None
        if not isinstance(choices, list) or not choices:
            continue
        first = choices[0] if isinstance(choices[0], dict) else {}
        seen_chunk = True
        reason = first.get("finish_reason")
        if isinstance(reason, str) and reason:
            finish = reason
        delta = first.get("delta") or first.get("message") or {}
        if not isinstance(delta, dict):
            continue
        if delta.get("function_call"):
            return True, ""
        tool_calls = delta.get("tool_calls")
        if not isinstance(tool_calls, list):
            continue
        for tc in tool_calls:
            if not isinstance(tc, dict):
                continue
            fn = tc.get("function")
            name = fn.get("name") if isinstance(fn, dict) else None
            if isinstance(name, str) and name:
                return True, ""
            empty_name_only = True
    if finish == "tool_calls":
        return True, ""
    if not seen_chunk:
        # 上游无视 stream 直接回了 JSON(含 choices 但没有 data: 帧):按非流式判据兜底
        if '"choices"' in (body or "") and "data:" not in (body or ""):
            return _judge_tools_response(200, body)
        return None, "流式响应无可解析帧,工具调用未判定"
    if empty_name_only:
        return None, "收到 tool_calls 分片但函数名缺失,工具调用未判定"
    if finish == "length":
        return None, "输出被 max_tokens 截断,工具调用未判定"
    if finish not in ("stop", "end_turn"):
        # 没有正常收尾帧(finish_reason 缺失)或非正常收尾:上游可能中途断流。
        # 2026-11-12 实测:账号池在探测并发压力下会中途断流,旧实现把它写成
        # "声明支持但未实际触发",把 14 个本该 true 的 workbuddy 模型打成不支持。
        # 注意 "" 也要判未知 —— [DONE] 之前没有 finish_reason 就是典型的半截流。
        return None, f"流式未正常结束(finish_reason={finish or '缺失'}),工具调用未判定"
    return False, "声明支持工具调用但未实际触发"


def _build_context_probe_text(tokens: int) -> tuple[str, str]:
    """构造确定性的长上下文针测文本,返回 (文本, 末尾验证码)。

    约 4 字符/token 的重复文本即可撑满上下文,不需要随机大文件;
    验证码由 tokens 派生,固定在末尾,模型只输出它才算长上下文可用。
    """
    tokens = max(256, int(tokens))
    code = f"IHUI-{tokens:06d}-OK"
    target_chars = max(1024, tokens * 4)
    filler = "The quick brown fox jumps over the lazy dog. "
    body = (filler * ((target_chars // len(filler)) + 1))[:target_chars]
    text = (
        "Read the following reference text, then answer the question at the end.\n\n"
        f"{body}\n\n"
        "Question: reply with ONLY the verification code that appears at the very end, "
        "no other words.\n"
        f"Verification code: {code}"
    )
    return text, code


# 兼容旧引用名：判据单源已挪到 `app.core.relay_errors`。
_is_relay_error_body = is_relay_error_body


def _context_error_is_model_level(text: str) -> bool:
    """上游是否明确"没有这个模型的服务"(可一次判死,不必一直挂在未验证)。

    对应 WorkBuddy `code:11102 service info not found`:账号池里没给这个模型配服务,
    跟"模型不存在/已下线"同档 —— 该隐藏,而不是永远显示"未验证"。
    """
    lowered = (text or "").lower()
    return "service info not found" in lowered or "服务信息不存在" in lowered


def _aggregate_sse_reply(body: str) -> tuple[str, bool, bool]:
    """把 SSE 正文聚合成 (可见回复, 是否出现过思考帧, 是否被 max_tokens 截断)。

    长上下文针测只关心"末尾验证码有没有被吐出来",所以只拼 `delta.content`;
    `reasoning_content` / `reasoning` 单独计数 —— 有思考帧但 content 为空时,
    说明预算被思考吃光,这次**没判定**而不是"不支持"(实测 hy4-preview、
    lfm-3-1.7b 就是这种:256 帧思考、可见回复 0)。
    """
    parts: list[str] = []
    saw_reasoning = False
    truncated = False
    for line in (body or "").splitlines():
        stripped = line.strip()
        if not stripped.startswith("data:"):
            continue
        data_str = stripped[5:].strip()
        if not data_str or data_str == "[DONE]":
            continue
        try:
            chunk = json.loads(data_str)
        except Exception:
            continue
        if not isinstance(chunk, dict) or chunk.get("error"):
            continue
        choices = chunk.get("choices")
        if not isinstance(choices, list) or not choices:
            continue
        first = choices[0] if isinstance(choices[0], dict) else {}
        if first.get("finish_reason") == "length":
            truncated = True
        delta = first.get("delta")
        if not isinstance(delta, dict):
            continue
        content = delta.get("content")
        if isinstance(content, str):
            parts.append(content)
        elif isinstance(content, list):
            parts.extend(
                str(part.get("text") or "")
                for part in content
                if isinstance(part, dict)
            )
        if delta.get("reasoning_content") or delta.get("reasoning"):
            saw_reasoning = True
    return "".join(parts), saw_reasoning, truncated


def _check_context_probe_reply(reply: str, code: str) -> bool:
    """回复里出现验证码即视为长上下文针测通过(允许模型附加少量说明)。"""
    return bool(code) and code.lower() in (reply or "").lower()


async def _stream_chat(
    client: httpx.AsyncClient,
    url: str,
    headers: dict[str, str],
    payload: dict[str, Any],
) -> tuple[int, str, int | None]:
    """发一次流式 chat 请求,返回 (status, 聚合文本, 首块耗时 ms)。

    首块 = 第一条能解析出 choices/delta 的 SSE `data:` 块;None 表示没等到有效
    流式内容(上游直接返回非流式 JSON / HTML / 错误),交由调用方决定是否复测。
    """
    start = time.monotonic()
    async with client.stream("POST", url, headers=headers, json=payload) as resp:
        status = resp.status_code
        if status != 200:
            body = (await resp.aread()).decode("utf-8", "replace")
            return status, body, None
        lines: list[str] = []
        ttft_ms: int | None = None
        async for line in resp.aiter_lines():
            lines.append(line)
            if ttft_ms is None and _sse_chunk_has_content(line):
                ttft_ms = int((time.monotonic() - start) * 1000)
            if len(lines) >= 400:  # 只需判定首块,防止异常上游无限输出
                break
        return status, "\n".join(lines), ttft_ms


class ModelHealthService:
    """模型级健康状态单例。"""

    def __init__(self) -> None:
        # model_id -> 上游 provider 提示(来自 /llm/models 条目,推断失败时兜底)
        self._catalog: dict[str, str] = {}
        # model_id -> 用途分类(chat/image/asr/...);模型级聊天探活只适用于对话协议
        self._categories: dict[str, str] = {}
        self._states: dict[str, ModelProbeState] = {}
        self._lock = asyncio.Lock()
        self._loop_task: asyncio.Task[None] | None = None
        self._refresh_task: asyncio.Task[None] | None = None
        self._bootstrap_task: asyncio.Task[None] | None = None
        self._last_bootstrap_at = 0.0
        self._running = False
        self._last_checked_at = 0.0
        self._last_total = 0
        self._last_done = 0
        self._initialized = False
        # 上游清单同步(2026-11-09):一次完整刷新 = 同步 → 重建目录 → 探测。
        # _refresh_task 现在承载整个编排(不再只承载 _refresh_all),
        # running 因此自动覆盖同步阶段,前端不会在同步未完成时过早重拉列表。
        self._last_upstream_sync_at = 0.0
        self._upstream_sync_running = False
        self._upstream_sync_state: dict[str, Any] = {
            "last_reason": "",
            "last_ok": None,
            "error": "",
            "new_models": 0,
            "removed_models": 0,
            "total_providers": 0,
            "failed_providers": 0,
            "skipped": False,
            "reused_running_sync": False,
        }

    async def initialize(self) -> None:
        """启动后台自动复测循环(不阻塞 FastAPI 启动)。"""
        if self._initialized:
            return
        self._initialized = True
        # 先恢复落盘结论(重启后首轮探测完成前也按上一轮结果过滤死模型)
        self._load_states()
        # 启动自举:不等页面访问就把目录登记好并立即探测一轮(避免重启后死模型重现)
        self._bootstrap_task = asyncio.create_task(self._bootstrap())
        self._loop_task = asyncio.create_task(self._refresh_loop())
        logger.info("ModelHealthService initialized (interval: %ds)", PROBE_INTERVAL_S)

    async def shutdown(self) -> None:
        for task in (self._refresh_task, self._bootstrap_task, self._loop_task):
            if task is not None and not task.done():
                task.cancel()
                with contextlib.suppress(asyncio.CancelledError):
                    await task
        self._refresh_task = None
        self._bootstrap_task = None
        self._loop_task = None
        self._initialized = False

    def observe_catalog(self, models: list[dict[str, Any]]) -> None:
        """登记用户可见的候选目录(幂等,覆盖式更新)。

        只登记已通过 provider 级过滤的模型,未配 key 的厂商不浪费探测请求。
        """
        catalog: dict[str, str] = {}
        categories: dict[str, str] = {}
        needs_category_infer = any(not m.get("category") for m in models)
        classify_model = None
        if needs_category_infer:
            from .model_catalog import classify_model
        for m in models:
            mid = str(m.get("id") or "")
            if not mid:
                continue
            provider = str(m.get("provider") or "")
            catalog[mid] = provider
            category = str(m.get("category") or "").strip().lower()
            if not category and classify_model is not None:
                # 启动自举 build_model_catalog() 返回的条目尚未 annotate,
                # 这里复用唯一分类器补齐,不能再默认成 chat 把媒体模型送去聊天探活。
                category = str(classify_model(mid, provider).category.value or "").lower()
            categories[mid] = category or "chat"
        # 只清理 TTL 超期的状态;不能因为厂商级临时 DOWN 导致目录里暂时没有该厂商,
        # 就删掉模型级结论 —— 否则厂商恢复后死模型会重新显示,最长要等下一轮 30 分钟复测。
        now = time.time()
        stale = [
            mid
            for mid, state in self._states.items()
            # 与落盘/恢复同一 TTL:硬失败(auth/quota/model_missing)保留 6h,
            # 普通 pending/healthy 1h;不能一进 observe_catalog 就把 2h 前的 auth
            # 结论清掉(否则重启恢复后首个 /llm/models 请求立刻丢失归因)。
            if (now - state.checked_at) >= _ttl_of(state)
        ]
        self._catalog = catalog
        self._categories = categories
        for mid in stale:
            self._states.pop(mid, None)

    def trigger_refresh(self, *, force_upstream: bool = True) -> dict[str, Any]:
        """手动触发一轮完整刷新:上游清单同步 → 重建目录 → 模型级复测。

        POST /llm/models/refresh 走这里,force_upstream=True 表示用户主动点刷新
        就要真的去上游拉一次清单(仍受 60s 防抖),而不是等 5 小时节流窗。
        异步执行,立即返回状态;前端轮询 get_status() 直到 running=false 再重拉列表。
        """
        self._start_refresh(reason="manual_refresh", force_upstream=force_upstream)
        return self.get_status()

    def _start_refresh(self, *, reason: str, force_upstream: bool) -> None:
        """启动一轮完整刷新的唯一出口(手动 / 自动轮次 / 启动自举共用)。

        已有一轮在跑时不叠加:既避免并发打上游,也让 get_status().running 在
        同步阶段就为 true,前端不会在清单还没落库时过早重拉 /llm/models。
        """
        if self._refresh_task is None or self._refresh_task.done():
            self._refresh_task = asyncio.create_task(
                self._run_full_refresh(reason=reason, force_upstream=force_upstream)
            )

    async def _run_full_refresh(self, *, reason: str, force_upstream: bool) -> None:
        """完整刷新编排。上游同步失败绝不阻断健康探测(探测是可用性底线)。"""
        try:
            try:
                await self._sync_upstream_if_due(reason=reason, force=force_upstream)
            except asyncio.CancelledError:
                raise
            except Exception as e:  # pragma: no cover - 兜底,不因同步异常丢掉探测
                logger.warning("[model-health] 上游同步阶段异常,继续健康探测: %s", e)
            await self._refresh_all()
        finally:
            # 刷新完成后立刻作废目录响应/快照缓存,前端轮询 running=false 后重拉
            # /llm/models 必须看到本轮新结论,不能命中刷新前缓存的旧目录。
            _invalidate_llm_catalog_caches()

    async def _sync_upstream_if_due(self, *, reason: str, force: bool) -> None:
        """按节流拉一次上游模型清单,并据最新 DB 重建探测候选目录。

        同步逻辑全部复用 ModelSyncService.sync_all_providers():它已负责
        「上游上新 → INSERT」「上游下架 → 物理 DELETE + 引用点交接」以及
        异常清单安全阀,本模块不复制第二份判据(§0.6 单一真相源)。
        """
        # 延迟导入避免循环依赖(model_sync → model_availability ← 本模块)
        from ..core.llm_gateway import llm_gateway
        from .model_sync import model_sync_service

        # stub 模式(本地开发无 key)与探测侧同口径:不探测、也不打上游
        if llm_gateway._is_stub_mode():
            self._upstream_sync_state["skipped"] = True
            self._upstream_sync_state["last_reason"] = reason
            return

        now = time.time()
        last_ok = self._upstream_sync_state.get("last_ok")
        if force:
            window = UPSTREAM_SYNC_MANUAL_DEBOUNCE_S
        elif last_ok is False:
            # 上轮失败:短退避,下一轮自动探测即可重试,不按 5 小时记
            window = UPSTREAM_SYNC_RETRY_S
        else:
            window = float(UPSTREAM_SYNC_INTERVAL_S)
        elapsed = now - self._last_upstream_sync_at
        # 已有同步在跑(model_sync 自身 6h 循环 / admin 端点):不重复打上游,
        # 但要等它落库完再重建目录 —— 否则手动刷新会在清单尚未写入 DB 时
        # 就结束,前端重拉 /llm/models 拿到的仍是旧目录(用户看不到本次上新)。
        if model_sync_service.get_status().get("is_syncing"):
            logger.info(
                "[model-health] %s 复用正在执行的上游同步,等待其落库完成", reason
            )
            finished = False
            deadline = time.monotonic() + UPSTREAM_SYNC_WAIT_S
            while time.monotonic() < deadline:
                if not model_sync_service.get_status().get("is_syncing"):
                    finished = True
                    break
                await asyncio.sleep(1.0)
            self._upstream_sync_state.update({
                "last_reason": reason,
                "skipped": True,
                "reused_running_sync": finished,
            })
            if finished:
                try:
                    await self._ensure_catalog()
                except Exception as e:  # pragma: no cover
                    logger.warning("[model-health] 复用同步后重建目录失败: %s", e)
            else:
                logger.warning(
                    "[model-health] 等待在跑的上游同步 %.0fs 未完成,沿用现有目录",
                    UPSTREAM_SYNC_WAIT_S,
                )
            return
        if self._last_upstream_sync_at and elapsed < window:
            self._upstream_sync_state["skipped"] = True
            self._upstream_sync_state["last_reason"] = reason
            logger.info(
                "[model-health] 跳过上游同步(%s): 距上次 %.0fs < %.0fs",
                reason, elapsed, window,
            )
            return

        self._upstream_sync_running = True
        self._upstream_sync_state.update({
            "last_reason": reason,
            "skipped": False,
            "reused_running_sync": False,
            "error": "",
        })
        try:
            status = await model_sync_service.sync_all_providers()
            results = status.get("results") or []
            failed = [r for r in results if not r.get("success")]
            total_providers = int(status.get("total_providers") or 0)
            # sync_all_providers 把单 provider 失败收敛进 results,不抛异常也不设
            # 顶层 error。故按 results 真实成败判定,否则失败退避永远不会生效。
            # 无已配置 provider 属预期空跑,不算失败。
            ok = not failed or len(failed) < len(results)
            error_summary = "; ".join(
                f"{r.get('provider_code')}: {r.get('error') or r.get('error_type') or 'failed'}"
                for r in failed[:3]
            )
            self._upstream_sync_state.update({
                "last_ok": ok,
                "new_models": int(status.get("total_new_models") or 0),
                "removed_models": int(status.get("total_removed_models") or 0),
                "total_providers": total_providers,
                "failed_providers": len(failed),
                "error": error_summary[:200],
            })
            logger.info(
                "[model-health] 上游清单同步完成(%s): providers=%s, 上新=%s, 下架清理=%s",
                reason,
                self._upstream_sync_state["total_providers"],
                self._upstream_sync_state["new_models"],
                self._upstream_sync_state["removed_models"],
            )
            # 上游清单已落库:重建候选目录,新上的模型立刻进入本轮探测,
            # 已下架的模型不再被探测(它们已从 DB 物理删除)。
            try:
                await self._ensure_catalog()
            except Exception as e:  # pragma: no cover - 目录重建失败不阻断探测
                logger.warning("[model-health] 同步后重建目录失败: %s", e)
        except Exception as e:
            self._upstream_sync_state.update({
                "last_ok": False,
                "error": f"{type(e).__name__}: {e}"[:200],
            })
            logger.warning("[model-health] 上游清单同步失败(%s): %s", reason, e)
        finally:
            self._last_upstream_sync_at = time.time()
            self._upstream_sync_running = False

    def get_status(self) -> dict[str, Any]:
        """供前端手动刷新轮询。

        running 覆盖整个完整刷新编排(含上游同步阶段),否则前端会在清单尚未
        落库时就重拉 /llm/models,用户看不到本次上新/下架的结果。
        """
        task_running = self._refresh_task is not None and not self._refresh_task.done()
        # 只统计当前候选目录内的模型状态:隐藏/已下架模型的历史结论不能混进
        # 可见目录的 healthy/down 计数,否则接口会把 220 个可用模型误报成一半 down。
        healthy = 0
        down = 0
        pending = 0
        unknown = 0
        catalog = list(self._catalog)
        total = len(catalog)
        for mid in catalog:
            state = self._states.get(mid)
            if state is None:
                unknown += 1
                continue
            if state.status == "healthy":
                healthy += 1
            elif state.status == "down":
                down += 1
            elif state.status == "pending":
                pending += 1
            else:
                unknown += 1
        return {
            "running": bool(self._running or self._upstream_sync_running or task_running),
            "total": total,
            # 上一轮探测完成后目录可能被上游同步缩减,完成数不能超过当前候选总数。
            "done": min(self._last_done, total),
            "checked_at": self._last_checked_at,
            "healthy": healthy,
            "down": down,
            "pending": pending,
            "unknown": unknown,
            "upstream_sync": {
                **self._upstream_sync_state,
                "running": self._upstream_sync_running,
                "last_sync_at": self._last_upstream_sync_at,
            },
        }

    def filter_available(self, models: list[dict[str, Any]]) -> list[dict[str, Any]]:
        """只放行状态明确为 healthy 的模型（任何状态缺失/待定/判死一律隐藏）。

        2027-01-01 严格白名单:不再有「台账为空时宽松放行全部」的旧口径 ——
        全新安装、状态文件丢失或清空后，在首轮真实探测确认前目录为空，
        避免未经任何验证的模型被摆进选择器；探测完成后健康模型自动出现。
        """
        out: list[dict[str, Any]] = []
        for m in models:
            mid = str(m.get("id") or "")
            state = self._states.get(mid)
            if state is not None and state.status == "healthy":
                out.append(m)
        return out

    def get_state(self, model_id: str) -> ModelProbeState | None:
        return self._states.get(model_id)

    def list_unavailable(self) -> list[dict[str, str]]:
        """已判死的模型清单(2026-11-18 立),供前端把**不在目录里的**模型也标死。

        为什么需要它:选择器有两条数据腿 —— 平台目录(`/llm/models`,已按 down 过滤)
        与个人号池(`/api/account-pool/models`,不经过本服务)。号池里的模型走了
        同一条上游,额度用尽照样必失败,但目录里根本没有它,前端无从判断。这里把
        台账里所有 down 的 id + 原因下发,号池只要按 id 精确命中就能标死。

        口径:只给 `status == "down"` 且在 STATUS_TTL_S 内**当次记账写了 reason** 的行。
        `reason` 为空(旧版探测留下的裸 down)照给,但 reason 传 "down",前端只对
        quota/auth/model_missing 禁用 —— 裸 down 只做降权,不当成永久判死。
        """
        now = time.time()
        out: list[dict[str, str]] = []
        for mid, state in self._states.items():
            if state.status != "down":
                continue
            if (now - state.checked_at) >= _ttl_of(state):
                continue
            out.append({"id": mid, "reason": state.reason or "down"})
        out.sort(key=lambda row: row["id"])
        return out

    def record_runtime_failure(
        self, model_id: str, message: str, http_status: int = 0
    ) -> str:
        """线上真实请求失败 → 当场记账,把该模型立刻挪进正确的档。

        与定时探测的分工(2026-11-18 立):探测是"定期体检",本方法是"当场出事当场记账"。
        为什么必须有这一条:此前用户点了必失败的模型,失败只进了指标和日志,
        `/llm/models` 的结论要等下一轮探测(最长 30 分钟)才知道 ⇒ 菜单里
        同一枚坏模型可以连着被点十次。判据与探测**同一套**(`_classify_error`),
        不另立第二份口径。

        分档:
        - 额度耗尽 / 模型不存在 ⇒ status=down(与探测一致,一次即隐藏)
        - 鉴权失败 401/403 ⇒ status=down + reason=auth(调用方根本拿不到结果)
        - 429 限流 ⇒ 只记 reason=rate_limit,status 保持不动(限流是暂时的,
          不许据此把好模型抹掉;那是 provider 级判定的职责)
        返回写入的 reason,空串=未记账(非模型级失败,如网络不可达)。
        """
        mid = (model_id or "").strip()
        if not mid:
            return ""
        # 调用侧传的是实际请求的模型名(可能带网关前缀),目录 id 才是选择器认的那枚;
        # 归一失败就按原值记账,不让"对不上"变成"不记账"。
        mid = self._resolve_catalog_model(mid) or mid
        text = _redact_secrets(message or "")[:200]
        # 判据与探测同源(_reason_of),这里只把"原因档"翻译成"要不要打死"。
        reason = _reason_of(text, http_status)
        if not reason:
            return ""
        status = "down" if reason in ("quota", "model_missing", "auth") else ""
        state = self._states.get(mid)
        if state is None:
            state = ModelProbeState(status="pending")
            self._states[mid] = state
        now = time.time()
        # 2026-11-22 根治:鉴权失败先问"这个模型自己实测通过过没有"。
        # 账号池 relay(workbuddy 等)一次请求可能被路由到某个坏号(401/403),
        # 可同一个模型在别的号上能正常出字 —— 这时把模型判死,选择器会显示
        # "密钥失效"并禁用,而实际上换条通道就能用。故:已有流式/工具实测成功的
        # 模型,单次鉴权失败不记账(交回 relay 的号级故障转移)。
        if reason == "auth" and (state.stream_ok is True or state.tools_ok is True):
            return ""
        if state.reason == reason and (now - state.checked_at) < _RUNTIME_FAILURE_DEDUP_S:
            return reason
        state.reason = reason
        state.error = text
        state.checked_at = now
        if status:
            state.status = status
        self._save_states()
        _invalidate_llm_catalog_caches()
        return reason

    def get_caps_verified(self, model_id: str) -> dict[str, Any]:
        """实测能力摘要(供 /llm/models 透出);null 表示未测/未知。

        tokens 未测时回填本轮配置的针测规模,前端可据此展示"将按 16k 验证"。
        """
        state = self._states.get(model_id)
        if state is None:
            return {
                "stream": None,
                "tools": None,
                "context": {"ok": None, "tokens": _context_probe_tokens()},
            }
        if self._categories.get(model_id, "chat") not in _conversational_categories():
            # 媒体/向量/语音识别等非对话模型不参与聊天能力探针,历史遗留的
            # context_ok=False 不能被当成能力结论透出。
            return {
                "stream": None,
                "tools": None,
                "context": {"ok": None, "tokens": _context_probe_tokens()},
            }
        return {
            "stream": state.stream_ok,
            "tools": state.tools_ok,
            "context": {
                "ok": state.context_ok,
                "tokens": state.context_tokens or _context_probe_tokens(),
            },
        }

    def _resolve_catalog_model(self, model_id: str) -> str | None:
        """把测试接口传来的模型 id 对齐到目录 id。

        测试接口格式是 `{providerCode}/{modelId}`,目录 id 可能是 `gemini/...` 等网关前缀形式,因此按"剥离前缀后的上游名"做二次匹配。
        """
        if not model_id:
            return None
        if model_id in self._catalog:
            return model_id
        tail = model_id.split("/", 1)[1] if "/" in model_id else model_id
        # 测试接口第一段是 providerCode(如 openrouter/xxx),同名裸模型可能属于多个厂商:
        # 优先匹配同厂商条目,避免把 A 厂商的测试结果写到 B 厂商的同名模型上。
        test_code = model_id.split("/", 1)[0] if "/" in model_id else ""
        fallback: list[str] = []
        for cid, hint in self._catalog.items():
            code = _infer_provider_code(cid) or hint
            if _strip_upstream_prefix(cid, code) != tail:
                continue
            if test_code and _to_llm_providers_name(code) == _to_llm_providers_name(test_code):
                return cid
            fallback.append(cid)
        return fallback[0] if fallback else None

    async def _persist_probe_status(
        self, mid: str, provider_hint: str, outcome: ProbeOutcome
    ) -> None:
        """把一轮探测结论回写 ai_model_config_models.last_test_status(2026-12-06 立)。

        写库口径与手工实测脚本一致:PASS = 本轮真拿到 200 响应;FAIL = 上游明确
        拒绝(4xx/5xx)。账户级错误与传输层抖动在调用点已排除,不会走到这里。

        匹配面:mid 可能是带厂商前缀的 `opencode/kimi-k3`,DB 里同一模型也可能存成
        裸名,所以三种形态一起匹配;给了 provider_hint 时只更新该渠道的行,避免把
        "这一家不通"写成"所有家都不通"。
        """
        from ..core.db_pool import get_shared_pool

        bare = mid.split("/", 1)[-1] if "/" in mid else mid
        status = "PASS" if outcome.ok else "FAIL"
        error = _redact_secrets(outcome.error or "")[:180]
        try:
            pool = await get_shared_pool()
            async with pool.acquire() as conn:
                await conn.execute(
                    """UPDATE ai_model_config_models m
                       SET last_test_status = $3,
                           last_test_error = $4,
                           last_test_response_ms = $5,
                           updated_at = now()
                       FROM ai_model_config c
                       WHERE c.id = m.config_id
                         AND c.owner_uuid IS NULL
                         AND (m.model_id = $1::text OR m.model_id = $2::text
                              OR m.model_id LIKE '%/' || $2::text)
                         AND c.provider_code = COALESCE(NULLIF($6::text, ''), c.provider_code)""",
                    mid,
                    bare,
                    status,
                    error,
                    int(outcome.latency_ms or 0),
                    provider_hint or "",
                )
        except Exception as e:  # pragma: no cover - 回写失败不影响探测主循环
            logger.warning("[model-health] 回写 last_test_status 失败(%s): %s", mid, e)

    def record_test_result(self, model_id: str, ok: bool, error: str = "") -> None:
        """单模型"测试连通"结果即时写入健康状态(2026-11-07 立)。

        用户规则:测试不通的模型必须立刻从选择器消失,不等下一轮 30 分钟复测。
        账户级错误(余额/配额/限流)不隐藏模型,避免误伤。
        """
        cid = self._resolve_catalog_model(model_id)
        if cid is None:
            return
        prev = self._states.get(cid) or ModelProbeState()
        if ok:
            self._states[cid] = replace(
                prev,
                status="healthy",
                checked_at=time.time(),
                error="",
                consecutive_failures=0,
            )
            self._save_states()
            _invalidate_llm_catalog_caches()
            return
        lowered = (error or "").lower()
        if any(k in lowered for k in _ACCOUNT_LEVEL_KEYWORDS) and not any(
            k in lowered for k in _BALANCE_EXHAUSTED_KEYWORDS
        ):
            return
        # 2026-11-22 立:连不上/超时/代理这类基础设施错误不判死,也不许把已经
        # 实测通过(流式/工具)的模型翻成 down —— 否则一次网络抖动就会让
        # 选择器显示"密钥失效"并把能用的模型灰掉。
        if _is_infra_error(error) or prev.stream_ok or prev.tools_ok:
            self._states[cid] = replace(
                prev,
                checked_at=time.time(),
                error=_redact_secrets(error or "connectivity test failed")[:200],
            )
            self._save_states()
            _invalidate_llm_catalog_caches()
            return
        probe_reason = _reason_of(error or "connectivity test failed", 0)
        self._states[cid] = replace(
            prev,
            status="down",
            checked_at=time.time(),
            error=_redact_secrets(error or "connectivity test failed")[:200],
            consecutive_failures=prev.consecutive_failures + 1,
            reason=probe_reason or prev.reason,
        )
        self._save_states()
        _invalidate_llm_catalog_caches()

    def _load_states(self) -> None:
        """从落盘文件恢复上一轮健康状态(只保留 TTL 内的条目)。"""
        try:
            if not _STATE_FILE.exists():
                return
            raw = json.loads(_STATE_FILE.read_text(encoding="utf-8"))
            now = time.time()
            restored = 0
            for mid, item in (raw.get("models") or {}).items():
                if not isinstance(item, dict):
                    continue
                checked_at = float(item.get("checked_at") or 0)
                status = str(item.get("status") or "")
                if status not in ("healthy", "down", "pending"):
                    continue
                # 硬失败档(额度/鉴权/下线)按半天算,否则重启一小时后再没人知道它坏过
                reason = str(item.get("reason") or "")
                ttl = _HARD_FAILURE_TTL_S if reason in _HARD_FAILURE_REASONS else STATUS_TTL_S
                if (now - checked_at) >= ttl:
                    continue
                self._states[str(mid)] = ModelProbeState(
                    status=status,
                    checked_at=checked_at,
                    error=str(item.get("error") or "")[:200],
                    latency_ms=int(item.get("latency_ms") or 0),
                    consecutive_failures=int(item.get("consecutive_failures") or 0),
                    reason=reason,
                    stream_ok=_opt_bool(item.get("stream_ok")),
                    stream_ttft_ms=int(item.get("stream_ttft_ms") or 0),
                    tools_ok=_opt_bool(item.get("tools_ok")),
                    tools_error=str(item.get("tools_error") or "")[:200],
                    context_tokens=int(item.get("context_tokens") or 0),
                    context_ok=_opt_bool(item.get("context_ok")),
                    context_error=str(item.get("context_error") or "")[:200],
                    context_checked_at=float(item.get("context_checked_at") or 0),
                )
                restored += 1
            if restored:
                logger.info("[model-health] restored %d states from disk", restored)
        except Exception as e:  # pragma: no cover - 状态文件损坏不应影响服务启动
            logger.warning("[model-health] restore state failed: %s", e)

    def _save_states(self) -> None:
        """把健康状态原子落盘(重启后首轮探测完成前也按旧结论过滤)。"""
        try:
            now = time.time()
            payload = {
                "updated_at": now,
                "models": {
                    mid: {
                        "status": s.status,
                        "checked_at": s.checked_at,
                        "error": _redact_secrets(s.error),
                        "latency_ms": s.latency_ms,
                        "consecutive_failures": s.consecutive_failures,
                        "reason": s.reason,
                        "stream_ok": s.stream_ok,
                        "stream_ttft_ms": s.stream_ttft_ms,
                        "tools_ok": s.tools_ok,
                        "tools_error": _redact_secrets(s.tools_error),
                        "context_tokens": s.context_tokens,
                        "context_ok": s.context_ok,
                        "context_error": _redact_secrets(s.context_error),
                        "context_checked_at": s.context_checked_at,
                    }
                    for mid, s in self._states.items()
                    if (now - s.checked_at) < _ttl_of(s)
                },
            }
            _STATE_FILE.parent.mkdir(parents=True, exist_ok=True)
            tmp = _STATE_FILE.with_suffix(".json.tmp")
            tmp.write_text(json.dumps(payload, ensure_ascii=False), encoding="utf-8")
            os.replace(tmp, _STATE_FILE)
        except Exception as e:  # pragma: no cover - 落盘失败最多退化为内存态
            logger.debug("[model-health] persist state failed: %s", e)

    async def _bootstrap(self) -> None:
        """进程启动时自举候选目录并立即跑首轮探测(2026-11-07 立)。

        历史缺陷:目录只由 /llm/models 请求登记 ⇒ 服务重启后若无人打开页面,
        健康状态为空,死模型会重新出现在选择器里,直到下一轮探测才被剔除。
        """
        from .model_availability import model_availability

        try:
            ready = await model_availability.wait_initial_refresh(_BOOTSTRAP_WAIT_S)
            if not ready:
                logger.warning(
                    "[model-health] provider 首轮刷新 %.0fs 未完成,按宽松口径先自举",
                    _BOOTSTRAP_WAIT_S,
                )
            if await self._ensure_catalog():
                logger.info(
                    "[model-health] startup catalog bootstrapped: %d models, "
                    "syncing upstream + probing now",
                    len(self._catalog),
                )
                # 启动自举同样走完整刷新:冷启动也把上游清单对齐一次,
                # 避免进程重启后长时间展示旧目录(上游已下架的行继续占库)。
                self._start_refresh(reason="startup_bootstrap", force_upstream=False)
        except asyncio.CancelledError:
            raise
        except Exception as e:  # pragma: no cover - 自举失败不应影响服务启动
            logger.warning("[model-health] bootstrap error: %s", e)

    async def _ensure_catalog(self) -> bool:
        """自举候选目录(与 /llm/models 同源:default_models.json + DB 合并)。"""
        self._last_bootstrap_at = time.time()
        try:
            from ..core.llm_gateway import llm_gateway
            from ..routers.llm import build_model_catalog

            if llm_gateway._is_stub_mode():
                return False
            models = await build_model_catalog()
            # 与 /llm/models 共用唯一整理管线(分类→provider 过滤→前沿过滤),
            # 自举目录必须与对外目录逐条一致;provider 不可用的模型(含模态档)
            # 不得进入探测目录,避免把已 DOWN 平台的模型当成候选。
            from .model_catalog_policy import prepare_runtime_catalog

            models = prepare_runtime_catalog(models)
            self.observe_catalog(models)
            return bool(self._catalog)
        except Exception as e:
            logger.warning("[model-health] catalog bootstrap failed: %s", e)
            return False

    async def _refresh_loop(self) -> None:
        while True:
            try:
                await asyncio.sleep(_IDLE_POLL_S)
                # stub 模式(本地开发无 key)不探测,也不要每 60s 去查一次 DB 目录
                from ..core.llm_gateway import llm_gateway

                if llm_gateway._is_stub_mode():
                    continue
                if not self._catalog:
                    # 目录尚未登记(重启后没人访问页面):自举一次,失败按重试间隔节流
                    if (time.time() - self._last_bootstrap_at) < _BOOTSTRAP_RETRY_S:
                        continue
                    if not await self._ensure_catalog():
                        continue
                if (
                    self._last_checked_at
                    and (time.time() - self._last_checked_at) < PROBE_INTERVAL_S
                ):
                    continue
                # 每 30 分钟一轮完整刷新;上游同步由 _sync_upstream_if_due
                # 自行按 5 小时节流(即「定时自动刷新模型是否好使时顺带拉上游」)。
                self._start_refresh(reason="auto_probe", force_upstream=False)
            except asyncio.CancelledError:
                raise
            except Exception as e:  # pragma: no cover - 守护循环不应因异常退出
                logger.warning("ModelHealthService loop error: %s", e)

    async def _refresh_all(self) -> None:
        candidates = list(self._catalog.items())
        if not candidates:
            self._last_checked_at = time.time()
            return
        self._running = True
        self._last_total = len(candidates)
        self._last_done = 0
        semaphore = asyncio.Semaphore(PROBE_CONCURRENCY)
        # 探测结论回写库的任务(2026-12-06 立,见 _persist_probe_status)
        persist_tasks: list[asyncio.Task[Any]] = []

        async def _probe_one(mid: str, provider_hint: str) -> None:
            async with semaphore:
                outcome = await self._probe_model(mid, provider_hint)
            async with self._lock:
                prev = self._states.get(mid) or ModelProbeState()
                if outcome.ok:
                    self._states[mid] = replace(
                        prev,
                        status="healthy",
                        checked_at=time.time(),
                        error="",
                        # 恢复健康必须清 reason:否则"额度已尽"的旧标签会粘在
                        # 已经能用的模型上,选择器照样把它灰掉(2026-11-18 修)。
                        reason="",
                        latency_ms=outcome.latency_ms,
                        consecutive_failures=0,
                        stream_ok=outcome.stream_ok,
                        stream_ttft_ms=outcome.stream_ttft_ms,
                        tools_ok=outcome.tools_ok,
                        tools_error=outcome.tools_error,
                    )
                elif outcome.account_level:
                    # 账户级错误(限流/鉴权):单次 401/403 先保留已实测健康的好模型
                    # (relay 单号抖动由上层故障转移兜住);但同一凭据连续达到
                    # MAX_CONSECUTIVE_FAILURES 次仍失败,说明 key 确实失效,必须降级
                    # 隐藏等待复测恢复,不能永久显示 healthy(之前会永远保留)。
                    prev.error = outcome.error
                    prev.checked_at = time.time()
                    prev.latency_ms = outcome.latency_ms
                    probe_reason = _reason_of(outcome.error, outcome.http_status)
                    if prev.status != "healthy":
                        if probe_reason:
                            prev.reason = probe_reason
                    elif probe_reason == "auth":
                        failures = prev.consecutive_failures + 1
                        prev.consecutive_failures = failures
                        if failures >= MAX_CONSECUTIVE_FAILURES:
                            prev.status = "down"
                            prev.reason = "auth"
                    elif prev.consecutive_failures:
                        # 限流/网络等非鉴权账户级错误不计入 auth 失败账。
                        prev.consecutive_failures = 0
                    self._states[mid] = prev
                else:
                    failures = prev.consecutive_failures + 1
                    # 2026-11-22 根治:本轮只要有一条能力维度实测通过(流式出字 /
                    # 工具调用成功),就不能把这个模型判死 —— 那说明它连通、能干活,
                    # 失败只可能来自另一维(如长上下文预算、账号级鉴权),属账户/能力
                    # 问题而不是"模型不存在"。此前 401/403 与 ConnectError 交替出现时,
                    # 会把 workbuddy/deepseek-v4.1-flash 写成 down+reason=auth,界面上
                    # 显示成"密钥失效"并禁用,可同一份状态里 stream_ok 又是 true。
                    reachable = bool(outcome.stream_ok) or bool(outcome.tools_ok)
                    hide = (outcome.model_level or failures >= MAX_CONSECUTIVE_FAILURES) and not reachable
                    # 探测也顺手归因:每轮体检自己就能得出"额度已尽/密钥失效/已下线",
                    # 不必等某次线上失败才带上原因(2026-11-18 立)。
                    probe_reason = _reason_of(outcome.error, outcome.http_status)
                    self._states[mid] = replace(
                        prev,
                        status="down" if hide else prev.status,
                        checked_at=time.time(),
                        error=outcome.error,
                        latency_ms=outcome.latency_ms,
                        consecutive_failures=failures,
                        reason=probe_reason or prev.reason,
                    )
                    # 已被误判为 down 的行,只要本轮有任一维度实测通过就当场救回:
                    # 只刷新 checked_at 不摘 down,会把"密钥失效"永久粘在能用的模型上。
                    if reachable and prev.status == "down":
                        st = self._states[mid]
                        st.status = "healthy"
                        st.reason = ""
                        st.error = ""
                        st.consecutive_failures = 0
                self._last_done += 1
                # 探测结论回写库(2026-12-06 立):/v1/models 的目录过滤读的是
                # ai_model_config_models.last_test_status,只存内存等于"探测归探测、
                # 目录照旧"—— 复测恢复了,名字却永远回不到目录。
                # 账户级(余额/配额/鉴权)与传输层抖动不写:那是账户/网络状态,
                # 不是"模型不可用",写 FAIL 会把能用的模型永久拉黑。
                if not outcome.account_level and not _is_infra_error(outcome.error):
                    # 同行赋值持有(门 W2 形态):create_task 与 `=` 同 token 行,
                    # 行尾再显式 append —— 判据只看同行,跨行 append 会被判真裸。
                    persist_task = asyncio.create_task(
                        self._persist_probe_status(mid, provider_hint, outcome)
                    )
                    persist_tasks.append(persist_task)

        try:
            await asyncio.gather(
                *[_probe_one(mid, hint) for mid, hint in candidates],
                return_exceptions=True,
            )
            # 长上下文针测按轮转预算单独跑(默认每轮最多 1 个、7 天复测一次),
            # 避免 16k token 请求铺满整轮把成本打高。
            await self._run_context_probes()
        finally:
            self._last_checked_at = time.time()
            self._running = False
            self._save_states()
            if persist_tasks:
                await asyncio.gather(*persist_tasks, return_exceptions=True)
            down = sum(1 for s in self._states.values() if s.status == "down")
            logger.info(
                "[model-health] refreshed %d models, down=%d",
                self._last_total, down,
            )

    async def _run_context_probes(self) -> None:
        """按「从未测优先 + 按结论分档超过 TTL」轮转,每轮最多测 budget 个可用模型。

        全新部署或状态清空后,「从未测过」的模型会成片出现:按 3 个/轮要跑一整天,
        让前端挂着一片"长上下文未验证"。所以未显式配置每轮预算时,首轮把预算临时
        提升到覆盖全部未测模型(上限 _INITIAL_COVERAGE_MAX);覆盖完成后自动回落到
        3 个/轮的稳态轮转。针测本身 3 并发,避免 16k 预填充串行拖长首轮。

        TTL 按结论分档(2026-11-12 立):**通过**的结论稳定,7 天复测;
        **未通过/未判定**只等 `_context_retry_days()`(默认 1 天)。否则一次上游
        抖动(限流/超时/回环)留下的 false/null 会跟着通过档一起吃 7 天缓存,
        代码修好了界面上还是"未验证"。
        """
        budget = _context_probes_per_cycle()
        if budget <= 0:
            return
        tokens = _context_probe_tokens()
        pass_age = _context_probe_days() * 86400
        retry_age = _context_retry_days() * 86400
        now = time.time()
        conversational = _conversational_categories()
        due: list[tuple[float, str]] = []
        for mid, state in list(self._states.items()):
            if state.status != "healthy" or mid not in self._catalog:
                continue
            if self._categories.get(mid, "chat") not in conversational:
                continue
            max_age = pass_age if state.context_ok is True else retry_age
            if state.context_checked_at and (now - state.context_checked_at) < max_age:
                continue
            due.append((state.context_checked_at, mid))
        if not due:
            return
        # 从未测过(checked_at=0)排最前,其余按上次测试时间从旧到新
        due.sort(key=lambda item: (item[0] != 0.0, item[0]))
        if not _context_budget_explicit():
            never_tested = sum(1 for checked, _ in due if checked == 0.0)
            budget = max(budget, min(never_tested, _INITIAL_COVERAGE_MAX))

        # 先按预算挑出真正会发请求的目标(构建失败的不占预算),再并发执行。
        targets: list[tuple[str, _ProbeTarget]] = []
        for _checked, mid in due:
            if len(targets) >= budget:
                break
            target = _build_probe_target(mid, self._catalog.get(mid, ""))
            if target is None:  # 本地 provider / 无凭据:跳过,不占用本轮预算
                continue
            targets.append((mid, target))

        semaphore = asyncio.Semaphore(_CONTEXT_PROBE_CONCURRENCY)

        async def _probe_one(mid: str, target: _ProbeTarget) -> None:
            async with semaphore:
                try:
                    ok, error = await self._probe_context(target, tokens)
                except Exception as e:  # pragma: no cover - 针测失败不阻断整轮
                    ok, error = None, _redact_secrets(f"{type(e).__name__}: {e}")[:200]
            async with self._lock:
                state = self._states.get(mid)
                if state is None:
                    return
                state.context_tokens = tokens
                state.context_ok = ok
                state.context_error = error[:200]
                state.context_checked_at = time.time()
                if ok is not True and _context_error_is_model_level(error):
                    # 上游明确"没给这个模型配服务"(WorkBuddy code 11102):不是能力问题,
                    # 是这个模型压根不通 ⇒ 与"模型不存在"同档,一次判死。
                    # 留在 healthy 会让界面永远挂着"未验证",把接入缺失伪装成探测未完成。
                    state.status = "down"
                    state.error = _redact_secrets(f"上游无此模型服务: {error[:150]}")[:200]
                    state.consecutive_failures = max(state.consecutive_failures, 1)
            logger.info(
                "[model-health] context probe %s tokens=%d ok=%s",
                mid, tokens, ok,
            )

        await asyncio.gather(
            *[_probe_one(mid, target) for mid, target in targets],
            return_exceptions=True,
        )

    async def _probe_model(
        self,
        model_id: str,
        provider_hint: str,
    ) -> ProbeOutcome:
        """可用性探测:流式优先,失败再退回非流式(不因流式问题判死模型)。

        stream_ok=True 表示 SSE 首块已解析成功;False 表示可用但流式不达标;
        None 表示模型不可用 / 未探测。工具调用能力在同一连接上顺带测一次。
        """
        category = self._categories.get(model_id, "")
        if category in _non_chat_probe_categories():
            # 非对话模型不能发 /chat/completions,也不能直接返回 ok=True 冒充健康;
            # 走各自的零计费协议探活(元数据/模型清单/缺参校验拒绝),真实失败才按
            # 账户级/模型级规则归因降级。
            return await _probe_non_chat_model(model_id, provider_hint, category)

        target = _build_probe_target(model_id, provider_hint)
        if target is None:
            # 判不出厂商 / 非 OpenAI 兼容 / 本地 provider / 无凭据:不据此隐藏
            return ProbeOutcome(ok=True)
        chat_url = target.chat_url
        headers = target.headers
        proxy = target.proxy
        upstream_model = target.upstream_model

        start = time.monotonic()
        try:
            async with httpx.AsyncClient(
                timeout=PROBE_TIMEOUT_S, proxy=proxy, follow_redirects=True
            ) as client:
                payload: dict[str, Any] = {
                    "model": upstream_model,
                    "messages": [{"role": "user", "content": "ping"}],
                    "max_tokens": 8,
                    "stream": True,
                }
                status, stream_text, ttft_ms = await _stream_chat(
                    client, chat_url, headers, payload
                )
                if status in (400, 422) and _needs_completion_tokens(stream_text):
                    # OpenAI o1/o3/o4 等推理模型拒绝 max_tokens:换 max_completion_tokens 再试
                    payload.pop("max_tokens", None)
                    payload["max_completion_tokens"] = 8
                    status, stream_text, ttft_ms = await _stream_chat(
                        client, chat_url, headers, payload
                    )
                if (
                    status == 403
                    and "白名单" in stream_text
                    and payload["model"] != model_id
                ):
                    # 自家 relay 网关(workbuddy_relay 等)的白名单按带厂商前缀的 id 登记
                    # (如 workbuddy/*),剥前缀探测会被 403「模型不在白名单」误杀;
                    # 换回完整 id 复测一次,避免把真实可用的平台模型判成未验证。
                    payload["model"] = model_id
                    status, stream_text, ttft_ms = await _stream_chat(
                        client, chat_url, headers, payload
                    )
                latency_ms = int((time.monotonic() - start) * 1000)
                probe_model_name = str(payload["model"])

                if status == 200 and ttft_ms is not None:
                    # 流式成功:可用 + 流式达标。工具调用复用同一连接再测一次(+1 请求)。
                    tools_ok, tools_error = await self._probe_tools(
                        client, chat_url, headers, probe_model_name
                    )
                    return ProbeOutcome(
                        ok=True,
                        http_status=200,
                        latency_ms=latency_ms,
                        stream_ok=True,
                        stream_ttft_ms=ttft_ms,
                        tools_ok=tools_ok,
                        tools_error=tools_error,
                    )

                if status == 200:
                    # 200 但没有可解析 SSE(非流式 JSON / 网关 HTML):先校验响应体
                    ok, error, account_level, model_level = _evaluate_200_body(stream_text)
                    if not ok:
                        return ProbeOutcome(
                            ok=False,
                            http_status=200,
                            latency_ms=latency_ms,
                            error=error,
                            account_level=account_level,
                            model_level=model_level,
                        )
                if status == 200 or status in _STREAM_FALLBACK_STATUS:
                    # 流式不可用/不达标:用原非流式 max_tokens=1 复测。
                    # 可用但流式不达标只记 stream_ok=False,绝不判死模型。
                    fallback, used_model = await self._non_stream_probe(
                        client,
                        chat_url,
                        headers,
                        probe_model_name,
                        model_id,
                    )
                    if not fallback.ok:
                        return fallback
                    tools_ok, tools_error = await self._probe_tools(
                        client, chat_url, headers, used_model
                    )
                    fallback.stream_ok = False
                    fallback.tools_ok = tools_ok
                    fallback.tools_error = tools_error
                    return fallback

                # 分类必须基于完整响应文本:关键词可能出现在前 180 字符之后,
                # 只按截断文本分类会漏判余额耗尽/模型不存在等语义。
                raw_text = stream_text or ""
                body = raw_text[:180].replace("\n", " ")
                account_level, model_level = _classify_error(raw_text, status)
                return ProbeOutcome(
                    ok=False,
                    http_status=status,
                    latency_ms=latency_ms,
                    error=_redact_secrets(f"HTTP {status}: {body}"),
                    account_level=account_level,
                    model_level=model_level,
                )
        except httpx.TimeoutException as e:
            # 连接/连接池超时属网络基础设施问题,不据此隐藏模型(provider 级会判整家);
            # 读超时视为该模型过慢/挂死,计失败次数。
            infra = isinstance(e, (httpx.ConnectTimeout, httpx.PoolTimeout))
            return ProbeOutcome(
                ok=False,
                http_status=0,
                latency_ms=int((time.monotonic() - start) * 1000),
                error=type(e).__name__,
                account_level=infra,
            )
        except (
            httpx.ConnectError,
            httpx.ProxyError,
            httpx.UnsupportedProtocol,
            # 传输层异常(重定向过多/连接被重置/协议被中间设备截断)属基础设施问题,
            # 不应据此把单个模型判死;provider 级健康检查会覆盖整家厂商。
            httpx.RemoteProtocolError,
            httpx.ReadError,
            httpx.WriteError,
            httpx.TooManyRedirects,
        ) as e:
            return ProbeOutcome(
                ok=False,
                http_status=0,
                latency_ms=int((time.monotonic() - start) * 1000),
                error=_redact_secrets(f"{type(e).__name__}: {str(e)[:120]}"),
                account_level=True,
            )
        except Exception as e:
            return ProbeOutcome(
                ok=False,
                http_status=0,
                latency_ms=int((time.monotonic() - start) * 1000),
                error=_redact_secrets(f"{type(e).__name__}: {str(e)[:120]}"),
            )

    async def _non_stream_probe(
        self,
        client: httpx.AsyncClient,
        chat_url: str,
        headers: dict[str, str],
        model_name: str,
        full_model_id: str,
    ) -> tuple[ProbeOutcome, str]:
        """原非流式探测(max_tokens=1),用于流式不达标/不支持时的可用性兜底。"""
        start = time.monotonic()
        payload: dict[str, Any] = {
            "model": model_name,
            "messages": [{"role": "user", "content": "ping"}],
            "max_tokens": 1,
            "stream": False,
        }
        resp = await client.post(chat_url, headers=headers, json=payload)
        if resp.status_code in (400, 422) and _needs_completion_tokens(resp.text or ""):
            payload.pop("max_tokens", None)
            payload["max_completion_tokens"] = 1
            resp = await client.post(chat_url, headers=headers, json=payload)
        if resp.status_code in (400, 422) and _needs_stream(resp.text or ""):
            # 上游只允许流式,但流式解析未达标:判可用,能力标注为缺失
            return (
                ProbeOutcome(
                    ok=True,
                    http_status=resp.status_code,
                    latency_ms=int((time.monotonic() - start) * 1000),
                    stream_ok=False,
                ),
                str(payload["model"]),
            )
        if (
            resp.status_code == 403
            and "白名单" in (resp.text or "")
            and payload["model"] != full_model_id
        ):
            payload["model"] = full_model_id
            resp = await client.post(chat_url, headers=headers, json=payload)
        latency_ms = int((time.monotonic() - start) * 1000)
        raw_text = resp.text or ""
        if resp.status_code == 200:
            ok, error, account_level, model_level = _evaluate_200_body(raw_text)
            return (
                ProbeOutcome(
                    ok=ok,
                    http_status=200,
                    latency_ms=latency_ms,
                    error=error,
                    account_level=account_level,
                    model_level=model_level,
                ),
                str(payload["model"]),
            )
        body = raw_text[:180].replace("\n", " ")
        account_level, model_level = _classify_error(raw_text, resp.status_code)
        return (
            ProbeOutcome(
                ok=False,
                http_status=resp.status_code,
                latency_ms=latency_ms,
                error=_redact_secrets(f"HTTP {resp.status_code}: {body}"),
                account_level=account_level,
                model_level=model_level,
            ),
            str(payload["model"]),
        )

    async def _probe_tools(
        self,
        client: httpx.AsyncClient,
        chat_url: str,
        headers: dict[str, str],
        model_name: str,
    ) -> tuple[bool | None, str]:
        """工具调用探测:流式优先(+1 请求/可用模型/轮)。

        2026-11-12 实测(workbuddy 账号池):同一请求走流式时 SSE 帧里有完整
        `tool_calls`,走非流式却只剩空 content —— 非流式聚合会丢掉工具调用。
        只用非流式判定,等于把"支持工具但只在流里给"的模型全记成"未实际触发",
        故与可用性探测同纪律:流式优先,收帧判定;上游无视 stream 回 JSON 时
        再退回非流式判据。
        """
        payload: dict[str, Any] = {
            "model": model_name,
            "messages": [
                {
                    "role": "user",
                    "content": "What is the weather in Beijing? Use the get_weather tool.",
                }
            ],
            "tools": [
                {
                    "type": "function",
                    "function": {
                        "name": "get_weather",
                        "description": "Get the current weather for a city.",
                        "parameters": {
                            "type": "object",
                            "properties": {
                                "city": {"type": "string", "description": "City name"},
                            },
                            "required": ["city"],
                        },
                    },
                }
            ],
            # 用 required 强制模型必须调工具:上游若把 tools 静默丢掉,只会返回纯文本,
            # 这样"渠道不支持工具"与"模型这次碰巧没调"才分得开(否则全是模糊的未触发)。
            # 字符串形态是安全的(部分网关只认字符串,对象形态会 400 code=11101)。
            "tool_choice": "required",
            "max_tokens": _TOOL_PROBE_MAX_TOKENS,
            "stream": True,
        }
        try:
            # 工具探测单独放宽到 45s:平台中转账号池在探测并发下经常 20s 才回,
            # 用可用性那档 20s 会把"慢但支持"记成未知。
            resp = await client.post(
                chat_url, headers=headers, json=payload, timeout=_TOOL_PROBE_TIMEOUT_S
            )
            if resp.status_code in (400, 422) and _needs_completion_tokens(
                resp.text or ""
            ):
                payload.pop("max_tokens", None)
                payload["max_completion_tokens"] = _TOOL_PROBE_MAX_TOKENS
                resp = await client.post(
                    chat_url, headers=headers, json=payload, timeout=_TOOL_PROBE_TIMEOUT_S
                )
            # 只支持 auto/none 的上游会拒绝 required:退回 auto 再判一次
            if resp.status_code in (400, 422) and "tool_choice" in (resp.text or ""):
                payload["tool_choice"] = "auto"
                resp = await client.post(
                    chat_url, headers=headers, json=payload, timeout=_TOOL_PROBE_TIMEOUT_S
                )
            # 不支持流式的上游(少数):退回非流式再判一次
            if resp.status_code in (400, 422) and _needs_stream(resp.text or ""):
                payload["stream"] = False
                resp = await client.post(
                    chat_url, headers=headers, json=payload, timeout=_TOOL_PROBE_TIMEOUT_S
                )
            ok, error = _judge_tools_stream(resp.status_code, resp.text or "")
            if ok is False:
                # "没触发工具"是最容易被并发噪声写错的结论(账号池在探测压力下会
                # 回纯文本/半截流)。判 false 前再确认一次:仍 false 才敢落到界面,
                # 任一次 true 即判支持 —— 失效方向取"多给一次确认",不是"多贴一个标签"。
                await asyncio.sleep(_TOOL_PROBE_RETRY_DELAY_S)
                resp = await client.post(
                    chat_url, headers=headers, json=payload, timeout=_TOOL_PROBE_TIMEOUT_S
                )
                retry_ok, retry_error = _judge_tools_stream(
                    resp.status_code, resp.text or ""
                )
                if retry_ok is True:
                    return True, ""
                if retry_ok is None:
                    return None, retry_error
                return False, (retry_error or error)
            return ok, error
        except Exception as e:
            # 超时 / 网络异常不能误判为"不支持工具调用"(记未知)
            return None, _redact_secrets(f"{type(e).__name__}: {str(e)[:120]}")[:200]

    async def _probe_context(
        self, target: _ProbeTarget, tokens: int
    ) -> tuple[bool | None, str]:
        """长上下文针测:填充文本 + 末尾验证码,只让模型输出验证码。

        两条路径都测(2026-11-12 实测定档):**流式优先**,不通过再用非流式复核,
        任一通过即判通过。理由是这两条都是真实客户端形态,判决必须按"任一条能拿到
        验证码"给用户答案,而不是按我们探测代码的顺序:
        - `workbuddy/deepseek-v4-pro`:非流式 PASS、流式只回 "OK" —— 只测流式会误判;
        - `workbuddy/kimi-k3-1` / `deepseek-v4-flash`:流式 PASS、非流式也 PASS。
        两路都拿不到验证码时,若出现过 reasoning 帧(content 被思考吃光)记**未知**,
        不记"不支持" —— 那只是这次没答完,不是读不进 16k。
        """
        text, code = _build_context_probe_text(tokens)
        async with httpx.AsyncClient(
            timeout=CONTEXT_PROBE_TIMEOUT_S,
            proxy=target.proxy,
            follow_redirects=True,
        ) as client:
            stream_ok, stream_error, stream_saw_reasoning = await self._context_probe_stream(
                client, target, text, code
            )
            if stream_ok is True:
                return True, ""
            non_stream_ok, non_stream_error = await self._context_probe_non_stream(
                client, target, text, code
            )
            if non_stream_ok is True:
                return True, ""
            if stream_ok is None and non_stream_ok is None:
                # 两路都"没判定"(超时/5xx/账户级):保留更具体的那个原因
                return None, (stream_error or non_stream_error)[:200]
            if stream_saw_reasoning:
                # 输出预算被思考占用:读没读进 16k 无从判断,记未知而非"不支持"
                return None, "思考占满输出预算,长上下文未判定"
            if stream_ok is False and non_stream_ok is False:
                # 两路都给出明确"没拿到验证码"的判决:才敢记"未通过"
                return False, (non_stream_error or stream_error)[:200]
            # 一路判死、另一路没判定:失效方向取"未验证",不给可用模型打错标签
            return None, (stream_error or non_stream_error)[:200]

    async def _context_probe_stream(
        self,
        client: httpx.AsyncClient,
        target: _ProbeTarget,
        text: str,
        code: str,
    ) -> tuple[bool | None, str, bool]:
        """流式长上下文针测,返回 (ok, error, 是否出现过 reasoning 帧)。"""
        payload: dict[str, Any] = {
            "model": target.upstream_model,
            "messages": [{"role": "user", "content": text}],
            "max_tokens": _CONTEXT_PROBE_MAX_TOKENS,
            "stream": True,
        }
        try:
            async with client.stream(
                "POST", target.chat_url, headers=target.headers, json=payload
            ) as resp:
                status = resp.status_code
                # 逐行读而不是 aread():探测只关心 content/reasoning 的拼接,
                # 读全量会把 16k 预填充的完整输出都留在内存里,也没必要等 [DONE]。
                chunks: list[str] = []
                async for line in resp.aiter_lines():
                    chunks.append(line)
                    if len(chunks) >= 2000:  # 异常上游防护
                        break
                body = chr(10).join(chunks)
            if status in (400, 422) and _needs_stream(body):
                # 上游明确不支持流式:交给非流式那条路判,这里不表态
                return None, f"HTTP {status}: 不支持流式", False
            if status != 200:
                account_level, _model_level = _classify_error(body, status)
                unknown = status >= 500 or account_level
                summary = _redact_secrets(
                    f"HTTP {status}: {body[:150].replace(chr(10), ' ')}"
                )
                return (None if unknown else False), summary[:200], False
            reply, saw_reasoning, truncated = _aggregate_sse_reply(body)
            if _check_context_probe_reply(reply, code):
                return True, "", saw_reasoning
            if _is_relay_error_body(reply):
                # relay 把号池失败塞成了一帧 content(`[error] WorkBuddy ...`);
                # 这不是"模型没答出验证码",而是**压根没调到上游**,只能记未知。
                # 其中"上游没这个模型的服务"(code 11102)由调用方按模型级处理。
                return None, _redact_secrets(f"上游拒绝: {reply[:150]}")[:200], saw_reasoning
            if truncated:
                return None, "输出被 max_tokens 截断,长上下文未判定", saw_reasoning
            if saw_reasoning and not reply.strip():
                return None, "只有思考内容、无可见回复", True
            return False, _redact_secrets(f"回复未包含验证码: {reply[:120]}")[:200], saw_reasoning
        except httpx.TimeoutException as e:
            return None, type(e).__name__, False
        except Exception as e:
            return None, _redact_secrets(f"{type(e).__name__}: {str(e)[:120]}")[:200], False

    async def _context_probe_non_stream(
        self,
        client: httpx.AsyncClient,
        target: _ProbeTarget,
        text: str,
        code: str,
    ) -> tuple[bool | None, str]:
        """非流式长上下文针测(老口径,作为流式的复核路)。"""
        payload: dict[str, Any] = {
            "model": target.upstream_model,
            "messages": [{"role": "user", "content": text}],
            "max_tokens": _CONTEXT_PROBE_MAX_TOKENS,
            "stream": False,
        }
        try:
            resp = await client.post(
                target.chat_url, headers=target.headers, json=payload
            )
            if resp.status_code in (400, 422) and _needs_completion_tokens(
                resp.text or ""
            ):
                payload.pop("max_tokens", None)
                payload["max_completion_tokens"] = _CONTEXT_PROBE_MAX_TOKENS
                resp = await client.post(
                    target.chat_url, headers=target.headers, json=payload
                )
            raw = resp.text or ""
            if resp.status_code != 200:
                summary = _redact_secrets(
                    f"HTTP {resp.status_code}: {raw[:150].replace(chr(10), ' ')}"
                )
                # 5xx 属上游临时故障;429/401/402/403 属账户级(限流/欠费/鉴权),
                # 都只能记"未知",误记成 false 会让前端给模型打上"不支持长上下文"。
                account_level, _model_level = _classify_error(raw, resp.status_code)
                unknown = resp.status_code >= 500 or account_level
                return (None if unknown else False), summary[:200]
            ok, error, _account, _model = _evaluate_200_body(raw)
            if not ok:
                return False, error[:200]
            try:
                data = json.loads(raw)
            except Exception:
                return False, "针测响应无法解析"
            choices = data.get("choices") if isinstance(data, dict) else None
            if not isinstance(choices, list) or not choices:
                return False, "针测响应 choices 为空"
            message = choices[0].get("message") if isinstance(choices[0], dict) else None
            reply = ""
            if isinstance(message, dict):
                content = message.get("content")
                if isinstance(content, str):
                    reply = content
                elif isinstance(content, list):
                    reply = "".join(
                        str(part.get("text") or "")
                        for part in content
                        if isinstance(part, dict)
                    )
            if _check_context_probe_reply(reply, code):
                return True, ""
            if choices[0].get("finish_reason") == "length":
                # 输出被预算截断(推理模型仍在思考阶段)⇒ 无法判定,不记"不支持"
                return None, "输出被 max_tokens 截断,长上下文未判定"
            return False, _redact_secrets(f"回复未包含验证码: {reply[:120]}")[:200]
        except httpx.TimeoutException as e:
            return None, type(e).__name__
        except Exception as e:
            return None, _redact_secrets(f"{type(e).__name__}: {str(e)[:120]}")[:200]


# 模块级单例
model_health = ModelHealthService()
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
