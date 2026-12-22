// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]: batch10-gateway-llm-auth-gate

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import React from 'react'
import { render, screen, cleanup, waitFor } from '@testing-library/react'

const authGate = vi.hoisted(() => ({ state: { ready: true, allow: true } }))
const rq = vi.hoisted(() => ({
  queries: [] as Array<{ queryKey?: unknown[]; enabled?: boolean }>,
  combos: {
    data: [] as unknown[],
    isLoading: false,
    isError: false,
    error: null as unknown,
    refetch: vi.fn(),
  },
}))
const stable = vi.hoisted(() => ({
  t: (key: string) => key,
  toast: Object.assign(vi.fn(), { error: vi.fn(), success: vi.fn() }),
  refetch: vi.fn(),
}))

vi.mock('@/hooks/use-auth-gate', () => ({
  useAuthGate: () => authGate.state,
}))

vi.mock('next-intl', () => ({
  useTranslations: () => stable.t,
  useLocale: () => 'zh-CN',
}))

vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace: vi.fn(), push: vi.fn(), back: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
}))

vi.mock('next/link', () => ({
  default: ({ children, href }: { children?: React.ReactNode; href?: string }) => (
    <a href={href}>{children}</a>
  ),
}))

vi.mock('@tanstack/react-query', () => ({
  useQuery: (opts: { queryKey?: unknown[]; enabled?: boolean }) => {
    rq.queries.push(opts)
    if (opts.queryKey?.[0] === 'gateway-combos') return rq.combos
    return {
      data: undefined,
      isLoading: false,
      isError: false,
      error: null,
      refetch: stable.refetch,
    }
  },
  useMutation: () => ({ mutate: vi.fn(), isPending: false }),
  useQueryClient: () => ({ invalidateQueries: vi.fn() }),
}))

vi.mock('@/components/common', () => ({
  AuthGatePrompt: ({ message }: { message: string }) => (
    <div data-testid="auth-gate">{message}</div>
  ),
  PageShell: ({ children }: { children?: React.ReactNode }) => <div>{children}</div>,
  BackButton: () => <div />,
  ListPager: () => <div />,
  toast: stable.toast,
}))

vi.mock('@/components/common/ErrorState', () => ({
  ErrorState: ({
    message,
    hint,
    onRetry,
    retryLabel,
  }: {
    message: string
    hint?: string
    onRetry?: () => void
    retryLabel?: string
  }) => (
    <div data-testid="error-state">
      <p>{message}</p>
      <p>{hint}</p>
      <button onClick={onRetry}>{retryLabel}</button>
    </div>
  ),
}))
vi.mock('@/components/common/row-delete-button', () => ({
  RowDeleteButton: () => <button>delete</button>,
}))
vi.mock('@/components/layout', () => ({
  Container: ({ children }: { children?: React.ReactNode }) => <div>{children}</div>,
}))
vi.mock('@/components/feedback/portal-panel', () => ({ PortalPanel: () => null }))
vi.mock('@/components/ai/ai-assist', () => ({ AiAssistButton: () => null }))
vi.mock('@/lib/generated/semantic-icons', () => ({ semanticIconComponent: () => () => null }))
vi.mock('@/components/billing/credits-heatmap-card', () => ({ CreditsHeatmapCard: () => null }))

vi.mock('../gateway/ProvidersHealthTab', () => ({
  ProvidersHealthTab: () => <div data-testid="providers-tab" />,
}))
vi.mock('../gateway/CompactionTab', () => ({
  CompactionTab: () => <div data-testid="compaction-tab" />,
}))
vi.mock('../llm/GroupSidebar', () => ({ GroupSidebar: () => null }))
vi.mock('../llm/ProviderCardV2', () => ({ ProviderCardV2: () => null }))
vi.mock('../llm/ProviderFormDialog', () => ({
  ProviderFormDialog: ({ open }: { open?: boolean }) => (open ? <div>dialog-open</div> : null),
}))
vi.mock('../llm/ModelFormDialog', () => ({ ModelFormDialog: () => null }))
vi.mock('../llm/BulkImportExportDialog', () => ({ BulkImportExportDialog: () => null }))
vi.mock('../llm/CompareModelsDialog', () => ({ CompareModelsDialog: () => null }))
vi.mock('../llm/CopyModelDialog', () => ({ CopyModelDialog: () => null }))
vi.mock('../llm/helpers-v2', () => ({
  fetchProvidersV2: vi.fn(),
  fetchTemplatesV2: vi.fn(),
  fetchGroupsV2: vi.fn(),
}))
vi.mock('../llm/free-channels', () => ({
  FALLBACK_FREE_CHANNELS: [],
  fetchFreeChannels: vi.fn(),
}))

