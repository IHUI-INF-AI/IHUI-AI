// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// ai-entry-exempt: 非空态：热度数值与图表 tooltip 的缺失占位文案，不是页面空态
'use client'

import {
  Activity,
  Clock3,
  Radio,
  Sparkles,
  TrendingDown,
  TrendingUp,
  Users,
} from 'lucide-react'
import { Flame } from '@/components/icons/lucide-safe'
import {
  formatNewsHeat,
  newsHotTopicTrendView,
  newsStoryHeatStats,
  type NewsStoryDetail,
} from '@ihui/shared/news'
import { cn } from '@/lib/utils'
import { formatNewsDateTime as formatDateTime } from './helpers'
import { StatusPill } from '@ihui/ui-react'

function reasonText(value: number | null, unit: string): string {
  return value === null ? '暂无' : `${value} ${unit}`
}

/** 事件页热度面板：当前热力、24h 走势柱状图与 whyHot 归因。 */
export function StoryHeatPanel({ story }: { story: NewsStoryDetail }) {
  const series = story.heatSeries ?? []
  const stats = newsStoryHeatStats(series)
  const topic = story.topic
  const trend = topic ? newsHotTopicTrendView(topic) : null
  const whyHot = story.whyHot
  if (!topic && series.length === 0 && !whyHot) return null

  const maxHeat = Math.max(1, ...series.map((point) => point.heat ?? 0))

  return (
    <section className="space-y-3 rounded-2xl bg-card p-5 shadow-elevation-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 section-title-sm">
          <Activity className="h-4 w-4 text-orange-500" aria-hidden />
          事件热度
        </div>
        {topic && (
          <div className="flex flex-wrap items-center gap-2 text-caption">
            <StatusPill toneClassName="bg-orange-500/12 font-semibold text-orange-600 dark:text-orange-400 whitespace-normal">
              <Flame className="h-3.5 w-3.5" aria-hidden />
              {topic.heat != null ? `热度 ${formatNewsHeat(topic.heat)}` : '热度暂无数据'}
            </StatusPill>
            {trend && (
              <span
                className={cn(
                  'inline-flex items-center gap-1 rounded-md px-2 py-0.5 font-semibold',
                  trend.tone === 'up'
                    ? 'bg-orange-500/12 text-orange-700 dark:text-orange-300'
                    : trend.tone === 'down'
                      ? 'bg-sky-500/12 text-sky-700 dark:text-sky-300'
                      : 'bg-muted text-muted-foreground',
                )}
              >
                {trend.tone === 'up' ? (
                  <TrendingUp className="h-3 w-3" aria-hidden />
                ) : trend.tone === 'down' ? (
                  <TrendingDown className="h-3 w-3" aria-hidden />
                ) : null}
                {trend.label}
                {trend.pctText ? ` ${trend.pctText}` : ''}
              </span>
            )}
            <StatusPill toneClassName="bg-muted text-muted-foreground font-normal whitespace-normal">
              48h 榜第 {topic.rank} 位
            </StatusPill>
          </div>
        )}
      </div>

      {series.length > 0 ? (
        <div>
          <div className="flex h-28 items-end gap-[2px] rounded-xl bg-muted/40 px-2.5 pb-2 pt-3">
            {series.map((point, index) => {
              const heat =
                typeof point.heat === 'number' && Number.isFinite(point.heat) ? point.heat : null
              const heightPct = heat === null ? 4 : Math.max(4, Math.round((heat / maxHeat) * 100))
              const isLatest = index === series.length - 1
              return (
                <div
                  key={point.hour ?? index}
                  className="flex h-full flex-1 items-end"
                  data-tooltip={`${point.hour ? formatDateTime(point.hour) : ''}${heat === null ? ' · 暂无数据' : ` · 热度 ${formatNewsHeat(heat)}${point.participants ? ` · ${point.participants} 参与` : ''}`}`}
                >
                  <span
                    className={cn(
                      'block w-full rounded-t-sm transition-colors',
                      isLatest
                        ? 'bg-orange-500'
                        : heat === null
                          ? 'bg-muted-foreground/15'
                          : 'bg-orange-500/55 hover:bg-orange-500',
                    )}
                    style={{ height: `${heightPct}%` }}
                  />
                </div>
              )
            })}
          </div>
          {stats.pointCount > 0 && (
            <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-caption text-muted-foreground">
              <span>近 {stats.pointCount} 个观测点</span>
              {stats.peak !== null && <span>峰值 {formatNewsHeat(stats.peak)}</span>}
              {stats.current !== null && <span>当前 {formatNewsHeat(stats.current)}</span>}
              {stats.change6hPct !== null && (
                <span
                  className={cn(
                    'font-medium tabular-nums',
                    stats.change6hPct >= 0
                      ? 'text-orange-600 dark:text-orange-400'
                      : 'text-sky-600 dark:text-sky-400',
                  )}
                >
                  近 6 小时 {stats.change6hPct > 0 ? '+' : ''}
                  {stats.change6hPct}%
                </span>
              )}
            </div>
          )}
        </div>
      ) : (
        <p className="text-body-sm text-muted-foreground">
          暂无逐小时热度曲线，以下为 48 小时聚合归因。
        </p>
      )}

      {whyHot && (
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          <div className="rounded-xl bg-muted/50 px-3 py-2">
            <div className="flex items-center gap-1 text-caption text-muted-foreground">
              <Users className="h-3 w-3" aria-hidden />
              48 小时参与
            </div>
            <div className="mt-0.5 text-body-sm font-semibold tabular-nums">
              {reasonText(whyHot.participants48h, '家')}
            </div>
          </div>
          <div className="rounded-xl bg-muted/50 px-3 py-2">
            <div className="flex items-center gap-1 text-caption text-muted-foreground">
              <Sparkles className="h-3 w-3" aria-hidden />6 小时新增参与
            </div>
            <div className="mt-0.5 text-body-sm font-semibold tabular-nums">
              {reasonText(whyHot.newParticipants6h, '家')}
            </div>
          </div>
          <div className="rounded-xl bg-muted/50 px-3 py-2">
            <div className="flex items-center gap-1 text-caption text-muted-foreground">
              <Radio className="h-3 w-3" aria-hidden />
              24 小时报道
            </div>
            <div className="mt-0.5 text-body-sm font-semibold tabular-nums">
              {reasonText(whyHot.recentReports24h, '篇')}
            </div>
          </div>
          <div className="rounded-xl bg-muted/50 px-3 py-2">
            <div className="flex items-center gap-1 text-caption text-muted-foreground">
              <Clock3 className="h-3 w-3" aria-hidden />
              统计窗口
            </div>
            <div className="mt-0.5 text-body-sm font-semibold tabular-nums">
              {whyHot.observationComplete === false ? '观测未完整' : '48 小时'}
            </div>
          </div>
        </div>
      )}
    </section>
  )
}
