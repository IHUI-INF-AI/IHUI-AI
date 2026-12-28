import { describe, expect, it } from 'vitest'

import { formatCompactCount, formatQuotaTokens } from '../number-format'

describe('formatQuotaTokens', () => {
  it('保留不限与未配置语义', () => {
    expect(formatQuotaTokens(-1)).toBe('∞')
    expect(formatQuotaTokens(0)).toBe('-')
    expect(formatQuotaTokens(-5)).toBe('-')
  })

  it('整数 K/M 不留小数，非整数保留一位', () => {
    expect(formatQuotaTokens(1_500)).toBe('1.5K')
    expect(formatQuotaTokens(1_000)).toBe('1K')
    expect(formatQuotaTokens(1_000_000)).toBe('1M')
    expect(formatQuotaTokens(1_250_000)).toBe('1.3M')
  })
})

describe('formatCompactCount', () => {
  it('按 K/M/B/T 固定一位小数并保留千分位回退', () => {
    expect(formatCompactCount(999)).toBe('999')
    expect(formatCompactCount(1_500)).toBe('1.5K')
    expect(formatCompactCount(2_500_000)).toBe('2.5M')
    expect(formatCompactCount(3_200_000_000)).toBe('3.2B')
    expect(formatCompactCount(4_100_000_000_000)).toBe('4.1T')
  })
})
