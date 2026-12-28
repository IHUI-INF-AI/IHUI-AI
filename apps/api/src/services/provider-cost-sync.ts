// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 从上游渠道接口核验采购成本来源（2026-12-27）。
 *
 * 原则：只核验「上游接口确实返回的采购价/分组倍率/积分消耗率」，
 * 不用官方指导价或售价倒推值冒充真实成本；获取不到就保持未核验。
 *
 * 已接入：
 * - SwiftAPI（new.x5m5x.com/api/pricing）：公开返回 group_ratio 分组倍率；
 *   仅核验 swiftapi（国模自营分组）与 swiftapi_foreign（国外系列分组），
 *   且必须与模型 metadata.upstreamDiscountRatio 完全一致。
 * - WorkBuddy：模型目录接口返回 upstreamCreditRate（credits/千 token），
 *   按套餐 5 元 / 2000 积分 = 0.25 分/积分 折算，且与当前成本列一致。
 * - Trae：模型目录接口返回 upstreamCreditRates（积分/千 token），
 *   按套餐 25 元 / 1000 积分 = 2.5 分/积分 折算，且与当前成本列一致。
 * - OpenRouter（openrouter.ai/api/v1/models）：使用模型级接口定价（USD/token），
 *   按实时汇率换算为分/千 token 并同步成本列；接口返回零价免费档按免费额度入账。
 * - 免费层渠道：渠道配置名称/说明明确标注免费层、免费额度、免费镜像、免费 plan、
 *   免费体验或无 key 免费时，按零成本入账（历史参考成本清零）。
 * - xAI（api.x.ai/v1/models）：模型接口返回 prompt_text_token_price / completion_text_token_price
 *   （单位 1/10000 美元/百万 token），按汇率换算为分/千 token 并同步成本列。
 * - CodeArts：上游 builtinModels.credit[].input_price/output_price（元/百万 token）核验成本，
 *   通过账号池适配器直连模型目录接口，按 1 元 = 100 分换算为分/千 token。
 * - OpenCode：/zen/v1/models 返回 cost.text.input/output.price（美元/百万 token），
 *   零价模型按免费额度入账，付费模型按汇率换算并同步成本列。
 * - Qoder：个人号池自有订阅覆盖，沿用单一真相源按零成本入账。
 * - Cursor：GetSandUsageStatus 返回 cursorPlanName=Free、includedLimitZero=true、
 *   prepaidAvailableCents=0 时确认免费套餐，按零成本入账。
 * - SwiftAPI 福利分组：公开报价页 /pricing/ 逐模型逐分组返回分组价，
 *   用于核验 swiftapi_claude（Claude 福利）与 swiftapi_gpt（GPT 福利），
 *   并核验 swiftapi_image 生图分组的按张采购成本。
 */
import { and, asc, desc, eq, inArray, isNull, sql } from 'drizzle-orm'
import {
  aiModelConfig,
  aiModelConfigModels,
  aiPricing,
  aiRelayAccountPool,
} from '@ihui/database'
import { db } from '../db/index.js'
import { logger } from '../utils/logger.js'
import { safeFetch } from '../utils/ssrf-guard.js'
import { getUsdToCnyRate } from './litellm-price-sync.js'
import { salePricePer1k } from './model-price-resolver.js'
import { isCostEvidenceFresh } from './model-cost-source.js'
import {
  isVerifiedModelCostSource,
  type ModelCostSource,
} from '@ihui/shared/constants/model-cost-source'

export const SWIFT_API_PRICING_URL = 'https://new.x5m5x.com/api/pricing'
export const SWIFT_PUBLISHED_PRICING_URL = 'https://api.x6m6x.com/pricing/'
export const OPENROUTER_MODELS_URL = 'https://openrouter.ai/api/v1/models'
const SWIFT_PRICING_TIMEOUT_MS = 15_000

const WORKBUDDY_CREDIT_CENTS = 0.25
const TRAE_CREDIT_CENTS = 2.5

const SYNC_PROVIDERS = [
  'swiftapi',
  'swiftapi_foreign',
  'swiftapi_claude',
  'swiftapi_gpt',
  'workbuddy',
  'trae',
  'openrouter',
  'xai',
  'codearts',
  'opencode',
  'qoder',
  'cursor',
  'loomy',
  'gemini',
  'qwen',
  'huggingface',
  'llm7',
  'cloudflare_workers_ai',
  'siliconflow',
  'nvidia_nim',
  'opencode_zen',
  'groq',
  'sambanova',
  'agnes',
  'github_models',
  'doubao',
  'minimax',
  'pollinations',
  'moonshot',
  'mistral',
  'deepseek',
  'aihorde',
  'spark',
  'ernie',
  'hunyuan',
  'siliconcloud',
  'cerebras',
] as const

type SyncProvider = (typeof SYNC_PROVIDERS)[number]

export interface ProviderCostSyncResult {
  ok: boolean
  fetchedAt: string
  verified: number
  alreadyVerified: number
  skipped: number
  errors: string[]
  providers: Record<string, { verified: number; alreadyVerified: number; skipped: number }>
}

export interface CostSyncRow {
  id: number
  configId: number
  providerCode: string
  modelId: string
  costInputPricePer1k: number | null
  costOutputPricePer1k: number | null
  costSource: string
  costVerifiedAt: Date | null
  metadata: unknown
}

export interface CostVerificationDecision {
  source: 'verified_purchase' | 'account_pool_package' | 'free_quota'
  evidenceRef: string
  note: string
}

export interface OpenRouterModelPrice {
  id: string
  promptUsdPerToken: number
  completionUsdPerToken: number
}

export interface OpenRouterPriceIndex {
  byId: Map<string, OpenRouterModelPrice>
  bySuffix: Map<string, OpenRouterModelPrice[]>
}

export interface OpenRouterCostDecision extends CostVerificationDecision {
  costInputPricePer1k: number
  costOutputPricePer1k: number
}

function round6(value: number): number {
  return Math.round(value * 1e6) / 1e6
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null
}

function toFiniteNumber(value: unknown): number | null {
  if (typeof value === 'number') return Number.isFinite(value) ? value : null
  if (typeof value === 'string' && value.trim() !== '') {
    const n = Number(value)
    return Number.isFinite(n) ? n : null
  }
  return null
}

function approxEqual(a: number, b: number, tolerance = 1e-6): boolean {
  return Math.abs(a - b) <= tolerance
}

/** 读取 SwiftAPI 公开定价接口的 group_ratio；异常响应返回 null。 */
export function parseSwiftApiGroupRatios(payload: unknown): Record<string, number> | null {
  const root = asRecord(payload)
  const raw = asRecord(root?.group_ratio)
  if (!raw) return null
  const out: Record<string, number> = {}
  for (const [group, value] of Object.entries(raw)) {
    const n = toFiniteNumber(value)
    if (n !== null && n > 0) out[group] = n
  }
  return Object.keys(out).length > 0 ? out : null
}

/**
 * 按已启用的分组范围匹配 SwiftAPI 分组倍率；只有公开接口确实返回该分组倍率，
 * 且与模型声明的上游折扣一致时才返回核验结论。
 */
export function matchSwiftApiGroupRatio(
  providerCode: string,
  declaredRatio: number | null,
  groupRatios: Record<string, number>,
): { evidenceRef: string; matchedGroup: string; ratio: number } | null {
  if (declaredRatio === null || !Number.isFinite(declaredRatio) || declaredRatio <= 0) return null
  if (providerCode === 'swiftapi') {
    const matched = Object.entries(groupRatios).filter(
      ([group, ratio]) => group.startsWith('国模自营') && approxEqual(ratio, declaredRatio),
    )
    if (matched.length === 0) return null
    const matchedGroup = matched
      .map(([group]) => group)
      .sort()
      .join('、')
    return {
      evidenceRef: `${SWIFT_API_PRICING_URL}#group_ratio=${declaredRatio}`,
      matchedGroup,
      ratio: declaredRatio,
    }
  }
  if (providerCode === 'swiftapi_foreign') {
    const ratio = groupRatios['国外系列（生图+模型）']
    if (ratio === undefined || !approxEqual(ratio, declaredRatio)) return null
    return {
      evidenceRef: `${SWIFT_API_PRICING_URL}#group_ratio=国外系列（生图+模型）=${ratio}`,
      matchedGroup: '国外系列（生图+模型）',
      ratio,
    }
  }
  // swiftapi_claude / swiftapi_gpt / swiftapi_image 等隐藏分组未在公开定价接口披露，
  // 不能借公开接口里的同值分组误判为已验证。
  return null
}

