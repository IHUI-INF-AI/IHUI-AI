// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import Link from 'next/link'
import { CalendarClock, Check, Copy, RefreshCw } from 'lucide-react'
import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@ihui/ui-react'
import { useNewsTopicChronicle } from '@ihui/shared/hooks/use-news-topic-chronicle'
import {
  NEWS_TOPIC_CHRONICLE_RANGES,
  newsChronicleDayKey,
  formatNewsTopicChronicleMarkdown,
  type NewsTopicChronicleDays,
  type NewsTopicChronicleEvent,
} from '@ihui/shared/news'
import { cn } from '@/lib/utils'

type ChronicleSort = 'latest' | 'earliest' | 'importance'

const SORT_OPTIONS: ReadonlyArray<{ value: ChronicleSort; label: string }> = [
  { value: 'latest', label: '最新在前' },
  { value: 'earliest', label: '最早在前' },
  { value: 'importance', label: '按重要度' },
]

function eventTime(event: NewsTopicChronicleEvent): number {
  const ms = Date.parse(event.publishedAt)
  return Number.isFinite(ms) ? ms : 0
}

function sortEvents(
  events: readonly NewsTopicChronicleEvent[],
  sort: ChronicleSort,
): NewsTopicChronicleEvent[] {
  const list = [...events]
  if (sort === 'earliest') return list.sort((a, b) => eventTime(a) - eventTime(b))
  if (sort === 'importance') {
    return list.sort((a, b) => b.importance - a.importance || eventTime(b) - eventTime(a))
  }
  return list.sort((a, b) => eventTime(b) - eventTime(a) || b.importance - a.importance)
}

function ChronicleEventItem({ event }: { event: NewsTopicChronicleEvent }) {
  const day = newsChronicleDayKey(event.publishedAt)
  return (
    <li className="relative rounded-xl bg-muted/40 p-3">
      <span className="absolute -left-[21px] top-4 h-2 w-2 rounded-full bg-sky-500" aria-hidden />
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-badge text-muted-foreground">
        <span className="font-semibold tabular-nums text-foreground">{day}</span>
        {event.aiScore !== null ? (
          <span className="rounded bg-background px-1.5 py-0.5 tabular-nums">
            AI {event.aiScore}
          </span>
        ) : null}
        {event.isSelected ? (
          <span className="rounded bg-emerald-500/10 px-1.5 py-0.5 font-medium text-emerald-700 dark:text-emerald-300">
            精选
          </span>
        ) : null}
        {event.important ? (
          <span className="rounded bg-sky-500/10 px-1.5 py-0.5 font-medium text-sky-700 dark:text-sky-300">
            要事
          </span>
        ) : null}
        <span className="rounded bg-background px-1.5 py-0.5 tabular-nums">
          重要度 {event.importance}
        </span>
        {event.sourceCount > 1 ? (
          <span className="rounded bg-background px-1.5 py-0.5 tabular-nums">
            {event.sourceCount} 家来源
          </span>
        ) : null}
      </div>
      <h3 className="mt-1.5 text-body-sm font-semibold leading-snug text-foreground">
        <Link href={`/news/${event.articleId}`} className="hover:text-primary hover:underline">
          {event.title}
        </Link>
      </h3>
      {event.summary ? (
        <p className="mt-1 line-clamp-3 text-caption leading-relaxed text-muted-foreground">
          {event.summary}
        </p>
      ) : null}
      <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-badge text-muted-foreground">
        <span className="min-w-0 truncate">
          {event.sourceNames.join('、') || event.sourceName}
          {event.articleCount > 1 ? ` · 合并 ${event.articleCount} 篇报道` : ''}
        </span>
        {event.storyId ? (
          <Link
            href={`/news/story/${event.storyId}`}
            className="font-medium text-primary hover:underline"
          >
            查看事件脉络
          </Link>
        ) : null}
        <Link
          href={`/news/${event.articleId}`}
          className="font-medium text-primary hover:underline"
        >
          阅读条目
        </Link>
      </div>
    </li>
  )
}

