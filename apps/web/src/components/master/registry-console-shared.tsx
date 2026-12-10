// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 总管注册台的内层件（2026-12-10 O76 第三刀）：
 * 视图类型、审批/删除影响文案与删除确认弹窗，从 MasterRegistryConsole.tsx 原样抽出。
 */
'use client'

import { useEffect } from 'react'

import { hasHan, stripInternalIds } from './master-utils'
import { isTopOverlay, popOverlay, pushOverlay } from '@/lib/overlay-stack'
import { AlertTriangle } from 'lucide-react'

/** 工作区视图（2026-12-08 补 collab）：抽屉与 /m/master 页签共用这一份枚举。 */
export type ConsoleView = 'artifacts' | 'chat' | 'tasks' | 'registry' | 'approvals' | 'collab'

export const REGISTRY_DELETE_OVERLAY_ID = 'master-registry-delete-dialog'

export interface DefinitionView {
  id: string
  name: string
  displayName: string
  scope: string
  status: string
  version: number
  role: string
  tools: string[]
  isBuiltin: boolean
  updatedAt: string
  deletedAt?: string | null
  purgeAfter?: string | null
}

export interface ApprovalView {
  id: string
  action?: string
  status: string
  definitionId?: string
  definitionName?: string
  definitionVersion?: number
  requestedAt?: string
  decidedAt?: string | null
  consumedAt?: string | null
  expiresAt?: string
  reason?: string | null
  impactHash?: string
  impactSnapshot?: Record<string, unknown>
  errorMessage?: string | null
}

export interface MasterProfileView {
  displayName: string
  defaultDisplayName?: string
  maxLength?: number
  isCustom?: boolean
}

export const DEFAULT_MASTER_NAME = '总管'

export function statusText(status: string) {
  if (status === 'active') return '可用'
  if (status === 'disabled') return '已停用'
  if (status === 'deleted') return '已删除'
  return status
}

/** 审批记录时间，用用户能直接对照的本地时间。 */
export function formatMoment(value?: string) {
  if (!value) return '刚刚'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  return `${date.getMonth() + 1} 月 ${date.getDate()} 日 ${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`
}

/** 到期时间带“前”，历史记录时间不带。 */
export function formatWhen(value?: string) {
  if (!value) return '尽快确认'
  return `${formatMoment(value)} 前`
}

export function approvalStatusText(status: string) {
  if (status === 'pending') return '等你确认'
  if (status === 'approved') return '已批准，执行中'
  if (status === 'consumed') return '已执行'
  if (status === 'rejected') return '已拒绝'
  if (status === 'expired') return '已过期'
  if (status === 'failed') return '执行失败'
  return '状态未知'
}

export function approvalStatusStyle(status: string) {
  if (status === 'consumed') return 'bg-master-green-soft text-master-green'
  if (status === 'approved') return 'bg-master-gold-soft text-master-gold'
  if (status === 'rejected' || status === 'failed') return 'bg-master-red-soft text-master-red'
  return 'bg-master-soft text-master-ink-muted'
}

export interface ImpactFinding {
  domain?: string
  count?: number
  hint?: string
}

export function findingsOf(value: unknown): ImpactFinding[] {
  return Array.isArray(value) ? (value as ImpactFinding[]) : []
}

/** 审批列表只给一句人话，详细项留给弹窗。 */
export function impactSummary(snapshot?: Record<string, unknown>): string {
  if (!snapshot) return '删除前会重新检查运行、任务和会话引用'
  const blocking = findingsOf(snapshot.blocking)
  const warnings = findingsOf(snapshot.warnings)
  const unverified = findingsOf(snapshot.unverified)
  const parts: string[] = []
  if (blocking.length > 0) parts.push(`${blocking.length} 个阻断项`)
  if (warnings.length > 0) parts.push(`${warnings.length} 个提醒`)
  if (unverified.length > 0) parts.push(`${unverified.length} 个未验证`)
  return parts.length > 0 ? `影响检查：${parts.join('、')}` : '影响检查：没有发现阻断项'
}

export function impactDetails(snapshot?: Record<string, unknown>): string[] {
  if (!snapshot) return []
  const blocking = findingsOf(snapshot.blocking)
  const warnings = findingsOf(snapshot.warnings)
  const unverified = findingsOf(snapshot.unverified)
  return [
    ...blocking.map((item) => `阻断：${item.hint || item.domain || '有引用'}`),
    ...warnings.map((item) => `提醒：${item.hint || item.domain || '有引用'}`),
    ...unverified.map((item) => `未验证：${item.domain || '未知范围'}`),
  ].slice(0, 5)
}

