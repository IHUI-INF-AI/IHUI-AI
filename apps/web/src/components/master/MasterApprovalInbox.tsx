// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 总管 · 对话内审批卡（T-APPROVE-01，2026-12-04）。
 *
 * 之前：对话里说「删掉这个智能体」，总管返回 APPROVAL_REQUIRED 后只能回一句话，
 * 用户得自己跳到「待你确认」页；移动网页（/m/master）根本没有审批页，流程走不完。
 * 现在：卡片直接出现在输入框上方，输入名字确认就能办完；web 与移动网页共用同一件。
 *
 * 只做「看审批 → 输名确认 → 批准/拒绝」这一条闭环：
 * - 审批详情仍以 `/api/agent-registry/approvals/:id` 为准，不在前端猜影响面；
 * - 已处理/过期的审批只显示状态，不再给按钮；
 * - 名称必须逐字一致才允许提交，和「待你确认」页的后端闸同一口径。
 */
'use client'

import { useMemo } from 'react'

import type { ChatMessage } from '@/stores/chat'
import { MasterApprovalCard } from './approval-inbox-card'

/**
 * 从消息的工具记录里取「需要审批」的编号。
 *
 * 只认总管工具真实返回的 `error.code === 'APPROVAL_REQUIRED'` 与
 * `details.approvalId`；取不到就不出卡（不用文字猜、不从目标名反查）。
 */
export function approvalIdsFromMessages(messages: ChatMessage[]): string[] {
  const ids: string[] = []
  for (const message of messages) {
    for (const call of message.toolCalls ?? []) {
      const result = call.result as
        { error?: { code?: string; details?: { approvalId?: unknown } } } | undefined
      if (result?.error?.code !== 'APPROVAL_REQUIRED') continue
      const id = result.error.details?.approvalId
      if (typeof id === 'string' && id) ids.push(id)
    }
  }
  return Array.from(new Set(ids))
}

interface MasterApprovalInboxProps {
  messages: ChatMessage[]
}

/** 输入框上方的审批槽；最多直接铺 3 条，其余指到「待你确认」。 */
export function MasterApprovalInbox({ messages }: MasterApprovalInboxProps) {
  const ids = useMemo(() => approvalIdsFromMessages(messages), [messages])
  if (ids.length === 0) return null

  return (
    <div className="shrink-0 pt-2" data-testid="master-approval-inbox">
      {ids.slice(0, 3).map((id) => (
        <MasterApprovalCard key={id} approvalId={id} />
      ))}
      {ids.length > 3 && (
        <p className="mx-3 pb-2 text-size-caption text-master-ink-subtle">
          还有 {ids.length - 3} 条待确认，去「待你确认」一起处理。
        </p>
      )}
    </div>
  )
}
