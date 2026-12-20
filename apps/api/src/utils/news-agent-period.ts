// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 情报 Agent 3.3+ 专用短地址的严格期号校验。
 * 日报只认真实日历日期，周报只认真实 ISO 周，月报只认 01-12 月；
 * 校验失败返回 400，校验通过但无对应期返回 404，绝不拿相邻期报告顶替。
 */
const DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/
const ISO_WEEK_RE = /^(\d{4})-W(\d{2})$/
const MONTH_RE = /^(\d{4})-(\d{2})$/

function isLeapYear(year: number): boolean {
  return year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0)
}

function daysInMonth(year: number, month: number): number {
  if (month === 2) return isLeapYear(year) ? 29 : 28
  if (month === 4 || month === 6 || month === 9 || month === 11) return 30
  return 31
}

/** 验证真实存在的 YYYY-MM-DD 日历日期（拒绝 2026-02-30 这类假日期）。 */
export function isValidNewsAgentDate(value: string): boolean {
  const match = DATE_RE.exec(value)
  if (!match) return false
  const year = Number(match[1])
  const month = Number(match[2])
  const day = Number(match[3])
  if (month < 1 || month > 12) return false
  return day >= 1 && day <= daysInMonth(year, month)
}

/** ISO 8601 周数：1 月 1 日为周四，或闰年 1 月 1 日为周三时，该年有 53 周。 */
export function isoWeeksInYear(year: number): number {
  const jan1 = new Date(Date.UTC(year, 0, 1)).getUTCDay()
  return jan1 === 4 || (jan1 === 3 && isLeapYear(year)) ? 53 : 52
}

/** 验证真实存在的 ISO 周，如 2026-W50；2025-W53 这类不存在的周返回 false。 */
export function isValidNewsAgentIsoWeek(value: string): boolean {
  const match = ISO_WEEK_RE.exec(value)
  if (!match) return false
  const year = Number(match[1])
  const week = Number(match[2])
  if (week < 1) return false
  return week <= isoWeeksInYear(year)
}

/** 验证真实存在的月份，如 2026-12；月份超出 01-12 返回 false。 */
export function isValidNewsAgentMonth(value: string): boolean {
  const match = MONTH_RE.exec(value)
  if (!match) return false
  const month = Number(match[2])
  return month >= 1 && month <= 12
}

/** 按报告类型返回期号错误文案；null 表示期号合法。统一入口与专用短地址共用同一口径。 */
export function newsAgentReportPeriodError(
  kind: 'daily' | 'weekly' | 'monthly',
  value: string,
): string | null {
  if (kind === 'daily') {
    return isValidNewsAgentDate(value) ? null : '无效的日期，请使用真实日历日期（YYYY-MM-DD）'
  }
  if (kind === 'weekly') {
    return isValidNewsAgentIsoWeek(value) ? null : '无效的 ISO 周，请使用 YYYY-Www（如 2026-W50）'
  }
  return isValidNewsAgentMonth(value) ? null : '无效的月份，请使用 YYYY-MM（如 2026-11）'
}
