// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { useLocale, useTranslations } from 'next-intl'
import { ListOrdered } from 'lucide-react'
import { TapTarget, Loading, Card, CardContent, CardHeader, CardTitle } from '@ihui/ui-react'
import { formatDateTimeFields } from '@/lib/format'
import type { SubagentQueueEntry, DispatchPriority } from '@ihui/shared/subagents/index'

const PRIORITY_BADGE: Record<DispatchPriority, string> = {
  low: 'bg-slate-100 text-slate-700 dark:bg-slate-900 dark:text-slate-300',
  normal: 'bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-300',
  high: 'bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300',
  urgent: 'bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300',
}

const PRIORITY_KEYS: Record<DispatchPriority, string> = {
  low: 'priorityLow',
  normal: 'priorityNormal',
  high: 'priorityHigh',
  urgent: 'priorityUrgent',
}

interface QueueListProps {
  queue: SubagentQueueEntry[] | undefined
  isLoading: boolean
  onItemClick?: (id: string) => void
}

export function QueueList({ queue, isLoading, onItemClick }: QueueListProps) {
  const t = useTranslations('subagentQueue')
  const locale = useLocale()
  const sorted = React.useMemo(
    () => [...(queue ?? [])].sort((a, b) => a.position - b.position),
    [queue],
  )

  return (
    <Card>
      <CardHeader className="p-3">
        <CardTitle className="font-[weight:inherit] flex items-center gap-2 text-body">
          <ListOrdered className="h-4 w-4 text-muted-foreground" />
          {t('title')}
        </CardTitle>
      </CardHeader>
      <CardContent className="min-[640px]:p-3 p-3 pt-0">
        {isLoading ? (
          <div className="flex items-center justify-center py-6 text-muted-foreground">
            <Loading iconOnly size="md" className="mr-2 h-4 w-4" />
            {t('loading')}
          </div>
        ) : sorted.length === 0 ? (
          <p className="font-[weight:inherit] py-6 text-center text-body text-muted-foreground">
            {t('empty')}
          </p>
        ) : (
          <ul className="space-y-1.5">
            {sorted.map((entry) => (
              // eslint-disable-next-line jsx-a11y/no-noninteractive-element-interactions -- 列表项可点击,已加 role/tabIndex/onKeyDown 提供完整键盘支持(Enter/Space 触发)
              <TapTarget asChild key={entry.dispatchId}><li
                key={entry.dispatchId}
                className="flex items-center gap-3 rounded-md px-2 py-2 transition-colors hover:bg-accent"
                role={onItemClick ? 'button' : undefined}
                tabIndex={onItemClick ? 0 : undefined}
                onClick={onItemClick ? () => onItemClick(entry.dispatchId) : undefined}
                onKeyDown={
                  onItemClick
                    ? (e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault()
                          onItemClick(entry.dispatchId)
                        }
                      }
                    : undefined
                }
              >
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded bg-muted text-label font-medium tabular-nums text-muted-foreground">
                  {entry.position}
                </span>
                <span
                  className={`shrink-0 rounded px-1.5 py-0.5 text-label font-medium ${PRIORITY_BADGE[entry.priority]}`}
                >
                  {t(PRIORITY_KEYS[entry.priority])}
                </span>
                <span className="font-[weight:inherit] flex-1 truncate text-body">
                  {entry.goal}
                </span>
                <span className="font-[weight:inherit] shrink-0 text-label text-muted-foreground">
                  {formatDateTimeFields(
                    entry.createdAt,
                    { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' },
                    { locale },
                  )}
                </span>
              </li></TapTarget>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  )
}

export { PRIORITY_BADGE, PRIORITY_KEYS }
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
