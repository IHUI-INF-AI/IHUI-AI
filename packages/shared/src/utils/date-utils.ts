// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 日期/数字格式化工具(统一带时区,避免各页面散落 Date.toLocaleString())
 * AGENTS.md §4: 时间用 Intl.DateTimeFormat + 强制 Asia/Shanghai 时区
 */

import { createCurrencyFormatter, createNumberFormatter } from './number-format'
import { padNumber } from './pad'

const DEFAULT_TZ = 'Asia/Shanghai'

export function getFormatters(locale: string) {
  const dateFormatter = new Intl.DateTimeFormat(locale, {
    timeZone: DEFAULT_TZ,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  })

  const dateOnlyFormatter = new Intl.DateTimeFormat(locale, {
    timeZone: DEFAULT_TZ,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  })

  const timeOnlyFormatter = new Intl.DateTimeFormat(locale, {
    timeZone: DEFAULT_TZ,
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  })

  const numberFormatter = createNumberFormatter(locale)
  const currencyFormatter = createCurrencyFormatter(locale)

  return { dateFormatter, dateOnlyFormatter, timeOnlyFormatter, numberFormatter, currencyFormatter }
}

/** 本地时区日历日键 YYYY-MM-DD（按设备本地日期，供“今天”比较与日历日键）。 */
export function formatLocalYmd(date: Date): string {
  return `${date.getFullYear()}-${padNumber(date.getMonth() + 1)}-${padNumber(date.getDate())}`
}

/** 本地时区月份键 YYYY-MM（按月推进与账期选择）。 */
export function formatLocalYm(date: Date): string {
  return `${date.getFullYear()}-${padNumber(date.getMonth() + 1)}`
}

/** 本地时区日期时分 YYYY-MM-DD HH:mm（无时区偏移的展示值）。 */
export function formatLocalYmdHm(date: Date): string {
  return `${formatLocalYmd(date)} ${padNumber(date.getHours())}:${padNumber(date.getMinutes())}`
}

/** 窄列时间 M/D HH:mm（本地时区，全年省略年份）。非法输入回退 fallback。 */
export function formatLocalMonthDayMinute(
  input: string | number | Date | null | undefined,
  fallback = '',
): string {
  if (input === null || input === undefined || input === '') return fallback
  const d = input instanceof Date ? input : new Date(input)
  if (Number.isNaN(d.getTime())) return fallback
  return `${d.getMonth() + 1}/${d.getDate()} ${padNumber(d.getHours())}:${padNumber(d.getMinutes())}`
}

/** 会话列表时间：当天 HH:mm，跨日 M-D（本地时区）。空值/非法返回空串。 */
export function formatLocalConversationTime(
  input: string | number | Date | null | undefined,
  now: Date = new Date(),
): string {
  if (input === null || input === undefined || input === '') return ''
  const d = input instanceof Date ? input : new Date(input)
  if (Number.isNaN(d.getTime())) return ''
  const sameDay =
    d.getFullYear() === now.getFullYear() &&
    d.getMonth() === now.getMonth() &&
    d.getDate() === now.getDate()
  if (sameDay) return `${padNumber(d.getHours())}:${padNumber(d.getMinutes())}`
  return `${d.getMonth() + 1}-${d.getDate()}`
}

/** 服务端业务日键：固定 Asia/Shanghai（UTC+8）的 YYYY-MM-DD，与后端 daySummary.dateStr 对齐。 */
export function formatUtc8DayKey(date: Date = new Date()): string {
  const shifted = new Date(date.getTime() + 8 * 3_600_000)
  return `${shifted.getUTCFullYear()}-${padNumber(shifted.getUTCMonth() + 1)}-${padNumber(shifted.getUTCDate())}`
}

const YMD_KEY_RE = /^\d{4}-\d{2}-\d{2}$/

/**
 * 公历日历日键加减（YYYY-MM-DD ± 整数天）。
 * 把日键折成 UTC 午夜毫秒（格架第几天），与时区无关；非法形状/不存在的日期/非整数天数返回 null。
 */
