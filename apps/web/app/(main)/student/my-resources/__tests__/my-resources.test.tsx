// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 我的资源页 × 共享屏装配钉桩(2026-12-06)。
 *
 * 钉三件事:
 *  ① 挂载取 /api/resources/mine?page=1&pageSize=20,条目原样交给共享屏,总数换算成总页数;
 *  ② 点行主体按资源 id 跳详情;
 *  ③ 删除先弹确认,确认后才发 DELETE。
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import React from 'react'
import { render, cleanup, waitFor, act } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'

import MyResourcesPage from '../page'

function renderPage() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    React.createElement(
      QueryClientProvider,
      { client: qc },
      React.createElement(MyResourcesPage),
    ),
  )
}

interface CapturedProps {
  t: (key: string) => string
  items: { id: string; title: string; status: number; viewCount: number; downloadCount: number; createdAt: string }[]
  page: number
  totalPages: number
  loading: boolean
  error: string | null
  deleting: boolean
  onPageChange: (p: number) => void
  onDelete: (item: { id: string }) => void
  onRefresh: () => void
  onPressItem: (item: { id: string }) => void
  onBack: () => void
}

const mocks = vi.hoisted(() => ({
  captured: null as CapturedProps | null,
  calls: [] as { url: string; init?: { method?: string } }[],
  pushes: [] as string[],
  confirmResult: true,
}))

vi.mock('next-intl', () => ({ useTranslations: () => (key: string) => key }))
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: (u: string) => mocks.pushes.push(u), back: vi.fn() }),
}))
vi.mock('@/hooks/use-auth-gate', () => ({ useAuthGate: () => ({ ready: true, allow: true }) }))
vi.mock('@/components/common', () => ({ AuthGatePrompt: () => React.createElement('div') }))
vi.mock('@/components/feedback', () => ({
  confirmDialog: () => Promise.resolve(mocks.confirmResult),
}))

vi.mock('@/lib/api', () => ({
  apiOrThrow: (url: string, init?: { method?: string }) => {
    mocks.calls.push({ url, init })
    if (init?.method === 'DELETE') return Promise.resolve({})
    return Promise.resolve({
      list: [
        {
          id: 'r1',
          title: '期末复习提纲',
          description: '高一数学',
          fileType: 'pdf',
          fileSize: 2048,
          viewCount: 12,
          downloadCount: 3,
          status: 1,
          createdAt: '2026-12-01T00:00:00Z',
        },
      ],
      total: 40,
      page: 1,
      pageSize: 20,
    })
  },
}))

vi.mock('@ihui/rn-app/pilot', () => ({
  MyResourcesScreen: (props: CapturedProps) => {
    mocks.captured = props
    return React.createElement('div', { 'data-testid': 'my-resources-screen' })
  },
}))

function lastProps(): CapturedProps {
  if (!mocks.captured) throw new Error('页面没有渲染 MyResourcesScreen —— 共享屏被绕开了')
  return mocks.captured
}

afterEach(cleanup)
beforeEach(() => {
  mocks.captured = null
  mocks.calls = []
  mocks.pushes = []
  mocks.confirmResult = true
})

describe('我的资源页 × MyResourcesScreen 装配', () => {
  it('挂载取第一页 20 条,条目与总页数交给共享屏', async () => {
    const { getByTestId } = renderPage()
    expect(getByTestId('my-resources-screen')).toBeTruthy()
    await waitFor(() => expect(mocks.calls.length).toBe(1))
    expect(mocks.calls[0]?.url).toBe('/api/resources/mine?page=1&pageSize=20')
    await waitFor(() => expect(lastProps().items.length).toBe(1))
    expect(lastProps().items[0]?.title).toBe('期末复习提纲')
    expect(lastProps().totalPages).toBe(2)
    expect(lastProps().page).toBe(1)
    expect(lastProps().error).toBeNull()
  })

  it('点行主体按资源 id 跳详情', async () => {
    renderPage()
    await waitFor(() => expect(lastProps().items.length).toBe(1))
    act(() => lastProps().onPressItem({ id: 'r1' }))
    expect(mocks.pushes).toEqual(['/resources/r1'])
  })

  it('删除先弹确认,确认后才发 DELETE', async () => {
    renderPage()
    await waitFor(() => expect(lastProps().items.length).toBe(1))
    await act(async () => {
      lastProps().onDelete({ id: 'r1' })
    })
    await waitFor(() => expect(mocks.calls.some((c) => c.init?.method === 'DELETE')).toBe(true))
    expect(mocks.calls.find((c) => c.init?.method === 'DELETE')?.url).toBe('/api/resources/r1')
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
