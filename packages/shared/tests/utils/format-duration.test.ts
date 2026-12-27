// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, expect, it } from 'vitest'
import { formatDurationCompactMs } from '../../src/utils/format-duration'

describe('formatDurationCompactMs', () => {
  it('默认返回毫秒/秒并保留 1 位小数', () => {
    expect(formatDurationCompactMs(320)).toBe('320ms')
    expect(formatDurationCompactMs(1500)).toBe('1.5s')
    expect(formatDurationCompactMs(undefined, { empty: '-' })).toBe('-')
  })
  it('支持分钟与小时档', () => {
    expect(formatDurationCompactMs(90_000, { includeMinutes: true })).toBe('1.5min')
    expect(formatDurationCompactMs(5_400_000, { includeMinutes: true, includeHours: true })).toBe(
      '1.5h',
    )
  })
  it('支持零值回退、四舍五入与动态小数位', () => {
    expect(formatDurationCompactMs(0, { empty: '-', emptyOnZero: true })).toBe('-')
    expect(formatDurationCompactMs(0, { empty: '-' })).toBe('0ms')
    expect(formatDurationCompactMs(999.6, { roundSubMs: true })).toBe('1000ms')
    expect(
      formatDurationCompactMs(1500, { secondsFractionDigits: (ms) => (ms < 10_000 ? 1 : 0) }),
    ).toBe('1.5s')
    expect(
      formatDurationCompactMs(12_345, { secondsFractionDigits: (ms) => (ms < 10_000 ? 1 : 0) }),
    ).toBe('12s')
  })
})
