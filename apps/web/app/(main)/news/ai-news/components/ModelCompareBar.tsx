// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { useTranslations } from 'next-intl'
import { RowDeleteButton } from '@/components/common/row-delete-button'
import { X, GitCompare } from 'lucide-react'
import type { LeaderboardEntry } from '@/lib/ai-news-api'
import { Button, StatusPill } from '@ihui/ui-react'

interface Props {
  entries: LeaderboardEntry[]
  onRemove: (id: string) => void
  onClear: () => void
  onCompare: () => void
}

/** 底部对比栏:显示已选模型 chip + 清空/对比按钮 */
export function ModelCompareBar({ entries, onRemove, onClear, onCompare }: Props) {
  const t = useTranslations('aiNews')

  return (
    <div className="sticky bottom-0 z-sticky flex flex-wrap items-center gap-2 bg-cta/5 px-4 py-2.5">
      <GitCompare className="h-3.5 w-3.5 shrink-0 text-primary" />
      <span className="shrink-0 text-label font-medium text-muted-foreground">
        {t('compare.selected', { count: entries.length })}
      </span>
      <div className="flex flex-1 flex-wrap items-center gap-1.5">
        {entries.map((e) => (
          <StatusPill
            key={e.id}
            className="inline-flex items-center gap-1 ui-chip rounded-md bg-card px-2 py-0.5 text-label shadow-elevation-sm"
          >
            <span className="min-w-0 max-w-[120px] truncate">{e.modelName}</span>
            <Button
              variant="icon-muted"
              size="icon-3xs"
              type="button"
              aria-label={`移除对比 ${e.modelName}`}
              onClick={() => onRemove(e.id)}
              className="text-muted-foreground transition-colors hover:text-foreground"
            >
              <X className="h-3 w-3" />
            </Button>
          </StatusPill>
        ))}
      </div>
      <RowDeleteButton
        variant="bare"
        type="button"
        onClick={onClear}
        className="h-auto inline-flex shrink-0 items-center gap-1 rounded-md px-2 py-1 text-label text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
        tone="default"
        iconClassName="h-3 w-3"
      >
        {t('compare.clear')}
      </RowDeleteButton>
      <Button
        type="button"
        onClick={onCompare}
        disabled={entries.length < 2}
        className="inline-flex shrink-0 items-center gap-1 rounded-md bg-cta px-3 py-1 text-label font-medium text-cta-foreground transition-colors hover:bg-cta/90 disabled:cursor-not-allowed disabled:opacity-50"
      >
        <GitCompare className="h-3 w-3" />
        {t('compare.startCompare')}
      </Button>
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
