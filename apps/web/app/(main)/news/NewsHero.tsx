// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

'use client'

import Link from 'next/link'
import { useLocale, useTranslations } from 'next-intl'
import { Minus, Sparkles, TrendingDown, TrendingUp } from 'lucide-react'
import { Button } from '@ihui/ui-react'
import { ArrowUpRight, Flame } from '@/components/icons/lucide-safe'
import type { NewsHotTopic, NewsIntelligencePayload } from '@ihui/shared/news'
import {
  formatNewsHeat,
  newsHotTopicDisplayHeat,
  newsHotTopicHeatTier,
  newsHotTopicTrendView,
} from '@ihui/shared/news'
import { formatNewsClock as formatClock } from './helpers'
import { createDateFormatter } from '@/lib/date-format'

const TIER_LABEL_KEYS: Record<string, string> = {
  爆: 'heatTierBurst',
  热: 'heatTierHot',
  升: 'heatTierRising',
  新: 'heatTierNew',
}

function formatMastheadDate(locale: string): string {
  try {
    return createDateFormatter(locale, 'monthLongDayWeekdayLong').format(new Date())
  } catch {
    return ''
  }
}

function StatChip({ label, value }: { label: string; value: number | string }) {
  return (
    <span className="inline-flex items-baseline gap-1 rounded-md bg-card px-2 py-1 shadow-elevation-sm">
      <span className="text-caption font-semibold tabular-nums text-foreground">{value}</span>
      <span className="text-badge text-muted-foreground">{label}</span>
    </span>
  )
}

/** 迷你 24 小时热度曲线：数据不足时返回占位短横线，不画假趋势。 */
function HotSpark({ spark }: { spark?: Array<number | null> }) {
  const points = (spark ?? []).filter(
    (v): v is number => typeof v === 'number' && Number.isFinite(v),
  )
  if (points.length < 3) return <span className="hidden w-12 shrink-0 sm:block" aria-hidden />
  const min = Math.min(...points)
  const max = Math.max(...points)
  const span = max - min || 1
  const step = 52 / (points.length - 1)
  const polyline = points
    .map(
      (value, index) =>
        `${(index * step).toFixed(1)},${(17 - ((value - min) / span) * 14).toFixed(1)}`,
    )
    .join(' ')
  return (
    <svg
      width="52"
      height="18"
      viewBox="0 0 52 18"
      className="hidden shrink-0 text-orange-500 sm:block"
      aria-hidden
    >
      <polyline
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        points={polyline}
      />
    </svg>
  )
}

function HotMeta({ topic }: { topic: NewsHotTopic }) {
  const t = useTranslations('newsDesk')
  const hotT = useTranslations('aiNews.newsHot')
  const locale = useLocale()
  const heat = newsHotTopicDisplayHeat(topic)
  const tier = newsHotTopicHeatTier(heat)
  const trend = newsHotTopicTrendView(topic)
  const trendTone =
    trend?.tone === 'up' || (trend?.pctText?.startsWith('+') ?? false)
      ? 'up'
      : trend?.tone === 'down' || (trend?.pctText?.startsWith('-') ?? false)
        ? 'down'
        : 'flat'
  const TrendIcon = trendTone === 'up' ? TrendingUp : trendTone === 'down' ? TrendingDown : Minus
  const participants = (topic.participants ?? []).slice(0, 3)

  return (
    <span className="mt-0.5 flex min-w-0 flex-wrap items-center gap-x-2 gap-y-0.5 text-caption text-muted-foreground">
      <span className="rounded bg-orange-500/10 px-1 text-badge font-medium text-orange-600 dark:text-orange-400">
        {hotT(TIER_LABEL_KEYS[tier] ?? 'heatTierNew')}
      </span>
      <span className="inline-flex items-center gap-0.5 font-semibold tabular-nums text-orange-600 dark:text-orange-400">
        <Flame className="h-3 w-3" aria-hidden />
        {formatNewsHeat(heat, locale)}
      </span>
      {trend && (
        <span
          className={
            'inline-flex items-center gap-0.5 tabular-nums ' +
            (trendTone === 'up'
              ? 'text-emerald-600 dark:text-emerald-400'
              : trendTone === 'down'
                ? 'text-rose-600 dark:text-rose-400'
                : 'text-muted-foreground')
          }
        >
          <TrendIcon className="h-3 w-3" aria-hidden />
          {trend.pctText ?? trend.label}
        </span>
      )}
      {participants.length > 0 ? (
        <span className="inline-flex min-w-0 items-center gap-1">
          <span className="flex -space-x-1.5" aria-hidden>
            {participants.map((p, idx) =>
              p.iconUrl ? (
                <img
                  key={`${p.sourceId}-${idx}`}
                  src={p.iconUrl}
                  alt=""
                  className="h-3.5 w-3.5 rounded-md bg-muted object-cover"
                />
              ) : (
                <span
                  key={`${p.sourceId}-${idx}`}
                  className="ui-chip inline-flex h-3.5 w-3.5 items-center justify-center rounded-md bg-muted text-badge font-medium text-foreground/70 ring-1 ring-card"
                >
                  {p.name.slice(0, 1)}
                </span>
              ),
            )}
          </span>
          {topic.sourceCount > 1 ? (
            <span>{t('sources', { n: topic.sourceCount })}</span>
          ) : (
            <span className="truncate">{participants[0]?.name}</span>
          )}
        </span>
      ) : (
        topic.sourceCount > 0 && <span>{t('sources', { n: topic.sourceCount })}</span>
      )}
    </span>
  )
}