/** 审批目标优先用中文展示名；找不到时明确说“已停用或已删除”，不甩英文 slug。 */
export function approvalDisplayName(item: ApprovalView, names: Record<string, string>): string {
  const mapped = item.definitionId ? names[item.definitionId] : ''
  if (mapped) return mapped
  if (item.definitionName && hasHan(item.definitionName)) return item.definitionName
  return '一个已停用或已删除的智能体'
}

/**
 * 删除确认统一走屏幕居中的 Modal，不再用右侧抽屉。
 * 这里刻意复用 feedback/Modal 的视觉参数（遮罩、居中、圆角、危险按钮），
 * 但不经由 feedback 的聚合入口，避免总管页拖着整套组件图一起编译。
 */
export function ApprovalConfirmDialog({
  open,
  name,
  approval,
  deciding,
  onCancel,
  onConfirm,
  onReject,
}: {
  open: boolean
  name: string
  approval: ApprovalView | null
  deciding: 'approve' | 'reject' | null
  onCancel: () => void
  onConfirm: () => void
  onReject: () => void
}) {
  const busy = deciding !== null
  useEffect(() => {
    if (!open) return
    pushOverlay(REGISTRY_DELETE_OVERLAY_ID)
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !busy) {
        if (!isTopOverlay(REGISTRY_DELETE_OVERLAY_ID)) return
        onCancel()
      }
    }
    document.addEventListener('keydown', onKeyDown)
    return () => {
      popOverlay(REGISTRY_DELETE_OVERLAY_ID)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [busy, onCancel, open])

  if (!open) return null
  const details = impactDetails(approval?.impactSnapshot)
  const reason = stripInternalIds(approval?.reason?.trim() ?? '')

  return (
    <div
      className="fixed inset-0 z-modal flex items-center justify-center bg-black/70 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="approval-delete-title"
    >
      <div className="w-full max-w-md rounded-lg border border-master-line bg-master-canvas p-5 shadow-elevation-lg">
        <div className="flex items-start gap-2 pr-2">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-destructive" />
          <div className="min-w-0 flex-1">
            <h2
              id="approval-delete-title"
              className="text-lg font-semibold leading-none tracking-tight"
            >
              确认删除
            </h2>
            <p className="mt-3 text-size-body-sm leading-6 text-master-ink-muted">
              将删除「{name || '这个智能体'}」，删除后不能恢复。
            </p>
            {approval?.requestedAt && (
              <p className="mt-2 text-size-caption text-master-ink-muted">
                发起于 {formatWhen(approval.requestedAt).replace(' 前', '')}
                {approval.definitionVersion ? ` · 定义版本 v${approval.definitionVersion}` : ''}
              </p>
            )}
            {reason && (
              <p className="mt-1 break-words text-size-caption text-master-ink-muted">
                发起原因：{reason}
              </p>
            )}
          </div>
        </div>

        <div className="mt-4 rounded-md border border-master-line bg-foreground/[0.03] px-3 py-2.5">
          <p className="text-size-label font-medium text-master-ink">
            {impactSummary(approval?.impactSnapshot)}
          </p>
          {details.length > 0 ? (
            <ul className="mt-1.5 space-y-0.5 text-size-caption leading-5 text-master-ink-muted">
              {details.map((item, index) => (
                <li key={`${index}-${item}`}>· {item}</li>
              ))}
            </ul>
          ) : (
            <p className="mt-1 text-size-caption leading-5 text-master-ink-muted">
              删除前会再检查一次，新的引用会挡住这次操作。
            </p>
          )}
        </div>

        <div className="mt-5 flex flex-wrap justify-end gap-2">
          <button
            type="button"
            onClick={onCancel}
            disabled={busy}
            className="h-7 rounded-md border border-master-line bg-foreground/5 px-3 text-label font-medium text-master-ink-muted transition-colors hover:bg-foreground/10 hover:text-master-ink disabled:opacity-50"
          >
            稍后处理
          </button>
          <button
            type="button"
            onClick={onReject}
            disabled={busy}
            className="h-7 rounded-md border border-master-line bg-master-canvas px-3 text-label font-medium text-master-ink-muted transition-colors hover:bg-foreground/10 hover:text-master-ink disabled:opacity-50"
          >
            {deciding === 'reject' ? '正在拒绝…' : '拒绝删除'}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={busy}
            className="h-7 rounded-md bg-destructive px-3 text-label font-medium text-primary-foreground hover:opacity-90 disabled:opacity-50"
          >
            {deciding === 'approve' ? '正在删除…' : '确认删除'}
          </button>
        </div>
      </div>
    </div>
  )
}
