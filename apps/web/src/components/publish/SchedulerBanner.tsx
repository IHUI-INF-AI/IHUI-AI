// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import Link from 'next/link'
import { AlertTriangle, Activity } from 'lucide-react'
import { formatDateTimeFields } from '@/lib/format'
import { useTranslations } from 'next-intl'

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

function fmtTime(value: string | null, empty: string): string {
  return formatDateTimeFields(
    value,
    { hour: '2-digit', minute: '2-digit', second: '2-digit' },
    { hour12: false, timeZone: 'Asia/Shanghai', empty },
  )
}

/**
 * 排期执行状态条。
 *
 * 只回答一个用户真正关心的问题:我排好的任务,后台到底有没有人在巡检、会不会按时发。
 * 超时优先报警;正常时保持一行低调的绿点,不抢任务列表的注意力。
 */
export function SchedulerBanner({ scheduler, overdue = 0, nextScheduledAt }: Props) {
  const t = useTranslations('publish')
  if (!scheduler) return null
  const emptyTime = t('schedulerEmptyTime')

  if (overdue > 0) {
    return (
      <div
        role="alert"
        className="flex flex-wrap items-center gap-2 rounded-md border bg-danger-tint px-3 py-2 text-label text-rose-700 dark:border-line-danger dark:text-rose-300"
      >
        <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden />
        <span className="font-medium">{t('schedulerOverdueTitle', { count: overdue })}</span>
        <span className="text-rose-600/80 dark:text-rose-300/80">
          {t('schedulerOverdueHint')}
        </span>
        <Link href="/publish/history?status=scheduled" className="underline underline-offset-2">
          {t('schedulerViewTasks')}
        </Link>
      </div>
    )
  }

  if (scheduler.state === 'stopped') {
    return (
      <div
        role="alert"
        className="flex flex-wrap items-center gap-2 rounded-md border bg-danger-tint px-3 py-2 text-label text-rose-700 dark:border-line-danger dark:text-rose-300"
      >
        <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden />
        <span className="font-medium">{t('schedulerStoppedTitle')}</span>
        <span>{t('schedulerStoppedHint')}</span>
      </div>
    )
  }

  if (scheduler.state === 'stale') {
    return (
      <div
        role="alert"
        className="flex flex-wrap items-center gap-2 rounded-md bg-warning-tint px-3 py-2 text-label text-amber-800 dark:text-amber-300"
      >
        <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden />
        <span className="font-medium">{t('schedulerStaleTitle')}</span>
        <span>
          {t('schedulerStaleDetail', {
            time: fmtTime(scheduler.lastPollAt, emptyTime),
            db: scheduler.lastPollOk === false ? t('schedulerDbUnavailable') : '',
          })}
        </span>
      </div>
    )
  }

  if (scheduler.state === 'warming') {
    return (
      <div className="flex flex-wrap items-center gap-2 rounded-md bg-muted-soft px-3 py-2 text-label text-muted-foreground">
        <Activity className="h-3.5 w-3.5 shrink-0" aria-hidden />
        <span>{t('schedulerWarming', { seconds: scheduler.pollIntervalSec })}</span>
      </div>
    )
  }

  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-md bg-muted-soft px-3 py-2 text-label text-muted-foreground">
      <span className="inline-flex items-center gap-1.5 text-emerald-700 dark:text-emerald-400">
        <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" aria-hidden />
        {t('schedulerHealthy')}
      </span>
      <span>{t('schedulerLastPollShort', { time: fmtTime(scheduler.lastPollAt, emptyTime) })}</span>
      {scheduler.runningCount > 0 && (
        <span>{t('schedulerRunning', { count: scheduler.runningCount })}</span>
      )}
      {nextScheduledAt && (
        <span>
          {t('schedulerNext', { time: fmtTime(nextScheduledAt, emptyTime) })}
          {Date.parse(nextScheduledAt) < Date.now() ? t('schedulerDueNow') : ''}
        </span>
      )}
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