/** 解析 OpenRouter /api/v1/models 返回的模型级上游接口定价（USD/token）。 */
export function buildOpenRouterPriceIndex(payload: unknown): OpenRouterPriceIndex | null {
  const root = asRecord(payload)
  const data = Array.isArray(root?.data) ? root.data : null
  if (!data) return null
  const byId = new Map<string, OpenRouterModelPrice>()
  const bySuffix = new Map<string, OpenRouterModelPrice[]>()
  for (const item of data) {
    const rec = asRecord(item)
    const id = typeof rec?.id === 'string' ? rec.id.trim() : ''
    const pricing = asRecord(rec?.pricing)
    const prompt = toFiniteNumber(pricing?.prompt)
    const completion = toFiniteNumber(pricing?.completion)
    if (!id || prompt === null || completion === null || prompt < 0 || completion < 0) continue
    const lower = id.toLowerCase()
    const normalized = lower.replace(/^~/, '')
    const price: OpenRouterModelPrice = {
      id,
      promptUsdPerToken: prompt,
      completionUsdPerToken: completion,
    }
    // OpenRouter 的「最新」别名以 ~ 前缀出现在 /api/v1/models 中，需同时登记
    // 原始 id 与去掉 ~ 后的 id，否则去前缀匹配时永远命中不到别名自身的定价。
    byId.set(lower, price)
    if (normalized) byId.set(normalized, price)
    const parts = normalized.split('/')
    for (let i = 1; i < parts.length; i += 1) {
      const suffix = parts.slice(i).join('/')
      const list = bySuffix.get(suffix) ?? []
      list.push(price)
      bySuffix.set(suffix, list)
    }
  }
  return byId.size > 0 ? { byId, bySuffix } : null
}

/** 精确命中优先；裸模型名按唯一后缀命中，多候选歧义时不猜。 */
export function matchOpenRouterModelPrice(
  modelId: string,
  index: OpenRouterPriceIndex,
): OpenRouterModelPrice | null {
  const normalized = modelId.trim().toLowerCase().replace(/^~/, '')
  if (!normalized) return null
  const exact = index.byId.get(normalized)
  if (exact) return exact
  const suffix = index.bySuffix.get(normalized)
  return suffix && suffix.length === 1 ? suffix[0]! : null
}

/**
 * 将 OpenRouter 官方模型接口返回的 USD/token 换算成 分/千 token（CNY），
 * 并与当前成本列对齐；接口返回双零（免费模型）不认定为采购成本。
 */
export function resolveOpenRouterCostDecision(args: {
  price: OpenRouterModelPrice
  usdToCny: number
}): OpenRouterCostDecision | null {
  const { price, usdToCny } = args
  if (!Number.isFinite(usdToCny) || usdToCny <= 0) return null
  const input = round6(price.promptUsdPerToken * 100_000 * usdToCny)
  const output = round6(price.completionUsdPerToken * 100_000 * usdToCny)
  if (!Number.isFinite(input) || !Number.isFinite(output) || input < 0 || output < 0) {
    return null
  }
  if (input === 0 && output === 0) {
    return {
      source: 'free_quota',
      costInputPricePer1k: 0,
      costOutputPricePer1k: 0,
      evidenceRef: `${OPENROUTER_MODELS_URL}#${price.id}`,
      note: 'OpenRouter 上游模型接口定价为 0（免费档），未发生采购支出，按零成本入账',
    }
  }
  return {
    source: 'verified_purchase',
    costInputPricePer1k: input,
    costOutputPricePer1k: output,
    evidenceRef: `${OPENROUTER_MODELS_URL}#${price.id}`,
    note: `OpenRouter 上游模型接口定价 输入 $${price.promptUsdPerToken}/token、输出 $${price.completionUsdPerToken}/token，按 ${usdToCny} 汇率折算为分/千token`,
  }
}

export interface CostConversionDecision extends CostVerificationDecision {
  costInputPricePer1k: number
  costOutputPricePer1k: number
}

export interface XaiModelPrice {
  id: string
  promptTextTokenPrice: number
  completionTextTokenPrice: number
  aliases: string[]
}

/** 解析 xAI /v1/models 的 prompt_text_token_price / completion_text_token_price。 */
export function buildXaiPriceIndex(payload: unknown): Map<string, XaiModelPrice> | null {
  const root = asRecord(payload)
  const data = Array.isArray(root?.data) ? root.data : null
  if (!data) return null
  const index = new Map<string, XaiModelPrice>()
  for (const item of data) {
    const rec = asRecord(item)
    const id = typeof rec?.id === 'string' ? rec.id.trim() : ''
    const prompt = toFiniteNumber(rec?.prompt_text_token_price)
    const completion = toFiniteNumber(rec?.completion_text_token_price)
    if (!id || prompt === null || completion === null || prompt < 0 || completion < 0) continue
    if (prompt === 0 && completion === 0) continue
    const aliases = Array.isArray(rec?.aliases)
      ? rec.aliases.filter((v): v is string => typeof v === 'string')
      : []
    const price: XaiModelPrice = {
      id,
      promptTextTokenPrice: prompt,
      completionTextTokenPrice: completion,
      aliases,
    }
    index.set(id.toLowerCase(), price)
    for (const alias of aliases) index.set(alias.toLowerCase(), price)
  }
  return index.size > 0 ? index : null
}

export function matchXaiModelPrice(
  modelId: string,
  index: ReadonlyMap<string, XaiModelPrice>,
): XaiModelPrice | null {
  return index.get(modelId.trim().toLowerCase()) ?? null
}

/** xAI 价格字段单位 1/10000 美元/百万 token；换算为 分/千 token（CNY）。 */
export function resolveXaiCostDecision(args: {
  price: XaiModelPrice
  usdToCny: number
}): CostConversionDecision | null {
  const { price, usdToCny } = args
  if (!Number.isFinite(usdToCny) || usdToCny <= 0) return null
  const inputUsdPerMillion = price.promptTextTokenPrice / 10_000
  const outputUsdPerMillion = price.completionTextTokenPrice / 10_000
  const input = round6((inputUsdPerMillion * usdToCny) / 10)
  const output = round6((outputUsdPerMillion * usdToCny) / 10)
  if (!Number.isFinite(input) || !Number.isFinite(output) || (input <= 0 && output <= 0)) {
    return null
  }
  return {
    source: 'verified_purchase',
    costInputPricePer1k: input,
    costOutputPricePer1k: output,
    evidenceRef: `https://api.x.ai/v1/models#${price.id}`,
    note: `xAI 模型接口定价：输入 ${inputUsdPerMillion} 美元/百万、输出 ${outputUsdPerMillion} 美元/百万，按 ${usdToCny} 汇率折算为分/千token`,
  }
}

export interface CodeArtsModelPrice {
  id: string
  inputYuanPerMillion: number
  outputYuanPerMillion: number
  ratioDisplay?: string
}

