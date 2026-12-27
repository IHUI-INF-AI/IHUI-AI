// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * AI 定价计算引擎。
 * 给定 input/output token 数量 + 模型定价 + 区域 + 折扣 → 计算最终成本。
 * 金额单位: 分（整数），避免浮点数精度问题。
 */
import { eq, and, lte, gt, or, isNull, desc, asc, sql } from 'drizzle-orm'
import { db } from '../db/index.js'
import { roundCents } from '../utils/math.js'
import { aiPricing, type AiPricing } from '@ihui/database'
import { clearLlmPointsRatesCache } from './llm-points-pricing.js'
import { clearMediaModelPricingCache } from './media-model-pricing.js'

/** 定价写入后清空用户侧计价缓存,让倍率/媒体单价/分项费率改动即时生效。 */
function invalidateBillingCaches(): void {
  clearLlmPointsRatesCache()
  clearMediaModelPricingCache()
}

// =============================================================================
// 类型定义
// =============================================================================

interface CalculateCostParams {
  modelId: string
  inputTokens: number
  outputTokens: number
  region?: string // 默认 'cn'
  discountCode?: string // 预留: 折扣码（当前折扣规则以定价配置内的 discount 为准）
  /** 按指定时刻取生效价目；缺省 = 当前时刻（历史审计/回填用，不改变线上计价） */
  at?: Date
}

export interface CalculateCostResult {
  inputCost: number // 输入 token 成本（分）
  outputCost: number // 输出 token 成本（分）
  regionMultiplier: number // 区域系数
  discountMultiplier: number // 折扣系数
  totalCost: number // 总成本（分）
  currency: string
  /** 本次计算命中的定价行生效时刻；null = 无有效价目，调用方不得把它当 0 元账单。 */
  pricingEffectiveAt: Date | null
}

interface UpsertPricingInput {
  modelId: string
  inputTokenPrice: number
  outputTokenPrice: number
  regionPricing?: Record<string, number>
  discount?: unknown
  currency?: string
  effectiveAt?: Date
  expiresAt?: Date | null
  /**
   * 计费模式(2026-09-13):token | per_call | per_image | per_video,默认 token;
   * dynamic_cost(2026-11-14):无公开报价,按本次调用上游实际成本 ×3 记账。
   */
  billingMode?: 'token' | 'per_call' | 'per_image' | 'per_video' | 'dynamic_cost'
  /** 单位价(分):per_image=分/张;per_video=分/次或分/秒 */
  perUnitPrice?: number | null
  /** 平台上游成本价(分/单位),仅媒体行使用;null/undefined = 未配置 */
  costUnitPrice?: number | null
  /** per_call 三档价(分/次):{ le256k, mid, gt512k } */
  tieredCallPrices?: { le256k: number; mid: number; gt512k: number } | null
  /** per_video 计价单位:'call' | 'second' */
  videoUnit?: 'call' | 'second' | null
}

// =============================================================================
// 常量
// =============================================================================

const DEFAULT_REGION = 'cn'
const DEFAULT_REGION_MULTIPLIER = 1.0
const DEFAULT_DISCOUNT_MULTIPLIER = 1.0
const DEFAULT_CURRENCY = 'CNY'

// =============================================================================
// 折扣计算
// =============================================================================

/**
 * 根据折扣规则计算折扣系数。
 * discount 结构: { type: 'percentage', value: 0~1, minTokens?: number }
 *  - percentage: value 为 0~1 之间的系数（如 0.8 = 8 折），低于 minTokens 不生效。
 * 返回 discountMultiplier（乘法系数）；不支持的类型按无折扣处理。
 */
function computeDiscountMultiplier(discount: unknown, totalTokens: number): number {
  if (!discount || typeof discount !== 'object') return DEFAULT_DISCOUNT_MULTIPLIER
  const d = discount as Record<string, unknown>
  const minTokens = typeof d.minTokens === 'number' ? d.minTokens : 0
  if (totalTokens < minTokens) return DEFAULT_DISCOUNT_MULTIPLIER

  if (d.type === 'percentage') {
    const v = typeof d.value === 'number' ? d.value : 1
    if (v <= 0 || v > 1) return DEFAULT_DISCOUNT_MULTIPLIER
    return v
  }
  return DEFAULT_DISCOUNT_MULTIPLIER
}

// =============================================================================
// 定价查询
// =============================================================================

/**
 * 读取模型当前生效定价。
 * 优先取 effectiveAt <= now 且（expiresAt 为空 或 expiresAt > now）的最新一条。
 *
 * 2026-11-27 补：上游/回调常把模型写成 `provider/model` 或 `provider:model`，
 * 而 ai_pricing 只存裸模型名。此前精确匹配不到会静默算成 0 成本/unknown，
 * 内部标题、推荐问题等调用因此长期漏记成本。这里按“原样优先、裸名兜底”查，
 * 与 llm-points-pricing 的候选口径保持一致。
 */
