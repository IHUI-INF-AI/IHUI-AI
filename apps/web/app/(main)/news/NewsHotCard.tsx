// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import Link from 'next/link'
import { useLocale, useTranslations } from 'next-intl'
import { Minus, Radio, Sparkles, TrendingDown, TrendingUp } from 'lucide-react'
import { ArrowUpRight, Flame } from '@/components/icons/lucide-safe'
import {
  formatNewsHeat,
  newsHeatSparkChangePct,
  newsHotTopicDisplayHeat,
  newsHotTopicTrendView,
  type NewsHotParticipant,
  type NewsHotTopic,
} from '@ihui/shared/news'
import { cn } from '@/lib/utils'
import { formatNewsCompactDateTime as formatTime } from './helpers'
import { NewsSparkline } from './NewsSparkline'

const RANK_TONE: Record<number, string> = {
  1: 'bg-rose-500/12 text-rose-600 dark:text-rose-400',
  2: 'bg-amber-500/12 text-amber-700 dark:text-amber-400',
  3: 'bg-sky-500/12 text-sky-700 dark:text-sky-400',
}

function ParticipantStack({
  participants,
  total,
}: {
  participants?: NewsHotParticipant[]
  total?: number
}) {
  const ht = useTranslations('aiNews')
  const list = (participants ?? []).filter((p) => Boolean(p.name)).slice(0, 5)
  const fallbackCount = (participants ?? []).length
  const count =
    typeof total === 'number' && Number.isFinite(total) && total > 0
      ? Math.round(total)
      : fallbackCount
  if (list.length === 0 && count === 0) return null
  return (
    <span className="inline-flex items-center">
      {list.length > 0 && (
        <span className="flex -space-x-1.5">
          {list.map((p, index) => (
            <span
              key={`${p.sourceId || p.name}-${index}`}
              data-tooltip={`${p.name}${p.kind === 'editorial' ? ht('newsHot.kindEditorial') : p.kind === 'signal' ? ht('newsHot.kindSignal') : ''}`}
              className="inline-flex h-5 w-5 items-center justify-center overflow-hidden rounded-md border border-line-inverse bg-muted text-size-badge font-semibold text-muted-foreground"
            >
              {p.iconUrl ? (
                // eslint-disable-next-line @next/next/no-img-element -- 头像来自上游信源代理，域名不可枚举
                <img
                  src={p.iconUrl}
                  alt=""
                  loading="lazy"
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover"
                />
              ) : (
                p.name.slice(0, 1).toUpperCase()
              )}
            </span>
          ))}
        </span>
      )}
      {count > 0 && (
        <span className={cn('text-caption text-muted-foreground', list.length > 0 && 'ml-1.5')}>
          {ht('newsHot.participants', { count })}
        </span>
      )}
    </span>
  )
}

function TrendPill({ topic }: { topic: NewsHotTopic }) {
  const ht = useTranslations('aiNews')
  const view = newsHotTopicTrendView(topic)
  if (!view) return null
  const badges = topic.badges ?? []
  const label = badges.includes('surge')
    ? ht('newsHot.trendSurge')
    : badges.includes('new') || topic.trend === 'new'
      ? ht('newsHot.trendNew')
      : badges.includes('rising') || topic.trend === 'up'
        ? ht('newsHot.trendRising')
        : topic.trend === 'down'
          ? ht('newsHot.trendDown')
          : ht('newsHot.trendFlat')
  const tone =
    view.tone === 'up'
      ? 'bg-orange-500/12 text-orange-700 dark:text-orange-300'
      : view.tone === 'down'
        ? 'bg-sky-500/12 text-sky-700 dark:text-sky-300'
        : view.tone === 'new'
          ? 'bg-rose-500/12 text-rose-700 dark:text-rose-300'
          : 'bg-muted text-muted-foreground'
  const Icon =
    view.tone === 'up'
      ? TrendingUp
      : view.tone === 'down'
        ? TrendingDown
        : view.tone === 'new'
          ? Sparkles
          : Minus
  return (
    <span
      className={cn(
        'inline-flex shrink-0 items-center gap-1 rounded-md px-1.5 py-0.5 text-badge font-semibold',
        tone,
      )}
    >
      <Icon className="h-3 w-3" aria-hidden />
      {label}
      {view.pctText && <span className="tabular-nums">{view.pctText}</span>}
    </span>
  )
}

function RankBadge({ rank }: { rank: number }) {
  return (
    <span
      className={cn(
        'mt-0.5 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-body-sm font-semibold tabular-nums',
        RANK_TONE[rank] ?? 'bg-muted text-muted-foreground',
      )}
    >
      {rank}
    </span>
  )
}

interface Props {
  topic: NewsHotTopic
  variant?: 'featured' | 'compact'
}

