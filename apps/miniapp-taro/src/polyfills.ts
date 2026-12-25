// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 浏览器端最小 process 替身。
 *
 * RN 壳（`@rn-shells/*`，与 RN 原生端同一份源码）里有 `process.env.*` 与
 * `process.nextTick` 的裸读；Taro H5 默认不带 Node polyfill，会让壳页在
 * 模块初始化阶段抛 `ReferenceError: process is not defined` 而白屏。
 *
 * 只补这两个最小面，不引入完整 Node polyfill；小程序/RN 原生端已有运行时，
 * 不会被本文件覆盖（判空后直接返回）。
 */
type ProcessShim = {
  env: Record<string, string | undefined>
  browser: boolean
  platform: string
  argv: string[]
  nextTick: (cb: (...args: unknown[]) => void, ...args: unknown[]) => void
}

const g = globalThis as unknown as { process?: ProcessShim }

if (typeof g.process === 'undefined') {
  g.process = {
    env: { NODE_ENV: 'production', TARO_ENV: 'h5' },
    browser: true,
    // H5 宿主没有 NodeJS.Platform 的 browser 档:垫片只供依赖 process.platform
    // 判断「非 Node 环境」的库使用,类型按本文件的最小面收窄为 string。
    platform: 'browser',
    argv: [],
    nextTick: (cb, ...args) => {
      Promise.resolve().then(() => cb(...args))
    },
  }
}

/**
 * 微信小程序 JSCore 没有 Intl 全局对象（1.38.8 真机实测 `Intl is not defined`），
 * 共享 date-utils / number-format / i18n 直接 new Intl.DateTimeFormat/NumberFormat
 * 会让首页等页面在渲染阶段整屏崩溃。这里只补最小可用的 DateTimeFormat/NumberFormat，
 * 有原生 Intl 的环境（H5/RN/Node）判空后完全不触碰。
 */
type DateFormatOptions = {
  timeZone?: string
  year?: string
  month?: string
  day?: string
  hour?: string
  minute?: string
  second?: string
  weekday?: string
  hour12?: boolean
  dateStyle?: string
  timeStyle?: string
}

type NumberFormatOptions = {
  style?: string
  currency?: string
  notation?: string
  minimumFractionDigits?: number
  maximumFractionDigits?: number
}

type DatePart = { type: string; value: string }

function normalizeIntlLocale(locales?: string | string[] | null): string {
  if (Array.isArray(locales)) return locales[0] || 'zh-CN'
  return typeof locales === 'string' && locales ? locales : 'zh-CN'
}

function padIntl2(n: number): string {
  return n < 10 ? `0${n}` : String(n)
}

function intlDateOf(input?: Date | number | string): Date {
  if (input instanceof Date) return input
  if (typeof input === 'undefined') return new Date()
  return new Date(input)
}

interface ZonedDateParts {
  year: number
  month: number
  day: number
  hour: number
  minute: number
  second: number
  weekday: number
}

function zonedDateParts(date: Date, timeZone?: string): ZonedDateParts {
  const tz = typeof timeZone === 'string' ? timeZone : ''
  const shanghai = /^Asia\/(Shanghai|Chongqing|Harbin|Hong_Kong)$/.test(tz)
  const utc = tz === 'UTC' || tz === 'GMT'
  const d = shanghai ? new Date(date.getTime() + 8 * 3600 * 1000) : date
  const useUtc = shanghai || utc
  return {
    year: useUtc ? d.getUTCFullYear() : d.getFullYear(),
    month: (useUtc ? d.getUTCMonth() : d.getMonth()) + 1,
    day: useUtc ? d.getUTCDate() : d.getDate(),
    hour: useUtc ? d.getUTCHours() : d.getHours(),
    minute: useUtc ? d.getUTCMinutes() : d.getMinutes(),
    second: useUtc ? d.getUTCSeconds() : d.getSeconds(),
    weekday: useUtc ? d.getUTCDay() : d.getDay(),
  }
}

