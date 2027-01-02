# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 商用须遵守 LICENSE（源码开放；生产使用与对外服务需商业授权）。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""模型分类引擎(2026-08-29 立)—— 解决"模型选择器塞满历史过时模型"问题。

背景
----
`GET /llm/models` 的数据源是 `default_models.json` + DB `ai_model_config_models`
(relay_public=true,当前 999 条)。ModelSyncService 每 6 小时从各厂商 `/v1/models`
**全量同步**,厂商不下架的旧代次模型会永久滞留,再加上 embedding / reranker /
TTS / ASR / 图像生成等非对话模型,以及 `-preview-09-2025` 快照、`:free` / `:batch`
价格变体,最终全部灌进聊天模型下拉框。

既有的 `ModelAvailabilityService` 只做 **provider 级**过滤(有没有 key、余额够不够、
连不连得上),**没有模型代次维度**——只要 openrouter / nvidia 这些 provider 健康,
几百个模型就整包出现。本模块补上这一维度。

产出两个正交维度
----------------
1. **category(用途分类)** —— 让用户明确知道这模型是干什么的:
   chat / vision / embedding / rerank / tts / asr / image / video / guard / other
2. **model_tier(代次档位)** —— 决定默认展示还是折叠:
   latest(最新最强,默认展示)/ standard(可用但非最新)/ legacy(已过时)

另有一个与上述二者正交的布尔标记(2026-09-13 P1-9 立):
3. **fim** —— 是否适合做 FIM 代码补全(`is_fim_model`),供补全档位选型用;
   不进入 ModelUsageCategory 枚举,不影响默认展示/折叠语义。

2026-09-19 D23 追加(遵循统一工程规范):
4. **capabilities** —— 语义能力四布尔 `{vision, reasoning, tools, fim}`,
   名字规则派生 + 显式预设覆盖,随 /llm/models 透出,供前端选择器
   徽章展示与按能力过滤(auto 路由后续消费同一事实源)。

判定优先级(先具体后通用,避免误判)
----------------------------------
1. 用途分类:rerank → embedding → tts → asr → image → video → guard → ocr → vision → chat
   (`bge-reranker` 同时含 `bge`,故 rerank 必须先于 embedding 判)
2. 代次档位:
   a. 流水线中间件(embedding/rerank/guard/other)→ 一律 legacy
      (选了也产不出可读回复,不进聊天选择器)
      模态模型(tts/asr/image/video/ocr)自 2026-11-20 起与对话模型同一套口径:
      照常走白名单/版本比较,同系列旧代次同样压 legacy(机主要求这些分类能选)
   b. release_date 早于 `LEGACY_RELEASE_DAYS`(默认 365 天)→ legacy
      (模态模型不适用该时间窗:图像/视频/语音换代周期远长于对话模型)
   c. `-preview-09-2025` / `-0813` / `-20260420` 日期快照,`:free` `:batch` 价格变体 → standard
   d. 精选白名单 `CURATED_LATEST`(代次关键词,如 `claude-opus-5` / `deepseek-v4`)→ **候选**
      latest —— 仍需过第二趟同系列版本比较
   e. 同系列(family)内比较:主版本低于系列最高 → legacy;同主版本次版本偏低 → standard
      (白名单不豁免这一步,否则 `gpt-5` / `gpt-5.1` / … / `gpt-5.6` 会全部算"最新")
   f. `-preview` / `-exp` 实验版 → standard
   g. 其余 → standard
   h. **零白名单厂商兜底**(2026-09-25 立):本次批次内一条 `CURATED_LATEST` 都没命中的
      厂商,把厂商内最高代次的 chat 模型抬为 latest。逐厂商手补白名单不可持续 —— 每接一家
      免费/中转厂商、每出一代新模型就复发,漏一家该厂商就整家沉进"历史模型"折叠区,
      而这些恰是零成本可用通道。**已有 curated 命中的厂商行为完全不变**(见 2.5 趟)。

系列(family)归一化
------------------
不同 provider 对同一模型的前缀不同,统一取路径最后一段再归一:
    openrouter  `~z-ai/glm-5.3-flash`        → `glm-5.3-flash`  family=glm ver=5.3
    siliconflow `deepseek-ai/DeepSeek-V4-Pro`→ `deepseek-v4-pro` family=deepseek-v ver=4
    cloudflare  `@cf/baai/bge-m3`            → `bge-m3`          family=bge ver=3
    opencode_zen `claude-opus-5`             → `claude-opus-5`   family=claude-opus ver=5
版本号 = 名字里第一段数字(支持 `3.2` / `3-12` / `3` 三种写法)。

使用
----
    from ..services.model_catalog import annotate_models
    annotate_models(models)   # 原地给每个 dict 加 category / model_tier / family

