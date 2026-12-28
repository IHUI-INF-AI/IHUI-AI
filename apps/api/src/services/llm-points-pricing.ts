// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠


 /**
 * - x 是「对客售价倍率」，1x = 10 元/百万 token = 1 分/千 token = 1 智汇值/千 token，
 *   0.01x = 0.1 元/百万 token；x 不是上游积分倍率，也不是同名模型跨渠道取最高。
 * - 售价真源 = `ai_model_config_models.input_price_per_1k / output_price_per_1k`
 *   （分/千 token），输入与输出分开计价；采购成本只读 `cost_*`，不再用成本×3 与
 *   0.1 地板反向抬高售价。
 * - 渠道隔离：优先按 `providerCode` 命中对应渠道配置行；同名模型跨渠道并存时，
 *   未指定渠道才在公开行里选更低售价兜底，绝不跨渠道取 max。
 * - 兼容兜底顺序：配置售价列 → 旧 points_multiplier（仅未配置售价列时）→
 *   配置成本 × 3 → `ai_pricing` 零售价（仅完全无配置行时）。
 */
import { and, desc, eq, isNull, sql } from 'drizzle-orm'
import { aiModelConfig, aiModelConfigModels, aiPricing } from '@ihui/database'
import { db } from '../db/index.js'

/** 成本加成倍数：3x 成本，覆盖支付通道/税费/基础设施前的毛利约 66.7%。 */
export const LLM_COST_MARKUP = 3
/** 兼容旧导出：0.1 地板已废弃。 */
export const LLM_UNKNOWN_POINTS_PER_1K = 30

export interface LlmPointsRates {
  inputPointsPer1k: number
  outputPointsPer1k: number
  pricingModelId: string
  inputCostPer1k: number
  outputCostPer1k: number
  costBasis: 'config' | 'points_3x'
  displayMultiplier: number
}

interface CacheEntry {
  value: LlmPointsRates | null
  expiresAt: number
}

interface ConfigRateRow {
  modelId: string
  providerCode: string | null
  inputPrice: string | number | null
  outputPrice: string | number | null
  costInput: string | number | null
  costOutput: string | number | null
  pointsMultiplier: string | number | null
}

const CACHE_TTL_MS = 60_000
const NEGATIVE_CACHE_TTL_MS = 30_000
const cache = new Map<string, CacheEntry>()
let allConfigRowsCache: { rows: ConfigRateRow[]; expiresAt: number } | null = null

export function clearLlmPointsRatesCache(): void {
  cache.clear()
  allConfigRowsCache = null
}

export function candidateModelIds(modelId: string): string[] {
  const raw = modelId.trim()
  if (!raw) return []
  const lower = raw.toLowerCase()
  const bare = lower.includes('/') ? lower.split('/').pop()! : lower
  const colonBare = lower.includes(':') ? lower.split(':').pop()! : lower
  const out = new Set<string>([raw, lower, bare, colonBare])
  if (lower.includes(':')) out.add(lower.replace(/^[^:]+:/, ''))
  const parts = lower.split('/').filter(Boolean)
  for (let i = 1; i < parts.length; i++) {
    const suffix = parts.slice(i).join('/')
    out.add(suffix)
    if (suffix.includes(':')) {
      const afterColon = suffix.slice(suffix.indexOf(':') + 1)
      if (afterColon) out.add(afterColon)
    }
  }
  return [...out].filter(Boolean)
}

function round6(n: number): number {
  return Math.round(n * 1e6) / 1e6
}

function numOrNull(v: unknown): number | null {
  if (v === null || v === undefined || v === '') return null
  const n = Number(v)
  return Number.isFinite(n) ? n : null
}

function ratesFromConfigRow(row: ConfigRateRow): LlmPointsRates | null {
  const priceIn = numOrNull(row.inputPrice)
  const priceOut = numOrNull(row.outputPrice)
  const costIn = numOrNull(row.costInput)
  const costOut = numOrNull(row.costOutput)
  const multiplier = numOrNull(row.pointsMultiplier)

  const hasPricePair = priceIn !== null && priceOut !== null && (priceIn > 0 || priceOut > 0)
  const hasCostPair = costIn !== null && costOut !== null && (costIn > 0 || costOut > 0)

  if (!hasPricePair && !hasCostPair && multiplier !== null && multiplier <= 0) {
    return {
      inputPointsPer1k: 0,
      outputPointsPer1k: 0,
      pricingModelId: row.modelId,
      inputCostPer1k: 0,
      outputCostPer1k: 0,
      costBasis: 'config',
      displayMultiplier: 0,
    }
  }

  let inputPointsPer1k = 0
  let outputPointsPer1k = 0
  if (hasPricePair) {
    inputPointsPer1k = Math.max(0, priceIn ?? 0)
    outputPointsPer1k = Math.max(0, priceOut ?? 0)
  } else if (multiplier !== null && multiplier > 0) {
    inputPointsPer1k = multiplier
    outputPointsPer1k = multiplier
  } else if (hasCostPair) {
    inputPointsPer1k = Math.max(0, costIn ?? 0) * LLM_COST_MARKUP
    outputPointsPer1k = Math.max(0, costOut ?? 0) * LLM_COST_MARKUP
  } else {
    return null
  }
  if (inputPointsPer1k <= 0 && outputPointsPer1k <= 0) return null

  const inputCostPer1k = hasCostPair ? Math.max(0, costIn ?? 0) : inputPointsPer1k / LLM_COST_MARKUP
  const outputCostPer1k = hasCostPair
    ? Math.max(0, costOut ?? 0)
    : outputPointsPer1k / LLM_COST_MARKUP
  const inRounded = round6(inputPointsPer1k)
  const outRounded = round6(outputPointsPer1k)
  return {
    inputPointsPer1k: inRounded,
    outputPointsPer1k: outRounded,
    pricingModelId: row.modelId,
    inputCostPer1k: round6(inputCostPer1k),
    outputCostPer1k: round6(outputCostPer1k),
    costBasis: hasCostPair ? 'config' : 'points_3x',
    displayMultiplier: Math.max(inRounded, outRounded),
  }
}

