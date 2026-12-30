// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, expect, it } from 'vitest'

import {
  formatMasterEvalPercent,
  formatMasterEvalSeconds,
  parseMasterEvalSummaryItem,
  parseMasterEvalSummaryPayload,
} from '../eval-summary'

describe('master eval summary parser', () => {
  it('keeps latest and history, and tolerates missing passRate', () => {
    const payload = parseMasterEvalSummaryPayload({
      sourceDir: '/reports',
      candidateCount: 2,
      latest: {
        runId: 'new-run',
        file: 'master-full-20261229-latest-summary.json',
        endedAt: '2026-12-29T00:00:00+00:00',
        total: 100,
        passed: 98,
        infraErrors: 1,
        avgDurationMs: 39000,
        model: 'm-new',
      },
      history: [
        {
          runId: 'old-run',
          file: 'master-full-20261228-final-summary.json',
          total: 100,
          passed: 100,
          passRate: 1,
          avgDurationMs: 41719,
        },
      ],
    })
    expect(payload).not.toBeNull()
    expect(payload?.latest?.runId).toBe('new-run')
    // 没写 passRate 时按 通过/总数 兜底
    expect(payload?.latest?.passRate).toBeCloseTo(0.98)
    expect(payload?.latest?.infraErrors).toBe(1)
    expect(payload?.history).toHaveLength(1)
    expect(payload?.history[0]?.runId).toBe('old-run')
  })

  it('returns null for malformed payloads and drops malformed history rows', () => {
    expect(parseMasterEvalSummaryPayload(null)).toBeNull()
    expect(parseMasterEvalSummaryPayload({ latest: null })).toBeNull()
    expect(parseMasterEvalSummaryItem({ total: '100', passed: 1 })).toBeNull()
    const empty = parseMasterEvalSummaryPayload({ candidateCount: 0, latest: null, history: [] })
    expect(empty?.latest).toBeNull()
    expect(empty?.history).toEqual([])
    const noisy = parseMasterEvalSummaryPayload({
      candidateCount: 1,
      latest: null,
      history: [{ total: 10, passed: 9 }, { broken: true }],
    })
    expect(noisy?.history).toHaveLength(1)
    expect(noisy?.latest?.passed).toBe(9)
  })

  it('formats pass rate and duration as short text', () => {
    expect(formatMasterEvalPercent(1)).toBe('100%')
    expect(formatMasterEvalPercent(0.98)).toBe('98%')
    expect(formatMasterEvalPercent(0.985)).toBe('98.5%')
    expect(formatMasterEvalPercent(98)).toBe('98%')
    expect(formatMasterEvalPercent(null)).toBe('')
    expect(formatMasterEvalSeconds(41719)).toBe('41.7')
    expect(formatMasterEvalSeconds(null)).toBe('')
    expect(formatMasterEvalSeconds(-1)).toBe('')
  })
})
