// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 账号与安全五页 · 登录态门三态与本地化/错误重试行为测试
 *
 * 覆盖：账号注销、登录会话、安全日志、登录管理、数据导出。
 * 核心断言：
 *   - ready=false ⇒ 加载态，不误显登录引导，不发注定 401 的请求；
 *   - ready=true ∧ allow=false ⇒ 显本页专属登录引导，不渲染操作按钮/标签页/分页条，不发请求；
 *   - allow=true ⇒ 正常拉取；失败显统一错误态且重试文案走 common.retry，重试有效；
 *   - 异常日期安全回落原文，不因无效时间崩溃。
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import React from 'react'
import { render, screen, waitFor, cleanup, fireEvent } from '@testing-library/react'

const authGate = vi.hoisted(() => ({
  state: { ready: true, allow: true } as { ready: boolean; allow: boolean },
}))
const fetchApi = vi.hoisted(() => vi.fn())
const mocks = vi.hoisted(() => ({
  toast: { success: vi.fn(), error: vi.fn(), info: vi.fn() },
  fetchLoginPreferences: vi.fn(),
  saveLoginPreferences: vi.fn(),
  getMfaStatus: vi.fn(),
  setupMfa: vi.fn(),
  enableMfa: vi.fn(),
  disableMfa: vi.fn(),
  getMfaRecoveryCodes: vi.fn(),
  startAutoRefresh: vi.fn(),
  stopAutoRefresh: vi.fn(),
  copyTextToClipboard: vi.fn(),
  hasAnyRememberedPassword: vi.fn(() => false),
  purgeRememberedPasswordVault: vi.fn(),
}))
const authStoreMock = vi.hoisted(() => {
  const state = { user: { phone: '13800138000' } }
  const fn = (selector?: (s: typeof state) => unknown) => (selector ? selector(state) : state)
  ;(fn as unknown as Record<string, unknown>).getState = () => ({ logout: vi.fn() })
  return fn
})
// 翻译器按命名空间缓存稳定引用：页面 effect 依赖 t，每次渲染换新函数会导致重复拉取
const i18n = vi.hoisted(() => {
  const cache = new Map<string, (key: string) => string>()
  return {
    translate(ns: string) {
      let fn = cache.get(ns)
      if (!fn) {
        fn = (key: string) => `${ns}.${key}`
        cache.set(ns, fn)
      }
      return fn
    },
  }
})

