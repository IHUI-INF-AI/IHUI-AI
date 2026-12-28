// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import type { ModelTier, ModelUsageCategory } from '@ihui/shared'
import type { OfficialPriceStatus } from '@ihui/shared/constants/official-price-status'
import type { OfficialSpecializedPrice } from '@ihui/shared/constants/official-specialized-price'

export type Provider =
  // 国际原厂
  | 'openai'
  | 'anthropic'
  | 'google'
  | 'gemini'
  | 'meta'
  | 'mistral'
  | 'xai'
  | 'cohere'
  | 'nvidia'
  | 'ai21'
  | 'microsoft'
  | 'perplexity'
  // 国际推理平台
  | 'groq'
  | 'together'
  | 'fireworks'
  // 国际云平台/聚合平台
  | 'aws'
  | 'bedrock'
  | 'azure'
  | 'openrouter'
  | 'llm7'
  | 'pollinations'
  | 'swiftapi_image'
  | 'huggingface'
  | 'replicate'
  | 'stability'
  | 'inflection'
  | 'ibm'
  | 'cerebras'
  | 'sambanova'
  | 'snowflake'
  | 'deepinfra'
  | 'alephalpha'
  | 'nous'
  | 'vertexai'
  | 'gemma'
  | 'copilot'
  | 'bing'
  // 国际推理/云平台扩展
  | 'novita'
  | 'lambda'
  | 'baseten'
  | 'crusoe'
  | 'targon'
  | 'centml'
  | 'nebius'
  | 'ollama'
  | 'upstage'
  | 'leptonai'
  | 'hyperbolic'
  | 'featherless'
  | 'parasail'
  | 'openwebui'
  | 'lmstudio'
  | 'friendli'
  | 'anyscale'
  | 'infermatic'
  | 'replit'
  // 国内推理/云平台扩展
  | 'siliconcloud'
  | 'modelscope'
  | 'ppio'
  | 'volcengine'
  | 'bailian'
  | 'baai'
  | 'tii'
  | 'liquid'
  | 'ai2'
  // 国内厂商
  | 'qwen'
  | 'zhipu'
  | 'moonshot'
  | 'deepseek'
  | 'doubao'
  | 'stepfun'
  | 'hunyuan'
  | 'wenxin'
  | 'minimax'
  | 'baichuan'
  | 'spark'
  | 'yi'
  | 'sensenova'
  | 'skywork'
  | 'internlm'
  // 2026-07 新增国内新势力厂商
  | 'ornith'
  | 'codebrain'
  | 'mai'
  // 2026-07-22 新增免费 / 试用 credits provider(参考 cheahjs/free-llm-api-resources)
  | 'cloudflare_workers_ai'
  | 'nvidia_nim'
  | 'github_models'
  | 'vercel_ai_gateway'
  | 'opencode_zen'
  | 'modal'
  | 'inferencenet'
  | 'nlpcloud'
  | 'scaleway'
  | 'alibaba_intl'
  | 'local'

/**
 * 厂商分组(用于 ModelsNav 按分组展示 provider,降低 80+ 厂商的认知负担)
 */
export type ProviderGroup =
  'international' | 'domestic' | 'inference' | 'cloud' | 'aggregator' | 'local'

