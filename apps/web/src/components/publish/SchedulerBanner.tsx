// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import Link from 'next/link'
import { useLocale, useTranslations } from 'next-intl'
import { AlertTriangle, Activity } from 'lucide-react'

export interface SchedulerSnapshot {
  readonly state: 'ok' | 'warming' | 'stale' | 'stopped'
  readonly healthy: boolean
  readonly started: boolean
  readonly lastPollAt: string | null
  readonly lastPollOk: boolean | null
  readonly ageSec: number | null
  readonly pollIntervalSec: number
  readonly dueCount: number
  readonly runningCount: number
}

interface Props {
  readonly scheduler?: SchedulerSnapshot
  readonly overdue?: number
  readonly nextScheduledAt?: string | null
}

function fmtTime(value: string | null, locale: string, empty: string): string {
  if (!value) return empty
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return empty
  return new Intl.DateTimeFormat(locale, {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
    timeZone: 'Asia/Shanghai',
  }).format(date)
}

/**
 * 排期执行状态条。
 *
 * 只回答一个用户真正关心的问题:我排好的任务,后台到底有没有人在巡检、会不会按时发。
 * 超时优先报警;正常时保持一行低调的绿点,不抢任务列表的注意力。
 */
export function SchedulerBanner({ scheduler, overdue = 0, nextScheduledAt }: Props) {
  const t = useTranslations('publish')
  const locale = useLocale()
  if (!scheduler) return null
  const none = t('scheduler.none')
  const fmt = (value: string | null) => fmtTime(value, locale, none)

  if (overdue > 0) {
    return (
      <div
        role="alert"
        className="flex flex-wrap items-center gap-2 rounded-md border bg-rose-500/10 px-3 py-2 text-label text-rose-700 dark:border-stroke-danger dark:text-rose-300"
      >
        <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden />
        <span className="font-medium">{t('scheduler.overdueTitle', { count: overdue })}</span>
        <span className="text-rose-600/80 dark:text-rose-300/80">
          {t('scheduler.overdueDesc')}
        </span>
        <Link href="/publish/history?status=scheduled" className="underline underline-offset-2">
          {t('scheduler.viewScheduled')}
        </Link>
      </div>
    )
  }

  if (scheduler.state === 'stopped') {
    return (
      <div
        role="alert"
        className="flex flex-wrap items-center gap-2 rounded-md border bg-rose-500/10 px-3 py-2 text-label text-rose-700 dark:border-stroke-danger dark:text-rose-300"
      >
        <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden />
        <span className="font-medium">{t('scheduler.stoppedTitle')}</span>
        <span>{t('scheduler.stoppedDesc')}</span>
      </div>
    )
  }

  if (scheduler.state === 'stale') {
    return (
      <div
        role="alert"
        className="flex flex-wrap items-center gap-2 rounded-md bg-amber-500/10 px-3 py-2 text-label text-amber-800 dark:text-amber-300"
      >
        <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden />
        <span className="font-medium">{t('scheduler.staleTitle')}</span>
        <span>
          {t('scheduler.staleSummary', {
            time: fmt(scheduler.lastPollAt),
            dbNote: scheduler.lastPollOk === false ? t('scheduler.dbUnavailable') : '',
          })}
        </span>
      </div>
    )
  }

  if (scheduler.state === 'warming') {
    return (
      <div className="flex flex-wrap items-center gap-2 rounded-md bg-muted/30 px-3 py-2 text-label text-muted-foreground">
        <Activity className="h-3.5 w-3.5 shrink-0" aria-hidden />
        <span>{t('scheduler.warming', { seconds: scheduler.pollIntervalSec })}</span>
      </div>
    )
  }

  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-md bg-muted/30 px-3 py-2 text-label text-muted-foreground">
      <span className="inline-flex items-center gap-1.5 text-emerald-700 dark:text-emerald-400">
        <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" aria-hidden />
        {t('scheduler.normal')}
      </span>
      <span>{t('scheduler.lastPoll', { time: fmt(scheduler.lastPollAt) })}</span>
      {scheduler.runningCount > 0 && (
        <span>{t('scheduler.running', { count: scheduler.runningCount })}</span>
      )}
      {nextScheduledAt && (
        <span>
          {t('scheduler.next', {
            time: fmt(nextScheduledAt),
            due: Date.parse(nextScheduledAt) < Date.now() ? t('scheduler.dueNow') : '',
          })}
        </span>
      )}
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
