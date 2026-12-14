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
from pathlib import Path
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

# 末尾兜底链。2026-12-15 00:4x 按逐条实测重写(经 8802 带双密钥,三条 200 其余全失败):
#   openrouter/nemotron-3.5-lightning:free 200 / openrouter/recursive/flint-v1.1:free 200 /
#   pollinations/openai-fast 200;agnes/* 实测 403 不在白名单,workbuddy/* 实测 502 上游未配置。
# 历史教训:2026-12-14 22:17~23:12 这条链前三档是 workbuddy 同一家(整体 BadGateway),
# 兜底链全押一家 = 没有兜底,生产失败率冲到 100% 持续 55 分钟。现只放实测 200 的腿。
#
# 2026-12-15 03:3x 配置单一真源改造:
#   此前这条链是**硬编码常量**,运维改 .env 的 COMBO_CHAINS / LITELLM_MODEL 完全不影响它,
#   排障时极难发现"改了不生效"。现在改成可被环境变量 IHUI_LAST_RESORT_CHAIN 覆盖
#   (逗号分隔,按顺序),不设时才落到下面这份实测默认值。
#   生产由 deploy/prod-bundle/svc/run-ai.ps1 注入 —— 该脚本是**唯一权威配置源**,
#   因为它用 $env: 写进程环境,优先级高于 .env(pydantic 不覆盖已存在的 environ 键)。
def _resolve_last_resort_chain() -> tuple[str, ...]:
    raw = (os.environ.get("IHUI_LAST_RESORT_CHAIN") or "").strip()
    if raw:
        items = tuple(item.strip() for item in raw.split(",") if item.strip())
        if items:
            return items
    return (
        "openrouter/nemotron-3.5-lightning:free",
        "openrouter/recursive/flint-v1.1:free",
        "pollinations/openai-fast",
    )


_LAST_RESORT_CHAIN: tuple[str, ...] = _resolve_last_resort_chain()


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


# 任务档位（只影响“默认模型怎么选”，不改任何调用参数）。
# 判据刻意用中文业务词而不是模型自评：同一句话在不同模型上必须落同一档，
# 否则任务路由本身会成为新的抖动源。档位顺序 = 优先级。
_TASK_KEYWORDS: tuple[tuple[str, tuple[str, ...]], ...] = (
    (
        "fast",
        ("你好", "在吗", "谢谢", "翻译", "简短", "一句话", "打个招呼"),
    ),
    (
        "deep_reasoning",
        ("分析", "推理", "方案", "设计", "架构", "评测", "为什么", "原因", "总结", "对比"),
    ),
    (
        "tool_heavy",
        (
            "查", "搜", "读", "文件", "表格", "数据库", "浏览器", "执行", "操作",
            "批量", "抓取", "下载", "整理", "统计", "报告", "导出", "发送", "日程",
        ),
    ),
)


def classify_task_kind(text: str | None) -> str:
    """把用户目标归到 fast / deep_reasoning / tool_heavy / general。

    命中顺序：先寒暄快答，再深度推理，最后工具重活。只看目标文本，不看模型
    自报，保证同一输入在任何进程里都得到同一档位（可测试、可回放）。
    """
    value = (text or "").strip()
    if not value:
        return "general"
    for kind, words in _TASK_KEYWORDS:
        if any(word in value for word in words):
            return kind
    return "general"


def _task_routes() -> dict[str, list[str]]:
    """解析 AGENT_MODEL_ROUTES：`{"tool_heavy":["provider/model", ...]}`。

    未配置/坏 JSON 一律返回空表，回落到原解析链；退役档在调用前由
    ``is_retired_model`` 过滤，避免路由表把已退役厂商又带回来。
    """
    raw = (os.environ.get("AGENT_MODEL_ROUTES") or "").strip()
    if not raw:
        return {}
    try:
        data: Any = json.loads(raw)
    except (TypeError, ValueError):
        return {}
    if not isinstance(data, dict):
        return {}
    routes: dict[str, list[str]] = {}
    for kind, models in data.items():
        if not isinstance(kind, str) or not isinstance(models, list):
            continue
        cleaned = [
            item.strip()
            for item in models
            if isinstance(item, str)
            and item.strip()
            and not is_retired_model(item)
        ]
        if cleaned:
            routes[kind.strip()] = cleaned
    return routes


def task_routing_enabled() -> bool:
    """部署是否显式配置了可用的任务路由表（供旁路入口决定要不要改默认）。"""
    return bool(_task_routes())


def default_chat_model_for_task(
    key: str | None,
    task_text: str | None,
    explicit: str | None = None,
) -> str:
    """任务感知的默认模型：显式模型 > 路由表 > 原会话稳定池。

    路由只在部署显式配置 ``AGENT_MODEL_ROUTES`` 时生效；未配置时与本函数
    出现前逐零差异。这样仓库侧可以先交付能力，不把某家免费额度写死成默认。
    """
    if explicit and explicit.strip() and not is_retired_model(explicit):
        return explicit.strip()
    kind = classify_task_kind(task_text)
    route = _task_routes().get(kind)
    if route:
        return route[0]
    route = _task_routes().get("general")
    if route:
        return route[0]
    return default_chat_model_for(key)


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


# 健康台账缓存:{mtime, ranks}。探测腿刷新文件后 mtime 变化即自动失效。
_HEALTH_CACHE: dict[str, Any] = {"mtime": 0.0, "ranks": {}}


def _health_ranks() -> dict[str, int]:
    """读实测健康台账,返回 {模型: 0 健康 / 2 故障};文件未变则复用缓存。

    为什么要前置这一层(2026-12-15 立):
        `data/model_health_state.json` 由健康探测每 5 分钟刷新一次,里面已有
        status / latency_ms / consecutive_failures。但 default_chat_chain 此前
        完全不看它,链顺序写死 —— 结果是"探测明明知道 workbuddy 已 502、
        llm7 已 429 连续 14 次",生成时仍按固定顺序先把请求打给这些坏腿,
        每个请求白挨一串失败才轮到能用的模型,既拖慢又烧 token。
    设计取舍:
        只读文件、不发起探测(探测是另一条腿的事,这里不增加任何网络开销);
        mtime 未变走缓存,避免每次生成都做一次磁盘 IO;
        读失败一律返回空字典 ⇒ 排序退化为原顺序,永不因台账损坏而中断生成。
    """
    path = Path(__file__).resolve().parents[2] / "data" / "model_health_state.json"
    try:
        mtime = path.stat().st_mtime
        if _HEALTH_CACHE["mtime"] == mtime:
            return _HEALTH_CACHE["ranks"]
        data = json.loads(path.read_text(encoding="utf-8"))
        ranks: dict[str, int] = {}
        for name, info in (data.get("models") or {}).items():
            if isinstance(info, dict) and str(info.get("status")) == "healthy":
                ranks[name] = 0
            else:
                ranks[name] = 2
        _HEALTH_CACHE["mtime"] = mtime
        _HEALTH_CACHE["ranks"] = ranks
        return ranks
    except Exception:
        return {}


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
    ranks = _health_ranks()
    if ranks:
        chain.sort(key=lambda m: ranks.get(m, 1))
    return chain
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
