// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
'use client'

/**
 * 总管待拍板队列的动作出口（Y1-Q2-01，2027-01-01）。
 *
 * 统一队列只负责把「确认/驳回打哪个地址、带什么 body」交给调用方，所有写动作
 * 继续走既有后端闸门（审批单 typedName + 重跑预检 / 总管预检摘要重核 + 受限令牌）。
 * 成功后立刻刷新全站共享计数，角标与首屏队列不等下一拍。
 */

import type { MasterPendingItem } from '@ihui/shared/utils/master-pending'
import { refreshMasterPendingCount } from '@/hooks/use-master-pending-count'

import { masterApi } from './master-api'

export type MasterPendingAction = 'confirm' | 'reject'

export async function submitMasterPendingAction(
  item: MasterPendingItem,
  action: MasterPendingAction,
): Promise<void> {
  const endpoint = action === 'confirm' ? item.confirmEndpoint : item.rejectEndpoint
  if (!item.confirmable || !endpoint) {
    throw new Error('PENDING_NOT_ACTIONABLE')
  }
  const body = (action === 'confirm' ? item.confirmBody : item.rejectBody) ?? {}
  await masterApi(endpoint, {
    method: 'POST',
    body: JSON.stringify(body),
  })
  refreshMasterPendingCount()
}

/** 把后端错误翻成词条键：预检漂移单独提示「内容已变，请重新发起」。 */
export function masterPendingErrorKey(error: unknown): string {
  const message = error instanceof Error ? error.message : String(error ?? '')
  if (message.includes('CONFIRMATION_STALE')) return 'stale'
  if (message.includes('CONFIRMATION_EXPIRED') || message.includes('APPROVAL_EXPIRED')) {
    return 'expired'
  }
  return 'failed'
}