/** 从 CodeArts builtinModels.credit[] 提取上游返回的输入/输出价（元/百万 token）。 */
export function buildCodeArtsPriceIndex(
  models: ReadonlyArray<{ id?: string; name?: string; rawMetadata?: unknown }>,
): Map<string, CodeArtsModelPrice> {
  const index = new Map<string, CodeArtsModelPrice>()
  for (const model of models) {
    const id = (model.id ?? model.name ?? '').trim()
    if (!id) continue
    const raw = asRecord(model.rawMetadata)
    const credits = Array.isArray(raw?.credit) ? raw.credit : []
    let input = 0
    let output = 0
    let ratioDisplay: string | undefined
    for (const item of credits) {
      const rec = asRecord(item)
      const inputPrice = toFiniteNumber(rec?.input_price)
      const outputPrice = toFiniteNumber(rec?.output_price)
      if (inputPrice !== null && inputPrice >= 0) input = Math.max(input, inputPrice)
      if (outputPrice !== null && outputPrice >= 0) output = Math.max(output, outputPrice)
      if (typeof rec?.ratio_display === 'string' && rec.ratio_display.trim()) {
        ratioDisplay = rec.ratio_display.trim()
      }
    }
    if (input > 0 || output > 0) {
      index.set(id.toLowerCase(), {
        id,
        inputYuanPerMillion: input,
        outputYuanPerMillion: output,
        ...(ratioDisplay ? { ratioDisplay } : {}),
      })
    }
  }
  return index
}

/** CodeArts input_price/output_price 单位为 元/百万 token：1 元/百万 = 0.1 分/千 token。 */
export function resolveCodeArtsCostDecision(
  price: CodeArtsModelPrice,
): CostConversionDecision | null {
  const input = round6(price.inputYuanPerMillion / 10)
  const output = round6(price.outputYuanPerMillion / 10)
  if (!Number.isFinite(input) || !Number.isFinite(output) || (input <= 0 && output <= 0)) {
    return null
  }
  return {
    source: 'verified_purchase',
    costInputPricePer1k: input,
    costOutputPricePer1k: output,
    evidenceRef: `CodeArts 上游模型目录 builtinModels.credit：输入 ¥${price.inputYuanPerMillion}/百万、输出 ¥${price.outputYuanPerMillion}/百万${price.ratioDisplay ? `；消耗系数 ${price.ratioDisplay}` : ''}`,
    note: '上游模型清单接口返回的价格按 1 元 = 100 分、每百万 token 换算为分/千 token，并同步成本列',
  }
}

export interface OpenCodeModelPrice {
  id: string
  inputUsdPerMillion: number
  outputUsdPerMillion: number
}

/** 解析 OpenCode /zen/v1/models 的 cost.text.input/output.price（美元/百万 token）。 */
export function buildOpenCodePriceIndex(
  models: ReadonlyArray<{ id?: string; name?: string; rawMetadata?: unknown }>,
): Map<string, OpenCodeModelPrice> {
  const index = new Map<string, OpenCodeModelPrice>()
  for (const model of models) {
    const id = (model.id ?? model.name ?? '').trim()
    if (!id) continue
    const raw = asRecord(model.rawMetadata)
    const cost = asRecord(raw?.cost)
    const text = asRecord(cost?.text)
    const inputNode = asRecord(text?.input)
    const outputNode = asRecord(text?.output)
    const legacyPrice = asRecord(text?.price)
    const inputPrice = toFiniteNumber(inputNode?.price) ?? toFiniteNumber(legacyPrice?.input)
    const outputPrice = toFiniteNumber(outputNode?.price) ?? toFiniteNumber(legacyPrice?.output)
    if (inputPrice === null || outputPrice === null || inputPrice < 0 || outputPrice < 0) {
      continue
    }
    const price: OpenCodeModelPrice = {
      id,
      inputUsdPerMillion: inputPrice,
      outputUsdPerMillion: outputPrice,
    }
    index.set(id.toLowerCase(), price)
  }
  return index
}

export function matchOpenCodeModelPrice(
  modelId: string,
  index: ReadonlyMap<string, OpenCodeModelPrice>,
): OpenCodeModelPrice | null {
  const normalized = modelId
    .trim()
    .toLowerCase()
    .replace(/^opencode\//, '')
  return index.get(normalized) ?? null
}

/** OpenCode 价格字段单位 美元/百万 token；换算为 分/千 token（CNY）。 */
export function resolveOpenCodeCostDecision(args: {
  price: OpenCodeModelPrice
  usdToCny: number
}): CostConversionDecision | null {
  const { price, usdToCny } = args
  if (!Number.isFinite(usdToCny) || usdToCny <= 0) return null
  const input = round6((price.inputUsdPerMillion * usdToCny) / 10)
  const output = round6((price.outputUsdPerMillion * usdToCny) / 10)
  if (!Number.isFinite(input) || !Number.isFinite(output) || input < 0 || output < 0) return null
  if (input === 0 && output === 0) {
    return {
      source: 'free_quota',
      costInputPricePer1k: 0,
      costOutputPricePer1k: 0,
      evidenceRef: `https://opencode.ai/zen/v1/models#${price.id}`,
      note: 'OpenCode Zen 模型接口定价为 0（免费模型），未发生采购支出，按零成本入账',
    }
  }
  return {
    source: 'verified_purchase',
    costInputPricePer1k: input,
    costOutputPricePer1k: output,
    evidenceRef: `https://opencode.ai/zen/v1/models#${price.id}`,
    note: `OpenCode Zen 模型接口定价：输入 $${price.inputUsdPerMillion}/百万、输出 $${price.outputUsdPerMillion}/百万，按 ${usdToCny} 汇率折算为分/千token`,
  }
}

export interface SwiftPublishedPrice {
  modelId: string
  groupLabel: string
  groupRatio: number | null
  inputValue: number
  outputValue: number
  currency: 'USD' | 'CNY'
}

export type SwiftPublishedPriceIndex = Map<string, SwiftPublishedPrice>

function swiftWelfareGroupKind(label: string): 'claude_welfare' | 'gpt_welfare' | null {
  if (/福利[】\]\s]*Claude/i.test(label)) return 'claude_welfare'
  if (/福利[】\]\s]*GPT/i.test(label)) return 'gpt_welfare'
  return null
}

/** 解析 SwiftAPI 公开报价页 /pricing/ 中按模型×分组渲染的实际报价。 */
export function buildSwiftPublishedPriceIndex(html: string): SwiftPublishedPriceIndex {
  const index: SwiftPublishedPriceIndex = new Map()
  const rowRe = /<tr[^>]*class="[^"]*\btoken-model\b[^"]*"[^>]*>[\s\S]*?<\/tr>/g
  let rowMatch: RegExpExecArray | null
  while ((rowMatch = rowRe.exec(html))) {
    const rowHtml = rowMatch[0]
    const modelMatch = /data-model="([^"]+)"/.exec(rowHtml.slice(0, rowHtml.indexOf('>') + 1))
    const modelId = modelMatch?.[1]?.trim()
    if (!modelId) continue
    const refHtml = rowHtml.split('<div class="pb-chips">')[0] ?? rowHtml
    const currency: 'USD' | 'CNY' = refHtml.includes('$') ? 'USD' : 'CNY'
    const chipParts = rowHtml.split('<div class="pb-row pchip')
    for (let i = 1; i < chipParts.length; i += 1) {
      const chunk = chipParts[i]!
      const attrEnd = chunk.indexOf('>')
      if (attrEnd < 0) continue
      const attrs = chunk.slice(0, attrEnd)
      const body = chunk.slice(attrEnd + 1)
      const title = /title="([^"]*)"/.exec(attrs)?.[1] ?? ''
      const groupLabel = title.replace(/\s*倍率\s*[×xX]?[\d.]+.*$/, '').trim()
      const kind = swiftWelfareGroupKind(groupLabel)
      if (!kind) continue
      const inputMatch = /data-k="输入"[\s\S]*?<b>([^<]+)<\/b>/.exec(body)
      const outputMatch = /data-k="输出"[\s\S]*?<b>([^<]+)<\/b>/.exec(body)
      if (!inputMatch || !outputMatch) continue
      const inputValue = Number(inputMatch[1]!.replace(/[¥$,]/g, '').trim())
      const outputValue = Number(outputMatch[1]!.replace(/[¥$,]/g, '').trim())
      if (!Number.isFinite(inputValue) || !Number.isFinite(outputValue)) continue
      const ratioMatch = /×\s*([\d.]+)/.exec(title)
      index.set(`${kind}:${modelId.toLowerCase()}`, {
        modelId,
        groupLabel,
        groupRatio: ratioMatch ? Number(ratioMatch[1]) : null,
        inputValue,
        outputValue,
        currency,
      })
    }
  }
  return index
}

