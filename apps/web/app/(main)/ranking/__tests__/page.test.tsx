// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 排行榜页 · Web 原生页行为测试。
 *
 * 覆盖：默认按 week 取数并渲染榜单（前三名奖牌、其余显示名次），
 * 切换周期 Tab 后按新 range 重新取数。
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import React from 'react'
import { render, cleanup, waitFor, fireEvent, screen } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'

import RankingPageClient from '../PageClient'

const fetchApiMock = vi.hoisted(() => vi.fn())

vi.mock('@/lib/api', () => ({
  fetchApi: fetchApiMock,
}))

vi.mock('next/navigation', () => ({
  useRouter: () => ({ back: vi.fn(), push: vi.fn() }),
}))

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string) => key,
}))

const FIVE = [1, 2, 3, 4, 5].map((rank) => ({
  id: 'u' + rank,
  rank,
  nickname: '用户' + rank,
  points: 1000 - rank * 10,
}))

function makeWrapper() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } })
  return function Wrapper({ children }: { children: React.ReactNode }) {
    return React.createElement(QueryClientProvider, { client: qc }, children)
  }
}

beforeEach(() => {
  fetchApiMock.mockReset()
  fetchApiMock.mockResolvedValue({ success: true, data: { list: FIVE, period: 'week' } })
})

afterEach(cleanup)

describe('排行榜页（Web 原生）', () => {
  it('默认按 week 取数并渲染榜单行', async () => {
    render(React.createElement(RankingPageClient), { wrapper: makeWrapper() })

    await waitFor(() => expect(screen.getByText('用户1')).toBeTruthy())
    expect(fetchApiMock).toHaveBeenCalledWith('/api/ranking/users?period=week&limit=50')
    expect(screen.getByText('用户5')).toBeTruthy()
    expect(screen.getByText('990')).toBeTruthy()
    expect(screen.getByText('4')).toBeTruthy()
    expect(screen.getByText('5')).toBeTruthy()
  })

  it('切换周期 Tab 后按新 range 重新取数', async () => {
    render(React.createElement(RankingPageClient), { wrapper: makeWrapper() })
    await waitFor(() => expect(screen.getByText('用户1')).toBeTruthy())

    const monthTab = screen.getByRole('tab', { name: 'range.month' })
    fireEvent.mouseDown(monthTab, { button: 0 })
    fireEvent.click(monthTab)
    await waitFor(() => expect(fetchApiMock).toHaveBeenCalledWith('/api/ranking/users?period=month&limit=50'))
  })
})
