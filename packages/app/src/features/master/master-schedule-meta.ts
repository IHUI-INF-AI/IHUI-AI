// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
/**
 * 「AI 总管 · 定时任务」共享屏的数据形状与纯函数（2026-12-16 立）。
 *
 * 契约与 Web `MasterScheduleDialog` / `MasterScheduleComposer` 同一条：
 * 字段逐字对齐 `/api/master/schedule` 的返回，触发规则翻人话、排序、表单回填与
 * 提交载荷都在这里算完 —— 屏与宿主都不再写第二套判据。
 */
// 7×24 常驻节奏（后端 everyMinutes 最小值）：与 Web / shared 同一份常驻口径，2026-12-17 立。
import { padNumber } from '@ihui/shared/utils/pad'
import { ALWAYS_ON_INTERVAL_MINUTES, firstTriggerConfigValue } from '@ihui/shared/master'
import type { TFunction } from '../../types'
import { resolveMasterT } from './master-i18n'

export type MasterScheduleKind = 'remind' | 'dispatch'

export interface MasterScheduleItem {
  taskId: string
  kind: MasterScheduleKind
  mode?: string | null
  target: string | null
  title: string | null
  text: string
  triggerType: string
  triggerConfig: Record<string, unknown>
  nextRunAt: string | null
  createdAt: string
  enabled: boolean
  lastRunAt?: string | null
  lastStatus?: 'ok' | 'error' | null
  lastError?: string | null
  lastResult?: string | null
}

/** 提交给 POST / PATCH `/api/master/schedule` 的载荷（字段名与后端 Pydantic 模型逐字一致）。 */
export interface MasterSchedulePayload {
  text?: string
  title?: string
  dailyAt?: string
  everyMinutes?: number
  at?: string
  dispatchTo?: string
  task?: string
  /** 7×24 常驻开工：建完立刻跑第一轮（仅新建时带）。 */
  startNow?: boolean
}

export type MasterScheduleTriggerKind = 'always' | 'daily' | 'interval' | 'once'

export interface MasterScheduleDraft {
  text: string
  kind: MasterScheduleTriggerKind
  /** HH:mm */
  dailyAt: string
  /** 分钟数（字符串，表单原样） */
  minutes: string
  /** 本机时间 YYYY-MM-DD HH:mm */
  at: string
  /** 指派给哪个智能体（留空 = 纯提醒） */
  agent: string
  /** 多智能体工作流条目的编辑只改时间与文案，不重填执行编排 */
  isWorkflow: boolean
}

/** 把调度器的 trigger 翻成人话；认不出的原始形态不硬编。 */
export function scheduleTriggerText(
  item: Pick<MasterScheduleItem, 'triggerType' | 'triggerConfig'>,
  t?: TFunction,
): string {
  const tt = resolveMasterT(t)
  const config = item.triggerConfig ?? {}
  if (item.triggerType === 'cron') {
    const hour = String(config.hour ?? '*')
    const minute = String(config.minute ?? '0').padStart(2, '0')
    const dayOfWeek = config.day_of_week
    if (dayOfWeek !== undefined && dayOfWeek !== '*') {
      const index = Number(dayOfWeek)
      const day =
        Number.isInteger(index) && index >= 0 && index <= 6
          ? tt(`master.schedule.weekday.${index}`)
          : tt('master.schedule.weekday.other', { day: String(dayOfWeek) })
      return tt('master.schedule.triggerText.weekdayAt', { day, hour, minute })
    }
    return tt('master.schedule.triggerText.daily', { hour, minute })
  }
  if (item.triggerType === 'interval') {
    const minutes = Number(config.minutes ?? 0)
    if (minutes === ALWAYS_ON_INTERVAL_MINUTES) {
      return tt('master.schedule.triggerText.always', { minutes: ALWAYS_ON_INTERVAL_MINUTES })
    }
    if (minutes >= 60 && minutes % 60 === 0) {
      return tt('master.schedule.triggerText.hours', { hours: minutes / 60 })
    }
    return minutes > 0
      ? tt('master.schedule.triggerText.minutes', { minutes })
      : tt('master.schedule.triggerText.fixedInterval')
  }
  if (item.triggerType === 'date') {
    const raw = String(config.run_date ?? '')
    return tt('master.schedule.triggerText.once', {
      time: scheduleTimeText(raw) || tt('master.schedule.timeTbd'),
    })
  }
  return item.triggerType || tt('master.schedule.triggerText.unknown')
}

