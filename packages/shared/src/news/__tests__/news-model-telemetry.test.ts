// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
import { describe, expect, it } from 'vitest'
import {
  NEWS_MODEL_STEP_LABELS,
  estimateNewsModelTokens,
  summarizeNewsModelTelemetry,
  type NewsModelCallRecord,
} from '../news-model-telemetry'

function rec(partial: Partial<NewsModelCallRecord>): NewsModelCallRecord {
  return {
    step: 'scoreFirst',
    model: 'model-a',
    ok: true,
    durationMs: 100,
    promptTokens: 10,
    completionTokens: 5,
    totalTokens: 15,
    tokenSource: 'provider',
    errorKind: null,
    recordedAt: '2026-12-21T10:00:00.000Z',
    ...partial,
  }
}

describe('news-model-telemetry', () => {
  it('按步骤汇总成功率、近期窗口、耗时、p95 与 token', () => {
    const records: NewsModelCallRecord[] = [
      rec({ step: 'scoreFirst', model: 'm1', ok: true, durationMs: 100 }),
      rec({ step: 'scoreFirst', model: 'm1', ok: false, durationMs: 500, errorKind: 'http_502', promptTokens: 0, completionTokens: 0, totalTokens: 0, tokenSource: 'none' }),
      rec({ step: 'scoreFirst', model: 'm1', ok: true, durationMs: 300 }),
      rec({ step: 'write', model: 'm2', ok: true, durationMs: 800, tokenSource: 'estimated' }),
    ]
    const summary = summarizeNewsModelTelemetry({
      records,
      models: { scoreFirst: 'm1-current', write: 'm2', factCheck: '' },
      recentWindow: 2,
      now: new Date('2026-12-21T12:00:00.000Z'),
    })
    expect(summary.generatedAt).toBe('2026-12-21T12:00:00.000Z')
    expect(summary.recordsConsidered).toBe(4)
    const first = summary.steps.find((s) => s.step === 'scoreFirst')
    expect(first?.label).toBe(NEWS_MODEL_STEP_LABELS.scoreFirst)
    expect(first?.currentModel).toBe('m1-current')
    expect(first?.total).toBe(3)
    expect(first?.succeeded).toBe(2)
    expect(first?.failed).toBe(1)
    expect(first?.successRate).toBeCloseTo(0.6667, 4)
    expect(first?.recentTotal).toBe(2)
    expect(first?.recentSucceeded).toBe(1)
    expect(first?.recentSuccessRate).toBe(0.5)
    expect(first?.avgDurationMs).toBe(300)
    expect(first?.p95DurationMs).toBe(500)
    expect(first?.totalTokens).toBe(30)
    expect(first?.lastOk).toBe(true)
    expect(first?.lastErrorKind).toBeNull()
    const write = summary.steps.find((s) => s.step === 'write')
    expect(write?.estimatedTokenRecords).toBe(1)
    const factCheck = summary.steps.find((s) => s.step === 'factCheck')
    expect(factCheck?.total).toBe(0)
    expect(factCheck?.successRate).toBeNull()
    expect(factCheck?.currentModel).toBe('')
  })

  it('只统计最近 windowSize 条记录且空记录不除零', () => {
    const records = Array.from({ length: 6 }, (_, i) =>
      rec({ step: 'write', ok: i >= 2, durationMs: (i + 1) * 100 }),
    )
    const summary = summarizeNewsModelTelemetry({ records, windowSize: 3, steps: ['write', 'factCheck'] })
    expect(summary.recordsConsidered).toBe(3)
    const write = summary.steps.find((s) => s.step === 'write')
    expect(write?.total).toBe(3)
    expect(write?.succeeded).toBe(3)
    expect(write?.avgDurationMs).toBe(500)
    const factCheck = summary.steps.find((s) => s.step === 'factCheck')
    expect(factCheck?.successRate).toBeNull()
    expect(factCheck?.avgDurationMs).toBeNull()
  })

  it('token 估算按字符数向上取整', () => {
    expect(estimateNewsModelTokens('')).toBe(0)
    expect(estimateNewsModelTokens('a')).toBe(1)
    expect(estimateNewsModelTokens('0123456789')).toBe(6)
  })
})