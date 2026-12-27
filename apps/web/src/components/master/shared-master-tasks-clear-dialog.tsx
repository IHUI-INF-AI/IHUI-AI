// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/** Web「我的任务」· 清除确认弹层（2026-12-10 O76 第十四刀）：这组任务收尾后的收起确认，从宿主原样抽出。 */
'use client'

import { useRef } from 'react'
import { Loader2 } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { stripInternalIds, type MasterHierarchyView } from '@ihui/shared'
import { MasterButton } from './master-button'
import { Button } from '@ihui/ui-react'
import { useMasterOverlayTrap } from './use-master-overlay-trap'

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
  const t = useTranslations('sharedMasterTasks')
  const panelRef = useRef<HTMLDivElement>(null)
  // 模态确认框统一走共享浮层陷阱：Tab 不逃出、Esc 只退这一层、关闭焦点归还原按钮；清除中不打断。
  useMasterOverlayTrap('shared-master-tasks-clear', panelRef, () => {
    if (!busy) onDismiss()
  })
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
      <div
        ref={panelRef}
        className="max-h-[calc(100vh-4rem)] w-full max-w-[520px] overflow-y-auto rounded-2xl bg-master-surface p-5 shadow-elevation-xl"
      >
        <h2 id="shared-clear-title" className="text-size-subtitle font-semibold text-master-ink">
          {t('clearTitle')}
        </h2>
        <p className="mt-2 text-size-label leading-6 text-master-ink-subtle">
          {t('clearDesc', {
            goal: stripInternalIds(parent.goal).slice(0, 40),
            count: children.length,
            success: succeeded > 0 ? t('clearSuccess', { count: succeeded }) : '',
            failed: failed > 0 ? t('clearFailed', { count: failed }) : '',
          })}
        </p>
        <div className="mt-5 flex items-center justify-end gap-2">
          <MasterButton
            size="label"
            type="button"
            onClick={onDismiss}
            disabled={busy}
            className="px-4"
          >
            {t('keep')}
          </MasterButton>
          <Button
            variant="bare"
            type="button"
            onClick={onConfirm}
            disabled={busy}
            className="h-auto inline-flex items-center gap-2 rounded-lg bg-master-green px-4 py-2 text-size-label font-medium text-master-green-foreground hover:bg-master-green disabled:opacity-60"
          >
            {busy && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            {busy ? t('clearing') : t('clearAction')}
          </Button>
        </div>
      </div>
    </div>
  )
}