/** ISO 时刻 → 本地 `MM-DD HH:mm`；解析不了返回空串，不显示 Invalid Date。 */
export function scheduleTimeText(value?: string | null): string {
  if (!value) return ''
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  return `${padNumber(date.getMonth() + 1)}-${padNumber(date.getDate())} ${padNumber(date.getHours())}:${padNumber(date.getMinutes())}`
}

/** 列表排序：下次先响的在前；没有下次的（一次性已过 / 停用）按建得晚的在前（口径同 Web）。 */
export function sortScheduleItems(items: MasterScheduleItem[]): MasterScheduleItem[] {
  return [...items].sort((a, b) => {
    const timeA = a.nextRunAt ? new Date(a.nextRunAt).getTime() : Number.POSITIVE_INFINITY
    const timeB = b.nextRunAt ? new Date(b.nextRunAt).getTime() : Number.POSITIVE_INFINITY
    const safeA = Number.isNaN(timeA) ? Number.POSITIVE_INFINITY : timeA
    const safeB = Number.isNaN(timeB) ? Number.POSITIVE_INFINITY : timeB
    if (safeA !== safeB) return safeA - safeB
    const createdA = Date.parse(a.createdAt || '') || 0
    const createdB = Date.parse(b.createdAt || '') || 0
    return createdB - createdA
  })
}

export function scheduleKindLabel(kind: MasterScheduleKind, t?: TFunction): string {
  return resolveMasterT(t)(kind === 'dispatch' ? 'master.schedule.kind.dispatch' : 'master.schedule.kind.remind')
}

/** 卡片主文案：标题优先，其次内容，再退到派活目标。 */
export function scheduleTitle(
  item: Pick<MasterScheduleItem, 'title' | 'text' | 'target'>,
  t?: TFunction,
): string {
  return (item.title || item.text || item.target || resolveMasterT(t)('master.schedule.untitled')).trim()
}

/** 把上游 detail.code 翻成能让用户动手的下一步（与 Web 同一张表）。 */
export function describeScheduleError(
  code: string | undefined,
  fallback?: string,
  t?: TFunction,
): string {
  const tt = resolveMasterT(t)
  switch (code) {
    case 'SCHEDULE_QUOTA_REACHED':
      return tt('master.schedule.error.quota')
    case 'SCHEDULER_UNAVAILABLE':
      return tt('master.schedule.error.schedulerUnavailable')
    case 'SCHEDULE_MODE_CONFLICT':
      return tt('master.schedule.error.modeConflict')
    case 'SCHEDULE_TIME_REQUIRED':
      return tt('master.schedule.error.timeRequired')
    case 'SCHEDULE_TIME_INVALID':
      return tt('master.schedule.error.timeInvalid')
    case 'SCHEDULE_LOGIN_REQUIRED':
      return tt('master.schedule.error.loginRequired')
  }
  return fallback?.trim() || tt('master.schedule.error.fallback')
}

/** ISO 时刻 → 表单认的本机 `YYYY-MM-DD HH:mm`。 */
export function toLocalInput(iso: string): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ''
  return `${date.getFullYear()}-${padNumber(date.getMonth() + 1)}-${padNumber(date.getDate())} ${padNumber(date.getHours())}:${padNumber(date.getMinutes())}`
}

