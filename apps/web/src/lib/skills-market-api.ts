// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { apiOrThrow } from '@/lib/api'
import type {
  SkillMarketListResponse,
  SkillInstallResponse,
  SkillRating,
  SkillMarketQuery,
  SkillRateRequest,
  SkillPublishRequest,
  SkillMarketEntry,
  SkillSubscriptionResponse,
  SkillNotification,
  SkillPurchaseResponse,
  SkillEarningsResponse,
  SkillPayoutManifestResponse,
  SkillMyPurchasesResponse,
  SkillRefundRequestCreateResponse,
} from '@ihui/shared/skills/market'

export const SKILL_MARKET_PAGE_SIZE = 20

export function fetchSkillsMarket(params: SkillMarketQuery): Promise<SkillMarketListResponse> {
  const qs = new URLSearchParams({
    page: String(params.page ?? 1),
    pageSize: String(params.pageSize ?? SKILL_MARKET_PAGE_SIZE),
  })
  if (params.q) qs.set('q', params.q)
  if (params.tag) qs.set('tag', params.tag)
  return apiOrThrow<SkillMarketListResponse>(`/api/skills/market?${qs.toString()}`)
}

export function installSkill(name: string): Promise<SkillInstallResponse> {
  return apiOrThrow<SkillInstallResponse>(`/api/skills/${encodeURIComponent(name)}/install`, {
    method: 'POST',
  })
}

export interface InstalledSkillSummary {
  name: string
}

export function fetchInstalledSkills(): Promise<{
  skills: InstalledSkillSummary[]
  total: number
}> {
  return apiOrThrow<{ skills: InstalledSkillSummary[]; total: number }>('/api/skills')
}

/** 购买并安装付费 skill；免费/已购/作者本人调用也不会重复扣款。 */
export function purchaseSkill(name: string): Promise<SkillPurchaseResponse> {
  return apiOrThrow<SkillPurchaseResponse>(`/api/skills/${encodeURIComponent(name)}/purchase`, {
    method: 'POST',
  })
}

/** 当前用户的技能分成收益（金额单位：分）。 */
export function fetchSkillEarnings(): Promise<SkillEarningsResponse> {
  return apiOrThrow<SkillEarningsResponse>('/api/skills/market/earnings')
}

/** 当前作者自己的月度结算参考；只读，不发起提现或付款。 */
export function fetchMySkillSettlement(month?: string): Promise<SkillPayoutManifestResponse> {
  const qs = month ? `?month=${encodeURIComponent(month)}` : ''
  return apiOrThrow<SkillPayoutManifestResponse>(`/api/skills/market/settlement/me${qs}`)
}

/** 当前买家的购买记录与最近一次退款申请。 */
export function fetchMySkillPurchases(): Promise<SkillMyPurchasesResponse> {
  return apiOrThrow<SkillMyPurchasesResponse>('/api/skills/market/purchases')
}

/** 提交退款申请；只落申请，不立即退款。 */
export function requestSkillRefund(
  purchaseId: string,
  reason: string,
): Promise<SkillRefundRequestCreateResponse> {
  return apiOrThrow<SkillRefundRequestCreateResponse>(
    `/api/skills/market/purchases/${encodeURIComponent(purchaseId)}/refund-request`,
    {
      method: 'POST',
      body: JSON.stringify({ reason }),
    },
  )
}

export function rateSkill(name: string, body: SkillRateRequest): Promise<SkillRating> {
  return apiOrThrow<SkillRating>(`/api/skills/${encodeURIComponent(name)}/rate`, {
    method: 'POST',
    body: JSON.stringify(body),
  })
}

export function fetchSkillRatings(name: string): Promise<SkillRating[]> {
  return apiOrThrow<SkillRating[]>(`/api/skills/${encodeURIComponent(name)}/ratings`)
}

export function publishSkill(body: SkillPublishRequest): Promise<SkillMarketEntry> {
  return apiOrThrow<SkillMarketEntry>(`/api/skills/market`, {
    method: 'POST',
    body: JSON.stringify(body),
  })
}

export function subscribeSkill(name: string): Promise<SkillSubscriptionResponse> {
  return apiOrThrow<SkillSubscriptionResponse>(
    `/api/skills/${encodeURIComponent(name)}/subscribe`,
    {
      method: 'POST',
    },
  )
}

export function unsubscribeSkill(name: string): Promise<SkillSubscriptionResponse> {
  return apiOrThrow<SkillSubscriptionResponse>(
    `/api/skills/${encodeURIComponent(name)}/subscribe`,
    {
      method: 'DELETE',
    },
  )
}

export function fetchSkillSubscription(name: string): Promise<SkillSubscriptionResponse> {
  return apiOrThrow<SkillSubscriptionResponse>(
    `/api/skills/${encodeURIComponent(name)}/subscription`,
  )
}

export function fetchSkillNotifications(): Promise<SkillNotification[]> {
  return apiOrThrow<SkillNotification[]>(`/api/skills/notifications`)
}

export function markSkillNotificationsRead(): Promise<{ marked: number }> {
  return apiOrThrow<{ marked: number }>(`/api/skills/notifications/read`, {
    method: 'POST',
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
