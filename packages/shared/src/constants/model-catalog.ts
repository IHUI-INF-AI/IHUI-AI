// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 模型分类元数据(跨端共享,2026-08-29 立)
 *
 * 背景:ai-service /llm/models 会返回上千个模型,混着历史过时版本、非对话模型
 * (embedding / reranker / TTS / ASR / 图像生成)、preview 快照和 `:free` 价格变体。
 * 后端 `app/services/model_catalog.py` 给每个模型打两个正交维度的标签,各端据此渲染:
 *
 *   1. `category` —— 用途分类(这模型是干什么的)
 *   2. `model_tier` —— 代次档位(latest 默认展示 / standard+legacy 收进"历史模型")
 *
 * 本文件只放**与渲染相关的静态元数据**(展示顺序、是否对话类、i18n key),
 * 判定逻辑一律在后端,前端不做二次猜测 —— 保证 8 端口径一致。
 */

import type {
  ModelCapabilities,
  ModelCapabilityKey,
  ModelUsageCategory,
  ModelTier,
} from '@ihui/types'

// 类型定义下沉在 packages/types(依赖方向 types ← api-client ← shared,
// 放 shared 会让 api-client 循环依赖),此处 re-export 方便各端单点引用。
export type { ModelUsageCategory, ModelTier, ModelCapabilities, ModelCapabilityKey }

/** 后端未返回分类字段时的兜底档位(老后端 / 降级路径一律按"最新"处理,避免列表空掉) */
const DEFAULT_MODEL_TIER: ModelTier = 'latest'
/** 后端未返回用途分类时的兜底 */
const DEFAULT_MODEL_CATEGORY: ModelUsageCategory = 'chat'

interface ModelCategoryMeta {
  /** i18n key(各端在自己的 i18n 包内映射为本地化文案) */
  labelKey: string
  /** 展示排序(升序),对话类永远在前 */
  order: number
  /** 是否对话类:聊天模型选择器默认只展示这些 */
  conversational: boolean
}

/**
 * 用途分类元数据。
 * order 设计:chat(0)/vision(1) 是聊天场景主力,其余专业用途按常见度排在后面。
 */
export const MODEL_CATEGORY_META: Record<ModelUsageCategory, ModelCategoryMeta> = {
  chat: { labelKey: 'modelCategoryChat', order: 0, conversational: true },
  vision: { labelKey: 'modelCategoryVision', order: 1, conversational: true },
  embedding: { labelKey: 'modelCategoryEmbedding', order: 2, conversational: false },
  rerank: { labelKey: 'modelCategoryRerank', order: 3, conversational: false },
  tts: { labelKey: 'modelCategoryTts', order: 4, conversational: false },
  asr: { labelKey: 'modelCategoryAsr', order: 5, conversational: false },
  image: { labelKey: 'modelCategoryImage', order: 6, conversational: false },
  video: { labelKey: 'modelCategoryVideo', order: 7, conversational: false },
  guard: { labelKey: 'modelCategoryGuard', order: 8, conversational: false },
  ocr: { labelKey: 'modelCategoryOcr', order: 9, conversational: false },
  other: { labelKey: 'modelCategoryOther', order: 10, conversational: false },
}

/** 用途分类展示顺序(已按 order 排好) */
export const MODEL_CATEGORY_ORDER: ModelUsageCategory[] = (
  Object.keys(MODEL_CATEGORY_META) as ModelUsageCategory[]
).sort((a, b) => MODEL_CATEGORY_META[a].order - MODEL_CATEGORY_META[b].order)

/** 代次档位排序:latest 在前,legacy 最后 */
export const MODEL_TIER_ORDER: Record<ModelTier, number> = {
  latest: 0,
  standard: 1,
  legacy: 2,
}

/** 兼容老后端:把任意字符串收敛为合法 ModelUsageCategory */
export function normalizeCategory(value: string | undefined | null): ModelUsageCategory {
  if (!value) return DEFAULT_MODEL_CATEGORY
  return (MODEL_CATEGORY_META as Record<string, ModelCategoryMeta>)[value]
    ? (value as ModelUsageCategory)
    : DEFAULT_MODEL_CATEGORY
}

