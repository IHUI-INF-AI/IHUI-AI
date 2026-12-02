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

/**
 * 「让 AI 帮我领」的可用性（2026-12-01）。
 *
 * 只有后端配方库里登记过的厂商才回 available:true。没登记的一律 false，
 * 前端就不要给按钮——给一个点了必然失败的入口，比没有入口更伤人。
 */
export interface FreeTokenAgentClaim {
  available: boolean
  recipeKey?: string
  /** guided 只带路不代点；auto 会代点 */
  level?: 'guided' | 'auto'
  /** 这一档到底能替人做到哪一步，原样展示，不吹成全自动 */
  capability?: string
  /** 撞上登录墙时给用户的提示 */
  loginHint?: string
}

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
  /** 客户端深链（如 workbuddy://）：非空时先尝试唤起本机客户端 */
  deepLink: string | null
  /** 官网下载页：深链唤不起时的兜底落点 */
  downloadUrl: string | null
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
  /** 「让 AI 帮我领」的可用性；服务端没给就是没有，按不可用处理 */
  agentClaim?: FreeTokenAgentClaim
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

/** 存入号池的结果：enabled=false 表示渠道没注册，行存下来了但不会被调用。 */
export interface FreeTokenPoolSaveResponse {
  id?: string
  providerCode?: string
  keyPrefix?: string
  enabled: boolean
  note: string
}

/**
 * 把领到的密钥存进项目号池（2026-12-03）。
 *
 * 只有真正落进 `ai_relay_key_pool` 才叫「项目能用上」——
 * 领了额度却只停在页面上，等于没用。
 */
export async function saveFreeTokenOfferToPool(
  offerId: string,
  payload: { apiKey: string; providerCode?: string; priority?: number },
): Promise<ApiResult<FreeTokenPoolSaveResponse>> {
  return fetchApi<FreeTokenPoolSaveResponse>(
    `/api/free-tokens/offers/${encodeURIComponent(offerId)}/pool`,
    { method: 'POST', body: JSON.stringify(payload) },
  )
}

/** 代领任务状态。needs_login / needs_human 是「停着等人」，不是失败。 */
export type FreeTokenClaimRunStatus =
  'queued' | 'running' | 'needs_login' | 'needs_human' | 'succeeded' | 'failed' | 'cancelled'

/** 一条代领任务。 */
export interface FreeTokenClaimRun {
  id: string
  offerId: string
  recipeKey: string
  status: FreeTokenClaimRunStatus
  /** 走到第几步（从 1 开始，0 = 还没开始） */
  stepIndex: number
  stepTotal: number
  /** 当前这一步的人话说明 */
  stepLabel: string | null
  /** 停在 needs_login / needs_human 时给人看的一句原因 */
  needsHumanReason: string | null
  error: string | null
  finishedAt: string | null
  createdAt: string
  /** 人点过「我已经处理好了」的时间；点了之后执行器会立刻往下走 */
  resumeRequestedAt: string | null
  capability: string | null
  successHint: string | null
  loginHint: string | null
  /** 最近几步的执行记录，卡住时照着它排查 */
  logs: Array<{ at?: string; step?: number; label?: string; ok?: boolean; detail?: string }>
  /** 成功时服务端已补记领取；这里回卡册等级与连续次数 */
  claim: { cardLevel: FreeTokenCardLevel; streakCount: number; amountCents: number } | null
}

/** POST /offers/:id/agent-claim 响应。 */
export interface StartFreeTokenAgentClaimResponse {
  runId: string
  recipeKey: string
  level: 'guided' | 'auto'
  capability: string
}

/**
 * 发起一次「让 AI 帮我去领」。
 *
 * 失败不是异常而是常态：没配方的厂商 422、本机已有任务在跑 409。调用方要把
 * 服务端那句话原样展示，别自己翻译成「网络错误」。
 */
export async function startFreeTokenAgentClaim(
  offerId: string,
): Promise<ApiResult<StartFreeTokenAgentClaimResponse>> {
  return fetchApi<StartFreeTokenAgentClaimResponse>(
    `/api/free-tokens/offers/${encodeURIComponent(offerId)}/agent-claim`,
    { method: 'POST' },
  )
}

/** 轮询代领进度（建议 2 秒一次，任务结束就停）。 */
export async function getFreeTokenAgentClaimRun(
  runId: string,
): Promise<ApiResult<FreeTokenClaimRun>> {
  return fetchApi<FreeTokenClaimRun>(`/api/free-tokens/agent-claim/${encodeURIComponent(runId)}`)
}

/** 人在窗口里做完了扫码/验证码/实名，点这一下让执行器立刻继续。 */
export async function resumeFreeTokenAgentClaim(
  runId: string,
): Promise<ApiResult<{ resumed: true }>> {
  return fetchApi<{ resumed: true }>(
    `/api/free-tokens/agent-claim/${encodeURIComponent(runId)}/resume`,
    { method: 'POST' },
  )
}

/** 提报的处理状态：pending 排队中 / processing 抓取中 / accepted 已收录 / rejected 已驳回。 */
export type FreeTokenReportStatus = 'pending' | 'processing' | 'accepted' | 'rejected'

/** 一条我提报的线索。 */
export interface FreeTokenReport {
  id: string
  url: string
  note: string | null
  providerHint: string | null
  status: FreeTokenReportStatus
  /** 驳回原因：提报人最需要看到的就是这一句，别只说「没通过」 */
  rejectReason: string | null
  candidateId: string | null
  createdAt: string
  reviewedAt: string | null
}

/** POST /reports 响应。 */
export interface FreeTokenReportCreateResponse {
  id: string | null
  status: 'pending'
  message: string
  createdAt: string
}

/**
 * 提报一条羊毛。
 *
 * 要登录才收：不是为了挡人，是为了能回答「你报的这条为什么没收录」。
 * 提报不等于收录——它只进队列，预筛、硬毙、模型判定、准入门一个都不少。
 */
export async function createFreeTokenReport(input: {
  url: string
  note?: string
  providerHint?: string
}): Promise<ApiResult<FreeTokenReportCreateResponse>> {
  return fetchApi<FreeTokenReportCreateResponse>('/api/free-tokens/reports', {
    method: 'POST',
    body: JSON.stringify(input),
  })
}

/** 我提报过的线索（含处理结果与驳回理由）。 */
export async function listMyFreeTokenReports(): Promise<ApiResult<{ reports: FreeTokenReport[] }>> {
  return fetchApi<{ reports: FreeTokenReport[] }>('/api/free-tokens/reports/mine')
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
