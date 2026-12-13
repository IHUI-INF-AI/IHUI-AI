// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'
import { useTranslations } from 'next-intl'
import { useIDEWorkspace } from '@/stores/ide-workspace'
import type { DiffFileStatus } from '@ihui/types'
import { cn } from '@/lib/utils'
import { Columns2, Rows2, Plus, Minus, GitCommit } from 'lucide-react'
import { TapTarget, Button } from '@ihui/ui-react'

export type DiffFilterType = DiffFileStatus | 'all'

interface DiffStatsBarProps {
  filter?: DiffFilterType
  onFilterChange?: (filter: DiffFilterType) => void
  onCommit?: () => void
}

const FILTER_OPTIONS: { value: DiffFilterType; labelKey: string }[] = [
  { value: 'all', labelKey: 'diffStats.filterAll' },
  { value: 'modified', labelKey: 'diffStats.filterModified' },
  { value: 'added', labelKey: 'diffStats.filterAdded' },
  { value: 'deleted', labelKey: 'diffStats.filterDeleted' },
]

export function DiffStatsBar({ filter = 'all', onFilterChange, onCommit }: DiffStatsBarProps) {
  const { diffFiles, diffViewMode, setDiffViewMode } = useIDEWorkspace()
  const t = useTranslations('ide')
  const totalAdd = diffFiles.reduce((s, f) => s + f.additions, 0)
  const totalDel = diffFiles.reduce((s, f) => s + f.deletions, 0)
  const total = totalAdd + totalDel
  const addPct = total > 0 ? (totalAdd / total) * 100 : 50

  return (
    <div className="flex items-center gap-3 px-3 py-1.5 text-label">
      <div className="flex items-center gap-1">
        <Button
          variant="bare"
          onClick={() => setDiffViewMode('split')}
          className={cn(
            'h-auto',
            'flex items-center gap-1 rounded-md px-1.5 py-0.5 transition-colors',
            diffViewMode === 'split'
              ? 'bg-muted text-foreground'
              : 'text-muted-foreground hover:text-foreground',
          )}
        >
          <Columns2 className="h-3.5 w-3.5" />
          <span>{t('diffStats.split')}</span>
        </Button>
        <Button
          variant="bare"
          onClick={() => setDiffViewMode('unified')}
          className={cn(
            'h-auto',
            'flex items-center gap-1 rounded-md px-1.5 py-0.5 transition-colors',
            diffViewMode === 'unified'
              ? 'bg-muted text-foreground'
              : 'text-muted-foreground hover:text-foreground',
          )}
        >
          <Rows2 className="h-3.5 w-3.5" />
          <span>{t('diffStats.unified')}</span>
        </Button>
      </div>
      <div className="flex h-1.5 w-20 overflow-hidden rounded-md bg-muted">
        <div className="h-full bg-green-500/70" style={{ width: `${addPct}%` }} />
        <div className="h-full bg-red-500/70" style={{ width: `${100 - addPct}%` }} />
      </div>
      <div className="flex items-center gap-2">
        <span className="flex items-center gap-0.5 text-green-600 dark:text-green-400">
          <Plus className="h-3 w-3" />
          {totalAdd}
        </span>
        <span className="flex items-center gap-0.5 text-red-600 dark:text-red-400">
          <Minus className="h-3 w-3" />
          {totalDel}
        </span>
      </div>
      <span className="text-muted-foreground">
        {t('diffStats.fileCount', { count: diffFiles.length })}
      </span>
      {onFilterChange && (
        <div className="flex items-center gap-0.5">
          {FILTER_OPTIONS.map((opt) => (
            <TapTarget
              key={opt.value}
              onClick={() => onFilterChange(opt.value)}
              className={cn(
                'rounded-md px-1.5 py-0.5 transition-colors',
                filter === opt.value
                  ? 'bg-muted text-foreground'
                  : 'text-muted-foreground hover:text-foreground',
              )}
            >
              <span>{t(opt.labelKey)}</span>
            </TapTarget>
          ))}
        </div>
      )}
      {onCommit && (
        <Button
          variant="bare"
          onClick={onCommit}
          className="h-auto ml-auto flex items-center gap-1 rounded-md bg-foreground px-2 py-0.5 text-background transition-colors hover:bg-foreground/90"
        >
          <GitCommit className="h-3 w-3" />
          <span>{t('diffStats.commit')}</span>
        </Button>
      )}
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