/** 热点事件卡片：featured 用于前 3 名展开视图，compact 用于 4–10 名高密度视图。 */
export function NewsHotCard({ topic, variant = 'featured' }: Props) {
  const ht = useTranslations('aiNews')
  const locale = useLocale()
  const rank = topic.rank
  const heat = newsHotTopicDisplayHeat(topic)
  const spark = topic.spark ?? []
  const sparkPct = newsHeatSparkChangePct(spark)
  const storyHref = `/news/story/${encodeURIComponent(topic.storyPublicId)}`
  const coverage = topic.coverageCount ?? 0
  if (variant === 'compact') {
    return (
      <li className="rounded-lg bg-card px-4 py-3 shadow-elevation-sm">
        <div className="flex items-start gap-3">
          <RankBadge rank={rank} />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="min-w-0 flex-1 section-title-sm leading-snug tracking-tight">
                <Link href={storyHref} className="hover:text-primary">
                  {topic.title}
                </Link>
              </h3>
              <TrendPill topic={topic} />
            </div>
            <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-caption text-muted-foreground">
              <span className="inline-flex items-center gap-1 font-semibold tabular-nums text-orange-600 dark:text-orange-400">
                <Flame className="h-3.5 w-3.5" aria-hidden />
                {formatNewsHeat(heat, locale)}
              </span>
              {spark.length > 0 && <NewsSparkline values={spark} width={84} height={24} />}
              {sparkPct !== null && (
                <span
                  className={cn(
                    'tabular-nums',
                    sparkPct >= 0
                      ? 'text-orange-600 dark:text-orange-400'
                      : 'text-sky-600 dark:text-sky-400',
                  )}
                >
                  {ht('newsHot.last6h', {
                    pct: `${sparkPct > 0 ? '+' : ''}${sparkPct}%`,
                  })}
                </span>
              )}
              <span className="inline-flex items-center gap-1">
                <Radio className="h-3 w-3" aria-hidden />
                {ht('newsHot.sourceCount', { count: topic.sourceCount })}
              </span>
              <ParticipantStack participants={topic.participants} total={topic.participantCount} />
              {coverage > 0 && (
                <span className="rounded bg-emerald-500/10 px-1.5 py-0.5 font-medium text-emerald-700 dark:text-emerald-300">
                  {ht('newsHot.coveredCount', { count: coverage })}
                </span>
              )}
            </div>
            {topic.latestTitle && (
              <p className="mt-1.5 truncate text-caption text-muted-foreground">
                <span className="font-medium text-foreground/75">
                  {ht('newsHot.latestProgressColon')}
                </span>
                {topic.latestTitle}
              </p>
            )}
          </div>
        </div>
      </li>
    )
  }
  return (
    <li className="rounded-lg bg-card p-4 shadow-elevation-sm sm:p-5">
      <div className="flex items-start gap-3.5">
        <RankBadge rank={rank} />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="min-w-0 text-title font-semibold leading-snug tracking-tight text-foreground">
              <Link href={storyHref} className="hover:text-primary">
                {topic.title}
              </Link>
            </h3>
            <TrendPill topic={topic} />
          </div>
          {(topic.summary || topic.articleSummary) && (
            <p className="mt-1.5 line-clamp-2 text-body-sm leading-relaxed text-muted-foreground">
              {topic.summary || topic.articleSummary}
            </p>
          )}
          {topic.latestTitle && (
            <p className="mt-2 line-clamp-1 rounded-lg bg-muted/50 px-2.5 py-1.5 text-caption text-foreground/80">
              <span className="font-semibold text-foreground/70">
                {ht('newsHot.latestProgress')}
              </span>
              <span className="mx-1.5 text-muted-foreground">·</span>
              {topic.latestTitle}
            </p>
          )}
          <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-caption text-muted-foreground">
            <span className="inline-flex items-center gap-1 font-semibold tabular-nums text-orange-600 dark:text-orange-400">
              <Flame className="h-3.5 w-3.5" aria-hidden />
              {ht('newsHot.heat', { value: formatNewsHeat(heat) })}
            </span>
            {spark.length > 0 && <NewsSparkline values={spark} width={108} height={30} />}
            {sparkPct !== null && (
              <span
                className={cn(
                  'tabular-nums font-medium',
                  sparkPct >= 0
                    ? 'text-orange-600 dark:text-orange-400'
                    : 'text-sky-600 dark:text-sky-400',
                )}
              >
                {ht('newsHot.last6h', {
                  pct: `${sparkPct > 0 ? '+' : ''}${sparkPct}%`,
                })}
              </span>
            )}
            <span className="inline-flex items-center gap-1">
              <Radio className="h-3.5 w-3.5" aria-hidden />
              {ht('newsHot.sourceCountLong', { count: topic.sourceCount })}
            </span>
            {coverage > 0 && (
              <span className="rounded bg-emerald-500/10 px-1.5 py-0.5 font-medium text-emerald-700 dark:text-emerald-300">
                {topic.coverageSources
                  ? ht('newsHot.coveredCountLong', {
                      count: coverage,
                      sources: topic.coverageSources,
                    })
                  : ht('newsHot.coveredCount', { count: coverage })}
              </span>
            )}
            {topic.latestAt && (
              <span className="inline-flex items-center gap-1" suppressHydrationWarning>
                {formatTime(topic.latestAt, locale)}
              </span>
            )}
          </div>
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
            <ParticipantStack participants={topic.participants} total={topic.participantCount} />
            <div className="flex flex-wrap items-center gap-3 text-caption">
              <Link
                href={storyHref}
                className="inline-flex items-center gap-1 font-medium text-foreground hover:text-primary"
              >
                {ht('newsHot.storyTimeline')}
                <ArrowUpRight className="h-3.5 w-3.5" aria-hidden />
              </Link>
              {topic.articleId && (
                <Link
                  href={`/news/${topic.articleId}`}
                  className="text-muted-foreground hover:text-foreground"
                >
                  {ht('newsHot.readOnSite')}
                </Link>
              )}
              {topic.originalUrl && (
                <a
                  href={topic.originalUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-muted-foreground hover:text-foreground"
                >
                  {ht('newsHot.original')}
                  <ArrowUpRight className="h-3.5 w-3.5" aria-hidden />
                </a>
              )}
            </div>
          </div>
        </div>
      </div>
    </li>
  )
}
