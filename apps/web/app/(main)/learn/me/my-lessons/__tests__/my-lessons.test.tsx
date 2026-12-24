// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 我的课程页 · Web 原生列表回归(2026-12-25 学员线迁入 /learn/me)。
 *
 * 钉两件事:
 *  ① 挂载取 /api/edu/my-lessons?page=1&pageSize=20，条目按课程详情链接渲染；
 *  ② 点下一页触发 page=2 请求并更新列表。
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import React from 'react'
import { render, cleanup, waitFor, fireEvent } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'

import MyLessonsPage from '../page'

const mocks = vi.hoisted(() => ({ calls: [] as string[] }))

vi.mock('next-intl', () => ({ useTranslations: () => (key: string) => key }))
vi.mock('@/hooks/use-auth-gate', () => ({ useAuthGate: () => ({ ready: true, allow: true }) }))
vi.mock('@/components/common', () => ({
  AuthGatePrompt: () => React.createElement('div'),
  Empty: () => React.createElement('div'),
  PageShell: ({ children }: { children?: React.ReactNode }) =>
    React.createElement('div', null, children),
  ListPager: ({
    page,
    totalPages,
    prevLabel,
    nextLabel,
    onPrev,
    onNext,
  }: {
    page: number
    totalPages: number
    prevLabel?: string
    nextLabel?: string
    onPrev: () => void
    onNext: () => void
  }) =>
    React.createElement(
      'div',
      null,
      React.createElement('button', { disabled: page <= 1, onClick: onPrev }, prevLabel),
      React.createElement('button', { disabled: page >= totalPages, onClick: onNext }, nextLabel),
    ),
}))

vi.mock('@/lib/api', () => ({
  apiOrThrow: (url: string) => {
    mocks.calls.push(url)
    const page = Number(new URL(url, 'http://x').searchParams.get('page') ?? 1)
    return Promise.resolve({
      list: [
        {
          id: 'l-' + page,
          lessonId: 'lesson-' + page,
          title: '课程 ' + page,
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

function renderPage() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    React.createElement(QueryClientProvider, { client: qc }, React.createElement(MyLessonsPage)),
  )
}

afterEach(cleanup)
beforeEach(() => {
  mocks.calls = []
})

describe('我的课程页 · Web 原生列表', () => {
  it('挂载取第一页 20 条并按课程详情链接渲染条目与分页', async () => {
    const { getByText, getByRole } = renderPage()
    await waitFor(() => expect(mocks.calls).toEqual(['/api/edu/my-lessons?page=1&pageSize=20']))
    await waitFor(() => expect(getByText('课程 1')).toBeTruthy())
    expect(getByText('课程 1').closest('a')?.getAttribute('href')).toBe('/learn/lesson-1')
    const next = getByRole('button', { name: 'next' })
    const prev = getByRole('button', { name: 'prev' })
    expect((next as HTMLButtonElement).disabled).toBe(false)
    expect((prev as HTMLButtonElement).disabled).toBe(true)
  })

  it('翻页按钮触发第二页请求并更新列表', async () => {
    const { getByText, getByRole } = renderPage()
    await waitFor(() => expect(getByText('课程 1')).toBeTruthy())
    fireEvent.click(getByRole('button', { name: 'next' }))
    await waitFor(() => expect(mocks.calls[1]).toBe('/api/edu/my-lessons?page=2&pageSize=20'))
    await waitFor(() => expect(getByText('课程 2')).toBeTruthy())
    expect(getByText('课程 2').closest('a')?.getAttribute('href')).toBe('/learn/lesson-2')
  })
})
