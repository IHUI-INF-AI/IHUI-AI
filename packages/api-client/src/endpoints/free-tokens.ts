// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 免费额度雷达端点封装（2026-11-30 立）。
 *
 * 后端：apps/api/src/routes/free-tokens.ts，前缀 /api/free-tokens，全部需登录。
 *
 * 三条纪律，调用方别绕：
 * 1. 金额一律整数分（amountCents / todayCents / myMonthCents），展示自己乘 100 除 100，
 *    别在中间层再用浮点元，四舍五入会在汇总处差几毛。
 * 2. summary.unpricedCount 是「折不出人民币」的条数，不是「额度为零」；页面必须
 *    如实解释（原文额度照展示），不能只报一个总额就完事。
 * 3. claim 只是「我今天领了这份」的记账，不代用户点厂商按钮；文案写「标记为已领」。
 */
import type { ApiResult } from '@ihui/types'
import { fetchApi } from '../client.js'

/** 领取节奏。once = 一次性新用户福利。 */
export type FreeTokenCadence = 'daily' | 'weekly' | 'monthly' | 'once'

/** 卡牌亮度。paper 未领 / lit 点亮 / blue 蓝 / gold 金 / rainbow 闪。 */
export type FreeTokenCardLevel = 'paper' | 'lit' | 'blue' | 'gold' | 'rainbow'

/** 一条在架（或已结束）的免费额度条目。 */
export interface FreeTokenOffer {
  id: string
  provider: string
  title: string
  cadence: FreeTokenCadence
  category: string
  /** 原文额度，如「每月 100 万 tokens」；算不出折价时这是唯一可信口径 */
  amountText: string | null
  /** 折成人民币的整数分；0 = 算不出，别当免费 */
  amountCents: number
  /** 折价依据，如「按官方 10 元买 2000 积分折算」 */
  amountBasis: string | null
  howToClaim: string
  whereUsable: string | null
  threshold: string | null
  validUntil: string | null
  deadline: string | null
  claimUrl: string | null
  claimMode: string | null
  verifyStatus: string
  verifyUrl: string | null
  /** 官方页原话快照（巡查用它判断活动是否还在） */
  quote: string | null
  status: string
  baseLevel: FreeTokenCardLevel
  endedAt: string | null
  verifiedAt: string | null
  /** 当前用户在本周期是否已标记领取 */
  claimed: boolean
  /** 当前用户这张卡的等级 */
  cardLevel: FreeTokenCardLevel
  /** 当前用户累计有效领取次数 */
  streakCount: number
}

/** 汇总（首屏轻量版 / 列表版共用形状的超集）。 */
export interface FreeTokenSummary {
  todayCents: number
  unpricedCount: number
  activeCount: number
  myMonthCents: number
  myCardCount?: number
  nextRefreshAt: string
  serverNow: string
}

/** GET /offers 响应。 */
export interface FreeTokenOffersResponse {
  offers: FreeTokenOffer[]
  groups: {
    daily: FreeTokenOffer[]
    weekly: FreeTokenOffer[]
    monthly: FreeTokenOffer[]
    once: FreeTokenOffer[]
    ended: FreeTokenOffer[]
  }
  summary: FreeTokenSummary
}

/** POST /offers/:id/claim 响应。 */
export interface FreeTokenClaimResponse {
  claimed: true
  /** 本周期之前已领过（幂等命中，不重复计数） */
  alreadyClaimed: boolean
  amountCents: number
  cardLevel: FreeTokenCardLevel
  streakCount: number
}

/** DELETE /offers/:id/claim 响应。 */
export interface FreeTokenRevokeResponse {
  revoked: true
  cardLevel: FreeTokenCardLevel | null
  streakCount: number
}

/** 收集册里的一张卡。 */
export interface FreeTokenCard {
  id: string
  offerId: string
  provider: string
  title: string
  cadence: FreeTokenCadence
  amountCents: number
  amountText: string | null
  claimUrl: string | null
  level: FreeTokenCardLevel
  streakCount: number
  firstLitAt: string
  lastLitAt: string
  /** 活动已结束 = 绝版章 */
  ended: boolean
  endedAt: string | null
  endLabel: string | null
  sortKey: number
}

/** GET /cards 响应。 */
export interface FreeTokenCardsResponse {
  cards: FreeTokenCard[]
  stats: {
    total: number
    rainbow: number
    gold: number
    blue: number
    lit: number
    ended: number
  }
}

/** 在架条目（可按节奏与状态筛）。 */
export async function listFreeTokenOffers(options?: {
  cadence?: FreeTokenCadence
  status?: 'active' | 'ended' | 'all'
  limit?: number
}): Promise<ApiResult<FreeTokenOffersResponse>> {
  return fetchApi<FreeTokenOffersResponse>('/api/free-tokens/offers', {
    params: {
      cadence: options?.cadence,
      status: options?.status,
      limit: options?.limit,
    },
  })
}

/** 只取汇总（首屏轻量，不拉全量条目）。 */
export async function getFreeTokenSummary(): Promise<ApiResult<FreeTokenSummary>> {
  return fetchApi<FreeTokenSummary>('/api/free-tokens/summary')
}

/** 标记本周期已领（幂等：同一周期重复调用不重复计数）。 */
export async function claimFreeTokenOffer(
  offerId: string,
): Promise<ApiResult<FreeTokenClaimResponse>> {
  return fetchApi<FreeTokenClaimResponse>(
    `/api/free-tokens/offers/${encodeURIComponent(offerId)}/claim`,
    { method: 'POST' },
  )
}

/** 撤销本周期的领取（点错时用，已领历史不受影响）。 */
export async function revokeFreeTokenClaim(
  offerId: string,
): Promise<ApiResult<FreeTokenRevokeResponse>> {
  return fetchApi<FreeTokenRevokeResponse>(
    `/api/free-tokens/offers/${encodeURIComponent(offerId)}/claim`,
    { method: 'DELETE' },
  )
}

/** 我的收集册（后端已按亮度排序，绝版垫底）。 */
export async function listFreeTokenCards(): Promise<ApiResult<FreeTokenCardsResponse>> {
  return fetchApi<FreeTokenCardsResponse>('/api/free-tokens/cards')
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
