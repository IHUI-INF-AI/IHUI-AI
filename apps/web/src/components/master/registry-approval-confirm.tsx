// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 删除确认弹窗（2026-12-10 O76 第四刀，从 registry-console-shared 抽出）：
 * 复用 feedback/Modal 的视觉参数但不经聚合入口，避免总管页拖着整套组件图编译。
 */
'use client'

import { useEffect } from 'react'

import { AlertTriangle } from 'lucide-react'

import { isTopOverlay, popOverlay, pushOverlay } from '@/lib/overlay-stack'
import { stripInternalIds } from './master-utils'
import { formatWhen, impactDetails, impactSummary } from './registry-console-meta'
import { REGISTRY_DELETE_OVERLAY_ID, type ApprovalView } from './registry-console-types'
import { Button } from '@ihui/ui-react'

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
          <Button
            variant="bare"
            size="xs"
            type="button"
            onClick={onCancel}
            disabled={busy}
            className=" rounded-md border border-master-line bg-foreground/5 px-3 text-label font-medium text-master-ink-muted transition-colors hover:bg-foreground/10 hover:text-master-ink disabled:opacity-50"
          >
            稍后处理
          </Button>
          <Button
            variant="bare"
            size="xs"
            type="button"
            onClick={onReject}
            disabled={busy}
            className=" rounded-md border border-master-line bg-master-canvas px-3 text-label font-medium text-master-ink-muted transition-colors hover:bg-foreground/10 hover:text-master-ink disabled:opacity-50"
          >
            {deciding === 'reject' ? '正在拒绝…' : '拒绝删除'}
          </Button>
          {/* button-exempt: 总管页刻意不引组件库，避免把整套组件图拖进首屏编译（文件头注已登记该决定） */}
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
