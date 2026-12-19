// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]: news-hero-intelligence-20261219

'use client'

import Link from 'next/link'
import { useTranslations } from 'next-intl'
import { ArrowUpRight, Flame, Gauge, Radio, Sparkles } from 'lucide-react'
import type { NewsIntelligencePayload } from '@ihui/shared/news'

function formatMastheadDate(): string {
  try {
    return new Intl.DateTimeFormat('zh-CN', {
      month: 'long',
      day: 'numeric',
      weekday: 'long',
    }).format(new Date())
  } catch {
    return ''
  }
}

function formatClock(iso: string | null | undefined): string {
  if (!iso) return ''
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ''
  try {
    return new Intl.DateTimeFormat('zh-CN', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).format(date)
  } catch {
    return date.toLocaleTimeString()
  }
}

function formatPeriod(period: string | null | undefined): string {
  if (!period) return ''
  const parsed = new Date(period)
  if (Number.isNaN(parsed.getTime())) return period
  try {
    return new Intl.DateTimeFormat('zh-CN', { month: 'long', day: 'numeric' }).format(parsed)
  } catch {
    return period
  }
}

function StatChip({ label, value }: { label: string; value: number | string }) {
  return (
    <div className="flex items-baseline gap-1.5 rounded-lg bg-card px-3 py-1.5 shadow-sm">
      <span className="text-body-sm font-semibold tabular-nums text-foreground">{value}</span>
      <span className="text-caption text-muted-foreground">{label}</span>
    </div>
  )
}

interface Props {
  intelligence: NewsIntelligencePayload
  isLoading: boolean
  onOpenHot: () => void
  onOpenDaily: () => void
}

/**
 * 资讯情报台头版：实时统计 + AI 日报导语 + 多源热点事件榜。
 * 全部数据来自 `/api/news/intelligence`（站内快照优先，上游抖动不空白）。
 */