/** 兼容老后端:把任意字符串收敛为合法 ModelTier(未知值按 latest,保证不误藏模型) */
export function normalizeTier(value: string | undefined | null): ModelTier {
  if (value === 'latest' || value === 'standard' || value === 'legacy') return value
  return DEFAULT_MODEL_TIER
}

/** 是否对话类模型(聊天选择器默认展示的;false = TTS/ASR/图像/视频/OCR 等模态用途,发送侧需给出说明或专用结果) */
export function isConversationalCategory(category: ModelUsageCategory): boolean {
  return MODEL_CATEGORY_META[category]?.conversational ?? true
}

/**
 * 是否属于"历史模型"折叠区。
 * 2026-10-21 起:standard 是仍可调用的正式代次,折叠进历史区会造成
 * "能调通的没显示" —— latest/standard 的对话类模型都进默认列表;
 * 只有 legacy(过时版本)与非对话专用模型(嵌入/语音/图像,聊天场景调不通)折叠。
 */
export function isArchivedModel(category: ModelUsageCategory, tier: ModelTier): boolean {
  return tier === 'legacy' || !isConversationalCategory(category)
}

/**
 * 选择器不展示的用途(2026-12-21 机主定档:视频、音频等所有用途分类都要保留)。
 *
 * 挡在选择器外的只有流水线中间件:embedding(向量,产出 float 数组)、rerank(重排得分)、
 * guard(内容审核判定)、other(未归类兜底)。
 *
 * 语音合成(tts)、语音识别(asr)、文字识别(ocr)、图像(image)、视频(video)等面向用户的
 * 用途全部保留分组;通道是否接通由发送侧给出明确结果,不再因为"暂时没接通"把整类藏掉。
 *
 * 与后端 `model_catalog.py` 的 `MIDDLEWARE_CATEGORIES` 同口径(单一真相源在两侧各自语言内,
 * 改动必须同笔对齐,否则会一边显示一边判 legacy)。
 */
const SELECTOR_EXCLUDED_CATEGORIES: readonly ModelUsageCategory[] = [
  'embedding',
  'rerank',
  'guard',
  'other',
]

/** 有对话通道、但真实探测显示不能稳定当聊天主模型用的档(2026-11-23 立)。
 *
 * - `pollinations/openai-fast`:匿名免费额度只有 1 次/45 秒/IP,多轮对话必撞 402;
 *   单发能通,但不能按普通聊天模型展示。
 * - `openrouter/inclusionai/ling-3.2-flash:free`:多轮真实调用高频 429
 *   `Provider returned error`,同一时段偶发能通,不适合作为默认可选项。
 *
 * 两条仍保留在目录/API 与内部 fallback 链路,只在聊天选择器隐藏;
 * 恢复展示前必须连续多轮真实调用稳定通过。 */
const SELECTOR_DISABLED_MODEL_IDS: readonly string[] = [
  'pollinations/openai-fast',
  'openrouter/inclusionai/ling-3.2-flash:free',
]

/**
 * 聊天模型选择器是否展示该模型(2026-11-20 机主定档:取消「历史模型」折叠区;
 * 2026-12-21 机主定档:视频、音频等所有用途分类都要展示)。
 *
 * 判据 = "非 legacy ∧ 用途不在 `SELECTOR_EXCLUDED_CATEGORIES` ∧ 不在
 * `SELECTOR_DISABLED_MODEL_IDS`":legacy(过时版本)直接不出现;只挡中间件
 * (embedding/rerank/guard/other),面向用户的用途(含 tts/asr/ocr/image/video)
 * 全部保留,由发送侧按模型类型给出真实生成结果或明确说明。
 * 高频限流的免费对话档只留 API/fallback,不进聊天选择器。
 *
 * 与 `isArchivedModel` 的分工:后者仍是"看目录"场景(模型市场 / Agent 创建器)的归档分组
 * 判据,语义未变;选择器改用本判据,避免把市场页一起掏空(市场页要能看到全量目录)。
 *
 * 后端字段缺失(老后端 / 缓存 / 降级种子)时兜底为 chat+latest ⇒ 返回 true,
 * 宁可多显示也不误藏,保证选择器不会整片空掉。
 */
