// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

/**
 * 自定义自动化（/workflows 数据库工作流）定时配置解析与到期判定。
 *
 * 支持四类 triggerConfig（按以下顺序识别）：
 *  1. 固定间隔：{ intervalMinutes: 30 }（兼容 everyMinutes / minutes）
 *  2. 五段 cron：{ cron: "0 9 * * 1-5" }（兼容 expression；* / 单值 / 逗号 / 区间 / 步长）
 *  3. 每日或每周定点：{ hour: 9, minute: 0, dayOfWeek?: 1 }（兼容 time: "09:00"）
 *  4. 一次性时间点：{ at: "2026-12-31T10:00:00+08:00" }（兼容 runAt / run_at）
 *
 * 未匹配的 triggerConfig 一律不触发，避免计划配置为空时每个轮询周期重复执行。
 */
const CRON_MINUTE = 0
const CRON_HOUR = 1
const CRON_DOM = 2
const CRON_MONTH = 3
const CRON_DOW = 4

interface CronField {
  wildcard: boolean
  values: Set<number>
}

interface ParsedCron {
  fields: CronField[]
}

export type ParsedScheduleConfig =
  | { kind: 'interval'; minutes: number }
  | { kind: 'cron'; cron: ParsedCron }
  | { kind: 'calendar'; hour: number; minute: number; dayOfWeek?: number }
  | { kind: 'once'; at: Date }

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function positiveNumber(value: unknown, min: number, max: number): number | null {
  if (value === null || value === undefined || value === '') return null
  const num = typeof value === 'number' ? value : Number(value)
  if (!Number.isFinite(num)) return null
  const floored = Math.floor(num)
  if (floored < min || floored > max) return null
  return floored
}

function parseCronField(raw: string, min: number, max: number, isDow: boolean): CronField | null {
  const values = new Set<number>()
  let wildcard = false
  for (const part of raw.split(',')) {
    const token = part.trim()
    if (!token) return null
    let rangePart = token
    let step = 1
    const slash = token.indexOf('/')
    if (slash >= 0) {
      rangePart = token.slice(0, slash)
      const stepNum = positiveNumber(token.slice(slash + 1), 1, max - min + 1)
      if (stepNum === null) return null
      step = stepNum
    }
    let start: number
    let end: number
    if (rangePart === '*') {
      start = min
      end = max
      if (step === 1) wildcard = true
    } else if (rangePart.includes('-')) {
      const [a, b, ...rest] = rangePart.split('-')
      if (rest.length > 0) return null
      const from = positiveNumber(a, min, max)
      const to = positiveNumber(b, min, max)
      if (from === null || to === null || from > to) return null
      start = from
      end = to
    } else {
      const single = positiveNumber(rangePart, min, max)
      if (single === null) return null
      start = single
      end = single
    }
    for (let v = start; v <= end; v += step) {
      if (isDow && v === 7) values.add(0)
      else values.add(v)
    }
  }
  if (values.size === 0) return null
  return { wildcard, values }
}

function parseCron(expression: string): ParsedCron | null {
  const parts = expression.trim().split(/\s+/)
  if (parts.length !== 5) return null
  const minute = parseCronField(parts[CRON_MINUTE]!, 0, 59, false)
  const hour = parseCronField(parts[CRON_HOUR]!, 0, 23, false)
  const dom = parseCronField(parts[CRON_DOM]!, 1, 31, false)
  const month = parseCronField(parts[CRON_MONTH]!, 1, 12, false)
  const dow = parseCronField(parts[CRON_DOW]!, 0, 7, true)
  if (!minute || !hour || !dom || !month || !dow) return null
  return { fields: [minute, hour, dom, month, dow] }
}

function parseCalendarTime(config: Record<string, unknown>): {
  hour: number
  minute: number
  dayOfWeek?: number
} | null {
  let hour: number | null = null
  let minute = 0
  if (config.hour !== undefined && config.hour !== null && config.hour !== '') {
    hour = positiveNumber(config.hour, 0, 23)
    if (hour === null) return null
    if (config.minute !== undefined && config.minute !== null && config.minute !== '') {
      minute = positiveNumber(config.minute, 0, 59) ?? -1
      if (minute < 0) return null
    }
  } else if (typeof config.time === 'string') {
    const match = /^(\d{1,2}):(\d{2})$/.exec(config.time.trim())
    if (!match) return null
    hour = positiveNumber(match[1], 0, 23)
    const parsedMinute = positiveNumber(match[2], 0, 59)
    if (hour === null || parsedMinute === null) return null
    minute = parsedMinute
  }
  if (hour === null) return null

  let dayOfWeek: number | undefined
  const rawDow = config.dayOfWeek ?? config.day_of_week
  if (rawDow !== undefined && rawDow !== null && rawDow !== '' && rawDow !== '*') {
    const dow = positiveNumber(rawDow, 0, 7)
    if (dow === null) return null
    dayOfWeek = dow === 7 ? 0 : dow
  }
  return { hour, minute, dayOfWeek }
}