export async function findActivePricing(
  modelId: string,
  at: Date = new Date(),
): Promise<AiPricing | undefined> {
  const now = at
  for (const candidate of pricingModelCandidates(modelId)) {
    const rows = await db
      .select()
      .from(aiPricing)
      .where(
        and(
          // 大小写不敏感:上游/模型目录大小写不一致时同价命中;同毫秒按模型名正序与计费一致
          sql`lower(${aiPricing.modelId}) = lower(${candidate})`,
          lte(aiPricing.effectiveAt, now),
          or(isNull(aiPricing.expiresAt), gt(aiPricing.expiresAt, now)),
        ),
      )
      .orderBy(desc(aiPricing.effectiveAt), asc(aiPricing.modelId))
      .limit(1)
    if (rows[0]) return rows[0]
  }
  return undefined
}

/** 定价查找候选：原样 + 去掉 provider 前缀后的裸模型名。 */
function pricingModelCandidates(modelId: string): string[] {
  const raw = modelId.trim()
  if (!raw) return []
  const out = [raw]
  if (raw.includes('/')) out.push(raw.split('/').pop()!)
  if (raw.includes(':')) out.push(raw.split(':').pop()!)
  return [...new Set(out.filter(Boolean))]
}

/**
 * 按“模型 + 计费模式”读取当前生效定价。
 *
 * 同一 modelId 可能同时存在 token 价与媒体价（例如某模型既走 LLM 又走 TTS）。
 * 媒体报价不能复用 `findActivePricing` 的“最新一条”，否则一条更新的 token 行
 * 会把旧的 per_image / per_video 行顶掉，媒体计费就会静默回落到兜底价。
 */
export async function findActivePricingForMode(
  modelId: string,
  billingMode: AiPricing['billingMode'],
): Promise<AiPricing | undefined> {
  const now = new Date()
  for (const candidate of pricingModelCandidates(modelId)) {
    const rows = await db
      .select()
      .from(aiPricing)
      .where(
        and(
          sql`lower(${aiPricing.modelId}) = lower(${candidate})`,
          eq(aiPricing.billingMode, billingMode),
          lte(aiPricing.effectiveAt, now),
          or(isNull(aiPricing.expiresAt), gt(aiPricing.expiresAt, now)),
        ),
      )
      .orderBy(desc(aiPricing.effectiveAt), asc(aiPricing.modelId))
      .limit(1)
    if (rows[0]) return rows[0]
  }
  return undefined
}

/** 按 (modelId, effectiveAt) 精确定位一行；同毫秒视为同一行。 */
async function findPricingAt(modelId: string, effectiveAt: Date): Promise<AiPricing | undefined> {
  const rows = await db
    .select()
    .from(aiPricing)
    .where(and(eq(aiPricing.modelId, modelId), eq(aiPricing.effectiveAt, effectiveAt)))
    .limit(1)
  return rows[0]
}

/** 列出所有模型定价配置（按生效时间倒序）。 */
export async function listPricing(): Promise<AiPricing[]> {
  return db.select().from(aiPricing).orderBy(desc(aiPricing.effectiveAt))
}

/** 列出所有支持的区域（聚合所有定价配置的 regionPricing 键，始终包含 'cn'）。 */
export async function listSupportedRegions(): Promise<string[]> {
  const rows = await db.select({ regionPricing: aiPricing.regionPricing }).from(aiPricing)
  const regionSet = new Set<string>([DEFAULT_REGION])
  for (const row of rows) {
    const map = (row.regionPricing ?? {}) as Record<string, unknown>
    for (const key of Object.keys(map)) regionSet.add(key)
  }
  return Array.from(regionSet).sort()
}

// =============================================================================
// 定价写入
// =============================================================================

/**
 * 创建或更新模型定价（F-309, 2026-11-13）。
 * - 显式传入 effectiveAt：按 (modelId, effectiveAt) 精确命中，同一时刻才原地更新；
 *   时刻不同（未来计划调价 / 补录历史）则新增一行，不覆盖其它生效行。
 * - 未传 effectiveAt：编辑当前生效行，避免盲目覆盖“最新一条”（可能是未来或已过期行）。
 */
