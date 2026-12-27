// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 浏览历史页（Web 原生）装配钉桩。
 *
 * 钉五件事：
 *  ① 登录态未就绪时只显示校验中，不误显登录引导、不发请求；
 *  ② 确认未登录显示登录引导且不发请求；
 *  ③ 列表类型走文案、异常日期保留原文、项目类可直达工作区；
 *  ④ 清空需确认，成功后提示并清空列表；
 *  ⑤ 加载失败可重试。
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import React from 'react'
import { render, cleanup, waitFor, act, screen } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'

import MemberHistoryPage from '../page'

const mocks = vi.hoisted(() => ({
  ready: true,
  allow: true,
  confirmResult: true,
  listCalls: 0,
  clearCalls: 0,
  failList: false,
  confirmCalls: [] as Array<Record<string, unknown>>,
  toastSuccess: vi.fn(),
  toastError: vi.fn(),
  items: [
    {
      id: 'h1',
      targetType: 'project',
      targetId: 'p1',
      title: '项目甲',
      visitedAt: '2026-12-01T08:30:00.000Z',
    },
    {
      id: 'h2',
      targetType: 'post',
      targetId: 'post1',
      title: null,
      visitedAt: 'not-a-date',
    },
  ],
}))

vi.mock('next-intl', () => ({
  useTranslations: (ns?: string) => (key: string) => (ns ? `${ns}.${key}` : key),
  useLocale: () => 'zh-CN',
}))
vi.mock('next/link', () => ({
  default: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) =>
    React.createElement('a', { href, ...rest }, children),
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
  BackButton: () => null,
  PageShell: ({ children }: { children: React.ReactNode }) =>
    React.createElement('div', null, children),
}))
vi.mock('@/components/common/ErrorState', () => ({
  ErrorState: ({ message, onRetry }: { message: string; onRetry?: () => void }) =>
    React.createElement('button', { type: 'button', onClick: onRetry }, message),
}))
vi.mock('@/components/common/row-delete-button', () => ({
  RowDeleteButton: ({
    children,
    onClick,
    disabled,
  }: {
    children: React.ReactNode
    onClick?: () => void
    disabled?: boolean
  }) =>
    React.createElement('button', { type: 'button', onClick, disabled }, children),
}))
vi.mock('@/components/common/Toaster', () => ({
  toast: {
    success: (...args: unknown[]) => mocks.toastSuccess(...args),
    error: (...args: unknown[]) => mocks.toastError(...args),
  },
}))
vi.mock('@ihui/api-client', () => ({
  listBrowseHistory: () => {
    mocks.listCalls += 1
    if (mocks.failList) return Promise.resolve({ success: false, error: 'boom' })
    return Promise.resolve({ success: true, data: { list: mocks.items } })
  },
  clearBrowseHistory: () => {
    mocks.clearCalls += 1
    return Promise.resolve({ success: true, data: {} })
  },
}))

function renderPage() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    React.createElement(QueryClientProvider, { client: qc }, React.createElement(MemberHistoryPage)),
  )
}

afterEach(cleanup)
beforeEach(() => {
  mocks.ready = true
  mocks.allow = true
  mocks.confirmResult = true
  mocks.listCalls = 0
  mocks.clearCalls = 0
  mocks.failList = false
  mocks.confirmCalls.length = 0
  mocks.toastSuccess.mockClear()
  mocks.toastError.mockClear()
})

describe('浏览历史页（Web 原生）', () => {
  it('登录态未就绪时只显示校验中，不误显登录引导、不发请求', async () => {
    mocks.ready = false
    mocks.allow = false
    renderPage()
    await waitFor(() => expect(screen.getByText('browseHistory.checkingAuth')).toBeTruthy())
    expect(screen.queryByTestId('auth-gate')).toBeNull()
    expect(mocks.listCalls).toBe(0)
  })

  it('未登录显示登录引导且不发请求', async () => {
    mocks.allow = false
    renderPage()
    await waitFor(() =>
      expect(screen.getByTestId('auth-gate').textContent).toContain('browseHistory.loginRequired'),
    )
    expect(mocks.listCalls).toBe(0)
  })

  it('列表类型走文案、异常日期保留原文、项目可直达工作区', async () => {
    renderPage()
    await waitFor(() => expect(screen.getByText('项目甲')).toBeTruthy())
    expect(screen.getByText('browseHistory.types.project')).toBeTruthy()
    expect(screen.getByText('browseHistory.types.post')).toBeTruthy()
    expect(screen.queryByText('project')).toBeNull()
    expect(screen.getByText(/not-a-date/)).toBeTruthy()
    expect(screen.getByText('项目甲').closest('a')?.getAttribute('href')).toBe('/workspace/p1')
    expect(screen.getByText('post1').closest('a')).toBeNull()
  })

  it('清空需确认，成功后提示', async () => {
    renderPage()
    await waitFor(() => expect(screen.getByText('browseHistory.clearAll')).toBeTruthy())
    await act(async () => {
      screen.getByText('browseHistory.clearAll').closest('button')!.click()
    })
    await waitFor(() => expect(mocks.confirmCalls.length).toBe(1))
    expect(mocks.confirmCalls[0]?.title).toBe('browseHistory.clearConfirmTitle')
    await waitFor(() => expect(mocks.clearCalls).toBe(1))
    await waitFor(() => expect(mocks.toastSuccess).toHaveBeenCalledWith('browseHistory.clearSuccess'))
  })

  it('加载失败可重试', async () => {
    mocks.failList = true
    renderPage()
    await waitFor(() => expect(screen.getByText('browseHistory.loadFailed')).toBeTruthy())
    mocks.failList = false
    await act(async () => {
      screen.getByText('browseHistory.loadFailed').click()
    })
    await waitFor(() => expect(screen.getByText('项目甲')).toBeTruthy())
  })
})
