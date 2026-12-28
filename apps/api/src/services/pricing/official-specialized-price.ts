// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

/**
 * 专用计费模型的官方牌价目录（2026-12-27 立）。
 *
 * 与 official-list-price.ts 的普通文本 token 双价口径分开:
 *  - 本目录按输入 token、按张、按秒、按次、按首、按任务记录单一口径官方价;
 *  - 只有我方售价与官方计价单位一致时才计算官方价倍率;
 *  - 分档官方价保留区间,不折叠成单一数字,也不编造未公开价格。
 */

import type {
  OfficialSpecializedBillingUnit,
  OfficialSpecializedPrice,
} from '@ihui/shared/constants/official-specialized-price'
import { OFFICIAL_LIST_USD_TO_CNY } from './official-list-price.js'

export type { OfficialSpecializedBillingUnit, OfficialSpecializedPrice }

export interface OfficialSpecializedPriceQuote {
  modelId: string
  unit: OfficialSpecializedBillingUnit
  /** 官方价下限（人民币元/单位） */
  minYuan: number
  /** 官方价上限（人民币元/单位）；固定价时为空 */
  maxYuan: number | null
  source: string
  verifiedAt: string
}

export interface OfficialSpecializedSaleInput {
  billingMode?: string | null
  /** 分/千 token（与公开接口 relayEffectiveInputPricePer1k 同口径） */
  inputPer1k?: number | null
  /** 分/单位（按张/按秒/按次，已含网关倍率） */
  perUnitPriceCents?: number | null
  /** 视频单位：call=按次，second=按秒 */
  videoUnit?: 'call' | 'second' | null
}

interface CatalogEntry {
  modelIds: string[]
  unit: OfficialSpecializedBillingUnit
  minYuan: number
  maxYuan?: number
  source: string
  verifiedAt: string
}

const GOOGLE_PRICING = 'https://ai.google.dev/gemini-api/docs/pricing'
const ALIYUN_PRICING = 'https://help.aliyun.com/zh/model-studio/model-pricing'
const SILICONFLOW_PRICING = 'https://www.siliconflow.cn/pricing'
const SILICONFLOW_VL_NEWS = 'https://www.siliconflow.cn/news/gnuv7wmztvwaq78ozfhjybmi'
const OPENAI_PRICING = 'https://platform.openai.com/docs/pricing'
const XAI_PRICING =
  'https://github.com/BerriAI/litellm/blob/main/model_prices_and_context_window.json (xai/)'
const AGNES_PRICING = 'https://wiki.agnes-ai.com/en/docs/pricing'
const VERIFIED_AT = '2026-12-27'
const LEGACY_VERIFIED_AT = '2026-11-14'

const usd = (value: number): number => Number((value * OFFICIAL_LIST_USD_TO_CNY).toFixed(6))
const cny = (value: number): number => Number(value.toFixed(6))

