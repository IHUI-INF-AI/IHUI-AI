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
}

/** 按预设构造日期格式化器，空 locale 交回运行环境默认语言。 */
export function createDateFormatter(
  locale: string | null | undefined,
  preset: DateFormatterPreset,
): Intl.DateTimeFormat {
  return new Intl.DateTimeFormat(locale ?? undefined, DATE_FORMATTER_PRESETS[preset])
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
