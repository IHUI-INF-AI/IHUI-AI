'use client'

/**
 * 会议纪要 · 行动项转待办的纯函数（2026-12-26 立）。
 *
 * 待办写入复用总管现有的一次性提醒（POST /api/master/schedule，at 为 ISO 时间），
 * 这里只负责把纪要里的截止时间（YYYY-MM-DD、今天/明天/周四等）换算成
 * datetime-local 输入的初值，并校验用户最终选中的时间仍然在未来。
 */

const DAY_MS = 24 * 60 * 60 * 1000

const WEEKDAY_INDEX: Record<string, number> = {
  日: 0,
  天: 0,
  一: 1,
  二: 2,
  三: 3,
  四: 4,
  五: 5,
  六: 6,
}

function pad2(value: number): string {
  return String(value).padStart(2, '0')
}

function toLocalInput(date: Date): string {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}T${pad2(date.getHours())}:${pad2(date.getMinutes())}`
}

function makeDate(
  year: number,
  month: number,
  day: number,
  hour: number,
  minute: number,
): Date | null {
  const date = new Date(year, month - 1, day, hour, minute, 0, 0)
  if (
    date.getFullYear() !== year ||
    date.getMonth() !== month - 1 ||
    date.getDate() !== day ||
    hour < 0 ||
    hour > 23 ||
    minute < 0 ||
    minute > 59
  ) {
    return null
  }
  return date
}

function fallbackDate(now: Date): Date {
  const date = new Date(now.getTime() + DAY_MS)
  date.setHours(9, 0, 0, 0)
  return date
}

function pickOrFallback(candidate: Date | null, now: Date): string {
  if (candidate && candidate.getTime() > now.getTime()) return toLocalInput(candidate)
  return toLocalInput(fallbackDate(now))
}

function isUndetermined(raw: string): boolean {
  return !raw || /未确定|待定|未定|不详|暂定|unknown|tbd|^[-—/]+$/i.test(raw)
}

/**
 * 把会议纪要给出的截止时间换算成提醒时间输入框的初值（本地时间 YYYY-MM-DDTHH:mm）。
 *
 * 规则：
 * - 明确日期（YYYY-MM-DD、M月D日、M/D）默认当天 09:00；带时刻则用给出的时刻；
 * - 今天/明天/后天/周几/月底/下个月等相对说法按当前日期换算；
 * - 未确定、无法识别或换算结果已经过去时，回落到明天 09:00，交给用户确认后再写待办。
 */
export function suggestTodoDateTime(dueDate: string, now = new Date()): string {
  const raw = (dueDate ?? '').trim()
  if (isUndetermined(raw)) return toLocalInput(fallbackDate(now))

  // 2026-12-31 或 2026年12月31日 15:30
  const fullDate = raw.match(
    /(\d{4})\s*[-/.年]\s*(\d{1,2})\s*[-/.月]\s*(\d{1,2})\s*[日号]?(?:\s*[T ]?\s*(\d{1,2})\s*[:：时点]\s*(\d{1,2})?)?/,
  )
  if (fullDate) {
    const candidate = makeDate(
      Number(fullDate[1]),
      Number(fullDate[2]),
      Number(fullDate[3]),
      fullDate[4] ? Number(fullDate[4]) : 9,
      fullDate[5] ? Number(fullDate[5]) : 0,
    )
    return pickOrFallback(candidate, now)
  }

  // 12月31日 / 12月31号
  const monthDay = raw.match(/(\d{1,2})\s*月\s*(\d{1,2})\s*[日号]?/)
  if (monthDay) {
    const month = Number(monthDay[1])
    const day = Number(monthDay[2])
    const hour = /下午|晚上|傍晚/.test(raw) ? 18 : 9
    let candidate = makeDate(now.getFullYear(), month, day, hour, 0)
    if (candidate && candidate.getTime() <= now.getTime()) {
      candidate = makeDate(now.getFullYear() + 1, month, day, hour, 0)
    }
    return pickOrFallback(candidate, now)
  }

  // 12/31（已排除 YYYY-MM-DD 的情况）
  const slashDate = raw.match(/(?:^|[^\d])(\d{1,2})\s*[/-]\s*(\d{1,2})(?:$|[^\d])/)
  if (slashDate) {
    const month = Number(slashDate[1])
    const day = Number(slashDate[2])
    const hour = /下午|晚上|傍晚/.test(raw) ? 18 : 9
    let candidate = makeDate(now.getFullYear(), month, day, hour, 0)
    if (candidate && candidate.getTime() <= now.getTime()) {
      candidate = makeDate(now.getFullYear() + 1, month, day, hour, 0)
    }
    return pickOrFallback(candidate, now)
  }

  if (/后天/.test(raw)) {
    const date = new Date(now.getTime() + 2 * DAY_MS)
    date.setHours(9, 0, 0, 0)
    return pickOrFallback(date, now)
  }
  if (/明天|明日/.test(raw)) {
    const date = new Date(now.getTime() + DAY_MS)
    date.setHours(9, 0, 0, 0)
    return pickOrFallback(date, now)
  }
  if (/今天|今日|今晚/.test(raw)) {
    const hour = /今晚|晚上|下午/.test(raw) ? 18 : 9
    const date = new Date(now)
    date.setHours(hour, 0, 0, 0)
    return pickOrFallback(date, now)
  }

  const weekday = raw.match(/(?:(下|本|这)\s*)?(?:周|星期|礼拜)\s*([一二三四五六日天])/)
  if (weekday) {
    const target = WEEKDAY_INDEX[weekday[2]!] ?? 0
    let daysAhead = (target - now.getDay() + 7) % 7
    if (weekday[1] === '下' && daysAhead === 0) daysAhead = 7
    const date = new Date(now.getFullYear(), now.getMonth(), now.getDate() + daysAhead, 9, 0, 0, 0)
    return pickOrFallback(date, now)
  }

  if (/月底/.test(raw)) {
    const date = new Date(now.getFullYear(), now.getMonth() + 1, 0, 9, 0, 0, 0)
    return pickOrFallback(date, now)
  }

  if (/下个?月/.test(raw)) {
    const date = new Date(now.getFullYear(), now.getMonth() + 1, 1, 9, 0, 0, 0)
    return pickOrFallback(date, now)
  }

  return toLocalInput(fallbackDate(now))
}

/** 校验 datetime-local 输入是否合法且晚于当前时间。 */
export function isFutureTodoDateTime(value: string, now = Date.now()): boolean {
  if (!value) return false
  const timestamp = new Date(value).getTime()
  return Number.isFinite(timestamp) && timestamp > now
}
