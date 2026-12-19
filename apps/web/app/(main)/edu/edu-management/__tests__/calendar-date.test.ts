// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, expect, it } from 'vitest'

import { formatDateKey, getDaysInMonth, getMonday, getMonthFirstWeekday } from '../calendar-date'

describe('教务日历工具', () => {
  it('formatDateKey 补零到 YYYY-MM-DD', () => {
    expect(formatDateKey(new Date(2026, 2, 5))).toBe('2026-03-05')
  })

  it('getMonday 取所在周周一 00:00，周日回退到上周一', () => {
    const wednesday = new Date(2026, 2, 4, 15, 30)
    const monday = getMonday(wednesday)
    expect(formatDateKey(monday)).toBe('2026-03-02')
    expect(monday.getHours()).toBe(0)
    expect(monday.getMinutes()).toBe(0)
    expect(formatDateKey(getMonday(new Date(2026, 2, 8, 10)))).toBe('2026-03-02')
  })

  it('getDaysInMonth 处理闰年 2 月与普通月份', () => {
    expect(getDaysInMonth(2024, 1)).toBe(29)
    expect(getDaysInMonth(2026, 1)).toBe(28)
    expect(getDaysInMonth(2026, 3)).toBe(30)
  })

  it('getMonthFirstWeekday 返回 1 号星期几', () => {
    expect(getMonthFirstWeekday(2026, 2)).toBe(new Date(2026, 2, 1).getDay())
  })
})
