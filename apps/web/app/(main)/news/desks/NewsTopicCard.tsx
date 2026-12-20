// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import Link from 'next/link'
import { ArrowUpRight } from '@/components/icons/lucide-safe'
import type { NewsTrendCatalogTopic } from '@ihui/shared/news'
import { cn } from '@/lib/utils'

function shortDate(iso: string | null): string {
  if (!iso) return ''
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ''
  try {
    return new Intl.DateTimeFormat('zh-CN', { month: 'numeric', day: 'numeric' }).format(date)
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

export function NewsTopicCard({ topic, days }: { topic: NewsTrendCatalogTopic; days: number }) {
  const delta = deltaOf(topic)
  const date = shortDate(topic.latest?.publishedAt ?? null)
  return (
    <Link
      href={`/news?topic=${encodeURIComponent(topic.slug)}`}
      className="group flex min-h-[138px] flex-col rounded-lg bg-card p-3.5 shadow-elevation-sm transition-colors hover:bg-accent/60"
    >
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
        <span className="font-semibold tabular-nums text-foreground">{topic.count}</span> 条 · 前期{' '}
        {topic.previousCount} 条
      </p>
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
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