vi.mock('@/lib/api', () => ({ fetchApi: vi.fn() }))
vi.mock('@/lib/edu', () => ({ buildQs: () => '' }))
vi.mock('@ihui/api-client', () => ({
  fetchCombos: vi.fn(),
  createCombo: vi.fn(),
  deleteCombo: vi.fn(),
  getDailyCreditsUsage: vi.fn(),
  listPricingRules: vi.fn(),
}))

vi.mock('@ihui/ui-react', () => {
  const Box = ({ children }: { children?: React.ReactNode }) => <div>{children}</div>
  const Tabs = ({ children }: { children?: React.ReactNode }) => <div>{children}</div>
  const Dialog = ({ open, children }: { open?: boolean; children?: React.ReactNode }) =>
    open ? <div>{children}</div> : null
  return {
    Button: ({ children, onClick }: { children?: React.ReactNode; onClick?: () => void }) => (
      <button onClick={onClick}>{children}</button>
    ),
    Card: Box,
    CardHeader: Box,
    CardTitle: Box,
    CardContent: Box,
    Badge: Box,
    Table: Box,
    TableBody: Box,
    TableCell: Box,
    TableHead: Box,
    TableHeader: Box,
    TableRow: Box,
    Dialog,
    DialogContent: Box,
    DialogHeader: Box,
    DialogTitle: Box,
    DialogDescription: Box,
    DialogFooter: Box,
    Input: () => <input />,
    Label: Box,
    Select: Box,
    SelectTrigger: Box,
    SelectValue: Box,
    SelectContent: Box,
    SelectItem: Box,
    Textarea: () => <textarea />,
    Tabs,
    TabsList: Box,
    TabsTrigger: Box,
    TabsContent: Box,
  }
})

vi.mock('lucide-react', () => {
  const Icon = () => <svg />
  return {
    BarChart3: Icon,
    Loader2: Icon,
    Receipt: Icon,
    ScrollText: Icon,
    Network: Icon,
    Plus: Icon,
    BookOpen: Icon,
    ChevronDown: Icon,
    ExternalLink: Icon,
    KeyRound: Icon,
    MoreHorizontal: Icon,
    PackagePlus: Icon,
    ShieldCheck: Icon,
    Delete: Icon,
    Pencil: Icon,
    Edit: Icon,
    Trash2: Icon,
    Check: Icon,
    X: Icon,
    Info: Icon,
    CheckCircle: Icon,
    AlertTriangle: Icon,
    XCircle: Icon,
    AlertCircle: Icon,
    ChevronRight: Icon,
    RefreshCw: Icon,
    Copy: Icon,
    Eye: Icon,
    Search: Icon,
    Settings: Icon,
    CreditCard: Icon,
    Sparkles: Icon,
    Upload: Icon,
  }
})

import BillingPage from '../billing/page'
import GatewayPage from '../gateway/PageClient'
import { CombosTab } from '../gateway/CombosTab'
import LlmPage from '../llm/PageClient'

