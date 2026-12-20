// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { useMemo, useState } from 'react'
import { useTranslations } from 'next-intl'
import { Flame, Sparkles, TrendingUp } from 'lucide-react'
import type { NewsHotMeta, NewsHotTopic } from '@ihui/shared/news'
import { Empty } from '@/components/common'
import { ErrorState } from '@/components/common/ErrorState'
import { cn } from '@/lib/utils'
import { NewsHotCard } from './NewsHotCard'
import { formatNewsCompactDateTime as formatTime } from './helpers'

interface Props {
  topics: readonly NewsHotTopic[]
  meta?: NewsHotMeta | null
  isLoading: boolean
  error: string | null
  onRetry: () => void
}

type HotFilter = 'all' | 'rising' | 'new' | 'covered'

const FILTERS: Array<{ key: HotFilter; label: string }> = [
  { key: 'all', label: '全部' },
  { key: 'rising', label: '快速升温' },
  { key: 'new', label: '新上榜' },
  { key: 'covered', label: '站内已收录' },
]

function matchesFilter(topic: NewsHotTopic, filter: HotFilter): boolean {
  if (filter === 'all') return true
  if (filter === 'new') return (topic.badges ?? []).includes('new') || topic.trend === 'new'
  if (filter === 'covered') return (topic.coverageCount ?? 0) > 0
  return (topic.badges ?? []).some((b) => b === 'surge' || b === 'rising') || topic.trend === 'up'
}

export function NewsHotBoard({ topics, meta, isLoading, error, onRetry }: Props) {
  const t = useTranslations('newsDesk')
  const feedT = useTranslations('aiNewsFeed')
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
            {windowHours} 小时热度榜 · 按信源覆盖与参与权重、24 小时半衰期衰减、近 6
            小时增速综合计算
            {meta?.computedAt ? ` · 更新于 ${formatTime(meta.computedAt)}` : ''}
          </p>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-md bg-orange-500/10 px-2 py-1 text-caption font-medium text-orange-700 dark:text-orange-300">
          <TrendingUp className="h-3.5 w-3.5" aria-hidden />共 {topics.length} 个事件
        </span>
      </div>

      <div className="flex flex-wrap gap-1.5 px-0.5" role="group" aria-label="热点筛选">
        {FILTERS.map((item) => {
          const active = filter === item.key
          return (
            <button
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
              {item.label}
              <span
                className={cn(
                  'tabular-nums',
                  active ? 'text-background/70' : 'text-muted-foreground/80',
                )}
              >
                {counts[item.key]}
              </span>
            </button>
          )
        })}
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-2xl bg-card px-4 py-8 text-center text-body-sm text-muted-foreground">
          当前筛选下暂无事件，切回「全部」查看完整热度榜。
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
        热度值为相对指数（非阅读量），近 6 小时涨幅由 24
        小时逐时曲线对比得出；绿色标记「站内已收录」表示该事件已有可读全文或摘要入库。
      </p>
    </section>
  )
}
