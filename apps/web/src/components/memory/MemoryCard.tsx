// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { Pencil } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { RowDeleteButton } from '@/components/common/row-delete-button'
import { Button } from '@ihui/ui-react'
import { cn } from '@/lib/utils'
import { formatMemoryTime, getMemoryTypeOption, getMemoryScopeOption } from '@/lib/memory-api'
import type { MemoryEntry } from '@ihui/types'

interface MemoryCardProps {
  entry: MemoryEntry
  onDelete?: (id: string) => void
  onEdit?: (entry: MemoryEntry) => void
  deleting?: boolean
}

export function MemoryCard({ entry, onDelete, onEdit, deleting }: MemoryCardProps) {
  const t = useTranslations('memory')
  const typeLabel = {
    convention: t('type.convention'),
    decision: t('type.decision'),
    fact: t('type.fact'),
    feedback: t('type.feedback'),
    preference: t('type.preference'),
    skill_ref: t('type.skill_ref'),
  }[entry.type]
  const scopeLabel = {
    global: t('scope.global'),
    user: t('scope.user'),
    session: t('scope.session'),
    project: t('scope.project'),
  }[entry.scope]
  const typeOpt = getMemoryTypeOption(entry.type)
  const scopeOpt = getMemoryScopeOption(entry.scope)

  return (
    <div className="group flex flex-col gap-2 rounded-lg border bg-card p-3 transition-colors hover:border-line-container-strong hover:bg-accent/30">
      <div className="flex items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="section-title-sm leading-tight text-foreground">{entry.category}</span>
          <span
            className={cn(
              'rounded-md px-1.5 py-0.5 text-size-badge font-medium',
              typeOpt?.color ?? 'bg-muted text-muted-foreground',
            )}
          >
            {typeLabel ?? entry.type}
          </span>
        </div>
        <div className="flex items-center gap-0.5 opacity-0 transition-opacity group-hover:opacity-100 group-focus-within:opacity-100">
          {onEdit && (
            <Button
              aria-label={t('edit')}
              variant="ghost"
              size="icon-xs"
              onClick={() => onEdit(entry)}
              disabled={deleting}
            >
              <Pencil className="h-3.5 w-3.5" />
            </Button>
          )}
          {onDelete && (
            <RowDeleteButton
              aria-label={t('delete')}
              variant="ghost"
              size="icon-xs"
              className="text-muted-foreground hover:text-destructive"
              onClick={() => onDelete(entry.id)}
              disabled={deleting}
              tone="default"
              iconClassName="h-3.5 w-3.5"
            />
          )}
        </div>
      </div>

      <p className="line-clamp-3 text-label leading-relaxed text-muted-foreground">{entry.text}</p>

      <div className="flex items-center justify-between pt-0.5 text-size-caption text-muted-foreground/70">
        <span>
          {scopeLabel ?? entry.scope} · {entry.source}
        </span>
        <span>{formatMemoryTime(entry.updatedAt)}</span>
      </div>
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