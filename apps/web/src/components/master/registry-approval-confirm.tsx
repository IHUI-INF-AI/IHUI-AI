// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 删除确认弹窗（2026-12-10 O76 第四刀，从 registry-console-shared 抽出）：
 * 复用 feedback/Modal 的视觉参数但不经聚合入口，避免总管页拖着整套组件图编译。
 */
'use client'

import { useCallback, useRef } from 'react'
import { AlertTriangle } from 'lucide-react'
import { useTranslations } from 'next-intl'

import { useMasterOverlayTrap } from './use-master-overlay-trap'
import { stripInternalIds } from './master-utils'
import { formatMoment, impactDetails, impactSummary } from './registry-console-meta'
import { REGISTRY_DELETE_OVERLAY_ID, type ApprovalView } from './registry-console-types'
import { Button } from '@ihui/ui-react'

interface ApprovalConfirmDialogProps {
  open: boolean
  name: string
  approval: ApprovalView | null
  deciding: 'approve' | 'reject' | null
  onCancel: () => void
  onConfirm: () => void
  onReject: () => void
}

/**
 * 删除确认统一走屏幕居中的 Modal，不再用右侧抽屉。
 * 这里刻意复用 feedback/Modal 的视觉参数（遮罩、居中、圆角、危险按钮），
 * 但不经由 feedback 的聚合入口，避免总管页拖着整套组件图一起编译。
 */
export function ApprovalConfirmDialog(props: ApprovalConfirmDialogProps) {
  if (!props.open) return null
  return <ApprovalConfirmDialogBody {...props} />
}

function ApprovalConfirmDialogBody({
  name,
  approval,
  deciding,
  onCancel,
  onConfirm,
  onReject,
}: Omit<ApprovalConfirmDialogProps, 'open'>) {
  const t = useTranslations('registryConsole')
  const busy = deciding !== null
  const panelRef = useRef<HTMLDivElement>(null)
  // 浮层层栈 + 焦点圈定：Tab 留在确认框内，关闭后焦点归还触发按钮；
  // 处理中按 Esc 消费掉但不打断，避免重复提交删除/驳回。
  const handleEscape = useCallback(() => {
    if (!busy) onCancel()
  }, [busy, onCancel])
  useMasterOverlayTrap(REGISTRY_DELETE_OVERLAY_ID, panelRef, handleEscape)

  const details = impactDetails(approval?.impactSnapshot, t)
  const reason = stripInternalIds(approval?.reason?.trim() ?? '')

  return (
    <div
      className="fixed inset-0 z-modal flex items-center justify-center bg-black/70 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="approval-delete-title"
    >
      <div
        ref={panelRef}
        className="w-full max-w-md rounded-lg bg-master-canvas p-5 shadow-elevation-lg"
      >
        <div className="flex items-start gap-2 pr-2">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-destructive" />
          <div className="min-w-0 flex-1">
            <h2 id="approval-delete-title" className="section-title leading-none tracking-tight">
              {t('confirmDeleteTitle')}
            </h2>
            <p className="mt-3 text-size-body-sm leading-6 text-master-ink-muted">
              {t('confirmDeleteBody', { name: name || t('thisAgent') })}
            </p>
            {approval?.requestedAt && (
              <p className="mt-2 text-size-caption text-master-ink-muted">
                {t('requestedAt', { time: formatMoment(approval.requestedAt, t) })}
                {approval.definitionVersion
                  ? t('definitionVersionTag', { version: approval.definitionVersion })
                  : ''}
              </p>
            )}
            {reason && (
              <p className="mt-1 break-words text-size-caption text-master-ink-muted">
                {t('reasonPrefix', { reason })}
              </p>
            )}
          </div>
        </div>

        <div className="mt-4 rounded-md bg-foreground/[0.03] px-3 py-2.5">
          <p className="text-size-label font-medium text-master-ink">
            {impactSummary(approval?.impactSnapshot, t)}
          </p>
          {details.length > 0 ? (
            <ul className="mt-1.5 space-y-0.5 text-size-caption leading-5 text-master-ink-muted">
              {details.map((item, index) => (
                <li key={`${index}-${item}`}>· {item}</li>
              ))}
            </ul>
          ) : (
            <p className="mt-1 text-size-caption leading-5 text-master-ink-muted">
              {t('recheckHint')}
            </p>
          )}
        </div>

        <div className="mt-5 flex flex-wrap justify-end gap-2">
          <Button
            variant="bare"
            size="xs"
            type="button"
            onClick={onCancel}
            disabled={busy}
            className=" rounded-md border border-line-container bg-foreground/5 px-3 text-label font-medium text-master-ink-muted transition-colors hover:bg-foreground/10 hover:text-master-ink disabled:opacity-50"
          >
            {t('handleLater')}
          </Button>
          <Button
            variant="bare"
            size="xs"
            type="button"
            onClick={onReject}
            disabled={busy}
            className=" rounded-md border border-line-container bg-master-canvas px-3 text-label font-medium text-master-ink-muted transition-colors hover:bg-foreground/10 hover:text-master-ink disabled:opacity-50"
          >
            {deciding === 'reject' ? t('rejecting') : t('rejectDelete')}
          </Button>
          {/* button-exempt: 总管页刻意不引组件库，避免把整套组件图拖进首屏编译（文件头注已登记该决定） */}
          <Button
            variant="bare"
            size="auto"
            type="button"
            onClick={onConfirm}
            disabled={busy}
            className="h-7 rounded-md bg-destructive px-3 text-label font-medium text-primary-foreground hover:opacity-90 disabled:opacity-50"
          >
            {deciding === 'approve' ? t('deleting') : t('confirmDelete')}
          </Button>
        </div>
      </div>
    </div>
  )
}
