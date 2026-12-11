# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
# mypy: disable-error-code="assignment"

"""默认对话模型的**单一解析入口**(2026-10-26 立)。

为什么要这一层:
    2026-10-26 stepfun(阶跃星辰)订阅失效后排查发现,全仓有 **19 个文件**把
    `_DEFAULT_MODEL = "stepfun/step-3.7-flash"` 之类的字面量写死在模块里
    (ai_tutor / agent_graph / canvas_graph / ai_marking / pr_reviewer /
    news / news_scheduler / self_healing_llm …)。
    后果是:env 里的 COMBO_CHAINS / LITELLM_MODEL 改了也没用 —— 这些业务模块
    照旧把请求打给已经 400 的 provider,且**没有任何自动修复路径**:上游换了名、
    换了版本,只能人工去 19 个文件里逐个改字面量。

    这与机主"应该有自动获取上游最新模型的能力,自动获取自动更新替换"的诉求正相反。
    故收敛出一个解析函数:所有模块只声明"我要一个通用对话模型",具体是谁由
    运行期配置决定 —— 配置变了、上游模型被 model_sync 自动替换了,它们自动跟随。

解析优先级(靠前者胜):
    1. 调用方显式传入的 explicit(如模块自己的 env 覆盖 AGENT_SELF_HEALING_MODEL)
    2. DEFAULT_CHAT_MODEL_POOL 加权轮转(在线 API 多 provider 分流;空=不启用)
    3. settings.litellm_model(= LITELLM_MODEL,运维在主链路预设的档位)
    4. settings.litellm_fallback_model(= LITELLM_FALLBACK_MODEL)
    5. COMBO_CHAINS 里 maximize-free 链的首条腿
    6. 末位常量 _LAST_RESORT_CHAIN[0]

退役守卫:
    解析结果若命中 RETIRED_MODEL_PREFIXES(永久退役的 provider 前缀),
    直接判为不可用并继续往下找 —— 防止哪天有人把 LITELLM_MODEL 改回退役档。
"""

from __future__ import annotations

import json
import os
from typing import Any

# ---------------------------------------------------------------------------
# 永久退役的 provider 名单(本模块 = 退役名单的**唯一权威**)
# ---------------------------------------------------------------------------
# 2026-10-26:stepfun 订阅失效(余额 -0.09 CNY,chat 恒定 400)且机主明确不再续费。
#
# 为什么权威要放在 core 而不是 services/model_sync.py:
#   退役这件事要同时管住**三个面** —— 同步面(不拉它的清单)、可用性面(不 ping、
#   不进模型列表、不出现在管理端面板)、调用面(不再当默认模型)。
#   名单若留在 services 层,core 想用就得 services ← core 反向依赖 ⇒ 循环导入;
#   于是另外两面只能各抄一份前缀表 ⇒ 两份名单必然漂移(新增退役厂商时漏改一面,
#   表现成"面板里还挂着一个已退役厂商"这类极难查的故障)。
#   故权威下沉到 core.default_model,services/model_sync 反过来从这儿取,
#   三面共用同一份 ⇒ 退役名单只可能有一份。
RETIRED_PROVIDERS: dict[str, str] = {
    "stepfun": (
        "2026-10-26 永久退役:阶跃星辰订阅失效(余额 -0.09 CNY),"
        "/v1/chat/completions 恒定 400 'you have no active step plan subscription';"
        "机主明确不再续费。不得再加回 COMBO_CHAINS / LITELLM_MODEL。"
    ),
}

# 模型前缀表:与上面的 provider 名单**必须一一对应**。
# 刻意写成字面量(而不是派生表达式),是为了让退役名单在源码里一眼可见;
# 一致性由紧随其后的运行期自检强制 —— 漂移会在 import 期炸,不会静默生效。
RETIRED_MODEL_PREFIXES: tuple[str, ...] = ("stepfun/",)

# 运行期自检:provider 名单与模型前缀表必须一一对应。
# 漂移 ⇒ 立即抛错(而不是等某天某一面漏改后表现为"已退役厂商还在面板里")。
if {f"{code}/" for code in RETIRED_PROVIDERS} != set(RETIRED_MODEL_PREFIXES):
    raise RuntimeError(
        "退役名单漂移:RETIRED_PROVIDERS 与 RETIRED_MODEL_PREFIXES 不一致"
        f"(providers={sorted(RETIRED_PROVIDERS)}, prefixes={sorted(RETIRED_MODEL_PREFIXES)})"
    )

