// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { Clock3, RefreshCw, Sparkles } from 'lucide-react'
import { cn } from '@/lib/utils'
import {
  NEWS_RESET_CONFIDENCE_LABELS,
  isNewsResetEventPending,
  type NewsResetEvent,
  type NewsResetPrediction,
  type NewsResetProviderDetail,
  type NewsResetStats,
} from '@ihui/shared/news'
import { formatNewsDateTime } from './helpers'

function formatDayLabel(day: string | null): string {
  if (!day) return '时间待定'
  const [, m, d] = day.split('-')
  return `${Number(m)}月${Number(d)}日`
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
  if (!prediction) {
    return (
      <div className="rounded-2xl bg-card px-4 py-3">
        <div className="flex items-center gap-1.5 text-caption text-muted-foreground">
          <Sparkles className="h-3.5 w-3.5" aria-hidden />
          下次可能窗口（按历史间隔推算）
        </div>
        <div className="mt-1 text-body-sm text-muted-foreground">
          已确认重置样本不足 3 次，暂不推算，宁可不给也不瞎猜。
        </div>
      </div>
    )
  }
  return (
    <div className="rounded-2xl bg-card px-4 py-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-caption text-muted-foreground">
          <Sparkles className="h-3.5 w-3.5 text-amber-500" aria-hidden />
          下次可能窗口（按近 90 天重置间隔推算）
        </div>
        <span className="rounded-md bg-muted px-1.5 py-0.5 text-caption text-muted-foreground">
          非官方预告 · {NEWS_RESET_CONFIDENCE_LABELS[prediction.confidence]} · {prediction.sampleSize} 个间隔样本
        </span>
      </div>
      <div className="mt-1.5 flex flex-wrap items-baseline gap-x-2 gap-y-1">
        <span className="text-title font-semibold tabular-nums text-foreground">
          {formatDayLabel(prediction.windowStartDay)} ~ {formatDayLabel(prediction.windowEndDay)}
        </span>
        <span className="text-body-sm text-muted-foreground">
          最可能落在 {formatDayLabel(prediction.pointDay)}
        </span>
      </div>
    </div>
  )
}

function PendingList({ upcoming }: { upcoming: NewsResetEvent[] }) {
  if (upcoming.length === 0) return null
  return (
    <div className="rounded-2xl bg-orange-500/10 px-4 py-3">
      <div className="flex items-center gap-1.5 text-caption font-medium text-orange-700 dark:text-orange-300">
        <Clock3 className="h-3.5 w-3.5" aria-hidden />
        待生效预告（官方尚未确认完成）
      </div>
      <ul className="mt-1.5 space-y-1">
        {upcoming.map((event) => (
          <li key={event.id} className="text-body-sm text-foreground">
            <span className="font-medium">
              {event.displayLabel ?? event.title ?? (event.kind === 'credit' ? '重置卡' : '额度重置')}
            </span>
            <span className="ml-2 text-muted-foreground">
              {event.schedule?.label ??
                `${formatDayLabel(event.day)}${event.schedule?.from ? ` · ${formatNewsDateTime(event.schedule.from)}` : ''}`}
            </span>
          </li>
        ))}
      </ul>
    </div>
  )
}

function SyncStatus({ detail }: { detail: NewsResetProviderDetail }) {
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
        {fetchedAt ? `最近同步：${formatNewsDateTime(fetchedAt)}` : '尚未同步'}
        {snapshot.checkedAt ? ` · 上游核查：${formatNewsDateTime(snapshot.checkedAt)}` : ''}
      </span>
      {stale ? <span>· 数据可能滞后（超过 3 小时未成功同步）</span> : null}
      {lastError ? <span>· 最近一次失败：{lastError}</span> : null}
    </div>
  )
}

function StatsGrid({ stats }: { stats: NewsResetStats }) {
  return (
    <div className="grid grid-cols-2 gap-2.5 @lg:grid-cols-4">
      <StatCell
        label={`近 ${stats.windowDays} 天额度重置`}
        value={`${stats.resetCount} 次`}
        hint="已确认的官方直接重置"
      />
      <StatCell
        label={`近 ${stats.windowDays} 天重置卡`}
        value={`${stats.creditCount} 次`}
        hint="面向部分用户的补偿/重置卡"
      />
      <StatCell
        label="重置间隔"
        value={stats.avgIntervalDays === null ? '样本不足' : `${stats.avgIntervalDays} 天`}
        hint={
          stats.medianIntervalDays === null
            ? '暂无中位数'
            : `中位 ${stats.medianIntervalDays} 天`
        }
      />
      <StatCell
        label="上次重置"
        value={stats.lastResetDay ? formatDayLabel(stats.lastResetDay) : '暂无记录'}
        hint={
          stats.daysSinceLastReset === null ? undefined : `${stats.daysSinceLastReset} 天前`
        }
      />
    </div>
  )
}

export function NewsResetSummary({ detail }: { detail: NewsResetProviderDetail }) {
  const nowMs = Date.now()
  const upcoming = detail.snapshot.events
    .filter((event) => isNewsResetEventPending(event, nowMs))
    .sort((a, b) => (a.schedule?.from ?? a.day ?? '').localeCompare(b.schedule?.from ?? b.day ?? ''))
  return (
    <section className="space-y-2.5" aria-label="重置监控概览">
      <SyncStatus detail={detail} />
      <div className="grid gap-2.5 @3xl:grid-cols-2">
        <PredictionCard prediction={detail.prediction} />
        <StatsGrid stats={detail.stats} />
      </div>
      <PendingList upcoming={upcoming} />
    </section>
  )
}