export function parseScheduleConfig(triggerConfig: unknown): ParsedScheduleConfig | null {
  if (!isRecord(triggerConfig)) return null

  const intervalRaw =
    triggerConfig.intervalMinutes ?? triggerConfig.everyMinutes ?? triggerConfig.minutes
  if (intervalRaw !== undefined && intervalRaw !== null && intervalRaw !== '') {
    const minutes = positiveNumber(intervalRaw, 1, 60 * 24 * 31)
    return minutes === null ? null : { kind: 'interval', minutes }
  }

  const cronRaw = triggerConfig.cron ?? triggerConfig.expression
  if (typeof cronRaw === 'string' && cronRaw.trim() !== '') {
    const cron = parseCron(cronRaw)
    return cron ? { kind: 'cron', cron } : null
  }

  const onceRaw = triggerConfig.at ?? triggerConfig.runAt ?? triggerConfig.run_at
  if (onceRaw !== undefined && onceRaw !== null && onceRaw !== '') {
    const at = onceRaw instanceof Date ? onceRaw : new Date(String(onceRaw))
    return Number.isNaN(at.getTime()) ? null : { kind: 'once', at }
  }

  const calendar = parseCalendarTime(triggerConfig)
  return calendar ? { kind: 'calendar', ...calendar } : null
}

function cronMatches(cron: ParsedCron, now: Date): boolean {
  const [minute, hour, dom, month, dow] = cron.fields as [
    CronField,
    CronField,
    CronField,
    CronField,
    CronField,
  ]
  if (!minute.values.has(now.getMinutes())) return false
  if (!hour.values.has(now.getHours())) return false
  if (!month.values.has(now.getMonth() + 1)) return false
  const domMatch = dom.values.has(now.getDate())
  const dowMatch = dow.values.has(now.getDay())
  if (!dom.wildcard && !dow.wildcard) return domMatch || dowMatch
  return domMatch && dowMatch
}

function startOfMinute(now: Date): Date {
  const result = new Date(now.getTime())
  result.setSeconds(0, 0)
  return result
}

/** 判断某条定时自动化在当前时刻是否应当触发；同一分钟/同一间隔内只触发一次。 */
export function isScheduleDue(triggerConfig: unknown, now: Date, lastRunAt: Date | null): boolean {
  const parsed = parseScheduleConfig(triggerConfig)
  if (!parsed) return false
  if (parsed.kind === 'interval') {
    if (!lastRunAt) return true
    return now.getTime() - lastRunAt.getTime() >= parsed.minutes * 60_000
  }
  if (parsed.kind === 'once') {
    return !lastRunAt && now.getTime() >= parsed.at.getTime()
  }
  if (parsed.kind === 'calendar') {
    if (now.getHours() !== parsed.hour || now.getMinutes() !== parsed.minute) return false
    if (parsed.dayOfWeek !== undefined && now.getDay() !== parsed.dayOfWeek) return false
  } else if (!cronMatches(parsed.cron, now)) {
    return false
  }
  if (!lastRunAt) return true
  return lastRunAt.getTime() < startOfMinute(now).getTime()
}

/** 供日志/界面显示调度规则的可读文本；仅供诊断，不参与判定。 */
export function describeScheduleConfig(triggerConfig: unknown): string {
  const parsed = parseScheduleConfig(triggerConfig)
  if (!parsed) return '未识别的定时规则'
  if (parsed.kind === 'interval') return `每 ${parsed.minutes} 分钟`
  if (parsed.kind === 'once') return `单次执行于 ${parsed.at.toLocaleString('zh-CN')}`
  if (parsed.kind === 'calendar') {
    const hh = String(parsed.hour).padStart(2, '0')
    const mm = String(parsed.minute).padStart(2, '0')
    if (parsed.dayOfWeek !== undefined) return `每周 ${parsed.dayOfWeek} 的 ${hh}:${mm}`
    return `每天 ${hh}:${mm}`
  }
  const raw = isRecord(triggerConfig) ? (triggerConfig.cron ?? triggerConfig.expression) : ''
  return `定时规则 ${String(raw ?? '')}`.trim()
}