const OFFICIAL_SPECIALIZED_PRICES: CatalogEntry[] = [
  // Google Gemini:嵌入按输入 token;图像按张(1K/2K/4K 分档)
  {
    modelIds: ['gemini-embedding-001'],
    unit: 'input_token',
    minYuan: usd(0.15),
    source: GOOGLE_PRICING,
    verifiedAt: VERIFIED_AT,
  },
  {
    modelIds: ['gemini-embedding-2', 'gemini-embedding-2-preview'],
    unit: 'input_token',
    minYuan: usd(0.2),
    maxYuan: usd(12),
    source: GOOGLE_PRICING,
    verifiedAt: VERIFIED_AT,
  },
  {
    modelIds: ['gemini-nano-banana-2.1'],
    unit: 'image',
    minYuan: usd(0.0336),
    maxYuan: usd(0.113),
    source: GOOGLE_PRICING,
    verifiedAt: VERIFIED_AT,
  },
  {
    modelIds: ['nano-banana-pro-preview', 'gemini-3-pro-image', 'gemini-3-pro-image-preview'],
    unit: 'image',
    minYuan: usd(0.134),
    maxYuan: usd(0.24),
    source: GOOGLE_PRICING,
    verifiedAt: VERIFIED_AT,
  },
  // Google Lyria 音乐生成:按首
  {
    modelIds: ['lyria-3-clip-preview'],
    unit: 'song',
    minYuan: usd(0.04),
    source: GOOGLE_PRICING,
    verifiedAt: LEGACY_VERIFIED_AT,
  },
  {
    modelIds: ['lyria-3-pro-preview', 'lyria-3.5'],
    unit: 'song',
    minYuan: usd(0.08),
    source: GOOGLE_PRICING,
    verifiedAt: LEGACY_VERIFIED_AT,
  },
  // 阿里云百炼:文本向量与文本重排按输入 token
  {
    modelIds: ['qwen3.7-text-embedding'],
    unit: 'input_token',
    minYuan: cny(0.5),
    source: ALIYUN_PRICING,
    verifiedAt: VERIFIED_AT,
  },
  {
    modelIds: ['qwen3.7-text-embedding-flash'],
    unit: 'input_token',
    minYuan: cny(0.125),
    source: ALIYUN_PRICING,
    verifiedAt: VERIFIED_AT,
  },
  {
    modelIds: ['qwen3.7-text-rerank'],
    unit: 'input_token',
    minYuan: cny(0.5),
    source: ALIYUN_PRICING,
    verifiedAt: VERIFIED_AT,
  },
  // 硅基流动:保留嵌套模型全名,避免把 Pro 付费版误配到同名免费版
  {
    modelIds: ['Pro/BAAI/bge-reranker-v2-m3'],
    unit: 'input_token',
    minYuan: cny(0.07),
    source: SILICONFLOW_PRICING,
    verifiedAt: VERIFIED_AT,
  },
  {
    modelIds: ['Qwen/qwen3-vl-embedding-8b'],
    unit: 'input_token',
    minYuan: cny(0.7),
    maxYuan: cny(1.8),
    source: SILICONFLOW_VL_NEWS,
    verifiedAt: VERIFIED_AT,
  },
  {
    modelIds: ['Qwen/qwen3-vl-reranker-8b'],
    unit: 'input_token',
    minYuan: cny(0.7),
    maxYuan: cny(1.8),
    source: SILICONFLOW_VL_NEWS,
    verifiedAt: VERIFIED_AT,
  },
  {
    modelIds: ['MiniMaxAI/minimax-h3'],
    unit: 'second',
    minYuan: cny(0.5),
    source: SILICONFLOW_PRICING,
    verifiedAt: LEGACY_VERIFIED_AT,
  },
  // xAI Grok Imagine:图像按张、视频按秒(分辨率分档)
  {
    modelIds: ['grok-imagine-image'],
    unit: 'image',
    minYuan: usd(0.02),
    source: XAI_PRICING,
    verifiedAt: LEGACY_VERIFIED_AT,
  },
  {
    modelIds: ['grok-imagine-image-2.0'],
    unit: 'image',
    minYuan: usd(0.04),
    maxYuan: usd(0.06),
    source: XAI_PRICING,
    verifiedAt: LEGACY_VERIFIED_AT,
  },
  {
    modelIds: ['grok-imagine-video'],
    unit: 'second',
    minYuan: usd(0.05),
    maxYuan: usd(0.07),
    source: XAI_PRICING,
    verifiedAt: LEGACY_VERIFIED_AT,
  },
  {
    modelIds: ['grok-imagine-video-1.5'],
    unit: 'second',
    minYuan: usd(0.08),
    maxYuan: usd(0.25),
    source: XAI_PRICING,
    verifiedAt: LEGACY_VERIFIED_AT,
  },
  {
    modelIds: ['grok-imagine-video-1.5-lite'],
    unit: 'second',
    minYuan: usd(0.02),
    maxYuan: usd(0.03),
    source: XAI_PRICING,
    verifiedAt: LEGACY_VERIFIED_AT,
  },
  // Agnes:图像按张(1K/2K/3K/4K)、视频按秒(720P/1080P/2K)
  {
    modelIds: ['agnes-image-2.0-flash', 'agnes-image-2.1-flash', 'agnes-image-2.5-flash'],
    unit: 'image',
    minYuan: usd(0.01),
    maxYuan: usd(0.024),
    source: AGNES_PRICING,
    verifiedAt: LEGACY_VERIFIED_AT,
  },
  {
    modelIds: ['agnes-video-2.5', 'agnes-video-2.5-flash'],
    unit: 'second',
    minYuan: usd(0.025),
    maxYuan: usd(0.055),
    source: AGNES_PRICING,
    verifiedAt: LEGACY_VERIFIED_AT,
  },
  // OpenAI GPT Image:官方按图像输出 token 计费,折算成按张区间(质量/尺寸分档)
  {
    modelIds: ['gpt-image-2'],
    unit: 'image',
    minYuan: usd(0.005),
    maxYuan: usd(0.211),
    source: OPENAI_PRICING,
    verifiedAt: VERIFIED_AT,
  },
  {
    modelIds: ['gpt-image-2.5', 'gpt-image-2.5-flare', 'gpt-image-2.5-sunburst'],
    unit: 'image',
    minYuan: usd(0.00474),
    maxYuan: usd(0.21072),
    source: OPENAI_PRICING,
    verifiedAt: VERIFIED_AT,
  },
  {
    modelIds: ['gpt-image-2.6-flare', 'gpt-image-2.6-sunburst'],
    unit: 'image',
    minYuan: usd(0.0199),
    maxYuan: usd(0.2107),
    source: OPENAI_PRICING,
    verifiedAt: VERIFIED_AT,
  },
]

