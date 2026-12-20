// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { CheckCircle2, CircleDashed, ExternalLink } from 'lucide-react'
import type { NewsEngineItem, NewsEngineSource } from '@ihui/shared/news'

import { EngineTierBadge, formatEngineDate } from './NewsEngineBadges'
import { cn } from '@/lib/utils'

const PAGE_SIZE = 12

export function NewsEngineLatest({
  items,
  sources,
}: {
  items: NewsEngineItem[]
  sources: NewsEngineSource[]
}) {
  const [filter, setFilter] = React.useState<'all' | 'selected'>('all')
  const [sourceId, setSourceId] = React.useState('all')
  const [visibleCount, setVisibleCount] = React.useState(PAGE_SIZE)

  const sourceOptions = React.useMemo(() => {
    const counts = new Map<string, number>()
    for (const item of items) counts.set(item.sourceId, (counts.get(item.sourceId) ?? 0) + 1)
    return sources
      .filter((source) => counts.has(source.id))
      .map((source) => ({ id: source.id, name: source.name, count: counts.get(source.id) ?? 0 }))
  }, [items, sources])

  const filtered = React.useMemo(() => {
    return items.filter((item) => {
      if (filter === 'selected' && !item.selected) return false
      if (sourceId !== 'all' && item.sourceId !== sourceId) return false
      return true
    })
  }, [filter, items, sourceId])

  React.useEffect(() => {
    setVisibleCount(PAGE_SIZE)
  }, [filter, sourceId])

  const visible = filtered.slice(0, visibleCount)

  return (
    <section aria-label="最新入库条目" className="space-y-2.5">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h2 className="text-body font-semibold tracking-tight text-foreground">最新入库</h2>
          <p className="text-caption text-muted-foreground">
            每条都保留信源级别、透明评分与入选理由；评分达到各自档位精选线才标记为精选
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div
            role="group"
            aria-label="条目筛选"
            className="flex items-center rounded-lg bg-muted/60 p-0.5"
          >
            {(
              [
                ['all', `全部 ${items.length}`],
                ['selected', `精选 ${items.filter((item) => item.selected).length}`],
              ] as const
            ).map(([value, label]) => (
              <button
                key={value}
                type="button"
                aria-pressed={filter === value}
                onClick={() => setFilter(value)}
                className={cn(
                  'rounded-md px-2.5 py-1 text-caption font-medium transition-colors',
                  filter === value
                    ? 'bg-card text-foreground shadow-sm'
                    : 'text-muted-foreground hover:text-foreground',
                )}
              >
                {label}
              </button>
            ))}
          </div>
          <select
            aria-label="按信源筛选"
            value={sourceId}
            onChange={(event) => setSourceId(event.target.value)}
            className="h-8 rounded-lg bg-muted/60 px-2.5 text-caption font-medium text-foreground outline-none focus:outline-2 focus:outline-line-focus"
          >
            <option value="all">全部信源</option>
            {sourceOptions.map((source) => (
              <option key={source.id} value={source.id}>
                {source.name}（{source.count}）
              </option>
            ))}
          </select>
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-2xl bg-card px-5 py-10 text-center text-caption text-muted-foreground shadow-sm">
          当前筛选条件下没有条目。
        </div>
      ) : (
        <>
          <div className="grid grid-cols-[repeat(auto-fill,minmax(360px,1fr))] gap-2.5">
            {visible.map((item) => (
              <article
                key={item.id}
                className="flex flex-col gap-2 rounded-2xl bg-card p-4 shadow-sm"
              >
                <div className="flex flex-wrap items-center gap-1.5 text-caption">
                  <span className="font-semibold text-foreground">{item.sourceName}</span>
                  <EngineTierBadge tier={item.sourceTier} />
                  <span className="ml-auto text-muted-foreground">
                    {formatEngineDate(item.publishedAt || item.fetchedAt)}
                  </span>
                </div>
                <h3 className="text-body-sm font-semibold leading-snug tracking-tight text-foreground">
                  <a href={item.url} target="_blank" rel="noreferrer" className="hover:underline">
                    {item.title}
                  </a>
                </h3>
                {item.summary ? (
                  <p className="line-clamp-2 text-caption leading-relaxed text-muted-foreground">
                    {item.summary}
                  </p>
                ) : null}
                <div className="mt-auto flex flex-wrap items-center gap-2 pt-1 text-caption">
                  <span
                    className={cn(
                      'inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-badge font-semibold tabular-nums',
                      item.selected
                        ? 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300'
                        : 'bg-muted text-muted-foreground',
                    )}
                  >
                    {item.selected ? (
                      <CheckCircle2 className="h-3 w-3" aria-hidden />
                    ) : (
                      <CircleDashed className="h-3 w-3" aria-hidden />
                    )}
                    {item.selected ? '精选' : '动态池'} · {item.score} 分
                  </span>
                  <span
                    className="min-w-0 flex-1 truncate text-muted-foreground"
                    title={item.scoreReason}
                  >
                    {item.scoreReason}
                  </span>
                  <a
                    href={item.url}
                    target="_blank"
                    rel="noreferrer"
                    aria-label={`打开原文：${item.title}`}
                    className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
                  >
                    <ExternalLink className="h-3.5 w-3.5" aria-hidden />
                  </a>
                </div>
              </article>
            ))}
          </div>
          {filtered.length > visibleCount ? (
            <button
              type="button"
              onClick={() => setVisibleCount((prev) => prev + PAGE_SIZE)}
              className="inline-flex h-8 items-center rounded-lg bg-muted px-3 text-caption font-medium text-foreground transition-colors hover:bg-accent"
            >
              再显示 {Math.min(PAGE_SIZE, filtered.length - visibleCount)} 条（剩余{' '}
              {filtered.length - visibleCount} 条）
            </button>
          ) : null}
        </>
      )}
    </section>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