export function shiftCalendarDayKey(dateKey: string, deltaDays: number): string | null {
  if (!YMD_KEY_RE.test(dateKey)) return null
  if (!Number.isInteger(deltaDays)) return null
  const [ys, ms, ds] = dateKey.split('-')
  const y = Number(ys)
  const m = Number(ms)
  const d = Number(ds)
  const base = Date.UTC(y, m - 1, d)
  if (!Number.isFinite(base)) return null
  const back = new Date(base)
  if (back.getUTCFullYear() !== y || back.getUTCMonth() + 1 !== m || back.getUTCDate() !== d) {
    return null
  }
  const shifted = new Date(base + deltaDays * 86_400_000)
  if (!Number.isFinite(shifted.getTime())) return null
  return `${padNumber(shifted.getUTCFullYear(), 4)}-${padNumber(shifted.getUTCMonth() + 1, 2)}-${padNumber(
    shifted.getUTCDate(),
    2,
  )}`
}

/** 本地时区 datetime-local 控件值 YYYY-MM-DDTHH:mm。 */

/** 当前时间的 ISO 8601 字符串（统一替代各处 new Date().toISOString()）。 */
export function nowIso(): string {
  return new Date().toISOString()
}

/** 从 Intl.DateTimeFormat#formatToParts 结果中按类型读取数值时间部件。 */
export function makeDateTimePartReader(parts: Intl.DateTimeFormatPart[]): (type: string) => number {
  return (type: string): number => Number(parts.find((part) => part.type === type)?.value)
}

/** 从 Intl.DateTimeFormat#formatToParts 结果中按类型读取原始文本时间部件（缺失回退空串）。 */
export function makeDateTimePartTextReader(
  parts: Intl.DateTimeFormatPart[],
): (type: string) => string {
  return (type: string): string => parts.find((part) => part.type === type)?.value ?? ''
}

export function formatDate(
  input: string | number | Date | null | undefined,
  locale = 'zh-CN',
): string {
  if (!input) return '-'
  const d = input instanceof Date ? input : new Date(input)
  if (Number.isNaN(d.getTime())) return '-'
  return getFormatters(locale).dateFormatter.format(d)
}

export function formatDateOnly(
  input: string | number | Date | null | undefined,
  locale = 'zh-CN',
): string {
  if (!input) return '-'
  const d = input instanceof Date ? input : new Date(input)
  if (Number.isNaN(d.getTime())) return '-'
  return getFormatters(locale).dateOnlyFormatter.format(d)
}

export function formatTimeOnly(
  input: string | number | Date | null | undefined,
  locale = 'zh-CN',
): string {
  if (!input) return '-'
  const d = input instanceof Date ? input : new Date(input)
  if (Number.isNaN(d.getTime())) return '-'
  return getFormatters(locale).timeOnlyFormatter.format(d)
}

// ---------------------------------------------------------------------------
// 短格式(用于 extension/小程序等紧凑 UI,无年份)
// 空值返回 ''(UI 不展示),与 extension 原 fmtDate 行为一致
// ---------------------------------------------------------------------------

