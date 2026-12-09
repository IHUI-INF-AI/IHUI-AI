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

import { useCallback, useEffect, useMemo, useState } from 'react'
import { CheckCircle2, Loader2, ShieldAlert } from 'lucide-react'

import type { ChatMessage } from '@/stores/chat'
import { refreshMasterPendingCount } from '@/hooks/use-master-pending-count'

interface ApprovalView {
  id: string
  action?: string
  status: string
  definitionId?: string
  definitionName?: string
  definitionVersion?: number
  impactSnapshot?: Record<string, unknown>
  expiresAt?: string
  reason?: string | null
  errorMessage?: string | null
}

interface ImpactFinding {
  domain?: string
  count?: number
  hint?: string
}

interface ApiBody<T> {
  code: number
  message: string
  errorCode?: string
  data?: T
}

async function api<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(path, {
    ...init,
    credentials: 'include',
    headers: {
      'content-type': 'application/json',
      'X-Requested-With': 'XMLHttpRequest',
      ...(init?.headers ?? {}),
    },
  })
  const body = (await response.json()) as ApiBody<T>
  if (!response.ok || body.code !== 0) {
    throw new Error(body.errorCode ? `${body.errorCode}: ${body.message}` : body.message)
  }
  return body.data as T
}

function findingsOf(value: unknown): ImpactFinding[] {
  return Array.isArray(value) ? (value as ImpactFinding[]) : []
}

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

type CardState = 'loading' | 'ready' | 'deciding' | 'done' | 'rejected' | 'error' | 'hidden'

interface MasterApprovalCardProps {
  approvalId: string
}