export function matchSwiftPublishedPrice(
  modelId: string,
  kind: 'claude_welfare' | 'gpt_welfare',
  index: SwiftPublishedPriceIndex,
): SwiftPublishedPrice | null {
  return index.get(`${kind}:${modelId.trim().toLowerCase()}`) ?? null
}

/** 报价页分组价的数值单位随官方参考币种：美元按汇率折人民币，人民币直接换算。 */
export function resolveSwiftPublishedCostDecision(args: {
  price: SwiftPublishedPrice
  usdToCny: number
}): CostConversionDecision | null {
  const { price, usdToCny } = args
  if (price.currency === 'USD' && (!Number.isFinite(usdToCny) || usdToCny <= 0)) return null
  const rate = price.currency === 'USD' ? usdToCny : 1
  const input = round6((price.inputValue * rate) / 10)
  const output = round6((price.outputValue * rate) / 10)
  if (!Number.isFinite(input) || !Number.isFinite(output) || (input <= 0 && output <= 0)) {
    return null
  }
  return {
    source: 'verified_purchase',
    costInputPricePer1k: input,
    costOutputPricePer1k: output,
    evidenceRef: `${SWIFT_PUBLISHED_PRICING_URL}#${price.groupLabel}`,
    note: `SwiftAPI 公开报价页 ${price.groupLabel}：输入 ${price.inputValue} ${price.currency}/百万、输出 ${price.outputValue} ${price.currency}/百万${price.currency === 'USD' ? `，按 ${usdToCny} 汇率` : ''}折算为分/千token`,
  }
}

export interface SwiftPublishedImagePrice {
  modelId: string
  groupLabel: string
  priceYuanPerImage: number
  costCentsPerImage: number
}

export type SwiftPublishedImagePriceIndex = Map<string, SwiftPublishedImagePrice>

/** 解析 SwiftAPI 公开报价页 /pricing/ 生图分组的按张报价（元/张 → 分/张）。 */
export function buildSwiftPublishedImagePriceIndex(
  html: string,
): SwiftPublishedImagePriceIndex {
  const index: SwiftPublishedImagePriceIndex = new Map()
  const sec = html.split('id="sec-img"')[1]?.split('</section>')[0]
  if (!sec) return index
  const chunks = sec.split('<div class="m-row"')
  for (let i = 1; i < chunks.length; i += 1) {
    const chunk = chunks[i]!
    const modelId = /<span class="m-name" title="([^"]+)"/.exec(chunk)?.[1]?.trim()
    const groupLabel = /data-group="([^"]*)"/.exec(chunk)?.[1]?.trim()
    const priceMatch =
      /<span class="m-price">¥([\d.]+)<span class="m-unit">\/张<\/span>/.exec(chunk)
    if (!modelId || !priceMatch) continue
    const priceYuanPerImage = Number(priceMatch[1])
    if (!Number.isFinite(priceYuanPerImage) || priceYuanPerImage <= 0) continue
    index.set(modelId.toLowerCase(), {
      modelId,
      groupLabel: groupLabel || '生图分组',
      priceYuanPerImage,
      costCentsPerImage: round6(priceYuanPerImage * 100),
    })
  }
  return index
}

/**
 * Google Gemini 渠道使用 Google AI Studio 免费层密钥（生产实测 15 RPM 免费层限速），
 * 未开通付费计费层级，按免费额度零成本入账。
 */
export function resolveGeminiFreeTierVerification(args: {
  enabled: boolean
}): CostVerificationDecision | null {
  if (!args.enabled) return null
  return {
    source: 'free_quota',
    evidenceRef:
      'Google AI Studio Gemini 免费层密钥：运行评测实测 15 RPM 免费层限速（deploy/scripts/prod-bundle/svc/run-ai.ps1）；登记见 apps/ai-service/app/services/free_provider_registry.py#gemini',
    note: 'Google Gemini 渠道使用 Google AI Studio 免费层密钥，未开通付费层级，未发生采购支出，按零成本入账',
  }
}

/** 渠道配置名称/说明明确标注免费层、免费额度、免费镜像或免费 plan。 */
export function isFreeQuotaChannel(channel: {
  name: string
  description?: string | null
}): boolean {
  const text = `${channel.name} ${channel.description ?? ''}`
  return /免费|体验额度|免费\s*plan|无\s*key/i.test(text)
}

export function resolveFreeQuotaVerification(args: {
  enabled: boolean
  channel: { name: string; description?: string | null }
}): CostVerificationDecision | null {
  if (!args.enabled || !isFreeQuotaChannel(args.channel)) return null
  return {
    source: 'free_quota',
    evidenceRef: `渠道配置：${args.channel.name}`,
    note: '渠道配置明确为免费额度/免费层/免费镜像，未发生采购支出，按零成本入账',
  }
}

/** 根据模型目录接口写入的积分消耗率与套餐积分单价，核验号池渠道成本列。 */
export function resolvePackageCostVerification(row: {
  providerCode: string
  costInputPricePer1k: number | null
  costOutputPricePer1k: number | null
  metadata: unknown
}): CostVerificationDecision | null {
  const costIn = toFiniteNumber(row.costInputPricePer1k)
  const costOut = toFiniteNumber(row.costOutputPricePer1k)
  if (costIn === null || costOut === null || (costIn <= 0 && costOut <= 0)) return null
  const meta = asRecord(row.metadata)
  if (!meta) return null

  if (row.providerCode === 'workbuddy') {
    const rate = toFiniteNumber(meta.upstreamCreditRate)
    if (rate === null || rate <= 0) return null
    const expected = round6(rate * WORKBUDDY_CREDIT_CENTS)
    if (!approxEqual(costIn, expected, 1e-4) || !approxEqual(costOut, expected, 1e-4)) return null
    return {
      source: 'account_pool_package',
      evidenceRef: `WorkBuddy 上游模型接口 credits/千token=${rate} × 套餐单价 ${WORKBUDDY_CREDIT_CENTS} 分/积分（5元/2000积分）`,
      note: '上游模型目录返回积分消耗率 × 已购套餐积分单价核算，与当前成本列一致',
    }
  }

  if (row.providerCode === 'trae') {
    const pair = asRecord(meta.upstreamCreditRates)
    const inputPer1k = toFiniteNumber(pair?.inputPer1k ?? meta.upstreamCreditRate)
    const outputPer1k = toFiniteNumber(pair?.outputPer1k ?? meta.upstreamCreditRate)
    if (inputPer1k === null || outputPer1k === null || inputPer1k < 0 || outputPer1k < 0) {
      return null
    }
    const expectedIn = round6(inputPer1k * TRAE_CREDIT_CENTS)
    const expectedOut = round6(outputPer1k * TRAE_CREDIT_CENTS)
    if (!approxEqual(costIn, expectedIn, 1e-4) || !approxEqual(costOut, expectedOut, 1e-4)) {
      return null
    }
    return {
      source: 'account_pool_package',
      evidenceRef: `Trae 上游模型接口 积分/千token=输入${inputPer1k}/输出${outputPer1k} × 套餐单价 ${TRAE_CREDIT_CENTS} 分/积分（25元/1000积分）`,
      note: '上游模型目录返回积分消耗率 × 已购套餐积分单价核算，与当前成本列一致',
    }
  }

  return null
}

async function fetchSwiftApiGroupRatios(): Promise<Record<string, number>> {
  const res = await safeFetch(SWIFT_API_PRICING_URL, {
    method: 'GET',
    headers: { accept: 'application/json' },
    signal: AbortSignal.timeout(SWIFT_PRICING_TIMEOUT_MS),
  })
  if (!res.ok) throw new Error(`SwiftAPI 定价接口 HTTP ${res.status}`)
  const payload: unknown = await res.json()
  const ratios = parseSwiftApiGroupRatios(payload)
  if (!ratios) throw new Error('SwiftAPI 定价接口未返回有效的 group_ratio')
  return ratios
}

