// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍‌​​‌‌‌​‍‍‌​​‌‌‌‍‍‌​​​‌​‌‍‍​​‌​‌‌​‌‌‌‍‍​​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 限时活动价运行时解析(2026-12-21 立)。
 *
 * 唯一数据源 = `price_discount_schedules` 中已启用且处于时间窗口内的记录。
 * 缓存 30 秒,后台增删改活动后主动失效;查询失败回空表,让系统按日常基准价继续,
 * 不把计费/目录链路拖死。
 */
import { and, asc, eq, gt, lte } from 'drizzle-orm'
import { priceDiscountSchedules } from '@ihui/database'
import { dbRead } from '../db/index.js'
import {
  selectActivePointsPromotion,
  toActivePointsPromotion,
  type ActivePointsPromotion,
} from './points-promotion.js'

export const POINTS_PROMOTION_CACHE_TTL_MS = 30_000

let cache: { at: number; list: ActivePointsPromotion[] } | null = null
let loading: Promise<ActivePointsPromotion[]> | null = null

/** 后台活动新增/修改/删除/启停后调用,下一轮请求立即读到新活动。 */
export function invalidatePointsPromotions(): void {
  cache = null
}

/** 读取当前生效的活动列表(已校验折扣区间与时间窗口)。 */
export async function getActivePointsPromotions(
  force = false,
): Promise<ActivePointsPromotion[]> {
  if (!force && cache && Date.now() - cache.at < POINTS_PROMOTION_CACHE_TTL_MS) {
    return cache.list
  }
  if (loading) return loading

  loading = (async () => {
    const selectFace = (dbRead as unknown as { select?: unknown }).select
    if (typeof selectFace !== 'function') return []
    try {
      const now = new Date()
      const rows = await dbRead
        .select({
          id: priceDiscountSchedules.id,
          name: priceDiscountSchedules.name,
          modelId: priceDiscountSchedules.modelId,
          discountMultiplier: priceDiscountSchedules.discountMultiplier,
          startsAt: priceDiscountSchedules.startsAt,
          endsAt: priceDiscountSchedules.endsAt,
          enabled: priceDiscountSchedules.enabled,
        })
        .from(priceDiscountSchedules)
        .where(
          and(
            eq(priceDiscountSchedules.enabled, true),
            lte(priceDiscountSchedules.startsAt, now),
            gt(priceDiscountSchedules.endsAt, now),
          ),
        )
        .orderBy(asc(priceDiscountSchedules.startsAt))
      const nowMs = now.getTime()
      const list: ActivePointsPromotion[] = []
      for (const row of rows) {
        const active = toActivePointsPromotion(row, nowMs)
        if (active) list.push(active)
      }
      return list
    } catch {
      return []
    }
  })()

  try {
    const list = await loading
    cache = { at: Date.now(), list }
    return list
  } finally {
    loading = null
  }
}

/** 为模型挑选当前生效活动;全模型活动与模型专属活动同时命中时取最优惠。 */
export async function getActivePointsPromotionForModel(
  modelId: string,
  displayName?: string | null,
  extraAliases?: ReadonlyArray<string | null | undefined>,
): Promise<ActivePointsPromotion | null> {
  const promotions = await getActivePointsPromotions()
  return selectActivePointsPromotion(promotions, modelId, displayName, extraAliases)
}