vi.mock('@/hooks/use-auth-gate', () => ({
  useAuthGate: () => authGate.state,
}))
vi.mock('@/lib/api', () => ({ fetchApi }))
vi.mock('next-intl', () => ({
  useTranslations: (ns: string) => i18n.translate(ns),
  useLocale: () => 'zh-CN',
}))
vi.mock('@/stores/auth', () => ({ useAuthStore: authStoreMock }))
vi.mock('@/hooks/use-deadline-countdown', () => ({ useDeadlineCountdown: () => 0 }))
vi.mock('@/lib/edu', () => ({ buildQs: () => '' }))
vi.mock('@/lib/format', () => ({
  formatLocaleDateTimeSecondsOrRaw: (value: unknown) => String(value ?? ''),
}))
vi.mock('@/lib/login-preferences', () => ({
  fetchLoginPreferences: mocks.fetchLoginPreferences,
  saveLoginPreferences: mocks.saveLoginPreferences,
}))
vi.mock('@/lib/tokenUtils', () => ({
  startAutoRefresh: mocks.startAutoRefresh,
  stopAutoRefresh: mocks.stopAutoRefresh,
}))
vi.mock('@ihui/api-client', () => ({
  getMfaStatus: mocks.getMfaStatus,
  setupMfa: mocks.setupMfa,
  enableMfa: mocks.enableMfa,
  disableMfa: mocks.disableMfa,
  getMfaRecoveryCodes: mocks.getMfaRecoveryCodes,
}))
vi.mock('@/lib/clipboard', () => ({ copyTextToClipboard: mocks.copyTextToClipboard }))
vi.mock('@/components/common/row-delete-button', () => ({
  RowDeleteButton: ({
    children,
    onClick,
  }: {
    children?: React.ReactNode
    onClick?: () => void
  }) => (
    <button type="button" onClick={onClick}>
      {children}
    </button>
  ),
}))
vi.mock('@/components/feedback', () => ({
  Alert: ({ title, description }: { title?: string; description?: string }) => (
    <div data-testid="alert">
      <span>{title}</span>
      <span>{description}</span>
    </div>
  ),
  Tooltip: ({ children }: { children?: React.ReactNode }) => <span>{children}</span>,
}))
vi.mock('@/components/form', () => ({
  Input: (props: React.InputHTMLAttributes<HTMLInputElement>) => <input {...props} />,
}))
vi.mock('@/components/ui/password-input', () => ({
  PasswordInput: (props: React.InputHTMLAttributes<HTMLInputElement>) => (
    <input type="password" {...props} />
  ),
}))
vi.mock('@/components/common', () => ({
  AuthGatePrompt: ({ message }: { message: string }) => (
    <div data-testid="auth-gate">{message}</div>
  ),
  ListPager: ({ summary }: { summary?: string }) => <div data-testid="list-pager">{summary}</div>,
  PageShell: ({ children }: { children?: React.ReactNode }) => <div>{children}</div>,
  toast: mocks.toast,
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
  }) => (
    <div data-testid="error-state">
      <span>{message}</span>
      <span>{hint}</span>
      {onRetry && (
        <button type="button" onClick={onRetry}>
          {retryLabel}
        </button>
      )}
    </div>
  ),
}))
vi.mock('@ihui/ui-react', () => ({
  Loading: () => <div data-testid="loading" />,
  StatusPill: ({ children }: { children?: React.ReactNode }) => <span>{children}</span>,
  Card: ({ children }: { children?: React.ReactNode }) => <div>{children}</div>,
  CardHeader: ({ children }: { children?: React.ReactNode }) => <div>{children}</div>,
  CardTitle: ({ children }: { children?: React.ReactNode }) => <div>{children}</div>,
  CardContent: ({ children }: { children?: React.ReactNode }) => <div>{children}</div>,
  Button: ({
    children,
    onClick,
    disabled,
  }: {
    children?: React.ReactNode
    onClick?: () => void
    disabled?: boolean
  }) => (
    <button type="button" onClick={onClick} disabled={disabled}>
      {children}
    </button>
  ),
  Switch: ({
    checked,
    onCheckedChange,
  }: {
    checked?: boolean
    onCheckedChange?: (value: boolean) => void
  }) => (
    <button
      type="button"
      role="switch"
      aria-checked={Boolean(checked)}
      onClick={() => onCheckedChange?.(!checked)}
    />
  ),
  Table: ({ children }: { children?: React.ReactNode }) => <table>{children}</table>,
  TableHeader: ({ children }: { children?: React.ReactNode }) => <thead>{children}</thead>,
  TableBody: ({ children }: { children?: React.ReactNode }) => <tbody>{children}</tbody>,
  TableRow: ({ children }: { children?: React.ReactNode }) => <tr>{children}</tr>,
  TableHead: ({ children }: { children?: React.ReactNode }) => <th>{children}</th>,
  TableCell: ({ children }: { children?: React.ReactNode }) => <td>{children}</td>,
  Dialog: ({ open, children }: { open?: boolean; children?: React.ReactNode }) =>
    open ? <div role="dialog">{children}</div> : null,
  DialogContent: ({ children }: { children?: React.ReactNode }) => <div>{children}</div>,
  DialogHeader: ({ children }: { children?: React.ReactNode }) => <div>{children}</div>,
  DialogTitle: ({ children }: { children?: React.ReactNode }) => <div>{children}</div>,
  DialogFooter: ({ children }: { children?: React.ReactNode }) => <div>{children}</div>,
  Badge: ({ children }: { children?: React.ReactNode }) => <span>{children}</span>,
  Label: ({ children, htmlFor }: { children?: React.ReactNode; htmlFor?: string }) => (
    <label htmlFor={htmlFor}>{children}</label>
  ),
  Input: (props: React.InputHTMLAttributes<HTMLInputElement>) => <input {...props} />,
  QrImage: () => <div data-testid="qr" />,
  TapTarget: ({ children, onClick }: { children?: React.ReactNode; onClick?: () => void }) => (
    <button type="button" onClick={onClick}>
      {children}
    </button>
  ),
  hasAnyRememberedPassword: mocks.hasAnyRememberedPassword,
  purgeRememberedPasswordVault: mocks.purgeRememberedPasswordVault,
}))
vi.mock('lucide-react', () => {
  const Icon = (props: React.SVGProps<SVGSVGElement>) => <svg {...props} />
  return {
    AlertTriangle: Icon,
    Send: Icon,
    Loader2: Icon,
    CheckCircle2: Icon,
    KeyRound: Icon,
    ShieldCheck: Icon,
    LogOut: Icon,
    FileJson: Icon,
    FileText: Icon,
    Download: Icon,
    RefreshCw: Icon,
    LogIn: Icon,
    Copy: Icon,
    Check: Icon,
  }
})

import AccountDeletionPage from '../account-deletion/page'
import AuthorizationsPage from '../authorizations/page'
import SecurityLogPage from '../security-log/page'
import DataExportPage from '../data-export/page'
import LoginSecurityPage from '../login-security/page'

