// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * 总管定时任务弹窗（2026-12-11 立）。
 *
 * 总管对话里建的提醒/自动派活此前只在会话里看得见，驾驶舱没有可查可撤的地方。
 * 本组件从 `/api/master/schedule` 取当前账号的任务（归属过滤在服务端完成），
 * 逐条显示类型、内容、触发规则与下次触发时间，并允许撤销（只撤自己的）。
 *
 * 纪律：读不到就说读不到（「未同步」），不拿空列表冒充「一条都没有」。
 */

import * as React from 'react'
import { fetchApi } from '@ihui/api-client'
import {
  BellRing,
  ChevronRight,
  Clock,
  Loader2,
  Pause,
  Pencil,
  Play,
  Plus,
  RotateCcw,
  ShieldCheck,
  Trash2,
  X,
  Zap,
} from 'lucide-react'

import { toast } from '@/components/common/Toaster'
import { refreshMasterRunPulse } from '@/hooks/use-master-run-pulse'
import { cn } from '@/lib/utils'
import { isTopOverlay, popOverlay, pushOverlay } from '@/lib/overlay-stack'
import { TapTarget, Button } from '@ihui/ui-react'

import { MasterScheduleComposer } from './MasterScheduleComposer'
import { ALWAYS_ON_INTERVAL_MINUTES } from './master-expand-kits'
import { MasterRunErrorNotice } from './master-run-error'
import { formatMonthDayTime } from '@/lib/format'

interface ScheduleItem {
  taskId: string
  kind: 'remind' | 'dispatch'
  mode?: string | null
  target: string | null
  title: string | null
  text: string
  triggerType: string
  triggerConfig: Record<string, unknown>
  nextRunAt: string | null
  createdAt: string
  enabled: boolean
  /** 最近一次执行（2026-12-11）：null 表示从没跑过。 */
  lastRunAt?: string | null
  lastStatus?: 'ok' | 'error' | null
  lastError?: string | null
  /** 上次干了什么(人读摘要,2026-12-11):只有成/没成不够,要能点开看输出 */
  lastResult?: string | null
}

const timeText = formatMonthDayTime

const WEEKDAY = ['日', '一', '二', '三', '四', '五', '六']

/** 7×24 常驻值班：自动派活 + 后端最小间隔 5 分钟（2026-12-17 归一为常驻，不再写成冷冰冰的「每 5 分钟」）。 */
function isAlwaysOnTask(item: ScheduleItem): boolean {
  return (
    item.kind === 'dispatch' &&
    item.triggerType === 'interval' &&
    Number(item.triggerConfig?.minutes ?? 0) === ALWAYS_ON_INTERVAL_MINUTES
  )
}

/** 把调度器的 trigger 翻成人话；认不出的原始形态不硬编。 */
function triggerText(item: ScheduleItem): string {
  const config = item.triggerConfig ?? {}
  if (isAlwaysOnTask(item)) return `7×24 常驻（约每 ${ALWAYS_ON_INTERVAL_MINUTES} 分钟一轮）`
  if (item.triggerType === 'cron') {
    const hour = String(config.hour ?? '*')
    const minute = String(config.minute ?? '0').padStart(2, '0')
    const dayOfWeek = config.day_of_week
    if (dayOfWeek !== undefined && dayOfWeek !== '*') {
      const index = Number(dayOfWeek)
      const day =
        Number.isInteger(index) && index >= 0 && index <= 6
          ? `周${WEEKDAY[index]}`
          : `周${dayOfWeek}`
      return `${day} ${hour}:${minute}`
    }
    return `每天 ${hour}:${minute}`
  }
  if (item.triggerType === 'interval') {
    const minutes = Number(config.minutes ?? 0)
    if (minutes >= 60 && minutes % 60 === 0) return `每 ${minutes / 60} 小时`
    return minutes > 0 ? `每 ${minutes} 分钟` : '固定间隔'
  }
  if (item.triggerType === 'date') {
    return `一次性 · ${timeText(String(config.run_date ?? '')) || '待定'}`
  }
  return item.triggerType || '未知'
}

export interface MasterScheduleDialogProps {
  open: boolean
  onClose: () => void
  /** 待你确认的条数（右栏同一份读数）。null / 未给 = 读不到，不显示提示条，不拿 0 冒充。 */
  pendingCount?: number | null
  /** 点「去处理」时的去处（通常切到审批视图）。 */
  onOpenApprovals?: () => void
}

