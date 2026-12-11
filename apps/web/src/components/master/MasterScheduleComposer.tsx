// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * 定时任务新建表单（2026-12-11 立）。
 *
 * 背景：定时任务的「建」原本只在总管对话里——控制台有列表却没入口，属于
 * 「能看不能加」。这里把确定性字段显式化：写清内容、选一种触发方式、
 * 可选指派给某个智能体到点干活。
 *
 * 纪律：
 * - 语义校验不在前端复刻：触发三选一、dispatchTo 与工作流互斥、每人 20 条配额
 *   全在 ai-service 的工具层，前端只做「必填项没填就别发请求」。
 * - 错误原样显示上游 message，不把「配额满」「调度器不可用」翻译成同一句「失败了」。
 */

import * as React from 'react'
import { CalendarClock, Loader2, Repeat, Sunrise } from 'lucide-react'

import { toast } from '@/components/common/Toaster'
import { cn } from '@/lib/utils'
import { TapTarget } from '@ihui/ui-react'

import { masterApi } from './master-api'

type TriggerKind = 'daily' | 'interval' | 'once'

const KINDS: Array<{ key: TriggerKind; label: string; icon: typeof Sunrise }> = [
  { key: 'daily', label: '每天', icon: Sunrise },
  { key: 'interval', label: '每隔一段', icon: Repeat },
  { key: 'once', label: '某个时刻一次', icon: CalendarClock },
]

const FIELD_CLASS =
  'w-full rounded-md border border-master-line bg-master-surface px-2 py-1.5 text-size-label text-master-ink placeholder:text-master-ink-faint focus:border-master-gold focus:outline-none'

/** 把上游 detail.code 翻成能让用户动手的下一步。 */
function errorHint(status: number, body: { code?: number; message?: string; detail?: unknown }): string {
  const detail = (body.detail ?? {}) as { code?: string; message?: string }
  const code = String(detail.code ?? '')
  if (code === 'SCHEDULE_QUOTA_REACHED') return '每人最多 20 条，先撤销几条旧的再建'
  if (code === 'SCHEDULER_UNAVAILABLE') return '调度器没起来，任务不会触发；先让服务恢复再建'
  if (code === 'SCHEDULE_MODE_CONFLICT') return '「指派给某个智能体」和「多智能体工作流」只能二选一'
  if (code === 'SCHEDULE_TIME_REQUIRED') return '还要选触发时间'
  if (code === 'SCHEDULE_TIME_INVALID') return '时间格式不对，换一个再试'
  if (code === 'SCHEDULE_LOGIN_REQUIRED') return '先登录，定时任务按账号归属'
  if (detail.message) return detail.message
  if (body.message) return body.message
  return status === 502 ? '定时任务面暂时连不上，稍后再试' : '没建成，稍后再试'
}

