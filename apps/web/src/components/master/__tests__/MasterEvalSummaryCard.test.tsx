// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

vi.mock('next-intl', async () => {
  const { default: zh } = await import('@ihui/i18n/messages/web/zh-CN.json')
  const lookup = (ns: string, key: string) => {
    let node: unknown = zh
    for (const part of `${ns}.${key}`.split('.')) {
      node = (node as Record<string, unknown> | undefined)?.[part]
    }
    return typeof node === 'string' ? node : key
  }
  const withNs = (ns: string) => (key: string, values?: Record<string, unknown>) =>
    lookup(ns, key).replace(/\{(\w+)\}/g, (m, k) => (values && k in values ? String(values[k]) : m))
  return { useTranslations: (ns = '') => withNs(ns) }
})

const { fetchApiMock } = vi.hoisted(() => ({ fetchApiMock: vi.fn() }))
vi.mock('@ihui/api-client', () => ({ fetchApi: fetchApiMock }))

import { MasterEvalSummaryCard } from '../MasterEvalSummaryCard'

afterEach(() => {
  cleanup()
  fetchApiMock.mockReset()
})

const PAYLOAD = {
  sourceDir: '/reports',
  candidateCount: 2,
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

describe('MasterEvalSummaryCard（Web 评测效能卡，2026-12-30）', () => {
  it('展示最近一次评测的通过率、通过数、耗时与环境问题数', async () => {
    fetchApiMock.mockResolvedValueOnce({ success: true, data: PAYLOAD })
    render(<MasterEvalSummaryCard />)
    expect(await screen.findByText('通过率 98%')).toBeTruthy()
    expect(screen.getByText('通过 98 / 100 · 平均耗时 41.7 秒')).toBeTruthy()
    expect(screen.getByText(/环境问题 1 条/)).toBeTruthy()
    expect(fetchApiMock).toHaveBeenCalledWith(
      '/api/master/eval/summary?limit=5',
      expect.objectContaining({ credentials: 'include' }),
    )
  })

  it('零候选时写还没跑过评测，不画 0', async () => {
    fetchApiMock.mockResolvedValueOnce({
      success: true,
      data: { sourceDir: '/reports', candidateCount: 0, latest: null, history: [] },
    })
    render(<MasterEvalSummaryCard />)
    expect(await screen.findByText('还没跑过评测')).toBeTruthy()
  })

  it('接口失败时写读不到', async () => {
    fetchApiMock.mockRejectedValueOnce(new Error('boom'))
    render(<MasterEvalSummaryCard />)
    expect(await screen.findByText('评测结果没取回来，稍后再看')).toBeTruthy()
  })
})
