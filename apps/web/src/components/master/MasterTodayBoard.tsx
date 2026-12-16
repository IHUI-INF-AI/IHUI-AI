// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * 总管开场「今日总账」（2026-12-16 立）。
 *
 * 进总管先看四个真实数字：在跑几件、待确认几件、今天还有几条定时活、近 24 小时失败几件。
 * 数据全部现读：在跑/失败来自运行账本轮询（useMasterRunPulse）、待确认来自审批计数
 * （useMasterPendingCount）、今日定时来自 `/api/master/schedule`。
 * 取不到就是「—」，不拿 0 冒充一切正常；同一份读数与驾驶舱动态栏共用，不另算一套。
 */

import * as React from 'react'
import { Activity, AlertTriangle, Clock, RefreshCw, ShieldCheck } from 'lucide-react'

import { fetchApi } from '@ihui/api-client'
import { TapTarget } from '@ihui/ui-react'
import {
  refreshMasterRunPulse,
  useMasterRunPulse,
} from '@/hooks/use-master-run-pulse'
import {
  refreshMasterPendingCount,
  useMasterPendingCount,
} from '@/hooks/use-master-pending-count'
import { isPollingLoggedIn } from '@/lib/auth-poll-guard'
import { cn } from '@/lib/utils'

interface ScheduleLite {
  taskId?: string
  enabled?: boolean
  nextRunAt?: string | null
}

function dayKey(date: Date): string {
  return `${date.getFullYear()}-${date.getMonth() + 1}-${date.getDate()}`
}

/** 今日定时计数：只算启用中、且下次触发的本地日期落在今天（或已过期尚未清理）的条目。 */
export function countTodaySchedules(items: ScheduleLite[], now: Date = new Date()): number {
  const today = dayKey(now)
  return items.filter((item) => {
    if (item.enabled === false) return false
    const at = Date.parse(String(item.nextRunAt ?? ''))
    if (!Number.isFinite(at)) return false
    return dayKey(new Date(at)) === today
  }).length
}

export interface MasterTodayBoardProps {
  className?: string
}

export function MasterTodayBoard({ className }: MasterTodayBoardProps) {
  const pulse = useMasterRunPulse()
  const pending = useMasterPendingCount()
  const [todaySchedule, setTodaySchedule] = React.useState<number | null>(null)
  const [scheduleLoading, setScheduleLoading] = React.useState(true)

  const loadSchedule = React.useCallback(async () => {
    if (!isPollingLoggedIn()) {
      setScheduleLoading(false)
      return
    }
    try {
      const body = await fetchApi<{ items?: ScheduleLite[] }>('/api/master/schedule', {
        credentials: 'include',
      })
      if (body.success && Array.isArray(body.data?.items)) {
        setTodaySchedule(countTodaySchedules(body.data.items))
      } else {
        setTodaySchedule(null)
      }
    } catch {
      setTodaySchedule(null)
    } finally {
      setScheduleLoading(false)
    }
  }, [])

  React.useEffect(() => {
    void loadSchedule()
  }, [loadSchedule])

  const refresh = React.useCallback(() => {
    setScheduleLoading(true)
    void loadSchedule()
    refreshMasterRunPulse()
    refreshMasterPendingCount()
  }, [loadSchedule])

  const pulseLoading = pulse.settled === false
  const tiles = [
    {
      key: 'active',
      label: '在跑',
      value: pulse.active,
      loading: pulseLoading,
      icon: Activity,
      tone: 'text-master-green',
    },
    {
      key: 'pending',
      label: '待确认',
      value: pending,
      loading: pulseLoading,
      icon: ShieldCheck,
      tone: 'text-master-gold',
    },
    {
      key: 'schedule',
      label: '今日定时',
      value: todaySchedule,
      loading: scheduleLoading,
      icon: Clock,
      tone: 'text-master-ink',
    },
    {
      key: 'failed',
      label: '近 24 小时失败',
      value: pulse.failed,
      loading: pulseLoading,
      icon: AlertTriangle,
      tone: 'text-master-red',
    },
  ] as const

  return (
    <section
      aria-label="今日总账"
      className={cn(
        'rounded-xl border border-master-line/70 bg-master-surface px-4 py-3 text-left',
        className,
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="text-size-label font-medium text-master-ink">今日总账</p>
          <p className="mt-0.5 text-size-caption leading-4 text-master-ink-subtle">
            此刻从运行账本、待确认与定时任务现读的数，取不到就显示「—」。
          </p>
        </div>
        <TapTarget
          type="button"
          onClick={refresh}
          aria-label="刷新今日总账"
          className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-master-ink-subtle transition hover:bg-master-soft hover:text-master-ink"
        >
          <RefreshCw className="h-3 w-3" aria-hidden />
        </TapTarget>
      </div>
      <dl className="mt-2.5 grid grid-cols-2 gap-1.5">
        {tiles.map((tile) => (
          <div key={tile.key} className="rounded-lg bg-master-soft-2 px-2.5 py-1.5">
            <dt className="flex items-center gap-1 text-size-caption leading-none text-master-ink-subtle">
              <tile.icon className={cn('h-3 w-3 shrink-0', tile.tone)} aria-hidden />
              {tile.label}
            </dt>
            <dd
              className={cn(
                'mt-1.5 text-base font-semibold leading-none tabular-nums',
                tile.tone,
              )}
            >
              {tile.value === null ? (tile.loading ? '…' : '—') : tile.value}
            </dd>
          </div>
        ))}
      </dl>
    </section>
  )
}
