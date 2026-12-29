// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { Button } from '@ihui/ui-react'
import { useTranslations } from 'next-intl'
import { cn } from '@/lib/utils'
import type { NewsResetProviderSummary } from '@ihui/shared/news'

const ACCENT_ACTIVE: Record<string, string> = {
  emerald: 'bg-emerald-600 text-white dark:bg-emerald-500',
  sky: 'bg-sky-600 text-white dark:bg-sky-500',
  amber: 'bg-amber-600 text-white dark:bg-amber-500',
  violet: 'bg-violet-600 text-white dark:bg-violet-500',
  rose: 'bg-rose-600 text-white dark:bg-rose-500',
}

interface Props {
  providers: NewsResetProviderSummary[]
  activeId: string
  onChange: (id: NewsResetProviderSummary['id']) => void
}

export function NewsResetProviderTabs({ providers, activeId, onChange }: Props) {
  const t = useTranslations('aiNews')
  return (
    <div className="flex flex-wrap gap-1.5" role="tablist" aria-label={t('resetMonitor.tabsAria')}>
      {providers.map((item) => {
        const active = item.id === activeId
        return (
          <Button
            variant="bare"
            size="auto"
            key={item.id}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(item.id)}
            className={cn(
              'inline-flex items-center gap-2 rounded-md px-3 py-2 text-body-sm font-medium transition-colors',
              active
                ? (ACCENT_ACTIVE[item.accent] ?? 'bg-foreground text-background')
                : 'bg-muted text-muted-foreground hover:bg-muted/70 hover:text-foreground',
            )}
          >
            <span className="whitespace-nowrap">{item.label}</span>
            <span
              className={cn(
                'rounded-md px-1.5 py-0.5 text-caption tabular-nums',
                active ? 'bg-black/15 text-current' : 'bg-background/70 text-foreground',
              )}
            >
              {item.stats.resetCount}
            </span>
            {item.pendingCount > 0 ? (
              <span
                className={cn('h-1.5 w-1.5 rounded-full', active ? 'bg-white' : 'bg-orange-500')}
                aria-label={t('resetMonitor.pendingAria')}
              />
            ) : null}
          </Button>
        )
      })}
    </div>
  )
}
