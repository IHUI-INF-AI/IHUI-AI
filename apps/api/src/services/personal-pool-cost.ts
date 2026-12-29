// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠


 /**
 * - Qoder：由自有订阅覆盖，按 0 成本记账。
 *
 * 售价与成本分离：配置行 `cost_input/output_price_per_1k`（分/千 token）是真实采购成本真源；
 * 只有缺失成本列时才回退 metadata.upstreamCreditRates / upstreamCreditRate，再缺失即成本未知。
 */
import { and, eq, isNull, sql } from 'drizzle-orm'
import { aiModelConfig, aiModelConfigModels } from '@ihui/database'
import { dbRead } from '../db/index.js'
import { candidateModelIds } from './llm-points-pricing.js'

/** WorkBuddy：5 元 / 2000 积分 = 0.25 分/积分。 */
export const PERSONAL_POOL_CREDIT_COST_CENTS = 0.25
/** Trae：25 元 / 1000 积分 = 2.5 分/积分。 */
export const TRAE_CREDIT_COST_CENTS = 2.5

export type PersonalPoolProvider = 'workbuddy' | 'trae' | 'qoder'

const CACHE_TTL_MS = 60_000
const cache = new Map<string, { value: PersonalPoolCostRates | null; expiresAt: number }>()
const legacyMultiplierCache = new Map<string, { value: number | null; expiresAt: number }>()

export interface PersonalPoolCostRates {
  inputCostPer1k: number
  outputCostPer1k: number
}

export function clearPersonalPoolCostCache(): void {
  cache.clear()
  legacyMultiplierCache.clear()
}

function round6(value: number): number {
  return Math.round(value * 1e6) / 1e6
}

/** 把 provider / 模型前缀归一为个人号池平台；非个人号池返回 null。 */
export function normalizePersonalPoolProvider(
  provider?: string | null,
): PersonalPoolProvider | null {
  const raw = (provider ?? '').trim().toLowerCase()
  if (!raw) return null
  const head = (raw.split('/')[0] ?? '').replace(/_relay$/, '')
  if (head === 'workbuddy' || head.startsWith('workbuddy_')) return 'workbuddy'
  if (head === 'trae' || head.startsWith('trae_')) return 'trae'
  if (head === 'qoder' || head.startsWith('qoder_')) return 'qoder'
  return null
}

/** 从 model 的 provider/ 前缀推断个人号池平台。 */
export function inferPersonalPoolProviderFromModel(
  model?: string | null,
): PersonalPoolProvider | null {
  const raw = (model ?? '').trim().toLowerCase()
  if (!raw.includes('/')) return null
  return normalizePersonalPoolProvider(raw.split('/')[0])
}

/** providerCode 优先，缺失时回退模型前缀。 */
export function resolvePersonalPoolProvider(
  provider?: string | null,
  model?: string | null,
): PersonalPoolProvider | null {
  return normalizePersonalPoolProvider(provider) ?? inferPersonalPoolProviderFromModel(model)
}

/** 各个人号池平台的积分采购单价（分/积分）。 */
export function personalPoolCreditCostCents(provider?: string | null): number | null {
  const normalized = normalizePersonalPoolProvider(provider)
  if (!normalized) return null
  if (normalized === 'qoder') return 0
  return normalized === 'trae' ? TRAE_CREDIT_COST_CENTS : PERSONAL_POOL_CREDIT_COST_CENTS
}

/** 计算个人号池平台成本（分）；积分采购价/倍率缺失返回 null（不伪造 0）。 */
export function computePersonalPoolCostCents(args: {
  provider?: string | null
  promptTokens?: number
  completionTokens?: number
  upstreamCredits?: number
  upstreamMultiplier?: number | null
}): number | null {
  const provider = normalizePersonalPoolProvider(args.provider)
  if (!provider) return null
  if (provider === 'qoder') return 0
  const rate = personalPoolCreditCostCents(provider) ?? 0
  const credits = Math.max(0, args.upstreamCredits ?? 0)
  if (credits > 0) return round6(credits * rate)
  if (args.upstreamMultiplier === null || args.upstreamMultiplier === undefined) return null
  const multiplier = Number(args.upstreamMultiplier)
  if (!Number.isFinite(multiplier) || multiplier < 0) return null
  const tokens = Math.max(0, args.promptTokens ?? 0) + Math.max(0, args.completionTokens ?? 0)
  return round6((tokens / 1000) * multiplier * rate)
}

