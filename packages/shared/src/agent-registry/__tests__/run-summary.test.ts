// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, expect, it } from 'vitest'
import { summarizeRuns, type RunSummaryRow } from '../run-summary'

function row(partial: Partial<RunSummaryRow> = {}): RunSummaryRow {
  return {
    mode: 'single',
    status: 'succeeded',
    startedAt: '2026-12-09T10:00:00.000Z',
    endedAt: '2026-12-09T10:00:01.000Z',
    inputTokens: 100,
    outputTokens: 50,
    costPoints: '0.0100',
    ...partial,
  }
}

describe('summarizeRuns', () => {
  it('空账本返回全零，不编造成功率', () => {
    const summary = summarizeRuns([])
    expect(summary).toMatchObject({
      total: 0,
      succeeded: 0,
      failed: 0,
      canceled: 0,
      inFlight: 0,
      successRate: 0,
      avgDurationMs: null,
      p90DurationMs: null,
      totalTokens: 0,
      totalCostPoints: 0,
      byMode: [],
    })
  })

  it('成功率分母只算已收尾，运行中不拉低也不抬高', () => {
    const rows = [
      row({ status: 'succeeded' }),
      row({ status: 'succeeded' }),
      row({ status: 'succeeded' }),
      row({ status: 'failed' }),
      row({ status: 'canceled' }),
      row({ status: 'running', endedAt: null }),
    ]
    const summary = summarizeRuns(rows)
    expect(summary.total).toBe(6)
    expect(summary.succeeded).toBe(3)
    expect(summary.failed).toBe(1)
    expect(summary.canceled).toBe(1)
    expect(summary.inFlight).toBe(1)
    // 3 成功 / 5 已收尾（3 成功 + 1 失败 + 1 取消）
    expect(summary.successRate).toBe(0.6)
  })

  it('平均与第 90 百分位只统计两端时间齐备的 run', () => {
    const rows = [
      row({ endedAt: '2026-12-09T10:00:01.000Z' }), // 1000ms
      row({ endedAt: '2026-12-09T10:00:02.000Z' }), // 2000ms
      row({ endedAt: '2026-12-09T10:00:03.000Z' }), // 3000ms
      row({ endedAt: '2026-12-09T10:00:04.000Z' }), // 4000ms
      row({ endedAt: null, status: 'running' }), // 无耗时，不参与
    ]
    const summary = summarizeRuns(rows)
    expect(summary.avgDurationMs).toBe(2500)
    // 4 个样本的最近秩 90 分位 = ceil(3.6)-1 = 下标 3 = 4000
    expect(summary.p90DurationMs).toBe(4000)
  })

  it('按模式分组并按数量降序（同量按名称升序）', () => {
    const rows = [
      row({ mode: 'parallel' }),
      row({ mode: 'parallel', status: 'failed' }),
      row({ mode: 'single' }),
      row({ mode: 'debate', status: 'failed' }),
      row({ mode: 'debate' }),
      row({ mode: 'debate', status: 'running', endedAt: null }),
    ]
    const summary = summarizeRuns(rows)
    expect(summary.byMode.map((b) => b.mode)).toEqual(['debate', 'parallel', 'single'])
    const debate = summary.byMode[0]
    expect(debate).toMatchObject({ total: 3, succeeded: 1, failed: 1 })
    // 1 成功 / 2 已收尾（运行中不算）
    expect(debate?.successRate).toBe(0.5)
  })

  it('金额字符串求和收敛到 4 位、token 按输入加输出累计', () => {
    const rows = [
      row({ inputTokens: 100, outputTokens: 50, costPoints: '0.1000' }),
      row({ inputTokens: 10, outputTokens: 5, costPoints: '0.2000' }),
      row({ inputTokens: 1, outputTokens: 1, costPoints: '0.00005' }),
    ]
    const summary = summarizeRuns(rows)
    expect(summary.totalTokens).toBe(167)
    expect(summary.totalCostPoints).toBe(0.3001)
  })

  it('时间戳解析不了或倒序时不产生负耗时', () => {
    const rows = [
      row({ startedAt: 'not-a-date' }),
      row({ startedAt: '2026-12-09T10:00:05.000Z', endedAt: '2026-12-09T10:00:00.000Z' }),
    ]
    const summary = summarizeRuns(rows)
    expect(summary.avgDurationMs).toBeNull()
    expect(summary.p90DurationMs).toBeNull()
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
