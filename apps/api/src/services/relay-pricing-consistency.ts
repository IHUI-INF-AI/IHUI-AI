/**
 * 网关定价一致性单一真相源。
 *
 * 公开目录展示价与实际计费必须走同一套口径：
 * 1. 同一模型多条配置行时，展示与计费都调用 pickModelConfigRow 选出同一行；
 * 2. 基础单价优先取当前生效的 aiPricing token 价（真实计费口径），缺省才回落配置行；
 * 3. 倍率统一由 resolveRelayPriceMultiplier 归一：0、负数、非法值都按 1 倍，
 *    不会出现「展示 0 元、实际按 1 倍扣费」或「负数倍率免费」；
 * 4. 查表键统一走 pricingLookupKey（官方名归一 + 小写），配置表与定价表不区分大小写；
 * 5. 多计费模式并存时（token/按张/按次/积分/动态成本），展示与计费共用按调用类型选行器。
 */
import { normalizeModelId } from '@ihui/shared'

export type PricingCallType = 'chat' | 'image' | 'video' | 'audio'

/** 按调用类型优先匹配计费模式，避免 token 行把图片/视频/音频顶到 0 token 分支。 */
const PREFERRED_BILLING_MODES: Record<PricingCallType, string[]> = {
  chat: ['token', 'per_credit', 'per_call', 'dynamic_cost'],
  image: ['per_image', 'per_call'],
  video: ['per_video', 'per_call'],
  audio: ['per_call'],
}

/** 配置表/定价表跨表查表键：官方名归一后统一小写，避免大小写不同命中不同价格行。 */
export function pricingLookupKey(modelId: string): string {
  return normalizeModelId(String(modelId)).toLowerCase()
}

/** 同调用类型内保持传入顺序（调用方按 effective_at DESC 排序），无兼容模式回退首行。 */
export function pickPricingRowForCallType<T extends { billingMode?: string | null }>(
  rows: T[],
  callType: PricingCallType = 'chat',
): T | undefined {
  const preferredModes = PREFERRED_BILLING_MODES[callType]
  return rows.find((row) => preferredModes.includes(row.billingMode ?? 'token')) ?? rows[0]
}

interface ModelConfigPricingRow {
  id: number | string
  inputPricePer1k?: number | string | null
  outputPricePer1k?: number | string | null
  costInputPricePer1k?: number | string | null
  costOutputPricePer1k?: number | string | null
  relayPriceMultiplier?: number | string | null
  isRelayPublic?: boolean | null
  enabled?: boolean | null
  providerCode?: string | null
  pointsMultiplier?: number | string | null
}

export function nonNegativeNumber(value: number | string | null | undefined): number | null {
  if (value === null || value === undefined) return null
  const n = Number(value)
  return Number.isFinite(n) && n >= 0 ? n : null
}

/** 网关倍率归一：只接受正数，缺失/0/负数/非法值一律按 1 倍。 */
export function resolveRelayPriceMultiplier(value: number | string | null | undefined): number {
  if (value === null || value === undefined) return 1
  const n = Number(value)
  return Number.isFinite(n) && n > 0 ? n : 1
}

function eligiblePool<T extends ModelConfigPricingRow>(rows: T[]): T[] {
  const eligible = rows.filter((row) => row.enabled !== false)
  return eligible.length > 0 ? eligible : rows
}

function scoreOf(row: ModelConfigPricingRow): [number, number, number, number] {
  const hasExplicitCost =
    row.costInputPricePer1k !== null &&
    row.costInputPricePer1k !== undefined &&
    row.costOutputPricePer1k !== null &&
    row.costOutputPricePer1k !== undefined
      ? 1
      : 0
  const costSum =
    (nonNegativeNumber(row.costInputPricePer1k) ?? 0) +
    (nonNegativeNumber(row.costOutputPricePer1k) ?? 0)
  const multiplier = nonNegativeNumber(row.relayPriceMultiplier) ?? 0
  const id = Number(row.id)
  return [hasExplicitCost, costSum, multiplier, Number.isFinite(id) ? -id : 0]
}

