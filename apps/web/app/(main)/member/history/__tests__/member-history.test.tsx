// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 浏览历史 × 共享屏装配钉桩(2026-12-06)。
 *
 * 钉三件事:
 *  ① 渲染体交给 `@ihui/rn-app/pilot` 的 HistoryScreen(改回自绘即 captured 为 null);
 *  ② ISO 时间在承载器里先格式化再注入 —— 共享屏只排版,ISO 原样传会显示成原始串;
 *  ③ 清空按钮接的是 clearBrowseHistory mutation(共享屏 onClear 槽位)。
 */
import { describe, it, expect, vi, beforeEach } from 'vitest'
import React from 'react'
import { render, act } from '@testing-library/react'

import MemberHistoryPage from '../page'

interface CapturedProps {
  t: (key: string) => string
  items: Array<{ id: string; targetType: string; title: string | null; visitedAt: string }>
  loading: boolean
  refreshing: boolean
  error: string
  onRefresh: () => void
  onPressItem: (item: unknown) => void
  onBack: () => void
  onClear?: () => void
  clearing?: boolean
  colorScheme?: string
}

const mocks = vi.hoisted(() => ({
  captured: null as CapturedProps | null,
  back: vi.fn(),
  refetch: vi.fn(),
  clear: vi.fn(),
  ready: true,
  authed: true,
  items: [
    { id: 'h1', targetType: 'course', title: '第一课', visitedAt: '2026-12-01T08:30:00.000Z' },
    { id: 'h2', targetType: 'post', title: null, visitedAt: 'not-a-date' },
  ] as Array<{ id: string; targetType: string; title: string | null; visitedAt: string }>,
}))

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string) => key,
  useLocale: () => 'zh-CN',
}))

vi.mock('next/navigation', () => ({
  useRouter: () => ({ back: mocks.back, push: vi.fn() }),
}))

vi.mock('@/hooks/use-theme', () => ({
  useTheme: () => ({ resolvedTheme: 'light' }),
}))

vi.mock('@/hooks/use-auth-bootstrap', () => ({
  useAuthBootstrap: () => ({ ready: mocks.ready }),
}))

vi.mock('@/stores/auth', () => ({
  useAuthStore: (sel: (s: { isAuthenticated: boolean }) => unknown) =>
    sel({ isAuthenticated: mocks.authed }),
}))

vi.mock('@/components/ai/ai-assist', () => ({
  AiAlert: () => React.createElement('div', { 'data-testid': 'ai-alert' }),
}))

vi.mock('@ihui/api-client', () => ({
  listBrowseHistory: () => Promise.resolve({ success: true, data: { list: mocks.items } }),
  clearBrowseHistory: () => {
    mocks.clear()
    return Promise.resolve({ success: true, data: {} })
  },
}))

vi.mock('@tanstack/react-query', () => ({
  useQuery: () => ({ data: mocks.items, isLoading: false, error: null, refetch: mocks.refetch }),
  useMutation: (opts: { mutationFn: () => Promise<unknown> }) => ({
    mutate: () => {
      void opts.mutationFn()
    },
    isPending: false,
  }),
  useQueryClient: () => ({ invalidateQueries: vi.fn() }),
}))

vi.mock('@ihui/rn-app/pilot', () => ({
  HistoryScreen: (props: CapturedProps) => {
    mocks.captured = props
    return React.createElement('div', { 'data-testid': 'history-screen' })
  },
}))

function lastProps(): CapturedProps {
  if (!mocks.captured) throw new Error('页面没有渲染 HistoryScreen —— 共享屏被绕开了')
  return mocks.captured
}

beforeEach(() => {
  mocks.captured = null
  mocks.back.mockClear()
  mocks.refetch.mockClear()
  mocks.clear.mockClear()
  mocks.ready = true
  mocks.authed = true
})

describe('浏览历史 × HistoryScreen 装配', () => {
  it('渲染体交给共享屏,不是自绘', () => {
    const { getByTestId } = render(React.createElement(MemberHistoryPage))
    expect(getByTestId('history-screen')).toBeTruthy()
    lastProps()
  })

  it('ISO 时间先格式化再注入;非法时间原样保留', () => {
    render(React.createElement(MemberHistoryPage))
    const items = lastProps().items
    expect(items[0]!.visitedAt).not.toContain('T08:30')
    expect(items[1]!.visitedAt).toBe('not-a-date')
  })

  it('清空按钮接 clearBrowseHistory', async () => {
    render(React.createElement(MemberHistoryPage))
    const props = lastProps()
    expect(props.onClear).toBeTypeOf('function')
    await act(async () => {
      props.onClear!()
    })
    expect(mocks.clear).toHaveBeenCalledTimes(1)
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