describe('设置账号与安全页 · 登录态门与本地化行为', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    authGate.state = { ready: true, allow: true }
    fetchApi.mockResolvedValue({ success: true, data: {} })
    mocks.fetchLoginPreferences.mockResolvedValue({ autoLogin: false, autoRenew: true })
    mocks.saveLoginPreferences.mockImplementation(async (next: Record<string, unknown>) => next)
    mocks.getMfaStatus.mockResolvedValue({
      success: true,
      data: { enabled: false, enabledAt: null, backupCodesRemaining: 0 },
    })
  })

  afterEach(() => {
    cleanup()
    authGate.state = { ready: true, allow: true }
  })

  describe('账号注销', () => {
    it('登录态确认中显加载而非登录引导，且不发请求', async () => {
      authGate.state = { ready: false, allow: false }
      render(<AccountDeletionPage />)
      await waitFor(() => expect(screen.getByText('settings.activityLoading')).toBeTruthy())
      expect(screen.queryByTestId('auth-gate')).toBeNull()
      expect(fetchApi).not.toHaveBeenCalled()
    })

    it('确未登录显本页专属引导，不发请求', async () => {
      authGate.state = { ready: true, allow: false }
      render(<AccountDeletionPage />)
      await waitFor(() =>
        expect(screen.getByTestId('auth-gate').textContent).toBe(
          'settings.accountDeletionLoginRequired',
        ),
      )
      expect(fetchApi).not.toHaveBeenCalled()
    })

    it('允许访问时查询状态并把异常日期安全回落原文', async () => {
      fetchApi.mockResolvedValue({
        success: true,
        data: { isScheduled: true, scheduledDate: 'not-a-date', canCancel: true },
      })
      render(<AccountDeletionPage />)
      await waitFor(() => expect(fetchApi).toHaveBeenCalledWith('/settings/delete-account/status'))
      await waitFor(() => expect(screen.getByText('not-a-date')).toBeTruthy())
    })

    it('状态查询失败显统一错误态，重试文案走本地化且重试生效', async () => {
      fetchApi.mockRejectedValueOnce(new Error('boom')).mockResolvedValueOnce({
        success: true,
        data: { isScheduled: false, scheduledDate: null, canCancel: true },
      })
      render(<AccountDeletionPage />)
      await waitFor(() => expect(screen.getByTestId('error-state')).toBeTruthy())
      fireEvent.click(screen.getByRole('button', { name: 'common.retry' }))
      await waitFor(() => expect(fetchApi).toHaveBeenCalledTimes(2))
    })
  })

  describe('登录会话', () => {
    it('登录态确认中显加载且不发请求', async () => {
      authGate.state = { ready: false, allow: false }
      render(<AuthorizationsPage />)
      await waitFor(() => expect(screen.getByText('settings.activityLoading')).toBeTruthy())
      expect(screen.queryByTestId('auth-gate')).toBeNull()
      expect(fetchApi).not.toHaveBeenCalled()
    })

    it('确未登录显本页专属引导，不显示分页条', async () => {
      authGate.state = { ready: true, allow: false }
      render(<AuthorizationsPage />)
      await waitFor(() =>
        expect(screen.getByTestId('auth-gate').textContent).toBe(
          'settings.authorizationsLoginRequired',
        ),
      )
      expect(screen.queryByTestId('list-pager')).toBeNull()
      expect(fetchApi).not.toHaveBeenCalled()
    })

    it('失败时重试文案本地化，重试后展示会话分页', async () => {
      fetchApi.mockRejectedValueOnce(new Error('fail')).mockResolvedValueOnce({
        success: true,
        data: {
          list: [
            {
              id: 's1',
              createdAt: '2026-01-01T00:00:00Z',
              expiresAt: '2099-01-01T00:00:00Z',
              familyId: 'f1',
            },
          ],
          total: 1,
        },
      })
      render(<AuthorizationsPage />)
      await waitFor(() => expect(screen.getByRole('button', { name: 'common.retry' })).toBeTruthy())
      fireEvent.click(screen.getByRole('button', { name: 'common.retry' }))
      await waitFor(() => expect(fetchApi).toHaveBeenCalledTimes(2))
      await waitFor(() => expect(screen.getByTestId('list-pager')).toBeTruthy())
      expect(screen.queryByText('重试')).toBeNull()
    })
  })

  describe('安全日志', () => {
    it('登录态确认中显加载，标签页不提前出现', async () => {
      authGate.state = { ready: false, allow: false }
      render(<SecurityLogPage />)
      await waitFor(() => expect(screen.getByText('settings.activityLoading')).toBeTruthy())
      expect(screen.queryByText('settings.loginHistory.allTypes')).toBeNull()
      expect(fetchApi).not.toHaveBeenCalled()
    })

    it('确未登录显本页专属引导且不显示标签页、分页条', async () => {
      authGate.state = { ready: true, allow: false }
      render(<SecurityLogPage />)
      await waitFor(() =>
        expect(screen.getByTestId('auth-gate').textContent).toBe(
          'settings.securityLogLoginRequired',
        ),
      )
      expect(screen.queryByText('settings.loginHistory.allTypes')).toBeNull()
      expect(screen.queryByTestId('list-pager')).toBeNull()
      expect(fetchApi).not.toHaveBeenCalled()
    })

    it('加载失败显统一错误态并可用本地化重试恢复', async () => {
      fetchApi
        .mockRejectedValueOnce(new Error('fail'))
        .mockResolvedValueOnce({ success: true, data: { list: [], total: 0 } })
      render(<SecurityLogPage />)
      await waitFor(() => expect(screen.getByRole('button', { name: 'common.retry' })).toBeTruthy())
      fireEvent.click(screen.getByRole('button', { name: 'common.retry' }))
      await waitFor(() => expect(fetchApi).toHaveBeenCalledTimes(2))
      await waitFor(() => expect(screen.getByText('settings.activityEmpty')).toBeTruthy())
    })
  })

  describe('数据导出', () => {
    it('登录态确认中显加载，不展示导出按钮', async () => {
      authGate.state = { ready: false, allow: false }
      render(<DataExportPage />)
      await waitFor(() => expect(screen.getByText('settings.activityLoading')).toBeTruthy())
      expect(screen.queryByText('settings.download')).toBeNull()
      expect(fetchApi).not.toHaveBeenCalled()
    })

    it('确未登录显本页专属引导，导出按钮不可见也不发请求', async () => {
      authGate.state = { ready: true, allow: false }
      render(<DataExportPage />)
      await waitFor(() =>
        expect(screen.getByTestId('auth-gate').textContent).toBe(
          'settings.dataExportLoginRequired',
        ),
      )
      expect(screen.queryByText('settings.download')).toBeNull()
      expect(fetchApi).not.toHaveBeenCalled()
    })

    it('允许访问时展示导出卡，查询失败可重试并安全回落异常日期', async () => {
      fetchApi.mockRejectedValueOnce(new Error('fail')).mockResolvedValueOnce({
        success: true,
        data: {
          taskId: 't1',
          status: 'completed',
          url: 'https://example.com/export.json',
          exportedAt: 'bad-date',
        },
      })
      render(<DataExportPage />)
      await waitFor(() => expect(screen.getByRole('button', { name: 'common.retry' })).toBeTruthy())
      fireEvent.click(screen.getByRole('button', { name: 'common.retry' }))
      await waitFor(() => expect(fetchApi).toHaveBeenCalledTimes(2))
      await waitFor(() => expect(screen.getByText('bad-date')).toBeTruthy())
      expect(screen.getAllByText('settings.download').length).toBeGreaterThan(0)
    })
  })

  describe('登录管理', () => {
    it('登录态确认中显加载，不提前拉取偏好/MFA/通行密钥', async () => {
      authGate.state = { ready: false, allow: false }
      render(<LoginSecurityPage />)
      await waitFor(() => expect(screen.getByText('settings.activityLoading')).toBeTruthy())
      expect(screen.queryByTestId('auth-gate')).toBeNull()
      expect(mocks.fetchLoginPreferences).not.toHaveBeenCalled()
      expect(mocks.getMfaStatus).not.toHaveBeenCalled()
      expect(fetchApi).not.toHaveBeenCalled()
    })

    it('确未登录显本页专属引导，不提前拉取任何账号数据', async () => {
      authGate.state = { ready: true, allow: false }
      render(<LoginSecurityPage />)
      await waitFor(() =>
        expect(screen.getByTestId('auth-gate').textContent).toBe(
          'settings.loginSecurityLoginRequired',
        ),
      )
      expect(mocks.fetchLoginPreferences).not.toHaveBeenCalled()
      expect(mocks.getMfaStatus).not.toHaveBeenCalled()
      expect(fetchApi).not.toHaveBeenCalled()
    })

    it('允许访问后进入正文并拉取偏好、MFA 与通行密钥', async () => {
      fetchApi.mockResolvedValue({ success: true, data: { credentials: [] } })
      render(<LoginSecurityPage />)
      await waitFor(() => expect(mocks.fetchLoginPreferences).toHaveBeenCalledTimes(1))
      await waitFor(() => expect(mocks.getMfaStatus).toHaveBeenCalledTimes(1))
      await waitFor(() => expect(fetchApi).toHaveBeenCalledWith('/api/auth/passkey/credentials'))
      expect(screen.queryByTestId('auth-gate')).toBeNull()
    })
  })
})