export interface Model {
  id: string
  name: string
  provider: Provider
  description: string
  contextLength: number
  /** 输入价(美元 / 百万 tokens);上游未提供定价时为 undefined,展示为「—」,不得调用 toFixed */
  inputPrice?: number
  /** 输出价(美元 / 百万 tokens);未提供时由调用方按 inputPrice 推算 */
  outputPrice?: number
  /** 能力标签,用于快捷筛选 + 卡片标签 */
  features: string[]
  /** 0-100 推荐度,用于"推荐排序"与卡片 Highlight 徽章 */
  popularity?: number
  /** 发布时间(ISO 字符串),用于"最新排序" */
  releasedAt?: string
  /** 是否首页"推荐位"展示(顶部精选) */
  highlight?: boolean
  // --- P0-5 网关字段(2026-07-29 立)---
  /** 是否在网关公开上架(/v1/models 返回此模型,用户可用 API Key 调用) */
  relayPublic?: boolean
  /** 网关定价倍率(1.0 = 按上游原价,1.2 = 加价 20%) */
  relayPriceMultiplier?: number
  /** 网关展示名(为空时用 name/id) */
  relayDisplayName?: string
  /** 网关计费模式(2026-11-27):token 之外的媒体/动态成本不能按 token 价展示 */
  relayBillingMode?: 'token' | 'per_call' | 'per_image' | 'per_video' | 'dynamic_cost'
  /** 媒体单位售价(分):per_image=分/张,per_video=分/次或分/秒 */
  relayPerUnitPriceCents?: number
  /** per_video 计价单位:call=按次,second=按秒 */
  relayVideoUnit?: 'call' | 'second' | null
  /** per_call 三档售价(分/次,已乘倍率) */
  relayTieredCallPricesCents?: { le256k: number; mid: number; gt512k: number } | null
  // --- 价格对比字段(2026-09-16 立,对齐同类网关的官方价/实付价对照) ---
  /** 厂商官方牌价输入价(分/千 token) */
  relayOfficialInputPricePer1k?: number
  /** 厂商官方牌价输出价(分/千 token) */
  relayOfficialOutputPricePer1k?: number
  /** 官方牌价是否已核对 */
  relayOfficialPriceVerified?: boolean
  /** 官方牌价状态分型(未核实官方价时给出准确原因) */
  relayOfficialPriceStatus?: OfficialPriceStatus
  /** 实付价 ÷ 官方牌价(官方价 = 1x);未收录官方价时为 null */
  relayOfficialInputMultiplier?: number | null
  relayOfficialOutputMultiplier?: number | null
  /** 专用计费模型的官方价口径(嵌入/图像/视频等;单位一致才带倍率) */
  relayOfficialSpecializedPrice?: OfficialSpecializedPrice
  /** 网关实付输入价(分/千 token,= 官价 × 倍率) */
  relayInputPricePer1k?: number
  /** 网关实付输出价(分/千 token) */
  relayOutputPricePer1k?: number
  /** 缓存读实付价(分/千 token,= 官价 × 0.1 × 倍率) */
  relayCacheReadPricePer1k?: number
  /** 缓存写实付价(分/千 token,= 官价 × 1.25 × 倍率) */
  relayCacheWritePricePer1k?: number
  /** 当前生效的分时(高峰/低谷)倍率;1 = 无加价 */
  relayPeakMultiplier?: number
  /** 含分时倍率的实付输入价(分/千 token) */
  relayEffectiveInputPricePer1k?: number
  /** 含分时倍率的实付输出价(分/千 token) */
  relayEffectiveOutputPricePer1k?: number
  /** 包含本模型的订阅套餐名(空数组 = 非订阅专享) */
  relaySubscriptionPlans?: string[]
  // --- 模型分类(2026-08-29 立,后端 model_catalog 产出)---
  /**
   * 用途分类:chat/vision/embedding/rerank/tts/asr/image/video/guard/ocr/other。
   * 决定"这模型是干什么的",聊天场景只有 chat/vision 可用。
   */
  category?: ModelUsageCategory
  /**
   * 代次档位:latest=最新最强 / standard=可用但非最新 / legacy=已过时。
   * 可选:老后端可能没有,缺失时按 latest 处理(宁可多显示也不误藏)。
   */
  modelTier?: ModelTier
}

/**
 * 快捷筛选能力 key(与 translations models.quickFilters 对应)
 * - free: 见 helpers/models-format.ts 的 isFreeModel(单一判据:未上网关看官方价,
 *   上了网关看用户实付价,限流免费渠道也算免费)
 * - longContext: contextLength >= 200000
 * - reasoning: features 含 Reasoning
 * - vision: features 含 Vision 或 Multimodal
 * - coding: features 含 Coding
 * - chinese: features 含 Chinese-Optimized 或 Bilingual
 * - openSource: features 含 Open Source
 * - favorite: 用户收藏(localStorage 持久化)
 * - configured: 用户已在 LLM 配置中心配置该 provider 的 API Key 且启用
 * - notConfigured: 用户未配置该 provider 的 API Key
 */
export type QuickFilter =
  | 'free'
  | 'longContext'
  | 'reasoning'
  | 'vision'
  | 'coding'
  | 'chinese'
  | 'openSource'
  | 'favorite'
  | 'configured'
  | 'notConfigured'

/** 排序方式 */
export type SortKey = 'recommended' | 'priceAsc' | 'priceDesc' | 'contextDesc' | 'nameAsc'

/** 视图模式 */
export type ViewMode = 'grid' | 'list'

/**
 * 预设 prompt:用于详情对话框"快捷试用"区,降低用户试用门槛
 * 用户点击预设 → 自动填入输入框 → 可直接发送或编辑
 */

/** 收藏模型 localStorage 键 */
export const FAVORITE_MODELS_STORAGE_KEY = 'ihui:favorite-models'
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
