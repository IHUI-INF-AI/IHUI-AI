// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 全站统一格式化出口（2026-12-11 立）。
 *
 * 背景：页面里散落 69 个各自实现的 fmt/format 函数，同一个金额/百分比在不同页面
 * 显示成不同小数位与分隔符。这里只收「纯展示格式化」，不放业务判断。
 *
 * 约定：
 * - 空值统一走 `empty`（默认破折号），不返回空串，避免表格塌陷。
 * - 金额默认人民币、两位小数、千分位；需要旧样式时显式关掉 group。
 * - 百分比默认输入是 0–1 的比例；后端已给 0–100 的数时传 input: 'percent'。
 * - 所有函数对 NaN / Infinity / 非法日期一视同仁，返回 empty。
 */

import { formatDurationCompactMs } from '@ihui/shared/utils/format-duration'
import { createNumberFormatter } from '@ihui/shared/utils/number-format'
import { padNumber } from '@ihui/shared/utils/pad'

export { createCurrencyFormatter, createNumberFormatter } from '@ihui/shared/utils/number-format'

const DEFAULT_LOCALE = 'zh-CN'
const DEFAULT_EMPTY = '—'

export interface FormatOptions {
  locale?: string
  /** 空值占位，默认破折号 */
  empty?: string
  /** 是否输出千分位，默认 true */
  group?: boolean
}

/** 日期时间选项：`locale: null` 表示沿用运行环境默认语言（浏览器/系统）。 */
export interface DateTimeOptions extends Omit<FormatOptions, 'locale'> {
  locale?: string | null
}

function resolveDateTimeLocale(locale: string | null | undefined): string | undefined {
  return locale === null ? undefined : (locale ?? DEFAULT_LOCALE)
}

function toFiniteNumber(value: unknown): number | null {
  if (typeof value === 'number') return Number.isFinite(value) ? value : null
  if (typeof value === 'string' && value.trim() !== '') {
    const parsed = Number(value)
    return Number.isFinite(parsed) ? parsed : null
  }
  return null
}

function toValidDate(value: unknown): Date | null {
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? null : value
  if (typeof value === 'number' || typeof value === 'string') {
    const date = new Date(value)
    return Number.isNaN(date.getTime()) ? null : date
  }
  return null
}

/** 普通数字：默认最多两位小数、带千分位。 */
export function formatNumber(
  value: unknown,
  options: FormatOptions & { minimumFractionDigits?: number; maximumFractionDigits?: number } = {},
): string {
  const number = toFiniteNumber(value)
  if (number === null) return options.empty ?? DEFAULT_EMPTY
  return createNumberFormatter(options.locale ?? DEFAULT_LOCALE, {
    useGrouping: options.group ?? true,
    minimumFractionDigits: options.minimumFractionDigits ?? 0,
    maximumFractionDigits: options.maximumFractionDigits ?? 2,
  }).format(number)
}

/** 金额：默认人民币两位小数；group:false 可复刻旧的 `¥1234.00` 写法。 */
export function formatMoney(
  value: unknown,
  options: FormatOptions & { currency?: string; digits?: number } = {},
): string {
  const number = toFiniteNumber(value)
  if (number === null) return options.empty ?? DEFAULT_EMPTY
  return createNumberFormatter(options.locale ?? DEFAULT_LOCALE, {
    style: 'currency',
    currency: options.currency ?? 'CNY',
    useGrouping: options.group ?? true,
    minimumFractionDigits: options.digits ?? 2,
    maximumFractionDigits: options.digits ?? 2,
  }).format(number)
}

/** 比例转百分比：0.1234 → 12.3%。 */
export function formatPercent(
  value: unknown,
  options: FormatOptions & { digits?: number; sign?: boolean; input?: 'ratio' | 'percent' } = {},
): string {
  const number = toFiniteNumber(value)
  if (number === null) return options.empty ?? DEFAULT_EMPTY
  const ratio = options.input === 'percent' ? number / 100 : number
  return createNumberFormatter(options.locale ?? DEFAULT_LOCALE, {
    style: 'percent',
    useGrouping: options.group ?? true,
    minimumFractionDigits: options.digits ?? 1,
    maximumFractionDigits: options.digits ?? 1,
    signDisplay: options.sign ? 'always' : 'auto',
  }).format(ratio)
}

