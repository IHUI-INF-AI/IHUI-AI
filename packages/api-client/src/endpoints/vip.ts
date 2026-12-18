// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import type { ApiResult, VipCompareRow } from '@ihui/types'

import { fetchApi } from '../client.js'
import { buildQs, type PageData } from '../utils.js'
import type { VipOrderResult, VipPayInfo } from './member.js'

export interface VipLevel {
  id: string
  levelName: string
  levelValue: number
  price: number
  durationDays: number
  benefits?: Record<string, unknown> | null
  status: number
  sortOrder: number
  firstPurchaseDiscountBps?: number
  renewalDiscountBps?: number
  createdAt?: string
  updatedAt?: string
}

export interface VipBenefit {
  id: string
  title: string
  description: string
  icon: string | null
  level: number
  category: string
}

export interface MembershipInfo {
  userId: string
  level: number
  levelName: string
  startTime: string
  expireTime: string | null
  isPermanent: boolean
  isActive: boolean
  daysRemaining: number
}

/** 智汇值总览（单位：分；展示时 ÷100 保留两位小数） */
export interface PointsInfo {
  balanceCents: number
  totalEarnedCents: number
  totalSpentCents: number
  todaySignedIn: boolean
  continuousDays: number
}

export interface Coupon {
  id: string
  name: string
  type: 'discount' | 'deduction'
  value: number
  minAmount: number
  category: string | null
  startTime: string
  expireTime: string
  status: 'unused' | 'used' | 'expired'
  usedAt: string | null
}

/**
 * 后端真身:apps/api/src/routes/vip.ts 的 GET /vip/levels 返回 success({ items: levels }),
 * data 是 `{ items }` 包一层的对象而非裸数组(2026-11-06 逐字核对修正;此前泛型写成 VipLevel[]
 * 导致调用方 `.data.map` 结构上永远取不到档位)。
 */
export async function getVipLevels(): Promise<ApiResult<{ items: VipLevel[] }>> {
  return fetchApi<{ items: VipLevel[] }>('/api/vip/levels')
}

/** 佣金台账一行。金额一律按分存储，展示时再换算。 */
export interface ReferralCommissionRow {
  id: string
  orderNo: string | null
  productId: string | null
  paidCents: number
  commissionCents: number
  commissionBps: number
  status: string
  createdAt: string
}

/** 佣金三档汇总：待结算、已结算、已冲销。 */
export interface ReferralSummary {
  pendingCents: number
  settledCents: number
  reversedCents: number
  pendingCount: number
  settledCount: number
  reversedCount: number
}

/** 推广中心整体视图。 */
export interface ReferralOverview {
  code: string
  summary: ReferralSummary
  commissions: ReferralCommissionRow[]
}

/**
 * GET /api/vip/referral/me —— 推广人自助查询（需登录）。
 * 返回推广码、佣金汇总与最近明细；首次访问会顺带登记本人的推广码。
 */
export async function getMyReferral(): Promise<ApiResult<ReferralOverview>> {
  return fetchApi<ReferralOverview>('/api/vip/referral/me')
}

/**
 * GET /api/vip-compare —— 三档 VIP 权益对比行。
 * 后端真身 apps/api/src/routes/vip.ts:250-256:`success(rows)`,rows 为裸数组
 * (feature + basic/premium/enterprise 三列取值 ✓/—),行类型复用 @ihui/types 的
 * VipCompareRow(app-growth.ts:89)⇒ data = VipCompareRow[],与 RN 共享屏同一份契约。
 */
export async function getVipCompare(): Promise<ApiResult<VipCompareRow[]>> {
  return fetchApi<VipCompareRow[]>('/api/vip-compare')
}

export async function getVipBenefits(
  query: { level?: number } = {},
): Promise<ApiResult<VipBenefit[]>> {
  // 后端缺失
  return fetchApi<VipBenefit[]>(`/vip/benefits${buildQs(query)}`)
}

/** 后端 user_vips 行(字段名与 MembershipInfo 不同,必须在此归一)。 */
interface VipMineRow {
  userId?: string
  levelValue?: number
  levelName?: string
  startTime?: string
  endTime?: string | null
  status?: number
}

export async function getMembershipInfo(): Promise<ApiResult<MembershipInfo | null>> {
  const res = await fetchApi<{ vip: VipMineRow | null }>('/api/vip/my')
  if (!res.success) return res
  const row = res.data.vip
  if (!row) return { ...res, data: null }
  const end = row.endTime ? new Date(row.endTime) : null
  const endMs = end && !Number.isNaN(end.getTime()) ? end.getTime() : null
  const isActive = row.status === 1 && (endMs === null || endMs > Date.now())
  return {
    ...res,
    data: {
      userId: row.userId ?? '',
      level: row.levelValue ?? 0,
      levelName: row.levelName ?? '',
      startTime: row.startTime ?? '',
      expireTime: row.endTime ?? null,
      isPermanent: false,
      isActive,
      daysRemaining: endMs === null ? 0 : Math.max(0, Math.ceil((endMs - Date.now()) / 86_400_000)),
    },
  }
}