export function NewsHero({ intelligence, isLoading, onOpenHot, onOpenDaily }: Props) {
  const t = useTranslations('newsDesk')
  const feedT = useTranslations('aiNewsFeed')
  const { stats, hotTopics, reports, updatedAt } = intelligence
  const daily = reports.daily
  const syncedClock = formatClock(updatedAt)

  if (isLoading && hotTopics.length === 0) {
    return (
      <section className="space-y-3" role="status" aria-label={feedT('loadingMore')}>
        <div className="h-6 w-64 rounded-md bg-muted" />
        <div className="grid grid-cols-1 gap-3 @[620px]:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)]">
          <div className="h-[240px] rounded-2xl bg-muted" />
          <div className="h-[240px] rounded-2xl bg-muted" />
        </div>
      </section>
    )
  }

  return (
    <section className="space-y-3">
      <div className="flex flex-wrap items-end justify-between gap-3 px-0.5">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2 text-caption text-muted-foreground">
            <span className="inline-flex items-center gap-1.5 rounded-md bg-emerald-500/10 px-2 py-0.5 font-medium text-emerald-700 dark:text-emerald-300">
              <span className="relative flex h-1.5 w-1.5">
                <span className="absolute inline-flex h-full w-full rounded-full bg-emerald-500 opacity-60 motion-safe:animate-ping" />
                <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-emerald-500" />
              </span>
              {t('eyebrow')}
            </span>
            <span suppressHydrationWarning>{formatMastheadDate()}</span>
            {syncedClock && (
              <span className="text-muted-foreground/80" suppressHydrationWarning>
                {t('updatedAt', { time: syncedClock })}
              </span>
            )}
          </div>
          <h2 className="mt-2 text-xl font-semibold tracking-tight text-foreground @[680px]:text-2xl">
            {t('heading')}
          </h2>
          <p className="mt-1 text-body-sm text-muted-foreground">{t('desc')}</p>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <StatChip label={t('statsArticles')} value={stats.totalArticles} />
          <StatChip label={t('statsSources')} value={stats.totalSources} />
          <StatChip label={t('statsSelected')} value={stats.selectedCount} />
          <StatChip label={t('statsHot')} value={stats.hotTopics} />
          {stats.maxAiScore != null && (
            <StatChip label={t('statsMaxScore')} value={stats.maxAiScore} />
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 @[620px]:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)]">
        <article className="relative flex min-h-[238px] flex-col overflow-hidden rounded-2xl bg-gradient-to-br from-slate-950 via-slate-900 to-indigo-950 p-5 text-slate-100 shadow-sm">
          <div
            aria-hidden
            className="pointer-events-none absolute -right-12 -top-16 h-48 w-48 rounded-full bg-indigo-500/20 blur-2xl"
          />
          <div className="relative flex items-center justify-between gap-2 text-caption text-slate-400">
            <span className="inline-flex items-center gap-1.5 font-medium text-slate-200">
              <Sparkles className="h-3.5 w-3.5 text-amber-300" />
              {t('viewDaily')}
            </span>
            <span>
              {daily ? formatPeriod(daily.period) : feedT('briefNotReady')}
            </span>
          </div>
          {daily ? (
            <>
              <h3 className="relative mt-3 line-clamp-2 text-lg font-semibold leading-snug text-white @[700px]:text-xl">
                {daily.title || feedT('briefTitle')}
              </h3>
              {daily.summary && (
                <p className="relative mt-2 line-clamp-4 text-body-sm leading-relaxed text-slate-300">
                  {daily.summary}
                </p>
              )}
              <div className="relative mt-auto flex flex-wrap items-center gap-3 pt-4">
                <button
                  type="button"
                  onClick={onOpenDaily}
                  className="inline-flex items-center gap-1 rounded-lg bg-white/10 px-3 py-1.5 text-caption font-medium text-white transition-colors hover:bg-white/20"
                >
                  {t('viewDailyReport')}
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </button>
                {stats.latestReportPeriod && (
                  <span className="text-caption text-slate-400">
                    {t('reportPeriod', { period: stats.latestReportPeriod })}
                  </span>
                )}
              </div>
            </>
          ) : (
            <div className="relative mt-4 flex flex-1 flex-col justify-between">
              <p className="text-body-sm text-slate-300">{feedT('briefEmpty')}</p>
              <button
                type="button"
                onClick={onOpenDaily}
                className="mt-4 inline-flex w-fit items-center gap-1 rounded-lg bg-white/10 px-3 py-1.5 text-caption font-medium text-white transition-colors hover:bg-white/20"
              >
                {t('viewDaily')}
                <ArrowUpRight className="h-3.5 w-3.5" />
              </button>
            </div>
          )}
        </article>

        <article className="flex min-h-[238px] flex-col rounded-2xl bg-card p-5 shadow-sm">
          <div className="flex items-center justify-between gap-2">
            <h3 className="inline-flex items-center gap-1.5 text-body font-semibold text-foreground">
              <Flame className="h-4 w-4 text-orange-500" />
              {t('hotBoard')}
            </h3>
            <button
              type="button"
              onClick={onOpenHot}
              className="inline-flex items-center gap-1 text-caption font-medium text-muted-foreground transition-colors hover:text-primary"
            >
              {t('viewAllStories')}
              <ArrowUpRight className="h-3.5 w-3.5" />
            </button>
          </div>
          {hotTopics.length > 0 ? (
            <ol className="mt-3 flex-1 space-y-2.5">
              {hotTopics.slice(0, 5).map((topic) => {
                const content = (
                  <>
                    <span
                      className={
                        'w-4 shrink-0 pt-0.5 text-center text-body-sm font-semibold tabular-nums ' +
                        (topic.rank === 1
                          ? 'text-rose-500'
                          : topic.rank === 2
                            ? 'text-amber-500'
                            : topic.rank === 3
                              ? 'text-sky-500'
                              : 'text-muted-foreground')
                      }
                    >
                      {topic.rank}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="line-clamp-2 text-body-sm font-medium leading-snug text-foreground transition-colors group-hover:text-primary">
                        {topic.title}
                      </span>
                      <span className="mt-1 flex flex-wrap items-center gap-1.5 text-caption text-muted-foreground">
                        <span className="truncate">{topic.sourceName || t('publicSource')}</span>
                        {topic.sourceCount > 1 && (
                          <span className="rounded-md bg-muted px-1.5 py-0.5 text-[11px] leading-none">
                            {t('sources', { n: topic.sourceCount })}
                          </span>
                        )}
                        {topic.participantCount > 0 && (
                          <span className="hidden @[380px]:inline">
                            {t('participants', { n: topic.participantCount })}
                          </span>
                        )}
                      </span>
                    </span>
                    <ArrowUpRight className="mt-0.5 h-3.5 w-3.5 shrink-0 text-muted-foreground/50 transition-all group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-primary" />
                  </>
                )
                return (
                  <li key={topic.storyPublicId}>
                    {topic.articleId ? (
                      <Link href={`/news/${topic.articleId}`} className="group flex items-start gap-2.5">
                        {content}
                      </Link>
                    ) : (
                      <a
                        href={topic.originalUrl || '#'}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="group flex items-start gap-2.5"
                      >
                        {content}
                      </a>
                    )}
                  </li>
                )
              })}
            </ol>
          ) : (
            <p className="mt-6 flex-1 text-body-sm text-muted-foreground">
              {feedT('hotEmpty')}
            </p>
          )}
        </article>
      </div>

      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 px-1 text-caption text-muted-foreground">
        <span className="inline-flex items-center gap-1">
          <Radio className="h-3.5 w-3.5 text-emerald-500" />
          {t('sourceHint')}
        </span>
        {stats.selectedCount > 0 && (
          <span className="inline-flex items-center gap-1">
            <Gauge className="h-3.5 w-3.5" />
            {t('scoreHint')}
          </span>
        )}
      </div>
    </section>
  )
}