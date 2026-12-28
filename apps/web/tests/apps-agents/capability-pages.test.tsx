// @vitest-environment happy-dom

import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { ChangeEvent, ReactNode } from 'react'

const getCapabilitiesMock = vi.hoisted(() => vi.fn())
const getCapabilityAppMock = vi.hoisted(() => vi.fn())
const useParamsMock = vi.hoisted(() => vi.fn(() => ({ id: 'app-1' })))
const toastSuccessMock = vi.hoisted(() => vi.fn())
const toastErrorMock = vi.hoisted(() => vi.fn())

vi.mock('next/link', () => ({
  default: ({
    href,
    children,
    ...rest
  }: { href: string; children?: ReactNode } & Record<string, unknown>) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}))

vi.mock('next/navigation', () => ({
  useParams: useParamsMock,
}))

vi.mock('next-intl', () => {
  const translators = new Map<
    string,
    (key: string, values?: Record<string, unknown>) => string
  >()
  return {
    useTranslations: (ns: string) => {
      const cached = translators.get(ns)
      if (cached) return cached
      const translate = (key: string, values?: Record<string, unknown>) =>
        values ? `${ns}.${key}:${JSON.stringify(values)}` : `${ns}.${key}`
      translators.set(ns, translate)
      return translate
    },
  }
})

vi.mock('@ihui/api-client/endpoints/mcp', () => ({
  getCapabilities: getCapabilitiesMock,
  enableCapability: vi.fn(),
  disableCapability: vi.fn(),
}))

vi.mock('@ihui/api-client', () => ({
  getCapabilityApp: getCapabilityAppMock,
}))

vi.mock('@/components/common/Toaster', () => ({
  toast: { success: toastSuccessMock, error: toastErrorMock },
}))

vi.mock('@/components/common', () => ({
  PageShell: ({ children }: { children?: ReactNode }) => <div>{children}</div>,
  PageContainer: ({ children }: { children?: ReactNode }) => <div>{children}</div>,
}))

vi.mock('@/components/data', () => ({
  Badge: ({ children }: { children?: ReactNode }) => <span>{children}</span>,
}))

vi.mock('@/components/ai/ai-assist', () => ({
  AiAssistButton: () => <button type="button">AI 辅助</button>,
}))

vi.mock('@/components/capability-app/app-renderer', () => ({
  CapabilityAppIcon: () => <span />,
  CapabilityAppRenderer: () => <div>应用渲染内容</div>,
}))

vi.mock('../../app/(main)/capability-market/CapabilitiesOverview', () => ({
  CapabilitiesOverview: () => <div>能力总览内容</div>,
}))

vi.mock('@ihui/ui-react/search-input', () => ({
  SearchInput: ({
    value,
    onChange,
    placeholder,
  }: {
    value?: string
    onChange?: (event: ChangeEvent<HTMLInputElement>) => void
    placeholder?: string
  }) => <input value={value} onChange={onChange} placeholder={placeholder} />,
}))

vi.mock('@ihui/ui-react', () => {
  const Button = (props: { children?: ReactNode } & Record<string, unknown>) => {
    const dom: Record<string, unknown> = { ...props }
    for (const key of ['children', 'variant', 'size', 'loading', 'tone', 'asChild']) {
      delete dom[key]
    }
    if (props.asChild) return <>{props.children}</>
    return (
      <button type="button" {...dom}>
        {props.children}
      </button>
    )
  }
  const NativeSelect = (props: { children?: ReactNode } & Record<string, unknown>) => {
    const dom: Record<string, unknown> = { ...props }
    delete dom.children
    return <select {...dom}>{props.children}</select>
  }
  const Tabs = ({ children }: { children?: ReactNode }) => <div>{children}</div>
  const TabsList = ({ children }: { children?: ReactNode }) => <div>{children}</div>
  const TabsTrigger = ({ children }: { children?: ReactNode }) => (
    <button type="button">{children}</button>
  )
  return { Button, NativeSelect, Tabs, TabsList, TabsTrigger }
})

import CapabilityMarketPageClient from '../../app/(main)/capability-market/PageClient'
import AppDetailClient from '../../app/(main)/capability-apps/[id]/AppDetailClient'

