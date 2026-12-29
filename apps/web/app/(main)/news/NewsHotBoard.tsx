// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { Flame } from '@/components/icons/lucide-safe'
import { useMemo, useState } from 'react'
import { useLocale, useTranslations } from 'next-intl'
import { Sparkles, TrendingUp } from 'lucide-react'
import type { NewsHotMeta, NewsHotTopic } from '@ihui/shared/news'
import { Empty } from '@/components/common'
import { ErrorState } from '@/components/common/ErrorState'
import { cn } from '@/lib/utils'
import { NewsHotCard } from './NewsHotCard'
import { formatNewsCompactDateTime as formatTime } from './helpers'
import { Button } from '@ihui/ui-react'

interface Props {
  topics: readonly NewsHotTopic[]
  meta?: NewsHotMeta | null
  isLoading: boolean
  error: string | null
  onRetry: () => void
}

type HotFilter = 'all' | 'rising' | 'new' | 'covered'

const FILTERS: Array<{ key: HotFilter; labelKey: string }> = [
  { key: 'all', labelKey: 'filterAll' },
  { key: 'rising', labelKey: 'filterRising' },
  { key: 'new', labelKey: 'filterNew' },
  { key: 'covered', labelKey: 'filterCovered' },
]

function matchesFilter(topic: NewsHotTopic, filter: HotFilter): boolean {
  if (filter === 'all') return true
  if (filter === 'new') return (topic.badges ?? []).includes('new') || topic.trend === 'new'
  if (filter === 'covered') return (topic.coverageCount ?? 0) > 0
  return (topic.badges ?? []).some((b) => b === 'surge' || b === 'rising') || topic.trend === 'up'
}

export function NewsHotBoard({ topics, meta, isLoading, error, onRetry }: Props) {
  const t = useTranslations('newsDesk')
  const ht = useTranslations('aiNews')
  const feedT = useTranslations('aiNewsFeed')
  const locale = useLocale()
  const [filter, setFilter] = useState<HotFilter>('all')

  const counts = useMemo(
    () => ({
      all: topics.length,
      rising: topics.filter((topic) => matchesFilter(topic, 'rising')).length,
      new: topics.filter((topic) => matchesFilter(topic, 'new')).length,
      covered: topics.filter((topic) => matchesFilter(topic, 'covered')).length,
    }),
    [topics],
  )
  const filtered = useMemo(
    () =>
      topics
        .filter((topic) => matchesFilter(topic, filter))
        .slice()
        .sort((a, b) => a.rank - b.rank),
    [topics, filter],
  )

  if (isLoading && topics.length === 0) {
    return (
      <div className="space-y-3" role="status" aria-label={feedT('loadingMore')}>
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="h-28 animate-pulse rounded-2xl bg-muted" />
        ))}
      </div>
    )
  }
  if (error && topics.length === 0) {
    return <ErrorState message={error} onRetry={onRetry} retryLabel={feedT('retry')} />
  }
  if (topics.length === 0) {
    return <Empty icon={Flame} title={t('hotEmpty')} />
  }

  const windowHours = meta?.windowHours ?? 48

  return (
    <section className="space-y-3">
      <div className="flex flex-wrap items-end justify-between gap-2 px-1">
        <div>
          <h2 className="text-title font-semibold tracking-tight text-foreground">
            {t('hotBoard')}
          </h2>
          <p className="mt-0.5 text-caption text-muted-foreground">
            {ht('newsHot.metaSummary', { hours: windowHours })}
            {meta?.computedAt
              ? ht('newsHot.updatedAt', { time: formatTime(meta.computedAt, locale) })
              : ''}
          </p>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-md bg-orange-500/10 px-2 py-1 text-caption font-medium text-orange-700 dark:text-orange-300">
          <TrendingUp className="h-3.5 w-3.5" aria-hidden />
          {ht('newsHot.totalEvents', { count: topics.length })}
        </span>
      </div>

      <div
        className="flex flex-wrap gap-1.5 px-0.5"
        role="group"
        aria-label={ht('newsHot.filterAria')}
      >
        {FILTERS.map((item) => {
          const active = filter === item.key
          return (
            <Button
              variant="bare"
              key={item.key}
              type="button"
              aria-pressed={active}
              onClick={() => setFilter(item.key)}
              className={cn(
                'inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-caption font-medium transition-colors',
                active
                  ? 'bg-foreground text-background'
                  : 'bg-muted text-muted-foreground hover:bg-muted/70 hover:text-foreground',
              )}
            >
              {item.labelKey === 'filterAll'
                ? ht('newsHot.filterAll')
                : item.labelKey === 'filterRising'
                  ? ht('newsHot.filterRising')
                  : item.labelKey === 'filterNew'
                    ? ht('newsHot.filterNew')
                    : ht('newsHot.filterCovered')}
              <span
                className={cn(
                  'tabular-nums',
                  active ? 'text-background/70' : 'text-muted-foreground/80',
                )}
              >
                {counts[item.key]}
              </span>
            </Button>
          )
        })}
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-lg bg-card px-4 py-8 text-center text-body-sm text-muted-foreground">
          {ht('newsHot.emptyFiltered')}
        </div>
      ) : (
        <ol className="space-y-2.5">
          {filtered.map((topic, index) => {
            const rank = topic.rank || index + 1
            return (
              <NewsHotCard
                key={topic.storyPublicId || `${topic.title}-${rank}`}
                topic={{ ...topic, rank }}
                variant={rank <= 3 ? 'featured' : 'compact'}
              />
            )
          })}
        </ol>
      )}

      <p className="flex items-start gap-1.5 px-1 pt-1 text-caption leading-relaxed text-muted-foreground">
        <Sparkles className="mt-0.5 h-3.5 w-3.5 shrink-0 text-orange-500" aria-hidden />
        {ht('newsHot.footnote')}
      </p>
    </section>
  )
}
