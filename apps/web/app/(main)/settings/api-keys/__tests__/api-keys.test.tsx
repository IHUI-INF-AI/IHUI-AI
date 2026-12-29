// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * API 密钥管理页 · 登录三态、去重入口与本地化校验测试。
 *
 * 覆盖：
 *  1. 登录态确认中显加载，不误显登录引导且不拉密钥；
 *  2. 确未登录显登录引导且不拉密钥；
 *  3. 已登录只保留卡片内一个「创建密钥」入口（页头重复按钮已移除）；
 *  4. 最近使用时间异常时保留原文不抛错；
 *  5. 创建弹窗的标题/校验文案已本地化。
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import React from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor, cleanup, fireEvent } from '@testing-library/react'

const authGate = vi.hoisted(() => ({ state: { ready: true, allow: true } }))
const toastMock = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }))
const api = vi.hoisted(() => ({
  fetchApiKeys: vi.fn(),
  createApiKey: vi.fn(),
  deleteApiKey: vi.fn(),
  rotateApiKeySecret: vi.fn(),
}))

vi.mock('@/hooks/use-auth-gate', () => ({ useAuthGate: () => authGate.state }))
vi.mock('../helpers', () => api)
vi.mock('@/components/common/Toaster', () => ({ toast: toastMock }))
vi.mock('@/components/common', () => ({
  AuthGatePrompt: ({ message }: { message: string }) =>
    React.createElement('div', { 'data-testid': 'auth-gate' }, message),
  PageShell: ({ children }: { children?: React.ReactNode }) =>
    React.createElement('div', null, children),
}))
vi.mock('next-intl', () => ({
  useTranslations: (ns?: string) => (key: string, vars?: Record<string, unknown>) => {
    const full = ns ? `${ns}.${key}` : key
    return vars ? `${full}(${Object.values(vars).join('|')})` : full
  },
  useLocale: () => 'zh-CN',
}))
vi.mock('@/components/feedback', () => ({
  Tooltip: ({ children }: { children?: React.ReactNode }) =>
    React.createElement(React.Fragment, null, children),
}))
vi.mock('@/components/common/row-delete-button', () => ({
  RowDeleteButton: ({ onClick, disabled }: { onClick?: () => void; disabled?: boolean }) =>
    React.createElement('button', { type: 'button', 'data-testid': 'delete', onClick, disabled }),
}))
vi.mock('@ihui/ui-react', () => ({
  Button: ({
    children,
    onClick,
    disabled,
    type,
  }: {
    children?: React.ReactNode
    onClick?: () => void
    disabled?: boolean
    type?: 'button' | 'submit'
  }) => React.createElement('button', { type: type ?? 'button', onClick, disabled }, children),
  Dialog: ({ open, children }: { open?: boolean; children?: React.ReactNode }) =>
    open ? React.createElement('div', { role: 'dialog' }, children) : null,
  DialogContent: ({ children }: { children?: React.ReactNode }) =>
    React.createElement('div', null, children),
  DialogHeader: ({ children }: { children?: React.ReactNode }) =>
    React.createElement('div', null, children),
  DialogTitle: ({ children }: { children?: React.ReactNode }) =>
    React.createElement('div', null, children),
  DialogFooter: ({ children }: { children?: React.ReactNode }) =>
    React.createElement('div', null, children),
  Card: ({ children }: { children?: React.ReactNode }) =>
    React.createElement('section', null, children),
  CardHeader: ({ children }: { children?: React.ReactNode }) =>
    React.createElement('div', null, children),
  CardTitle: ({ children }: { children?: React.ReactNode }) =>
    React.createElement('div', null, children),
  CardContent: ({ children }: { children?: React.ReactNode }) =>
    React.createElement('div', null, children),
  Badge: ({ children }: { children?: React.ReactNode }) =>
    React.createElement('span', null, children),
  Input: (props: React.InputHTMLAttributes<HTMLInputElement>) =>
    React.createElement('input', props),
  Label: ({ children, htmlFor }: { children?: React.ReactNode; htmlFor?: string }) =>
    React.createElement('label', { htmlFor }, children),
  Checkbox: ({
    checked,
    onCheckedChange,
  }: {
    checked?: boolean
    onCheckedChange?: (v: boolean) => void
  }) =>
    React.createElement('input', {
      type: 'checkbox',
      checked: !!checked,
      onChange: (e: React.ChangeEvent<HTMLInputElement>) => onCheckedChange?.(e.target.checked),
    }),
}))
vi.mock('lucide-react', () => {
  const Icon = () => React.createElement('svg')
  return {
    KeyRound: Icon,
    Loader2: Icon,
    Plus: Icon,
    RefreshCw: Icon,
    AlertTriangle: Icon,
    Check: Icon,
    Copy: Icon,
  }
})