/** 已经是百分数的值：95.23 → 95.23%。 */
export function formatPercentValue(
  value: unknown,
  options: FormatOptions & { digits?: number } = {},
): string {
  const number = toFiniteNumber(value)
  if (number === null) return options.empty ?? DEFAULT_EMPTY
  return `${formatNumber(number, {
    ...options,
    minimumFractionDigits: options.digits ?? 2,
    maximumFractionDigits: options.digits ?? 2,
  })}%`
}

/** 字节：1536 → 1.5 MB；space:false 可复刻旧的 `1.5MB` 写法。 */
export function formatBytes(
  value: unknown,
  options: FormatOptions & { digits?: number; space?: boolean } = {},
): string {
  const number = toFiniteNumber(value)
  if (number === null || number < 0) return options.empty ?? DEFAULT_EMPTY
  const units = ['B', 'KB', 'MB', 'GB', 'TB', 'PB']
  if (number === 0) return `0${options.space === false ? '' : ' '}B`
  const index = Math.min(Math.floor(Math.log(Math.abs(number)) / Math.log(1024)), units.length - 1)
  const scaled = number / 1024 ** index
  const text = formatNumber(scaled, {
    ...options,
    minimumFractionDigits: 0,
    maximumFractionDigits: options.digits ?? 1,
  })
  return `${text}${options.space === false ? '' : ' '}${units[index]}`
}

/** 日期时间：默认中文短日期 + 短时间；非法值返回 empty。 */
export function formatDateTime(
  value: unknown,
  options: DateTimeOptions & {
    dateStyle?: 'short' | 'medium' | 'long'
    timeStyle?: 'short' | 'medium' | 'long'
    hour12?: boolean
  } = {},
): string {
  const date = toValidDate(value)
  if (!date) return options.empty ?? DEFAULT_EMPTY
  return new Intl.DateTimeFormat(resolveDateTimeLocale(options.locale), {
    dateStyle: options.dateStyle ?? 'medium',
    timeStyle: options.timeStyle ?? 'short',
    hour12: options.hour12,
  }).format(date)
}

/**
 * 月-日 时:分(两位数字,主控台与会话时间戳口径)。
 * 这是 `MM-DD HH:mm` 这一格的整体唯一实现:此前 master 域四个文件各写一份逐字相同的副本
 * (`timeText` ×3 + `formatSessionTime`),改了精度就会一处变、三处不变。
 */
