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
 */
import { and, eq, inArray, isNull, sql } from 'drizzle-orm'
import { aiModelConfig, aiModelConfigModels } from '@ihui/database'
import { db } from '../db/index.js'
import { logger } from '../utils/logger.js'
import { safeFetch } from '../utils/ssrf-guard.js'
import { getUsdToCnyRate } from './litellm-price-sync.js'
import {
  isVerifiedModelCostSource,
  type ModelCostSource,
} from '@ihui/shared/constants/model-cost-source'

export const SWIFT_API_PRICING_URL = 'https://new.x5m5x.com/api/pricing'
export const OPENROUTER_MODELS_URL = 'https://openrouter.ai/api/v1/models'
const SWIFT_PRICING_TIMEOUT_MS = 15_000

const WORKBUDDY_CREDIT_CENTS = 0.25
const TRAE_CREDIT_CENTS = 2.5

const SYNC_PROVIDERS = [
  'swiftapi',
  'swiftapi_foreign',
  'workbuddy',
  'trae',
  'openrouter',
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
    const price: OpenRouterModelPrice = {
      id,
      promptUsdPerToken: prompt,
      completionUsdPerToken: completion,
    }
    const lower = id.toLowerCase()
    byId.set(lower, price)
    const parts = lower.split('/')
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

/** 渠道配置名称/说明明确标注免费层、免费额度、免费镜像或免费 plan。 */
export function isFreeQuotaChannel(channel: {
  name: string
  description?: string | null
}): boolean {
  const text = `${channel.name} ${channel.description ?? ''}`
  return /免费层|免费额度|免费镜像|免费\s*plan|免费体验|无\s*key\s*免费/i.test(text)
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
          logger.warn({ err }, '[provider-cost-sync] 成本来源审计写入失败')
        })
    }
  }
}

/**
 * 拉取渠道接口并核验现有成本来源。幂等：已验证的行不重复改写；
 * 上游失败时只记录 errors，不把任何行降级/改成未核验。
 */
export async function syncProviderCosts(options?: {
  operatorId?: string | null
  fetchSwiftApiGroupRatios?: () => Promise<Record<string, number>>
  fetchOpenRouterPriceIndex?: () => Promise<OpenRouterPriceIndex>
  usdToCny?: number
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

  let swiftRatios: Record<string, number> | null = null
  const hasSwiftRows = rows.some(
    (row) => row.providerCode === 'swiftapi' || row.providerCode === 'swiftapi_foreign',
  )
  if (hasSwiftRows) {
    try {
      swiftRatios = await (options?.fetchSwiftApiGroupRatios ?? fetchSwiftApiGroupRatios)()
    } catch (err) {
      errors.push(err instanceof Error ? err.message : String(err))
    }
  }

  let openRouterIndex: OpenRouterPriceIndex | null = null
  const hasOpenRouterRows = rows.some((row) => row.providerCode === 'openrouter')
  if (hasOpenRouterRows) {
    try {
      openRouterIndex = await (options?.fetchOpenRouterPriceIndex ?? fetchOpenRouterPriceIndex)()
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
    const verifiedSource = isVerifiedModelCostSource(row.costSource as ModelCostSource)
    if (verifiedSource && row.costVerifiedAt) {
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
