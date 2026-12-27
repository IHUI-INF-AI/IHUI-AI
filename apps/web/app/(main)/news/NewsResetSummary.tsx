// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { useLocale, useTranslations } from 'next-intl'
import { Clock3, RefreshCw, Sparkles } from 'lucide-react'
import { cn } from '@/lib/utils'
import {
  isNewsResetEventPending,
  type NewsResetEvent,
  type NewsResetPrediction,
  type NewsResetProviderDetail,
  type NewsResetStats,
} from '@ihui/shared/news'
import { formatNewsDateTime } from './helpers'

function formatDayLabel(day: string, locale: string): string {
  const [y, m, d] = day.split('-').map((part) => Number(part))
  return new Date(Date.UTC(y ?? 1970, (m || 1) - 1, d || 1)).toLocaleDateString(locale, {
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  })
}

function StatCell({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="rounded-2xl bg-card px-4 py-3">
      <div className="text-caption text-muted-foreground">{label}</div>
      <div className="mt-1 text-title font-semibold tabular-nums text-foreground">{value}</div>
      {hint ? <div className="mt-0.5 text-caption text-muted-foreground">{hint}</div> : null}
    </div>
  )
}

function PredictionCard({ prediction }: { prediction: NewsResetPrediction | null }) {
  const t = useTranslations('aiNews')
  const locale = useLocale()
  const formatDay = (day: string | null) =>
    day ? formatDayLabel(day, locale) : t('resetMonitor.timeTbd')
  if (!prediction) {
    return (
      <div className="rounded-2xl bg-card px-4 py-3">
        <div className="flex items-center gap-1.5 text-caption text-muted-foreground">
          <Sparkles className="h-3.5 w-3.5" aria-hidden />
          {t('resetMonitor.predictionNoDataTitle')}
        </div>
        <div className="mt-1 text-body-sm text-muted-foreground">
          {t('resetMonitor.predictionInsufficient')}
        </div>
      </div>
    )
  }
  return (
    <div className="rounded-2xl bg-card px-4 py-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-caption text-muted-foreground">
          <Sparkles className="h-3.5 w-3.5 text-amber-500" aria-hidden />
          {t('resetMonitor.predictionTitle')}
        </div>
        <span className="rounded-md bg-muted px-1.5 py-0.5 text-caption text-muted-foreground">
          {t('resetMonitor.predictionBadge', {
            confidence:
              prediction.confidence === 'high'
                ? t('resetMonitor.confidenceHigh')
                : prediction.confidence === 'medium'
                  ? t('resetMonitor.confidenceMedium')
                  : t('resetMonitor.confidenceLow'),
            samples: prediction.sampleSize,
          })}
        </span>
      </div>
      <div className="mt-1.5 flex flex-wrap items-baseline gap-x-2 gap-y-1">
        <span className="text-title font-semibold tabular-nums text-foreground">
          {formatDay(prediction.windowStartDay)} ~ {formatDay(prediction.windowEndDay)}
        </span>
        <span className="text-body-sm text-muted-foreground">
          {t('resetMonitor.predictionMostLikely', { day: formatDay(prediction.pointDay) })}
        </span>
      </div>
    </div>
  )
}

function PendingList({ upcoming }: { upcoming: NewsResetEvent[] }) {
  const t = useTranslations('aiNews')
  const locale = useLocale()
  if (upcoming.length === 0) return null
  return (
    <div className="rounded-2xl bg-orange-500/10 px-4 py-3">
      <div className="flex items-center gap-1.5 text-caption font-medium text-orange-700 dark:text-orange-300">
        <Clock3 className="h-3.5 w-3.5" aria-hidden />
        {t('resetMonitor.pendingTitle')}
      </div>
      <ul className="mt-1.5 space-y-1">
        {upcoming.map((event) => (
          <li key={event.id} className="text-body-sm text-foreground">
            <span className="font-medium">
              {event.displayLabel ??
                event.title ??
                t(event.kind === 'credit' ? 'resetMonitor.kindCredit' : 'resetMonitor.kindReset')}
            </span>
            <span className="ml-2 text-muted-foreground">
              {event.schedule?.label ??
                `${event.day ? formatDayLabel(event.day, locale) : t('resetMonitor.timeTbd')}${
                  event.schedule?.from ? ` · ${formatNewsDateTime(event.schedule.from)}` : ''
                }`}
            </span>
          </li>
        ))}
      </ul>
    </div>
  )
}

