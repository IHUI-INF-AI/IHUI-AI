// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 申报日历 · 法定节假日与顺延(2026-12-08 立)。
 *
 * 为什么有这份数据:
 *   申报截止日遇周末/法定节假日要顺延,但"哪几天放假、哪几天调休上班"每年由
 *   国务院办公厅发文确定。此前代码里写着"没有权威数据源就不能猜",于是所有
 *   截止日都按自然日算 —— 春节所在月份的申报期必然算错,这是真实的逾期风险。
 *   本文件把已公布年度固化成数据;未公布年度显式回落"仅周末顺延",并让调用方
 *   拿到 holidayTableRegistered=false,不静默冒充"已按节假日顺延"。
 *
 * 数据来源(逐条可回查,更新时只改 SPECS 并补来源):
 *   2026 年:国办发明电〔2025〕7 号(2025-11-04)
 *   2027 年:国办发明电〔2026〕10 号(2026-11-05)
 *
 * 口径:
 *   · 放假日(offRanges)含连休里的周末;调休上班日(workDays)是周末但要上班;
 *   · 工作日 = 调休上班日 ∪ (周一至周五 − 放假日);
 *   · 顺延 = 从自然截止日起逐日往后找第一个工作日,不做"跨月不跨月"的额外假设。
 */

const DAY_MS = 86_400_000

export interface HolidayYear {
  readonly year: number
  /** 发文依据(文号 + 日期),便于人工回查 */
  readonly source: string
  /** 放假调休区间(含端点) */
  readonly offRanges: ReadonlyArray<readonly [string, string]>
  /** 调休上班日(周末上班) */
  readonly workDays: readonly string[]
}

export const HOLIDAY_YEARS: readonly HolidayYear[] = [
  {
    year: 2026,
    source: '国办发明电〔2025〕7号(2025-11-04)',
    offRanges: [
      ['2026-01-01', '2026-01-03'],
      ['2026-02-15', '2026-02-23'],
      ['2026-04-04', '2026-04-06'],
      ['2026-05-01', '2026-05-05'],
      ['2026-06-19', '2026-06-21'],
      ['2026-09-25', '2026-09-27'],
      ['2026-10-01', '2026-10-07'],
    ],
    workDays: ['2026-01-04', '2026-02-14', '2026-02-28', '2026-05-09', '2026-09-20', '2026-10-10'],
  },
  {
    year: 2027,
    source: '国办发明电〔2026〕10号(2026-11-05)',
    offRanges: [
      ['2027-01-01', '2027-01-03'],
      ['2027-02-05', '2027-02-13'],
      ['2027-04-03', '2027-04-05'],
      ['2027-05-01', '2027-05-05'],
      ['2027-06-09', '2027-06-09'],
      ['2027-09-15', '2027-09-15'],
      ['2027-10-01', '2027-10-07'],
    ],
    workDays: ['2027-01-31', '2027-02-14', '2027-05-08', '2027-09-26', '2027-10-09'],
  },
]

const DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/

function toUtc(date: string): number {
  const m = DATE_RE.exec(date)
  if (!m) throw new Error(`日期形态非法:${date}(应为 YYYY-MM-DD)`)
  const year = Number(m[1])
  const month = Number(m[2])
  const day = Number(m[3])
  const ts = Date.UTC(year, month - 1, day)
  const d = new Date(ts)
  if (d.getUTCFullYear() !== year || d.getUTCMonth() !== month - 1 || d.getUTCDate() !== day) {
    throw new Error(`日期不存在:${date}`)
  }
  return ts
}

function fmt(ts: number): string {
  const d = new Date(ts)
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(
    d.getUTCDate(),
  ).padStart(2, '0')}`
}

export function addDays(date: string, n: number): string {
  return fmt(toUtc(date) + n * DAY_MS)
}

/** 0=周日 … 6=周六 */
export function weekdayOf(date: string): number {
  return new Date(toUtc(date)).getUTCDay()
}

const OFF_DAYS = new Set<string>()
const MAKEUP_WORKDAYS = new Set<string>()

for (const spec of HOLIDAY_YEARS) {
  for (const [from, to] of spec.offRanges) {
    let cursor = toUtc(from)
    const end = toUtc(to)
    if (cursor > end) throw new Error(`${spec.year} 节假日区间反向:${from}..${to}`)
    while (cursor <= end) {
      OFF_DAYS.add(fmt(cursor))
      cursor += DAY_MS
    }
  }
  for (const day of spec.workDays) {
    toUtc(day)
    MAKEUP_WORKDAYS.add(day)
  }
}

/** 该年度的法定节假日表是否已登记(未登记时只按周末顺延,调用方必须如实告知) */
export function holidayTableRegistered(year: number): boolean {
  return HOLIDAY_YEARS.some((s) => s.year === year)
}

export function isHolidayTableRegisteredForDate(date: string): boolean {
  return holidayTableRegistered(Number(date.slice(0, 4)))
}

export function isOffDay(date: string): boolean {
  return OFF_DAYS.has(date)
}

export function isMakeupWorkday(date: string): boolean {
  return MAKEUP_WORKDAYS.has(date)
}

/** 工作日 = 调休上班日 ∪ (周一至周五 − 放假日)。放假日优先于调休(数据自检不允许同日两属) */
export function isWorkday(date: string): boolean {
  if (MAKEUP_WORKDAYS.has(date) && OFF_DAYS.has(date)) {
    throw new Error(`节假日数据自检失败:${date} 同时是放假日与调休上班日`)
  }
  if (MAKEUP_WORKDAYS.has(date)) return true
  if (OFF_DAYS.has(date)) return false
  const w = weekdayOf(date)
  return w >= 1 && w <= 5
}

export interface PostponeResult {
  /** 顺延后的日期(本身就是工作日时与入参相同) */
  date: string
  /** 顺延天数 */
  shiftedDays: number
  /** null=未顺延;weekend=仅因周末;holiday=落在法定节假日 */
  reason: 'weekend' | 'holiday' | null
  /** 该年度节假日表是否已登记 */
  holidayTableRegistered: boolean
}

/** 把自然截止日顺延到下一个工作日;数据未登记的年度只保证周末正确 */
export function postponeToWorkday(date: string): PostponeResult {
  const registered = isHolidayTableRegisteredForDate(date)
  if (isWorkday(date)) {
    return { date, shiftedDays: 0, reason: null, holidayTableRegistered: registered }
  }
  const reason: 'weekend' | 'holiday' = isOffDay(date) ? 'holiday' : 'weekend'
  let cursor = date
  let shifted = 0
  while (!isWorkday(cursor)) {
    cursor = addDays(cursor, 1)
    shifted += 1
    if (shifted > 30) throw new Error(`顺延超过 30 天,节假日数据异常:${date}`)
  }
  return { date: cursor, shiftedDays: shifted, reason, holidayTableRegistered: registered }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