import ApiKeysSettingsPage from '../page'

const keyItem = {
  id: 'k1',
  name: '生产密钥',
  key: 'sk-1234567890abcdef',
  status: 'active',
  permissions: ['chat:read'],
  lastUsedAt: '2026-12-01T08:30:00Z',
  rateLimit: 60,
  createdAt: '2026-11-01T08:30:00Z',
}

function renderPage() {
  const qc = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0 }, mutations: { retry: false } },
  })
  return render(
    React.createElement(
      QueryClientProvider,
      { client: qc },
      React.createElement(ApiKeysSettingsPage),
    ),
  )
}

beforeEach(() => {
  vi.clearAllMocks()
  authGate.state = { ready: true, allow: true }
  api.fetchApiKeys.mockResolvedValue([keyItem])
})

afterEach(() => {
  cleanup()
  authGate.state = { ready: true, allow: true }
})

describe('API 密钥管理页 · 登录三态与体验清理', () => {
  it('登录态确认中显加载，不误显登录引导且不拉密钥', async () => {
    authGate.state = { ready: false, allow: false }
    renderPage()

    await waitFor(() => expect(screen.getByText('common.loading')).toBeTruthy())
    expect(screen.queryByTestId('auth-gate')).toBeNull()
    expect(api.fetchApiKeys).not.toHaveBeenCalled()
  })

  it('确未登录显登录引导且不拉密钥', async () => {
    authGate.state = { ready: true, allow: false }
    renderPage()

    await waitFor(() =>
      expect(screen.getByTestId('auth-gate').textContent).toBe('apiKeysPage.loginRequired'),
    )
    expect(api.fetchApiKeys).not.toHaveBeenCalled()
  })

  it('已登录只保留卡片内一个创建密钥入口，页头不再重复放按钮', async () => {
    renderPage()

    await waitFor(() => expect(screen.getByText('生产密钥')).toBeTruthy())
    expect(screen.getByText('apiKeysPage.pageTitle')).toBeTruthy()
    expect(screen.getByText('apiKeysPage.pageSubtitle')).toBeTruthy()
    expect(screen.getAllByText('apiKeysPage.createKey')).toHaveLength(1)
  })

  it('最近使用时间异常时保留原文且不抛错', async () => {
    api.fetchApiKeys.mockResolvedValue([{ ...keyItem, lastUsedAt: 'bad-time' }])
    renderPage()

    await waitFor(() => expect(screen.getByText(/bad-time/)).toBeTruthy())
    expect(screen.getByText('生产密钥')).toBeTruthy()
  })

  it('创建弹窗校验文案走本地化键', async () => {
    renderPage()
    await waitFor(() => expect(screen.getByText('生产密钥')).toBeTruthy())

    fireEvent.click(screen.getByText('apiKeysPage.createKey'))
    expect(screen.getByText('apiKeysPage.createDialogTitle')).toBeTruthy()
    expect(screen.getByText('apiKeysPage.nameLabel')).toBeTruthy()
    expect(screen.getByText('apiKeysPage.permissionsLabel')).toBeTruthy()

    fireEvent.click(screen.getByText('common.save'))
    await waitFor(() => expect(toastMock.error).toHaveBeenCalledWith('apiKeysPage.nameRequired'))
    expect(api.createApiKey).not.toHaveBeenCalled()
  })
})
