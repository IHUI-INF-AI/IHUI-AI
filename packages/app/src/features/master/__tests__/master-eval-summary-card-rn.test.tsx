// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const { fetchApiMock } = vi.hoisted(() => ({ fetchApiMock: vi.fn() }))
vi.mock('@ihui/api-client', () => ({ fetchApi: fetchApiMock }))

import { getTokens } from '../../../theme/tokens'
import { registerMasterT } from '../master-i18n'
import { MasterEvalSummaryCard } from '../master-eval-summary-card'

const zh: Record<string, string> = {
  'masterEval.title': '总管评测效能',
  'masterEval.loading': '正在读取评测结果',
  'masterEval.unavailable': '评测结果没取回来，稍后再看',
  'masterEval.empty': '还没跑过评测',
  'masterEval.score': '通过 {passed} / {total}',
  'masterEval.passRate': '通过率 {rate}',
  'masterEval.avgDuration': '平均耗时 {seconds} 秒',
  'masterEval.endedAt': '{time} 跑完',
  'masterEval.infraErrors': '环境问题 {count} 条',
}

beforeEach(() => {
  registerMasterT((key, params) =>
    (zh[key] ?? key).replace(/\{(\w+)\}/g, (_, name: string) => String(params?.[name] ?? '')),
  )
})
afterEach(() => {
  cleanup()
  registerMasterT(null)
  fetchApiMock.mockReset()
})

const PAYLOAD = {
  sourceDir: '/reports',
  candidateCount: 1,
  latest: {
    runId: 'new-run',
    file: 'master-full-20261229-latest-summary.json',
    endedAt: '2026-12-28T22:10:00+00:00',
    total: 100,
    passed: 98,
    passRate: 0.98,
    infraErrors: 1,
    avgDurationMs: 41719,
    hallucinatedCompletions: 0,
    machineFallbackRuns: 0,
    model: 'm-new',
  },
  history: [],
}

describe('MasterEvalSummaryCard（RN 评测效能卡，2026-12-30）', () => {
  it('展示最近一次评测的通过率、通过数与耗时', async () => {
    fetchApiMock.mockResolvedValueOnce({ success: true, data: PAYLOAD })
    render(<MasterEvalSummaryCard tk={getTokens('light')} />)
    expect(await screen.findByText('通过率 98%')).toBeTruthy()
    expect(screen.getByText('通过 98 / 100 · 平均耗时 41.7 秒')).toBeTruthy()
    expect(screen.getByText(/环境问题 1 条/)).toBeTruthy()
    expect(fetchApiMock).toHaveBeenCalledWith('/api/master/eval/summary', {
      params: { limit: 5 },
    })
  })

  it('零候选时写还没跑过评测', async () => {
    fetchApiMock.mockResolvedValueOnce({
      success: true,
      data: { sourceDir: '/reports', candidateCount: 0, latest: null, history: [] },
    })
    render(<MasterEvalSummaryCard tk={getTokens('light')} />)
    expect(await screen.findByText('还没跑过评测')).toBeTruthy()
  })

  it('接口失败时写读不到', async () => {
    fetchApiMock.mockRejectedValueOnce(new Error('boom'))
    render(<MasterEvalSummaryCard tk={getTokens('light')} />)
    expect(await screen.findByText('评测结果没取回来，稍后再看')).toBeTruthy()
  })
})