function compareByScore(a: ModelConfigPricingRow, b: ModelConfigPricingRow): number {
  const sa = scoreOf(a)
  const sb = scoreOf(b)
  if (sa[0] !== sb[0]) return sb[0] - sa[0]
  if (sa[1] !== sb[1]) return sb[1] - sa[1]
  if (sa[2] !== sb[2]) return sb[2] - sa[2]
  return sb[3] - sa[3]
}

/**
 * 从同模型配置行中选出唯一「售卖行」（保留原始行全部字段，供展示/计费共用）。
 * 口径：启用优先 → 公开优先 → 显式成本优先 → 成本高优先 → 倍率高优先 → id 小优先。
 */
export function pickModelConfigRow<T extends ModelConfigPricingRow>(rows: T[]): T | undefined {
  if (rows.length === 0) return undefined
  const pool = eligiblePool(rows)
  const publicRows = pool.filter((row) => row.isRelayPublic === true)
  const candidates = publicRows.length > 0 ? publicRows : pool
  return [...candidates].sort(compareByScore)[0]
}

/**
 * 计费侧选行（保留成本汇总：采购成本取所有启用行成本列最大值，NULL 不参与，显式 0 保留）。
 */
export function selectModelConfigRow(
  rows: ModelConfigPricingRow[],
): ModelConfigPricingRow | undefined {
  if (rows.length === 0) return undefined
  const pool = eligiblePool(rows)
  const selected = pickModelConfigRow(rows)
  if (!selected) return undefined

  const maxCost = (key: 'costInputPricePer1k' | 'costOutputPricePer1k'): number | null => {
    let best: number | null = null
    for (const row of pool) {
      const n = nonNegativeNumber(row[key])
      if (n !== null && (best === null || n > best)) best = n
    }
    return best
  }

  return {
    id: selected.id,
    inputPricePer1k: selected.inputPricePer1k ?? null,
    outputPricePer1k: selected.outputPricePer1k ?? null,
    costInputPricePer1k: maxCost('costInputPricePer1k'),
    costOutputPricePer1k: maxCost('costOutputPricePer1k'),
    relayPriceMultiplier: selected.relayPriceMultiplier ?? null,
    isRelayPublic: selected.isRelayPublic ?? null,
    enabled: selected.enabled ?? null,
    providerCode: selected.providerCode ?? null,
    pointsMultiplier: selected.pointsMultiplier ?? null,
  }
}

interface TokenBasePricingRow {
  billingMode?: string | null
  inputTokenPrice?: number | string | null
  outputTokenPrice?: number | string | null
}

function finiteOr(value: unknown, fallback: number): number {
  if (value === null || value === undefined) return fallback
  const n = Number(value)
  return Number.isFinite(n) ? n : fallback
}

/**
 * 公开目录基础单价：生效的 aiPricing token 行存在时取真实计费基础价，
 * 与 calculateCost 完全同源；没有该行（或非 token 计费）才回落配置行基础价。
 */
export function resolvePublicDisplayBasePrices(args: {
  configInput: number | string | null | undefined
  configOutput: number | string | null | undefined
  pricingRow?: TokenBasePricingRow | null
}): { inputBase: number; outputBase: number } {
  const configInput = Math.max(0, finiteOr(args.configInput, 0))
  const configOutput = Math.max(0, finiteOr(args.configOutput, 0))
  const pricingRow = args.pricingRow ?? null
  const isTokenPricingRow =
    pricingRow !== null && ((pricingRow.billingMode ?? 'token') as string) === 'token'
  if (!isTokenPricingRow) return { inputBase: configInput, outputBase: configOutput }
  return {
    inputBase: Math.max(0, finiteOr(pricingRow.inputTokenPrice, configInput)),
    outputBase: Math.max(0, finiteOr(pricingRow.outputTokenPrice, configOutput)),
  }
}
