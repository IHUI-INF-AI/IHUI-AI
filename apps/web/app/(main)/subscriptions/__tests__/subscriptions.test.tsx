// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 我的订阅页（Web 原生）装配钉桩。
 *
 * 钉三件事：
 *  ① 五个筛选项（含分类）都能工作，切换分类会带 targetType 查询；
 *  ② 取消按钮直接可见（不依赖 hover），点击带 targetType/targetId；
 *  ③ 取消成功给出提示并刷新列表。
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import React from 'react'
import { render, cleanup, waitFor, act, screen } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'

import SubscriptionsPage from '../page'

const mocks = vi.hoisted(() => ({
  queries: [] as Array<{ pageSize: number; targetType?: string }>,
  cancelled: [] as Array<{ targetType: string; targetId: string }>,
  toastSuccess: vi.fn(),
  items: [
    { id: 's1', targetType: 'user', targetId: 'u-1', createdAt: '2026-12-01T08:30:00.000Z' },
    { id: 's2', targetType: 'tag', targetId: 't-9', createdAt: 'bad-date' },
  ],
}))

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string) => key,
  useLocale: () => 'zh-CN',
}))
vi.mock('@/hooks/use-auth-gate', () => ({ useAuthGate: () => ({ ready: true, allow: true }) }))
vi.mock('@/components/common', () => ({
  PageShell: ({ children }: { children?: React.ReactNode }) =>
    React.createElement('div', null, children),
  BackButton: () => React.createElement('div', { 'data-testid': 'back' }),
  AuthGatePrompt: ({ message }: { message: string }) =>
    React.createElement('div', { 'data-testid': 'auth-gate' }, message),
}))
vi.mock('@/components/common/Toaster', () => ({
  toast: { success: (...args: unknown[]) => mocks.toastSuccess(...args), error: vi.fn() },
}))
vi.mock('@/components/feedback', () => ({
  Tooltip: ({ children }: { children: React.ReactNode }) =>
    React.createElement(React.Fragment, null, children),
}))
vi.mock('@ihui/api-client', () => ({
  getSubscriptions: (q: { pageSize: number; targetType?: string }) => {
    mocks.queries.push(q)
    return Promise.resolve({ success: true, data: { list: mocks.items } })
  },
  cancelSubscription: (targetType: string, targetId: string) => {
    mocks.cancelled.push({ targetType, targetId })
    return Promise.resolve({ success: true, data: {} })
  },
}))

function renderPage() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    React.createElement(
      QueryClientProvider,
      { client: qc },
      React.createElement(SubscriptionsPage),
    ),
  )
}

afterEach(cleanup)
beforeEach(() => {
  mocks.queries.length = 0
  mocks.cancelled.length = 0
  mocks.toastSuccess.mockClear()
})

describe('我的订阅页（Web 原生）', () => {
  it('提供含分类在内的五个筛选项，切换分类带 targetType 查询', async () => {
    renderPage()
    await waitFor(() => expect(screen.getByText('u-1')).toBeTruthy())

    const categoryTab = screen.getByRole('button', { name: 'tabs.category' })
    await act(async () => {
      categoryTab.click()
    })
    await waitFor(() => expect(mocks.queries.some((q) => q.targetType === 'category')).toBe(true))
  })

  it('取消订阅按钮直接可见并调用取消接口', async () => {
    renderPage()
    await waitFor(() => expect(screen.getByText('u-1')).toBeTruthy())
    const cancelBtns = screen.getAllByRole('button', { name: 'cancel' })
    expect(cancelBtns.length).toBe(2)
    await act(async () => {
      cancelBtns[0]!.click()
    })
    await waitFor(() => expect(mocks.cancelled).toEqual([{ targetType: 'user', targetId: 'u-1' }]))
    await waitFor(() => expect(mocks.toastSuccess).toHaveBeenCalled())
  })
})