const INTL_MONTHS_EN_SHORT = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec']
const INTL_MONTHS_EN_LONG = [
  'January','February','March','April','May','June',
  'July','August','September','October','November','December',
]
const INTL_WEEKDAYS_ZH = ['日', '一', '二', '三', '四', '五', '六']
const INTL_WEEKDAYS_EN_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
const INTL_WEEKDAYS_EN_LONG = [
  'Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday',
]

class ShimDateTimeFormat {
  private locale: string
  private options: DateFormatOptions

  constructor(locales?: string | string[] | null, options?: Record<string, unknown>) {
    this.locale = normalizeIntlLocale(locales)
    this.options = (options || {}) as DateFormatOptions
    this.format = this.format.bind(this)
    this.formatToParts = this.formatToParts.bind(this)
  }

  private effectiveOptions(): DateFormatOptions {
    const o: DateFormatOptions = { ...this.options }
    if (o.dateStyle && o.year === undefined && o.month === undefined && o.day === undefined) {
      if (o.dateStyle === 'short') {
        o.year = 'numeric'
        o.month = '2-digit'
        o.day = '2-digit'
      } else {
        o.year = 'numeric'
        o.month = 'long'
        o.day = 'numeric'
      }
    }
    if (o.timeStyle && o.hour === undefined && o.minute === undefined) {
      o.hour = '2-digit'
      o.minute = '2-digit'
      if (o.timeStyle !== 'short') o.second = '2-digit'
    }
    const hasAny =
      o.year !== undefined || o.month !== undefined || o.day !== undefined ||
      o.hour !== undefined || o.minute !== undefined || o.second !== undefined ||
      o.weekday !== undefined
    if (!hasAny) {
      o.year = 'numeric'
      o.month = 'numeric'
      o.day = 'numeric'
    }
    return o
  }

