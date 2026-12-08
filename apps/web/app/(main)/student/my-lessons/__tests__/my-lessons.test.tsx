// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 我的课程页 × 共享屏装配钉桩(2026-12-06)。
 *
 * 钉三件事:
 *  ① 挂载取 /api/edu/my-lessons?page=1&pageSize=20,条目与总页数交给共享屏;
 *  ② 点行按 lessonId 跳课程详情;
 *  ③ 翻页回调触发第二页请求。
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import React from 'react'
import { render, cleanup, waitFor, act } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'

import MyLessonsPage from '../page'

function renderPage() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    React.createElement(QueryClientProvider, { client: qc }, React.createElement(MyLessonsPage)),
  )
}

interface CapturedProps {
  t: (key: string) => string
  items: { id: string; lessonId: string; title: string; progress: number; status: number }[]
  page: number
  totalPages: number
  loading: boolean
  error: string | null
  onPageChange: (p: number) => void
  onRefresh: () => void
  onPressItem: (item: { id: string; lessonId: string }) => void
  onBack: () => void
}

const mocks = vi.hoisted(() => ({
  captured: null as CapturedProps | null,
  calls: [] as string[],
  pushes: [] as string[],
}))

vi.mock('next-intl', () => ({ useTranslations: () => (key: string) => key }))
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: (u: string) => mocks.pushes.push(u), back: vi.fn() }),
}))
vi.mock('@/hooks/use-auth-gate', () => ({ useAuthGate: () => ({ ready: true, allow: true }) }))
vi.mock('@/components/common', () => ({ AuthGatePrompt: () => React.createElement('div') }))

vi.mock('@/lib/api', () => ({
  apiOrThrow: (url: string) => {
    mocks.calls.push(url)
    const page = Number(new URL(url, 'http://x').searchParams.get('page') ?? 1)
    return Promise.resolve({
      list: [
        {
          id: `l-${page}`,
          lessonId: `lesson-${page}`,
          title: `课程 ${page}`,
          coverImage: null,
          progress: 40,
          status: 1,
        },
      ],
      total: 40,
      page,
      pageSize: 20,
    })
  },
}))

vi.mock('@ihui/rn-app/pilot', () => ({
  MyLessonsScreen: (props: CapturedProps) => {
    mocks.captured = props
    return React.createElement('div', { 'data-testid': 'my-lessons-screen' })
  },
}))

function lastProps(): CapturedProps {
  if (!mocks.captured) throw new Error('页面没有渲染 MyLessonsScreen —— 共享屏被绕开了')
  return mocks.captured
}

afterEach(cleanup)
beforeEach(() => {
  mocks.captured = null
  mocks.calls = []
  mocks.pushes = []
})

describe('我的课程页 × MyLessonsScreen 装配', () => {
  it('挂载取第一页,条目与总页数交给共享屏', async () => {
    const { getByTestId } = renderPage()
    expect(getByTestId('my-lessons-screen')).toBeTruthy()
    await waitFor(() => expect(mocks.calls.length).toBe(1))
    expect(mocks.calls[0]).toBe('/api/edu/my-lessons?page=1&pageSize=20')
    await waitFor(() => expect(lastProps().items.length).toBe(1))
    expect(lastProps().items[0]?.title).toBe('课程 1')
    expect(lastProps().totalPages).toBe(2)
  })

  it('点行按 lessonId 跳课程详情', async () => {
    renderPage()
    await waitFor(() => expect(lastProps().items.length).toBe(1))
    act(() => lastProps().onPressItem({ id: 'l-1', lessonId: 'lesson-1' }))
    expect(mocks.pushes).toEqual(['/learn/lesson-1'])
  })

  it('翻页回调触发第二页请求', async () => {
    renderPage()
    await waitFor(() => expect(mocks.calls.length).toBe(1))
    act(() => lastProps().onPageChange(2))
    await waitFor(() => expect(mocks.calls.length).toBe(2))
    expect(mocks.calls[1]).toBe('/api/edu/my-lessons?page=2&pageSize=20')
    await waitFor(() => expect(lastProps().items[0]?.title).toBe('课程 2'))
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