function SyncStatus({ detail }: { detail: NewsResetProviderDetail }) {
  const t = useTranslations('aiNews')
  const { fetchedAt, stale, lastError, snapshot } = detail
  return (
    <div
      className={cn(
        'flex flex-wrap items-center gap-x-2 gap-y-1 px-1 text-caption',
        stale || lastError ? 'text-orange-700 dark:text-orange-300' : 'text-muted-foreground',
      )}
    >
      <RefreshCw className={cn('h-3.5 w-3.5', stale ? '' : 'text-emerald-600')} aria-hidden />
      <span>
        {fetchedAt
          ? t('resetMonitor.syncLast', { time: formatNewsDateTime(fetchedAt) })
          : t('resetMonitor.syncNever')}
        {snapshot.checkedAt
          ? t('resetMonitor.syncChecked', { time: formatNewsDateTime(snapshot.checkedAt) })
          : ''}
      </span>
      {stale ? <span>{t('resetMonitor.syncStale')}</span> : null}
      {lastError ? <span>{t('resetMonitor.syncError', { error: lastError })}</span> : null}
    </div>
  )
}

function StatsGrid({ stats }: { stats: NewsResetStats }) {
  const t = useTranslations('aiNews')
  const locale = useLocale()
  return (
    <div className="grid grid-cols-2 gap-2.5 @lg:grid-cols-4">
      <StatCell
        label={t('resetMonitor.statsResetLabel', { days: stats.windowDays })}
        value={t('resetMonitor.statsCountValue', { count: stats.resetCount })}
        hint={t('resetMonitor.statsResetHint')}
      />
      <StatCell
        label={t('resetMonitor.statsCreditLabel', { days: stats.windowDays })}
        value={t('resetMonitor.statsCountValue', { count: stats.creditCount })}
        hint={t('resetMonitor.statsCreditHint')}
      />
      <StatCell
        label={t('resetMonitor.statsIntervalLabel')}
        value={
          stats.avgIntervalDays === null
            ? t('resetMonitor.statsIntervalNone')
            : t('resetMonitor.statsIntervalValue', { days: stats.avgIntervalDays })
        }
        hint={
          stats.medianIntervalDays === null
            ? t('resetMonitor.statsMedianNone')
            : t('resetMonitor.statsMedian', { days: stats.medianIntervalDays })
        }
      />
      <StatCell
        label={t('resetMonitor.statsLastLabel')}
        value={
          stats.lastResetDay
            ? formatDayLabel(stats.lastResetDay, locale)
            : t('resetMonitor.statsLastNone')
        }
        hint={
          stats.daysSinceLastReset === null
            ? undefined
            : t('resetMonitor.statsDaysAgo', { days: stats.daysSinceLastReset })
        }
      />
    </div>
  )
}

export function NewsResetSummary({ detail }: { detail: NewsResetProviderDetail }) {
  const t = useTranslations('aiNews')
  const nowMs = Date.now()
  const upcoming = detail.snapshot.events
    .filter((event) => isNewsResetEventPending(event, nowMs))
    .sort((a, b) =>
      (a.schedule?.from ?? a.day ?? '').localeCompare(b.schedule?.from ?? b.day ?? ''),
    )
  return (
    <section className="space-y-2.5" aria-label={t('resetMonitor.summaryAria')}>
      <SyncStatus detail={detail} />
      <div className="grid gap-2.5 @3xl:grid-cols-2">
        <PredictionCard prediction={detail.prediction} />
        <StatsGrid stats={detail.stats} />
      </div>
      <PendingList upcoming={upcoming} />
    </section>
  )
}