  private buildParts(input?: Date | number | string): DatePart[] {
    const date = intlDateOf(input)
    if (Number.isNaN(date.getTime())) return [{ type: 'literal', value: 'Invalid Date' }]
    const o = this.effectiveOptions()
    const loc = this.locale.toLowerCase()
    const zh = loc.startsWith('zh')
    const ja = loc.startsWith('ja')
    const ko = loc.startsWith('ko')
    const en = loc.startsWith('en')
    const p = zonedDateParts(date, o.timeZone)
    const parts: DatePart[] = []
    const push = (type: string, value: string) => {
      if (value) parts.push({ type, value })
    }
    const lit = (value: string) => {
      if (value) parts.push({ type: 'literal', value })
    }

    const monthStyle = o.month
    const monthNamed = monthStyle === 'short' || monthStyle === 'long' || monthStyle === 'narrow'
    const cjkNamed = (zh || ja) && monthNamed

    if (o.weekday) {
      const wd = p.weekday
      if (zh || ja) {
        push('weekday', o.weekday === 'long' ? `星期${INTL_WEEKDAYS_ZH[wd]}` : `周${INTL_WEEKDAYS_ZH[wd]}`)
      } else {
        push(
          'weekday',
          o.weekday === 'long'
            ? INTL_WEEKDAYS_EN_LONG[wd]
            : o.weekday === 'narrow'
              ? INTL_WEEKDAYS_EN_SHORT[wd]?.[0] || ''
              : INTL_WEEKDAYS_EN_SHORT[wd],
        )
      }
      lit(zh || ja ? ' ' : ', ')
    }

    const order: Array<'year' | 'month' | 'day'> =
      en ? ['month', 'day', 'year'] : ['year', 'month', 'day']
    const enabled = order.filter(
      (k) =>
        (k === 'year' && o.year !== undefined) ||
        (k === 'month' && o.month !== undefined) ||
        (k === 'day' && o.day !== undefined),
    )
    for (let i = 0; i < enabled.length; i++) {
      const key = enabled[i]
      let value: string
      let suffix = ''
      if (key === 'year') {
        value = o.year === '2-digit' ? padIntl2(p.year % 100) : String(p.year)
        const yearOnly = o.month === undefined && o.day === undefined
        if ((zh || ja) && (monthNamed || yearOnly)) suffix = '年'
        else if (ko && (monthNamed || yearOnly)) suffix = '년'
      } else if (key === 'month') {
        if (monthNamed) {
          if (zh || ja) {
            value = String(p.month)
            suffix = '月'
          } else if (ko) {
            value = String(p.month)
            suffix = '월'
          } else {
            value = (monthStyle === 'long' ? INTL_MONTHS_EN_LONG : INTL_MONTHS_EN_SHORT)[p.month - 1]
          }
        } else {
          value = monthStyle === '2-digit' ? padIntl2(p.month) : String(p.month)
        }
      } else {
        value = o.day === '2-digit' ? padIntl2(p.day) : String(p.day)
        if ((zh || ja) && monthNamed) suffix = '日'
        else if (ko && monthNamed) suffix = '일'
      }
      push(key, value)
      if (suffix) lit(suffix)
      if (i < enabled.length - 1) {
        if (cjkNamed) {
          /* 2026年12月25日：年月日后缀已自带分隔 */
        } else if (monthNamed) {
          lit(key === 'day' ? ', ' : ' ')
        } else {
          lit('/')
        }
      }
    }

    const hasTime = o.hour !== undefined || o.minute !== undefined || o.second !== undefined
    if (hasTime) {
      if (parts.length > 0) lit(' ')
      const hour12 = o.hour12 === undefined ? en : o.hour12
      let hour = p.hour
      let period = ''
      if (hour12) {
        const isPm = p.hour >= 12
        period = zh || ja ? (isPm ? '下午' : '上午') : ko ? (isPm ? '오후' : '오전') : isPm ? 'PM' : 'AM'
        hour = p.hour % 12 || 12
        if (zh || ja || ko) lit(period)
      }
      if (o.hour !== undefined) {
        push('hour', o.hour === '2-digit' || hour12 ? padIntl2(hour) : String(hour))
        if (o.minute !== undefined) lit(':')
      }
      if (o.minute !== undefined) {
        push('minute', o.minute === '2-digit' || o.minute === undefined ? padIntl2(p.minute) : String(p.minute))
        if (o.second !== undefined) lit(':')
      }
      if (o.second !== undefined) {
        push('second', o.second === '2-digit' || o.second === undefined ? padIntl2(p.second) : String(p.second))
      }
      if (hour12 && en) {
        lit(' ')
        push('dayPeriod', period)
      }
    }
    return parts
  }

  format(input?: Date | number | string): string {
    return this.buildParts(input)
      .map((part) => part.value)
      .join('')
  }

  formatToParts(input?: Date | number | string): DatePart[] {
    return this.buildParts(input)
  }

  resolvedOptions(): Record<string, unknown> {
    return {
      locale: this.locale,
      timeZone: this.options.timeZone || 'local',
      calendar: 'gregory',
      numberingSystem: 'latn',
    }
  }
}

function groupThousands(intPart: string): string {
  return intPart.replace(/\B(?=(\d{3})+(?!\d))/g, ',')
}

function formatIntlDecimal(value: number, minFrac: number, maxFrac: number): string {
  const safeMin = Math.max(0, Math.min(minFrac, 20))
  const safeMax = Math.max(safeMin, Math.min(maxFrac, 20))
  const negative = value < 0
  const fixed = Math.abs(value).toFixed(safeMax)
  const [intRaw, fracRaw = ''] = fixed.split('.')
  let frac = fracRaw.replace(/0+$/, '')
  while (frac.length < safeMin) frac += '0'
  return `${negative ? '-' : ''}${groupThousands(intRaw)}${frac ? `.${frac}` : ''}`
}

