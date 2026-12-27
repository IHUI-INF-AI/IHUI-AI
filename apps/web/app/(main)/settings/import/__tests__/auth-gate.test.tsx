// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 数据导入页 · CLI 配置导入区登录三态测试。
 *
 * 立因：CLI 导入区原先只把 allow 传给查询 enabled，界面照常渲染表单；
 * 未登录用户能选来源、传文件并点解析，最后才吃 401。现补登录三态门。
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import React from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor, cleanup } from '@testing-library/react'

const authGate = vi.hoisted(() => ({ state: { ready: true, allow: true } }))
const helpers = vi.hoisted(() => ({
  fetchSources: vi.fn(),
  fetchHistory: vi.fn(),
  parseFile: vi.fn(),
  commitImport: vi.fn(),
  formatSize: (n: number) => `${n} B`,
  sourceLabelKey: (s: string) => `cliImport.source.${s}`,
}))

vi.mock('@/hooks/use-auth-gate', () => ({ useAuthGate: () => authGate.state }))
vi.mock('../helpers', () => helpers)
vi.mock('../conversation-import-panel', () => ({
  ConversationImportPanel: () =>
    React.createElement('div', { 'data-testid': 'conversation-panel' }),
}))
vi.mock('next-intl', () => ({
  useTranslations: (ns?: string) => (key: string) => (ns ? `${ns}.${key}` : key),
}))
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }))
vi.mock('@/components/common', () => ({
  AuthGatePrompt: ({ message }: { message: string }) =>
    React.createElement('div', { 'data-testid': 'auth-gate' }, message),
  PageShell: ({ children }: { children?: React.ReactNode }) =>
    React.createElement('div', null, children),
}))
vi.mock('@/components/feedback', () => ({
  Alert: ({ title }: { title?: string }) => React.createElement('div', null, title),
}))
vi.mock('@ihui/ui-react', () => ({
  Button: ({
    children,
    onClick,
    disabled,
  }: {
    children?: React.ReactNode
    onClick?: () => void
    disabled?: boolean
  }) => React.createElement('button', { type: 'button', onClick, disabled }, children),
  Card: ({ children }: { children?: React.ReactNode }) =>
    React.createElement('section', null, children),
  CardContent: ({ children }: { children?: React.ReactNode }) =>
    React.createElement('div', null, children),
  SelectableCard: ({ children, onClick }: { children?: React.ReactNode; onClick?: () => void }) =>
    React.createElement('button', { type: 'button', onClick }, children),
  Tabs: ({ children }: { children?: React.ReactNode }) =>
    React.createElement('div', null, children),
  TabsList: ({ children }: { children?: React.ReactNode }) =>
    React.createElement('div', null, children),
  TabsTrigger: ({ children }: { children?: React.ReactNode }) =>
    React.createElement('div', null, children),
  TabsContent: ({ children }: { children?: React.ReactNode }) =>
    React.createElement('div', null, children),
}))
vi.mock('lucide-react', () => {
  const Icon = () => React.createElement('svg')
  return {
    CheckCircle2: Icon,
    FileUp: Icon,
    History: Icon,
    Loader2: Icon,
    PackagePlus: Icon,
    Upload: Icon,
    AlertTriangle: Icon,
  }
})

import ImportPage from '../page'

function renderPage() {
  const qc = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0 }, mutations: { retry: false } },
  })
  return render(
    React.createElement(QueryClientProvider, { client: qc }, React.createElement(ImportPage)),
  )
}

beforeEach(() => {
  vi.clearAllMocks()
  authGate.state = { ready: true, allow: true }
  helpers.fetchSources.mockResolvedValue({ sources: [] })
  helpers.fetchHistory.mockResolvedValue({ list: [] })
})

afterEach(() => {
  cleanup()
  authGate.state = { ready: true, allow: true }
})

describe('数据导入页 · CLI 配置导入登录三态', () => {
  it('登录态确认中显加载，不误显登录引导也不拉数据', async () => {
    authGate.state = { ready: false, allow: false }
    renderPage()

    await waitFor(() => expect(screen.getByText('common.loading')).toBeTruthy())
    expect(screen.queryByTestId('auth-gate')).toBeNull()
    expect(helpers.fetchSources).not.toHaveBeenCalled()
    expect(helpers.fetchHistory).not.toHaveBeenCalled()
  })

  it('确未登录显登录引导，不渲染表单也不拉数据', async () => {
    authGate.state = { ready: true, allow: false }
    renderPage()

    await waitFor(() =>
      expect(screen.getByTestId('auth-gate').textContent).toBe('cliImport.loginRequired'),
    )
    expect(screen.queryByText('cliImport.sources')).toBeNull()
    expect(helpers.fetchSources).not.toHaveBeenCalled()
    expect(helpers.fetchHistory).not.toHaveBeenCalled()
  })

  it('已登录才加载来源与历史', async () => {
    renderPage()

    await waitFor(() => expect(helpers.fetchSources).toHaveBeenCalledTimes(1))
    expect(helpers.fetchHistory).toHaveBeenCalledTimes(1)
    expect(screen.queryByTestId('auth-gate')).toBeNull()
  })
})
