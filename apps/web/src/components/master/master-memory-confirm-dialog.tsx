// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * 总管记忆面板 · 二次确认弹层（2026-12-18 从 MasterMemoryPanel.tsx 拆出）。
 * 忘记单条 / 清掉空话 / 清掉评测来源三处共用同一套壳与按钮，只换标题与说明。
 */

import { useRef, type ReactNode } from 'react'
import { useTranslations } from 'next-intl'

import { TapTarget } from '@ihui/ui-react'
import { cn } from '@/lib/utils'
import { MasterInlineNotice } from './master-inline-notice'
import { useMasterOverlayTrap } from './use-master-overlay-trap'

export function MasterMemoryConfirmDialog({
  titleId,
  title,
  width = 'max-w-sm',
  confirmBusy,
  busyText,
  confirmText,
  error,
  onCancel,
  onConfirm,
  children,
}: {
  titleId: string
  title: string
  width?: 'max-w-xs' | 'max-w-sm'
  confirmBusy: boolean
  busyText?: string
  confirmText?: string
  error: string | null
  onCancel: () => void
  onConfirm: () => void
  children: ReactNode
}) {
  const t = useTranslations('masterMemory')
  const panelRef = useRef<HTMLDivElement>(null)
  // 确认框也是模态浮层：自己进层栈、圈住 Tab；清理进行中按 Esc 不打断，关闭后焦点归还触发按钮。
  useMasterOverlayTrap(`master-memory-confirm:${titleId}`, panelRef, () => {
    if (!confirmBusy) onCancel()
  })
  return (
    <div
      className="fixed inset-0 z-modal flex items-center justify-center bg-black/35 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
    >
      <div
        ref={panelRef}
        className={cn(
          'w-full rounded-xl bg-master-surface p-4 text-master-ink shadow-elevation-xl',
          width,
        )}
      >
        <p id={titleId} className="text-compact font-semibold text-master-ink">
          {title}
        </p>
        {children}
        {error ? (
          <MasterInlineNotice tone="error" className="mt-2">
            {error}
          </MasterInlineNotice>
        ) : null}
        <div className="mt-3 flex justify-end gap-2">
          <TapTarget
            type="button"
            className="rounded-md border border-line-container px-2.5 py-1 text-caption text-master-ink-muted"
            disabled={confirmBusy}
            onClick={onCancel}
          >
            {t('cancelBtn')}
          </TapTarget>
          <TapTarget
            type="button"
            className="rounded-md bg-master-red px-2.5 py-1 text-caption font-medium text-master-red-foreground"
            disabled={confirmBusy}
            onClick={onConfirm}
          >
            {confirmBusy ? (busyText ?? t('cleaning')) : (confirmText ?? t('confirmClear'))}
          </TapTarget>
        </div>
      </div>
    </div>
  )
}