class ShimNumberFormat {
  private locale: string
  private options: NumberFormatOptions

  constructor(locales?: string | string[] | null, options?: Record<string, unknown>) {
    this.locale = normalizeIntlLocale(locales)
    this.options = (options || {}) as NumberFormatOptions
    this.format = this.format.bind(this)
  }

  private formatCompact(value: number, maxFrac: number, minFrac: number): string {
    const loc = this.locale.toLowerCase()
    const abs = Math.abs(value)
    if (loc.startsWith('zh') || loc.startsWith('ja') || loc.startsWith('ko')) {
      if (abs >= 1e8) {
        const unit = loc.startsWith('zh') ? '亿' : loc.startsWith('ja') ? '億' : '억'
        return `${formatIntlDecimal(value / 1e8, minFrac, maxFrac)}${unit}`
      }
      if (abs >= 1e4) {
        const unit = loc.startsWith('ko') ? '만' : '万'
        return `${formatIntlDecimal(value / 1e4, minFrac, maxFrac)}${unit}`
      }
      return formatIntlDecimal(value, minFrac, maxFrac)
    }
    if (abs >= 1e9) return `${formatIntlDecimal(value / 1e9, minFrac, maxFrac)}B`
    if (abs >= 1e6) return `${formatIntlDecimal(value / 1e6, minFrac, maxFrac)}M`
    if (abs >= 1e3) return `${formatIntlDecimal(value / 1e3, minFrac, maxFrac)}K`
    return formatIntlDecimal(value, minFrac, maxFrac)
  }

  format(input: number | string): string {
    const n = Number(input)
    if (!Number.isFinite(n)) return String(input)
    const o = this.options
    const style = o.style || 'decimal'
    if (style === 'percent') {
      return `${formatIntlDecimal(
        n * 100,
        o.minimumFractionDigits ?? 0,
        o.maximumFractionDigits ?? 0,
      )}%`
    }
    if (style === 'currency') {
      const currency = o.currency || 'CNY'
      const symbols: Record<string, string> = {
        CNY: '¥',
        USD: '$',
        EUR: '€',
        JPY: '¥',
        GBP: '£',
        KRW: '₩',
        HKD: 'HK$',
        TWD: 'NT$',
      }
      const symbol = symbols[currency] || `${currency} `
      const body = formatIntlDecimal(
        Math.abs(n),
        o.minimumFractionDigits ?? 2,
        o.maximumFractionDigits ?? 2,
      )
      return `${n < 0 ? '-' : ''}${symbol}${body}`
    }
    if (o.notation === 'compact') {
      return this.formatCompact(n, o.maximumFractionDigits ?? 1, o.minimumFractionDigits ?? 0)
    }
    return formatIntlDecimal(
      n,
      o.minimumFractionDigits ?? 0,
      o.maximumFractionDigits ?? 3,
    )
  }

  resolvedOptions(): Record<string, unknown> {
    return {
      locale: this.locale,
      style: this.options.style || 'decimal',
      currency: this.options.currency,
      notation: this.options.notation || 'standard',
    }
  }
}

const intlGlobal = (
  typeof globalThis !== 'undefined'
    ? globalThis
    : typeof self !== 'undefined'
      ? self
      : typeof window !== 'undefined'
        ? window
        : {}
) as unknown as { Intl?: Record<string, unknown> }

const existingIntl =
  intlGlobal.Intl && typeof intlGlobal.Intl === 'object' ? intlGlobal.Intl : {}
if (typeof existingIntl.DateTimeFormat !== 'function') {
  existingIntl.DateTimeFormat = ShimDateTimeFormat
}
if (typeof existingIntl.NumberFormat !== 'function') {
  existingIntl.NumberFormat = ShimNumberFormat
}
if (intlGlobal.Intl !== existingIntl) intlGlobal.Intl = existingIntl

export {}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