export async function getPoints(): Promise<ApiResult<PointsInfo>> {
  const [acc, today] = await Promise.all([
    fetchApi<{
      availableCents?: number
      balanceCents?: number
      totalEarnedCents?: number
      totalSpentCents?: number
    }>('/api/zhihui-value/account'),
    fetchApi<{ signedIn?: boolean; consecutiveDays?: number }>(
      '/api/zhihui-value/checkin/today',
    ).catch(() => null),
  ])
  if (!acc.success) return acc as unknown as ApiResult<PointsInfo>
  const d = acc.data ?? {}
  const t = today && today.success ? today.data : null
  return {
    ...acc,
    data: {
      balanceCents: d.availableCents ?? d.balanceCents ?? 0,
      totalEarnedCents: d.totalEarnedCents ?? 0,
      totalSpentCents: d.totalSpentCents ?? 0,
      todaySignedIn: Boolean(t?.signedIn),
      continuousDays: t?.consecutiveDays ?? 0,
    },
  }
}

export async function signIn(): Promise<
  ApiResult<{
    points: number
    continuousDays: number
  }>
> {
  const res = await fetchApi<{
    record?: { rewardPoints?: number; consecutiveDays?: number }
  }>('/api/zhihui-value/checkin', { method: 'POST' })
  if (!res.success) return res
  return {
    ...res,
    data: {
      points: res.data.record?.rewardPoints ?? 0,
      continuousDays: res.data.record?.consecutiveDays ?? 0,
    },
  }
}

export async function getCoupons(
  query: { page?: number; pageSize?: number; status?: string } = {},
): Promise<ApiResult<PageData<Coupon>>> {
  return fetchApi<PageData<Coupon>>(`/api/coupons/verify${buildQs(query)}`)
}

/**
 * POST /api/vip/order —— 创建 VIP 订单 + 预下单。
 * 后端真身 apps/api/src/routes/vip.ts:345:
 * success({ orderId, orderNo, amount, vipLevelId, quantity, payInfo }),与 member.ts 的
 * VipOrderResult 逐字对账(2026-11-06)。quantity 缺省 1,与端内旧封装 upgradeVip 行为一致。
 */
export async function upgradeVip(
  vipLevelId: string,
  input: { paymentMethod?: string; quantity?: number; openId?: string } = {},
): Promise<ApiResult<VipOrderResult>> {
  return fetchApi<VipOrderResult>('/api/vip/order', {
    method: 'POST',
    body: JSON.stringify({ vipLevelId, quantity: 1, ...input }),
  })
}

/**
 * GET /api/vip/order/:orderNo/payinfo —— 获取支付参数(prepay_id 过期时重新预下单)。
 * 后端真身 apps/api/src/routes/vip.ts:374-435:三个出口分别为
 * success({ status: 'paid' }) / success({ status: <order.status> }) /
 * success({ status: 'pending', payInfo }),⇒ data = { status: string; payInfo?: VipPayInfo }。
 */
export async function getVipOrderPayInfo(
  orderNo: string,
): Promise<ApiResult<{ status: string; payInfo?: VipPayInfo }>> {
  return fetchApi<{ status: string; payInfo?: VipPayInfo }>(`/api/vip/order/${orderNo}/payinfo`)
}

/** 续费提醒单行：状态与折扣由后端按共享层口径算好，端内只负责展示。 */
export interface RenewalReminderRow {
  userVipId: string
  vipLevelId: string | null
  levelName: string | null
  endTime: string
  state: 'not_due' | 'due_soon' | 'expired'
  daysLeft: number
  discountBps: number
}

/**
 * GET /api/vip/renewal-reminder —— 当前账号仍有效会员卡的到期提醒。
 * 三端共用同一份判定，禁止端内自行按 endTime 重算天数或折扣。
 */
export async function getVipRenewalReminders(): Promise<ApiResult<{ reminders: RenewalReminderRow[] }>> {
  return fetchApi<{ reminders: RenewalReminderRow[] }>('/api/vip/renewal-reminder')
}

/** 漏斗五层，顺序即漏斗顺序（与共享层 FUNNEL_STAGES 同一份口径）。 */
export interface FunnelTrackInput {
  stage: string
  productId?: string
  channel?: string
  orderNo?: string
  amountCents?: number
}

/**
 * POST /api/vip/funnel/track —— 上报一条漏斗事件。
 * 曝光允许匿名（未登录也会记一条空用户事件），其余层不带登录态就只是缺 userId。
 * 端内不判断层名合法性，认不出的层名由后端拒绝并返回 400。
 */
export async function trackFunnelEvent(
  input: FunnelTrackInput,
): Promise<ApiResult<{ accepted: boolean; stage: string }>> {
  return fetchApi<{ accepted: boolean; stage: string }>('/api/vip/funnel/track', {
    method: 'POST',
    body: JSON.stringify(input),
  })
}

export interface FunnelStageStat {
  stage: string
  events: number
  amountCents: number
}

export interface FunnelConversion {
  from: string
  to: string
  fromEvents: number
  toEvents: number
  rate: number
}

export interface FunnelSummary {
  from: string
  to: string
  stages: FunnelStageStat[]
  conversions: FunnelConversion[]
  totalAmountCents: number
}

/**
 * GET /api/vip/funnel/summary —— 五层事件量、层间转化率与实收合计。
 * 转化率一律由后端算，端内不得自行用 events 相除（口径会散）。
 */
export async function getFunnelSummary(
  params: { days?: number } = {},
): Promise<ApiResult<FunnelSummary>> {
  return fetchApi<FunnelSummary>(`/api/vip/funnel/summary${buildQs(params)}`)
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
