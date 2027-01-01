# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 商用须遵守 LICENSE（源码开放；生产使用与对外服务需商业授权）。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""目录展示策略:只给用户前沿模型(2026-11-12 立,2026-12-03 收口两代制)。

口径(与机主确认):
- 同一家族只保留**最新 + 前一小代**两个不同版本;第 3 个及更早版本一律 legacy
  (目录摘除、选择器不展示、库内自动退役)。同版本的变体(flash/pro/小参数/免费档)
  按代际判断,不按参数量砍(lfm-3-1.7b、gpt-oss:20b 这类虽然小,但属当前代,继续展示)。
- 不用启发式版本比较:grok-4.20 与 grok-4.3、hy3-x 与 hy4-preview 这种 marketing
  版本号混排,自动比较必然误判。grok 的 4.20 已由 model_catalog 按 4.2 归一;
  其余无法解析的版本不进比例比较,全部走显式清单。**清单里没有的新模型一律显示**。
- 显式清单是"人工加严"的最后一道:只收版本引擎判不出/需要点名下架的旧档
   以及仓库里明确过时的 llama3.3。清单与自动两代制冲突时,以更严(隐藏)为准。
- MODEL_CATALOG_HIDE_LEGACY=0 可整体关掉(排障/对比用),默认开启。
"""

from __future__ import annotations

import os
from typing import Any

from .model_catalog import MODALITY_CATEGORIES

#: 模态用途的字符串值集合(与 model_catalog.MODALITY_CATEGORIES 同源,禁另写一份)
_MODALITY_CATEGORY_VALUES = frozenset(c.value for c in MODALITY_CATEGORIES)

# 历史模型清单(2026-11-12 目录快照;2026-12-03 起与两代制对齐)。
# 保留:workbuddy/kimi-k2.8-preview、kimi-k3-1;glm-5.2、glm-5.3(+flash/5v-turbo);
#      deepseek-v4-flash/pro、v4.1-flash;minimax-m3、m3.1-flash;
#      agnes-3.0-flash 与 2.5(前一小代);agnes-image-2.5 与 2.1(前一小代);
#      openrouter/liquid/lfm-3-1.7b;grok-4.6、4.7(4.3/4.5 由两代引擎裁决)。
LEGACY_MODEL_IDS = frozenset(
    {
        # Kimi:2.5/2.6/2.7 与初代 thinking 均被 k2.8-preview、k3-1 取代
        "workbuddy/kimi-k2-thinking",
        "workbuddy/kimi-k2.5",
        "workbuddy/kimi-k2.6",
        "workbuddy/kimi-k2.7",
        # GLM:4.x 与 5.0/5.1 已被 5.2/5.3 取代(5.3-flash、5v-turbo 属当前代)
        "workbuddy/glm-4.6",
        "workbuddy/glm-4.6v",
        "workbuddy/glm-4.7",
        "workbuddy/glm-5.0",
        "workbuddy/glm-5.1",
        # DeepSeek:保留 v4 与 v4.1,v3-2 属上一代
        "workbuddy/deepseek-v3-2-volc",
        # DeepSeek 无版本号的老别名(2026-11-21 机主点名:这两个也都是历史模型):
        # 目录里没有 release_date、也没有同系列更高代次可比较,版本引擎判不出旧,
        # 但 `deepseek-chat` / `deepseek-flash` 就是 V3 代别名,`deepseek-ai/deepseek-r1*`
        # 是 R1 代蒸馏/原版。全部按显式清单摘除(选择器与模型目录同一份裁决)。
        "deepseek-chat",
        "deepseek-flash",
        "deepseek-ai/deepseek-r1",
        "deepseek-ai/deepseek-r1-0528-qwen3-8b",
        # MiniMax:m3/m3.1 已取代 m2.5
        "workbuddy/minimax-m2.5",
        # Agnes 对话:2.5 是 3.0 的前一小代,按两代制保留(2026-12-03 从清单移除)
        # Agnes 图像:2.1 是 2.5 的前一小代,按两代制保留(2026-12-03 从清单移除);
        #             2.0 属更早代,继续点名下架
        "agnes/agnes-image-2.0-flash",
        # Liquid:lfm-3 已取代 lfm-2.5
        "openrouter/liquid/lfm-2.5-2.6b:free",
        # Grok:4.3 / 4.5 是否算前一小代交由两代引擎裁决(2026-12-03 从清单移除);
        #      仅保留版本序无法解析备注用的 4.20 不在清单内
        # Llama 3.3:上游已到 Llama 4,本地两家只挂了 3.3,属明确过时
        "ollama/llama3.3:70b",
        "lmstudio/llama-3.3-70b",
    }
)


def _hide_enabled() -> bool:
    return os.environ.get("MODEL_CATALOG_HIDE_LEGACY", "1").strip() not in {"0", "false", "False"}


def is_legacy_model(model_id: str) -> bool:
    return (model_id or "").strip() in LEGACY_MODEL_IDS


#: 按 provider 豁免"只留两代"的组(2026-12-14 立)。
#: SwiftAPI(x5m5x)按量套餐是整组买断:李总要求上游账号里实测可用的模型全部
#: 可选,不能被全站"前沿两代"策略按 id 判旧后静默摘掉。豁免只覆盖该上游的
#: 两个 provider,其他厂商的旧代收窄口径不变。
_FRONTIER_EXEMPT_PROVIDERS = frozenset(
    {"swiftapi", "swiftapi_gpt", "swiftapi_foreign", "swiftapi_claude", "swiftapi_image"}
)


def filter_frontier(models: list[dict[str, Any]]) -> list[dict[str, Any]]:
    """只留前沿模型:显式清单 + 两代引擎判的 ``older-generation`` 一律摘除。

    2026-12-03 机主定档:目录本身也只留"最新 + 前一小代",不再把历史档
    留给模型市场/Agent 创建器"按用途看全量"。中间件(embedding/rerank)的
    legacy 是用途标记,不在此处误伤;时间窗判旧但仍是该族最新代的保留。
    2026-12-14 补:``swiftapi`` / ``swiftapi_gpt`` 两组按 provider 豁免代次收窄。
    """
    if not _hide_enabled():
        return models
    kept: list[dict[str, Any]] = []
    for m in models:
        mid = str(m.get("id") or "")
        reason = str(m.get("classify_reason") or "")
        provider = str(m.get("provider") or "")
        if is_legacy_model(mid):
            continue
        if reason.startswith("older-generation") and provider not in _FRONTIER_EXEMPT_PROVIDERS:
            continue
        kept.append(m)
    return kept


#: 选择器挡在门外的用途(2026-11-20 立,2026-11-23 按机主要求扩到"不能调通的一律不展示")。
#: 1. 流水线中间件:embedding / rerank / guard / other,选中后聊天产不出可读回复。
#: 2. 当前没有产品执行通道的模态:tts / asr / ocr。目录里有条目,但聊天发送侧没有
#:    语音合成 / 语音识别 / 文字识别端点,选中只会回"没有可用通道"说明卡。
#: 图像 / 视频 / 视觉继续展示;图像视频还须有真实生成通道(前端 isExecutableMediaModel)。
#: 与 shared `SELECTOR_EXCLUDED_CATEGORIES` 同口径(改动必须同笔对齐)。
_SELECTOR_EXCLUDED_CATEGORIES = frozenset(
    {"embedding", "rerank", "guard", "other", "tts", "asr", "ocr"}
)


def is_hidden_from_selector(model: dict[str, Any]) -> bool:
    """聊天模型选择器是否不展示该模型(2026-11-20 机主定档:取消「历史模型」折叠区)。

    三条并集(任何一条成立即隐藏,不是折叠):
      1. 命中 ``LEGACY_MODEL_IDS`` —— 与 ``/llm/models`` 出口同一份清单裁决;
      2. ``model_tier == "legacy"`` —— 两代制判旧的(最新 + 前一小代之外的版本),
         清单没收但确实旧一代的也一并藏掉;
      3. 用途落在 ``_SELECTOR_EXCLUDED_CATEGORIES`` —— 嵌入/重排/审核类中间件
         不进聊天选择器;语音/OCR 因没有产品执行通道同样不进(2026-11-23 定档);
         图像/视频/视觉继续展示。

    刻意**不改** ``/llm/models`` 目录本身:模型市场、Agent 创建器、图像/视频工具要按用途
    看全量目录,只在"选择器"这一消费面收窄。``MODEL_CATALOG_HIDE_LEGACY=0`` 时整体恢复
    (排障档,与 ``filter_frontier`` 共用开关语义)。
    """
    if not _hide_enabled():
        return False
    if is_legacy_model(str(model.get("id") or "")):
        return True
    if str(model.get("model_tier") or "") == "legacy":
        return True
    return str(model.get("category") or "chat") in _SELECTOR_EXCLUDED_CATEGORIES


def restore_modality_entries(
    originals: list[dict[str, Any]],
    kept: list[dict[str, Any]],
) -> list[dict[str, Any]]:
    """把被"chat 探针"误杀的模态档补回(2026-11-21 立,纯判据,无 IO)。

    病灶:``model_health.filter_available`` 的探针打的是 chat completion,对
    image/video/tts/asr/ocr 模型必然失败,于是把模态档整批判死 —— 生产实测
    ``/llm/models`` 只剩 21 条全 chat,image/video/vision 一条不剩,选择器里
    自然看不到它们。"能不能产出"对媒体模型该由生成通道裁决(POST /image-gen
    对未接通模型回 400 并给可用清单),不该由 chat 探针代判。

    只补**被摘掉的**模态条目(``kept`` 里已有 id 一律不动),因此重复调用幂等;
    非模态条目与"探针判死"的聊天模型行为逐字不变。
    """
    kept_ids = {str(m.get("id") or "") for m in kept}
    restored = list(kept)
    for m in originals:
        mid = str(m.get("id") or "")
        if not mid or mid in kept_ids:
            continue
        if str(m.get("category") or "chat") in _MODALITY_CATEGORY_VALUES:
            restored.append(m)
    return restored


def prepare_runtime_catalog(models: list[dict[str, Any]]) -> list[dict[str, Any]]:
    """对外目录与健康探测共用的唯一目录整理管线。

    顺序固定为「分类标注 → provider 可用性过滤 → 模态条目补回 → 前沿过滤」。
    `/llm/models` 与 `model_health._ensure_catalog` 都必须走这里:此前自举链路
    少了模态补回,启动探测目录只有 144 个聊天模型,30 个 TTS/视频/图像类模型
    被漏在外面,历史遗留的 TTS 429 状态永远等不到复测恢复。
    """
    from .model_availability import model_availability
    from .model_catalog import annotate_models

    annotate_models(models)
    originals = list(models)
    kept = model_availability.get_available_models(originals)
    kept = restore_modality_entries(originals, kept)
    return filter_frontier(kept)
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
