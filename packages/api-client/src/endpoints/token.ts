// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import type { ApiResult } from '@ihui/types'

import { fetchApi } from '../client.js'
import { buildQs, type PageData } from '../utils.js'
import { zhihuiValueSourceLabel } from './wallet.js'

export interface TokenBalance {
  /** 可用智汇值（分）：永久余额 + 今日赠送剩余 − 预扣占用 */
  balanceCents: number
  /** 永久余额（分） */
  permanentCents: number
  /** 今日赠送剩余（分） */
  dailyCents: number
  /** 预扣占用（分） */
  reservedCents: number
  /** 提现冻结（分） */
  frozenCents: number
  /** 累计获得（分） */
  totalEarnedCents: number
  /** 累计消耗（分） */
  totalSpentCents: number
}

export interface TokenFlowItem {
  id: string
  agentName: string
  modelName: string
  token: number
  amount: number
  createdAt: string
}

export type TokenFlowQuery = {
  range?: string
  page?: number
  pageSize?: number
  from?: string
  to?: string
}

export async function getTokenBalance(): Promise<ApiResult<TokenBalance>> {
  const res = await fetchApi<{
    balanceCents: number
    dailyCents: number
    reservedCents: number
    frozenCents: number
    availableCents: number
    totalEarnedCents: number
    totalSpentCents: number
  }>('/api/zhihui-value/account')
  if (!res.success) return res
  const d = res.data
  return {
    ...res,
    data: {
      balanceCents: d.availableCents,
      permanentCents: d.balanceCents,
      dailyCents: d.dailyCents,
      reservedCents: d.reservedCents,
      frozenCents: d.frozenCents,
      totalEarnedCents: d.totalEarnedCents,
      totalSpentCents: d.totalSpentCents,
    },
  }
}

export async function getTokenFlows(
  query: TokenFlowQuery = {},
): Promise<ApiResult<PageData<TokenFlowItem>>> {
  const page = query.page ?? 1
  const pageSize = query.pageSize ?? 20
  const res = await fetchApi<{
    list: Array<{
      id: string
      amountCents: number
      description: string | null
      createdAt: string
      source: string
    }>
    total: number
  }>(`/api/zhihui-value/transactions${buildQs({ page, pageSize })}`)
  if (!res.success) return res
  return {
    ...res,
    data: {
      list: res.data.list.map((f) => ({
        id: f.id,
        agentName: f.description ?? zhihuiValueSourceLabel(f.source),
        modelName: '',
        token: Math.abs(f.amountCents),
        amount: f.amountCents,
        createdAt: f.createdAt,
      })),
      total: res.data.total,
    },
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