本模块纯函数、无 I/O、无 async,可直接单测。
"""

from __future__ import annotations

import re
from collections.abc import Iterable
from dataclasses import dataclass
from datetime import UTC, datetime, timedelta
from enum import StrEnum
from typing import Any

from app.core.reasoning_effort_pin import ReasoningEffortPin

__all__ = [
    "ModelCategory",
    "ModelTier",
    "ModelClassification",
    "LEGACY_RELEASE_DAYS",
    "FRONTIER_KEEP_GENERATIONS",
    "CURATED_LATEST",
    "PROVIDER_TOP_GEN_REASON",
    "classify_model",
    "annotate_models",
    "generation_window",
    "is_fim_model",
    "pick_fim_model",
    "derive_capabilities",
    "public_model_label",
    "public_model_alias_label",
]

# ---------------------------------------------------------------------------
# 展示名清洗
# ---------------------------------------------------------------------------

#: 上游路由前缀，不是模型名的一部分。
#:
#: Cloudflare `/v1/models` 的 name 是 `@cf Qwen Qwen2.5 Coder 32B Instruct`，
#: 号池/中转还可能带 `openrouter/`、`workbuddy/`、`swiftapi/` 等通道前缀。
#: 只剥开头的路由段，模型 id / 路由值保持原样；正则必须带分隔符，避免误伤
#: `@cfx-model`、`cf-model` 这类真实名字。
_UPSTREAM_ROUTE_PREFIX_RE = re.compile(
    r"^(?:@cf(?=[\s/])|cf(?=[/:])|openrouter(?=[/:])|workbuddy(?=[/:_])|"
    r"trae(?=[/:])|qoder(?=[/:])|codearts(?=[/:])|zcode(?=[/:])|loomy(?=[/:])|"
    r"swiftapi(?:_gpt|_foreign|_claude|_image)?(?=[/:])|pollinations(?=[/:]))"
    r"[\s/:_-]+(?:[a-z0-9._-]+/)*",
    re.IGNORECASE,
)


#: 同步器曾把内部 id 以「(原: openai/gpt-6.2)」挂在展示名后面——那是溯源信息，
#: 不是模型名，写库前必须去掉（与 Web 侧 publicModelLabel 同一口径）。
_ORIGINAL_ID_SUFFIX_RE = re.compile(r"[（(]\s*原\s*[:：][^）)]*[）)]")


def public_model_label(label: str | None) -> str:
    """模型展示名单一口径：去掉“从哪条通道来”的路由前缀，保留模型本体。

    模型 id、provider、路由值都不经过本函数；它只用于给人看的 name。
    号池偶尔会套两层前缀（`cf/@cf/qwen/...`），连续剥到稳定为止。
    """
    text = (label or "").strip()
    if not text:
        return ""
    for _ in range(3):
        stripped = _UPSTREAM_ROUTE_PREFIX_RE.sub("", text, count=1).strip()
        if not stripped or stripped == text:
            break
        text = stripped
    return _ORIGINAL_ID_SUFFIX_RE.sub("", text).strip()


#: 上游内部代号中含义确定的一批：只用于展示名，模型 id 与路由保持原样。
#: `hy*` 是腾讯混元（Hunyuan）在 WorkBuddy/SwiftAPI 的代号；
#: `qmodel_38max` / `kmodel` 是 Qoder 通道的 Qwen / Kimi 映射。
#: 展示名一律用官方英文原名，不擅自翻成汉字。
_KNOWN_MODEL_ALIAS_LABELS: dict[str, str] = {
    "hy3": "Hunyuan 3",
    "hy4": "Hunyuan 4",
    "hy4std": "Hunyuan 4",
    "hy4flash": "Hunyuan 4 Flash",
    "hy4-flash": "Hunyuan 4 Flash",
    "hy4-flash-free": "Hunyuan 4 Flash",
    "hy4flash-free": "Hunyuan 4 Flash",
    "hy4-preview": "Hunyuan 4 Preview",
    "hy4-preview-x": "Hunyuan 4 Preview",
    "qmodel-38max": "Qwen3.8-Max (Qoder)",
    "kmodel": "Kimi-K2.7-Code (Qoder)",
}


def public_model_alias_label(label: str | None) -> str:
    """在剥路由前缀之后，把含义确定的内部代号换成可读展示名。"""
    text = public_model_label(label)
    key = re.sub(r"[\s_]+", "-", text.strip().lower())
    return _KNOWN_MODEL_ALIAS_LABELS.get(key, text)

# ---------------------------------------------------------------------------
# 枚举
# ---------------------------------------------------------------------------


class ModelCategory(StrEnum):
    """用途分类(用户可见,决定"这模型是干什么的")。"""

    CHAT = "chat"  # 文本对话 / 推理
    VISION = "vision"  # 视觉理解(多模态对话)
    EMBEDDING = "embedding"  # 向量嵌入
    RERANK = "rerank"  # 重排序
    TTS = "tts"  # 语音合成
    ASR = "asr"  # 语音识别
    IMAGE = "image"  # 图像生成
    VIDEO = "video"  # 视频生成
    GUARD = "guard"  # 安全审核
    OCR = "ocr"  # 文字识别
    OTHER = "other"  # 未归类


class ModelTier(StrEnum):
    """代次档位(决定默认展示还是收进"历史模型")。"""

    LATEST = "latest"  # 最新最强 —— 默认直接展示
    STANDARD = "standard"  # 可用但非最新 —— 默认直接展示(2026-10-21 起,折叠会藏掉能调通的)
    LEGACY = "legacy"  # 已过时 —— 折叠区,排在最后


#: 对话类用途(聊天模型选择器的主力)
CONVERSATIONAL_CATEGORIES = frozenset({ModelCategory.CHAT, ModelCategory.VISION})

#: 模态模型(2026-11-20 机主追加:图像/视频/语音等分类要能在选择器里选)。
#: 它们是"另一种产出形态",不是流水线中间件 —— 选中后能产出可见结果,
#: 因此照常判定代次、照常展示;旧代次仍由同系列版本比较压成 legacy。
MODALITY_CATEGORIES = frozenset(
    {
        ModelCategory.TTS,
        ModelCategory.ASR,
        ModelCategory.IMAGE,
        ModelCategory.VIDEO,
        ModelCategory.OCR,
    }
)

#: 流水线中间件(选了也产不出可读回复:向量 / 重排分 / 审核判定 / 未归类)
MIDDLEWARE_CATEGORIES = frozenset(
    {
        ModelCategory.EMBEDDING,
        ModelCategory.RERANK,
        ModelCategory.GUARD,
        ModelCategory.OTHER,
    }
)

#: 非对话用途 = 模态 + 中间件(保留旧名,供"不是聊天模型"这类判断引用)
NON_CONVERSATIONAL_CATEGORIES = MODALITY_CATEGORIES | MIDDLEWARE_CATEGORIES

#: 参与同系列代次比较的用途:对话类 + 模态(中间件不进比较,直接 legacy)
FAMILY_COMPARABLE_CATEGORIES = CONVERSATIONAL_CATEGORIES | MODALITY_CATEGORIES

#: 同一家族最多保留的**不同版本代次**数(2026-12-03 机主定档:最新 + 前一小代)。
#: 只按可比较的数字版本排序取前二;清单外的新版本/同版本变体不受影响。
#: 第 3 个及更早的版本 → legacy(选择器不展示,对外目录摘除,库内自动退役)。
FRONTIER_KEEP_GENERATIONS = 2

#: 2026-12-14:外模按量 / Claude 福利 / 生图 / GPT 福利 / 国模按量都是
#: SwiftAPI(x5m5x)整组买断的独立商品:同一账号下逐条买到的不同厂商/不同代模型,
#: 不是同一模型家族的版本链。按家族代次压缩会把已实测可用的条目判成 legacy
#: 并从选择器摘掉。这里按供应商整组豁免代次比较与自动退役。
SWIFTAPI_EXEMPT_PROVIDERS = frozenset(
    {"swiftapi", "swiftapi_gpt", "swiftapi_foreign", "swiftapi_claude", "swiftapi_image"}
)
FAMILY_COMPARISON_EXEMPT_PROVIDERS = SWIFTAPI_EXEMPT_PROVIDERS

#: release_date 早于 N 天 → legacy
LEGACY_RELEASE_DAYS = 365

# ---------------------------------------------------------------------------
# 用途分类规则(顺序敏感:先具体后通用)
# ---------------------------------------------------------------------------

_CATEGORY_RULES: tuple[tuple[ModelCategory, str], ...] = (
    # rerank 必须先于 embedding 判(`bge-reranker-v2-m3` 同时含 `bge`)
    (ModelCategory.RERANK, r"rerank|re-rank|bce-?emb.*rank"),
    (
        ModelCategory.EMBEDDING,
        r"embed|bge-|bge_|gte-|e5-|text-similarity|jina-embeddings|"
        r"sentence-transformers|text-embedding|multimodal-embedding|embeddinggemma",
    ),
    (
        ModelCategory.TTS,
        r"tts|text-to-speech|kokoro|cosyvoice|fish-speech|megatts|spark-tts|"
        r"aura-\d|voice|speech-synth|suno|chattts|moss-ttsd|step-tts|glm-tts|index-tts",
    ),
    (
        ModelCategory.ASR,
        r"asr|whisper|transcribe|sensevoice|automatic-speech|nova-3|deepgram|"
        r"fun-asr|paraformer|fire-red-asr|step-asr",
    ),
    (
        ModelCategory.IMAGE,
        r"flux|stable-diffusion|sdxl|kolors|imagen|dall-e|seedream|text-to-image|"
        r"playground-v|recraft|hidream|qwen-image|diffusion|-image(?:$|-)|image-edit|"
        r"imagegen|image-gen|midjourney|omnigen|next-image|sana(?:$|[-_])",
    ),
    (
        ModelCategory.VIDEO,
        # 可灵必须整词匹配:早期裸 `kling` 会把 thinkingmachines 的 Inkling 系列误判成视频生成。
        r"sora|(?<![a-z])kling|wan2|wan-|text-to-video|video-gen|hunyuan-video|seedance|"
        # `-video` / `-video-` 泛化(2026-11-21 立):Agnes 这类上游把视频档直接命名成
        # `agnes-video-2.5-flash`,既不含 video-gen 也不含 seedance ⇒ 原先落到兜底 chat,
        # 在选择器里被当成对话模型。图像侧早有同形规则(`-image(?:$|-)`),视频侧补齐。
        r"video-generation|ltx-video|cogvideo|-video(?:$|[-_])",
    ),
    (ModelCategory.GUARD, r"guard|safety|moderation|shield|llama-?guard"),
    (ModelCategory.OCR, r"ocr|paddle-?ocr|dots-?ocr"),
    # 视觉理解:多模态对话模型(注意不要命中上面的图像生成)
    (
        ModelCategory.VISION,
        r"vision|-vl(?:$|[-_])|vl-|omni|4o|claude-3|gemini-.*-flash$|audio-preview",
    ),
)

# ---------------------------------------------------------------------------
# FIM(补全专用)模型规则(2026-09-13 P1-9 立,遵循统一工程规范)
#
# 与用途分类 category 正交:补全专用模型大多本身也是 chat 模型,不能靠 category 表达。
# 命中即给模型 dict 附加 `fim: true`,供前端/网关挑选"补全档位"模型
# (低延迟、代码专精),而不改变聊天选择器的默认展示/折叠语义。
#
# 覆盖两类:
# 1. 厂商原生 FIM 专用模型(名字里带 coder / fim / 补全品牌)
# 2. 代码专用基座(codestral/codegemma/starcoder/tabby/stable-code)
# ---------------------------------------------------------------------------
_FIM_MODEL_RULES: tuple[str, ...] = (
    r"codestral",
    r"codegemma",
    r"starcoder",
    r"tabby",
    r"stable-code",
    r"qwen[\w.-]*coder",
    r"deepseek[\w.-]*coder",
    r"\bfim\b",
)


# ---------------------------------------------------------------------------
# 语义能力派生规则(2026-09-19 D23 立,遵循统一工程规范)
#
# 与 category(用途)/ tier(代次)/ fim(补全)正交的第三组布尔:模型"会不会什么"。
# 产出 `capabilities: {vision, reasoning, tools, fim}`,随 /llm/models 透出,
# 供前端模型选择器徽章展示与按能力过滤(auto 路由/多模态路由后续消费同一事实源)。
#
# 判定口径(确定性,全部基于模型名 + 已派生的 category/tier,不做运行时探测):
# - vision:   category 已判 VISION,或名字命中"现代多模态对话家族"提示规则
#             (2026 年主流旗舰 chat 模型绝大多数原生带视觉输入,宁可宽不可漏)
# - reasoning:名字命中推理系规则(o 系 / thinking / reasoner / qwq / deepseek-r* /
#             gpt-5+/gpt-6),或"对话类 + latest 代次"(2026 当代旗舰全部具备推理档)
# - tools:    对话类且非 legacy(工具调用是当代对话模型基线能力,过时代次不承诺)
# - fim:      复用 is_fim_model
# 每一项均可被模型条目显式 `capabilities` 预设(同键布尔)覆盖 —— 显式声明 > 名字派生。
# ---------------------------------------------------------------------------
_CAPABILITY_KEYS: frozenset[str] = frozenset({"vision", "reasoning", "tools", "fim"})

_VISION_HINT_RULES: tuple[str, ...] = (
    r"gpt-4o|gpt-5|gpt-6|chatgpt-4o",
    r"claude-(?:3|4|5|opus|sonnet|haiku)",
    r"gemini-[1-9]",
    r"glm-4v|glm-5|glm-6",
    r"qwen[\w.-]*vl|qwen\d(?:\.\d+)?-(?:max|plus|omni|turbo)|qwen-vl",
    r"grok-4|grok-5|grok-vision",
    r"llama-4|llama-5|llama-?vision",
    r"step-3|step-4|step-1v",
    r"doubao-[\w.-]*vision|doubao-2|doubao-3|seed-2|seed-3",
    r"hunyuan-(?:t1|t2|hy\d|vision|turbo|standard)",
    r"ernie-4\.5|ernie-5|ernie-[\w.-]*vision",
    r"kimi-k[2-9]|moonshot-[\w.-]*vision",
    r"minimax-m\d|abab[6-9]",
    r"pixtral|llava|internvl|minicpm-v|deepseek-vl",
    r"magistral|mistral-(?:medium|large)",
    r"omni",
)

_REASONING_NAME_RULES: tuple[str, ...] = (
    r"(?:^|[-/_.])o[134](?:-mini|-preview|-pro|-high|-low)?$",
    r"thinking",
    r"reason(?:ing|er)",
    r"qwq",
    r"magistral",
    r"deepseek-r\d",
    r"gpt-5|gpt-6",
)


def derive_reasoning_efforts(model: dict[str, Any]) -> list[str] | None:
    """该模型**上游声明**的推理档位子集(纯函数,无 I/O;2026-11-21 立)。

    为什么需要:此前前端只按"通用四档"画滑轨,点上去可能上游根本不认(见 OpenAI 文档
    "Supported values are model-dependent / Some models support only a subset")。
    真正的权威清单只能来自上游或人工声明,而本仓已经有两处这样的来源:

      · `reasoning_effort_config`(Trae model_list 的原生形状:`{support_thinking,
        options, default_level}`)—— `apps/api/src/services/upstream-adapters/
        trae-protocol.ts:resolveReasoningEffortLevel` 已在发送侧按它裁决;这里用同一份
        `options` 决定**画哪几档**,两侧口径逐值一致。
      · `reasoning_efforts`:人工声明(default_models.json / DB metadata 均可写),
        用于"上游不返回枚举但我们实证过"的模型。

    三态(消费方据此决定呈现):
      - `None`  → 未声明/取不到 ⇒ 不上报该字段,前端按通用档位呈现(未知不误藏);
      - `[]`    → 上游明确说不支持(`support_thinking: false`)⇒ 前端置灰;
      - 非空列表 → 该模型可切的档位(只含契约值域内的名字,非法值一律丢弃不猜)。

    值域不在这里写第二份:成员资格问 `ReasoningEffortPin().known_efforts`(与
    packages/types/src/reasoning-effort.ts 同一封闭集,由 check-model-capacity-parity 对账)。
    """
    declared = model.get("reasoning_efforts")
    source = declared if isinstance(declared, list) else None
    config = model.get("reasoning_effort_config")
    if source is None and isinstance(config, dict):
        if config.get("support_thinking") is False:
            return []
        options = config.get("options")
        source = options if isinstance(options, list) else None
    if source is None:
        return None
    known = ReasoningEffortPin().known_efforts
    out: list[str] = []
    for item in source:
        if not isinstance(item, str):
            # Trae 的 options 可能是数字等级;数字无法对到契约名,不猜、不映射
            continue
        value = item.strip().lower()
        if value in known and value not in out:
            out.append(value)
    # 声明了但一个契约值都没命中 ⇒ 视为"未声明"(而不是"不支持"):
    # 上游可能在用别的词表,硬判成空集会把轴整片关掉,方向是误藏
    return out or None


def derive_capabilities(
    model_id: str,
    *,
    category: ModelCategory,
    tier: ModelTier,
) -> dict[str, bool]:
    """按模型名与已派生的 category/tier 推导语义能力四布尔(纯函数,无 I/O)。

    注意:`tier` 必须传入**终态**代次(annotate_models 的代次比较在第二趟
    会把同系列旧版本压成 legacy),因此本函数只在第二趟之后调用。
    """
    name = _normalize(model_id)
    vision_hint = any(re.search(p, name) for p in _VISION_HINT_RULES)
    reasoning_hint = any(re.search(p, name) for p in _REASONING_NAME_RULES)
    conversational = category in CONVERSATIONAL_CATEGORIES
    return {
        "vision": category is ModelCategory.VISION or (conversational and vision_hint),
        "reasoning": conversational
        and (reasoning_hint or tier is ModelTier.LATEST),
        "tools": conversational and tier is not ModelTier.LEGACY,
        "fim": is_fim_model(model_id),
    }


# ---------------------------------------------------------------------------
# 精选白名单(代次关键词,不是具体 id —— 新 provider 接入自动覆盖)
# 命中即 latest。维护原则:厂商发布新代次时追加一行,旧代次不必立即删除
# (代次比较规则会自动把更老的版本压到 legacy)。
# ---------------------------------------------------------------------------

CURATED_LATEST: tuple[str, ...] = (
    # Anthropic
    r"claude-opus-5|claude-sonnet-5|claude-haiku-5",
    r"claude-opus-4-[6-9]|claude-sonnet-4-[6-9]|claude-haiku-4-[5-9]",
    # OpenAI(`o[1-9]` 必须加左边界,否则 `solar-pro4` 的 "o4" 会误命中)
    r"gpt-5|gpt-6|(?:^|[-/_.])o[1-9](?:-mini|-preview)?$",
    # Google
    r"gemini-3|gemini-4",
    # 智谱 GLM
    r"glm-5|glm-6",
    # DeepSeek
    r"deepseek-v4|deepseek-v5|deepseek-r2",
    # Moonshot Kimi
    r"kimi-k3|kimi-k4",
    # xAI Grok
    r"grok-4|grok-5",
    # 阿里 Qwen
    r"qwen3\.[5-9]|qwen4",
    # Meta Llama
    r"llama-4|llama-5",
    # 阶跃 StepFun
    r"step-3|step-4",
    # MiniMax
    r"minimax-m[2-9]",
    # 字节 Seed / 豆包
    r"seed-2|seed-3|doubao-2|doubao-3",
    # 小米 MiMo(官方 /v1/models 返回裸名 mimo-v2.5 等,无 vendor 前缀)
    r"mimo-v2\.[5-9]|mimo-v[3-9]",
    # 腾讯混元
    r"hunyuan-hy3|hunyuan-turbo|hunyuan-.*-2026",
    # 百度文心
    r"ernie-5|ernie-4\.5",
    # 其他国产新代次
    r"ling-3|ling-4",
    # `-latest` 别名族:永远指向厂商当前最新版
    # (openrouter 用 `~vendor/xxx-latest`,Google/Mistral 直接用 `xxx-latest`)。
    # 落入 latest 后仍要过第二趟同系列版本比较,故 `gemini-2.5-...-audio-latest`
    # 这类老代次别名会被自动压下去。
    r"-latest$",
)

#: 零白名单厂商兜底命中的 classify_reason —— 独立可断言,便于前端/运维解释
#: "这家厂商一个白名单条目都没有,为什么模型出现在默认列表里"。
PROVIDER_TOP_GEN_REASON = "provider-top-generation (no curated match)"

#: 第一趟"什么都没判出来"的 reason 前缀:兜底只在这种模型里选,于是价格变体 /
#: 日期快照 / 实验版 / 预览版 / 废弃标记 / 超时间窗 / 非对话用途(各自有独立 reason)
#: 与 `preset:` 手工档位**天然**不可能被抬成 latest,无需在此重复列一份豁免清单。
_UNCLASSIFIED_REASON = "unclassified-default"

#: 第一趟 curated 白名单命中的 reason —— 兜底的触发判据(厂商内一条都没有才兜底)
_CURATED_REASON = "curated-latest"

# ---------------------------------------------------------------------------
# 变体标记
# ---------------------------------------------------------------------------

# 价格/渠道变体:`:free` `:batch` 冒号式,以及 `-free` 后缀式(opencode_zen 用后者)
_RE_PRICING_VARIANT = re.compile(
    r":(free|batch|nitro|floor|extended|online)$|-(free|batch)$", re.I
)
# 日期快照:`-preview-09-2025` / `-10-2025` / `-0813` / `-20260420` / `-02-23`
_RE_SNAPSHOT = re.compile(
    r"-(?:preview-)?\d{2}-\d{4}$"  # -preview-09-2025 / -10-2025
    r"|-\d{8}$"  # -20260420
    r"|-\d{6}$"  # -202604
    r"|-\d{4}$"  # -0813
    r"|-\d{2}-\d{2}$",  # -02-23
    re.I,
)
_RE_EXPERIMENTAL = re.compile(r"(?:^|-)exp(?:$|-)|\bexperimental\b", re.I)
_RE_PREVIEW = re.compile(r"(?:^|-)preview(?:$|-)", re.I)
_RE_LATEST_ALIAS = re.compile(r"-latest$", re.I)
_RE_DEPRECATED = re.compile(r"deprecated|legacy|old-model|do-not-use", re.I)

#: 版本修饰词(不参与代次比较,只影响同版本内排序)
_VARIANTS = (
    "ultra",
    "opus",
    "max",
    "pro",
    "plus",
    "turbo",
    "sonnet",
    "flash",
    "haiku",
    "thinking",
    "code",
    "coder",
    "instruct",
    "chat",
    "base",
    "lite",
    "mini",
    "nano",
    "air",
    "large",
    "small",
    "medium",
    "tiny",
)

_RE_VERSION = re.compile(r"(?<!\d)(\d{1,2}(?:[.-]\d{1,2}){0,2})(?!\d)")
#: 参数量尾巴:`-32b-instruct` / `.4t-a95b` / `-16e` 这类(见 _extract_family_and_version)
#: 用法:把 version 末段与 tail 拼起来验证是否构成完整参数量(如 "2" + ".4t-a95b" → "2.4t")
_RE_PARAM_SCALE_JOIN = re.compile(r"^\d+(?:\.\d+)?[bkmtae](?:[-_]|$)", re.I)


# ---------------------------------------------------------------------------
# 数据结构
# ---------------------------------------------------------------------------


@dataclass(frozen=True)
class ModelClassification:
    """单模型分类结果。"""

    category: ModelCategory
    tier: ModelTier
    family: str
    generation: str | None
    reason: str

    def as_dict(self) -> dict[str, Any]:
        return {
            "category": self.category.value,
            "model_tier": self.tier.value,
            "family": self.family,
            "generation": self.generation,
            "classify_reason": self.reason,
        }


# ---------------------------------------------------------------------------
# 内部工具
# ---------------------------------------------------------------------------


def _normalize(model_id: str) -> str:
    """归一化模型名:去 openrouter 的 `~` 前缀、取路径最后一段、转小写。

    `~z-ai/glm-5.3-flash` → `glm-5.3-flash`
    `@cf/baai/bge-m3`     → `bge-m3`
    `deepseek-ai/DeepSeek-V4-Pro` → `deepseek-v4-pro`
    """
    name = (model_id or "").strip()
    if not name:
        return ""
    name = name.lstrip("~@")
    # 分段:cloudflare 的 `@cf/vendor/model` 剥掉 @cf 后仍有两段
    parts = [p for p in name.split("/") if p]
    if parts and parts[0].lower() in ("cf", "hf", "models"):
        parts = parts[1:]
    # 取最后一段作为模型名(第一段通常是厂商命名空间)
    return (parts[-1] if parts else name).lower()


def _strip_variant_tokens(name: str) -> str:
    """去掉 pricing 变体 / 快照 / 预览 / latest 别名后缀,得到"主干名"。"""
    out = _RE_PRICING_VARIANT.sub("", name)
    out = _RE_SNAPSHOT.sub("", out)
    out = _RE_PREVIEW.sub("", out)
    out = _RE_LATEST_ALIAS.sub("", out)
    return out.strip("-_")


def _extract_family_and_version(name: str) -> tuple[str, str | None]:
    """从主干名提取 (family, version)。

    `deepseek-v4-pro` → ("deepseek-v", "4")
    `claude-opus-4-6`  → ("claude-opus", "4-6")
    `gemini-3.1-flash` → ("gemini", "3.1")
    `kimi-k3`          → ("kimi-k", "3")
    `yi-large`         → ("yi-large", None)

    **参数量后缀必须剥离**(2026-08-29 bugfix):`qwen3-32b` 里的 `32b` 是参数量
    而非版本号,若不剥离会得到 version="3-32",导致整组 qwen 的"最高版本"被
    算成 3.32,把真正的 `qwen3.8` 判成过时。同理 `gemma-3-12b-it` → 3、
    `llama-4-maverick-17b-128e-instruct` → 4、`qwen3.8-2.4t-a95b` → 3.8。
    判据:版本号匹配之后紧跟 `b`/`m`/`k`/`t`(参数量单位)时,丢弃最后一段。
    """
    m = _RE_VERSION.search(name)
    if not m:
        return (name.strip("-_") or name, None)
    version = m.group(1)
    # 纯参数量型号没有版本号:`qwen-14b-chat` / `qwen-72b-chat` 里 `14`/`72`
    # 紧跟着单位字母 b,是模型体积不是第 14 / 72 代。不拦的话 qwen 家族最高
    # 版本会被算成 72,整族真正的 3.8 全被判成旧代(2026-12-06 实测触发)。
    if len(re.split(r"[.-]", version)) == 1 and name[m.end() : m.end() + 1].lower() in ("b", "m", "k", "t"):
        return (name.strip("-_") or name, None)
    head = name[: m.start()].strip("-_")
    if not head:
        # 数字在最前面(如 `3.5-sonnet`),用整段当 family
        return (name.strip("-_"), version)

    # 参数量后缀,两种情况:
    #   ① 参数量数字被 version 吃掉 → tail 以单位字母开头:
    #      `qwen3-32b` → version="3-32" + tail="b-instruct"  → 丢末段 → "3"
    #      `gemma-3-12b-it` → "3-12" + "b-it"                → "3"
    #   ② 参数量横跨 version 末段与 tail(只吃掉一半):
    #      `qwen3.8-2.4t-a95b` → "3.8-2" + ".4t-a95b"        → 丢末段 → "3.8"
    #   ③ 参数量完整落在 tail 里 → **不能动 version**,否则会把次版本号误删:
    #      `qwen3.5-397b-a17b` → "3.5" + "-397b-a17b"        → 保持 "3.5"
    #       (曾误判:末段 "5" 被当成参数量丢掉 → 3.5 退化成 3)
    tail = name[m.end() :]
    parts = re.split(r"[.-]", version)
    if len(parts) > 1:
        if tail and tail[0] in ("b", "m", "k", "t") or _RE_PARAM_SCALE_JOIN.match(f"{parts[-1]}{tail}"):
            # 版本号最多两段(major.minor),多出来的段一定属于参数量。
            # 反例(2026-12-06 实测触发):`qwen3.8-2.4t-a95b` → parts [3,8,2,4],
            # 只丢末段得到 "3.8.2",凭空造出第 3 代 —— 真正的 qwen3.8 全族被
            # 判成旧代,连带 qwen3.8-27b 这类能调通的档从目录里消失。
            version = ".".join(parts[:2]) if len(parts) > 2 else ".".join(parts[:-1])
    # 紧凑版本写法归一(2026-11-21 立):Cursor 上游把 deepseek-v4.1 挂成
    # `deepseek-v41-flash`,`_RE_VERSION` 抓到 "41" 后按字面比较就成了第 41 代 ——
    # 第二趟把同一家族里所有 4.x(含真正的 v4.1)判成 "旧代",实测导致
    # 4.1 / 4-pro 全族在选择器里消失(用户侧表现成"最新版被筛掉")。
    # 只在家族名以 `v` 结尾且版本是两位以上纯数字时还原成 `4.1`;
    # 单位数(`deepseek-v4`)与带点号(`deepseek-v4.1`)写法不受影响。
    if version.isdigit() and len(version) >= 2 and head.lower().endswith("v"):
        version = f"{version[0]}.{version[1:]}"
    # 产品线独立成族(2026-12-06 立):编码线(codex / code / coder)有独立的
    # 版本节奏,拿去和对话主线比代次会把仍在服役的编码档误判成旧代。
    # 实测误伤:gpt-5.1-codex 被 gpt 6.x 压成 legacy、kimi-k2.7-code 被 kimi-k3
    # 压掉 —— 两者在 Codex 里都实测可调通。
    # `-max` 不分:**它一直是 `_VARIANTS` 里的档位修饰词**(qwen-max / qwen3.8-max
    # 属同一支),分族会改写既有口径,而且未观察到 max 线被误退。
    line = (tail.lstrip("-").split("-")[0] or "").lower()
    if line == "codex":
        head = f"{head}-codex"
    elif line in ("code", "coder"):
        head = f"{head}-code"
    return (head, version)


def _is_grok_family(family: str | None) -> bool:
    """xAI 把 grok-4.20 写成 4.2 代。这条俗称只属于 grok,不能套到别的厂商。"""
    fam = (family or "").strip().lower()
    return fam == "grok" or fam.startswith("grok-")


def _version_tuple(version: str | None, family: str | None = None) -> tuple[int, ...]:
    """版本号 → 可比较元组。`4-6` → (4, 6);`3.1` → (3, 1);None → ()

    2026-10-29:xAI 用 `grok-4.20` 表示 4.2 代(4.20-beta 发布于 2026-03,其后
    4.3 / 4.5 / 4.6 / 4.7 逐代推进),按字面比较会得出「4.20 > 4.7」,把最新的
    4.7 旗舰压进前端「历史模型」折叠区。两位且以 0 结尾的小版本段按 ÷10 归一
    (20 归 2)。**只在 family 是 grok 时生效** —— 标准 semver 的 4.10 / 3.30
    按字面比较,折成 4.1 / 3.3 会把更新的次版本判成 legacy。
    """
    if not version:
        return ()
    grok_minor = _is_grok_family(family)
    parts: list[int] = []
    for p in re.split(r"[.-]", version):
        if not p.isdigit():
            continue
        n = int(p)
        if grok_minor and len(p) == 2 and n >= 10 and n % 10 == 0:
            n //= 10
        parts.append(n)
    return tuple(parts)


def _version_sort_key(version: tuple[int, ...]) -> tuple[int, int, int]:
    """版本元组归一化到 3 位再比较,避免 (4, 8) 因"位数多"被误判大于 (5,)。

    claude-opus-4-8 → (4, 8, 0);claude-opus-5 → (5, 0, 0) → 5 > 4.8,opus-5 是更新代次。
    """
    return (
        version[0] if len(version) > 0 else 0,
        version[1] if len(version) > 1 else 0,
        version[2] if len(version) > 2 else 0,
    )


def generation_window(
    generations: Iterable[str | None],
    family: str | None = None,
) -> tuple[tuple[int, int, int], ...]:
    """返回该家族保留的最多两个版本(降序的排序键)。

    "最新 + 前一小代"的唯一判据(2026-12-03 机主定档)。去重后按
    ``_version_sort_key`` 降序取前 ``FRONTIER_KEEP_GENERATIONS`` 个。
    只有一个版本时返回单元素;无法解析的版本直接跳过。
    """
    keys = {
        _version_sort_key(_version_tuple(g, family))
        for g in generations
        if g and _version_tuple(g, family)
    }
    return tuple(sorted(keys, reverse=True)[:FRONTIER_KEEP_GENERATIONS])


def _parse_release_date(value: Any) -> datetime | None:
    """解析 release_date(支持 datetime / ISO 字符串)。空串视为缺失。

    脏数据防护(2026-08-29):DB 里 nvidia_nim 部分行的 release_date 是
    `1993-04-26`(时间戳回绕/占位值),若照常参与判断会把 kimi-k3 这类
    全新模型误判成 legacy。早于 2020 年的一律视为"缺失"。
    """
    if value is None or value == "":
        return None
    if isinstance(value, datetime):
        dt = value if value.tzinfo else value.replace(tzinfo=UTC)
    elif isinstance(value, str):
        text = value.strip().replace("Z", "+00:00")
        if not text:
            return None
        try:
            dt = datetime.fromisoformat(text)
        except ValueError:
            return None
        if dt.tzinfo is None:
            dt = dt.replace(tzinfo=UTC)
    else:
        return None
    if dt.year < 2020:
        return None
    return dt


def _classify_category(name: str, raw_id: str) -> tuple[ModelCategory, str]:
    """用途分类(顺序敏感)。返回 (category, 命中规则)。"""
    haystack = f"{raw_id} {name}".lower()
    for category, pattern in _CATEGORY_RULES:
        m = re.search(pattern, haystack)
        if m:
            return (category, f"{category.value}:{m.group(0)}")
    return (ModelCategory.CHAT, "chat:default")


def is_fim_model(model_id: str) -> bool:
    """该模型是否适合做 FIM 补全(纯函数,无 I/O)。

    对 `raw_id` 与归一化后的 `name` 分别匹配:部分 provider 的 raw_id 带命名空间
    (如 `~mistralai/codestral-latest`),取路径最后一段后才命中 `codestral`。
    """
    raw = (model_id or "").strip().lower()
    if not raw:
        return False
    targets = (raw, _normalize(raw))
    return any(re.search(p, t) for p in _FIM_MODEL_RULES for t in targets)


def pick_fim_model(
    models: list[dict[str, Any]] | None, requested: str | None = None
) -> str | None:
    """「补全专用档位」选型(纯函数,无 I/O,不抛异常)。

    优先级(2026-09-13 P1-9):
    1. `requested` 有值且归一化后不是 `"auto"` → 原样返回(用户显式指定优先)
    2. 否则按 **列表原顺序** 返回第一个 `fim is True` 的模型 `id`
    3. 没有命中 / `models` 为空或 None → `None`(调用方回退 `auto`)

    防御:元素为 None / 非 dict / 缺 `id` / `id` 非字符串 / `fim` 非严格布尔 True
    一律跳过,绝不抛异常。
    """
    if isinstance(requested, str) and requested.strip() and requested.strip().lower() != "auto":
        return requested
    if not models:
        return None
    for m in models:
        if not isinstance(m, dict):
            continue
        if m.get("fim") is not True:
            continue
        model_id = m.get("id")
        if isinstance(model_id, str) and model_id.strip():
            return model_id
    return None


def _is_curated(name: str, raw_id: str) -> bool:
    """是否命中精选白名单。

    对 raw_id 与归一化 name **分别**匹配(而非拼成一个字符串):
    白名单里有锚定 `^` / `$` 的规则(如 openrouter 的 `~vendor/xxx-latest` 别名),
    拼接后 `~anthropic/claude-opus-latest|claude-opus-latest` 的 `$` 会失配。
    """
    for target in (raw_id.lower(), name.lower()):
        if any(re.search(p, target) for p in CURATED_LATEST):
            return True
    return False


# ---------------------------------------------------------------------------
# 主入口
# ---------------------------------------------------------------------------


def classify_model(
    model_id: str,
    provider: str = "",
    release_date: Any = None,
    tags: Iterable[str] | None = None,
    now: datetime | None = None,
) -> ModelClassification:
    """对单个模型分类(纯函数,无 I/O)。

    注意:代次比较需要全量上下文,这里的 tier 只做"单模型可判定"的部分
    (白名单 / 时间窗 / 变体标记 / 非对话用途)。同系列版本比较由
    `annotate_models()` 在全量上二次回填。
    """
    raw = (model_id or "").strip()
    name = _normalize(raw)
    trunk = _strip_variant_tokens(name)
    family, generation = _extract_family_and_version(trunk)
    category, cat_reason = _classify_category(name, raw)

    tag_set = {str(t).lower() for t in (tags or ())}
    if not tag_set:
        # DB tags 缺失时按名字补一个兜底判断(不影响主分类,仅作参考)
        if "embedding" in name:
            tag_set.add("embedding")

    provider_code = (provider or "").lower()

    # 1. 流水线中间件 → 直接 legacy(选了也产不出可读回复)。
    #    模态模型(图像/视频/语音/OCR)自 2026-11-20 起**不再**在这里被压死,
    #    继续走后续白名单/版本比较,与对话模型同一套代次口径。
    if category in MIDDLEWARE_CATEGORIES:
        return ModelClassification(
            category=category,
            tier=ModelTier.LEGACY,
            family=family,
            generation=generation,
            reason=f"middleware ({cat_reason})",
        )

    # 2. 显式废弃标记
    if _RE_DEPRECATED.search(raw):
        return ModelClassification(
            category=category,
            tier=ModelTier.LEGACY,
            family=family,
            generation=generation,
            reason="deprecated-marker",
        )

    # 3. 发布时间窗(模态模型不适用:图像/视频/语音换代周期远长于对话模型,
    #    用 365 天窗会把仍在服役的整类模态模型全部压死,旧代交给第二趟版本比较)
    released = _parse_release_date(release_date)
    if released is not None and category not in MODALITY_CATEGORIES:
        now_dt = now or datetime.now(UTC)
        if released < now_dt - timedelta(days=LEGACY_RELEASE_DAYS):
            return ModelClassification(
                category=category,
                tier=ModelTier.LEGACY,
                family=family,
                generation=generation,
                reason=f"released >{LEGACY_RELEASE_DAYS}d ago ({released.date()})",
            )

    # 4. 日期快照 / 价格变体 → standard(能用,但不是"最新最强")。
    #    必须先于白名单判,否则 `deepseek-v4-pro-0813:batch` 这类会被误判成 latest。
    if _RE_PRICING_VARIANT.search(raw.lower()) or _RE_SNAPSHOT.search(name):
        return ModelClassification(
            category=category,
            tier=ModelTier.STANDARD,
            family=family,
            generation=generation,
            reason="pricing-or-snapshot-variant",
        )

    # 5. 实验版 / 废弃预览版(`-exp` 明确不是稳定版,优先于白名单判)
    if _RE_EXPERIMENTAL.search(name):
        return ModelClassification(
            category=category,
            tier=ModelTier.STANDARD,
            family=family,
            generation=generation,
            reason="experimental",
        )

    # 6. 精选白名单 → **候选** latest(仍要过第二趟同系列版本比较,见 annotate_models)
    if _is_curated(name, raw):
        return ModelClassification(
            category=category,
            tier=ModelTier.LATEST,
            family=family,
            generation=generation,
            reason=_CURATED_REASON,
        )

    # 7. 预览版 → standard
    if _RE_PREVIEW.search(name):
        return ModelClassification(
            category=category,
            tier=ModelTier.STANDARD,
            family=family,
            generation=generation,
            reason="preview",
        )

    # 8. 其余 → standard(等全量代次比较再定)
    return ModelClassification(
        category=category,
        tier=ModelTier.STANDARD,
        family=family,
        generation=generation,
        reason=f"{_UNCLASSIFIED_REASON} (provider={provider_code})",
    )


def _seed_constant_release_date_providers(models: list[dict[str, Any]]) -> set[str]:
    """整厂共用同一个 release_date 的厂商(≥2 行同值)——那是灌种子数据时的常量,不是真实发布日期。

    不忽略它就会把该厂所有模型一律判成"发布超 365 天 → legacy":实测 agnes 全厂
    `2021-07-20T10:40:00Z`,导致它是当前**唯一免充值可用**的通道却整家在默认列表里不可见。
    """
    dates: dict[str, set[str]] = {}
    counts: dict[str, int] = {}
    for m in models:
        provider = str(m.get("provider") or "").strip().lower()
        raw = m.get("release_date")
        if not provider or raw in (None, ""):
            continue
        dates.setdefault(provider, set()).add(str(raw))
        counts[provider] = counts.get(provider, 0) + 1
    return {p for p, ds in dates.items() if len(ds) == 1 and counts[p] >= 2}


def _promote_unlisted_providers(
    models: list[dict[str, Any]],
    classifications: list[ModelClassification],
) -> None:
    """零白名单厂商兜底:把"本次批次内一条 CURATED_LATEST 都没命中"的厂商里
    最高代次的 chat 模型抬为 latest(原地改 models,不返回)。

    判定顺序:
    1. 按 provider 分桶,任一模型第一趟命中 curated → **整厂跳过**(行为与改动前完全一致,
       否则等于把 qwen / openrouter 的老代次重新放回默认列表)。
    2. 候选 = chat 用途 且 第一趟 reason 仍是 `_UNCLASSIFIED_REASON`
       (价格/`:batch` 变体、日期快照、experimental、preview、deprecated、超
       `LEGACY_RELEASE_DAYS` 时间窗、非对话用途、`preset:` 手工档位、以及第二趟被
       判为 older-generation / minor-behind 的,全都带别的 reason → 自动排除)。
    3. 候选里 `_version_tuple` 解析不出版本 → 不抬(无从判断"最高代次",宁缺毋滥)。
    4. 剩余候选按 `_version_sort_key` 取厂商内最高,同高者全部抬为 latest
       (一家厂商的 flash / pro 同代次变体应一起可见)。
    5. 但候选的 family 若在全批次里已有更高代次被认定为 latest(跨厂商家族知识),则不抬 —
       否则免费镜像站只收录了 llama-3.1 这类老代次时,会把分层要藏的东西放回默认列表。
    """
    buckets: dict[str, list[int]] = {}
    curated_providers: set[str] = set()
    # 跨厂商的家族代次知识:全批次里已被认定 latest 的模型(白名单/别名/第二趟比较)给出
    # 每个 family 的"当前代次"下限。没有它,兜底会按"厂商内最高版本"把 llama-3.1-8b
    # 这类全局老代次抬成 latest —— 因为某家免费厂商只收录了老模型,而这正是分层要藏的东西。
    known_family_top: dict[str, tuple[int, int, int]] = {}
    for idx, cls in enumerate(classifications):
        # 空 provider 无法归属厂商,跨厂商比较没有意义 → 不参与兜底
        provider = str(models[idx].get("provider") or "").strip().lower()
        if not provider:
            continue
        buckets.setdefault(provider, []).append(idx)
        if cls.reason == _CURATED_REASON:
            curated_providers.add(provider)
        if str(models[idx].get("model_tier") or "") != ModelTier.LATEST.value:
            continue
        fam = str(cls.family or "").strip().lower()
        ver = _version_tuple(cls.generation, cls.family)
        if not fam or not ver:
            continue
        known_key = _version_sort_key(ver)
        if known_family_top.get(fam) is None or known_key > known_family_top[fam]:
            known_family_top[fam] = known_key

    for provider, idxs in buckets.items():
        if provider in curated_providers:
            continue
        candidates: list[tuple[tuple[int, int, int], int]] = []
        for idx in idxs:
            cls = classifications[idx]
            if cls.category is not ModelCategory.CHAT:
                continue
            reason = str(models[idx].get("classify_reason") or "")
            if not reason.startswith(_UNCLASSIFIED_REASON):
                continue
            ver = _version_tuple(cls.generation, cls.family)
            if not ver:
                continue
            key = _version_sort_key(ver)
            fam = str(cls.family or "").strip().lower()
            known = known_family_top.get(fam)
            if known is not None and key < known:
                continue
            candidates.append((key, idx))
        if not candidates:
            continue
        top_key = max(key for key, _ in candidates)
        for key, idx in candidates:
            if key != top_key:
                continue
            models[idx]["model_tier"] = ModelTier.LATEST.value
            models[idx]["classify_reason"] = PROVIDER_TOP_GEN_REASON


def annotate_models(
    models: list[dict[str, Any]],
    now: datetime | None = None,
) -> list[dict[str, Any]]:
    """批量分类:给每个模型 dict 原地附加 category / model_tier / family 字段。

    三趟处理:
    - 第一趟:单模型分类(用途 + 白名单 + 时间窗 + 变体)
    - 第二趟:按 family 分组做**代次比较** —— 同系列里主版本低于最高的压到 legacy,
      同主版本低次版本的压到 standard。这样新模型上线时旧代次自动降级,无需改白名单。
      第二趟之后插一记**零 curated 厂商兜底**(`_promote_unlisted_providers`):
      一条白名单都没命中的厂商,把其最高代次 chat 模型抬回 latest。
    - 第三趟:语义能力派生(2026-09-19 D23)—— 附加 `capabilities` 四布尔
      (vision/reasoning/tools/fim),必须在代次比较之后(依赖终态 model_tier);
      模型条目显式 `capabilities` 预设(同键布尔)优先于名字派生。

    **预设档位优先(仅第一趟)**:若模型 dict 里已带 `model_tier`(如
    `default_models.json` 手工标注的兜底主力模型),第一趟保留预设值、不被分类
    引擎覆盖;但第二趟同族代次比较(2026-12-03"最新 + 前一小代")仍然生效 ——
    同族更老代次的 preset latest 会被压成 standard/legacy。方向只许更严:
    手工 legacy 可以往下压,preset latest 抬不回代次窗口之外(否则代次档位失灵)。

    返回同一 list(原地修改),便于链式调用。
    """
    if not models:
        return models

    classifications: list[ModelClassification] = []
    seed_date_providers = _seed_constant_release_date_providers(models)
    for m in models:
        model_id = str(m.get("id") or m.get("model") or "")
        provider = str(m.get("provider") or "")
        cls = classify_model(
            model_id,
            provider=provider,
            release_date=None if provider.strip().lower() in seed_date_providers else m.get("release_date"),
            tags=m.get("tags"),
            now=now,
        )
        classifications.append(cls)
        preset_tier = m.get("model_tier")
        patch = cls.as_dict()
        if preset_tier in {t.value for t in ModelTier}:
            patch["model_tier"] = preset_tier
            patch["classify_reason"] = f"preset:{preset_tier}"
        # FIM 补全档位(与 category/tier 正交)
        patch["fim"] = is_fim_model(model_id)
        m.update(patch)

    # ---- 第二趟:同系列代次比较(2026-12-03 机主定档:最新 + 前一小代) ----
    # 只按"不同版本"取前二:最高版本 → latest,第二版本 → standard,
    # 第三及更早 → legacy。这样同主版本的所有小版本不再全量保留
    # (glm-5.0/5.2/5.3 并存时只留 5.3/5.2),也不再"上一主代整代消失"
    # (gemini-4.0 出现后 gemini-3.8 作为前一小代保留、3.5 及更早退役)。
    by_family: dict[str, list[int]] = {}
    for idx, cls in enumerate(classifications):
        # 对话类与模态模型同一套代次口径;中间件已在第一趟判 legacy
        if cls.category not in FAMILY_COMPARABLE_CATEGORIES:
            continue
        if not cls.generation:
            continue
        provider = str(models[idx].get("provider") or "").strip().lower()
        if provider in FAMILY_COMPARISON_EXEMPT_PROVIDERS:
            continue
        by_family.setdefault(cls.family, []).append(idx)

    for _family, idxs in by_family.items():
        if len(idxs) < 2:
            continue
        window = generation_window(
            [classifications[i].generation for i in idxs], _family
        )
        if len(window) < 2:
            continue
        top_key, prev_key = window[0], window[1]
        for i in idxs:
            cls = classifications[i]
            model = models[i]
            ver = _version_tuple(cls.generation, cls.family)
            if not ver:
                continue
            ver_key = _version_sort_key(ver)
            preset_tier = str(model.get("model_tier") or "")
            if ver_key < prev_key:
                # 比"前一小代"还老 → 历史档
                model["model_tier"] = ModelTier.LEGACY.value
                model["classify_reason"] = (
                    f"older-generation ({cls.family} {cls.generation} < "
                    f"{'.'.join(map(str, prev_key))})"
                )
            elif ver_key < top_key:
                # 前一小代:保留展示;手工 legacy 仍按更严的意图隐藏
                if preset_tier == ModelTier.LEGACY.value and str(
                    model.get("classify_reason") or ""
                ).startswith("preset:"):
                    model["model_tier"] = ModelTier.LEGACY.value
                else:
                    model["model_tier"] = ModelTier.STANDARD.value
                    model["classify_reason"] = (
                        f"previous-generation ({cls.family} {cls.generation})"
                    )
            else:
                # 最新一代:保留第一趟/白名单/厂商兜底给出的档位;
                # 只有手工 legacy 可以把它压下去(更严不更松)。
                if preset_tier == ModelTier.LEGACY.value and str(
                    model.get("classify_reason") or ""
                ).startswith("preset:"):
                    model["model_tier"] = ModelTier.LEGACY.value

    # ---- 第二点四趟:免费旗舰救回(2026-10-21 立)----
    # 第一趟把 `:free` 价格变体一律压成 standard(初衷:防 `deepseek-v4-pro-0813:batch`
    # 这类变体混进 latest),但顺手把"厂商当前最高代次的免费变体"也压死了 ——
    # minimax-m3.1-flash:free 是 MiniMax 最新代次,却因后缀 :free 永远沉在折叠区,
    # 用户侧表现成"没接入"。救回条件四条同时满足,缺一不可:
    #   ① 第一趟死因就是 pricing-or-snapshot-variant(不是别的原因压成 standard);
    #   ② raw 里带 `:free` —— 只救免费变体;`:batch` / 日期快照仍按 standard 处理;
    #   ③ 同 family 内它就是最高代次(老代次已在第二趟压掉,不会借尸还魂);
    #   ④ 命中 CURATED_LATEST —— 该代次是人认的"厂商当前新代次",不是变体在装新。
    for _family, idxs in by_family.items():
        max_key = max(
            _version_sort_key(
                _version_tuple(classifications[i].generation, classifications[i].family)
            )
            for i in idxs
        )
        for i in idxs:
            model = models[i]
            if model.get("classify_reason") != "pricing-or-snapshot-variant":
                continue
            if str(model.get("classify_reason") or "").startswith("preset:"):
                continue
            raw_id = str(model.get("id") or model.get("model") or "")
            if ":free" not in raw_id.lower():
                continue
            if (
                _version_sort_key(
                    _version_tuple(classifications[i].generation, classifications[i].family)
                )
                != max_key
            ):
                continue
            if not _is_curated(_normalize(raw_id), raw_id):
                continue
            model["model_tier"] = ModelTier.LATEST.value
            model["classify_reason"] = "curated-latest-free-variant"

    # ---- 第二点五趟:零 curated 厂商的最高代次兜底(必须在代次比较之后)----
    # 放在第二趟之后,才能复用"同系列旧版本已被压成 legacy/minor-behind"的结果:
    # 兜底只抬厂商内的最高代次,老代次的 reason 已被第二趟改掉,天然不会再被抬起来。
    _promote_unlisted_providers(models, classifications)

    # ---- 第三趟:语义能力派生(2026-09-19 D23,对齐四竞品模型能力矩阵) ----
    # 必须在代次比较之后:reasoning/tools 依赖**终态** model_tier(旧代次会被压成 legacy)。
    for m in models:
        model_id = str(m.get("id") or m.get("model") or "")
        try:
            cat = ModelCategory(str(m.get("category") or ModelCategory.CHAT.value))
            tier = ModelTier(str(m.get("model_tier") or ModelTier.STANDARD.value))
        except ValueError:
            cat, tier = ModelCategory.CHAT, ModelTier.STANDARD
        caps = derive_capabilities(model_id, category=cat, tier=tier)
        # 显式预设覆盖:default_models.json / DB metadata 中同键布尔优先于名字派生
        preset_caps = m.get("capabilities")
        if isinstance(preset_caps, dict):
            for key, val in preset_caps.items():
                if key in _CAPABILITY_KEYS and isinstance(val, bool):
                    caps[key] = val
        m["capabilities"] = caps
        # 第四趟(2026-11-21):该模型**上游声明**的推理档位子集。取不到就**不写这个键**
        # (前端按"未声明"呈现通用档位),写空集才表示"明确不支持" —— 两种含义不能混。
        efforts = derive_reasoning_efforts(m)
        if efforts is not None:
            m["reasoning_efforts"] = efforts
        else:
            m.pop("reasoning_efforts", None)

    return models
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
