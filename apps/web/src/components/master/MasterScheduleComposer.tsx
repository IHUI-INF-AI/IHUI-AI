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
import { TapTarget, Button, Textarea, Input } from '@ihui/ui-react'
import { fetchApi } from '@ihui/api-client'

import { masterApi } from './master-api'
import { ALWAYS_ON_INTERVAL_MINUTES } from './master-expand-kits'
import { MASTER_FOCUS_RING } from './master-form-fields'
import { firstTriggerConfigValue } from '@ihui/shared/master'

type TriggerKind = 'always' | 'daily' | 'interval' | 'once'

const KINDS: Array<{ key: TriggerKind; label: string; icon: typeof Sunrise }> = [
  { key: 'always', label: '7×24 常驻', icon: Repeat },
  { key: 'daily', label: '每天', icon: Sunrise },
  { key: 'interval', label: '每隔一段', icon: Repeat },
  { key: 'once', label: '某个时刻一次', icon: CalendarClock },
]

const FIELD_CLASS = `w-full rounded-md border border-line-container bg-master-surface px-2 py-1.5 text-size-label text-master-ink placeholder:text-master-ink-faint ${MASTER_FOCUS_RING}`

/** 编辑入口传进来的那一条（结构对得上列表项即可，不反向 import 弹窗）。 */
export interface ScheduleDraft {
  taskId: string
  kind: 'remind' | 'dispatch'
  mode?: string | null
  target: string | null
  text: string
  triggerType: string
  triggerConfig: Record<string, unknown>
}

