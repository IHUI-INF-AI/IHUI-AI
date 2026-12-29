// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * 总管待办弹窗的数据与动作（2026-12-18 从 MasterScheduleDialog.tsx 拆出）。
 *
 * 纪律：读不到就说读不到（「未同步」），不拿空列表冒充「一条都没有」；
 * 撤销按两下、四秒自动复位；暂停只切 enabled 不重建。
 */

import * as React from 'react'
import { useTranslations } from 'next-intl'
import { fetchApi } from '@ihui/api-client'

import { toast } from '@/components/common/Toaster'
import { refreshMasterRunPulse } from '@/hooks/use-master-run-pulse'
import type { ScheduleItem } from './master-schedule-model'

export function useMasterSchedule(open: boolean) {
  const t = useTranslations('masterSchedule')
  const [items, setItems] = React.useState<ScheduleItem[] | null>(null)
  const [unavailable, setUnavailable] = React.useState(false)
  const [busyId, setBusyId] = React.useState<string | null>(null)
  const [toggleBusyId, setToggleBusyId] = React.useState<string | null>(null)
  const [composing, setComposing] = React.useState(false)
  /** 正在改的那条；null = 新建。 */
  const [editing, setEditing] = React.useState<ScheduleItem | null>(null)
  const [runBusyId, setRunBusyId] = React.useState<string | null>(null)
  /** 撤销要按两下：第一下只挂起确认，四秒内没再点就自动复位。 */
  const [confirmId, setConfirmId] = React.useState<string | null>(null)
  const confirmTimer = React.useRef<number | undefined>(undefined)
  /** 只看提醒 / 只看派活（条数多了才不至于上下翻）。 */
  const [kindFilter, setKindFilter] = React.useState<'all' | 'remind' | 'dispatch'>('all')
  // 哪一条的结果被展开(同一时刻只开一条,列表不会一下子撑很高)
  const [expandedId, setExpandedId] = React.useState<string | null>(null)

  const load = React.useCallback(async () => {
    try {
      const body = await fetchApi<{ items?: ScheduleItem[] }>('/api/master/schedule', {
        credentials: 'include',
      })
      if (!body.success || !Array.isArray(body.data?.items)) {
        setUnavailable(true)
        return
      }
      setItems(body.data.items)
      setUnavailable(false)
    } catch {
      setUnavailable(true)
    }
  }, [])

  React.useEffect(() => {
    if (!open) return
    setItems(null)
    setUnavailable(false)
    setComposing(false)
    setEditing(null)
    setConfirmId(null)
    setKindFilter('all')
    void load()
  }, [open, load])

  const cancel = React.useCallback(async (item: ScheduleItem) => {
    setBusyId(item.taskId)
    setConfirmId(null)
    window.clearTimeout(confirmTimer.current)
    try {
      const body = await fetchApi<unknown>(
        `/api/master/schedule/${encodeURIComponent(item.taskId)}`,
        {
          method: 'DELETE',
          credentials: 'include',
        },
      )
      if (!body.success) {
        toast.error(t('cancelFailed'), { description: body.error || t('retryLater') })
        return
      }
      setItems((prev) => (prev ? prev.filter((row) => row.taskId !== item.taskId) : prev))
      toast.success(t('cancelled'))
    } catch {
      toast.error(t('cancelFailed'), { description: t('networkDown') })
    } finally {
      setBusyId(null)
    }
  }, [t])

  /** 暂停 / 恢复：只切 enabled，原配置和节奏原样保留，不重排时间也不重建。 */
  const togglePause = React.useCallback(
    async (item: ScheduleItem) => {
      if (toggleBusyId) return
      const nextEnabled = item.enabled === false
      setToggleBusyId(item.taskId)
      try {
        const body = await fetchApi<{ updated?: ScheduleItem }>(
          `/api/master/schedule/${encodeURIComponent(item.taskId)}`,
          {
            method: 'PATCH',
            credentials: 'include',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ enabled: nextEnabled }),
          },
        )
        if (!body.success) {
          toast.error(nextEnabled ? t('resumeFailed') : t('pauseFailed'), {
            description: body.error || t('retryLater'),
          })
          return
        }
        const updated = body.data?.updated
        setItems((prev) =>
          prev
            ? prev.map((row) =>
                row.taskId === item.taskId
                  ? {
                      ...row,
                      enabled: updated?.enabled ?? nextEnabled,
                      nextRunAt: updated
                        ? (updated.nextRunAt ?? null)
                        : nextEnabled
                          ? row.nextRunAt
                          : null,
                    }
                  : row,
              )
            : prev,
        )
        toast.success(nextEnabled ? t('resumed') : t('pausedToast'))
      } catch {
        toast.error(t('networkDown'))
      } finally {
        setToggleBusyId(null)
      }
    },
    [toggleBusyId, t],
  )

  /**
   * 撤销要点两下（2026-12-11 补）。
   *
   * 原来垃圾桶点一下就真删，误触没有回退。这里第一下只把这条挂起成「待确认」，
   * 四秒内再点才真撤；超时或点了别处都自动复位，不弹系统确认框。
   */
  const armCancel = React.useCallback((item: ScheduleItem) => {
    setConfirmId(item.taskId)
    window.clearTimeout(confirmTimer.current)
    confirmTimer.current = window.setTimeout(() => setConfirmId(null), 4000)
  }, [])

  React.useEffect(
    () => () => {
      window.clearTimeout(confirmTimer.current)
    },
    [],
  )

  /**
   * 立刻试跑一次（2026-12-11）：到点之前先验证这条到底能不能跑。
   * 与撤销同形：只对单条生效、按钮独立 loading、结果立刻回写列表状态。
   */
  const runNow = React.useCallback(
    async (item: ScheduleItem) => {
      setRunBusyId(item.taskId)
      try {
        const body = await fetchApi<unknown>(
          `/api/master/schedule/${encodeURIComponent(item.taskId)}/run`,
          {
            method: 'POST',
            credentials: 'include',
          },
        )
        if (!body.success) {
          toast.error(t('runFailed'), {
            description: body.error || t('retryLater'),
          })
          return
        }
        toast.success(item.kind === 'dispatch' ? t('runDispatched') : t('runReminded'))
        void load()
        // 派活会写运行账本：让右栏「最近运行」立刻刷新，不等 30 秒轮询。
        refreshMasterRunPulse()
      } catch {
        toast.error(t('runFailed'), { description: t('networkDown') })
      } finally {
        setRunBusyId(null)
      }
    },
    [load, t],
  )

  /**
   * 排法：下次先响的在前；没有下次的（一次性已过 / 停用）按建得晚的在前。
   * 条数上限 20，用户最想先看到的是「谁马上要响」。
   */
  const ordered = React.useMemo(() => {
    const rows = [...(items ?? [])]
    rows.sort((a, b) => {
      const rawA = a.nextRunAt ? new Date(a.nextRunAt).getTime() : Number.POSITIVE_INFINITY
      const rawB = b.nextRunAt ? new Date(b.nextRunAt).getTime() : Number.POSITIVE_INFINITY
      const at = Number.isNaN(rawA) ? Number.POSITIVE_INFINITY : rawA
      const bt = Number.isNaN(rawB) ? Number.POSITIVE_INFINITY : rawB
      if (at !== bt) return at - bt
      return String(b.createdAt ?? '').localeCompare(String(a.createdAt ?? ''))
    })
    return rows
  }, [items])

  const remindCount = ordered.filter((row) => row.kind === 'remind').length
  const dispatchCount = ordered.length - remindCount
  const visible = kindFilter === 'all' ? ordered : ordered.filter((row) => row.kind === kindFilter)

  return {
    items,
    unavailable,
    setItems,
    setUnavailable,
    load,
    busyId,
    toggleBusyId,
    runBusyId,
    composing,
    setComposing,
    editing,
    setEditing,
    confirmId,
    kindFilter,
    setKindFilter,
    expandedId,
    setExpandedId,
    cancel,
    togglePause,
    runNow,
    armCancel,
    ordered,
    remindCount,
    dispatchCount,
    visible,
  }
}