/** 个人号池每千 token 的保守采购成本（分/千 token，不区分输入/输出）。 */
export function personalPoolCostPer1kTokensCents(
  provider?: string | null,
  pointsMultiplier?: number | string | null,
): number | null {
  const normalized = normalizePersonalPoolProvider(provider)
  if (!normalized) return null
  if (normalized === 'qoder') return 0
  if (pointsMultiplier === null || pointsMultiplier === undefined) return null
  const n = Number(pointsMultiplier)
  if (!Number.isFinite(n) || n < 0) return null
  const rate = personalPoolCreditCostCents(normalized) ?? 0
  return round6(n * rate)
}

interface ConfigCostRow {
  costInput: string | number | null
  costOutput: string | number | null
  metadata: unknown
}

function metadataCreditRates(
  metadata: unknown,
  provider: PersonalPoolProvider,
): PersonalPoolCostRates | null {
  if (!metadata || typeof metadata !== 'object') return null
  const meta = metadata as Record<string, unknown>
  const rate = personalPoolCreditCostCents(provider) ?? 0
  if (rate <= 0) return null
  const pair = meta.upstreamCreditRates
  if (pair && typeof pair === 'object') {
    const p = pair as Record<string, unknown>
    const inCredit = Number(p.inputPer1k)
    const outCredit = Number(p.outputPer1k)
    if (Number.isFinite(inCredit) && Number.isFinite(outCredit) && inCredit >= 0 && outCredit >= 0) {
      return {
        inputCostPer1k: round6(inCredit * rate),
        outputCostPer1k: round6(outCredit * rate),
      }
    }
  }
  const rawCredit = meta.upstreamCreditRate
  if (rawCredit !== null && rawCredit !== undefined && rawCredit !== '') {
    const credit = Number(rawCredit)
    if (Number.isFinite(credit) && credit >= 0) {
      return {
        inputCostPer1k: round6(credit * rate),
        outputCostPer1k: round6(credit * rate),
      }
    }
  }
  return null
}

function ratesFromConfigRow(
  row: ConfigCostRow,
  provider: PersonalPoolProvider,
): PersonalPoolCostRates | null {
  const costIn = row.costInput === null || row.costInput === undefined ? null : Number(row.costInput)
  const costOut =
    row.costOutput === null || row.costOutput === undefined ? null : Number(row.costOutput)
  if (
    costIn !== null &&
    costOut !== null &&
    Number.isFinite(costIn) &&
    Number.isFinite(costOut) &&
    (costIn > 0 || costOut > 0)
  ) {
    return {
      inputCostPer1k: round6(Math.max(0, costIn)),
      outputCostPer1k: round6(Math.max(0, costOut)),
    }
  }
  return metadataCreditRates(row.metadata, provider)
}