export function isSelectableChatModel(
  category: ModelUsageCategory,
  tier: ModelTier,
  modelId?: string | null,
): boolean {
  if (tier === 'legacy') return false
  if (SELECTOR_EXCLUDED_CATEGORIES.includes(category)) return false
  if (modelId && SELECTOR_DISABLED_MODEL_IDS.includes(modelId)) return false
  return true
}

/** 已接通真实生成通道的模态档 id 前缀(2026-11-21 立)。
 *  agnes 是当下唯一"不用新 key 就能真出图/出片"的 provider(见 apps/api 的
 *  ai-vendors/_shared.ts VENDORS.agnes + proxy-llm.ts 的 /agnes/image、proxy-media.ts 的
 *  /agnes/video)。新增通道时必须同笔把前缀登记到这里,否则新通道会在选择器里被藏掉。 */
const MEDIA_GENERATION_ID_PREFIXES: readonly string[] = [
  'agnes-image-',
  'agnes-video-',
  // 2026-12-14:SwiftAPI(x5m5x)GPT Image 生图档,后端已接 /v1/images/generations。
  'gpt-image-',
]

/** 精确匹配的免费模态裸名(2027-01-02 立):Pollinations 免费 Sana 图像档。
 *  只认精确裸名,不用前缀,避免把其它厂商同名带 `sana` 的对话/视觉档误当可生成。 */
const MEDIA_GENERATION_BARE_IDS: readonly string[] = ['sana']

/** 有 agnes 前缀但真实调用必然失败的档(2026-11-23 立)。
 *
 * - `agnes-video-2.5`:付费档,生产上游余额仅 $0.0016、单次要求 $0.125,
 *   真实创建任务稳定 403 `insufficient_user_quota`。
 * - `agnes-video-2.5-flash`:免费档,但 2026-11-23 多轮真实创建全部 503
 *   `video_queue_full`,没有一次成功拿到 taskId。
 *
 * 能跑的视频通道当前为零,故两条都隐藏;恢复某档前必须先真实创建一次任务成功,
 * 验过再从这里移除。图像 `agnes-image-2.5-flash` 与对话档不受影响。 */
const MEDIA_GENERATION_DISABLED_IDS: readonly string[] = [
  'agnes-video-2.5',
  'agnes-video-2.5-flash',
]

/**
 * 取模型 id 的裸名(去掉 provider 前缀,保留大小写)。
 *
 * 目录里的 id 带前缀(`agnes/agnes-image-2.5-flash`)而上游只认裸名
 * (`agnes-image-2.5-flash`);两处必须同源取裸名,否则前端按目录 id 传过来,
 * 后端前缀判定与前缀透传会双双击空(2026-11-21 实测:选了 agnes 图像档却回 400)。
 */
export function bareMediaModelId(modelId: string | null | undefined): string {
  const id = (modelId ?? '').trim()
  return id.slice(id.lastIndexOf('/') + 1)
}

/**
 * 该模态档是否已有真实生成通路可执行(2026-11-21 立)。
 *
 * - 非图像/视频(chat/vision…)一律 true —— 语音/OCR 已在选择器层排除。
 * - 图像/视频:裸模型名(去掉 provider 前缀)命中 `MEDIA_GENERATION_ID_PREFIXES`
 *   且不在 `MEDIA_GENERATION_DISABLED_IDS`(付费 2.5 视频档余额不足,必失败)。
 *
 * 取裸名而不是整串匹配:上游目录既有 `agnes/agnes-image-2.5-flash` 也有不带前缀的形态,
 * 两种都要认,同时不会把 `xxx-vision` 这类对话档误判。
 */
export function isExecutableMediaModel(
  modelId: string | null | undefined,
  category: ModelUsageCategory,
): boolean {
  if (category !== 'image' && category !== 'video') return true
  const bare = bareMediaModelId(modelId).toLowerCase()
  if (!bare) return true // 取不到 id ⇒ 不判死(失效方向恒为多显示一次)
  if (MEDIA_GENERATION_DISABLED_IDS.includes(bare)) return false
  if (MEDIA_GENERATION_BARE_IDS.includes(bare)) return true
  return MEDIA_GENERATION_ID_PREFIXES.some((prefix) => bare.startsWith(prefix))
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
