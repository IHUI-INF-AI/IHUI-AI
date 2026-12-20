// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 每日赠送额度（zcode 式“当天有效”）的只读口径与对外状态。
 *
 * 唯一真相源是 user_points.daily_points(今天还剩) + daily_points_date(归属业务日)；
 * 发放/重置的唯一实现是 db/gamification-queries.ensureDailyCreditRow（懒触发、跨日覆盖、
 * 幂等），本文件只做读封装，不再实现第二份日界或重置逻辑。
 *
 * 2026-12-09 定价重构：额度不再全员同额，免费档 20/天，会员按 vip_levels
 * ai_budget_defaults.dailyPoints（创作者 100 / 专业 300 / 操盘手·企业 500）。
 */

import { DAILY_GRANT_POINTS } from '../constants/daily-credits.js'
import { ensureDailyCreditRow, resolveDailyGrantPoints } from '../db/gamification-queries.js'
import { bizDayKey, bizDayStartUtc } from '../utils/biz-day.js'

export { DAILY_GRANT_POINTS }

export interface UserPointsBalanceView {
  points: number
  dailyPoints: number
  dailyPointsDate: string | null
  reservedPoints?: number
}

/** 统一智汇值账户表的原始字段视图（与 UserPointsBalanceView 数值同单位，均为「分」）。 */
export interface ZhihuiValueBalanceView {
  balanceCents: number
  dailyCents: number
  dailyDate: string | null
  reservedCents?: number
}

type PointsBalanceView = UserPointsBalanceView | ZhihuiValueBalanceView

function normalizeBalanceView(row: PointsBalanceView): {
  permanent: number
  daily: number
  date: string | null
  reserved: number
} {
  if ('balanceCents' in row) {
    return {
      permanent: row.balanceCents,
      daily: row.dailyCents,
      date: row.dailyDate,
      reserved: Math.max(0, row.reservedCents ?? 0),
    }
  }
  return {
    permanent: row.points,
    daily: row.dailyPoints,
    date: row.dailyPointsDate,
    reserved: Math.max(0, row.reservedPoints ?? 0),
  }
}

export interface DailyCreditState {
  /** 该额度所属业务日 YYYY-MM-DD（Asia/Shanghai，见 utils/biz-day） */
  date: string
  /** 当天发放总量（免费 20 / 创作者 100 / 专业 300 / 操盘手·企业 500） */
  granted: number
  /** 当天已用掉 */
  used: number
  /** 当天还剩；跨日归零，不结转 */
  remaining: number
  /** 本次赠送失效时刻（次日 00:00 Asia/Shanghai，ISO 8601） */
  expiresAt: string
}

/** 积分行 → 今日赠送状态（纯函数：调用方已经拿到对齐后的行时不必再查一次库）。 */
export function dailyCreditStateOf(
  row: UserPointsBalanceView,
  at: Date = new Date(),
  grantPoints: number = DAILY_GRANT_POINTS,
): DailyCreditState {
  const today = bizDayKey(at)
  // 跨日未刷新(或从未发放)的行不得把昨天剩的算成今天可用。
  const aligned = row.dailyPointsDate === today
  const remaining = aligned ? Math.max(0, row.dailyPoints) : 0
  // 脏数据保护：历史行若 remaining 反而大于当档额度，按 remaining 抬 granted，used 不为负。
  const granted = aligned ? Math.max(grantPoints, remaining) : grantPoints
  return {
    date: aligned ? today : (row.dailyPointsDate ?? today),
    granted,
    // 未对齐 = 今天还没发也没用，used 必须为 0（不能拿 granted - remaining 推成 100）。
    used: aligned ? granted - remaining : 0,
    remaining,
    expiresAt: bizDayStartUtc(-1, at).toISOString(),
  }
}

/** 今日赠送额度状态（读前先对齐业务日，离线一天回来也只会拿到当天那一份）。 */
export async function getDailyCreditState(
  userId: string,
  at: Date = new Date(),
): Promise<DailyCreditState> {
  const row = await ensureDailyCreditRow(userId, at)
  const grantPoints = await resolveDailyGrantPoints(userId, at)
  return dailyCreditStateOf(row, at, grantPoints)
}

export interface SpendableBalance {
  /** 永久/充值余额（不随日界变化；负数表示已发生但尚未补缴的欠费） */
  permanent: number
  /** 今日赠送剩余（消费优先从这里扣，跨日作废） */
  daily: number
  /** 已冻结、尚未结算的积分（并发请求预扣） */
  reserved?: number
  /** 余额预检实际可用总额 = max(0, permanent + daily - reserved) */
  available: number
}

/**
 * 可消费余额（余额预检与用户可见余额的唯一口径）。
 * 任何“够不够付这笔”的判断都必须用它，只读 permanent 会把每天 100 的赠送挡在门外。
 */
export async function getSpendableBalance(
  userId: string,
  at: Date = new Date(),
): Promise<SpendableBalance> {
  const row = await ensureDailyCreditRow(userId, at)
  // 永久余额允许为负:上游已发生、冻结不足时形成的欠费记在这里,
  // 后续充值/赠送先抵消欠费;对外仍把 available 夹到 0,不允许继续透支。
  const permanent = row.points
  const daily = row.dailyPointsDate === bizDayKey(at) ? Math.max(0, row.dailyPoints) : 0
  const reserved = Math.max(0, row.reservedPoints ?? 0)
  return {
    permanent,
    daily,
    reserved,
    available: Math.max(0, permanent + daily - reserved),
  }
}

/** 积分行 → 总可用；口径与 spend 的 balance_after 一致（跨日未刷新的赠送额不计入，负数欠费夹到 0）。 */
export function availableOf(
  row: PointsBalanceView,
  at: Date = new Date(),
): number {
  // 永久余额允许为负:上游已发生、冻结不足时形成的欠费记在这里,
  // 后续充值/赠送先抵消欠费;对外仍把 available 夹到 0,不允许继续透支。
  const view = normalizeBalanceView(row)
  const daily = view.date === bizDayKey(at) ? Math.max(0, view.daily) : 0
  return Math.max(0, view.permanent + daily - view.reserved)
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