/** 读取指定渠道模型行的真实成本（分项成本列优先，其次 metadata 积分口径）。 */
export async function getPersonalPoolCostRates(
  modelId: string,
  provider: PersonalPoolProvider,
): Promise<PersonalPoolCostRates | null> {
  const cacheKey = `${provider}:${modelId.trim().toLowerCase()}`
  const cached = cache.get(cacheKey)
  if (cached && cached.expiresAt > Date.now()) return cached.value

  let value: PersonalPoolCostRates | null = null
  for (const candidate of candidateModelIds(modelId)) {
    try {
      const [row] = await dbRead
        .select({
          costInput: aiModelConfigModels.costInputPricePer1k,
          costOutput: aiModelConfigModels.costOutputPricePer1k,
          metadata: aiModelConfigModels.metadata,
        })
        .from(aiModelConfigModels)
        .innerJoin(aiModelConfig, eq(aiModelConfigModels.configId, aiModelConfig.id))
        .where(
          and(
            isNull(aiModelConfig.ownerUuid),
            eq(aiModelConfig.providerCode, provider),
            eq(aiModelConfig.enabled, true),
            eq(aiModelConfigModels.enabled, true),
            eq(aiModelConfigModels.isRelayPublic, true),
            sql`lower(${aiModelConfigModels.modelId}) = ${candidate.toLowerCase()}`,
          ),
        )
        .limit(1)
      if (row) {
        value = ratesFromConfigRow(row, provider)
        break
      }
    } catch {
      value = null
      break
    }
  }
  cache.set(cacheKey, {
    value,
    expiresAt: Date.now() + (value === null ? 30_000 : CACHE_TTL_MS),
  })
  return value
}

/**
 * 旧接口：读取上游积分倍率（优先由成本列反推，其次旧 points_multiplier 数据）。
 * 新口径下成本应优先走 getPersonalPoolCostRates / resolvePersonalPoolCost。
 */
export async function getPersonalPoolUpstreamMultiplier(
  modelId: string,
  provider: PersonalPoolProvider,
): Promise<number | null> {
  const rates = await getPersonalPoolCostRates(modelId, provider)
  const rate = personalPoolCreditCostCents(provider) ?? 0
  if (rates && rate > 0) {
    const credit = Math.max(rates.inputCostPer1k, rates.outputCostPer1k) / rate
    if (Number.isFinite(credit) && credit >= 0) return round6(credit)
  }
  const cacheKey = `legacy:${provider}:${modelId.trim().toLowerCase()}`
  const cached = legacyMultiplierCache.get(cacheKey)
  if (cached && cached.expiresAt > Date.now()) return cached.value
  let value: number | null = null
  for (const candidate of candidateModelIds(modelId)) {
    try {
      const [row] = await dbRead
        .select({ pointsMultiplier: aiModelConfigModels.pointsMultiplier })
        .from(aiModelConfigModels)
        .innerJoin(aiModelConfig, eq(aiModelConfigModels.configId, aiModelConfig.id))
        .where(
          and(
            eq(aiModelConfig.providerCode, provider),
            eq(aiModelConfigModels.enabled, true),
            sql`lower(${aiModelConfigModels.modelId}) = ${candidate.toLowerCase()}`,
          ),
        )
        .limit(1)
      if (row) {
        const n = Number(row.pointsMultiplier)
        value = Number.isFinite(n) && n >= 0 ? n : null
        break
      }
    } catch {
      value = null
      break
    }
  }
  legacyMultiplierCache.set(cacheKey, {
    value,
    expiresAt: Date.now() + (value === null ? 30_000 : CACHE_TTL_MS),
  })
  return value
}

/** 一步解析个人号池成本（供积分结算、AI 成本落账复用同一口径）。 */
export async function resolvePersonalPoolCost(args: {
  provider?: string | null
  modelId: string
  promptTokens: number
  completionTokens: number
  upstreamCredits?: number
}): Promise<{ provider: PersonalPoolProvider; costCents: number | null } | null> {
  const provider = resolvePersonalPoolProvider(args.provider, args.modelId)
  if (!provider) return null
  if (provider === 'qoder') return { provider, costCents: 0 }
  const rate = personalPoolCreditCostCents(provider) ?? 0
  const credits = Math.max(0, args.upstreamCredits ?? 0)
  if (credits > 0 && rate > 0) {
    return { provider, costCents: round6(credits * rate) }
  }
  const costs = await getPersonalPoolCostRates(args.modelId, provider)
  if (costs) {
    const promptTokens = Math.max(0, args.promptTokens)
    const completionTokens = Math.max(0, args.completionTokens)
    return {
      provider,
      costCents: round6(
        (promptTokens / 1000) * costs.inputCostPer1k +
          (completionTokens / 1000) * costs.outputCostPer1k,
      ),
    }
  }
  return { provider, costCents: null }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