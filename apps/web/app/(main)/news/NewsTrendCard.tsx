// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { useState } from 'react'
import { useLocale, useTranslations } from 'next-intl'
import { Activity, Minus, TrendingDown, TrendingUp } from 'lucide-react'
import { useNewsTrends } from '@ihui/shared/hooks/use-news-trends'
import { NEWS_TREND_RANGES, type NewsTrendRange } from '@ihui/shared/news'
import { Tooltip } from '@/components/feedback/Tooltip'
import { cn } from '@/lib/utils'
import { Button } from '@ihui/ui-react'

interface Props {
  /** 点击升温主题后直接筛选下方资讯流（与工具栏主题筛选同一状态） */
  onSelectTopic?: (slug: string) => void
  /** 首页右栏紧凑版：隐藏活跃信源列表、缩短柱高，保留趋势柱与主题标签 */
  compact?: boolean
}

/**
 * 7 日情报脉搏：把「每天入库量、升温主题、活跃信源」做成一张轻量趋势卡。
 * 数据来自 GET /news/trends（与 RN NewsTrendPanel 同一共享 Hook / 后端接口）。
 */
function formatDayLabel(date: string, range: NewsTrendRange, locale: string): string {
  const [year, month, day] = date.split('-').map(Number)
  const parsed = new Date(year || 1970, (month || 1) - 1, day || 1)
  if (Number.isNaN(parsed.getTime())) return date
  try {
    return new Intl.DateTimeFormat(
      locale,
      range === 7 ? { weekday: 'short' } : { month: 'numeric', day: 'numeric' },
    ).format(parsed)
  } catch {
    return date
  }
}