describe('第10批计费/网关/LLM 配置页 · 登录态门三态与错误重试', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    authGate.state = { ready: true, allow: true }
    rq.queries = []
    rq.combos = {
      data: [],
      isLoading: false,
      isError: false,
      error: null,
      refetch: stable.refetch,
    }
  })

  afterEach(() => {
    cleanup()
    authGate.state = { ready: true, allow: true }
  })

  it('计费页确认中显加载，不误显登录引导且请求未启用', () => {
    authGate.state = { ready: false, allow: false }
    render(<BillingPage />)
    expect(screen.getByText('billingLoading')).toBeTruthy()
    expect(screen.queryByText('billing.loginRequired')).toBeNull()
    expect(rq.queries.every((q) => q.enabled === false)).toBe(true)
  })

  it('计费页确未登录显登录引导且不展示计费内容', () => {
    authGate.state = { ready: true, allow: false }
    render(<BillingPage />)
    expect(screen.getByText('billing.loginRequired')).toBeTruthy()
    expect(screen.queryByText('billing.rulesTitle')).toBeNull()
    expect(rq.queries.every((q) => q.enabled === false)).toBe(true)
  })

  it('计费页已登录展示计费规则区', () => {
    authGate.state = { ready: true, allow: true }
    render(<BillingPage />)
    expect(screen.getByText('billing.rulesTitle')).toBeTruthy()
    expect(screen.queryByText('billing.loginRequired')).toBeNull()
  })

  it('网关页确认中显加载，不误显登录引导，也不挂载数据页签', () => {
    authGate.state = { ready: false, allow: false }
    render(<GatewayPage />)
    expect(screen.getByText('loading')).toBeTruthy()
    expect(screen.queryByText('loginRequired')).toBeNull()
    expect(screen.queryByText('tabs.providers')).toBeNull()
  })

  it('网关页确未登录显登录引导且页签不可见', () => {
    authGate.state = { ready: true, allow: false }
    render(<GatewayPage />)
    expect(screen.getByText('loginRequired')).toBeTruthy()
    expect(screen.queryByText('tabs.providers')).toBeNull()
  })

  it('网关页已登录挂载页签与子屏', () => {
    authGate.state = { ready: true, allow: true }
    render(<GatewayPage />)
    expect(screen.getByText('tabs.providers')).toBeTruthy()
    expect(screen.getByText('tabs.combos')).toBeTruthy()
    expect(screen.queryByText('loginRequired')).toBeNull()
  })

  it('组合套餐确认中显加载，不误显登录引导且隐藏新建按钮', () => {
    authGate.state = { ready: false, allow: false }
    render(<CombosTab />)
    expect(screen.getByText('loading')).toBeTruthy()
    expect(screen.queryByText('loginPrompt')).toBeNull()
    expect(screen.queryByText('create')).toBeNull()
    expect(rq.queries.every((q) => q.enabled === false)).toBe(true)
  })

  it('组合套餐未登录显引导且隐藏新建按钮', () => {
    authGate.state = { ready: true, allow: false }
    render(<CombosTab />)
    expect(screen.getByText('loginPrompt')).toBeTruthy()
    expect(screen.queryByText('create')).toBeNull()
  })

  it('组合套餐请求失败展示错误态与重试按钮，新建按钮可用', () => {
    rq.combos = {
      data: [],
      isLoading: false,
      isError: true,
      error: new Error('boom'),
      refetch: stable.refetch,
    }
    render(<CombosTab />)
    expect(screen.getByTestId('error-state')).toBeTruthy()
    expect(screen.getByText('loadFailed')).toBeTruthy()
    expect(screen.getByText('create')).toBeTruthy()
    const buttons = screen.getAllByRole('button')
    const retry = buttons.find((b) => b.textContent === 'retry')
    expect(retry).toBeTruthy()
    retry?.click()
    expect(stable.refetch).toHaveBeenCalled()
  })

  it('LLM 配置页确认中显加载，不误显登录引导且请求未启用', () => {
    authGate.state = { ready: false, allow: false }
    render(<LlmPage />)
    expect(screen.getByText('loading')).toBeTruthy()
    expect(screen.queryByText('loginRequired')).toBeNull()
    expect(rq.queries.length).toBeGreaterThan(0)
    expect(rq.queries.every((q) => q.enabled === false)).toBe(true)
  })

  it('LLM 配置页确未登录显登录引导且请求未启用', async () => {
    authGate.state = { ready: true, allow: false }
    render(<LlmPage />)
    await waitFor(() => expect(screen.getByText('loginRequired')).toBeTruthy())
    expect(screen.queryByText('infoTitle')).toBeNull()
    expect(rq.queries.every((q) => q.enabled === false)).toBe(true)
  })
})