export function MasterScheduleComposer({
  onCreated,
  onCancel,
}: {
  onCreated: () => void
  onCancel: () => void
}) {
  const [text, setText] = React.useState('')
  const [kind, setKind] = React.useState<TriggerKind>('daily')
  const [dailyAt, setDailyAt] = React.useState('09:00')
  const [minutes, setMinutes] = React.useState('60')
  const [at, setAt] = React.useState('')
  const [agent, setAgent] = React.useState('')
  const [task, setTask] = React.useState('')
  const [busy, setBusy] = React.useState(false)
  /**
   * 智能体名建议（2026-12-11）：自由输入容易把名字打歪，到点派活会静默找不到人。
   * 从注册表拉当前账号的智能体清单做 datalist 建议，输入框仍可自由填——
   * 工作台/自定义角色不在 definitions 里时不该被挡住。
   */
  const [agentNames, setAgentNames] = React.useState<string[]>([])

  React.useEffect(() => {
    let alive = true
    void (async () => {
      try {
        const payload = await masterApi<{ items?: Array<{ name?: string; displayName?: string }> }>(
          '/api/agent-registry/definitions?mine=1&limit=100',
        )
        const names = (payload.items ?? [])
          .map((item) => (item.displayName || item.name || '').trim())
          .filter(Boolean)
        if (alive) setAgentNames(Array.from(new Set(names)))
      } catch {
        // 建议拉不到就退化成自由输入，不挡建任务
      }
    })()
    return () => {
      alive = false
    }
  }, [])

  const submit = React.useCallback(async () => {
    if (!text.trim()) {
      toast.error('先写一句要提醒什么')
      return
    }
    const payload: Record<string, unknown> = { text: text.trim() }
    if (kind === 'daily') {
      if (!/^\d{1,2}:\d{2}$/.test(dailyAt)) {
        toast.error('时间填成 HH:mm，比如 09:00')
        return
      }
      payload.dailyAt = dailyAt
    } else if (kind === 'interval') {
      const value = Number(minutes)
      if (!Number.isFinite(value) || value < 5 || value > 1440) {
        toast.error('间隔填 5 到 1440 分钟')
        return
      }
      payload.everyMinutes = Math.round(value)
    } else {
      if (!at) {
        toast.error('还没选具体时刻')
        return
      }
      const parsed = new Date(at)
      if (Number.isNaN(parsed.getTime())) {
        toast.error('这个时刻读不出来，重新选一下')
        return
      }
      payload.at = parsed.toISOString()
    }
    const targetAgent = agent.trim()
    if (targetAgent) {
      payload.dispatchTo = targetAgent
      payload.task = task.trim() || text.trim()
    }
    setBusy(true)
    try {
      const response = await fetch('/api/master/schedule', {
        method: 'POST',
        credentials: 'include',
        headers: { 'content-type': 'application/json', 'X-Requested-With': 'XMLHttpRequest' },
        body: JSON.stringify(payload),
      })
      const body = (await response.json().catch(() => ({}))) as {
        code?: number
        message?: string
        detail?: unknown
      }
      if (!response.ok || body.code !== 0) {
        toast.error('没建成', { description: errorHint(response.status, body) })
        return
      }
      toast.success(targetAgent ? `已排好：到点让「${targetAgent}」干活` : '已排好这条提醒')
      onCreated()
    } catch {
      toast.error('没建成', { description: '网络断了，稍后再试' })
    } finally {
      setBusy(false)
    }
  }, [text, kind, dailyAt, minutes, at, agent, task, onCreated])

  return (
    <div className="space-y-2.5 px-3 py-3">
      <div className="space-y-1">
        <label className="text-size-badge text-master-ink-subtle" htmlFor="schedule-text">
          提醒什么
        </label>
        <textarea
          id="schedule-text"
          value={text}
          onChange={(event) => setText(event.target.value)}
          rows={2}
          maxLength={500}
          placeholder="比如：看看昨天的失败复盘，列三条能马上改的"
          className={cn(FIELD_CLASS, 'resize-none leading-5')}
        />
      </div>

      <div className="space-y-1">
        <span className="text-size-badge text-master-ink-subtle">什么时候</span>
        <div className="flex flex-wrap gap-1.5">
          {KINDS.map((item) => {
            const Icon = item.icon
            const active = kind === item.key
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => setKind(item.key)}
                aria-pressed={active}
                className={cn(
                  'inline-flex items-center gap-1 rounded-md border px-2 py-1 text-size-badge transition',
                  active
                    ? 'border-master-gold bg-master-gold-soft text-master-gold'
                    : 'border-master-line bg-master-surface text-master-ink-muted hover:bg-master-soft',
                )}
              >
                <Icon className="h-3 w-3" aria-hidden />
                {item.label}
              </button>
            )
          })}
        </div>
        <div className="pt-1">
          {kind === 'daily' ? (
            <label className="inline-flex items-center gap-1.5 text-size-label text-master-ink-muted">
              每天
              <input
                type="time"
                value={dailyAt}
                onChange={(event) => setDailyAt(event.target.value)}
                className={cn(FIELD_CLASS, 'w-[104px]')}
                aria-label="每天几点"
              />
              提醒
            </label>
          ) : kind === 'interval' ? (
            <label className="inline-flex items-center gap-1.5 text-size-label text-master-ink-muted">
              每隔
              <input
                type="number"
                min={5}
                max={1440}
                value={minutes}
                onChange={(event) => setMinutes(event.target.value)}
                className={cn(FIELD_CLASS, 'w-[84px]')}
                aria-label="间隔分钟数"
              />
              分钟
            </label>
          ) : (
            <label className="inline-flex items-center gap-1.5 text-size-label text-master-ink-muted">
              在
              <input
                type="datetime-local"
                value={at}
                onChange={(event) => setAt(event.target.value)}
                className={cn(FIELD_CLASS, 'w-[196px]')}
                aria-label="具体时刻"
              />
              提醒一次
            </label>
          )}
        </div>
      </div>

      <div className="space-y-1">
        <label className="text-size-badge text-master-ink-subtle" htmlFor="schedule-agent">
          想让某个智能体到点干活？（留空就是只提醒你）
        </label>
        <input
          id="schedule-agent"
          value={agent}
          onChange={(event) => setAgent(event.target.value)}
          maxLength={120}
          list="master-schedule-agent-options"
          placeholder="点开选一个，或直接输名字"
          className={FIELD_CLASS}
        />
        <datalist id="master-schedule-agent-options">
          {agentNames.map((name) => (
            <option key={name} value={name} />
          ))}
        </datalist>
        {agent.trim() ? (
          <textarea
            value={task}
            onChange={(event) => setTask(event.target.value)}
            rows={2}
            maxLength={500}
            placeholder="让它做什么？不填就用上面那句提醒当任务"
            className={cn(FIELD_CLASS, 'resize-none leading-5')}
          />
        ) : null}
      </div>

      <div className="flex items-center justify-end gap-2 pt-0.5">
        <TapTarget
          type="button"
          onClick={onCancel}
          disabled={busy}
          className="rounded-md px-2.5 py-1 text-size-label text-master-ink-muted hover:bg-master-soft disabled:opacity-40"
        >
          取消
        </TapTarget>
        <TapTarget
          type="button"
          onClick={() => void submit()}
          disabled={busy}
          className="inline-flex items-center gap-1 rounded-md bg-master-gold px-2.5 py-1 text-size-label font-medium text-master-surface hover:opacity-90 disabled:opacity-60"
        >
          {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden /> : null}
          建好
        </TapTarget>
      </div>
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