async function fetchSwiftPublishedPriceHtml(): Promise<string> {
  const res = await safeFetch(SWIFT_PUBLISHED_PRICING_URL, {
    method: 'GET',
    headers: { accept: 'text/html' },
    signal: AbortSignal.timeout(SWIFT_PRICING_TIMEOUT_MS),
  })
  if (!res.ok) throw new Error(`SwiftAPI 公开报价页 HTTP ${res.status}`)
  return res.text()
}

interface SwiftImageMediaRow {
  id: string
  modelId: string
  costSource: string | null
  costEvidenceRef: string | null
  costVerifiedAt: Date | null
}

async function loadLatestSwiftImageMediaRows(
  modelIds: readonly string[],
): Promise<SwiftImageMediaRow[]> {
  if (modelIds.length === 0) return []
  const wanted = new Set(modelIds.map((id) => id.trim().toLowerCase()))
  const rows = await db
    .select({
      id: aiPricing.id,
      modelId: aiPricing.modelId,
      costSource: aiPricing.costSource,
      costEvidenceRef: aiPricing.costEvidenceRef,
      costVerifiedAt: aiPricing.costVerifiedAt,
    })
    .from(aiPricing)
    .where(
      and(
        eq(aiPricing.billingMode, 'per_image'),
        sql`${aiPricing.perUnitPrice} > 0`,
        sql`${aiPricing.effectiveAt} <= now()`,
        sql`(${aiPricing.expiresAt} IS NULL OR ${aiPricing.expiresAt} > now())`,
      ),
    )
    .orderBy(desc(aiPricing.effectiveAt))
  const latest = new Map<string, SwiftImageMediaRow>()
  for (const row of rows) {
    const key = row.modelId.trim().toLowerCase()
    if (!wanted.has(key) || latest.has(key)) continue
    latest.set(key, row)
  }
  return [...latest.values()]
}

async function applySwiftPublishedImageCosts(args: {
  mediaRows: readonly SwiftImageMediaRow[]
  priceIndex: SwiftPublishedImagePriceIndex
  now: Date
  revalidateFresh?: boolean
}): Promise<number> {
  let updated = 0
  for (const row of args.mediaRows) {
    const evidence = typeof row.costEvidenceRef === 'string' ? row.costEvidenceRef.trim() : ''
    const freshVerified =
      isVerifiedModelCostSource(row.costSource as ModelCostSource) &&
      isCostEvidenceFresh(row.costVerifiedAt) &&
      evidence.length > 0
    const fromPublishedPage = evidence.startsWith(SWIFT_PUBLISHED_PRICING_URL)
    if (freshVerified && !(args.revalidateFresh === true && fromPublishedPage)) continue
    const price = args.priceIndex.get(row.modelId.trim().toLowerCase())
    if (!price) continue
    await db
      .update(aiPricing)
      .set({
        costUnitPrice: price.costCentsPerImage,
        costSource: 'verified_purchase',
        costEvidenceRef: `${SWIFT_PUBLISHED_PRICING_URL}#${price.groupLabel}`,
        costVerifiedAt: args.now,
      })
      .where(eq(aiPricing.id, row.id))
    updated += 1
  }
  return updated
}

async function fetchOpenRouterPriceIndex(): Promise<OpenRouterPriceIndex> {
  const res = await safeFetch(OPENROUTER_MODELS_URL, {
    method: 'GET',
    headers: { accept: 'application/json' },
    signal: AbortSignal.timeout(SWIFT_PRICING_TIMEOUT_MS),
  })
  if (!res.ok) throw new Error(`OpenRouter 模型接口 HTTP ${res.status}`)
  const payload: unknown = await res.json()
  const index = buildOpenRouterPriceIndex(payload)
  if (!index) throw new Error('OpenRouter 模型接口未返回有效的模型定价')
  return index
}

async function fetchXaiPriceIndex(): Promise<Map<string, XaiModelPrice>> {
  const [config] = await db
    .select({ baseUrl: aiModelConfig.baseUrl, apiKeyEnc: aiModelConfig.apiKeyEnc })
    .from(aiModelConfig)
    .where(
      and(
        isNull(aiModelConfig.ownerUuid),
        eq(aiModelConfig.providerCode, 'xai'),
        eq(aiModelConfig.enabled, true),
      ),
    )
    .limit(1)
  if (!config?.apiKeyEnc) throw new Error('xAI 渠道缺少可用密钥配置')
  const { decryptApiKey } = await import('../utils/decrypt-api-key.js')
  const apiKey = decryptApiKey(config.apiKeyEnc)
  const baseUrl = (config.baseUrl || 'https://api.x.ai/v1').replace(/\/+$/, '')
  const res = await safeFetch(`${baseUrl}/models`, {
    method: 'GET',
    headers: { Authorization: `Bearer ${apiKey}`, accept: 'application/json' },
    signal: AbortSignal.timeout(SWIFT_PRICING_TIMEOUT_MS),
  })
  if (!res.ok) throw new Error(`xAI 模型接口 HTTP ${res.status}`)
  const payload: unknown = await res.json()
  const index = buildXaiPriceIndex(payload)
  if (!index) throw new Error('xAI 模型接口未返回有效的模型定价')
  return index
}

async function fetchCodeArtsPriceIndex(): Promise<Map<string, CodeArtsModelPrice>> {
  const accounts = await db
    .select()
    .from(aiRelayAccountPool)
    .where(
      and(eq(aiRelayAccountPool.providerCode, 'codearts'), eq(aiRelayAccountPool.isEnabled, true)),
    )
    .orderBy(asc(aiRelayAccountPool.priority), asc(aiRelayAccountPool.id))
    .limit(3)
  if (accounts.length === 0) throw new Error('CodeArts 账号池无可用账号')
  const { decryptAccountCredentials } = await import('./relay-account-pool-service.js')
  const { codeartsAdapter } = await import('./upstream-adapters/codearts-adapter.js')
  if (!codeartsAdapter.listModelsDetailed) throw new Error('CodeArts 适配器不支持模型目录明细接口')
  let lastError = ''
  for (const row of accounts) {
    try {
      const credentials = decryptAccountCredentials(row as never)
      const result = await codeartsAdapter.listModelsDetailed(
        { row, credentials },
        { signal: AbortSignal.timeout(SWIFT_PRICING_TIMEOUT_MS) },
      )
      if (!result.ok || !result.models) {
        lastError = result.error ?? '模型目录为空'
        continue
      }
      const index = buildCodeArtsPriceIndex(result.models)
      if (index.size > 0) return index
      lastError = '模型目录未返回价格'
    } catch (err) {
      lastError = err instanceof Error ? err.message : String(err)
    }
  }
  throw new Error(`CodeArts 模型目录接口未返回有效价格${lastError ? `：${lastError}` : ''}`)
}

async function fetchOpenCodePriceIndex(): Promise<Map<string, OpenCodeModelPrice>> {
  const accounts = await db
    .select()
    .from(aiRelayAccountPool)
    .where(
      and(eq(aiRelayAccountPool.providerCode, 'opencode'), eq(aiRelayAccountPool.isEnabled, true)),
    )
    .orderBy(asc(aiRelayAccountPool.priority), asc(aiRelayAccountPool.id))
    .limit(3)
  if (accounts.length === 0) throw new Error('OpenCode 账号池无可用账号')
  const { decryptAccountCredentials } = await import('./relay-account-pool-service.js')
  const { opencodeAdapter } = await import('./upstream-adapters/opencode-adapter.js')
  if (!opencodeAdapter.listModelsDetailed) {
    throw new Error('OpenCode 适配器不支持模型目录明细接口')
  }
  let lastError = ''
  for (const row of accounts) {
    try {
      const credentials = decryptAccountCredentials(row as never)
      const result = await opencodeAdapter.listModelsDetailed(
        { row, credentials },
        { signal: AbortSignal.timeout(SWIFT_PRICING_TIMEOUT_MS) },
      )
      if (!result.ok || !result.models) {
        lastError = result.error ?? '模型目录为空'
        continue
      }
      const index = buildOpenCodePriceIndex(result.models)
      if (index.size > 0) return index
      lastError = '模型目录未返回价格'
    } catch (err) {
      lastError = err instanceof Error ? err.message : String(err)
    }
  }
  throw new Error(`OpenCode 模型目录接口未返回有效价格${lastError ? `：${lastError}` : ''}`)
}