# 末位兜底链(2026-12-07):号池实测 200 腿;原 agnes 末位链已耗尽免费额度,整体摘除。
# 2026-12-11:补入 pollinations/openai-fast 作第三档。它曾于 2026-11-27 被整体摘除,
# 理由是「生成式 UI 调用返回 422 MODEL_NOT_CONFIGURED」——事后查明那**不是它的错**,
# 是 apps/api relay 的两处缺陷(upstreamEndpointUrl 对带路径的 baseUrl 硬补 /v1;
# pushCandidate 漏传建模时算好的 upstreamModel),两处已修并各带单测。
# 本侧 pollinations 走 llm_gateway 的 `pollinations/` 分支:base 取 free_provider_registry
# 的 default_base_url(`https://text.pollinations.ai/openai`),交给 LiteLLM 拼
# `/chat/completions`,**不经过**上面那个被修掉的拼接口径,故本侧无需同样修法。
# 额度为每 IP 每 45 秒 1 次(响应体自带 `Retry after Ns`)⇒ 只能垫在两条号池腿之后,
# 「大面积不可用时慢但能出」优于「全失败」。不得前移。
_LAST_RESORT_CHAIN: tuple[str, ...] = (
    "ihui_relay/raccoon/sn-qwen4-max",
    "ihui_relay/raccoon/sn-sensenova-6-8-flash-lite",
    "pollinations/openai-fast",
)


def is_retired_model(model: str | None) -> bool:
    """模型 id 是否属于已永久退役的 provider。"""
    if not model:
        return False
    m = model.strip().lower()
    return any(m.startswith(p) for p in RETIRED_MODEL_PREFIXES)


def is_retired_provider(provider_code: str | None) -> bool:
    """provider_code 是否属于已永久退役的厂商。

    与 is_retired_model 同源(同一份 RETIRED_PROVIDERS / RETIRED_MODEL_PREFIXES,
    两者的一致性由本模块顶层的运行期自检强制)——**不许在调用方另写一份前缀表**。

    用途:可用性面(不 ping、不进模型列表)与面板面(不列已退役厂商)按 provider_code
    判定,而不是靠「模型 id 带 stepfun/ 前缀」这种间接推断。
    """
    if not provider_code:
        return False
    code = provider_code.strip().lower()
    return any(p.rstrip("/").lower() == code for p in RETIRED_MODEL_PREFIXES)


def _combo_chain_head() -> str | None:
    """从 COMBO_CHAINS(环境变量 JSON)取 maximize-free 链的首条可用腿。

    直接读 os.environ 而不 import ComboRouter —— 本模块位于 app/core,
    引 services 层会形成循环导入。
    """
    raw = os.environ.get("COMBO_CHAINS") or os.environ.get("COMBBO_CHAINS")
    if not raw:
        return None
    try:
        data: Any = json.loads(raw)
    except (TypeError, ValueError):
        return None
    if not isinstance(data, dict):
        return None
    combo = data.get("maximize-free")
    if not isinstance(combo, dict):
        return None
    chain = combo.get("chain")
    if not isinstance(chain, list):
        return None
    for item in chain:
        if isinstance(item, str) and item.strip() and not is_retired_model(item):
            return item.strip()
    return None


# 加权轮转游标：单 worker 契约下进程内单例即可；只影响“选哪条在线 API”，
# 不改变任何调用参数。多 worker 场景每个 worker 各自轮转，分布仍然均衡。
_POOL_CURSOR = 0


def _model_pool() -> list[tuple[str, int]]:
    """解析 DEFAULT_CHAT_MODEL_POOL：`model=weight,model=weight`。

    权重省略时按 1；非法权重/退役档整条跳过；权重上限 100，防止单个
    provider 被一个手误的 9999 权重吃满。格式里刻意用 `=` 而不是 `:`，
    因为模型 id 本身可能带 `:free` 后缀。
    """
    raw = (os.environ.get("DEFAULT_CHAT_MODEL_POOL") or "").strip()
    if not raw:
        return []
    pool: list[tuple[str, int]] = []
    for part in raw.split(","):
        part = part.strip()
        if not part:
            continue
        weight = 1
        model = part
        if "=" in part:
            model, weight_raw = part.rsplit("=", 1)
            model = model.strip()
            try:
                weight = int(weight_raw.strip())
            except ValueError:
                continue
        if not model or is_retired_model(model) or weight < 1:
            continue
        pool.append((model, min(weight, 100)))
    return pool


def _pick_pool_model() -> str | None:
    """按权重轮转返回一个模型；池为空返回 None（回落到原有 LITELLM 逻辑）。"""
    global _POOL_CURSOR
    pool = _model_pool()
    if not pool:
        return None
    total = sum(weight for _, weight in pool)
    index = _POOL_CURSOR % total
    _POOL_CURSOR += 1
    for model, weight in pool:
        if index < weight:
            return model
        index -= weight
    return pool[-1][0]


