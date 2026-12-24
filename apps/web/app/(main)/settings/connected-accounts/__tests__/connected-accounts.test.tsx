// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 已连接账号页 · Web 原生页行为测试。
 *
 * 覆盖：
 *  1. 登录态确认中显加载、不误显登录引导也不发请求；
 *  2. 确未登录显登录引导且不发请求；
 *  3. 已登录加载绑定列表，异常日期不抛错并保留原文；
 *  4. 解绑先弹确认，确认后才 DELETE；
 *  5. 加载失败给出重试入口，重试后恢复。
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import React from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor, cleanup, fireEvent } from '@testing-library/react'

const authGate = vi.hoisted(() => ({ state: { ready: true, allow: true } }))
const fetchApi = vi.hoisted(() => vi.fn())
const toastMock = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }))

vi.mock('@/hooks/use-auth-gate', () => ({ useAuthGate: () => authGate.state }))
vi.mock('@/lib/api', () => ({ fetchApi }))
vi.mock('@/components/common/Toaster', () => ({ toast: toastMock }))
vi.mock('next-intl', () => ({
  useTranslations: (ns?: string) => (key: string, vars?: Record<string, unknown>) =>
    ns ? `${ns}.${key}${vars ? `(${JSON.stringify(vars)})` : ''}` : key,
  useLocale: () => 'zh-CN',
}))
vi.mock('@/components/common', () => ({
  PageShell: ({ children }: { children?: React.ReactNode }) =>
    React.createElement('div', null, children),
  BackButton: () => React.createElement('div', { 'data-testid': 'back' }),
  AuthGatePrompt: ({ message }: { message: string }) =>
    React.createElement('div', { 'data-testid': 'auth-gate' }, message),
}))
vi.mock('@/components/common/ErrorState', () => ({
  ErrorState: ({
    message,
    hint,
    onRetry,
    retryLabel,
  }: {
    message?: string
    hint?: string
    onRetry?: () => void
    retryLabel?: string
  }) =>
    React.createElement(
      'div',
      { 'data-testid': 'error-state' },
      React.createElement('span', null, message),
      hint ? React.createElement('span', null, hint) : null,
      React.createElement('button', { type: 'button', onClick: onRetry }, retryLabel),
    ),
}))
vi.mock('@/components/feedback', () => ({
  ConfirmDialog: (props: {
    open: boolean
    loading?: boolean
    onConfirm: () => void
    onCancel: () => void
  }) =>
    props.open
      ? React.createElement(
          'div',
          { 'data-testid': 'confirm-dialog' },
          React.createElement(
            'button',
            {
              type: 'button',
              'data-testid': 'confirm',
              disabled: !!props.loading,
              onClick: props.onConfirm,
            },
            'confirm',
          ),
          React.createElement(
            'button',
            { type: 'button', 'data-testid': 'cancel', onClick: props.onCancel },
            'cancel',
          ),
        )
      : null,
}))
vi.mock('@ihui/ui-react', () => ({
  Card: ({ children }: { children?: React.ReactNode }) =>
    React.createElement('section', null, children),
  CardHeader: ({ children }: { children?: React.ReactNode }) =>
    React.createElement('div', null, children),
  CardTitle: ({ children }: { children?: React.ReactNode }) =>
    React.createElement('div', null, children),
  CardContent: ({ children }: { children?: React.ReactNode }) =>
    React.createElement('div', null, children),
  Button: ({
    children,
    onClick,
    disabled,
  }: {
    children?: React.ReactNode
    onClick?: () => void
    disabled?: boolean
  }) => React.createElement('button', { type: 'button', onClick, disabled }, children),
}))
vi.mock('lucide-react', () => {
  const Icon = () => React.createElement('svg')
  return { Loader2: Icon, Link2: Icon, Unlink: Icon }
})

import ConnectedAccountsPage from '../page'

const listPayload = {
  success: true,
  data: {
    items: [{ id: 'b1', platform: 'wechat', createdAt: '2026-12-02T08:30:00Z' }],
  },
}

function renderPage() {
  const qc = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0 }, mutations: { retry: false } },
  })
  return render(
    React.createElement(
      QueryClientProvider,
      { client: qc },
      React.createElement(ConnectedAccountsPage),
    ),
  )
}

beforeEach(() => {
  vi.clearAllMocks()
  authGate.state = { ready: true, allow: true }
  fetchApi.mockImplementation((_url: string, init?: { method?: string }) => {
    if (init?.method === 'DELETE') return Promise.resolve({ success: true })
    return Promise.resolve(listPayload)
  })
})

afterEach(() => {
  cleanup()
  authGate.state = { ready: true, allow: true }
})

describe('已连接账号页 · 登录三态与可用性', () => {
  it('登录态确认中显加载，不误显登录引导且不发请求', async () => {
    authGate.state = { ready: false, allow: false }
    renderPage()

    await waitFor(() => expect(screen.getByText('settings.connectedAccountsLoading')).toBeTruthy())
    expect(screen.queryByTestId('auth-gate')).toBeNull()
    expect(fetchApi).not.toHaveBeenCalled()
  })

  it('确未登录显登录引导且不发请求', async () => {
    authGate.state = { ready: true, allow: false }
    renderPage()

    await waitFor(() =>
      expect(screen.getByTestId('auth-gate').textContent).toBe(
        'settings.connectedAccountsLoginRequired',
      ),
    )
    expect(fetchApi).not.toHaveBeenCalled()
  })

  it('已登录展示绑定列表，解绑先确认、确认后发 DELETE', async () => {
    renderPage()

    await waitFor(() => expect(screen.getByText('微信')).toBeTruthy())
    expect(screen.getByText(/2026/)).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: 'settings.connectedAccountsUnbind' }))
    expect(screen.getByTestId('confirm-dialog')).toBeTruthy()
    expect(fetchApi).not.toHaveBeenCalledWith('/auth/bindings/b1', { method: 'DELETE' })

    fireEvent.click(screen.getByTestId('confirm'))
    await waitFor(() =>
      expect(fetchApi).toHaveBeenCalledWith('/auth/bindings/b1', { method: 'DELETE' }),
    )
    await waitFor(() => expect(screen.queryByTestId('confirm-dialog')).toBeNull())
  })

  it('加载失败给出重试入口，重试后恢复列表', async () => {
    fetchApi.mockRejectedValueOnce(new Error('network down')).mockResolvedValueOnce(listPayload)
    renderPage()

    await waitFor(() => expect(screen.getByTestId('error-state')).toBeTruthy())
    expect(screen.getByText('settings.connectedAccountsLoadFailed')).toBeTruthy()
    expect(screen.getByTestId('error-state').textContent).toContain('网络连接异常')

    fireEvent.click(screen.getByText('common.retry'))
    await waitFor(() => expect(screen.getByText('微信')).toBeTruthy())
    expect(fetchApi).toHaveBeenCalledTimes(2)
  })

  it('绑定时间异常时保留原文，不因日期格式化抛错', async () => {
    fetchApi.mockImplementation(() =>
      Promise.resolve({
        success: true,
        data: { items: [{ id: 'b1', platform: 'wechat', createdAt: 'bad-date' }] },
      }),
    )
    renderPage()

    await waitFor(() => expect(screen.getByText(/bad-date/)).toBeTruthy())
    expect(screen.getByText('微信')).toBeTruthy()
  })
})