export function TopicChronicleDialog({
  topic,
  onOpenChange,
}: {
  topic: { slug: string; label: string } | null
  onOpenChange: (open: boolean) => void
}) {
  const [days, setDays] = React.useState<NewsTopicChronicleDays>(30)
  const [sort, setSort] = React.useState<ChronicleSort>('latest')
  const [copyState, setCopyState] = React.useState<'idle' | 'copied' | 'error'>('idle')
  const slug = topic?.slug ?? ''
  const label = topic?.label ?? ''
  const { data, isLoading, error, refresh } = useNewsTopicChronicle(slug || null, days, label)

  React.useEffect(() => {
    setDays(30)
    setSort('latest')
    setCopyState('idle')
  }, [slug])

  React.useEffect(() => {
    setCopyState('idle')
  }, [days])

  const events = React.useMemo(() => sortEvents(data.events, sort), [data.events, sort])

  async function handleCopy() {
    try {
      if (!navigator.clipboard?.writeText) throw new Error('clipboard unavailable')
      const markdown = formatNewsTopicChronicleMarkdown(data, {
        siteOrigin: window.location.origin,
      })
      await navigator.clipboard.writeText(markdown)
      setCopyState('copied')
    } catch {
      setCopyState('error')
    }
  }

  return (
    <Dialog open={Boolean(topic)} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[86vh] max-w-3xl grid-cols-1 overflow-x-hidden overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <CalendarClock className="h-4 w-4 text-primary" aria-hidden />
            {label || slug} · 大事记
          </DialogTitle>
          <DialogDescription>
            按北京时间汇总该主题近 {days} 天的要事，同一事件合并多来源报道；可切换窗口、排序并复制
            Markdown 归档。
          </DialogDescription>
        </DialogHeader>

        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          <div className="rounded-xl bg-muted/50 px-3 py-2">
            <p className="text-badge text-muted-foreground">收录文章</p>
            <p className="text-title-sm font-semibold tabular-nums text-foreground">
              {data.stats.totalArticles}
            </p>
          </div>
          <div className="rounded-xl bg-muted/50 px-3 py-2">
            <p className="text-badge text-muted-foreground">归并事件</p>
            <p className="text-title-sm font-semibold tabular-nums text-foreground">
              {data.stats.totalEvents}
              <span className="ml-1 text-badge font-normal text-muted-foreground">
                要事 {data.stats.majorEvents}
              </span>
            </p>
          </div>
          <div className="rounded-xl bg-muted/50 px-3 py-2">
            <p className="text-badge text-muted-foreground">活跃天数</p>
            <p className="text-title-sm font-semibold tabular-nums text-foreground">
              {data.stats.activeDays}
            </p>
          </div>
          <div className="rounded-xl bg-muted/50 px-3 py-2">
            <p className="text-badge text-muted-foreground">平均 AI 评分</p>
            <p className="text-title-sm font-semibold tabular-nums text-foreground">
              {data.stats.averageScore ?? '—'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div
            role="group"
            aria-label="大事记统计窗口"
            className="flex flex-wrap items-center gap-1 rounded-lg bg-muted p-1"
          >
            {NEWS_TOPIC_CHRONICLE_RANGES.map((range) => (
              <button
                key={range}
                type="button"
                aria-pressed={days === range}
                onClick={() => setDays(range)}
                className={cn(
                  'rounded-md px-2.5 py-1 text-caption font-medium tabular-nums transition-colors',
                  days === range
                    ? 'bg-card text-foreground shadow-elevation-sm'
                    : 'text-muted-foreground hover:text-foreground',
                )}
              >
                近 {range} 天
              </button>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <div
              role="group"
              aria-label="大事记排序"
              className="flex flex-wrap items-center gap-1 rounded-lg bg-muted p-1"
            >
              {SORT_OPTIONS.map((option) => (
                <button
                  key={option.value}
                  type="button"
                  aria-pressed={sort === option.value}
                  onClick={() => setSort(option.value)}
                  className={cn(
                    'rounded-md px-2 py-1 text-badge font-medium transition-colors',
                    sort === option.value
                      ? 'bg-card text-foreground shadow-elevation-sm'
                      : 'text-muted-foreground hover:text-foreground',
                  )}
                >
                  {option.label}
                </button>
              ))}
            </div>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => void handleCopy()}
              disabled={isLoading || data.events.length === 0}
            >
              {copyState === 'copied' ? (
                <Check className="h-3.5 w-3.5" aria-hidden />
              ) : (
                <Copy className="h-3.5 w-3.5" aria-hidden />
              )}
              {copyState === 'copied' ? '已复制 Markdown' : '复制 Markdown'}
            </Button>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={refresh}
              disabled={isLoading}
            >
              <RefreshCw className={cn('h-3.5 w-3.5', isLoading && 'animate-spin')} aria-hidden />
              刷新
            </Button>
          </div>
        </div>

        {copyState === 'error' ? (
          <p
            role="alert"
            className="rounded-lg bg-destructive/10 px-3 py-2 text-caption text-destructive"
          >
            当前浏览器不允许写入剪贴板，请刷新后重试或手动复制。
          </p>
        ) : null}

        {data.stats.peakDate ? (
          <p className="text-caption text-muted-foreground">
            资讯峰值：<span className="font-semibold text-foreground">{data.stats.peakDate}</span>
            ，当日{' '}
            <span className="font-semibold tabular-nums text-foreground">
              {data.stats.peakCount}
            </span>{' '}
            篇；精选{' '}
            <span className="font-semibold tabular-nums text-foreground">
              {data.stats.selectedCount}
            </span>{' '}
            篇。
          </p>
        ) : null}

        {isLoading && data.events.length === 0 ? (
          <div className="space-y-2" aria-label="大事记加载中">
            {Array.from({ length: 3 }).map((_, index) => (
              <div key={index} className="h-24 animate-pulse rounded-xl bg-muted" />
            ))}
          </div>
        ) : error && data.events.length === 0 ? (
          <div className="flex flex-col items-center gap-3 rounded-xl bg-muted/50 px-4 py-10 text-center">
            <p className="text-body-sm text-muted-foreground">{error}</p>
            <Button type="button" variant="secondary" size="sm" onClick={refresh}>
              重新加载
            </Button>
          </div>
        ) : events.length === 0 ? (
          <div className="flex flex-col items-center gap-2 rounded-xl bg-muted/50 px-4 py-10 text-center">
            <CalendarClock className="h-6 w-6 text-muted-foreground" aria-hidden />
            <p className="text-body-sm font-medium text-foreground">近 {days} 天暂无大事记</p>
            <p className="text-caption text-muted-foreground">
              可以切换到更长的统计窗口，或先去主题资讯流看看历史内容。
            </p>
            <Link
              href={`/news?topic=${encodeURIComponent(slug)}`}
              className="text-caption font-medium text-primary hover:underline"
            >
              查看主题资讯
            </Link>
          </div>
        ) : (
          <ol className="relative ml-1 space-y-2.5 border-l border-line-divider pl-4">
            {events.map((event) => (
              <ChronicleEventItem key={event.key} event={event} />
            ))}
          </ol>
        )}

        <p className="text-badge leading-relaxed text-muted-foreground">
          要事门槛：入选精选、AI 评分不低于 60，或至少 2
          家来源；若窗口内没有达标要事，则回退到重要度最高的 8 条事件。重要度 = AI 评分 + 精选加成 +
          多来源/多报道加成，封顶 100。
        </p>
      </DialogContent>
    </Dialog>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
