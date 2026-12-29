// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { AtSign, Code2, Database, File, Folder, Globe, History } from 'lucide-react'
import { Input, Switch } from '@ihui/ui-react'
import { useTranslations } from 'next-intl'
import { cn } from '@/lib/utils'
import type { ContextSource, ContextType } from '@ihui/shared/context/index'

/** 后端 /api/context/sources 实际返回 history/codebase/mention/web/database；保留旧 @ 提及类型兼容。 */
const TYPE_ICON: Record<string, React.ComponentType<{ className?: string }>> = {
  history: History as React.ComponentType<{ className?: string }>,
  codebase: Code2 as React.ComponentType<{ className?: string }>,
  mention: AtSign as React.ComponentType<{ className?: string }>,
  file: File as React.ComponentType<{ className?: string }>,
  folder: Folder as React.ComponentType<{ className?: string }>,
  symbol: Code2 as React.ComponentType<{ className?: string }>,
  database: Database as React.ComponentType<{ className?: string }>,
  web: Globe as React.ComponentType<{ className?: string }>,
}

const TYPE_COLOR: Record<string, string> = {
  history: 'text-slate-600 dark:text-slate-300',
  codebase: 'text-indigo-600 dark:text-indigo-400',
  mention: 'text-sky-600 dark:text-sky-400',
  file: 'text-slate-600 dark:text-slate-300',
  folder: 'text-slate-600 dark:text-slate-300',
  symbol: 'text-indigo-600 dark:text-indigo-400',
  database: 'text-emerald-600 dark:text-emerald-400',
  web: 'text-blue-600 dark:text-blue-400',
}

interface SourceListProps {
  sources: ContextSource[]
  onToggle?: (type: ContextType, enabled: boolean) => void
  onBudgetChange?: (type: ContextType, percent: number) => void
  className?: string
}

export function SourceList({ sources, onToggle, onBudgetChange, className }: SourceListProps) {
  const t = useTranslations('contextHub')
  const enabledTotal = sources.filter((s) => s.enabled).reduce((s, x) => s + x.budgetPercent, 0)

  return (
    <div className={cn('space-y-2', className)}>
      {sources.map((s) => {
        const Icon = TYPE_ICON[s.type] ?? (File as React.ComponentType<{ className?: string }>)
        const color = TYPE_COLOR[s.type] ?? 'text-muted-foreground'
        return (
          <div
            key={s.type}
            className="flex items-center gap-3 rounded-lg bg-card p-3 transition-colors hover:bg-accent/40"
          >
            <Icon className={cn('h-4 w-4 shrink-0', color)} />
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-2">
                <p className="truncate text-body font-medium">{s.label}</p>
                <span className="shrink-0 text-label tabular-nums text-muted-foreground">
                  {s.budgetPercent}%
                </span>
              </div>
              <p className="truncate text-label text-muted-foreground">{s.description}</p>
              <Input
                type="range"
                min={0}
                max={100}
                step={5}
                value={s.budgetPercent}
                disabled={!s.enabled}
                onChange={(e) => onBudgetChange?.(s.type, Number(e.target.value))}
                className="inline-block mt-2 h-1 w-full cursor-pointer appearance-none rounded-md border-0 bg-muted p-0 shadow-none accent-primary disabled:cursor-not-allowed disabled:opacity-50"
                aria-label={t('budgetPercentAria', { label: s.label })}
              />
            </div>
            <Switch
              checked={s.enabled}
              onCheckedChange={(v) => onToggle?.(s.type, v)}
              aria-label={t('toggleAria', { label: s.label })}
            />
          </div>
        )
      })}
      <p className="px-1 text-label text-muted-foreground">
        {t('totalBudget')}
        <span className="ml-1 font-medium tabular-nums">{enabledTotal}%</span>
      </p>
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