/** ISO 时刻 → `datetime-local` 认的本地 `YYYY-MM-DDTHH:mm`。 */
function toLocalInput(iso: string): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ''
  const pad = (value: number) => String(value).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(
    date.getMinutes(),
  )}`
}

/** 把一条现有任务还原成表单初值（改一条时要看得见原来是什么）。 */
function draftOf(initial: ScheduleDraft) {
  const config = initial.triggerConfig ?? {}
  const triggerType = String(initial.triggerType ?? '')
  let kind: TriggerKind = 'daily'
  let dailyAt = '09:00'
  let minutes = '60'
  let at = ''
  if (triggerType === 'interval') {
    const currentMinutes = Number(
      firstTriggerConfigValue(config, 'minutes', 'everyMinutes', 'interval', 'seconds') || 60,
    )
    // 后端最小间隔 5 分钟就是 7×24 常驻节奏：编辑时直接归到「7×24 常驻」，不让人再看到「每隔 5 分钟」的冷冰冰写法。
    if (currentMinutes === ALWAYS_ON_INTERVAL_MINUTES) {
      kind = 'always'
      minutes = String(ALWAYS_ON_INTERVAL_MINUTES)
    } else {
      kind = 'interval'
      minutes = String(currentMinutes)
    }
  } else if (triggerType === 'date') {
    kind = 'once'
    const iso = firstTriggerConfigValue(
      config,
      'at',
      'runAt',
      'run_at',
      'when',
      'iso',
      'scheduledAt',
    )
    at = iso ? toLocalInput(iso) : ''
  } else {
    const hour = Number(firstTriggerConfigValue(config, 'hour') || 9)
    const minute = Number(firstTriggerConfigValue(config, 'minute') || 0)
    if (Number.isFinite(hour) && Number.isFinite(minute)) {
      dailyAt = `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`
    }
  }
  // 工作流（pipeline/parallel/team…）的 target 是「流水线 N 步」这类描述，不是智能体名，
  // 回填进智能体框会指错人；这种条目的编辑只放时间与文案，派活编排原样保留。
  const isWorkflow = Boolean(initial.kind === 'dispatch' && initial.mode)
  return {
    text: initial.text ?? '',
    kind,
    dailyAt,
    minutes,
    at,
    agent: !isWorkflow && initial.kind === 'dispatch' ? (initial.target ?? '') : '',
    isWorkflow,
  }
}

/** 把上游 detail.code 翻成能让用户动手的下一步。 */
function errorHint(status: number, body: { message?: string; errorCode?: string }): string {
  // 2026-12-12 门 73：请求改走 @ihui/api-client 后，结论码不再需要自己解析 detail——
  // 客户端库已按「顶层 errorCode → detail.errorCode → detail.code」三级派生到 errorCode。
  const code = String(body.errorCode ?? '')
  if (code === 'SCHEDULE_QUOTA_REACHED') return '每人最多 20 条，先撤销几条旧的再建'
  if (code === 'SCHEDULER_UNAVAILABLE') return '调度器没起来，任务不会触发；先让服务恢复再建'
  if (code === 'SCHEDULE_MODE_CONFLICT') return '「指派给某个智能体」和「多智能体工作流」只能二选一'
  if (code === 'SCHEDULE_TIME_REQUIRED') return '还要选触发时间'
  if (code === 'SCHEDULE_TIME_INVALID') return '时间格式不对，换一个再试'
  if (code === 'SCHEDULE_LOGIN_REQUIRED') return '先登录，定时任务按账号归属'
  if (body.message) return body.message
  return status === 502 ? '定时任务面暂时连不上，稍后再试' : '没建成，稍后再试'
}

export function MasterScheduleComposer({
  onCreated,
  onCancel,
  initial,
}: {
  onCreated: () => void
  onCancel: () => void
  /** 传了就是「改这一条」，不传是「新建一条」。 */
  initial?: ScheduleDraft | null
}) {
  const seed = React.useMemo(() => (initial ? draftOf(initial) : null), [initial])
  const isEdit = Boolean(initial)
  const [text, setText] = React.useState(seed?.text ?? '')
  const [kind, setKind] = React.useState<TriggerKind>(seed?.kind ?? 'daily')
  const [dailyAt, setDailyAt] = React.useState(seed?.dailyAt ?? '09:00')
  const [minutes, setMinutes] = React.useState(seed?.minutes ?? '60')
  const [at, setAt] = React.useState(seed?.at ?? '')
  const [agent, setAgent] = React.useState(seed?.agent ?? '')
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
    // 编辑时允许只改时间（文案留空就是「别动原来那句」）；新建必须有内容。
    if (!text.trim() && !isEdit) {
      toast.error('先写一句要提醒什么')
      return
    }
    const payload: Record<string, unknown> = {}
    if (text.trim()) payload.text = text.trim()
    if (kind === 'always') {
      const targetAgentForAlways = agent.trim()
      if (!seed?.isWorkflow && !targetAgentForAlways) {
        toast.error('7×24 常驻要先选一个要干活的智能体')
        return
      }
      payload.everyMinutes = ALWAYS_ON_INTERVAL_MINUTES
      if (!isEdit) payload.startNow = true
    } else if (kind === 'daily') {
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
    if (seed?.isWorkflow) {
      // 工作流条目的编排留在原处：这一层不动 dispatchTo / task / mode。
    } else if (targetAgent) {
      payload.dispatchTo = targetAgent
      payload.task = task.trim() || text.trim() || seed?.text || ''
    } else if (isEdit && initial?.kind === 'dispatch') {
      // 原本是派活，智能体名被清空 = 明确改回「只提醒我」。
      payload.dispatchTo = ''
    }
    setBusy(true)
    try {
      const body = await fetchApi<unknown>(
        isEdit && initial
          ? `/api/master/schedule/${encodeURIComponent(initial.taskId)}`
          : '/api/master/schedule',
        {
          method: isEdit ? 'PATCH' : 'POST',
          credentials: 'include',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify(payload),
        },
      )
      if (!body.success) {
        toast.error(isEdit ? '没改成' : '没建成', {
          description: errorHint(body.status ?? 0, {
            message: body.error,
            errorCode: body.errorCode,
          }),
        })
        return
      }
      if (isEdit) {
        toast.success('已改好，下次按新规则走')
      } else if (kind === 'always' && targetAgent) {
        toast.success(`7×24 常驻已开启：「${targetAgent}」现在先跑第一轮`, {
          description: `之后约每 ${ALWAYS_ON_INTERVAL_MINUTES} 分钟自动接一轮，结果回报到总管对话`,
        })
      } else {
        toast.success(targetAgent ? `已排好：到点让「${targetAgent}」干活` : '已排好这条提醒')
      }
      onCreated()
    } catch {
      toast.error(isEdit ? '没改成' : '没建成', { description: '网络断了，稍后再试' })
    } finally {
      setBusy(false)
    }
  }, [text, kind, dailyAt, minutes, at, agent, task, onCreated, isEdit, initial, seed])

  return (
    <div className="space-y-2.5 px-3 py-3">
      {isEdit && initial ? (
        <p className="truncate text-size-badge text-master-gold">
          正在改：{initial.text || initial.target || initial.taskId}
        </p>
      ) : null}
      <div className="space-y-1">
        <label className="text-size-badge text-master-ink-subtle" htmlFor="schedule-text">
          {kind === 'always' ? '常驻要办成什么' : '提醒什么'}
        </label>
        <Textarea
          id="schedule-text"
          value={text}
          onChange={(event) => setText(event.target.value)}
          rows={2}
          maxLength={500}
          placeholder={
            kind === 'always'
              ? '比如：围绕账号涨粉，每轮主动找选题、写稿、复盘数据'
              : '比如：看看昨天的失败复盘，列三条能马上改的'
          }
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
              <Button
                variant="bare"
                key={item.key}
                type="button"
                onClick={() => setKind(item.key)}
                aria-pressed={active}
                className={cn(
                  'h-auto',
                  'inline-flex items-center gap-1 rounded-md border border-line-container px-2 py-1 text-size-badge transition',
                  active
                    ? 'bg-master-gold-soft text-master-gold'
                    : 'border-line-container bg-master-surface text-master-ink-muted hover:bg-master-soft',
                )}
              >
                <Icon className="h-3 w-3" aria-hidden />
                {item.label}
              </Button>
            )
          })}
        </div>
        <div className="pt-1">
          {kind === 'always' ? (
            <p className="text-size-label text-master-ink-muted">
              全天候不停，约每 {ALWAYS_ON_INTERVAL_MINUTES}{' '}
              分钟自动接一轮（上一轮没跑完不叠跑），建完马上先跑第一轮
            </p>
          ) : kind === 'daily' ? (
            <label className="inline-flex items-center gap-1.5 text-size-label text-master-ink-muted">
              每天
              <Input
                type="time"
                value={dailyAt}
                onChange={(event) => setDailyAt(event.target.value)}
                className={`${cn(FIELD_CLASS, 'w-[104px]')} h-auto`}
                aria-label="每天几点"
              />
              提醒
            </label>
          ) : kind === 'interval' ? (
            <label className="inline-flex items-center gap-1.5 text-size-label text-master-ink-muted">
              每隔
              <Input
                type="number"
                min={5}
                max={1440}
                value={minutes}
                onChange={(event) => setMinutes(event.target.value)}
                className={`${cn(FIELD_CLASS, 'w-[84px]')} h-auto`}
                aria-label="间隔分钟数"
              />
              分钟
            </label>
          ) : (
            <label className="inline-flex items-center gap-1.5 text-size-label text-master-ink-muted">
              在
              <Input
                type="datetime-local"
                value={at}
                onChange={(event) => setAt(event.target.value)}
                className={`${cn(FIELD_CLASS, 'w-[196px]')} h-auto`}
                aria-label="具体时刻"
              />
              提醒一次
            </label>
          )}
        </div>
      </div>

      {seed?.isWorkflow ? (
        <p className="text-size-badge leading-4 text-master-ink-subtle">
          这条是多智能体工作流（{initial?.target || '已编排'}
          ），编排原样保留。这里只改触发时间或文案；要改分工，就在总管对话里说。
        </p>
      ) : (
        <div className="space-y-1">
          <label className="text-size-badge text-master-ink-subtle" htmlFor="schedule-agent">
            {kind === 'always'
              ? '让哪个智能体 7×24 常驻干活？'
              : '想让某个智能体到点干活？（留空就是只提醒你）'}
          </label>
          <Input
            id="schedule-agent"
            value={agent}
            onChange={(event) => setAgent(event.target.value)}
            maxLength={120}
            list="master-schedule-agent-options"
            placeholder="点开选一个，或直接输名字"
            className={`${FIELD_CLASS} h-auto`}
          />
          <datalist id="master-schedule-agent-options">
            {agentNames.map((name) => (
              <option key={name} value={name} />
            ))}
          </datalist>
          {agent.trim() ? (
            <Textarea
              value={task}
              onChange={(event) => setTask(event.target.value)}
              rows={2}
              maxLength={500}
              aria-label="让智能体做什么"
              placeholder="让它做什么？不填就用上面那句提醒当任务"
              className={cn(FIELD_CLASS, 'resize-none leading-5')}
            />
          ) : null}
          {isEdit && initial?.kind === 'dispatch' ? (
            <p className="text-size-badge leading-4 text-master-ink-subtle">
              原来到点派给「{initial.target || '某个智能体'}」；把这个框清空，就改回只提醒你。
            </p>
          ) : null}
        </div>
      )}

      <div className="flex items-center justify-end gap-2 pt-0.5">
        <TapTarget
          type="button"
          onClick={onCancel}
          disabled={busy}
          className="rounded-md px-2.5 py-1 text-size-label text-master-ink-muted hover:bg-master-soft disabled:opacity-40"
        >
          取消
        </TapTarget>
        <Button
          variant="bare"
          type="button"
          onClick={() => void submit()}
          disabled={busy}
          className="h-auto inline-flex items-center gap-1 rounded-md bg-master-gold px-2.5 py-1 text-size-label font-medium text-master-surface hover:opacity-90 disabled:opacity-60"
        >
          {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden /> : null}
          {isEdit ? '存好' : '建好'}
        </Button>
      </div>
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