/** 解析表单里的本机时间 `YYYY-MM-DD HH:mm`（容忍 `/` 分隔与 `T` 分隔）。 */
function parseLocalDateTime(value: string): Date | null {
  const trimmed = value.trim().replace(/\//g, '-').replace('T', ' ')
  const match = /^(\d{4})-(\d{1,2})-(\d{1,2})\s+(\d{1,2}):(\d{2})$/.exec(trimmed)
  if (!match) return null
  const year = Number(match[1])
  const month = Number(match[2])
  const day = Number(match[3])
  const hour = Number(match[4])
  const minute = Number(match[5])
  if (month < 1 || month > 12 || day < 1 || day > 31 || hour > 23 || minute > 59) return null
  const date = new Date(year, month - 1, day, hour, minute, 0, 0)
  if (
    date.getFullYear() !== year ||
    date.getMonth() !== month - 1 ||
    date.getDate() !== day ||
    date.getHours() !== hour ||
    date.getMinutes() !== minute
  ) {
    return null
  }
  return date
}

/** 把一条现有任务还原成表单初值（改一条时要看得见原来是什么）。 */
export function scheduleDraftOf(item: MasterScheduleItem): MasterScheduleDraft {
  const config = item.triggerConfig ?? {}
  const triggerType = String(item.triggerType ?? '')
  let kind: MasterScheduleTriggerKind = 'daily'
  let dailyAt = '09:00'
  let minutes = '60'
  let at = ''
  if (triggerType === 'interval') {
    const currentMinutes = Number(
      firstTriggerConfigValue(config, 'minutes', 'everyMinutes', 'interval', 'seconds') || 60,
    )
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
      'run_date',
    )
    at = iso ? toLocalInput(iso) : ''
  } else {
    const hour = Number(firstTriggerConfigValue(config, 'hour') || 9)
    const minute = Number(firstTriggerConfigValue(config, 'minute') || 0)
    if (Number.isFinite(hour) && Number.isFinite(minute)) {
      dailyAt = `${padNumber(hour)}:${padNumber(minute)}`
    }
  }
  const isWorkflow = Boolean(item.kind === 'dispatch' && item.mode)
  return {
    text: item.text ?? '',
    kind,
    dailyAt,
    minutes,
    at,
    agent: !isWorkflow && item.kind === 'dispatch' ? (item.target ?? '') : '',
    isWorkflow,
  }
}

export function emptyScheduleDraft(): MasterScheduleDraft {
  return {
    text: '',
    kind: 'daily',
    dailyAt: '09:00',
    minutes: '60',
    at: '',
    agent: '',
    isWorkflow: false,
  }
}

type SchedulePayloadResult =
  { ok: true; payload: MasterSchedulePayload } | { ok: false; error: string }

/** 表单 → 提交载荷。只做「必填项没填就别发请求」，语义校验仍归后端工具层。 */
export function buildSchedulePayload(
  draft: MasterScheduleDraft,
  initial?: MasterScheduleItem | null,
  t?: TFunction,
): SchedulePayloadResult {
  const tt = resolveMasterT(t)
  const isEdit = Boolean(initial)
  const text = draft.text.trim()
  if (!text && !isEdit) return { ok: false, error: tt('master.schedule.error.needText') }
  const payload: MasterSchedulePayload = {}
  if (text) payload.text = text

  if (draft.kind === 'always') {
    if (!draft.isWorkflow && !draft.agent.trim()) {
      return { ok: false, error: tt('master.schedule.error.needAgent') }
    }
    payload.everyMinutes = ALWAYS_ON_INTERVAL_MINUTES
    if (!isEdit) payload.startNow = true
  } else if (draft.kind === 'daily') {
    const match = /^(\d{1,2}):(\d{2})$/.exec(draft.dailyAt.trim())
    if (!match) return { ok: false, error: tt('master.schedule.error.dailyFormat') }
    const hour = Number(match[1])
    const minute = Number(match[2])
    if (hour > 23 || minute > 59) return { ok: false, error: tt('master.schedule.error.dailyFormat') }
    payload.dailyAt = `${padNumber(hour)}:${padNumber(minute)}`
  } else if (draft.kind === 'interval') {
    const value = Number(draft.minutes)
    if (!Number.isFinite(value) || value < 5 || value > 1440) {
      return { ok: false, error: tt('master.schedule.error.intervalRange') }
    }
    payload.everyMinutes = Math.round(value)
  } else {
    if (!draft.at.trim()) return { ok: false, error: tt('master.schedule.error.needAt') }
    const parsed = parseLocalDateTime(draft.at)
    if (!parsed) return { ok: false, error: tt('master.schedule.error.atInvalid') }
    payload.at = parsed.toISOString()
  }

  const targetAgent = draft.agent.trim()
  if (draft.isWorkflow) {
    // 工作流条目的编排留在原处：这一层不动 dispatchTo / task / mode。
  } else if (targetAgent) {
    payload.dispatchTo = targetAgent
    payload.task = text || initial?.text || ''
  } else if (isEdit && initial?.kind === 'dispatch') {
    // 原本是派活，智能体名被清空 = 明确改回「只提醒我」。
    payload.dispatchTo = ''
  }
  return { ok: true, payload }
}