export function NewsTrendCard({ onSelectTopic, compact = false }: Props) {
  const t = useTranslations('newsTrend')
  const locale = useLocale()
  const [days, setDays] = useState<NewsTrendRange>(7)
  const { data, isLoading, error } = useNewsTrends(days)

  if (error) return null
  if (isLoading && data.total === 0) {
    return (
      <section
        aria-label={t('title', { days })}
        className="rounded-lg bg-card p-4 shadow-elevation-sm"
        role="status"
      >
        <div className="h-4 w-40 animate-pulse rounded-md bg-muted" />
        <div className="mt-3 h-20 animate-pulse rounded-xl bg-muted" />
      </section>
    )
  }
  if (data.total === 0 && data.topTopics.length === 0) return null

  const maxDayTotal = Math.max(1, ...data.daily.map((day) => day.total))
  const hasBaseline = data.previousTotal > 0
  const change = data.changePercent
  const changeText =
    change === null
      ? data.previousTotal === 0
        ? t('compareNone', { days })
        : t('compareFlat', { days })
      : change === 0
        ? t('compareFlat', { days })
        : t('compareDelta', { days, delta: `${change > 0 ? '+' : ''}${change}` })
  const ChangeIcon =
    change === null || change === 0 ? Minus : change > 0 ? TrendingUp : TrendingDown
  const labelStep = days === 7 ? 1 : days === 14 ? 2 : 5

  return (
    <section
      aria-label={t('title', { days })}
      className="rounded-2xl bg-card p-4 shadow-elevation-sm"
    >
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
        <h3 className="inline-flex items-center gap-1.5 section-title-sm text-foreground">
          <Activity className="h-4 w-4 text-amber-500" aria-hidden />
          {t('title', { days })}
        </h3>
        <div className="inline-flex items-center gap-2.5" role="group" aria-label={t('rangeAria')}>
          {NEWS_TREND_RANGES.map((range) => (
            <Button
              variant="bare"
              size="auto"
              key={range}
              type="button"
              aria-pressed={days === range}
              onClick={() => setDays(range)}
              className={cn(
                'text-caption transition-colors',
                days === range
                  ? 'font-semibold text-foreground'
                  : 'font-normal text-muted-foreground hover:text-foreground',
              )}
            >
              {t('rangeDays', { days: range })}
            </Button>
          ))}
        </div>
        <span className="text-caption text-muted-foreground">
          {data.avgScore !== null
            ? t('summaryWithScore', {
                days,
                total: data.total,
                sources: data.activeSources,
                score: data.avgScore,
              })
            : t('summary', { days, total: data.total, sources: data.activeSources })}
        </span>
        <span
          className={cn(
            'ml-auto inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-caption font-medium tabular-nums',
            change !== null && change > 0
              ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
              : change !== null && change < 0
                ? 'bg-rose-500/10 text-rose-600 dark:text-rose-300'
                : 'bg-muted text-muted-foreground',
          )}
        >
          <ChangeIcon className="h-3.5 w-3.5" aria-hidden />
          {changeText}
        </span>
      </div>

      <div className={cn('mt-3 flex flex-wrap gap-4', compact && 'gap-2.5')}>
        <div className="min-w-[240px] flex-1 basis-[320px]">
          <div className="flex items-end gap-1.5 sm:gap-2">
            {data.daily.map((day, index) => {
              const height = day.total > 0 ? Math.max(8, (day.total / maxDayTotal) * 100) : 4
              const tooltip = day.selected
                ? t('tooltipSelected', { date: day.date, total: day.total, selected: day.selected })
                : t('tooltip', { date: day.date, total: day.total })
              const showCount = days <= 7 || day.total === maxDayTotal
              const showLabel = index % labelStep === 0 || index === data.daily.length - 1
              return (
                <Tooltip key={day.date} content={tooltip}>
                  <div className="flex min-w-0 flex-1 flex-col items-center gap-1">
                    <span className="text-badge tabular-nums text-muted-foreground">
                      {showCount && day.total > 0 ? day.total : '\u00a0'}
                    </span>
                    <div
                      className={cn(
                        'flex w-full items-end justify-center',
                        compact ? 'h-12' : 'h-16',
                      )}
                    >
                      <div
                        className={cn(
                          'w-full max-w-7 rounded-t-md transition-all',
                          day.total > 0 ? 'bg-foreground/80' : 'bg-muted',
                        )}
                        style={{ height: `${height}%` }}
                      />
                    </div>
                    <span
                      className={cn(
                        'text-badge tabular-nums text-muted-foreground',
                        showLabel ? '' : 'invisible',
                      )}
                    >
                      {formatDayLabel(day.date, days, locale)}
                    </span>
                  </div>
                </Tooltip>
              )
            })}
          </div>
          <p className="mt-2 text-badge text-muted-foreground">
            {t('footer', { days })}
            {data.hottestDay
              ? t('peakSuffix', {
                  date: data.hottestDay.date.slice(5),
                  total: data.hottestDay.total,
                })
              : ''}
          </p>
        </div>

        <div className="min-w-[180px] flex-1 basis-[220px]">
          <div className="mb-1.5 text-caption font-medium text-muted-foreground">
            {hasBaseline ? t('risingTopics') : t('hotTopics')}
          </div>
          {data.topTopics.length > 0 ? (
            <div className="flex flex-wrap gap-1.5">
              {data.topTopics.slice(0, compact ? 4 : 6).map((topic) => (
                <Button
                  variant="bare"
                  key={topic.slug}
                  type="button"
                  disabled={!onSelectTopic}
                  onClick={() => onSelectTopic?.(topic.slug)}
                  className="group inline-flex items-center gap-1.5 rounded-md bg-muted/50 px-2.5 py-1 text-caption transition-colors enabled:hover:bg-muted disabled:cursor-default"
                >
                  <span className="font-medium text-foreground group-hover:text-primary">
                    {topic.label}
                  </span>
                  <span className="tabular-nums text-muted-foreground">{topic.count}</span>
                  {hasBaseline && topic.delta > 0 ? (
                    <span className="font-medium tabular-nums text-emerald-600 dark:text-emerald-400">
                      +{topic.delta}
                    </span>
                  ) : hasBaseline && topic.delta < 0 ? (
                    <span className="tabular-nums text-muted-foreground">{topic.delta}</span>
                  ) : null}
                </Button>
              ))}
            </div>
          ) : (
            <p className="text-caption text-muted-foreground">{t('noTopics', { days })}</p>
          )}
        </div>

        <div className={cn('min-w-[150px] flex-1 basis-[180px]', compact && 'hidden')}>
          <div className="mb-1.5 flex items-center justify-between gap-2 text-caption font-medium text-muted-foreground">
            <span>{t('activeSources')}</span>
            <span className="font-normal">{t('selectedCount', { count: data.selectedCount })}</span>
          </div>
          {data.topSources.length > 0 ? (
            <ul className="space-y-1">
              {data.topSources.slice(0, 4).map((source) => (
                <li
                  key={source.name}
                  className="flex items-center justify-between gap-2 text-caption"
                >
                  <span className="truncate text-foreground/85">{source.name}</span>
                  <span className="shrink-0 tabular-nums text-muted-foreground">
                    {t('sourceCount', { count: source.count })}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-caption text-muted-foreground">{t('noSources')}</p>
          )}
        </div>
      </div>
    </section>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
