// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

interface ParsedCron {
  minute: number[]
  hour: number[]
  day: number[]
  month: number[]
  weekday: number[]
  dayWildcard: boolean
  weekdayWildcard: boolean
}

function range(min: number, max: number, step = 1): number[] {
  const out: number[] = []
  for (let i = min; i <= max; i += step) out.push(i)
  return out
}

function parseField(field: string, min: number, max: number): number[] {
  if (field === '*' || field === '') return range(min, max)
  const out: number[] = []
  for (const part of field.split(',')) {
    let base = part
    let step = 1
    const slashIdx = part.indexOf('/')
    if (slashIdx >= 0) {
      base = part.slice(0, slashIdx)
      const s = parseInt(part.slice(slashIdx + 1), 10)
      if (!s || s < 1) return []
      step = s
    }
    if (base === '*') {
      out.push(...range(min, max, step))
    } else if (base.includes('-')) {
      const segs = base.split('-')
      const a = parseInt(segs[0] ?? '', 10)
      const b = parseInt(segs[1] ?? '', 10)
      if (Number.isNaN(a) || Number.isNaN(b) || a > b || a < min || b > max) return []
      out.push(...range(a, b, step))
    } else {
      let n = Number(base)
      if (Number.isNaN(n) || n < min || n > max) {
        if (min === 0 && max === 6 && n === 7) n = 0
        else return []
      }
      if (step === 1) out.push(n)
      else for (let i = n; i <= max; i += step) out.push(i)
    }
  }
  return [...new Set(out)].sort((a, b) => a - b)
}

function parseCron(expr: string): ParsedCron | null {
  const parts = expr.trim().split(/\s+/)
  if (parts.length !== 5) return null
  const df = parts[2] ?? ''
  const wf = parts[4] ?? ''
  const minute = parseField(parts[0] ?? '', 0, 59)
  const hour = parseField(parts[1] ?? '', 0, 23)
  const day = parseField(df, 1, 31)
  const month = parseField(parts[3] ?? '', 1, 12)
  const weekday = parseField(wf, 0, 6)
  if (!minute.length || !hour.length || !day.length || !month.length || !weekday.length) return null
  return {
    minute,
    hour,
    day,
    month,
    weekday,
    dayWildcard: df === '*' || df === '',
    weekdayWildcard: wf === '*' || wf === '',
  }
}

function matches(d: Date, c: ParsedCron): boolean {
  if (!c.minute.includes(d.getMinutes())) return false
  if (!c.hour.includes(d.getHours())) return false
  if (!c.month.includes(d.getMonth() + 1)) return false
  const dom = c.day.includes(d.getDate())
  const dow = c.weekday.includes(d.getDay())
  if (c.dayWildcard && c.weekdayWildcard) return true
  if (c.dayWildcard) return dow
  if (c.weekdayWildcard) return dom
  return dom || dow
}

export function getNextRuns(expr: string, count = 5): Date[] {
  const c = parseCron(expr)
  if (!c) return []
  const res: Date[] = []
  const cur = new Date()
  cur.setSeconds(0, 0)
  cur.setMinutes(cur.getMinutes() + 1)
  const maxIter = 532000
  let iter = 0
  while (res.length < count && iter < maxIter) {
    if (matches(cur, c)) res.push(new Date(cur))
    cur.setTime(cur.getTime() + 60000)
    iter++
  }
  return res
}

type CronDescribeKey =
  | 'describeInvalid'
  | 'describeEveryDay'
  | 'describeWeekRange'
  | 'describeWeekday'
  | 'describeWeekdays'
  | 'describeMonthly'
  | 'describeYearly'
  | 'describeCustom'

type CronTranslate = (key: CronDescribeKey, values?: Record<string, string | number>) => string

export function describeCron(expr: string, t: CronTranslate, locale: string): string {
  const c = parseCron(expr)
  if (!c) return t('describeInvalid')
  const parts = expr.trim().split(/\s+/)
  const df = parts[2] ?? '*'
  const mof = parts[3] ?? '*'
  const wf = parts[4] ?? '*'
  const m = c.minute
  const h = c.hour
  const time =
    m.length === 1 && h.length === 1
      ? `${h[0]}:${m[0] === 0 ? '00' : String(m[0]).padStart(2, '0')}`
      : `${parts[1]}:${parts[0]}`
  const weekdayName = (w: number): string =>
    Number.isInteger(w) && w >= 0 && w <= 6
      ? new Intl.DateTimeFormat(locale, { weekday: 'short' }).format(new Date(2024, 0, 7 + w))
      : String(w)
  const joinList = (items: string[]): string =>
    items.join(locale.startsWith('zh') || locale.startsWith('ja') ? '、' : ', ')
  if (df === '*' && wf === '*' && mof === '*') return t('describeEveryDay', { time })
  if (wf !== '*' && df === '*' && mof === '*') {
    if (wf.includes('-')) {
      const segs = wf.split('-')
      const a = parseInt(segs[0] ?? '', 10)
      const b = parseInt(segs[1] ?? '', 10)
      return t('describeWeekRange', { start: weekdayName(a), end: weekdayName(b), time })
    }
    if (c.weekday.length === 1) {
      return t('describeWeekday', { weekday: weekdayName(c.weekday[0] ?? 0), time })
    }
    return t('describeWeekdays', { weekdays: joinList(c.weekday.map((w) => weekdayName(w))), time })
  }
  if (df !== '*' && wf === '*' && mof === '*') {
    return t('describeMonthly', { days: joinList(c.day.map(String)), time })
  }
  if (mof !== '*' && df === '*' && wf === '*') {
    return t('describeYearly', { months: joinList(c.month.map(String)), time })
  }
  return t('describeCustom', { expr })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