function rawKey(value: string): string {
  return value.trim().toLowerCase()
}

const INDEX = new Map<string, CatalogEntry>()
for (const entry of OFFICIAL_SPECIALIZED_PRICES) {
  for (const id of entry.modelIds) {
    INDEX.set(rawKey(id), entry)
  }
}

function findEntry(modelId: string): CatalogEntry | null {
  const raw = rawKey(modelId)
  if (!raw) return null
  const candidates = new Set<string>([raw])
  const noSuffix = raw.replace(/:(free|beta|extended|thinking)$/i, '')
  candidates.add(noSuffix)
  const firstSlash = raw.indexOf('/')
  if (firstSlash >= 0) {
    const afterChannel = raw.slice(firstSlash + 1)
    candidates.add(afterChannel)
    candidates.add(afterChannel.replace(/:(free|beta|extended|thinking)$/i, ''))
  }
  for (const key of candidates) {
    const hit = INDEX.get(key)
    if (hit) return hit
  }
  return null
}

/** 导出专用计费官方价目录收录的全部型号别名（仅用于匹配巡检候选提示）。 */
export function listOfficialSpecializedPriceModelIds(): string[] {
  return [...new Set(OFFICIAL_SPECIALIZED_PRICES.flatMap((entry) => entry.modelIds))]
}

/** 查询专用计费模型的官方牌价快照;未收录返回 null(不编造未公开价)。 */
export function lookupOfficialSpecializedPrice(
  modelId: string | null | undefined,
): OfficialSpecializedPriceQuote | null {
  if (!modelId) return null
  const entry = findEntry(modelId)
  if (!entry) return null
  const maxYuan =
    typeof entry.maxYuan === 'number' && entry.maxYuan > entry.minYuan ? entry.maxYuan : null
  return {
    modelId,
    unit: entry.unit,
    minYuan: entry.minYuan,
    maxYuan,
    source: entry.source,
    verifiedAt: entry.verifiedAt,
  }
}

function resolveSaleYuan(
  quote: OfficialSpecializedPriceQuote,
  sale: OfficialSpecializedSaleInput | undefined,
): number | null {
  if (!sale) return null
  const mode = sale.billingMode ?? null
  if (quote.unit === 'input_token') {
    if (mode !== 'token') return null
    const per1k = Number(sale.inputPer1k)
    // 分/千 token × 10 = 元/百万 token
    return Number.isFinite(per1k) && per1k > 0 ? per1k * 10 : null
  }
  if (quote.unit === 'image') {
    if (mode !== 'per_image') return null
  } else if (quote.unit === 'second') {
    if (mode !== 'per_video' || sale.videoUnit === 'call') return null
  } else if (quote.unit === 'call') {
    if (mode !== 'per_call') return null
  } else {
    // 按首/按任务等我方暂未使用同口径单价,宁可不给倍率也不误比。
    return null
  }
  const cents = Number(sale.perUnitPriceCents)
  return Number.isFinite(cents) && cents > 0 ? cents / 100 : null
}

/** 按统一官方价口径计算展示对象;单位不一致时保留官方价、倍率为空。 */
export function resolveOfficialSpecializedPrice(
  modelId: string | null | undefined,
  sale?: OfficialSpecializedSaleInput,
): OfficialSpecializedPrice | null {
  const quote = lookupOfficialSpecializedPrice(modelId)
  if (!quote) return null
  const saleYuan = resolveSaleYuan(quote, sale)
  let multiplierMin: number | null = null
  let multiplierMax: number | null = null
  if (saleYuan !== null && quote.minYuan > 0) {
    const high = quote.maxYuan ?? quote.minYuan
    multiplierMin = Number((saleYuan / high).toFixed(4))
    multiplierMax = Number((saleYuan / quote.minYuan).toFixed(4))
  }
  return {
    unit: quote.unit,
    minYuan: quote.minYuan,
    maxYuan: quote.maxYuan,
    multiplierMin,
    multiplierMax,
  }
}
