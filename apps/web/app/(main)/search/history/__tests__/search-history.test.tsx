// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 搜索历史页（Web 原生）装配钉桩。
 *
 * 钉四件事：
 *  ① 列表展示查询词、时间（异常日期保留原文）与结果数，点行带词回搜索页；
 *  ② 单条删除按钮常显（不依赖 hover），调用 DELETE 端点并提示成功；
 *  ③ 清空全部先弹确认框，确认后才发清空请求并提示成功；
 *  ④ 未登录显示登录引导且不发请求。
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import React from 'react'
import { render, cleanup, waitFor, act, screen } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'

import SearchHistoryPage from '../page'

const mocks = vi.hoisted(() => ({
  ready: true,
  allow: true,
  confirmResult: true,
  push: vi.fn(),
  calls: [] as string[],
  confirmCalls: [] as Array<Record<string, unknown>>,
  toastSuccess: vi.fn(),
  toastError: vi.fn(),
  items: [
    { id: 's1', query: '跨端共享屏', resultsCount: 12, createdAt: '2026-12-01T08:30:00.000Z' },
    { id: 's2', query: '坏时间', resultsCount: 3, createdAt: 'not-a-date' },
  ],
}))

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string) => key,
  useLocale: () => 'zh-CN',
}))
vi.mock('next/navigation', () => ({
  useRouter: () => ({ back: vi.fn(), push: mocks.push }),
}))
vi.mock('@/hooks/use-auth-gate', () => ({
  useAuthGate: () => ({ ready: mocks.ready, allow: mocks.allow }),
}))
vi.mock('@/hooks/use-confirm', () => ({
  useConfirm: () => ({
    confirm: (config: Record<string, unknown>) => {
      mocks.confirmCalls.push(config)
      return Promise.resolve(mocks.confirmResult)
    },
    ConfirmDialogRenderer: () => null,
  }),
}))
vi.mock('@/components/common', () => ({
  AuthGatePrompt: ({ message }: { message: string }) =>
    React.createElement('div', { 'data-testid': 'auth-gate' }, message),
  PageShell: ({ children }: { children?: React.ReactNode }) =>
    React.createElement('div', null, children),
  BackButton: () => React.createElement('div', { 'data-testid': 'back' }),
}))
vi.mock('@/components/common/ErrorState', () => ({
  ErrorState: ({ message, onRetry }: { message: string; onRetry?: () => void }) =>
    React.createElement('button', { type: 'button', onClick: onRetry }, message),
}))
vi.mock('@/components/common/Toaster', () => ({
  toast: {
    success: (...args: unknown[]) => mocks.toastSuccess(...args),
    error: (...args: unknown[]) => mocks.toastError(...args),
  },
}))
vi.mock('@/components/feedback', () => ({
  Tooltip: ({ children }: { children: React.ReactNode }) =>
    React.createElement(React.Fragment, null, children),
}))
vi.mock('@/lib/api', () => ({
  fetchApi: vi.fn((url: string, init?: { method?: string }) => {
    mocks.calls.push(`${init?.method ?? 'GET'} ${url}`)
    if ((init?.method ?? 'GET') === 'GET') {
      return Promise.resolve({ success: true, data: { list: mocks.items } })
    }
    return Promise.resolve({ success: true, data: {} })
  }),
}))

function renderPage() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    React.createElement(
      QueryClientProvider,
      { client: qc },
      React.createElement(SearchHistoryPage),
    ),
  )
}

afterEach(cleanup)
beforeEach(() => {
  mocks.ready = true
  mocks.allow = true
  mocks.confirmResult = true
  mocks.push.mockClear()
  mocks.calls.length = 0
  mocks.confirmCalls.length = 0
  mocks.toastSuccess.mockClear()
  mocks.toastError.mockClear()
})

describe('搜索历史页（Web 原生）', () => {
  it('展示格式化时间与异常原文，点行带词跳搜索页', async () => {
    renderPage()
    await waitFor(() => expect(screen.getByText('跨端共享屏')).toBeTruthy())
    expect(screen.getByText(/not-a-date/)).toBeTruthy()
    expect(screen.getAllByText(/resultCount/).length).toBeGreaterThan(0)
    await act(async () => {
      screen.getByText('跨端共享屏').click()
    })
    expect(mocks.push).toHaveBeenCalledWith(
      '/search?q=%E8%B7%A8%E7%AB%AF%E5%85%B1%E4%BA%AB%E5%B1%8F',
    )
  })

  it('单条删除按钮常显，点击后调用 DELETE 并提示成功', async () => {
    renderPage()
    await waitFor(() => expect(screen.getByText('跨端共享屏')).toBeTruthy())
    const delBtns = screen.getAllByRole('button', { name: 'delete' })
    expect(delBtns.length).toBe(2)
    expect(delBtns[0]!.className).not.toContain('opacity-0')
    await act(async () => {
      delBtns[0]!.click()
    })
    await waitFor(() => expect(mocks.calls).toContain('DELETE /api/search/history/s1'))
    await waitFor(() => expect(mocks.toastSuccess).toHaveBeenCalledWith('deleteSuccess'))
  })

  it('清空全部先确认，确认后发清空请求并提示成功', async () => {
    renderPage()
    await waitFor(() => expect(screen.getByText('跨端共享屏')).toBeTruthy())
    await act(async () => {
      screen.getByRole('button', { name: 'clearAll' }).click()
    })
    await waitFor(() => expect(mocks.confirmCalls.length).toBe(1))
    expect(mocks.confirmCalls[0]?.title).toBe('clearConfirmTitle')
    await waitFor(() => expect(mocks.calls).toContain('DELETE /api/search/history'))
    await waitFor(() => expect(mocks.toastSuccess).toHaveBeenCalledWith('clearSuccess'))
  })

  it('未登录显示登录引导且不发请求', async () => {
    mocks.allow = false
    renderPage()
    await waitFor(() =>
      expect(screen.getByTestId('auth-gate').textContent).toContain('loginRequired'),
    )
    expect(mocks.calls.length).toBe(0)
  })
})