export function formatMonthDayTime(value: unknown, options: DateTimeFieldsOptions = {}): string {
  return formatDateTimeFields(
    value,
    { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' },
    { ...options, empty: options.empty ?? '' },
  )
}

/** 本地时间转 `datetime-local` 控件值：`YYYY-MM-DDTHH:mm`，空值或非法日期返回空串。 */
export function formatDateTimeLocalInput(value: unknown): string {
  const date = toValidDate(value)
  if (!date) return ''
  return `${date.getFullYear()}-${padNumber(date.getMonth() + 1)}-${padNumber(date.getDate())}T${padNumber(
    date.getHours(),
  )}:${padNumber(date.getMinutes())}`
}

/** 本地短日期 `MM-DD`，空值或非法日期返回 `empty`（默认空串）。 */
export function formatMonthDayDash(value: unknown, options: { empty?: string } = {}): string {
  const date = toValidDate(value)
  if (!date) return options.empty ?? ''
  return `${padNumber(date.getMonth() + 1)}-${padNumber(date.getDate())}`
}

/** 本地月日时分 `MM-DD HH:mm`（横线分隔），空值或非法日期返回 `empty`（默认空串）。 */
export function formatMonthDayTimeDash(value: unknown, options: { empty?: string } = {}): string {
  const date = toValidDate(value)
  if (!date) return options.empty ?? ''
  return `${padNumber(date.getMonth() + 1)}-${padNumber(date.getDate())} ${padNumber(
    date.getHours(),
  )}:${padNumber(date.getMinutes())}`
}

let clockFormatter: Intl.DateTimeFormat | null = null

/** 本地时分 `HH:mm`（zh-CN，带复用格式器，供画布/消息时钟高频调用）。 */
export function formatClockTime(value: unknown, options: { empty?: string } = {}): string {
  const date = toValidDate(value)
  if (!date) return options.empty ?? ''
  clockFormatter ??= new Intl.DateTimeFormat(DEFAULT_LOCALE, { hour: '2-digit', minute: '2-digit' })
  return clockFormatter.format(date)
}

/** 仅日期。 */
export function formatDate(
  value: unknown,
  options: FormatOptions & { dateStyle?: 'short' | 'medium' | 'long' } = {},
): string {
  const date = toValidDate(value)
  if (!date) return options.empty ?? DEFAULT_EMPTY
  return new Intl.DateTimeFormat(options.locale ?? DEFAULT_LOCALE, {
    dateStyle: options.dateStyle ?? 'medium',
  }).format(date)
}

export interface DateTimeFieldsOptions extends DateTimeOptions {
  timeZone?: string
  hour12?: boolean
}

export type DateTimeFields = Pick<
  Intl.DateTimeFormatOptions,
  'year' | 'month' | 'day' | 'hour' | 'minute' | 'second' | 'weekday'
>

/**
 * 按指定字段输出本地日期时间（全站统一 Intl 入口）。
 *
 * 页面里曾散落大量各自 `new Intl.DateTimeFormat('zh-CN', {...}).format(...)` 的副本，
 * 重复的字段组合稍有改动就各页漂移。这里统一负责非法日期判定、locale/timeZone/hour12 透传；
 * 调用方只声明需要哪些字段与空值占位。
 */
export function formatDateTimeFields(
  value: unknown,
  fields: DateTimeFields,
  options: DateTimeFieldsOptions = {},
): string {
  const date = toValidDate(value)
  if (!date) return options.empty ?? DEFAULT_EMPTY
  return new Intl.DateTimeFormat(resolveDateTimeLocale(options.locale), {
    ...fields,
    ...(options.timeZone ? { timeZone: options.timeZone } : {}),
    ...(options.hour12 !== undefined ? { hour12: options.hour12 } : {}),
  }).format(date)
}

/**
 * 完整日期时间（年月日时分秒），跟随调用方指定的 locale（`null` 为运行环境默认语言）。
 * 用于记录时间、版本时间、导出时间等需要看到秒的展示位；空值或非法日期返回 `empty`（默认空串）。
 */
export function formatDateTimeWithSeconds(
  value: unknown,
  options: DateTimeFieldsOptions = {},
): string {
  return formatDateTimeFields(
    value,
    {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    },
    { empty: '', ...options },
  )
}

/**
 * 跟随 locale 的默认数值日期(`2026/12/15` 这一格),无效值回 `-`。
 *
 * 与 `formatDate` 的区别:`formatDate` 走 `dateStyle: 'medium'`(输出"2026年12月15日"),
 * 本函数不指定 dateStyle —— 这一格是"文章发布时间 / 协议生效日期"用的紧凑形态。
 * 此前 articles/hot、articles/[id]、comments、AgreementDialog 四个文件各写一份逐字相同的副本。
 */
/** 用指定 Intl 选项格式化日期；空值/无效日期回退为空串(默认 '-')。 */
export function formatIntlDate(
  value: unknown,
  locale: string | undefined,
  options: Intl.DateTimeFormatOptions,
  empty = '-',
): string {
  const date = value === null || value === undefined || value === '' ? null : toValidDate(value)
  if (!date) return empty
  return new Intl.DateTimeFormat(locale, options).format(date)
}

/** 常见日期预设：年-月-日（跟随 locale，无效值回 '-'）。 */
export function formatDateYmd(value: unknown, locale?: string): string {
  return formatIntlDate(value, locale, { year: 'numeric', month: '2-digit', day: '2-digit' })
}

/** 常见日期预设：年-月-日 时:分（跟随 locale，无效值回 '-'）。 */
export function formatDateTimeYmdHm(value: unknown, locale?: string): string {
  return formatIntlDate(value, locale, {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  })
}

/** 常见日期预设：月-日 时:分（跟随 locale，无效值回 '-'）。 */
export function formatMonthDayHm(value: unknown, locale?: string): string {
  return formatIntlDate(value, locale, {
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  })
}

export function formatLocaleDate(value: unknown, options: { locale?: string } = {}): string {
  const date = toValidDate(value)
  if (!date) return '-'
  return new Intl.DateTimeFormat(options.locale).format(date)
}

/** 相对时间：3 分钟前 / 2 天后。 */
export function formatRelativeTime(
  value: unknown,
  options: FormatOptions & { now?: Date | number } = {},
): string {
  const date = toValidDate(value)
  if (!date) return options.empty ?? DEFAULT_EMPTY
  const now = toValidDate(options.now ?? Date.now()) ?? new Date()
  const diffSeconds = Math.round((date.getTime() - now.getTime()) / 1000)
  const formatter = new Intl.RelativeTimeFormat(options.locale ?? DEFAULT_LOCALE, {
    numeric: 'auto',
  })
  const thresholds: Array<[Intl.RelativeTimeFormatUnit, number]> = [
    ['year', 60 * 60 * 24 * 365],
    ['month', 60 * 60 * 24 * 30],
    ['week', 60 * 60 * 24 * 7],
    ['day', 60 * 60 * 24],
    ['hour', 60 * 60],
    ['minute', 60],
    ['second', 1],
  ]
  for (const [unit, seconds] of thresholds) {
    if (Math.abs(diffSeconds) >= seconds || unit === 'second') {
      return formatter.format(Math.round(diffSeconds / seconds), unit)
    }
  }
  return formatter.format(0, 'second')
}

export type RelativeTimeUnit = 'second' | 'minute' | 'hour' | 'day'

export interface RelativeTimeParts {
  /** 是否已落在「刚刚」阈值内（含未来时间） */
  justNow: boolean
  /** 仅在 justNow 为 false 时有效：过去多少个 unit */
  value: number
  unit: RelativeTimeUnit
}

/**
 * 相对时间拆解（秒/分/时/天四档，全站唯一计算源）。
 *
 * 各页面需要不同措辞或 i18n 文案时，只负责把拆解结果组装成文案，
 * 不再各自复制一套阈值判断——避免「10 秒」「60 秒」「30 天」在不同页面悄悄漂移。
 */
export function getRelativeTimeParts(
  value: unknown,
  options: { now?: Date | number; justNowMs?: number } = {},
): RelativeTimeParts | null {
  const date = toValidDate(value)
  if (!date) return null
  const now = toValidDate(options.now ?? Date.now())
  if (!now) return null
  const diff = now.getTime() - date.getTime()
  const justNowMs = options.justNowMs ?? 10_000
  if (diff < justNowMs) return { justNow: true, value: 0, unit: 'second' }
  if (diff < 60_000) {
    return { justNow: false, value: Math.max(1, Math.floor(diff / 1000)), unit: 'second' }
  }
  if (diff < 3_600_000) {
    return { justNow: false, value: Math.floor(diff / 60_000), unit: 'minute' }
  }
  if (diff < 86_400_000) {
    return { justNow: false, value: Math.floor(diff / 3_600_000), unit: 'hour' }
  }
  return { justNow: false, value: Math.floor(diff / 86_400_000), unit: 'day' }
}

/**
 * 紧凑相对时间：只到「分钟 / 小时 / 天」三档，用于会话列表和画布版本。
 * 传入 maxAgeDays 时，超过该天数的旧记录返回 empty（默认空串）。
 */
export function formatRelativeTimeCompact(
  value: unknown,
  options: FormatOptions & { now?: Date | number; maxAgeDays?: number } = {},
): string {
  const date = toValidDate(value)
  if (!date) return options.empty ?? ''
  const now = toValidDate(options.now ?? Date.now())
  if (!now) return options.empty ?? ''
  const diffMinutes = Math.round((now.getTime() - date.getTime()) / 60_000)
  if (options.maxAgeDays !== undefined && diffMinutes > options.maxAgeDays * 24 * 60) {
    return options.empty ?? ''
  }
  const formatter = new Intl.RelativeTimeFormat(options.locale ?? DEFAULT_LOCALE, {
    numeric: 'auto',
  })
  if (Math.abs(diffMinutes) < 60) return formatter.format(-diffMinutes, 'minute')
  if (Math.abs(diffMinutes) < 60 * 24)
    return formatter.format(-Math.round(diffMinutes / 60), 'hour')
  return formatter.format(-Math.round(diffMinutes / (60 * 24)), 'day')
}

/**
 * 毫秒时长（紧凑、无空格）：`850ms` / `1.2s` / `3m5s`。
 *
 * 立因（2026-12-15）：`ai/progress-sections/foldable-section` 导出过一份、`ai/agent-progress-panel`
 * 与 `ai/AgentTraceViewer` 各自又抄过一份私有实现（门只扫 export，私有副本扫不到）。
 * 三处只有「undefined 回空串」「<1s 取整」这些细节不同，展示口径本是同一个。
 *
 * 与 `@ihui/shared/utils` 的 `formatDuration(sec)` 区分：**那个收「秒」、输出 `HH:MM:SS`**
 * （直播计时口径），本函数收「毫秒」、输出紧凑人读串。传错单位会差 1000 倍。
 */
export function formatMs(ms?: number | null): string {
  if (ms === undefined || ms === null || !Number.isFinite(ms) || ms < 0) return ''
  if (ms < 1000) return `${Math.round(ms)}ms`
  if (ms < 60_000) return `${(ms / 1000).toFixed(1)}s`
  const min = Math.floor(ms / 60_000)
  const sec = Math.floor((ms % 60_000) / 1000)
  return `${min}m${sec}s`
}

/**
 * 毫秒时长（ms / s / min 三档）：发布分析与自媒体自动化统计共用的紧凑口径。
 * 超过 1 分钟按 `1.5min` 展示，与 `formatMs` 的 `1m30s` 区分，保持原页面读数不变。
 */
export function formatDurationMinute(ms: number): string {
  return formatDurationCompactMs(ms, { includeMinutes: true })
}

/**
 * 剩余秒数转可读文本（下载预计剩余时间）：小于 1 分钟按秒，否则按分/时。
 */
export function formatDurationShort(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds <= 0) return '0s'
  const total = Math.round(seconds)
  if (total < 60) return `${total}s`
  const minutes = Math.floor(total / 60)
  if (minutes < 60) return `${minutes}m ${total % 60}s`
  const hours = Math.floor(minutes / 60)
  return `${hours}h ${minutes % 60}m`
}

