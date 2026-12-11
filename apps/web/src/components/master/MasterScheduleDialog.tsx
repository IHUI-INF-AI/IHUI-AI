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
import { BellRing, Clock, Loader2, Pencil, Play, Plus, Trash2, X, Zap } from 'lucide-react'

import { toast } from '@/components/common/Toaster'
import { cn } from '@/lib/utils'
import { TapTarget } from '@ihui/ui-react'

import { MasterScheduleComposer } from './MasterScheduleComposer'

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
}

function timeText(value: string | null | undefined): string {
  if (!value) return ''
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  return new Intl.DateTimeFormat('zh-CN', {
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date)
}

const WEEKDAY = ['日', '一', '二', '三', '四', '五', '六']

/** 把调度器的 trigger 翻成人话；认不出的原始形态不硬编。 */
function triggerText(item: ScheduleItem): string {
  const config = item.triggerConfig ?? {}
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

export function MasterScheduleDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [items, setItems] = React.useState<ScheduleItem[] | null>(null)
  const [unavailable, setUnavailable] = React.useState(false)
  const [busyId, setBusyId] = React.useState<string | null>(null)
  const [composing, setComposing] = React.useState(false)
  /** 正在改的那条；null = 新建。 */
  const [editing, setEditing] = React.useState<ScheduleItem | null>(null)
  const [runBusyId, setRunBusyId] = React.useState<string | null>(null)

  const load = React.useCallback(async () => {
    try {
      const response = await fetch('/api/master/schedule', {
        credentials: 'include',
        headers: { 'X-Requested-With': 'XMLHttpRequest' },
      })
      const body = (await response.json().catch(() => ({}))) as {
        code?: number
        data?: { items?: ScheduleItem[] }
      }
      if (!response.ok || body.code !== 0 || !Array.isArray(body.data?.items)) {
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
    void load()
  }, [open, load])

  React.useEffect(() => {
    if (!open) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [open, onClose])

  const cancel = React.useCallback(async (item: ScheduleItem) => {
    setBusyId(item.taskId)
    try {
      const response = await fetch(`/api/master/schedule/${encodeURIComponent(item.taskId)}`, {
        method: 'DELETE',
        credentials: 'include',
        headers: { 'X-Requested-With': 'XMLHttpRequest' },
      })
      if (!response.ok) {
        const body = (await response.json().catch(() => ({}))) as { message?: string }
        toast.error('没撤成', { description: body.message || '稍后再试' })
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

  /**
   * 立刻试跑一次（2026-12-11）：到点之前先验证这条到底能不能跑。
   * 与撤销同形：只对单条生效、按钮独立 loading、结果立刻回写列表状态。
   */
  const runNow = React.useCallback(
    async (item: ScheduleItem) => {
      setRunBusyId(item.taskId)
      try {
        const response = await fetch(
          `/api/master/schedule/${encodeURIComponent(item.taskId)}/run`,
          {
            method: 'POST',
            credentials: 'include',
            headers: { 'X-Requested-With': 'XMLHttpRequest' },
          },
        )
        const body = (await response.json().catch(() => ({}))) as {
          code?: number
          message?: string
          detail?: { message?: string }
        }
        if (!response.ok || body.code !== 0) {
          toast.error('试跑没成', {
            description: body.detail?.message || body.message || '稍后再试',
          })
          return
        }
        toast.success(item.kind === 'dispatch' ? '已让它在后台跑，结果会回到总管会话' : '已按这条提醒真发了一次')
        void load()
      } catch {
        toast.error('试跑没成', { description: '网络断了，稍后再试' })
      } finally {
        setRunBusyId(null)
      }
    },
    [load],
  )

  if (!open) return null

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/25 p-4"
      role="dialog"
      aria-modal="true"
      aria-label="定时任务"
    >
      <div className="flex max-h-[80vh] w-full max-w-[560px] flex-col overflow-hidden rounded-xl border border-master-line bg-master-surface shadow-elevation-lg">
        <header className="flex h-11 shrink-0 items-center justify-between border-b border-master-line px-3">
          <span className="inline-flex items-center gap-1.5 text-body font-medium text-master-ink">
            <Clock className="h-4 w-4 text-master-ink-muted" aria-hidden />
            定时任务
          </span>
          <div className="flex items-center gap-0.5">
            <TapTarget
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
              className="inline-flex h-7 items-center gap-1 rounded-md px-1.5 text-size-badge text-master-ink-muted hover:bg-master-soft hover:text-master-ink"
            >
              <Plus className="h-3 w-3" aria-hidden />
              新建
            </TapTarget>
            <TapTarget
              type="button"
              onClick={onClose}
              aria-label="关闭定时任务"
              className="flex h-7 w-7 items-center justify-center rounded-md text-master-ink-muted hover:bg-master-soft"
            >
              <X className="h-4 w-4" aria-hidden />
            </TapTarget>
          </div>
        </header>

        {composing ? (
          <div className="shrink-0 border-b border-master-line bg-master-soft-4">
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

        <div className="min-h-0 flex-1 overflow-y-auto px-3 py-3">
          {items === null && !unavailable ? (
            <p className="inline-flex items-center gap-2 text-size-label text-master-ink-subtle">
              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden />
              正在读…
            </p>
          ) : unavailable ? (
            <p className="text-size-label leading-5 text-master-ink-subtle">
              定时任务面暂时读不到，稍后再看。建法照旧：在总管对话里说「每天九点提醒我……」，或点右上角「新建」。
            </p>
          ) : items && items.length === 0 ? (
            <p className="text-size-label leading-5 text-master-ink-subtle">
              还没有定时任务。点右上角「新建」一条条填，或在总管对话里说一句——比如「每天九点提醒我看看昨天的失败复盘」，或者「每天早上八点半让内容策划助手整理选题」。
            </p>
          ) : (
            <ul className="space-y-2">
              {(items ?? []).map((item) => (
                <li
                  key={item.taskId}
                  className="rounded-lg border border-master-line bg-master-soft-4 px-2.5 py-2"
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
                      {item.kind === 'dispatch' ? '自动派活' : '提醒'}
                    </span>
                    <span className="min-w-0 flex-1 truncate text-size-label text-master-ink">
                      {item.title || item.text || item.target || '未命名'}
                    </span>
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
                      onClick={() => void cancel(item)}
                      disabled={busyId === item.taskId}
                      aria-label={`撤销定时任务 ${item.title || item.text || item.taskId}`}
                      className="flex h-6 w-6 items-center justify-center rounded-md text-master-ink-subtle transition hover:bg-master-soft hover:text-master-red disabled:opacity-40"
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
                    {item.nextRunAt ? <span>· 下次 {timeText(item.nextRunAt)}</span> : null}
                    {item.lastRunAt ? (
                      <span className={item.lastStatus === 'error' ? 'text-master-red' : undefined}>
                        · 上次 {timeText(item.lastRunAt)}
                        {item.lastStatus === 'error' ? ' 没跑成' : item.lastStatus === 'ok' ? ' 跑成了' : ''}
                      </span>
                    ) : (
                      <span>· 还没跑过</span>
                    )}
                  </div>
                  {item.lastStatus === 'error' && item.lastError ? (
                    <p className="mt-0.5 line-clamp-2 text-size-badge leading-4 text-master-red/90">
                      {item.lastError}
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