async function loadAllConfigRows(): Promise<ConfigRateRow[]> {
  if (allConfigRowsCache && allConfigRowsCache.expiresAt > Date.now()) {
    return allConfigRowsCache.rows
  }
  const rows = await db
    .select({
      modelId: aiModelConfigModels.modelId,
      providerCode: aiModelConfig.providerCode,
      inputPrice: aiModelConfigModels.inputPricePer1k,
      outputPrice: aiModelConfigModels.outputPricePer1k,
      costInput: aiModelConfigModels.costInputPricePer1k,
      costOutput: aiModelConfigModels.costOutputPricePer1k,
      pointsMultiplier: aiModelConfigModels.pointsMultiplier,
    })
    .from(aiModelConfigModels)
    .innerJoin(aiModelConfig, eq(aiModelConfig.id, aiModelConfigModels.configId))
    .where(
      and(
        isNull(aiModelConfig.ownerUuid),
        eq(aiModelConfig.enabled, true),
        eq(aiModelConfigModels.enabled, true),
      ),
    )
    .limit(5000)
  allConfigRowsCache = { rows, expiresAt: Date.now() + CACHE_TTL_MS }
  return rows
}

async function loadConfigRows(
  candidates: string[],
  providerCode: string | null,
): Promise<ConfigRateRow[]> {
  const rows = await loadAllConfigRows()
  const provider = providerCode?.toLowerCase() ?? null
  for (const candidate of candidates) {
    const target = candidate.toLowerCase()
    const matched = rows.filter((row) => {
      if (row.modelId.toLowerCase() !== target) return false
      return !provider || (row.providerCode ?? '').toLowerCase() === provider
    })
    if (matched.length > 0) return matched
  }
  return []
}

async function loadLegacyRetailRates(modelId: string): Promise<LlmPointsRates | null> {
  for (const candidate of candidateModelIds(modelId)) {
    const [row] = await db
      .select({
        modelId: aiPricing.modelId,
        inputTokenPrice: aiPricing.inputTokenPrice,
        outputTokenPrice: aiPricing.outputTokenPrice,
      })
      .from(aiPricing)
      .where(
        and(
          sql`lower(${aiPricing.modelId}) = ${candidate.toLowerCase()}`,
          sql`${aiPricing.effectiveAt} <= now()`,
          sql`(${aiPricing.expiresAt} IS NULL OR ${aiPricing.expiresAt} > now())`,
          eq(aiPricing.billingMode, 'token'),
          sql`${aiPricing.inputTokenPrice} > 0`,
          sql`${aiPricing.outputTokenPrice} > 0`,
        ),
      )
      .orderBy(desc(aiPricing.effectiveAt))
      .limit(1)
    if (!row) continue
    const listInput = Number(row.inputTokenPrice)
    const listOutput = Number(row.outputTokenPrice)
    if (!(listInput > 0) || !(listOutput > 0)) continue
    const inRounded = round6(listInput)
    const outRounded = round6(listOutput)
    return {
      inputPointsPer1k: inRounded,
      outputPointsPer1k: outRounded,
      pricingModelId: row.modelId,
      inputCostPer1k: round6(inRounded / LLM_COST_MARKUP),
      outputCostPer1k: round6(outRounded / LLM_COST_MARKUP),
      costBasis: 'points_3x',
      displayMultiplier: Math.max(inRounded, outRounded),
    }
  }
  return null
}

/** 读取模型当前对客分项费率（分/千 token）；带 providerCode 时严格按渠道取价。 */
export async function getLlmPointsRates(
  modelId: string,
  opts?: { providerCode?: string | null },
): Promise<LlmPointsRates | null> {
  const raw = modelId.trim()
  if (!raw) return null
  const providerCode = opts?.providerCode?.trim() || null
  const cacheKey = `${providerCode ?? '*'}|${raw.toLowerCase()}`
  const cached = cache.get(cacheKey)
  if (cached && cached.expiresAt > Date.now()) return cached.value

  const candidates = candidateModelIds(modelId)
  let rates: LlmPointsRates | null = null

  if (providerCode) {
    const providerRates = (await loadConfigRows(candidates, providerCode))
      .map(ratesFromConfigRow)
      .filter((r): r is LlmPointsRates => r !== null)
    if (providerRates.length > 0) {
      rates = providerRates.reduce((low, cur) =>
        cur.displayMultiplier < low.displayMultiplier ? cur : low,
      )
    }
  }
  if (!rates) {
    const globalRates = (await loadConfigRows(candidates, null))
      .map(ratesFromConfigRow)
      .filter((r): r is LlmPointsRates => r !== null)
    if (globalRates.length > 0) {
      rates = globalRates.reduce((low, cur) =>
        cur.displayMultiplier < low.displayMultiplier ? cur : low,
      )
    }
  }
  if (!rates) rates = await loadLegacyRetailRates(modelId)

  cache.set(cacheKey, {
    value: rates,
    expiresAt: Date.now() + (rates ? CACHE_TTL_MS : NEGATIVE_CACHE_TTL_MS),
  })
  return rates
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