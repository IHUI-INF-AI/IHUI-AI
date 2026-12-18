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
import { useTranslations } from 'next-intl'
import { CalendarClock, Loader2, Repeat, Sunrise } from 'lucide-react'

import { toast } from '@/components/common/Toaster'
import { cn } from '@/lib/utils'
import { TapTarget, Button, Textarea } from '@ihui/ui-react'
import { fetchApi } from '@ihui/api-client'

import { masterApi } from './master-api'
import { ALWAYS_ON_INTERVAL_MINUTES } from './master-expand-kits'
import { MASTER_FOCUS_RING } from './master-form-fields'
import { firstTriggerConfigValue } from '@ihui/shared/master'

type TriggerKind = 'always' | 'daily' | 'interval' | 'once'

/** 标签走 masterSchedule 词条；这里只给触发方式到字面量键的映射。 */
const KINDS: Array<{ key: TriggerKind; labelKey: string; icon: typeof Sunrise }> = [
  { key: 'always', labelKey: 'kindAlways', icon: Repeat },
  { key: 'daily', labelKey: 'kindDaily', icon: Sunrise },
  { key: 'interval', labelKey: 'kindInterval', icon: Repeat },
  { key: 'once', labelKey: 'kindOnce', icon: CalendarClock },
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

/** 结论码 → 能让用户动手的下一步文案键；未登记的返回 null由调用方兜底。 */
const ERROR_HINT_KEYS: Record<string, string> = {
  SCHEDULE_QUOTA_REACHED: 'errQuota',
  SCHEDULER_UNAVAILABLE: 'errScheduler',
  SCHEDULE_MODE_CONFLICT: 'errModeConflict',
  SCHEDULE_TIME_REQUIRED: 'errTimeRequired',
  SCHEDULE_TIME_INVALID: 'errTimeInvalid',
  SCHEDULE_LOGIN_REQUIRED: 'errLogin',
}

/** 把上游 detail.code 翻成能让用户动手的下一步。 */
function errorHint(
  status: number,
  body: { message?: string; errorCode?: string },
  t: (key: string) => string,
): string {
  // 2026-12-12 门 73：请求改走 @ihui/api-client 后，结论码不再需要自己解析 detail——
  // 客户端库已按「顶层 errorCode → detail.errorCode → detail.code」三级派生到 errorCode。
  const code = String(body.errorCode ?? '')
  const known = ERROR_HINT_KEYS[code]
  if (known) return t(known)
  if (body.message) return body.message
  return status === 502 ? t('err502') : t('errDefault')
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
  const t = useTranslations('masterSchedule')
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
      toast.error(t('toastNeedText'))
      return
    }
    const payload: Record<string, unknown> = {}
    if (text.trim()) payload.text = text.trim()
    if (kind === 'always') {
      const targetAgentForAlways = agent.trim()
      if (!seed?.isWorkflow && !targetAgentForAlways) {
        toast.error(t('toastNeedAgentForAlways'))
        return
      }
      payload.everyMinutes = ALWAYS_ON_INTERVAL_MINUTES
      if (!isEdit) payload.startNow = true
    } else if (kind === 'daily') {
      if (!/^\d{1,2}:\d{2}$/.test(dailyAt)) {
        toast.error(t('toastTimeFormat'))
        return
      }
      payload.dailyAt = dailyAt
    } else if (kind === 'interval') {
      const value = Number(minutes)
      if (!Number.isFinite(value) || value < 5 || value > 1440) {
        toast.error(t('toastIntervalRange'))
        return
      }
      payload.everyMinutes = Math.round(value)
    } else {
      if (!at) {
        toast.error(t('toastNoTime'))
        return
      }
      const parsed = new Date(at)
      if (Number.isNaN(parsed.getTime())) {
        toast.error(t('toastBadTime'))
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
        toast.error(isEdit ? t('toastEditFail') : t('toastCreateFail'), {
          description: errorHint(
            body.status ?? 0,
            { message: body.error, errorCode: body.errorCode },
            t,
          ),
        })
        return
      }
      if (isEdit) {
        toast.success(t('toastUpdated'))
      } else if (kind === 'always' && targetAgent) {
        toast.success(t('toastAlwaysStarted', { name: targetAgent }), {
          description: t('toastAlwaysStartedDesc', { minutes: ALWAYS_ON_INTERVAL_MINUTES }),
        })
      } else {
        toast.success(
          targetAgent ? t('toastScheduledAgent', { name: targetAgent }) : t('toastScheduledRemind'),
        )
      }
      onCreated()
    } catch {
      toast.error(isEdit ? t('toastEditFail') : t('toastCreateFail'), {
        description: t('toastNetworkDesc'),
      })
    } finally {
      setBusy(false)
    }
  }, [text, kind, dailyAt, minutes, at, agent, task, onCreated, isEdit, initial, seed])

  return (
    <div className="space-y-2.5 px-3 py-3">
      {isEdit && initial ? (
        <p className="truncate text-size-badge text-master-gold">
          {t('editing', { label: initial.text || initial.target || initial.taskId })}
        </p>
      ) : null}
      <div className="space-y-1">
        <label className="text-size-badge text-master-ink-subtle" htmlFor="schedule-text">
          {kind === 'always' ? t('labelAlwaysTask') : t('labelRemind')}
        </label>
        <Textarea
          id="schedule-text"
          value={text}
          onChange={(event) => setText(event.target.value)}
          rows={2}
          maxLength={500}
          placeholder={
            kind === 'always' ? t('placeholderAlways') : t('placeholderRemind')
          }
          className={cn(FIELD_CLASS, 'resize-none leading-5')}
        />
      </div>

      <div className="space-y-1">
        <span className="text-size-badge text-master-ink-subtle">{t('when')}</span>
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
                {t(item.labelKey)}
              </Button>
            )
          })}
        </div>
        <div className="pt-1">
          {kind === 'always' ? (
            <p className="text-size-label text-master-ink-muted">
              {t('alwaysHint', { minutes: ALWAYS_ON_INTERVAL_MINUTES })}
            </p>
          ) : kind === 'daily' ? (
            <label className="inline-flex items-center gap-1.5 text-size-label text-master-ink-muted">
              {t('dailyPrefix')}
              <input
                type="time"
                value={dailyAt}
                onChange={(event) => setDailyAt(event.target.value)}
                className={cn(FIELD_CLASS, 'w-[104px]')}
                aria-label={t('dailyAria')}
              />
              {t('dailySuffix')}
            </label>
          ) : kind === 'interval' ? (
            <label className="inline-flex items-center gap-1.5 text-size-label text-master-ink-muted">
              {t('intervalPrefix')}
              <input
                type="number"
                min={5}
                max={1440}
                value={minutes}
                onChange={(event) => setMinutes(event.target.value)}
                className={cn(FIELD_CLASS, 'w-[84px]')}
                aria-label={t('intervalAria')}
              />
              {t('intervalSuffix')}
            </label>
          ) : (
            <label className="inline-flex items-center gap-1.5 text-size-label text-master-ink-muted">
              {t('oncePrefix')}
              <input
                type="datetime-local"
                value={at}
                onChange={(event) => setAt(event.target.value)}
                className={cn(FIELD_CLASS, 'w-[196px]')}
                aria-label={t('onceAria')}
              />
              {t('onceSuffix')}
            </label>
          )}
        </div>
      </div>

      {seed?.isWorkflow ? (
        <p className="text-size-badge leading-4 text-master-ink-subtle">
          {t('workflowNote', { target: initial?.target || t('workflowTargetFallback') })}
        </p>
      ) : (
        <div className="space-y-1">
          <label className="text-size-badge text-master-ink-subtle" htmlFor="schedule-agent">
            {kind === 'always' ? t('agentLabelAlways') : t('agentLabelRemind')}
          </label>
          <input
            id="schedule-agent"
            value={agent}
            onChange={(event) => setAgent(event.target.value)}
            maxLength={120}
            list="master-schedule-agent-options"
            placeholder={t('agentPlaceholder')}
            className={FIELD_CLASS}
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
              aria-label={t('taskAria')}
              placeholder={t('taskPlaceholder')}
              className={cn(FIELD_CLASS, 'resize-none leading-5')}
            />
          ) : null}
          {isEdit && initial?.kind === 'dispatch' ? (
            <p className="text-size-badge leading-4 text-master-ink-subtle">
              {t('dispatchNote', { target: initial.target || t('dispatchTargetFallback') })}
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
          {t('cancel')}
        </TapTarget>
        <Button
          variant="bare"
          type="button"
          onClick={() => void submit()}
          disabled={busy}
          className="h-auto inline-flex items-center gap-1 rounded-md bg-master-gold px-2.5 py-1 text-size-label font-medium text-master-surface hover:opacity-90 disabled:opacity-60"
        >
          {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden /> : null}
          {isEdit ? t('saveEdit') : t('saveCreate')}
        </Button>
      </div>
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