export function formatShortDateTime(
  input: string | number | Date | null | undefined,
  locale = 'zh-CN',
): string {
  if (!input) return ''
  const d = input instanceof Date ? input : new Date(input)
  if (Number.isNaN(d.getTime())) return ''
  return new Intl.DateTimeFormat(locale, {
    timeZone: DEFAULT_TZ,
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(d)
}

export function formatShortDate(
  input: string | number | Date | null | undefined,
  locale = 'zh-CN',
): string {
  if (!input) return ''
  const d = input instanceof Date ? input : new Date(input)
  if (Number.isNaN(d.getTime())) return ''
  return new Intl.DateTimeFormat(locale, {
    timeZone: DEFAULT_TZ,
    month: '2-digit',
    day: '2-digit',
  }).format(d)
}

export function formatShortDateWithYear(
  input: string | number | Date | null | undefined,
  locale = 'zh-CN',
): string {
  if (!input) return ''
  const d = input instanceof Date ? input : new Date(input)
  if (Number.isNaN(d.getTime())) return ''
  return new Intl.DateTimeFormat(locale, {
    timeZone: DEFAULT_TZ,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(d)
}

export function formatNumber(input: number | null | undefined, locale = 'zh-CN'): string {
  if (input === null || input === undefined || Number.isNaN(input)) return '-'
  return getFormatters(locale).numberFormatter.format(input)
}

export function formatCurrency(input: number | null | undefined, locale = 'zh-CN'): string {
  if (input === null || input === undefined || Number.isNaN(input)) return '-'
  return getFormatters(locale).currencyFormatter.format(input)
}

// ---------------------------------------------------------------------------
// 相对时间(用于资讯列表/直播/通知等"X 分钟前"场景)
// ---------------------------------------------------------------------------

const RTF_CACHE = new Map<string, Intl.RelativeTimeFormat>()

/**
 * 纯 JS 相对时间 fallback(React Native Hermes 引擎无 Intl.RelativeTimeFormat,2026-08-15 立)。
 * 语义对齐 Intl.RelativeTimeFormat zh-CN numeric:'auto' 的常用输出(刚刚 / X 分钟前 / …)。
 */
function localParts(
  input: string | number | Date | null | undefined,
): { y: number; m: number; d: number } | null {
  if (input === null || input === undefined || input === '') return null
  const date = input instanceof Date ? input : new Date(input)
  if (!Number.isFinite(date.getTime())) return null
  return { y: date.getFullYear(), m: date.getMonth() + 1, d: date.getDate() }
}

export function localMonthKey(input: string | number | Date | null | undefined): string | null {
  const p = localParts(input)
  return p ? `${p.y}-${String(p.m).padStart(2, '0')}` : null
}

export function localDayKey(input: string | number | Date | null | undefined): string | null {
  const p = localParts(input)
  return p ? `${p.y}-${String(p.m).padStart(2, '0')}-${String(p.d).padStart(2, '0')}` : null
}

function relativeTimeFallback(diffSec: number, locale: string): string {
  const l = locale.toLowerCase()
  const zh = l.startsWith('zh')
  const ja = l.startsWith('ja')
  const ko = l.startsWith('ko')
  const abs = Math.abs(diffSec)
  const n = (v: number) => String(Math.round(v))
  // ja/ko 也要有自己的兜底:RN(Hermes)没有 Intl.RelativeTimeFormat,只留英文会让日韩用户看到英文短语。
  const pick = (zhUnit: string, jaUnit: string, koUnit: string, enUnit: string): string => {
    if (zh) return `${zhUnit}${diffSec < 0 ? '前' : '后'}`
    if (ja) return `${jaUnit}${diffSec < 0 ? '前' : '後'}`
    if (ko) return `${koUnit}${diffSec < 0 ? ' 전' : ' 후'}`
    return `${enUnit}${diffSec < 0 ? ' ago' : ' from now'}`
  }
  if (abs < 60) return zh ? '刚刚' : ja ? 'たった今' : ko ? '방금 전' : 'just now'
  if (abs < 3600)
    return pick(
      `${n(abs / 60)} 分钟`,
      `${n(abs / 60)} 分`,
      `${n(abs / 60)}분`,
      `${n(abs / 60)} min`,
    )
  if (abs < 86400)
    return pick(
      `${n(abs / 3600)} 小时`,
      `${n(abs / 3600)} 時間`,
      `${n(abs / 3600)}시간`,
      `${n(abs / 3600)} h`,
    )
  if (abs < 2592000)
    return pick(
      `${n(abs / 86400)} 天`,
      `${n(abs / 86400)} 日`,
      `${n(abs / 86400)}일`,
      `${n(abs / 86400)} d`,
    )
  if (abs < 31536000)
    return pick(
      `${n(abs / 2592000)} 个月`,
      `${n(abs / 2592000)} ヶ月`,
      `${n(abs / 2592000)}개월`,
      `${n(abs / 2592000)} mo`,
    )
  return pick(
    `${n(abs / 31536000)} 年`,
    `${n(abs / 31536000)} 年`,
    `${n(abs / 31536000)}년`,
    `${n(abs / 31536000)} y`,
  )
}

/**
 * 紧凑相对时间（刚刚 / N 分钟前 / N 小时前）；空值或非法时间返回 '-'。
 * 渠道状态等轻量展示共用，Web 与移动端同口径。
 */
export function formatRelativeElapsed(input: string | null | undefined): string {
  if (!input) return '-'
  const diff = Date.now() - new Date(input).getTime()
  if (!Number.isFinite(diff)) return '-'
  const m = Math.max(0, Math.floor(diff / 60000))
  if (m < 1) return '刚刚'
  if (m < 60) return `${m} 分钟前`
  return `${Math.floor(m / 60)} 小时前`
}

/**
 * ISO 时间串按字面截成 `YYYY-MM-DD HH:mm:ss`（不做时区换算）；空值返回 fallback。
 */
export function formatIsoDateTimeText(input: string | null | undefined, fallback = '-'): string {
  return input ? input.replace('T', ' ').slice(0, 19) : fallback
}

/**
 * ISO 时间串按字面截成 `YYYY-MM-DD HH:mm`（不做时区换算）；空值返回 fallback。
 */
export function formatIsoMinuteText(input: string | null | undefined, fallback = '-'): string {
  return input ? input.replace('T', ' ').slice(0, 16) : fallback
}

export function formatRelativeTime(
  input: string | number | Date | null | undefined,
  locale = 'zh-CN',
): string {
  if (!input) return '-'
  const then = input instanceof Date ? input.getTime() : new Date(input).getTime()
  if (Number.isNaN(then)) return '-'
  const diffSec = Math.round((then - Date.now()) / 1000)
  // Hermes(React Native)不带 Intl.RelativeTimeFormat,直接 new 会抛
  // "undefined cannot be used as a constructor" 导致整屏渲染崩溃(Red Screen)。
  // 微信小程序 JSCore 甚至没有 Intl 全局对象(真机实测 Intl is not defined),
  // 连读 RelativeTimeFormat 属性都会抛 ReferenceError,必须先判 Intl 本身。
  if (typeof Intl === 'undefined' || typeof Intl.RelativeTimeFormat !== 'function') {
    return relativeTimeFallback(diffSec, locale)
  }
  let rtf = RTF_CACHE.get(locale)
  if (!rtf) {
    rtf = new Intl.RelativeTimeFormat(locale, { numeric: 'auto' })
    RTF_CACHE.set(locale, rtf)
  }
  const absDiff = Math.abs(diffSec)
  if (absDiff < 60) return rtf.format(Math.round(diffSec), 'second')
  if (absDiff < 3600) return rtf.format(Math.round(diffSec / 60), 'minute')
  if (absDiff < 86400) return rtf.format(Math.round(diffSec / 3600), 'hour')
  if (absDiff < 2592000) return rtf.format(Math.round(diffSec / 86400), 'day')
  if (absDiff < 31536000) return rtf.format(Math.round(diffSec / 2592000), 'month')
  return rtf.format(Math.round(diffSec / 31536000), 'year')
}

/**
 * 通知卡片时间：24 小时内用相对时间（刚刚/N 分钟前），更早用本地日期时间。
 * 不能直接把服务端 ISO 串塞进 Text —— 用户会看到 2026-11-30T04:30:00.000Z，
 * 既不是本地时间也不可读。
 */
export function formatNotificationTime(
  input: string | number | Date | null | undefined,
  now: Date = new Date(),
  locale = 'zh-CN',
): string {
  if (!input) return ''
  const date = input instanceof Date ? input : new Date(input)
  if (Number.isNaN(date.getTime())) return ''
  const diffMs = now.getTime() - date.getTime()
  if (diffMs >= 0 && diffMs < 24 * 60 * 60 * 1000) {
    return formatRelativeTime(date, locale)
  }
  const sameYear = date.getFullYear() === now.getFullYear()
  const month = date.getMonth() + 1
  const day = date.getDate()
  const hh = String(date.getHours()).padStart(2, '0')
  const mm = String(date.getMinutes()).padStart(2, '0')
  if (sameYear) return `${month}月${day}日 ${hh}:${mm}`
  return `${date.getFullYear()}年${month}月${day}日`
}

// ---------------------------------------------------------------------------
// 模板格式化(2026-07-27 立,从 miniapp-taro time.ts 迁移)
// 支持 'YYYY-MM-DD HH:mm:ss' 等模板,底层用 Intl.DateTimeFormat 确保时区正确(AGENTS.md §4)
// ---------------------------------------------------------------------------

/**
 * 按模板格式化日期,底层用 Intl.DateTimeFormat + Asia/Shanghai 时区(AGENTS.md §4)。
 * @param input 日期(Date/timestamp/字符串/null/undefined)
 * @param format 模板,支持 YYYY/MM/DD/HH/mm/ss 占位符,默认 'YYYY-MM-DD HH:mm:ss'
 * @returns 格式化后的字符串,空值返回 '',无效日期返回 ''
 */
export function formatDateByTemplate(
  input: string | number | Date | null | undefined,
  format = 'YYYY-MM-DD HH:mm:ss',
): string {
  if (!input) return ''
  const d = input instanceof Date ? input : new Date(input)
  if (Number.isNaN(d.getTime())) return ''
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: DEFAULT_TZ,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).formatToParts(d)
  const map: Record<string, string> = {}
  for (const p of parts) map[p.type] = p.value
  // Intl hour12=false 在某些环境返回 "24",需归一为 "00"
  const hour = map.hour === '24' ? '00' : (map.hour ?? '00')
  return format
    .replace('YYYY', map.year ?? '0000')
    .replace('MM', map.month ?? '00')
    .replace('DD', map.day ?? '00')
    .replace('HH', hour)
    .replace('mm', map.minute ?? '00')
    .replace('ss', map.second ?? '00')
}

/**
 * 日期只显示到天(`YYYY-MM-DD`),空值与非法输入回落 `-`。
 *
 * 立因(2026-12-13):AiWorkspaceProject / KnowledgeEntryReading / NewsArticle / NewsCategory
 * 四屏各抄一份完全相同的六行包装 —— `if (!value) return '-'; new Date; NaN 再判 '-' ;
 * formatDateByTemplate(d,'YYYY-MM-DD')`。判据本身在共享层,重复的只是"空值/非法 → -"
 * 这一层展示口径;散开写就会漂(一处漏判 NaN 就会把 `Invalid Date` 印到卡面上)。
 *
 * 与之成对的另一族是"非法输入 **回显原串** 而不是 '-'"(见
 * {@link formatDateByTemplateRaw}):那是"让用户看到后端到底给了什么"的诉求,
 * 与服务端对账场景更友好,不属于同一条展示口径,因此是两个出口而不是一个开关。
 */
export function formatDateYmd(input: string | number | Date | null | undefined): string {
  if (!input) return '-'
  const d = input instanceof Date ? input : new Date(input)
  if (Number.isNaN(d.getTime())) return '-'
  return formatDateByTemplate(d, 'YYYY-MM-DD')
}

/**
 * 按模板格式化,**非法输入回显原串**(而不是 `-` 或空串)。
 *
 * 立因(2026-12-13):VipCard / MyComments / MyResources / TagDetail 四屏各抄一份
 * 完全相同的五行包装 —— `new Date(iso)`;`Number.isNaN(getTime())` 就 `return iso`;
 * 否则 `formatDateByTemplate(d, 模板)`。前三屏模板 `YYYY-MM-DD`,TagDetail 是 `MM-DD`。
 *
 * 为什么单独一个出口而不是给 {@link formatDateYmd} 加开关:两者是**不同的展示诉求**。
 * `-` 说的是"这里没有可展示的日期";回显原串说的是"后端给了这个值,但它不是合法日期,
 * 让你看见它"。把两条并成一个布尔开关,调用点就要读一个 `rawFallback: true`,
 * 而读代码的人无法从名字判断这是哪种语义。
 *
 * 与 {@link formatDateTimeYmdHmRaw}(时间到分、固定模板)的区别:那个锁死模板,
 * 本函数开放模板 —— 因为同一族里既有「年月日」也有「月日」两种卡片宽度。
 *
 * @param input 原始值(字符串 / 时间戳 / Date);空串与非日期串一律原样返回
 * @param format 模板,同 {@link formatDateByTemplate}
 */
export function formatDateByTemplateRaw(
  input: string | number | Date | null | undefined,
  format: string,
): string {
  if (input === null || input === undefined) return ''
  const d = input instanceof Date ? input : new Date(input)
  if (Number.isNaN(d.getTime())) return typeof input === 'string' ? input : String(input)
  return formatDateByTemplate(d, format)
}

/**
 * 时间显示到分(`YYYY-MM-DD HH:mm`),空值与非法输入回落 `fallback`(默认 `-`)。
 *
 * 立因(2026-12-13):AutomationsScreen(自动化调度时间)/ 端内 PatrolScreen(巡检下次运行)/
 * 共享 PatrolScreen(同一屏共享版)/ WorkflowListScreen 等屏各抄一份同名包装,只有
 * "空值/非法回落成哪个字"这一处不同(`-` 短横 / `—` 长破折号 / 原串)。判定与拼装逻辑
 * 全在共享层,重复的只是兜底符 —— 兜底符作为参数传,逻辑只留一份。
 *
 * 注意本函数与 `formatDateYmd` 一样走**固定模板而非跟随语言的 Intl 输出**:
 * 三端(web / RN)必须同形,`2026-12-13 10:00` 这种纯数字形态在任何语言下都读得通;
 * 跟随 locale 会得到 `2026/12/13 10:00` 这类斜杠形态,与 web 端不一致。
 * 需要跟随语言的活动链路请继续用 `apps/mobile-rn/src/lib/format-date.ts` 的出口。
 */
export function formatDateTimeYmdHm(
  input: string | number | Date | null | undefined,
  fallback = '-',
): string {
  if (!input) return fallback
  const d = input instanceof Date ? input : new Date(input)
  if (Number.isNaN(d.getTime())) return fallback
  return formatDateByTemplate(d, 'YYYY-MM-DD HH:mm')
}

/**
 * 与 `formatDateTimeYmdHm` 同一条固定模板,差别只在**非法输入回显原串**而不是兜底符。
 *
 * 为什么值得单独一个出口(2026-12-13):状态页 / 客服中心 / 工作流列表与详情四处
 * 逐字相同地写着"非法就 `return iso`",它们的诉求是让用户和后端对账时能看见
 * "服务器到底给了什么字符串",与"空值回落 `-`"不是同一条展示口径。
 * 硬并进 `formatDateTimeYmdHm` 会要么改掉这四处的对账能力、要么给另一批调用方
 * 多加一个含义不明的布尔位,所以按语义拆成两个名字。
 */
export function formatDateTimeYmdHmRaw(
  input: string | number | Date | null | undefined,
  fallback = '-',
): string {
  if (!input) return fallback
  const d = input instanceof Date ? input : new Date(input)
  if (Number.isNaN(d.getTime())) return String(input)
  return formatDateByTemplate(d, 'YYYY-MM-DD HH:mm')
}

/**
 * 跟随语言显示"日期 + 时分"(不带秒、不锁时区、不锁 12/24 小时制)。
 * 空值回落 `fallback`(默认 `—` 长破折号),非法输入**回显原串**。
 *
 * 与 `formatDateYmd` 的分工:那个把输出钉成 `YYYY-MM-DD`(三端同形,用于内容展示);
 * 本函数跟随 locale —— 中文得 `2026-12-13 10:05`、英文得 `12/13/2026, 10:05 AM`,
 * 用于"账号安全 / 设备管理 / 数据权利"这类用户读自己记录的屏:用户在自己语言里读自己的时间。
 *
 * 立因(2026-12-13):ConnectedAccounts / DataRights / Devices(端内) / Devices(共享) /
 * SecurityCenter 五个屏各抄一份逐字相同的 12 行实现(函数体指纹一致),60 行去重到一份。
 * 三处差异要留意的正是**不能**顺手改成 `formatDate`(共享的 `getFormatters().dateFormatter`):
 * 那个带 `timeZone: 'Asia/Shanghai'`、带秒、且锁 `hour12: false`,套上来会同时改掉
 * 时区口径、多出秒、把英文的 AM/PM 抹掉 —— 三处都是用户可见变化,不属于去重范围。
 */
export function formatLocalDateTime(
  input: string | number | Date | null | undefined,
  locale: string,
  fallback = '—',
): string {
  if (!input) return fallback
  const d = input instanceof Date ? input : new Date(input)
  if (Number.isNaN(d.getTime())) return String(input)
  return new Intl.DateTimeFormat(locale, {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  }).format(d)
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
