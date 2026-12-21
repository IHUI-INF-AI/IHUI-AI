// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import Link from 'next/link'
import { useLocale, useTranslations } from 'next-intl'
import { FileText, Radio } from 'lucide-react'
import { ArrowUpRight } from '@/components/icons/lucide-safe'
import {
  type NewsStoryArchiveEntry,
  type NewsStoryStatus,
} from '@ihui/shared/news'
import { cn } from '@/lib/utils'
import { formatNewsCompactDateTime as formatTime } from './helpers'

const STATUS_TONE: Record<NewsStoryStatus, string> = {
  active: 'bg-rose-500/12 text-rose-700 dark:text-rose-300',
  watching: 'bg-amber-500/12 text-amber-700 dark:text-amber-300',
  settled: 'bg-muted text-muted-foreground',
  unknown: 'bg-muted text-muted-foreground',
}

const STATUS_KEYS: Record<NewsStoryStatus, string> = {
  active: 'statusActive',
  watching: 'statusWatching',
  settled: 'statusSettled',
  unknown: 'statusUnknown',
}

const STATUS_DOT: Record<NewsStoryStatus, string> = {
  active: 'bg-rose-500',
  watching: 'bg-amber-500',
  settled: 'bg-muted-foreground/60',
  unknown: 'bg-muted-foreground/60',
}

/** 事件库条目卡片：状态、主题、来源/报道规模、站内收录情况一屏可扫。 */
export function StoryArchiveCard({ entry }: { entry: NewsStoryArchiveEntry }) {
  const t = useTranslations('aiNews')
  const locale = useLocale()
  const storyHref = `/news/story/${encodeURIComponent(entry.publicId)}`
  const topicLabel = (slug: string, fallback: string) => {
    const key = `newsTopics.topicLabels.${slug}`
    return t.has(key) ? t(key) : fallback
  }
  return (
    <li className="rounded-lg bg-card p-4 shadow-elevation-sm transition-colors hover:bg-muted/40">
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={cn(
                'inline-flex shrink-0 items-center gap-1 rounded-md px-1.5 py-0.5 text-badge font-semibold',
                STATUS_TONE[entry.status],
              )}
            >
              <span
                className={cn('h-1.5 w-1.5 rounded-full', STATUS_DOT[entry.status])}
                aria-hidden
              />
              {t(`newsStories.${STATUS_KEYS[entry.status] ?? 'statusUnknown'}`)}
            </span>
            <h3 className="min-w-0 flex-1 text-body font-semibold leading-snug tracking-tight">
              <Link href={storyHref} className="hover:text-primary">
                {entry.title}
              </Link>
            </h3>
          </div>

          {entry.summary && (
            <p className="mt-1.5 line-clamp-2 text-body-sm leading-relaxed text-muted-foreground">
              {entry.summary}
            </p>
          )}

          {entry.topics.length > 0 && (
            <div className="mt-2 flex flex-wrap items-center gap-1.5">
              {entry.topics.slice(0, 4).map((topic) => (
                <span
                  key={topic.slug}
                  className="rounded-md bg-muted px-1.5 py-0.5 text-caption text-muted-foreground"
                >
                  {topicLabel(topic.slug, topic.name)}
                </span>
              ))}
              {entry.topics.length > 4 && (
                <span className="text-caption text-muted-foreground">
                  +{entry.topics.length - 4}
                </span>
              )}
            </div>
          )}

          <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-caption text-muted-foreground">
            <span className="inline-flex items-center gap-1">
              <Radio className="h-3.5 w-3.5" aria-hidden />
              {t('newsStories.sourceCount', { count: entry.sourceCount })}
            </span>
            <span className="inline-flex items-center gap-1">
              <FileText className="h-3.5 w-3.5" aria-hidden />
              {t('newsStories.reportCount', { count: entry.reportCount })}
            </span>
            {entry.firstReportAt && (
              <span suppressHydrationWarning>
                {t('newsStories.startedAt', { time: formatTime(entry.firstReportAt, locale) })}
              </span>
            )}
            {entry.latestAt && (
              <span suppressHydrationWarning>
                {t('newsStories.updatedAt', { time: formatTime(entry.latestAt, locale) })}
              </span>
            )}
            {entry.coverageCount > 0 && (
              <span className="rounded bg-emerald-500/10 px-1.5 py-0.5 font-medium text-emerald-700 dark:text-emerald-300">
                {t('newsStories.coveredCount', { count: entry.coverageCount })}
                {typeof entry.maxAiScore === 'number'
                  ? ` · AI ${Math.round(entry.maxAiScore)}`
                  : ''}
              </span>
            )}
          </div>
        </div>

        <Link
          href={storyHref}
          aria-label={t('newsStories.viewTimelineAria', { title: entry.title })}
          className="mt-1 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
        >
          <ArrowUpRight className="h-4 w-4" aria-hidden />
        </Link>
      </div>
    </li>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
