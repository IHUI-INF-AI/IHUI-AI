// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { MasterRunsSummaryCard } from '../MasterRunsSummaryCard'

function ok(data: unknown) {
  const body = JSON.stringify({ code: 0, message: 'ok', data })
  return {
    ok: true,
    status: 200,
    headers: new Headers({ 'content-type': 'application/json' }),
    text: async () => body,
    json: async () => JSON.parse(body),
  }
}

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

describe('MasterRunsSummaryCard', () => {
  it('展示成功率、平均与九成耗时、token 和常用模式', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        ok({
          windowDays: 7,
          total: 12,
          succeeded: 9,
          failed: 2,
          canceled: 1,
          inFlight: 0,
          successRate: 0.75,
          avgDurationMs: 90_000,
          p90DurationMs: 300_000,
          totalTokens: 123_456,
          byMode: [
            { mode: 'single', total: 8, succeeded: 7, failed: 1, successRate: 0.875 },
            { mode: 'parallel', total: 4, succeeded: 2, failed: 2, successRate: 0.5 },
          ],
        }),
      ),
    )

    render(<MasterRunsSummaryCard />)

    await waitFor(() => expect(screen.getByText('近 7 天成绩')).toBeTruthy())
    expect(screen.getByText('75%')).toBeTruthy()
    expect(screen.getByText('1 分 30 秒')).toBeTruthy()
    expect(screen.getByText('5 分钟')).toBeTruthy()
    expect(screen.getByText('12 万')).toBeTruthy()
    expect(screen.getByText('单兵 8 次 · 88% 成功')).toBeTruthy()
    expect(screen.getByText('并行 4 次 · 50% 成功')).toBeTruthy()
    expect(screen.getByText(/· 取消/)).toBeTruthy()
  })

  it('切到 30 天会按新窗口重新取数', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL) => {
        const url = String(input)
        if (url.includes('days=30')) {
          return ok({
            windowDays: 30,
            total: 40,
            succeeded: 32,
            failed: 6,
            canceled: 2,
            inFlight: 0,
            successRate: 0.8,
            avgDurationMs: 60_000,
            p90DurationMs: null,
            totalTokens: 0,
            byMode: [],
          })
        }
        return ok({
          windowDays: 7,
          total: 12,
          succeeded: 9,
          failed: 2,
          canceled: 1,
          inFlight: 0,
          successRate: 0.75,
          avgDurationMs: 90_000,
          p90DurationMs: null,
          totalTokens: 0,
          byMode: [],
        })
      }),
    )

    render(<MasterRunsSummaryCard />)
    await waitFor(() => expect(screen.getByText('近 7 天成绩')).toBeTruthy())

    fireEvent.click(screen.getByText('30 天'))
    await waitFor(() => expect(screen.getByText('近 30 天成绩')).toBeTruthy())
    expect(screen.getByText('80%')).toBeTruthy()
  })

  it('父级刷新（refreshKey 变化）会让卡片重新取数', async () => {
    const fetchSpy = vi.fn(async () =>
      ok({
        windowDays: 7,
        total: 3,
        succeeded: 3,
        failed: 0,
        canceled: 0,
        inFlight: 0,
        successRate: 1,
        avgDurationMs: 30_000,
        p90DurationMs: 40_000,
        totalTokens: 1000,
        byMode: [],
      }),
    )
    vi.stubGlobal('fetch', fetchSpy)

    const { rerender } = render(<MasterRunsSummaryCard refreshKey={0} />)
    await waitFor(() => expect(fetchSpy).toHaveBeenCalledTimes(1))
    rerender(<MasterRunsSummaryCard refreshKey={1} />)
    await waitFor(() => expect(fetchSpy).toHaveBeenCalledTimes(2))
  })

  it('没有任务时整卡不渲染，不占地方', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        ok({
          windowDays: 7,
          total: 0,
          succeeded: 0,
          failed: 0,
          canceled: 0,
          inFlight: 0,
          successRate: 0,
          avgDurationMs: null,
          p90DurationMs: null,
          totalTokens: 0,
          byMode: [],
        }),
      ),
    )

    render(<MasterRunsSummaryCard />)
    await waitFor(() => expect(screen.queryByText('近 7 天成绩')).toBeNull())
  })

  it('任务都还在跑时成功率显示「—」，并点名在跑数量', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        ok({
          windowDays: 7,
          total: 3,
          succeeded: 0,
          failed: 0,
          canceled: 0,
          inFlight: 3,
          successRate: 0,
          avgDurationMs: null,
          p90DurationMs: null,
          totalTokens: 0,
          byMode: [{ mode: 'single', total: 3, succeeded: 0, failed: 0, successRate: 0 }],
        }),
      ),
    )

    render(<MasterRunsSummaryCard />)

    await waitFor(() => expect(screen.getByText('近 7 天成绩')).toBeTruthy())
    expect(screen.getAllByText('—')).toHaveLength(3)
    expect(screen.getByText(/都还在跑/)).toBeTruthy()
    expect(
      screen.getByText(
        (_, el) => el?.tagName === 'P' && (el.textContent ?? '').replace(/\s+/g, ' ').includes('在跑 3'),
      ),
    ).toBeTruthy()
    expect(screen.getByText('单兵 3 次 · 在跑')).toBeTruthy()
    expect(screen.queryByText('0%')).toBeNull()
  })

  it('取不到汇总时静默不渲染，不弹错误也不编数', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => ({
        ok: false,
        json: async () => ({ code: 500, message: 'boom' }),
      })),
    )

    render(<MasterRunsSummaryCard />)
    await waitFor(() => expect(screen.queryByText('近 7 天成绩')).toBeNull())
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