function cap(id: string, name: string) {
  return {
    id,
    name,
    kind: 'tool' as const,
    category: '搜索',
    description: '能力描述',
    health: 'healthy' as const,
    permission: 'user',
    requires_network: false,
    params: [],
    enabled: false,
  }
}

function renderWithQuery(ui: ReactNode) {
  const qc = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })
  return render(<QueryClientProvider client={qc}>{ui}</QueryClientProvider>)
}

afterEach(() => {
  cleanup()
  vi.clearAllMocks()
  useParamsMock.mockReturnValue({ id: 'app-1' })
})

describe('CapabilityMarketPageClient 能力市场', () => {
  it('加载失败展示重试按钮，重试后恢复列表', async () => {
    getCapabilitiesMock
      .mockResolvedValueOnce({ success: false, error: '加载失败' })
      .mockResolvedValueOnce({
        success: true,
        data: { items: [cap('c1', '能力一')], total: 1, page: 1, page_size: 24, categories: [] },
      })

    renderWithQuery(<CapabilityMarketPageClient />)

    expect(await screen.findByRole('alert')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'common.retry' }))
    expect(await screen.findByText('能力一')).toBeTruthy()
    expect(getCapabilitiesMock).toHaveBeenCalledTimes(2)
  })

  it('搜索防抖、分页请求与切换筛选回到第一页', async () => {
    getCapabilitiesMock.mockImplementation(async (params: { page?: number; q?: string }) => ({
      success: true,
      data: {
        items: [cap(`c-${params.page}`, `能力-${params.page}-${params.q || 'all'}`)],
        total: 30,
        page: params.page ?? 1,
        page_size: 24,
        categories: [],
      },
    }))

    renderWithQuery(<CapabilityMarketPageClient />)
    expect(await screen.findByText('能力-1-all')).toBeTruthy()
    expect(getCapabilitiesMock.mock.calls[0][0]).toMatchObject({ page: 1, page_size: 24 })

    fireEvent.click(screen.getByRole('button', { name: 'common.nextPage' }))
    expect(await screen.findByText('能力-2-all')).toBeTruthy()
    expect(getCapabilitiesMock.mock.calls.at(-1)?.[0]).toMatchObject({ page: 2, page_size: 24 })

    const input = screen.getByPlaceholderText('capabilityMarket.searchPlaceholder')
    fireEvent.change(input, { target: { value: '搜索词' } })
    await waitFor(
      () => {
        expect(getCapabilitiesMock.mock.calls.at(-1)?.[0]).toMatchObject({
          page: 1,
          q: '搜索词',
          page_size: 24,
        })
      },
      { timeout: 1500 },
    )
    expect(
      getCapabilitiesMock.mock.calls.filter(
        (call) => call[0] && (call[0] as { q?: string }).q === '搜索词',
      ),
    ).toHaveLength(1)
  })

  it('空结果展示空态提示与 AI 辅助入口', async () => {
    getCapabilitiesMock.mockResolvedValue({
      success: true,
      data: { items: [], total: 0, page: 1, page_size: 24, categories: [] },
    })

    renderWithQuery(<CapabilityMarketPageClient />)

    expect(await screen.findByText('common.capabilityEmpty')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'AI 辅助' })).toBeTruthy()
  })
})

describe('AppDetailClient 能力应用详情', () => {
  it('加载失败展示提示与重试，重试后恢复应用内容', async () => {
    getCapabilityAppMock
      .mockRejectedValueOnce(new Error('network down'))
      .mockResolvedValueOnce({
        id: 'app-1',
        title: '示例能力应用',
        version: 1,
        source: 'manual',
        icon: null,
        pages: [],
      })

    render(<AppDetailClient />)

    const alert = await screen.findByRole('alert')
    expect(alert.textContent).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'common.retry' }))
    expect(await screen.findByText('示例能力应用')).toBeTruthy()
    expect(getCapabilityAppMock).toHaveBeenCalledTimes(2)
  })

  it('缺少应用 id 时只提示原因，不显示重试按钮', async () => {
    useParamsMock.mockReturnValue({})

    render(<AppDetailClient />)

    expect(await screen.findByRole('alert')).toBeTruthy()
    expect(screen.getByText('缺少应用 id')).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'common.retry' })).toBeNull()
    expect(getCapabilityAppMock).not.toHaveBeenCalled()
  })
})