/**
 * 中文日期时间(年/月/日 时:分)；空值或非法值回退为空或调用方给定占位。
 */
export function formatZhDateTime(value: unknown, options: { empty?: string } = {}): string {
  return formatDateTimeFields(
    value,
    { year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' },
    { locale: 'zh-CN', empty: options.empty ?? '' },
  )
}

/** 中文日期时间；空值或非法值原样返回输入(无输入回空串)。 */
export function formatZhDateTimeOrRaw(value: unknown): string {
  const fallback = typeof value === 'string' ? value : ''
  return formatZhDateTime(value, { empty: fallback })
}

/** 中文月日时分(月/日不补零，24 小时制)；空值或非法值回 empty(默认空串)。 */
export function formatZhMonthDayTime(value: unknown, options: { empty?: string } = {}): string {
  return formatDateTimeFields(
    value,
    { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' },
    { locale: 'zh-CN', hour12: false, empty: options.empty ?? '' },
  )
}

/** 运行环境默认语言的两位年月日时分；空值或非法值原样返回输入(无输入回空串)。 */
export function formatShortLocaleDateTimeOrRaw(value: unknown): string {
  const fallback = typeof value === 'string' ? value : ''
  return formatDateTimeFields(
    value,
    { year: '2-digit', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' },
    { locale: null, empty: fallback },
  )
}

/** 中文完整日期时间(含秒，24 小时制)；空值回 empty(默认空串)，非空非法值原样返回。 */
export function formatZhDateTimeSecondsOrRaw(
  value: unknown,
  options: { empty?: string } = {},
): string {
  if (value === null || value === undefined || value === '') return options.empty ?? ''
  const fallback = typeof value === 'string' ? value : ''
  return formatDateTimeWithSeconds(value, { locale: 'zh-CN', hour12: false, empty: fallback })
}

/** 跟随运行环境默认语言的完整日期时间(含秒)；空值回 empty(默认空串)，非空非法值原样返回。 */
export function formatLocaleDateTimeSecondsOrRaw(
  value: unknown,
  options: { empty?: string } = {},
): string {
  if (value === null || value === undefined || value === '') return options.empty ?? ''
  const fallback = typeof value === 'string' ? value : ''
  return formatDateTimeWithSeconds(value, { locale: null, empty: fallback })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/** 命中率展示:入参为命中数与未命中数,0 总量显示占位符,否则保留一位小数百分比。 */
export function formatHitRate(hits: number, misses: number, empty = '—'): string {
  const total = hits + misses
  return total === 0 ? empty : `${((hits / total) * 100).toFixed(1)}%`
}
