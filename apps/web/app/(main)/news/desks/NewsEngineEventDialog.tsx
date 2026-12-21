// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { useLocale, useTranslations } from 'next-intl'
import { Check, Clock3, Copy, ExternalLink, Layers, Sparkles } from 'lucide-react'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@ihui/ui-react'
import {
  buildNewsEngineEventBrief,
  buildNewsEngineEventMarkdown,
  sortNewsEngineEventItems,
  type NewsEngineCluster,
  type NewsEngineEventOrder,
  type NewsEngineSourceTier,
} from '@ihui/shared/news'

import { EngineHeatBadge, EngineTierBadge, formatEngineTime } from './NewsEngineBadges'
import { cn } from '@/lib/utils'

const ORDER_OPTIONS: ReadonlyArray<{ value: NewsEngineEventOrder; labelKey: string }> = [
  { value: 'latest', labelKey: 'latestFirst' },
  { value: 'earliest', labelKey: 'earliestFirst' },
]

const TIER_BAR: Record<NewsEngineSourceTier, string> = {
  T1: 'bg-emerald-500',
  T1_5: 'bg-sky-500',
  T2: 'bg-slate-400 dark:bg-slate-500',
}

export function NewsEngineEventDialog({
  cluster,
  onOpenChange,
}: {
  cluster: NewsEngineCluster | null
  onOpenChange: (open: boolean) => void
}) {
  const t = useTranslations('newsDialog.event')
  const locale = useLocale()
  const [order, setOrder] = React.useState<NewsEngineEventOrder>('latest')
  const [copyState, setCopyState] = React.useState<'idle' | 'copied' | 'error'>('idle')
  const clusterId = cluster?.id ?? ''

  React.useEffect(() => {
    setOrder('latest')
    setCopyState('idle')
  }, [clusterId])

  const brief = React.useMemo(
    () => (cluster ? buildNewsEngineEventBrief(cluster) : null),
    [cluster],
  )
  const timeline = React.useMemo(
    () => (cluster ? sortNewsEngineEventItems(cluster.items, order) : []),
    [cluster, order],
  )

  if (!cluster || !brief) return null

  async function handleCopy() {
    if (!cluster) return
    try {
      if (!navigator.clipboard?.writeText) throw new Error('clipboard unavailable')
      await navigator.clipboard.writeText(buildNewsEngineEventMarkdown(cluster))
      setCopyState('copied')
    } catch {
      setCopyState('error')
    }
  }

  const maxSources = Math.max(1, brief.sourceCount)

  const formatSpan = (durationMs: number | null): string => {
    if (durationMs === null || !Number.isFinite(durationMs) || durationMs < 60_000) {
      return t('spanUnderHour')
    }
    const totalMinutes = Math.floor(durationMs / 60_000)
    const hours = Math.floor(totalMinutes / 60)
    if (hours < 1) return t('spanMinutes', { count: totalMinutes })
    if (hours < 24) {
      const minutes = totalMinutes % 60
      return minutes >= 30 ? t('spanHoursMinutes', { hours, minutes }) : t('spanHours', { count: hours })
    }
    const days = Math.floor(hours / 24)
    const remainingHours = hours % 24
    return remainingHours > 0
      ? t('spanDaysHours', { days, hours: remainingHours })
      : t('spanDays', { count: days })
  }
  const formatClock = (value: string | number | null | undefined): string => {
    if (value === null || value === undefined || value === '') return t('timeUnknown')
    const ms = typeof value === 'number' ? value : Date.parse(value)
    if (!Number.isFinite(ms)) return t('timeUnknown')
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Shanghai',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    }).formatToParts(new Date(ms))
    const pick = (type: Intl.DateTimeFormatPartTypes): string =>
      parts.find((part) => part.type === type)?.value ?? ''
    return `${pick('year')}-${pick('month')}-${pick('day')} ${pick('hour')}:${pick('minute')}`
  }
  const localizedDigest =
    locale === 'zh-CN'
      ? brief.digest
      : t('digestCompact', {
          sources: brief.sourceCount,
          reports: brief.itemCount,
          mode: brief.multiSource ? t('multiSource') : t('singleSource'),
          keywords: brief.keywords
            .slice(0, 4)
            .map((keyword) => `#${keyword}`)
            .join(' '),
        })

  return (
    <Dialog open={Boolean(cluster)} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[88vh] max-w-4xl grid-cols-1 overflow-x-hidden overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-primary" aria-hidden />
            {t('title')}
          </DialogTitle>
          <DialogDescription>
            {t('desc')}
          </DialogDescription>
        </DialogHeader>

        <section className="space-y-3 rounded-2xl bg-muted/40 p-4">
          <div className="flex flex-wrap items-center gap-2">
            <EngineHeatBadge label={brief.heatLabel} hotness={brief.hotness} />
            <span className="inline-flex items-center gap-1 text-caption text-muted-foreground">
              <Layers className="h-3 w-3" aria-hidden />
              {brief.multiSource ? t('multiSource') : t('singleSource')}
            </span>
            {brief.firstSeenAt ? (
              <span className="text-caption text-muted-foreground">
                {t('firstSeen', { time: formatEngineTime(brief.firstSeenAt, locale) })}
              </span>
            ) : null}
            {brief.latestAt ? (
              <span className="text-caption text-muted-foreground">
                {t('latest', { time: formatEngineTime(brief.latestAt, locale) })}
              </span>
            ) : null}
          </div>
          <h2 className="text-title-sm font-semibold leading-snug tracking-tight text-foreground">
            {brief.title}
          </h2>
          {brief.summary ? (
            <p className="text-body-sm leading-relaxed text-muted-foreground">{brief.summary}</p>
          ) : null}
          <p className="rounded-xl bg-background px-3 py-2.5 text-caption leading-relaxed text-foreground">
            {localizedDigest}
          </p>
        </section>

        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {[
            {
              label: t('hotness'),
              value: String(brief.hotness),
              tone: 'text-rose-600 dark:text-rose-300',
            },
            {
              label: t('sources'),
              value: t('sourceValue', { count: brief.sourceCount }),
              tone: 'text-emerald-600 dark:text-emerald-300',
            },
            {
              label: t('reports'),
              value: t('reportValue', { count: brief.itemCount }),
              tone: 'text-sky-600 dark:text-sky-300',
            },
            {
              label: t('span'),
              value: formatSpan(brief.durationMs),
              tone: 'text-amber-600 dark:text-amber-300',
            },
          ].map((item) => (
            <div key={item.label} className="rounded-xl bg-card px-3 py-2 shadow-sm">
              <p className="text-badge text-muted-foreground">{item.label}</p>
              <p className={cn('mt-0.5 text-title-sm font-semibold tabular-nums', item.tone)}>
                {item.value}
              </p>
            </div>
          ))}
        </div>

        <section aria-label={t('coverage')} className="space-y-2">
          <div className="flex items-baseline justify-between gap-2">
            <h3 className="text-body-sm font-semibold tracking-tight text-foreground">{t('coverage')}</h3>
            <span className="text-caption text-muted-foreground">
              {t('coverageDesc')}
            </span>
          </div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            {brief.coverage.map((item) => (
              <div key={item.tier} className="rounded-xl bg-muted/40 p-3">
                <div className="flex items-center justify-between gap-2">
                  <EngineTierBadge tier={item.tier} />
                  <span className="text-caption tabular-nums text-muted-foreground">
                    {t('coverageValue', { sources: item.sources, items: item.items })}
                  </span>
                </div>
                <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-background">
                  <div
                    className={cn('h-full rounded-full', TIER_BAR[item.tier])}
                    style={{ width: `${Math.round((item.sources / maxSources) * 100)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </section>

        <section aria-label={t('perspectives')} className="space-y-2">
          <div className="flex items-baseline justify-between gap-2">
            <h3 className="text-body-sm font-semibold tracking-tight text-foreground">{t('perspectives')}</h3>
            <span className="text-caption text-muted-foreground">
              {t('perspectivesDesc')}
            </span>
          </div>
          <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {brief.sources.map((source) => (
              <li key={source.sourceId} className="rounded-xl bg-muted/40 p-3">
                <div className="flex flex-wrap items-center gap-1.5 text-caption">
                  <EngineTierBadge tier={source.tier} />
                  <span className="font-semibold text-foreground">{source.sourceName}</span>
                  <span className="ml-auto tabular-nums text-muted-foreground">
                    {t('sourceBest', { items: source.itemCount, score: source.bestScore })}
                  </span>
                </div>
                <a
                  href={source.bestUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="mt-1.5 block text-body-sm font-medium leading-snug text-foreground hover:underline"
                >
                  {source.bestTitle}
                </a>
                {source.bestSummary ? (
                  <p className="mt-1 line-clamp-2 text-caption leading-relaxed text-muted-foreground">
                    {source.bestSummary}
                  </p>
                ) : null}
                {source.focusKeywords.length > 0 ? (
                  <div className="mt-1.5 flex flex-wrap gap-1">
                    {source.focusKeywords.map((keyword) => (
                      <span
                        key={keyword}
                        className="rounded-md bg-background px-1.5 py-0.5 text-badge text-muted-foreground"
                      >
                        #{keyword}
                      </span>
                    ))}
                  </div>
                ) : null}
              </li>
            ))}
          </ul>
        </section>

        <section aria-label={t('timeline')} className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="flex items-center gap-1.5 text-body-sm font-semibold tracking-tight text-foreground">
              <Clock3 className="h-3.5 w-3.5 text-primary" aria-hidden />
              {t('timeline')}
            </h3>
            <div
              role="group"
              aria-label={t('orderAria')}
              className="flex rounded-lg bg-muted/60 p-0.5"
            >
              {ORDER_OPTIONS.map((option) => (
                <button
                  key={option.value}
                  type="button"
                  aria-pressed={order === option.value}
                  onClick={() => setOrder(option.value)}
                  className={cn(
                    'rounded-md px-2.5 py-1 text-caption font-medium transition-colors',
                    order === option.value
                      ? 'bg-card text-foreground shadow-sm'
                      : 'text-muted-foreground hover:text-foreground',
                  )}
                >
                  {t(option.labelKey)}
                </button>
              ))}
            </div>
          </div>
          <ol aria-label={t('timelineListAria')} className="space-y-2">
            {timeline.map((item) => (
              <li key={item.id} className="rounded-xl bg-muted/40 p-3">
                <div className="flex flex-wrap items-center gap-1.5 text-badge text-muted-foreground">
                  <span className="font-semibold tabular-nums text-foreground">
                    {formatClock(item.publishedAt || item.fetchedAt)}
                  </span>
                  <EngineTierBadge tier={item.sourceTier} />
                  <span>{item.sourceName}</span>
                  {item.participationMode === 'hot_signal' ? (
                    <span className="rounded bg-amber-500/12 px-1.5 py-0.5 font-medium text-amber-700 dark:text-amber-300">
                      {t('hotSignal')}
                    </span>
                  ) : (
                    <span className="rounded bg-background px-1.5 py-0.5 tabular-nums">
                      {item.selected ? t('selected') : t('dynamicPool')} · {t('score', { score: item.score })}
                    </span>
                  )}
                </div>
                <a
                  href={item.url}
                  target="_blank"
                  rel="noreferrer"
                  className="mt-1 flex items-start gap-1 text-body-sm font-medium leading-snug text-foreground hover:underline"
                >
                  <span>{item.title}</span>
                  <ExternalLink
                    className="mt-0.5 h-3 w-3 shrink-0 text-muted-foreground"
                    aria-hidden
                  />
                </a>
              </li>
            ))}
          </ol>
        </section>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line-divider pt-3">
          <p role="status" className="text-caption text-muted-foreground">
            {copyState === 'copied'
              ? t('copied')
              : copyState === 'error'
                ? t('copyFailed')
                : t('copyHint')}
          </p>
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-foreground px-3 text-caption font-medium text-background transition-opacity hover:opacity-90"
          >
            {copyState === 'copied' ? (
              <Check className="h-3.5 w-3.5" aria-hidden />
            ) : (
              <Copy className="h-3.5 w-3.5" aria-hidden />
            )}
            {t('copyButton')}
          </button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