export async function upsertPricing(input: UpsertPricingInput): Promise<AiPricing> {
  const existing = input.effectiveAt
    ? await findPricingAt(input.modelId, input.effectiveAt)
    : await findActivePricing(input.modelId)
  const effectiveAt = existing?.effectiveAt ?? input.effectiveAt ?? new Date()

  if (existing) {
    const nextCostUnitPrice =
      input.costUnitPrice !== undefined ? input.costUnitPrice : existing.costUnitPrice
    const costChanged =
      input.costUnitPrice !== undefined &&
      (existing.costUnitPrice === null
        ? input.costUnitPrice !== null
        : input.costUnitPrice === null ||
          Number(existing.costUnitPrice) !== Number(input.costUnitPrice))
    const rows = await db
      .update(aiPricing)
      .set({
        inputTokenPrice: input.inputTokenPrice,
        outputTokenPrice: input.outputTokenPrice,
        billingMode: input.billingMode ?? existing.billingMode,
        perUnitPrice: input.perUnitPrice !== undefined ? input.perUnitPrice : existing.perUnitPrice,
        costUnitPrice: nextCostUnitPrice,
        ...(costChanged
          ? { costSource: 'unverified', costEvidenceRef: null, costVerifiedAt: null }
          : {}),
        tieredCallPrices:
          input.tieredCallPrices !== undefined ? input.tieredCallPrices : existing.tieredCallPrices,
        videoUnit: input.videoUnit !== undefined ? input.videoUnit : existing.videoUnit,
        regionPricing: input.regionPricing ?? (existing.regionPricing as Record<string, number>),
        discount: input.discount ?? existing.discount,
        currency: input.currency ?? existing.currency,
        effectiveAt,
        expiresAt: input.expiresAt === undefined ? existing.expiresAt : input.expiresAt,
        updatedAt: new Date(),
      })
      .where(eq(aiPricing.id, existing.id))
      .returning()
    const updated = rows[0]
    if (!updated) throw new Error('定价更新失败')
    invalidateBillingCaches()
    return updated
  }

  const rows = await db
    .insert(aiPricing)
    .values({
      modelId: input.modelId,
      inputTokenPrice: input.inputTokenPrice,
      outputTokenPrice: input.outputTokenPrice,
      billingMode: input.billingMode ?? 'token',
      perUnitPrice: input.perUnitPrice ?? null,
      costUnitPrice: input.costUnitPrice ?? null,
      costSource: 'unverified',
      tieredCallPrices: input.tieredCallPrices ?? null,
      videoUnit: input.videoUnit ?? null,
      regionPricing: input.regionPricing ?? { cn: 1.0 },
      discount: input.discount ?? null,
      currency: input.currency ?? DEFAULT_CURRENCY,
      effectiveAt,
      expiresAt: input.expiresAt ?? null,
    })
    .returning()
  const created = rows[0]
  if (!created) throw new Error('定价创建失败')
  invalidateBillingCaches()
  return created
}

// =============================================================================
// 成本计算
// =============================================================================

/**
 * AI 定价计算引擎核心。
 * 流程: 读取定价 → 计算 input/output 成本 → 应用区域系数 → 应用折扣系数 → 汇总。
 * 模型无定价配置时回退 0 成本（调用方应据此记录 warning）。
 */
export async function calculateCost(params: CalculateCostParams): Promise<CalculateCostResult> {
  const region = params.region ?? DEFAULT_REGION
  const pricing = await findActivePricing(params.modelId, params.at)

  // 无定价配置: 回退 0 成本
  if (!pricing) {
    return {
      inputCost: 0,
      outputCost: 0,
      regionMultiplier: DEFAULT_REGION_MULTIPLIER,
      discountMultiplier: DEFAULT_DISCOUNT_MULTIPLIER,
      totalCost: 0,
      currency: DEFAULT_CURRENCY,
      pricingEffectiveAt: null,
    }
  }

  // inputCost = (inputTokens / 1000) * inputTokenPrice(分,保留 6 位小数 — 2026-09-13
  // 根因修复:低价模型 0.01 分/千 × 短对话在整数取整下恒为 0)
  const inputCost = roundCents((params.inputTokens / 1000) * pricing.inputTokenPrice)
  const outputCost = roundCents((params.outputTokens / 1000) * pricing.outputTokenPrice)

  // 区域系数
  const regionMap = (pricing.regionPricing ?? {}) as Record<string, number>
  const regionMultiplier =
    typeof regionMap[region] === 'number' ? regionMap[region] : DEFAULT_REGION_MULTIPLIER

  // 折扣系数
  const totalTokens = params.inputTokens + params.outputTokens
  const discountMultiplier = computeDiscountMultiplier(pricing.discount, totalTokens)

  // totalCost = (inputCost + outputCost) * regionMultiplier * discountMultiplier(分,6 位小数)
  const totalCost = roundCents((inputCost + outputCost) * regionMultiplier * discountMultiplier)

  return {
    inputCost,
    outputCost,
    regionMultiplier,
    discountMultiplier,
    totalCost,
    currency: pricing.currency,
    pricingEffectiveAt: pricing.effectiveAt,
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
