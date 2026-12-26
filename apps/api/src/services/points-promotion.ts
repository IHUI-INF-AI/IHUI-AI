// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 限时活动价纯函数(2026-12-21 立)。
 *
 * 定价红线:
 *   · 日常倍率固定为成本×3(DB 已按此写入),不做任何展示换算;
 *   · 只有真实限时活动可以低于日常价,活动折扣下限 0.60(即成本×1.8),保留正毛利;
 *   · 展示倍率 = 实际扣费倍率,同一个逻辑模型跨平台/号池渠道统一匹配同一活动。
 */
import { pointsMultiplierLookupKeys } from './points-multiplier.js'

/** 活动折扣下限:0.60 = 6 折 = 成本×1.8,仍保留成本 80% 的毛利。 */
export const MIN_PROMOTION_DISCOUNT_MULTIPLIER = 0.6
/** 折扣上限 1.0(原价);大于 1 视为无效,不允许活动加价。 */
export const MAX_PROMOTION_DISCOUNT_MULTIPLIER = 1

export interface PromotionScheduleLike {
  id: string
  name: string
  modelId: string | null
  discountMultiplier: string | number
  startsAt: Date | string
  endsAt: Date | string
  enabled: boolean
}

export interface ActivePointsPromotion {
  id: string
  name: string
  modelId: string | null
  /** 0.60 = 6 折 */
  discountMultiplier: number
  startsAt: string
  endsAt: string
  /** 预计算的活动匹配键(全模型活动为空数组) */
  matchKeys: string[]
}

export interface PublicPointsPromotion {
  id: string
  name: string
  discountMultiplier: number
  /** 面向用户展示的折扣文案,如 "6折" / "7.5折" */
  discountLabel: string
  startsAt: string
  endsAt: string
}

function toTimeMs(value: Date | string): number {
  const t = value instanceof Date ? value.getTime() : Date.parse(value)
  return Number.isFinite(t) ? t : Number.NaN
}

/**
 * 校验并归一化活动折扣。非法值返回 null(活动不生效,fail-closed),
 * 防止误填 0.1 折或 >1 的加价把定价链路带偏。
 */
export function parsePromotionDiscount(value: unknown): number | null {
  if (value === null || value === undefined || value === '') return null
  const n = typeof value === 'number' ? value : Number(value)
  if (!Number.isFinite(n)) return null
  if (n < MIN_PROMOTION_DISCOUNT_MULTIPLIER || n > MAX_PROMOTION_DISCOUNT_MULTIPLIER) return null
  return Number(n.toFixed(2))
}

/** 折扣 → 中文折数("6折"/"7.5折")。 */
export function promotionDiscountLabel(discountMultiplier: number): string {
  const fold = Number((discountMultiplier * 10).toFixed(2))
  return `${fold}折`
}

/** 调度行 → 当前生效的活动对象;未启用/不在窗口/折扣越界返回 null。 */
export function toActivePointsPromotion(
  row: PromotionScheduleLike,
  nowMs: number = Date.now(),
): ActivePointsPromotion | null {
  if (!row.enabled) return null
  const startsAt = toTimeMs(row.startsAt)
  const endsAt = toTimeMs(row.endsAt)
  if (!Number.isFinite(startsAt) || !Number.isFinite(endsAt)) return null
  if (startsAt > nowMs || endsAt <= nowMs) return null
  const discount = parsePromotionDiscount(row.discountMultiplier)
  if (discount === null) return null
  const modelId = row.modelId?.trim() || null
  return {
    id: row.id,
    name: row.name,
    modelId,
    discountMultiplier: discount,
    startsAt: new Date(startsAt).toISOString(),
    endsAt: new Date(endsAt).toISOString(),
    matchKeys: modelId ? pointsMultiplierLookupKeys(modelId) : [],
  }
}

function matchesPromotion(promo: ActivePointsPromotion, targetKeys: ReadonlySet<string>): boolean {
  if (!promo.modelId) return true
  return promo.matchKeys.some((key) => targetKeys.has(key))
}

/**
 * 为模型挑选当前生效活动。匹配规则与倍率覆盖同源(完整名/裸名/紧凑名/已登记别名),
 * 保证平台行与号池行命中同一活动;多个活动同时命中时取对用户最优惠(折扣最低)的一个。
 */
export function selectActivePointsPromotion(
  promotions: readonly ActivePointsPromotion[],
  modelId: string,
  displayName?: string | null,
  extraAliases?: ReadonlyArray<string | null | undefined>,
): ActivePointsPromotion | null {
  if (promotions.length === 0) return null
  const targetKeys = new Set<string>()
  for (const key of pointsMultiplierLookupKeys(modelId, displayName)) targetKeys.add(key)
  for (const alias of extraAliases ?? []) {
    if (!alias) continue
    for (const key of pointsMultiplierLookupKeys(alias)) targetKeys.add(key)
  }
  let chosen: ActivePointsPromotion | null = null
  for (const promo of promotions) {
    if (!matchesPromotion(promo, targetKeys)) continue
    if (
      !chosen ||
      promo.discountMultiplier < chosen.discountMultiplier ||
      (promo.discountMultiplier === chosen.discountMultiplier && promo.endsAt > chosen.endsAt)
    ) {
      chosen = promo
    }
  }
  return chosen
}

