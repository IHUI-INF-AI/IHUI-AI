// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 我的评论页 × 共享屏装配钉桩(2026-12-06)。
 *
 * 钉三件事:
 *  ① 挂载取 /api/comments/mine?page=1&pageSize=20,条目原样交给共享屏;
 *  ② 点行按目标类型跳详情(article/news/resource/lesson/ask),未知类型不跳;
 *  ③ 删除先弹确认,确认后才发 DELETE。
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import React from 'react'
import { render, cleanup, waitFor, act } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'

import MyCommentsPage from '../page'

function renderPage() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    React.createElement(QueryClientProvider, { client: qc }, React.createElement(MyCommentsPage)),
  )
}

interface CapturedProps {
  t: (key: string) => string
  items: {
    id: string
    targetId: string
    targetType: string
    targetTitle: string | null
    content: string
    createdAt: string
  }[]
  page: number
  totalPages: number
  loading: boolean
  error: string | null
  deleting: boolean
  onPageChange: (p: number) => void
  onDelete: (item: { id: string }) => void
  onRefresh: () => void
  onPressItem: (item: {
    id: string
    targetId: string
    targetType: string
    targetTitle: string | null
    content: string
    createdAt: string
  }) => void
  onBack: () => void
}

const mocks = vi.hoisted(() => ({
  captured: null as CapturedProps | null,
  calls: [] as { url: string; init?: { method?: string } }[],
  pushes: [] as string[],
}))

vi.mock('next-intl', () => ({ useTranslations: () => (key: string) => key }))
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: (u: string) => mocks.pushes.push(u), back: vi.fn() }),
}))
vi.mock('@/hooks/use-auth-gate', () => ({ useAuthGate: () => ({ ready: true, allow: true }) }))
vi.mock('@/components/common', () => ({ AuthGatePrompt: () => React.createElement('div') }))
vi.mock('@/components/feedback', () => ({ confirmDialog: () => Promise.resolve(true) }))

function makeItem(targetType: string, id: string) {
  return {
    id,
    content: '写得好',
    targetId: 't-' + id,
    targetType,
    targetTitle: '目标 ' + id,
    createdAt: '2026-12-02T00:00:00Z',
  }
}

vi.mock('@/lib/api', () => ({
  apiOrThrow: (url: string, init?: { method?: string }) => {
    mocks.calls.push({ url, init })
    if (init?.method === 'DELETE') return Promise.resolve({})
    return Promise.resolve({
      list: [makeItem('article', 'c1'), makeItem('unknown-type', 'c2')],
      total: 20,
      page: 1,
      pageSize: 20,
    })
  },
}))

vi.mock('@ihui/rn-app/pilot', () => ({
  MyCommentsScreen: (props: CapturedProps) => {
    mocks.captured = props
    return React.createElement('div', { 'data-testid': 'my-comments-screen' })
  },
}))

function lastProps(): CapturedProps {
  if (!mocks.captured) throw new Error('页面没有渲染 MyCommentsScreen —— 共享屏被绕开了')
  return mocks.captured
}

afterEach(cleanup)
beforeEach(() => {
  mocks.captured = null
  mocks.calls = []
  mocks.pushes = []
})

describe('我的评论页 × MyCommentsScreen 装配', () => {
  it('挂载取第一页,条目原样交给共享屏', async () => {
    const { getByTestId } = renderPage()
    expect(getByTestId('my-comments-screen')).toBeTruthy()
    await waitFor(() => expect(mocks.calls.length).toBe(1))
    expect(mocks.calls[0]?.url).toBe('/api/comments/mine?page=1&pageSize=20')
    await waitFor(() => expect(lastProps().items.length).toBe(2))
    expect(lastProps().items[0]?.targetTitle).toBe('目标 c1')
    expect(lastProps().totalPages).toBe(1)
  })

  it('点行按目标类型跳详情,未知类型不跳', async () => {
    renderPage()
    await waitFor(() => expect(lastProps().items.length).toBe(2))
    act(() => lastProps().onPressItem(makeItem('article', 'c1')))
    expect(mocks.pushes).toEqual(['/articles/t-c1'])
    act(() => lastProps().onPressItem(makeItem('lesson', 'c3')))
    expect(mocks.pushes).toEqual(['/articles/t-c1', '/learn/t-c3'])
    act(() => lastProps().onPressItem(makeItem('unknown-type', 'c2')))
    expect(mocks.pushes.length).toBe(2)
  })

  it('删除确认后发 DELETE', async () => {
    renderPage()
    await waitFor(() => expect(lastProps().items.length).toBe(2))
    await act(async () => {
      lastProps().onDelete({ id: 'c1' })
    })
    await waitFor(() => expect(mocks.calls.some((c) => c.init?.method === 'DELETE')).toBe(true))
    expect(mocks.calls.find((c) => c.init?.method === 'DELETE')?.url).toBe('/api/comments/c1')
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
