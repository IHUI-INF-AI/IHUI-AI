// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * 总管「撤回条」（2026-12-30）。
 *
 * 此前撤回只能靠对话里说一句「撤回刚才那步」（master_undo 工具）。现在把同一份
 * 撤回台账（/api/master/chat/undo）在输入框上方露出一条：最近一条可撤回的改动
 * 写清改了什么，点「撤回」即还原。失败原因（版本已变 / 已撤过 / 没有可撤的）
 * 原样提示，不假装成功。
 *
 * 只显示、只触发；撤回后置与安全边界仍在服务端 master_undo。
 */

import { Info, Undo2 } from 'lucide-react'
import Link from 'next/link'
import { useTranslations } from 'next-intl'

import { Button } from '@ihui/ui-react'
import { toast } from '@/components/common/Toaster'
import { cn } from '@/lib/utils'

import type { MasterUndoChange } from './master-chat-panel-types'

export function MasterUndoBar({
  changes,
  manual,
  undoing,
  onUndo,
  className,
}: {
  changes: MasterUndoChange[]
  manual?: MasterUndoChange | null
  undoing: boolean
  onUndo: (changeId?: string) => Promise<{ ok: boolean; message: string }>
  className?: string
}) {
  const t = useTranslations('masterChat')
  const latest = Array.isArray(changes) ? changes[0] : undefined
  const manualHref = String(manual?.manual?.href || '').trim()
  if (!latest && manualHref) {
    const manualSummary = String(manual?.summary || t('undo.fallbackSummary'))
    const manualLabel = String(manual?.manual?.label || t('undo.manualAction'))
    return (
      <section
        data-testid="master-undo-manual-bar"
        aria-label={t('undo.aria')}
        className={cn('px-4 pb-1.5', className)}
      >
        <div className="flex items-center gap-1.5 rounded-lg bg-master-canvas px-2.5 py-1.5">
          <Info className="h-3 w-3 shrink-0 text-master-ink-muted" aria-hidden />
          <span className="min-w-0 flex-1 truncate text-size-caption text-master-ink-muted">
            {t('undo.manualLatest', { summary: manualSummary })}
          </span>
          <Link
            href={manualHref}
            className="shrink-0 text-size-caption font-medium text-master-ink underline-offset-2 hover:underline"
            data-testid="master-undo-manual-action"
          >
            {manualLabel}
          </Link>
        </div>
      </section>
    )
  }
  if (!latest) return null

  const summary = String(latest.summary || t('undo.fallbackSummary'))

  async function handleUndo() {
    const result = await onUndo(latest?.changeId ?? undefined)
    if (result.ok) toast.success(result.message || t('undo.done'))
    else toast.error(result.message || t('undo.failed'))
  }

  return (
    <section
      data-testid="master-undo-bar"
      aria-label={t('undo.aria')}
      className={cn('px-4 pb-1.5', className)}
    >
      <div className="flex items-center gap-1.5 rounded-lg bg-master-canvas px-2.5 py-1.5">
        <Undo2 className="h-3 w-3 shrink-0 text-master-ink-muted" aria-hidden />
        <span className="min-w-0 flex-1 truncate text-size-caption text-master-ink-muted">
          {t('undo.latest', { summary })}
        </span>
        {changes.length > 1 ? (
          <span className="shrink-0 text-size-badge text-master-ink-subtle">
            {t('undo.more', { count: changes.length - 1 })}
          </span>
        ) : null}
        <Button
          type="button"
          variant="ghost"
          size="xs"
          disabled={undoing}
          onClick={() => void handleUndo()}
          className="shrink-0"
          data-testid="master-undo-action"
        >
          {undoing ? t('undo.undoing') : t('undo.action')}
        </Button>
      </div>
    </section>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