/** 活动对象 → 对外公开元数据(不含匹配键)。 */
export function toPublicPointsPromotion(promo: ActivePointsPromotion): PublicPointsPromotion {
  return {
    id: promo.id,
    name: promo.name,
    discountMultiplier: promo.discountMultiplier,
    discountLabel: promotionDiscountLabel(promo.discountMultiplier),
    startsAt: promo.startsAt,
    endsAt: promo.endsAt,
  }
}

/** 活动折后价/倍率相对采购成本的最低加成倍数(与折扣下限 0.60 同一口径)。 */
const MIN_PROMOTION_COST_MARKUP = 1.8

/**
 * 对基础倍率应用活动折扣。0(免费)保持 0;无活动/原价活动返回基础值;
 * 结果保留两位小数,与界面展示和实际扣费使用同一数值。
 *
 * 传入 costPer1k(输入/输出两侧较高的采购成本,分/千 token)时:
 * 活动折后倍率不得低于成本×1.8;日常倍率本身已低于保底线时退回日常倍率,
 * 不借活动亏钱,也不允许活动价高于日常价。成本缺失(0/null)沿用原折扣。
 */
export function applyPromotionToMultiplier(
  baseMultiplier: number,
  discountMultiplier?: number | null,
  costPer1k?: number | null,
): number {
  if (!Number.isFinite(baseMultiplier) || baseMultiplier <= 0) return baseMultiplier
  if (discountMultiplier === null || discountMultiplier === undefined) return baseMultiplier
  if (discountMultiplier >= 1) return baseMultiplier
  const discounted = Number((baseMultiplier * discountMultiplier).toFixed(2))
  const cost =
    typeof costPer1k === 'number' && Number.isFinite(costPer1k) ? costPer1k : 0
  if (cost <= 0) return discounted
  const floor = Number((cost * MIN_PROMOTION_COST_MARKUP).toFixed(2))
  return Math.max(discounted, Math.min(baseMultiplier, floor))
}

/**
 * 对按单位计价的价格(媒体分/张、分/秒、分/次,或分项 token 费率分/千 token)
 * 应用同一活动折扣,保留两位小数。
 *
 * 2026-12-22 加固:活动折后价不得低于成本×1.8(与折扣下限 0.60 同一口径)。
 * 传入 costUnitPrice 时:
 *   · 日常价本身就是成本×3 的,折后正好成本×1.8,照常打折;
 *   · 日常价低于成本×3 的历史行,折后不得跌破成本×1.8,跌破时退回日常价(不借活动亏钱);
 *   · 成本缺失(0/null)不猜,沿用原折扣。
 */
export function applyPromotionToUnitPrice(
  baseUnitPrice: number,
  discountMultiplier?: number | null,
  costUnitPrice?: number | null,
  precision = 2,
): number {
  if (!Number.isFinite(baseUnitPrice) || baseUnitPrice <= 0) return baseUnitPrice
  if (discountMultiplier === null || discountMultiplier === undefined) return baseUnitPrice
  if (discountMultiplier >= 1) return baseUnitPrice
  const round = (v: number) => {
    const factor = 10 ** precision
    return Math.round((v + Number.EPSILON) * factor) / factor
  }
  const discounted = round(baseUnitPrice * discountMultiplier)
  const cost =
    typeof costUnitPrice === 'number' && Number.isFinite(costUnitPrice) ? costUnitPrice : 0
  if (cost <= 0) return discounted
  const floor = round(cost * MIN_PROMOTION_COST_MARKUP)
  // 日常价已低于保底线时最多退回日常价,不允许活动价高于日常价。
  return Math.max(discounted, Math.min(baseUnitPrice, floor))
}

export interface SplitTokenPromotionRates {
  inputPointsPer1k: number
  outputPointsPer1k: number
  inputCostPer1k: number
  outputCostPer1k: number
  costBasis: 'config' | 'points_3x'
}

/**
 * 分项计费模型(TTS / :batch / 普通 token)的活动折后费率。
 * 2026-12-26 收敛到单一来源：后台、消费端扣费、公开目录与网关 calculateCost 共用。
 */
export function applySplitTokenPromotion(
  rates: SplitTokenPromotionRates,
  discountMultiplier?: number | null,
): { inputPointsPer1k: number; outputPointsPer1k: number } {
  const inputCost = rates.costBasis === 'config' ? rates.inputCostPer1k : null
  const outputCost = rates.costBasis === 'config' ? rates.outputCostPer1k : null
  return {
    inputPointsPer1k: applyPromotionToUnitPrice(
      rates.inputPointsPer1k,
      discountMultiplier,
      inputCost,
      6,
    ),
    outputPointsPer1k: applyPromotionToUnitPrice(
      rates.outputPointsPer1k,
      discountMultiplier,
      outputCost,
      6,
    ),
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
