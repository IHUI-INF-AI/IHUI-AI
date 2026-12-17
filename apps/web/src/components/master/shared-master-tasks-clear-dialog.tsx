// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/** Web「我的任务」· 清除确认弹层（2026-12-10 O76 第十四刀）：这组任务收尾后的收起确认，从宿主原样抽出。 */
'use client'

import { Loader2 } from 'lucide-react'
import { stripInternalIds, type MasterHierarchyView } from '@ihui/shared'
import { MasterButton } from './master-button'
import { Button } from '@ihui/ui-react'

export function ClearConfirmDialog({
  hierarchy,
  busy,
  onDismiss,
  onConfirm,
}: {
  hierarchy: MasterHierarchyView
  busy: boolean
  onDismiss: () => void
  onConfirm: () => void
}) {
  const { parent, children } = hierarchy
  const succeeded = children.filter((child) => child.run.status === 'succeeded').length
  const failed = children.filter((child) => child.run.status === 'failed').length
  return (
    <div
      className="fixed inset-0 z-modal flex items-center justify-center bg-master-ink/45 px-4 py-8"
      role="dialog"
      aria-modal="true"
      aria-labelledby="shared-clear-title"
    >
      <div className="max-h-[calc(100vh-4rem)] w-full max-w-[520px] overflow-y-auto rounded-2xl border border-stroke-default bg-master-surface p-5 shadow-elevation-xl">
        <h2 id="shared-clear-title" className="text-size-subtitle font-semibold text-master-ink">
          这组任务已经全部收尾
        </h2>
        <p className="mt-2 text-size-label leading-6 text-master-ink-subtle">
          总管任务「{stripInternalIds(parent.goal).slice(0, 40)}」下的 {children.length}{' '}
          个任务都已结束
          {succeeded > 0 ? `，成功 ${succeeded} 个` : ''}
          {failed > 0 ? `，失败 ${failed} 个` : ''}。清除后这组记录会从列表收起，对话上下文记忆
          一并清空；已生成的文件和审计记录不会被删除。
        </p>
        <div className="mt-5 flex items-center justify-end gap-2">
          <MasterButton
            size="label"
            type="button"
            onClick={onDismiss}
            disabled={busy}
            className="px-4"
          >
            先保留
          </MasterButton>
          <Button
            variant="bare"
            type="button"
            onClick={onConfirm}
            disabled={busy}
            className="h-auto inline-flex items-center gap-2 rounded-lg bg-master-green px-4 py-2 text-size-label font-medium text-master-green-foreground hover:bg-master-green disabled:opacity-60"
          >
            {busy && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            {busy ? '正在清除…' : '清除这组记录'}
          </Button>
        </div>
      </div>
    </div>
  )
}
