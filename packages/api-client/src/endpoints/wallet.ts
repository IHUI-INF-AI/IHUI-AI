// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import type { ApiResult } from '@ihui/types'

import { fetchApi } from '../client.js'
import { buildQs, type PageData } from '../utils.js'

/** 智汇值账户摘要（1 元 = 100 智汇值；智汇值字段账内整数 1 单位 = 1 智汇值，佣金/提现字段仍为人民币分） */
export interface ZhihuiValueAccount {
  balanceCents: number
  dailyCents: number
  reservedCents: number
  frozenCents: number
  availableCents: number
  totalEarnedCents: number
  totalSpentCents: number
  level: number
  experience: number
  commissionTotalCents: number
  withdrawableCents: number
  withdrawalPendingCents: number
  withdrawnCents: number
}

/** 兼容旧命名：余额查询统一指向智汇值账户 */
export type WalletBalance = ZhihuiValueAccount

/**
 * 用户可见“智汇值”的唯一展示口径：可用总额 = 永久余额 + 今日赠送 - 预扣。
 * 页面不得直接展示 balanceCents，否则会漏掉当日赠送，导致资产总览、真钱账户和智汇值页数字不一致。
 */
export function availableZhihuiCents(
  account:
    | {
        balanceCents?: number | null
        availableCents?: number | null
        dailyCents?: number | null
        reservedCents?: number | null
      }
    | null
    | undefined,
): number {
  if (!account) return 0
  if (typeof account.availableCents === 'number' && Number.isFinite(account.availableCents)) {
    return Math.max(0, account.availableCents)
  }
  const balance =
    typeof account.balanceCents === 'number' && Number.isFinite(account.balanceCents)
      ? account.balanceCents
      : 0
  const daily =
    typeof account.dailyCents === 'number' && Number.isFinite(account.dailyCents)
      ? account.dailyCents
      : 0
  const reserved =
    typeof account.reservedCents === 'number' && Number.isFinite(account.reservedCents)
      ? account.reservedCents
      : 0
  return Math.max(0, balance + daily - reserved)
}

export interface WalletRecord {
  id: string
  /** 申请金额（分） */
  amount: number
  /** 实际到账金额（分，已扣手续费） */
  actualAmount?: number
  fee?: number
  balanceAfter?: number
  type: 'recharge' | 'withdraw' | 'consume' | 'refund' | 'commission'
  status: string
  payMethod: string | null
  remark: string | null
  description?: string | null
  createdAt: string
}

/** 读取智汇值账户（余额/每日赠送/预扣/冻结/累计/可提现口径一次取齐） */
export async function getZhihuiValueAccount(): Promise<ApiResult<ZhihuiValueAccount>> {
  return fetchApi<ZhihuiValueAccount>('/api/zhihui-value/account')
}

export async function getBalance(): Promise<ApiResult<WalletBalance>> {
  return fetchApi<WalletBalance>('/api/zhihui-value/account')
}

/**
 * 统一智汇值流水行（对齐 GET /api/zhihui-value/transactions）。
 * amountCents 有符号：入账为正、出账为负；单位「分」。
 */
export interface ZhihuiValueTransactionItem {
  id: string
  type: 'earn' | 'spend' | 'refund' | 'adjust' | 'expire' | 'transfer'
  source: string
  amountCents: number
  balanceAfterCents: number
  description: string | null
  referenceId?: string | null
  relatedOrderNo?: string | null
  createdAt: string
}

export interface ZhihuiValueTransactionsData {
  list: ZhihuiValueTransactionItem[]
  total: number
  page: number
  pageSize: number
}

/** 兼容旧命名：资金/智汇值流水统一走 /transactions */
export type MarginFlowItem = ZhihuiValueTransactionItem
export type MarginFlowsData = ZhihuiValueTransactionsData

export async function getZhihuiValueTransactions(query: {
  page: number
  pageSize: number
  type?: string
  source?: string
  keyword?: string
}): Promise<ApiResult<ZhihuiValueTransactionsData>> {
  return fetchApi<ZhihuiValueTransactionsData>(`/api/zhihui-value/transactions${buildQs(query)}`)
}

export async function getMarginFlows(query: {
  page: number
  limit: number
}): Promise<ApiResult<ZhihuiValueTransactionsData>> {
  return getZhihuiValueTransactions({ page: query.page, pageSize: query.limit })
}

export async function recharge(input: {
  amount: number
  payMethod: string
  couponId?: string
}): Promise<ApiResult<{ orderNo: string; payUrl?: string }>> {
  return fetchApi<{ orderNo: string; payUrl?: string }>('/api/zhihui-value/recharge', {
    method: 'POST',
    body: JSON.stringify(input),
  })
}

export async function withdraw(input: {
  amount: number
  account?: string
  accountType: string
  bankCardId?: string
}): Promise<ApiResult<{ success: boolean }>> {
  return fetchApi<{ success: boolean }>('/api/zhihui-value/withdraw', {
    method: 'POST',
    body: JSON.stringify(input),
  })
}