export function MasterScheduleDialog({
  open,
  onClose,
  pendingCount,
  onOpenApprovals,
}: MasterScheduleDialogProps) {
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

  // 接入浮层层栈（2026-12-14）：定时任务弹窗常叠在驾驶舱工作区/编辑器之上，
  // 两层各自收 Esc 会一次关两件；只有栈顶这层才配消费。
  const overlayId = `master-schedule:${React.useId()}`
  React.useEffect(() => {
    if (!open) return
    pushOverlay(overlayId)
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      if (!isTopOverlay(overlayId)) return
      onClose()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => {
      window.removeEventListener('keydown', onKeyDown)
      popOverlay(overlayId)
    }
  }, [open, onClose, overlayId])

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
        toast.error('没撤成', { description: body.error || '稍后再试' })
        return
      }
      setItems((prev) => (prev ? prev.filter((row) => row.taskId !== item.taskId) : prev))
      toast.success('已撤销定时任务')
    } catch {
      toast.error('没撤成', { description: '网络断了，稍后再试' })
    } finally {
      setBusyId(null)
    }
  }, [])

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
          toast.error(nextEnabled ? '恢复没成' : '暂停没成', {
            description: body.error || '稍后再试',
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
        toast.success(nextEnabled ? '已恢复，会按原节奏接着跑' : '已暂停，恢复前不会再自动跑')
      } catch {
        toast.error('网络断了，稍后再试')
      } finally {
        setToggleBusyId(null)
      }
    },
    [toggleBusyId],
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
          toast.error('试跑没成', {
            description: body.error || '稍后再试',
          })
          return
        }
        toast.success(
          item.kind === 'dispatch'
            ? '已让它在后台跑，结果会回到总管会话'
            : '已按这条提醒真发了一次',
        )
        void load()
        // 派活会写运行账本：让右栏「最近运行」立刻刷新，不等 30 秒轮询。
        refreshMasterRunPulse()
      } catch {
        toast.error('试跑没成', { description: '网络断了，稍后再试' })
      } finally {
        setRunBusyId(null)
      }
    },
    [load],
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

  if (!open) return null

  return (
    <div
      className="fixed inset-0 z-modal flex items-center justify-center bg-black/25 p-4"
      role="dialog"
      aria-modal="true"
      aria-label="待办"
    >
      {/* stroke-exempt: 居中日程弹窗，压层弹窗按 L3 保留 1px 中性描边 */}
      <div className="flex max-h-[80vh] w-full max-w-[560px] flex-col overflow-hidden rounded-xl border border-stroke-default bg-master-surface shadow-elevation-lg">
        <header className="flex h-11 shrink-0 items-center justify-between border-b border-stroke-default px-3">
          <span className="inline-flex items-center gap-1.5 text-body font-medium text-master-ink">
            <Clock className="h-4 w-4 text-master-ink-muted" aria-hidden />
            待办
            <span className="text-size-badge font-normal text-master-ink-faint">
              定时任务与待你确认
            </span>
          </span>
          <div className="flex items-center gap-0.5">
            <Button
              variant="bare"
              size="xs"
              type="button"
              onClick={() => {
                // 已在新建态 → 收起；在编辑态或关闭态 → 切到新建。
                if (composing && !editing) {
                  setComposing(false)
                  return
                }
                setEditing(null)
                setComposing(true)
              }}
              aria-label={composing && !editing ? '收起新建表单' : '新建定时任务'}
              aria-expanded={composing}
              className=" inline-flex items-center gap-1 rounded-md px-1.5 text-size-badge text-master-ink-muted hover:bg-master-soft hover:text-master-ink"
            >
              <Plus className="h-3 w-3" aria-hidden />
              新建
            </Button>
            <TapTarget
              type="button"
              onClick={onClose}
              aria-label="关闭待办"
              className="flex h-7 w-7 items-center justify-center rounded-md text-master-ink-muted hover:bg-master-soft"
            >
              <X className="h-4 w-4" aria-hidden />
            </TapTarget>
          </div>
        </header>

        {/* 待办合流(2026-12-12):定时任务和「待你确认」本来是两个入口,进来先看见今天压着的事。
            条数来自右栏同一份读数;读不到(number 之外)就不显示,不拿 0 冒充「没有」。 */}
        {typeof pendingCount === 'number' && pendingCount > 0 && onOpenApprovals ? (
          <div className="flex shrink-0 items-center justify-between gap-2 border-b border-stroke-default bg-master-gold-soft px-3 py-1.5">
            <span className="inline-flex items-center gap-1 text-size-badge text-master-gold">
              <ShieldCheck className="h-3 w-3" aria-hidden />
              还有 {pendingCount} 件等你确认
            </span>
            <button
              type="button"
              onClick={onOpenApprovals}
              className="inline-flex items-center gap-0.5 text-size-badge text-master-ink-muted transition hover:text-master-ink"
            >
              去处理
              <ChevronRight className="h-3 w-3" aria-hidden />
            </button>
          </div>
        ) : null}

        {composing ? (
          <div className="shrink-0 border-b border-stroke-default bg-master-soft-4">
            <MasterScheduleComposer
              key={editing?.taskId ?? 'new'}
              initial={editing}
              onCreated={() => {
                setComposing(false)
                setEditing(null)
                void load()
              }}
              onCancel={() => {
                setComposing(false)
                setEditing(null)
              }}
            />
          </div>
        ) : null}

        {ordered.length > 1 ? (
          <div className="flex shrink-0 items-center gap-1 border-b border-stroke-default px-3 py-1.5">
            {(
              [
                { key: 'all', label: `全部 ${ordered.length}` },
                { key: 'remind', label: `提醒 ${remindCount}` },
                { key: 'dispatch', label: `派活 ${dispatchCount}` },
              ] as const
            ).map((chip) => (
              <TapTarget
                key={chip.key}
                type="button"
                onClick={() => setKindFilter(chip.key)}
                aria-pressed={kindFilter === chip.key}
                className={cn(
                  'rounded-md px-1.5 py-0.5 text-size-badge transition',
                  kindFilter === chip.key
                    ? 'bg-master-soft text-master-ink'
                    : 'text-master-ink-subtle hover:bg-master-soft hover:text-master-ink',
                )}
              >
                {chip.label}
              </TapTarget>
            ))}
            <span className="ml-auto text-size-badge text-master-ink-subtle">先响的在上</span>
          </div>
        ) : null}

        <div className="min-h-0 flex-1 overflow-y-auto px-3 py-3">
          {items === null && !unavailable ? (
            <p className="inline-flex items-center gap-2 text-size-label text-master-ink-subtle">
              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden />
              正在读…
            </p>
          ) : unavailable ? (
            <div className="flex flex-wrap items-center gap-2">
              <p className="text-size-label leading-5 text-master-ink-subtle">
                定时任务面暂时读不到，稍后再看。建法照旧：在总管对话里说「每天九点提醒我……」，或点右上角「新建」。
              </p>
              <TapTarget
                type="button"
                onClick={() => {
                  setItems(null)
                  setUnavailable(false)
                  void load()
                }}
                className="rounded-md border border-stroke-default px-2 py-1 text-size-caption text-master-ink-muted transition hover:bg-master-soft hover:text-master-ink"
              >
                重新读取
              </TapTarget>
            </div>
          ) : items && items.length === 0 ? (
            <p className="text-size-label leading-5 text-master-ink-subtle">
              还没有定时任务。点右上角「新建」一条条填，或在总管对话里说一句——比如「每天九点提醒我看看昨天的失败复盘」，或者「每天早上八点半让内容策划助手整理选题」。
            </p>
          ) : visible.length === 0 ? (
            <p className="text-size-label leading-5 text-master-ink-subtle">
              这个档位下还没有任务，切回「全部」看看。
            </p>
          ) : (
            <ul className="space-y-2">
              {visible.map((item) => (
                <li
                  key={item.taskId}
                  className="rounded-lg border border-stroke-default bg-master-soft-4 px-2.5 py-2"
                >
                  <div className="flex items-center gap-1.5">
                    <span
                      className={cn(
                        'inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-size-badge',
                        item.kind === 'dispatch'
                          ? 'bg-master-green-soft text-master-green'
                          : 'bg-master-gold-soft text-master-gold',
                      )}
                    >
                      {item.kind === 'dispatch' ? (
                        <Zap className="h-2.5 w-2.5" aria-hidden />
                      ) : (
                        <BellRing className="h-2.5 w-2.5" aria-hidden />
                      )}
                      {isAlwaysOnTask(item)
                        ? '7×24 常驻'
                        : item.kind === 'dispatch'
                          ? '自动派活'
                          : '提醒'}
                    </span>
                    <span className="min-w-0 flex-1 truncate text-size-label text-master-ink">
                      {item.title || item.text || item.target || '未命名'}
                    </span>
                    {item.enabled === false ? (
                      <span className="shrink-0 rounded-md bg-master-gold-soft px-1.5 py-0.5 text-size-badge text-master-gold">
                        已暂停
                      </span>
                    ) : null}
                    <TapTarget
                      type="button"
                      onClick={() => void togglePause(item)}
                      disabled={toggleBusyId === item.taskId || busyId === item.taskId}
                      aria-label={`${item.enabled === false ? '恢复' : '暂停'}定时任务 ${item.title || item.text || item.taskId}`}
                      className={cn(
                        'flex h-6 w-6 items-center justify-center rounded-md transition disabled:opacity-40',
                        item.enabled === false
                          ? 'text-master-green hover:bg-master-soft'
                          : 'text-master-ink-subtle hover:bg-master-soft hover:text-master-ink',
                      )}
                    >
                      {toggleBusyId === item.taskId ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden />
                      ) : item.enabled === false ? (
                        <RotateCcw className="h-3.5 w-3.5" aria-hidden />
                      ) : (
                        <Pause className="h-3.5 w-3.5" aria-hidden />
                      )}
                    </TapTarget>
                    <TapTarget
                      type="button"
                      onClick={() => void runNow(item)}
                      disabled={runBusyId === item.taskId}
                      aria-label={`立刻试跑 ${item.title || item.text || item.taskId}`}
                      className="flex h-6 w-6 items-center justify-center rounded-md text-master-ink-subtle transition hover:bg-master-soft hover:text-master-green disabled:opacity-40"
                    >
                      {runBusyId === item.taskId ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden />
                      ) : (
                        <Play className="h-3.5 w-3.5" aria-hidden />
                      )}
                    </TapTarget>
                    <TapTarget
                      type="button"
                      onClick={() => {
                        setEditing(item)
                        setComposing(true)
                      }}
                      aria-label={`编辑定时任务 ${item.title || item.text || item.taskId}`}
                      className="flex h-6 w-6 items-center justify-center rounded-md text-master-ink-subtle transition hover:bg-master-soft hover:text-master-ink disabled:opacity-40"
                    >
                      <Pencil className="h-3.5 w-3.5" aria-hidden />
                    </TapTarget>
                    <TapTarget
                      type="button"
                      onClick={() => {
                        if (confirmId === item.taskId) {
                          void cancel(item)
                          return
                        }
                        armCancel(item)
                      }}
                      disabled={busyId === item.taskId}
                      aria-pressed={confirmId === item.taskId}
                      aria-label={
                        confirmId === item.taskId
                          ? `再点一次确认撤销 ${item.title || item.text || item.taskId}`
                          : `撤销定时任务 ${item.title || item.text || item.taskId}`
                      }
                      className={cn(
                        'flex h-6 w-6 items-center justify-center rounded-md transition disabled:opacity-40',
                        confirmId === item.taskId
                          ? 'bg-master-red-soft text-master-red'
                          : 'text-master-ink-subtle hover:bg-master-soft hover:text-master-red',
                      )}
                    >
                      {busyId === item.taskId ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden />
                      ) : (
                        <Trash2 className="h-3.5 w-3.5" aria-hidden />
                      )}
                    </TapTarget>
                  </div>
                  {item.text && item.title ? (
                    <p className="mt-1 line-clamp-2 text-size-caption leading-5 text-master-ink-muted">
                      {item.text}
                    </p>
                  ) : null}
                  <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-size-badge text-master-ink-subtle">
                    <span>{triggerText(item)}</span>
                    {item.target ? <span>· {item.target}</span> : null}
                    {item.enabled === false ? (
                      <span>· 已暂停，恢复后按原节奏接着跑</span>
                    ) : item.nextRunAt ? (
                      <span>· 下次 {timeText(item.nextRunAt)}</span>
                    ) : null}
                    {item.lastRunAt ? (
                      <span className={item.lastStatus === 'error' ? 'text-master-red' : undefined}>
                        · 上次 {timeText(item.lastRunAt)}
                        {item.lastStatus === 'error'
                          ? ' 没跑成'
                          : item.lastStatus === 'ok'
                            ? ' 跑成了'
                            : ''}
                      </span>
                    ) : (
                      <span>· 还没跑过</span>
                    )}
                  </div>
                  {item.lastStatus === 'error' && item.lastError ? (
                    <MasterRunErrorNotice
                      message={item.lastError}
                      variant="line"
                      lines={2}
                      className="mt-0.5 text-size-badge leading-4"
                    />
                  ) : null}
                  {item.lastResult ? (
                    <div className="mt-0.5">
                      <button
                        type="button"
                        onClick={() =>
                          setExpandedId(expandedId === item.taskId ? null : item.taskId)
                        }
                        aria-expanded={expandedId === item.taskId}
                        className="text-size-badge text-master-ink-subtle underline-offset-2 hover:text-master-ink hover:underline"
                      >
                        {expandedId === item.taskId ? '收起结果' : '看结果'}
                      </button>
                      {expandedId === item.taskId ? (
                        <p className="mt-1 max-h-40 overflow-y-auto whitespace-pre-wrap break-words rounded-md bg-master-soft px-2 py-1.5 text-size-badge leading-4 text-master-ink-muted">
                          {item.lastResult}
                        </p>
                      ) : (
                        <span className="ml-1.5 text-size-badge text-master-ink-subtle">
                          {item.lastResult.length > 36
                            ? `${item.lastResult.slice(0, 36)}…`
                            : item.lastResult}
                        </span>
                      )}
                    </div>
                  ) : null}
                  {confirmId === item.taskId ? (
                    <p className="mt-1 text-size-badge leading-4 text-master-gold">
                      再点一次垃圾桶就撤销这条；四秒内不再点会自动取消。
                    </p>
                  ) : null}
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