def _pool_models() -> list[str]:
    """池内全部模型（按配置顺序去重），供 fallback 链使用。"""
    seen: set[str] = set()
    result: list[str] = []
    for model, _ in _model_pool():
        if model not in seen:
            seen.add(model)
            result.append(model)
    return result


# 会话 → 模型 的稳定分配表。按“已分配数/权重”最低者选下一个，保证
# 前 32 个会话严格按 16:4:12 落位，而不是哈希随机出现 14:3:15 让 Agnes 排队。
_SESSION_MODEL_ASSIGNMENTS: dict[str, str] = {}
_MODEL_ASSIGNED_COUNTS: dict[str, int] = {}
_MAX_SESSION_ASSIGNMENTS = 10000


def _reset_pool_assignments_for_test() -> None:
    """测试用：清空稳定分配表，不影响生产调用。"""
    _SESSION_MODEL_ASSIGNMENTS.clear()
    _MODEL_ASSIGNED_COUNTS.clear()


def default_chat_model_for(key: str | None) -> str:
    """按稳定键（会话/智能体 id）选池内模型。

    Agent 的一个会话跨多轮调用必须落在同一模型上，否则计划/执行/工具链
    的提示风格会中途换档。这里按“当前已分配数/权重”最低的模型逐个落位：
    同一 key 恒定同一模型；新会话优先补最空闲的 provider，32 路时正好
    16 路 Gemini + 12 路 OpenRouter + 4 路 Agnes；key 为空时退回进程内轮转。
    """
    global _SESSION_MODEL_ASSIGNMENTS, _MODEL_ASSIGNED_COUNTS
    pool = _model_pool()
    if not pool:
        return default_chat_model()
    if not key:
        return _pick_pool_model() or default_chat_model()
    if len(_SESSION_MODEL_ASSIGNMENTS) >= _MAX_SESSION_ASSIGNMENTS:
        _SESSION_MODEL_ASSIGNMENTS = {}
        _MODEL_ASSIGNED_COUNTS = {}
    assigned = _SESSION_MODEL_ASSIGNMENTS.get(key)
    if assigned and any(assigned == model for model, _ in pool):
        return assigned
    # 已分配数/权重 最小者优先；平手按池内顺序，结果可复现。
    chosen = min(
        pool,
        key=lambda item: _MODEL_ASSIGNED_COUNTS.get(item[0], 0) / item[1],
    )[0]
    _SESSION_MODEL_ASSIGNMENTS[key] = chosen
    _MODEL_ASSIGNED_COUNTS[chosen] = _MODEL_ASSIGNED_COUNTS.get(chosen, 0) + 1
    return chosen


def default_chat_model(explicit: str | None = None) -> str:
    """解析当前应当使用的通用对话模型。

    Args:
        explicit: 调用方自己的显式覆盖(如模块专用 env)。为 None / 空 / 退役档时
            继续往下找,**不会**把退役档直接返回。

    Returns:
        可直接传给 llm_gateway.complete() 的模型 id(带 provider 前缀)。
    """
    candidates: list[str] = []

    if explicit and explicit.strip():
        candidates.append(explicit.strip())

    # 在线 API 多 provider 加权轮转：生产用 Gemini(16 槽)+ OpenRouter(12 槽)+
    # Agnes(4 槽)，让 32 路 Agent 调用按权重铺开，而不是全部堵在单一 provider。
    pool_model = _pick_pool_model()
    if pool_model:
        candidates.append(pool_model)

    # 延迟导入:settings 在 app.core.config,本模块也在 core,但避免 import 期耦合
    try:
        from .config import settings

        candidates.append(str(getattr(settings, "litellm_model", "") or ""))
        candidates.append(str(getattr(settings, "litellm_fallback_model", "") or ""))
    except Exception:  # noqa: BLE001 - 配置装载异常时退化到末位链,不得拖垮调用方
        pass

    head = _combo_chain_head()
    if head:
        candidates.append(head)
    candidates.extend(_LAST_RESORT_CHAIN)

    for c in candidates:
        if c and not is_retired_model(c):
            return c
    # 理论上不可达(_LAST_RESORT_CHAIN 一定非退役档),留作最后防线
    return _LAST_RESORT_CHAIN[0]


def default_chat_chain(explicit: str | None = None) -> list[str]:
    """解析默认模型**链**(首选 + 兜底),供需要 fallback 序列的调用方使用。"""
    primary = default_chat_model(explicit)
    chain: list[str] = [primary]
    for item in _pool_models():
        if item and item not in chain and not is_retired_model(item):
            chain.append(item)
    head = _combo_chain_head()
    for item in (head, *_LAST_RESORT_CHAIN):
        if item and item not in chain and not is_retired_model(item):
            chain.append(item)
    return chain
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
