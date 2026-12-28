// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, it, expect } from 'vitest'
import {
  isValidNewsAgentDate,
  isValidNewsAgentIsoWeek,
  isValidNewsAgentMonth,
  isoWeeksInYear,
  newsAgentReportPeriodError,
} from '../src/utils/news-agent-period.js'

describe('news-agent-period 严格期号校验', () => {
  it('日报只认真实日历日期，拒绝假日期与畸形格式', () => {
    expect(isValidNewsAgentDate('2026-12-20')).toBe(true)
    expect(isValidNewsAgentDate('2024-02-29')).toBe(true)
    expect(isValidNewsAgentDate('2000-02-29')).toBe(true)
    expect(isValidNewsAgentDate('2026-02-28')).toBe(true)
    expect(isValidNewsAgentDate('2026-04-30')).toBe(true)
    expect(isValidNewsAgentDate('2026-02-29')).toBe(false)
    expect(isValidNewsAgentDate('1900-02-29')).toBe(false)
    expect(isValidNewsAgentDate('2026-02-30')).toBe(false)
    expect(isValidNewsAgentDate('2026-04-31')).toBe(false)
    expect(isValidNewsAgentDate('2026-13-01')).toBe(false)
    expect(isValidNewsAgentDate('2026-00-10')).toBe(false)
    expect(isValidNewsAgentDate('2026-1-1')).toBe(false)
    expect(isValidNewsAgentDate('2026/12/20')).toBe(false)
    expect(isValidNewsAgentDate('')).toBe(false)
  })

  it('周报只认真实 ISO 周，正确处理 52/53 周年份边界', () => {
    expect(isoWeeksInYear(2026)).toBe(53)
    expect(isoWeeksInYear(2025)).toBe(52)
    expect(isoWeeksInYear(2020)).toBe(53)
    expect(isoWeeksInYear(2024)).toBe(52)
    expect(isValidNewsAgentIsoWeek('2026-W01')).toBe(true)
    expect(isValidNewsAgentIsoWeek('2026-W53')).toBe(true)
    expect(isValidNewsAgentIsoWeek('2025-W52')).toBe(true)
    expect(isValidNewsAgentIsoWeek('2025-W53')).toBe(false)
    expect(isValidNewsAgentIsoWeek('2026-W00')).toBe(false)
    expect(isValidNewsAgentIsoWeek('2026-W54')).toBe(false)
    expect(isValidNewsAgentIsoWeek('2026-50')).toBe(false)
    expect(isValidNewsAgentIsoWeek('2026-w50')).toBe(false)
    expect(isValidNewsAgentIsoWeek('')).toBe(false)
  })

  it('月报只认 YYYY-MM 且月份必须 01-12', () => {
    expect(isValidNewsAgentMonth('2026-01')).toBe(true)
    expect(isValidNewsAgentMonth('2026-12')).toBe(true)
    expect(isValidNewsAgentMonth('2026-00')).toBe(false)
    expect(isValidNewsAgentMonth('2026-13')).toBe(false)
    expect(isValidNewsAgentMonth('2026-1')).toBe(false)
    expect(isValidNewsAgentMonth('2026/12')).toBe(false)
    expect(isValidNewsAgentMonth('')).toBe(false)
  })

  it('统一错误文案按报告类型返回，合法期号返回 null', () => {
    expect(newsAgentReportPeriodError('daily', '2026-12-20')).toBeNull()
    expect(newsAgentReportPeriodError('daily', '2026-02-30')).toContain('YYYY-MM-DD')
    expect(newsAgentReportPeriodError('weekly', '2026-W53')).toBeNull()
    expect(newsAgentReportPeriodError('weekly', '2025-W53')).toContain('YYYY-Www')
    expect(newsAgentReportPeriodError('monthly', '2026-11')).toBeNull()
    expect(newsAgentReportPeriodError('monthly', '2026-13')).toContain('YYYY-MM')
  })
})
