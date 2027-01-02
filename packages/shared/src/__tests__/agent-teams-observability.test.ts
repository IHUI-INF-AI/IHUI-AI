// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
import { describe, expect, it } from 'vitest'
import {
  formatObservabilityCount,
  formatObservabilityLatency,
  formatObservabilityRate,
} from '../agent-teams/observability'

describe('agent-teams 观测格式化口径', () => {
  it('速率：大数取整，小速率保留一位小数，非法值按 0', () => {
    expect(formatObservabilityRate(0)).toBe('0')
    expect(formatObservabilityRate(Number.NaN)).toBe('0')
    expect(formatObservabilityRate(0.16)).toBe('0.2')
    expect(formatObservabilityRate(12.34)).toBe('12.3')
    expect(formatObservabilityRate(1234.56)).toBe('1235')
  })

  it('延迟：无样本显示破折号，1 秒内毫秒，超过显示秒', () => {
    expect(formatObservabilityLatency(null)).toBe('—')
    expect(formatObservabilityLatency(0)).toBe('0 ms')
    expect(formatObservabilityLatency(180.5)).toBe('181 ms')
    expect(formatObservabilityLatency(1500)).toBe('1.50 s')
  })

  it('计数：千分位，负数与非法值按 0', () => {
    expect(formatObservabilityCount(60_000)).toBe('60,000')
    expect(formatObservabilityCount(-2)).toBe('0')
    expect(formatObservabilityCount(Number.POSITIVE_INFINITY)).toBe('0')
  })
})