async function fetchCursorFreePlanDecision(): Promise<CostVerificationDecision> {
  const accounts = await db
    .select()
    .from(aiRelayAccountPool)
    .where(
      and(
        eq(aiRelayAccountPool.providerCode, 'cursor'),
        eq(aiRelayAccountPool.isEnabled, true),
      ),
    )
    .limit(10)
  if (accounts.length === 0) throw new Error('Cursor 账号池无可用账号')
  const { decryptAccountCredentials } = await import('./relay-account-pool-service.js')
  const { isCursorFreePlanBilling, probeCursorPlanBilling } = await import(
    './upstream-adapters/cursor-adapter.js'
  )
  let checked = 0
  for (const row of accounts) {
    try {
      const credentials = decryptAccountCredentials(row as never)
      const result = await probeCursorPlanBilling(
        { row, credentials },
        { signal: AbortSignal.timeout(SWIFT_PRICING_TIMEOUT_MS) },
      )
      if (!result.ok || !result.billing) {
        throw new Error(result.error ?? 'Cursor 套餐状态未判定')
      }
      if (!isCursorFreePlanBilling(result.billing)) {
        throw new Error(
          `Cursor 账号套餐非免费或存在预付余额（plan=${result.billing.planName ?? '未知'}, prepaid=${result.billing.prepaidAvailableCents ?? '未知'}）`,
        )
      }
      checked++
    } catch (err) {
      throw new Error(
        `Cursor 免费套餐核验失败：${err instanceof Error ? err.message : String(err)}`,
      )
    }
  }
  if (checked !== accounts.length) throw new Error('Cursor 免费套餐核验账号数不一致')
  return {
    source: 'free_quota',
    evidenceRef: 'https://api2.cursor.sh/aiserver.v1.DashboardService/GetSandUsageStatus：cursorPlanName=Free、includedLimitZero=true、prepaidAvailableCents=0、additionalUsageLimit.spentCents=0',
    note: `Cursor 启用号池 ${checked} 个账号均为免费套餐且无预付余额，未发生采购支出，按零成本入账`,
  }
}

async function fetchLoomyDailyFreeDecision(): Promise<CostVerificationDecision> {
  const accounts = await db
    .select()
    .from(aiRelayAccountPool)
    .where(
      and(eq(aiRelayAccountPool.providerCode, 'loomy'), eq(aiRelayAccountPool.isEnabled, true)),
    )
    .orderBy(asc(aiRelayAccountPool.priority), asc(aiRelayAccountPool.id))
    .limit(10)
  if (accounts.length === 0) throw new Error('Loomy 账号池无可用账号')
  const { decryptAccountCredentials } = await import('./relay-account-pool-service.js')
  const { isLoomyDailyFreeSnapshot, probeLoomyDailyQuota } = await import(
    './upstream-adapters/loomy-adapter.js'
  )
  let checked = 0
  let dailyBalance = 0
  for (const row of accounts) {
    try {
      const credentials = decryptAccountCredentials(row as never)
      const result = await probeLoomyDailyQuota({ row, credentials }, {})
      if (!result.ok || !result.snapshot) {
        throw new Error(result.error ?? '每日积分状态未判定')
      }
      if (!isLoomyDailyFreeSnapshot(result.snapshot)) {
        throw new Error(
          `账号近期消费并非全部来自每日免费积分（dailyBalance=${result.snapshot.dailyBalance}，sources=${result.snapshot.recentSources.join(',') || '空'}）`,
        )
      }
      dailyBalance = result.snapshot.dailyBalance
      checked += 1
    } catch (err) {
      throw new Error(
        `Loomy 每日免费积分核验失败：${err instanceof Error ? err.message : String(err)}`,
      )
    }
  }
  if (checked !== accounts.length) throw new Error('Loomy 每日免费积分核验账号数不一致')
  return {
    source: 'free_quota',
    evidenceRef: `https://loomyad.xunfei.cn/api/v1/points/records：启用号池 ${checked} 个账号 dailyBalance=${dailyBalance}，近期消费来源全部为 daily 免费积分`,
    note: 'Loomy 每日签到赠送积分（当日有效），号池账号近期消费全部由该每日免费积分覆盖，未发生采购支出，按零成本入账',
  }
}

function emptyProviderStats(): Record<
  string,
  { verified: number; alreadyVerified: number; skipped: number }
> {
  const stats: Record<string, { verified: number; alreadyVerified: number; skipped: number }> = {}
  for (const provider of SYNC_PROVIDERS) {
    stats[provider] = { verified: 0, alreadyVerified: 0, skipped: 0 }
  }
  return stats
}

interface PendingCostSyncWrite {
  id: number
  configId: number
  modelId: string
  oldInput: number | null
  oldOutput: number | null
  source: CostVerificationDecision['source']
  evidenceRef: string
  note: string
  costUpdate: { input: number; output: number } | null
}

const SYNC_AUDIT_CHUNK_SIZE = 200

/** 同配置同结论的免费额度行合并成单条 UPDATE，审计按块批量写入，避免按钮请求超过网关超时。 */
async function applyCostSyncWrites(
  pending: PendingCostSyncWrite[],
  now: Date,
  operatorId: string | null,
): Promise<void> {
  if (pending.length === 0) return
  const groups = new Map<string, PendingCostSyncWrite[]>()
  for (const item of pending) {
    const key = [
      item.configId,
      item.source,
      item.evidenceRef,
      item.note,
      item.costUpdate?.input ?? 'keep',
      item.costUpdate?.output ?? 'keep',
    ].join('|')
    const list = groups.get(key) ?? []
    list.push(item)
    groups.set(key, list)
  }
  for (const group of groups.values()) {
    const first = group[0]!
    await db
      .update(aiModelConfigModels)
      .set({
        costSource: first.source,
        costEvidenceRef: first.evidenceRef,
        costVerifiedAt: now,
        costNote: first.note,
        ...(first.costUpdate
          ? {
              costInputPricePer1k: first.costUpdate.input,
              costOutputPricePer1k: first.costUpdate.output,
              // 成本核验更新后同步守住售价下限：售价必须 ≥ 成本 × 3，避免成本上调后售价倒挂。
              inputPricePer1k: sql`greatest(coalesce(${aiModelConfigModels.inputPricePer1k}, 0), ${salePricePer1k(first.costUpdate.input)})`,
              outputPricePer1k: sql`greatest(coalesce(${aiModelConfigModels.outputPricePer1k}, 0), ${salePricePer1k(first.costUpdate.output)})`,
            }
          : {}),
        updatedAt: now,
      })
      .where(
        inArray(
          aiModelConfigModels.id,
          group.map((item) => item.id),
        ),
      )
    for (let offset = 0; offset < group.length; offset += SYNC_AUDIT_CHUNK_SIZE) {
      const chunk = group.slice(offset, offset + SYNC_AUDIT_CHUNK_SIZE)
      const values = chunk.map((item) => {
        const newIn = item.costUpdate ? item.costUpdate.input : item.oldInput
        const newOut = item.costUpdate ? item.costUpdate.output : item.oldOutput
        return sql`(${item.modelId}, ${item.configId}, ${item.oldInput}, ${item.oldOutput}, ${newIn}, ${newOut}, ${'cost_source'}, ${null}, ${null}, ${operatorId}, ${`成本来源自动核验为 ${item.source}；${item.evidenceRef}；${item.note}`})`
      })
      await db
        .execute(
          sql`
          insert into ai_model_price_audit
            (model_id, config_id, old_input_per_1k, old_output_per_1k, new_input_per_1k,
             new_output_per_1k, change_source, change_tier, ref_model, operator_id, note)
          values ${sql.join(values, sql`, `)}
        `,
        )
        .catch((err: unknown) => {
          logger.warn(
            `[provider-cost-sync] 成本来源审计写入失败: ${err instanceof Error ? err.message : String(err)}`,
          )
        })
    }
  }
}

