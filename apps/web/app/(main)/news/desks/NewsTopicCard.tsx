// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import Link from 'next/link'
import { CalendarClock } from 'lucide-react'
import { ArrowUpRight } from '@/components/icons/lucide-safe'
import type { NewsTrendCatalogTopic } from '@ihui/shared/news'
import { cn } from '@/lib/utils'
import { createDateFormatter } from '@/lib/date-format'

function shortDate(iso: string | null): string {
  if (!iso) return ''
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ''
  try {
    return createDateFormatter('zh-CN', 'monthNumericDay').format(date)
  } catch {
    return ''
  }
}

function deltaOf(topic: NewsTrendCatalogTopic): { text: string; tone: string } {
  if (topic.count === 0 && topic.previousCount === 0) {
    return { text: '—', tone: 'bg-muted text-muted-foreground' }
  }
  if (topic.previousCount === 0 && topic.count > 0) {
    return {
      text: `新增 +${topic.count}`,
      tone: 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300',
    }
  }
  if (topic.delta > 0) {
    return {
      text: `+${topic.delta}`,
      tone: 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300',
    }
  }
  if (topic.delta < 0) {
    return { text: `${topic.delta}`, tone: 'bg-rose-500/10 text-rose-600 dark:text-rose-300' }
  }
  return { text: '持平', tone: 'bg-muted text-muted-foreground' }
}

function TopicSparkline({ counts, days }: { counts?: number[]; days: number }) {
  const values = Array.from({ length: days }, (_, index) => counts?.[index] ?? 0)
  const max = Math.max(1, ...values)
  const summary = values.map((count, index) => `第${index + 1}天 ${count}条`).join('，')
  return (
    <div
      className="mt-2 flex h-5 max-w-[180px] items-end gap-[2px]"
      role="img"
      aria-label={`近 ${days} 天热度走势：${summary}`}
      title={`近 ${days} 天每日资讯量走势`}
    >
      {values.map((count, index) => (
        <span
          key={index}
          className={cn(
            'min-h-[2px] flex-1 rounded-t-xs',
            count > 0 ? 'bg-sky-500/55' : 'bg-muted',
          )}
          style={{ height: `${Math.max(2, Math.round((count / max) * 20))}px` }}
        />
      ))}
    </div>
  )
}

function momentumOf(topic: NewsTrendCatalogTopic): { text: string; tone: string } | null {
  const momentum = topic.momentum
  if (!momentum || momentum.recentDays <= 0) return null
  const days = momentum.recentDays
  if (momentum.recentCount === 0 && momentum.priorCount === 0) {
    return { text: `近 ${days} 日暂无新增`, tone: 'text-muted-foreground' }
  }
  if (momentum.priorCount === 0) {
    return {
      text: `近 ${days} 日 ${momentum.recentCount} 条 · 前 ${days} 日 0 条`,
      tone: 'text-emerald-700 dark:text-emerald-300',
    }
  }
  if (momentum.delta > 0) {
    return {
      text: `近 ${days} 日 ${momentum.recentCount} 条 · 较前 ${days} 日 +${momentum.changePercent ?? 0}%`,
      tone: 'text-emerald-700 dark:text-emerald-300',
    }
  }
  if (momentum.delta < 0) {
    return {
      text: `近 ${days} 日 ${momentum.recentCount} 条 · 较前 ${days} 日 ${momentum.changePercent ?? 0}%`,
      tone: 'text-rose-600 dark:text-rose-300',
    }
  }
  return {
    text: `近 ${days} 日 ${momentum.recentCount} 条 · 与前 ${days} 日持平`,
    tone: 'text-muted-foreground',
  }
}

export function NewsTopicCard({
  topic,
  days,
  onChronicle,
}: {
  topic: NewsTrendCatalogTopic
  days: number
  onChronicle?: () => void
}) {
  const delta = deltaOf(topic)
  const momentum = momentumOf(topic)
  const date = shortDate(topic.latest?.publishedAt ?? null)
  const topicHref = `/news?topic=${encodeURIComponent(topic.slug)}`
  return (
    <div className="group relative flex min-h-[138px] flex-col rounded-lg bg-card p-3.5 shadow-elevation-sm transition-colors hover:bg-accent/60">
      <Link href={topicHref} className="flex flex-1 flex-col">
        <div className="flex items-start justify-between gap-2">
          <span className="text-body-sm font-semibold text-foreground group-hover:text-primary">
            {topic.label}
          </span>
          <span
            className={cn(
              'shrink-0 rounded-md px-1.5 py-0.5 text-badge font-medium tabular-nums',
              delta.tone,
            )}
          >
            {delta.text}
          </span>
        </div>
        <p className="mt-1 text-badge text-muted-foreground">
          近 {days} 天{' '}
          <span className="font-semibold tabular-nums text-foreground">{topic.count}</span> 条 ·
          前期 {topic.previousCount} 条
        </p>
        <TopicSparkline counts={topic.dailyCounts} days={days} />
        {momentum ? (
          <p className={cn('mt-1 text-badge font-medium tabular-nums', momentum.tone)}>
            {momentum.text}
          </p>
        ) : null}
        <div className="mt-2 flex-1 rounded-lg bg-muted/40 p-2">
          {topic.latest ? (
            <>
              <p className="line-clamp-2 text-caption font-medium leading-snug text-foreground/90">
                {topic.latest.title}
              </p>
              <p className="mt-1 truncate text-badge text-muted-foreground">
                {topic.latest.sourceName || '公开信源'}
                {date ? ` · ${date}` : ''}
              </p>
            </>
          ) : (
            <p className="text-badge leading-relaxed text-muted-foreground">
              近 {days} 天暂无相关资讯，点击进入主题流查看历史内容
            </p>
          )}
        </div>
        <span className="mt-2 inline-flex items-center gap-0.5 text-badge font-medium text-muted-foreground group-hover:text-primary">
          查看主题资讯
          <ArrowUpRight className="h-3 w-3" aria-hidden />
        </span>
      </Link>
      <button
        type="button"
        onClick={onChronicle}
        aria-label={`${topic.label} 大事记`}
        className="absolute bottom-2.5 right-3 inline-flex items-center gap-1 rounded-md bg-muted/70 px-2 py-1 text-badge font-medium text-foreground/80 transition-colors hover:bg-accent hover:text-primary"
      >
        <CalendarClock className="h-3 w-3" aria-hidden />
        大事记
      </button>
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