function MasterApprovalCard({ approvalId }: MasterApprovalCardProps) {
  const [approval, setApproval] = useState<ApprovalView | null>(null)
  const [state, setState] = useState<CardState>('loading')
  const [typedName, setTypedName] = useState('')
  const [message, setMessage] = useState('')

  useEffect(() => {
    let alive = true
    void (async () => {
      try {
        const detail = await api<ApprovalView>(
          `/api/agent-registry/approvals/${encodeURIComponent(approvalId)}`,
        )
        if (!alive) return
        setApproval(detail)
        // 已批准/已执行/已过期的历史卡不再占地方；只有本地刚办完的那次保留结果态。
        setState(detail.status === 'pending' ? 'ready' : 'hidden')
      } catch (error) {
        if (!alive) return
        setState('error')
        setMessage(error instanceof Error ? error.message : '审批详情读取失败')
      }
    })()
    return () => {
      alive = false
    }
  }, [approvalId])

  const definitionName = approval?.definitionName ?? ''
  const canConfirm = Boolean(definitionName) && typedName.trim() === definitionName
  const findings = findingsOf(approval?.impactSnapshot?.findings)

  const decide = useCallback(
    async (kind: 'approve' | 'reject') => {
      if (!approval || state === 'deciding') return
      setState('deciding')
      setMessage('')
      try {
        if (kind === 'approve') {
          await api(`/api/agent-registry/approvals/${encodeURIComponent(approval.id)}/approve`, {
            method: 'POST',
            body: JSON.stringify({ typedName: definitionName, reason: '总管对话内确认' }),
          })
          setState('done')
          setMessage('已确认，删除已执行。')
        } else {
          await api(`/api/agent-registry/approvals/${encodeURIComponent(approval.id)}/reject`, {
            method: 'POST',
            body: JSON.stringify({ reason: '总管对话内取消' }),
          })
          setState('rejected')
          setMessage('已取消，不会删除。')
        }
        // 决策已落地:立刻刷新全局角标,不等下一拍(2026-12-09)。
        refreshMasterPendingCount()
        // 原实现在这里派发 master:registry-changed,但全仓没有任何监听方
        // (桌面事件链路守门判定为死派发:确认后别处不会刷新)。按守门给出的
        // 合法修法移除;列表刷新由各面板进入时 reload 与审批页 10s 轮询兜底。
        // 若后续要做跨面板即时联动,应在 MasterRegistryConsole 统一挂监听,
        // 而不是在这里单边派发。
      } catch (error) {
        setState('error')
        setMessage(error instanceof Error ? error.message : '提交失败')
      }
    },
    [approval, definitionName, state],
  )

  if (state === 'hidden') return null

  if (state === 'loading') {
    return (
      <div className="mx-3 mb-2 flex items-center gap-2 rounded-lg border border-master-soft-4 bg-master-canvas px-3 py-2 text-size-caption text-master-ink-subtle">
        <Loader2 className="h-3.5 w-3.5 animate-spin" />
        正在读取审批…
      </div>
    )
  }

  if (state === 'error' && !approval) {
    return (
      <div className="mx-3 mb-2 rounded-lg border border-master-red-soft bg-master-canvas px-3 py-2 text-size-caption text-master-red">
        审批详情没读成：{message}
      </div>
    )
  }

  if (!approval) return null

  return (
    <div
      className="mx-3 mb-2 rounded-lg border border-master-gold-soft bg-master-canvas px-3 py-2.5"
      data-testid="master-approval-card"
    >
      <div className="flex items-start gap-2">
        <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-master-gold" />
        <div className="min-w-0 flex-1">
          <p className="text-size-label font-medium leading-5 text-master-ink">
            删除「{definitionName || '未命名智能体'}」需要你确认
          </p>
          <p className="mt-0.5 text-size-caption leading-5 text-master-ink-subtle">
            确认后 30 天内可恢复；正在跑的任务或未收口的审批可能阻断。
          </p>

          {findings.length > 0 && (
            <ul className="mt-1.5 space-y-0.5 text-size-caption leading-5 text-master-ink-muted">
              {findings.slice(0, 3).map((finding, index) => (
                <li key={`${finding.domain ?? 'impact'}-${index}`}>
                  {finding.domain ?? '影响'}
                  {typeof finding.count === 'number' ? ` ${finding.count}` : ''}
                  {finding.hint ? ` · ${finding.hint}` : ''}
                </li>
              ))}
            </ul>
          )}

          {state === 'ready' || state === 'deciding' ? (
            <>
              <input
                value={typedName}
                onChange={(event) => setTypedName(event.target.value)}
                placeholder={`输入「${definitionName}」确认`}
                aria-label="输入智能体名称确认删除"
                className="mt-2 w-full rounded-md border border-master-line-2 bg-master-surface px-2.5 py-1.5 text-size-label text-master-ink outline-none placeholder:text-master-ink-faint focus:border-master-ink-faint"
              />
              <div className="mt-2 flex items-center gap-2">
                <button
                  type="button"
                  disabled={!canConfirm || state === 'deciding'}
                  onClick={() => void decide('approve')}
                  className="inline-flex items-center gap-1 rounded-md bg-master-ink px-3 py-1.5 text-size-caption font-medium text-master-surface transition disabled:cursor-not-allowed disabled:opacity-40"
                >
                  {state === 'deciding' ? <Loader2 className="h-3 w-3 animate-spin" /> : null}
                  确认删除
                </button>
                <button
                  type="button"
                  disabled={state === 'deciding'}
                  onClick={() => void decide('reject')}
                  className="rounded-md border border-master-line-2 px-3 py-1.5 text-size-caption text-master-ink-muted transition hover:bg-master-soft-2 disabled:opacity-40"
                >
                  不删了
                </button>
              </div>
            </>
          ) : null}

          {message && (
            <p
              className={`mt-1.5 inline-flex items-center gap-1 text-size-caption ${
                state === 'done' ? 'text-master-green' : 'text-master-ink-subtle'
              }`}
            >
              {state === 'done' ? <CheckCircle2 className="h-3 w-3" /> : null}
              {message}
            </p>
          )}
        </div>
      </div>
    </div>
  )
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
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