interface Props {
  intelligence: NewsIntelligencePayload
  isLoading: boolean
  onOpenHot: () => void
  onOpenDaily: () => void
}

/**
 * 资讯首页头版：今日速览 + 紧凑热点榜 Top 5。
 * 把「AI 日报」「趋势脉搏」下沉到右侧栏，窄栏时信息流直接紧跟热点榜，避免首屏看不到新闻。
 */
export function NewsHero({ intelligence, isLoading, onOpenHot }: Props) {
  const t = useTranslations('newsDesk')
  const feedT = useTranslations('aiNewsFeed')
  const ui = useTranslations('newsFeedUi')
  const locale = useLocale()
  const { stats, hotTopics, hotMeta, updatedAt } = intelligence
  const syncedClock = formatClock(updatedAt, locale)
  const hotList = hotTopics.slice(0, 5)

  if (isLoading && hotList.length === 0) {
    return (
      <section className="space-y-2.5" role="status" aria-label={feedT('loadingMore')}>
        <div className="h-5 w-48 rounded-md bg-muted" />
        <div className="rounded-lg bg-card p-4 shadow-elevation-sm">
          <div className="h-5 w-32 rounded-md bg-muted" />
          <div className="mt-3 space-y-2">
            {[0, 1, 2, 3, 4].map((i) => (
              <div key={i} className="h-9 animate-pulse rounded-lg bg-muted/70" />
            ))}
          </div>
        </div>
      </section>
    )
  }

  return (
    <section className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5 px-0.5">
        <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 text-caption text-muted-foreground">
          <span className="inline-flex items-center gap-1.5 font-medium text-foreground">
            <Sparkles className="h-3.5 w-3.5 text-amber-500" aria-hidden />
            {ui('heroToday')}
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-md bg-emerald-500/10 px-2 py-0.5 font-medium text-emerald-700 dark:text-emerald-300">
            <span className="relative flex h-1.5 w-1.5">
              <span className="absolute inline-flex h-1.5 w-1.5 rounded-full bg-emerald-500 opacity-60 motion-safe:animate-ping" />
              <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-emerald-500" />
            </span>
            {t('eyebrow')}
          </span>
          <span suppressHydrationWarning>{formatMastheadDate(locale)}</span>
          {syncedClock && (
            <span className="text-muted-foreground/80" suppressHydrationWarning>
              {t('updatedAt', { time: syncedClock })}
            </span>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <StatChip label={t('statsArticles')} value={stats.totalArticles} />
          <StatChip label={t('statsSources')} value={stats.totalSources} />
          <StatChip label={t('statsHot')} value={stats.hotTopics} />
          {stats.maxAiScore !== null && stats.maxAiScore !== undefined && (
            <StatChip label={t('statsMaxScore')} value={stats.maxAiScore} />
          )}
        </div>
      </div>

      <article className="rounded-2xl bg-card p-3.5 shadow-elevation-sm sm:p-4">
        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
          <h2 className="inline-flex items-center gap-1.5 section-title-sm text-foreground">
            <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-orange-500/12 text-orange-500">
              <Flame className="h-3.5 w-3.5" aria-hidden />
            </span>
            {t('hotBoard')}
            {hotMeta?.windowHours ? (
              <span className="text-caption font-normal text-muted-foreground">
                · {t('home.hotWindow', { hours: hotMeta.windowHours })}
              </span>
            ) : null}
          </h2>
          <Button
            variant="bare"
            size="auto"
            type="button"
            onClick={onOpenHot}
            className="inline-flex items-center gap-1 text-caption font-medium text-muted-foreground transition-colors hover:text-primary"
          >
            {t('viewAllStories')}
            <ArrowUpRight className="h-3.5 w-3.5" aria-hidden />
          </Button>
        </div>
        {hotList.length > 0 ? (
          <ol className="mt-2">
            {hotList.map((topic, index) => {
              const displayRank = index + 1
              return (
                <li key={topic.storyPublicId}>
                  <Link
                    href={`/news/story/${encodeURIComponent(topic.storyPublicId)}`}
                    className="group flex items-center gap-2.5 rounded-lg px-1 py-1.5 transition-colors hover:bg-accent/60"
                  >
                    <span
                      className={
                        'w-4 shrink-0 text-center text-body-sm font-bold tabular-nums ' +
                        (displayRank === 1
                          ? 'text-rose-500'
                          : displayRank === 2
                            ? 'text-amber-500'
                            : displayRank === 3
                              ? 'text-sky-500'
                              : 'text-muted-foreground/70')
                      }
                    >
                      {displayRank}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="line-clamp-1 text-body-sm font-medium leading-snug text-foreground transition-colors group-hover:text-primary">
                        {topic.title}
                      </span>
                      <HotMeta topic={topic} />
                    </span>
                    <HotSpark spark={topic.spark} />
                    <ArrowUpRight
                      className="hidden h-3.5 w-3.5 shrink-0 text-muted-foreground/40 transition-all group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-primary sm:block"
                      aria-hidden
                    />
                  </Link>
                </li>
              )
            })}
          </ol>
        ) : (
          <p className="mt-3 text-body-sm text-muted-foreground">{feedT('hotEmpty')}</p>
        )}
      </article>
    </section>
  )
}
