// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 排行榜页 × 共享屏装配钉桩(2026-12-07)。
 *
 * 钉两件事:
 *  ① 渲染体交给 `@ihui/rn-app/pilot` 的 RankingScreen,top3 / rest 按 rank 切分正确;
 *  ② Web 的 range 名词 week/month/total 与屏的 weekly/monthly/allTime 双向映射一致。
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import React from 'react'
import { render, cleanup, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'

import RankingPageClient from '../PageClient'

interface CapturedProps {
  top3: Array<{ id: string; rank: number; points: number }>
  rest: Array<{ id: string; rank: number }>
  range: string
  onSelectRange: (r: 'weekly' | 'monthly' | 'allTime') => void
  loading: boolean
}

const captured = vi.hoisted(() => ({
  props: null as unknown as CapturedProps,
}))

const fetchApiMock = vi.hoisted(() => vi.fn())

vi.mock('@ihui/rn-app/pilot', () => ({
  RankingScreen: (props: CapturedProps) => {
    captured.props = props
    return null
  },
}))

vi.mock('@/lib/api', () => ({
  fetchApi: fetchApiMock,
}))

vi.mock('@/hooks/use-theme', () => ({
  useTheme: () => ({ resolvedTheme: 'light' }),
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
  score: 1000 - rank * 10,
}))

describe('排行榜页 × RankingScreen 装配', () => {
  function makeWrapper() {
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    function Wrapper({ children }: { children: React.ReactNode }) {
      return React.createElement(QueryClientProvider, { client: qc }, children)
    }
    return Wrapper
  }

  beforeEach(() => {
    captured.props = null as unknown as CapturedProps
    fetchApiMock.mockReset()
    fetchApiMock.mockResolvedValue({ success: true, data: FIVE })
  })

  afterEach(() => {
    cleanup()
  })

  it('top3 / rest 按 rank 切分，range 默认 weekly', async () => {
    render(React.createElement(RankingPageClient), { wrapper: makeWrapper() })
    await waitFor(() => expect(captured.props?.top3.length).toBe(3))

    expect(fetchApiMock).toHaveBeenCalledWith('/api/ranking/users?period=week&limit=50')
    expect(captured.props.top3.map((i) => i.rank)).toEqual([1, 2, 3])
    expect(captured.props.rest.map((i) => i.rank)).toEqual([4, 5])
    expect(captured.props.range).toBe('weekly')
    expect(captured.props.top3[0]!.points).toBe(990)
  })

  it('onSelectRange 回调把屏名词翻回 Web 名词并重新取数', async () => {
    render(React.createElement(RankingPageClient), { wrapper: makeWrapper() })
    await waitFor(() => expect(captured.props?.top3.length).toBe(3))

    captured.props!.onSelectRange('monthly')
    await waitFor(() =>
      expect(fetchApiMock).toHaveBeenCalledWith('/api/ranking/users?period=month&limit=50'),
    )
    await waitFor(() => expect(captured.props!.range).toBe('monthly'))
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