export async function getWithdrawRecords(
  query: { page?: number; pageSize?: number; status?: string } = {},
): Promise<ApiResult<PageData<WalletRecord>>> {
  return fetchApi<PageData<WalletRecord>>(`/api/zhihui-value/withdraw/records${buildQs(query)}`)
}

export async function getRechargeRecords(
  query: { page?: number; pageSize?: number; status?: string } = {},
): Promise<ApiResult<PageData<WalletRecord>>> {
  return fetchApi<PageData<WalletRecord>>(`/api/zhihui-value/recharge/records${buildQs(query)}`)
}

/** 单日消耗桶(date 为业务日 YYYY-MM-DD;缺日由服务端补零) */
export interface CreditsUsageBucket {
  date: string
  /** 当日消耗笔数 */
  count: number
  /** 当日消耗智汇值总量(单位:分,≥0) */
  points: number
  /** 当日新建会话数 */
  sessions: number
}

/** GET /api/zhihui-value/usage/daily 响应(按日消耗聚合,只读) */
export interface CreditsDailyUsage {
  days: number
  startDate: string
  endDate: string
  timezone: string
  buckets: CreditsUsageBucket[]
}

export async function getDailyCreditsUsage(
  query: { days?: number } = {},
): Promise<ApiResult<CreditsDailyUsage>> {
  return fetchApi<CreditsDailyUsage>(`/api/zhihui-value/usage/daily${buildQs(query)}`)
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/** 统一流水来源 → 业务中文（各端展示共用，不在页面各写一份）。 */
const SOURCE_LABELS: Record<string, string> = {
  recharge: '充值',
  wallet_consume: '消费',
  wallet_refund: '退款',
  wallet_expire: '过期',
  commission: '佣金',
  admin_adjust: '管理员调整',
  withdraw: '提现',
  withdraw_refund: '提现退回',
  order_rebate: '下单返利',
  sign_in: '每日签到',
  daily_grant: '每日赠送',
  task_reward: '任务奖励',
  invite_reward: '邀请奖励',
  mall_redeem: '智汇值商城兑换',
  'mall-refund': '智汇值商城退回',
  'mall-redeem': '智汇值商城兑换',
  fiat_exchange: '真钱账户兑换',
  signin: '每日签到',
  task: '任务奖励',
  invitation_reward: '邀请奖励',
  order_purchase: '订单消费奖励',
  vip_grant: '会员赠送',
  credit_purchase: '智汇值购买到账',
  credit_purchase_revoke: '智汇值退款扣回',
  ai_chat: 'AI 对话',
  ai_media: 'AI 媒体生成',
  skill_purchase: '技能购买',
  skill_refund: '技能退款',
  skill_author_share: '技能分成',
  skill_refund_clawback: '技能退款扣回',
  live_gift: '直播礼物',
  llm_chat: 'AI 对话',
  pool_chat: 'AI 对话',
  agent_workflow_chat: '智能体工作流',
  workspace_agent: '编程助手',
  crew_llm: '智能体团队',
  stock_analysis: '股票分析',
  ai_career_advice: 'AI 职业建议',
  order_compensate: '订单补偿扣回',
  api_call: 'API 调用',
  api_key_topup: 'API Key 充值',
  wallet_exchange_out: '转入 API Key',
}

export function zhihuiValueSourceLabel(source: string): string {
  return SOURCE_LABELS[source] ?? '智汇值变动'
}

/** 统一流水“说明”列的业务中文（不向用户暴露模型名、计费参数等内部技术串）。 */
const DETAIL_LABELS: Record<string, string> = {
  ai_chat: 'AI 对话用量结算',
  llm_chat: 'AI 对话用量结算',
  pool_chat: 'AI 对话用量结算',
  ai_media: 'AI 媒体生成用量结算',
  agent_workflow_chat: '智能体工作流用量结算',
  workspace_agent: '编程助手用量结算',
  crew_llm: '智能体团队用量结算',
  stock_analysis: '股票分析服务结算',
  ai_career_advice: 'AI 职业建议服务结算',
  api_call: '接口调用结算',
  recharge: '充值到账',
  api_key_topup: '充值到账',
  credit_purchase: '充值到账',
  sign_in: '每日签到奖励',
  signin: '每日签到奖励',
  daily_grant: '每日赠送',
  commission: '佣金入账',
  withdraw: '提现',
  withdraw_refund: '提现退回',
  mall_redeem: '智汇值商城兑换',
  'mall-redeem': '智汇值商城兑换',
  fiat_exchange: '真钱账户兑换',
  admin_adjust: '管理员调整',
}

export function zhihuiValueDetailLabel(source: string, description?: string | null): string {
  const text = (description ?? '').trim()
  // 纯中文短句（如管理员备注“活动补发”）可原样展示；带模型名/参数/路径的一律换成业务中文。
  const cleanChinese =
    text.length > 0 &&
    text.length <= 32 &&
    /[\u4e00-\u9fff]/.test(text) &&
    /^[\u4e00-\u9fff0-9，。！？、：；（）()·\s+-]+$/.test(text)
  if (cleanChinese) return text
  return DETAIL_LABELS[source] ?? zhihuiValueSourceLabel(source)
}
