// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/** 常用日期时间展示档位；全站页面统一经 createDateFormatter 取 Intl.DateTimeFormat。 */
export type DateFormatterPreset =
  | 'yearMonthDayTime'
  | 'yearMonthDayTimeSeconds'
  | 'yearMonthDay'
  | 'monthDayTime'
  | 'monthDayTimeSeconds'
  | 'monthDay'
  | 'longDate'
  | 'shortDateTime'
  | 'mediumDateTime'
  | 'monthShortDay'
  | 'yearMonthShortDay'
  | 'monthLongDayTime'
  | 'yearMonthLongDayTime'
  | 'default'
  | 'hourMinute'
  | 'hourMinute24'
  | 'hourMinuteSecond'
  | 'hourMinuteSecond24'
  | 'monthNumericDay'
  | 'monthNumericDayTime'
  | 'monthNumericDayTime24'
  | 'monthDayTime24'
  | 'monthDayTimeSeconds24'
  | 'shortYearMonthDayTime'
  | 'yearMonthDayTime24'
  | 'yearMonthDayTimeSeconds24'
  | 'yearMonth'
  | 'monthLongDay'
  | 'monthLongDayWeekdayLong'
  | 'monthLongDayWeekdayShort'
  | 'monthLongDayTime24'
  | 'yearMonthLongDayTime24'
  | 'monthDayHour24'
  | 'monthDayWeekdayShortTime'
  | 'dateStyleMedium'
  | 'shortDateMediumTime'

const DATE_FORMATTER_PRESETS: Record<DateFormatterPreset, Intl.DateTimeFormatOptions> = {
  yearMonthDayTime: {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  },
  yearMonthDayTimeSeconds: {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  },
  yearMonthDay: { year: 'numeric', month: '2-digit', day: '2-digit' },
  monthDayTime: { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' },
  monthDayTimeSeconds: {
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  },
  monthDay: { month: '2-digit', day: '2-digit' },
  longDate: { year: 'numeric', month: 'long', day: 'numeric' },
  shortDateTime: { dateStyle: 'short', timeStyle: 'short' },
  mediumDateTime: { dateStyle: 'medium', timeStyle: 'short' },
  monthShortDay: { month: 'short', day: 'numeric' },
  yearMonthShortDay: { year: 'numeric', month: 'short', day: 'numeric' },
  monthLongDayTime: { month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit' },
  yearMonthLongDayTime: {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  },
  default: {},
  hourMinute: { hour: '2-digit', minute: '2-digit' },
  hourMinute24: { hour: '2-digit', minute: '2-digit', hour12: false },
  hourMinuteSecond: { hour: '2-digit', minute: '2-digit', second: '2-digit' },
  hourMinuteSecond24: { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false },
  monthNumericDay: { month: 'numeric', day: 'numeric' },
  monthNumericDayTime: { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' },
  monthNumericDayTime24: {
    month: 'numeric',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  },
  monthDayTime24: {
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  },
  monthDayTimeSeconds24: {
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  },
  shortYearMonthDayTime: {
    year: '2-digit',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  },
  yearMonthDayTime24: {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  },
  yearMonthDayTimeSeconds24: {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  },
  yearMonth: { year: 'numeric', month: '2-digit' },
  monthLongDay: { month: 'long', day: 'numeric' },
  monthLongDayWeekdayLong: { month: 'long', day: 'numeric', weekday: 'long' },
  monthLongDayWeekdayShort: { month: 'long', day: 'numeric', weekday: 'short' },
  monthLongDayTime24: {
    month: 'long',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  },
  yearMonthLongDayTime24: {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  },
  monthDayHour24: { month: '2-digit', day: '2-digit', hour: '2-digit', hour12: false },
  monthDayWeekdayShortTime: {
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    weekday: 'short',
  },
  dateStyleMedium: { dateStyle: 'medium' },
  shortDateMediumTime: { dateStyle: 'short', timeStyle: 'medium' },
}

/** 预设之外只允许覆盖时区，避免各页面再自建一套格式配置。 */
export type DateFormatterOverrides = Readonly<Pick<Intl.DateTimeFormatOptions, 'timeZone'>>

/** 按预设构造日期格式化器，空 locale 交回运行环境默认语言。 */
export function createDateFormatter(
  locale: string | null | undefined,
  preset: DateFormatterPreset,
  overrides?: DateFormatterOverrides,
): Intl.DateTimeFormat {
  const options = overrides?.timeZone
    ? { ...DATE_FORMATTER_PRESETS[preset], timeZone: overrides.timeZone }
    : DATE_FORMATTER_PRESETS[preset]
  return new Intl.DateTimeFormat(locale ?? undefined, options)
}

/** 用调用方给定的 Intl.DateTimeFormat 格式化日期，空值或非法日期回退 empty。 */
export function formatWithDateFormatter(
  value: unknown,
  formatter: Intl.DateTimeFormat,
  empty = '-',
): string {
  const date =
    value instanceof Date
      ? value
      : typeof value === 'number' || typeof value === 'string'
        ? new Date(value)
        : null
  return date && !Number.isNaN(date.getTime()) ? formatter.format(date) : empty
}

/** 空值回退 empty；无法解析的字符串保留原文，便于日志/表单显示原始输入。 */
export function formatWithDateFormatterOrRaw(
  value: string | null | undefined,
  formatter: Intl.DateTimeFormat,
  empty = '-',
): string {
  if (!value) return empty
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? value : formatter.format(date)
}

/** 绑定给定 Intl.DateTimeFormat,生成页面常用的日期格式化函数。 */
export function makeDateFormatter(formatter: Intl.DateTimeFormat) {
  return (value: unknown) => formatWithDateFormatter(value, formatter)
}