/**
 * 拉取渠道接口并核验现有成本来源。幂等：已验证的行不重复改写；
 * 上游失败时只记录 errors，不把任何行降级/改成未核验。
 */
/** 只有凭证明确来自实时公开价格接口的行才允许定时重拉，人工合同/账单凭证绝不被公开价覆盖。 */
export function isLivePriceApiEvidenceRow(row: {
  providerCode?: string | null
  costEvidenceRef?: string | null
}): boolean {
  const ref = String(row.costEvidenceRef ?? '')
  if (!ref) return false
  if (row.providerCode === 'openrouter') return /openrouter\.ai\/api\/v1\/models/i.test(ref)
  if (row.providerCode === 'xai') return /api\.x\.ai\/v1\/models/i.test(ref)
  if (row.providerCode === 'codearts') return /CodeArts 上游模型目录/.test(ref)
  if (
    row.providerCode === 'swiftapi' ||
    row.providerCode === 'swiftapi_foreign' ||
    row.providerCode === 'swiftapi_claude' ||
    row.providerCode === 'swiftapi_gpt'
  ) {
    return /(?:new\.x5m5x\.com\/api\/pricing|api\.x6m6x\.com\/pricing)/i.test(ref)
  }
  return false
}

export async function syncProviderCosts(options?: {
  operatorId?: string | null
  fetchSwiftApiGroupRatios?: () => Promise<Record<string, number>>
  fetchOpenRouterPriceIndex?: () => Promise<OpenRouterPriceIndex>
  usdToCny?: number
  /** 定时轮询模式：对带实时价格接口凭证的已核验行也重新拉取，及时感知上游改价。 */
  revalidateFresh?: boolean
}): Promise<ProviderCostSyncResult> {
  const now = new Date()
  const fetchedAt = now.toISOString()
  const providerStats = emptyProviderStats()
  const errors: string[] = []
  const rows = await db
    .select({
      id: aiModelConfigModels.id,
      configId: aiModelConfigModels.configId,
      providerCode: aiModelConfig.providerCode,
      modelId: aiModelConfigModels.modelId,
      enabled: aiModelConfigModels.enabled,
      configName: aiModelConfig.name,
      configDescription: aiModelConfig.description,
      costInputPricePer1k: aiModelConfigModels.costInputPricePer1k,
      costOutputPricePer1k: aiModelConfigModels.costOutputPricePer1k,
      costSource: aiModelConfigModels.costSource,
      costEvidenceRef: aiModelConfigModels.costEvidenceRef,
      costVerifiedAt: aiModelConfigModels.costVerifiedAt,
      metadata: aiModelConfigModels.metadata,
    })
    .from(aiModelConfigModels)
    .innerJoin(aiModelConfig, eq(aiModelConfigModels.configId, aiModelConfig.id))
    .where(
      and(
        isNull(aiModelConfig.ownerUuid),
        inArray(aiModelConfig.providerCode, [...SYNC_PROVIDERS]),
      ),
    )

  const needsFetch = (providers: readonly string[]) =>
    rows.some(
      (row) =>
        providers.includes(row.providerCode) &&
        row.enabled !== false &&
        (!(isVerifiedModelCostSource(row.costSource as ModelCostSource) &&
          isCostEvidenceFresh(row.costVerifiedAt)) ||
          (options?.revalidateFresh === true && isLivePriceApiEvidenceRow(row))),
    )

  const needSwiftWelfare = needsFetch(['swiftapi_claude', 'swiftapi_gpt'])
  const swiftImageConfigRows = await db
    .select({ modelId: aiModelConfigModels.modelId })
    .from(aiModelConfigModels)
    .innerJoin(aiModelConfig, eq(aiModelConfigModels.configId, aiModelConfig.id))
    .where(
      and(
        isNull(aiModelConfig.ownerUuid),
        eq(aiModelConfig.enabled, true),
        eq(aiModelConfigModels.enabled, true),
        eq(aiModelConfig.providerCode, 'swiftapi_image'),
      ),
    )
  const swiftImageModelIds = [
    ...new Set(swiftImageConfigRows.map((row) => row.modelId.trim()).filter(Boolean)),
  ]
  const swiftImageMediaRows = await loadLatestSwiftImageMediaRows(swiftImageModelIds)
  const needsSwiftImageMedia = swiftImageMediaRows.some((row) => {
    const evidence = typeof row.costEvidenceRef === 'string' ? row.costEvidenceRef.trim() : ''
    const freshVerified =
      isVerifiedModelCostSource(row.costSource as ModelCostSource) &&
      isCostEvidenceFresh(row.costVerifiedAt) &&
      evidence.length > 0
    if (!freshVerified) return true
    return (
      options?.revalidateFresh === true &&
      evidence.startsWith(SWIFT_PUBLISHED_PRICING_URL)
    )
  })
  const needsSwiftPublished = needSwiftWelfare || needsSwiftImageMedia

  let swiftRatios: Record<string, number> | null = null
  let openRouterIndex: OpenRouterPriceIndex | null = null
  let swiftPublishedIndex: SwiftPublishedPriceIndex | null = null
  let swiftImagePriceIndex: SwiftPublishedImagePriceIndex | null = null
  let xaiPriceIndex: Map<string, XaiModelPrice> | null = null
  let codeArtsPriceIndex: Map<string, CodeArtsModelPrice> | null = null
  let openCodePriceIndex: Map<string, OpenCodeModelPrice> | null = null
  let cursorFreeDecision: CostVerificationDecision | null = null
  let loomyFreeDecision: CostVerificationDecision | null = null
  const fetchTasks: Promise<void>[] = []
  const addFetchTask = (providers: readonly string[], load: () => Promise<void>) => {
    if (!needsFetch(providers)) return
    fetchTasks.push(
      (async () => {
        try {
          await load()
        } catch (err) {
          errors.push(err instanceof Error ? err.message : String(err))
        }
      })(),
    )
  }

  addFetchTask(['swiftapi', 'swiftapi_foreign'], async () => {
    swiftRatios = await (options?.fetchSwiftApiGroupRatios ?? fetchSwiftApiGroupRatios)()
  })
  addFetchTask(['openrouter'], async () => {
    openRouterIndex = await (options?.fetchOpenRouterPriceIndex ?? fetchOpenRouterPriceIndex)()
  })
  if (needsSwiftPublished) {
    fetchTasks.push(
      (async () => {
        try {
          const html = await fetchSwiftPublishedPriceHtml()
          if (needSwiftWelfare) {
            const parsed = buildSwiftPublishedPriceIndex(html)
            if (parsed.size === 0) throw new Error('SwiftAPI 公开报价页未解析到福利分组价格')
            swiftPublishedIndex = parsed
          }
          if (needsSwiftImageMedia) {
            const parsedImage = buildSwiftPublishedImagePriceIndex(html)
            if (parsedImage.size === 0) throw new Error('SwiftAPI 公开报价页未解析到生图价格')
            swiftImagePriceIndex = parsedImage
          }
        } catch (err) {
          errors.push(err instanceof Error ? err.message : String(err))
        }
      })(),
    )
  }
  addFetchTask(['xai'], async () => {
    xaiPriceIndex = await fetchXaiPriceIndex()
  })
  addFetchTask(['codearts'], async () => {
    codeArtsPriceIndex = await fetchCodeArtsPriceIndex()
  })
  addFetchTask(['opencode'], async () => {
    openCodePriceIndex = await fetchOpenCodePriceIndex()
  })
  addFetchTask(['cursor'], async () => {
    cursorFreeDecision = await fetchCursorFreePlanDecision()
  })
  addFetchTask(['loomy'], async () => {
    loomyFreeDecision = await fetchLoomyDailyFreeDecision()
  })
  if (fetchTasks.length > 0) await Promise.all(fetchTasks)
  if (needsSwiftImageMedia && swiftImagePriceIndex) {
    try {
      await applySwiftPublishedImageCosts({
        mediaRows: swiftImageMediaRows,
        priceIndex: swiftImagePriceIndex,
        now,
        revalidateFresh: options?.revalidateFresh === true,
      })
    } catch (err) {
      errors.push(err instanceof Error ? err.message : String(err))
    }
  }

  const usdToCny = options?.usdToCny ?? getUsdToCnyRate()
  const pending: PendingCostSyncWrite[] = []
  for (const row of rows) {
    const provider = row.providerCode as SyncProvider
    if (!(provider in providerStats)) continue
    const stats = providerStats[provider]
    if (!stats) continue
    const verifiedSource =
      isVerifiedModelCostSource(row.costSource as ModelCostSource) &&
      isCostEvidenceFresh(row.costVerifiedAt)
    const livePriceReload =
      options?.revalidateFresh === true && isLivePriceApiEvidenceRow(row)
    if (verifiedSource && !livePriceReload) {
      stats.alreadyVerified++
      continue
    }

    let decision: CostVerificationDecision | null = null
    let costUpdate: { input: number; output: number } | null = null
    if (provider !== 'openrouter') {
      const freeQuota = resolveFreeQuotaVerification({
        enabled: row.enabled !== false,
        channel: { name: row.configName, description: row.configDescription },
      })
      if (freeQuota) {
        decision = freeQuota
        costUpdate = { input: 0, output: 0 }
      }
    }
    if (decision) {
      // 免费额度/订阅覆盖已确定，跳过后续接口核验分支
    } else if (provider === 'swiftapi' || provider === 'swiftapi_foreign') {
      if (!swiftRatios) {
        stats.skipped++
        continue
      }
      const meta = asRecord(row.metadata)
      const declaredRatio = toFiniteNumber(meta?.upstreamDiscountRatio)
      const match = matchSwiftApiGroupRatio(provider, declaredRatio, swiftRatios)
      const costIn = toFiniteNumber(row.costInputPricePer1k)
      const costOut = toFiniteNumber(row.costOutputPricePer1k)
      if (!match || costIn === null || costOut === null || (costIn <= 0 && costOut <= 0)) {
        stats.skipped++
        continue
      }
      decision = {
        source: 'verified_purchase',
        evidenceRef: match.evidenceRef,
        note: `上游定价接口 group_ratio 已核验：${match.matchedGroup} = ${match.ratio}；成本列由官方牌价×分组倍率得出`,
      }
    } else if (provider === 'swiftapi_claude' || provider === 'swiftapi_gpt') {
      if (!swiftPublishedIndex) {
        stats.skipped++
        continue
      }
      const kind = provider === 'swiftapi_claude' ? 'claude_welfare' : 'gpt_welfare'
      const price = matchSwiftPublishedPrice(row.modelId, kind, swiftPublishedIndex)
      if (!price) {
        stats.skipped++
        continue
      }
      const d = resolveSwiftPublishedCostDecision({ price, usdToCny })
      if (!d) {
        stats.skipped++
        continue
      }
      decision = { source: d.source, evidenceRef: d.evidenceRef, note: d.note }
      costUpdate = { input: d.costInputPricePer1k, output: d.costOutputPricePer1k }
    } else if (provider === 'openrouter') {
      if (!openRouterIndex) {
        stats.skipped++
        continue
      }
      const meta = asRecord(row.metadata)
      const billingMode = typeof meta?.billingMode === 'string' ? meta.billingMode : 'token'
      if (billingMode !== 'token') {
        stats.skipped++
        continue
      }
      const price = matchOpenRouterModelPrice(row.modelId, openRouterIndex)
      if (!price) {
        stats.skipped++
        continue
      }
      const d = resolveOpenRouterCostDecision({ price, usdToCny })
      if (!d) {
        stats.skipped++
        continue
      }
      decision = { source: d.source, evidenceRef: d.evidenceRef, note: d.note }
      costUpdate = { input: d.costInputPricePer1k, output: d.costOutputPricePer1k }
    } else if (provider === 'xai') {
      if (!xaiPriceIndex) {
        stats.skipped++
        continue
      }
      const price = matchXaiModelPrice(row.modelId, xaiPriceIndex)
      if (!price) {
        stats.skipped++
        continue
      }
      const d = resolveXaiCostDecision({ price, usdToCny })
      if (!d) {
        stats.skipped++
        continue
      }
      decision = { source: d.source, evidenceRef: d.evidenceRef, note: d.note }
      costUpdate = { input: d.costInputPricePer1k, output: d.costOutputPricePer1k }
    } else if (provider === 'codearts') {
      if (!codeArtsPriceIndex) {
        stats.skipped++
        continue
      }
      const price = (codeArtsPriceIndex as Map<string, CodeArtsModelPrice>).get(row.modelId.trim().toLowerCase())
      if (!price) {
        stats.skipped++
        continue
      }
      const d = resolveCodeArtsCostDecision(price)
      if (!d) {
        stats.skipped++
        continue
      }
      decision = { source: d.source, evidenceRef: d.evidenceRef, note: d.note }
      costUpdate = { input: d.costInputPricePer1k, output: d.costOutputPricePer1k }
    } else if (provider === 'opencode') {
      if (!openCodePriceIndex) {
        stats.skipped++
        continue
      }
      const price = matchOpenCodeModelPrice(row.modelId, openCodePriceIndex)
      if (!price) {
        stats.skipped++
        continue
      }
      const d = resolveOpenCodeCostDecision({ price, usdToCny })
      if (!d) {
        stats.skipped++
        continue
      }
      decision = { source: d.source, evidenceRef: d.evidenceRef, note: d.note }
      costUpdate = { input: d.costInputPricePer1k, output: d.costOutputPricePer1k }
    } else if (provider === 'qoder') {
      decision = {
        source: 'account_pool_package',
        evidenceRef: 'personal-pool-cost.ts#qoder：Qoder 自有订阅覆盖，按 0 成本记账',
        note: 'Qoder 由个人号池自有订阅覆盖，不按 token 单独采购，沿用既有单一真相源按零成本入账',
      }
      costUpdate = { input: 0, output: 0 }
    } else if (provider === 'cursor') {
      if (!cursorFreeDecision) {
        stats.skipped++
        continue
      }
      decision = cursorFreeDecision
      costUpdate = { input: 0, output: 0 }
    } else if (provider === 'loomy') {
      if (!loomyFreeDecision) {
        stats.skipped++
        continue
      }
      decision = loomyFreeDecision
      costUpdate = { input: 0, output: 0 }
    } else if (provider === 'gemini') {
      decision = resolveGeminiFreeTierVerification({ enabled: row.enabled !== false })
      if (!decision) {
        stats.skipped++
        continue
      }
      costUpdate = { input: 0, output: 0 }
    } else {
      decision = resolvePackageCostVerification({
        providerCode: provider,
        costInputPricePer1k: toFiniteNumber(row.costInputPricePer1k),
        costOutputPricePer1k: toFiniteNumber(row.costOutputPricePer1k),
        metadata: row.metadata,
      })
    }

    if (!decision) {
      stats.skipped++
      continue
    }

    const evidence = decision.evidenceRef.slice(0, 500)
    const note = decision.note.slice(0, 1000)
    pending.push({
      id: row.id,
      configId: row.configId,
      modelId: row.modelId,
      oldInput: row.costInputPricePer1k,
      oldOutput: row.costOutputPricePer1k,
      source: decision.source,
      evidenceRef: evidence,
      note,
      costUpdate,
    })
    stats.verified++
  }

  await applyCostSyncWrites(pending, now, options?.operatorId ?? null)
  const totalVerified = Object.values(providerStats).reduce((sum, s) => sum + s.verified, 0)
  const totalAlready = Object.values(providerStats).reduce((sum, s) => sum + s.alreadyVerified, 0)
  const totalSkipped = Object.values(providerStats).reduce((sum, s) => sum + s.skipped, 0)
  return {
    ok: errors.length === 0,
    fetchedAt,
    verified: totalVerified,
    alreadyVerified: totalAlready,
    skipped: totalSkipped,
    errors,
    providers: providerStats,
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
