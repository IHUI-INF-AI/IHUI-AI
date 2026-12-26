// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
// @vitest-environment happy-dom

import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { afterEach, describe, expect, it, vi } from 'vitest'
import * as fs from 'node:fs'
import * as path from 'node:path'
import type { ChangeEvent, ReactNode } from 'react'

const listMyAppsMock = vi.hoisted(() => vi.fn())
const listTrashAppsMock = vi.hoisted(() => vi.fn())
const deleteGenAppMock = vi.hoisted(() => vi.fn())
const restoreGenAppMock = vi.hoisted(() => vi.fn())
const apiOrThrowMock = vi.hoisted(() => vi.fn())
const confirmMock = vi.hoisted(() => vi.fn())
const toastErrorMock = vi.hoisted(() => vi.fn())
const toastSuccessMock = vi.hoisted(() => vi.fn())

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

vi.mock('next/dynamic', () => ({
  default: () => function MockDynamic() {
    return null
  },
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
    useLocale: () => 'zh-CN',
  }
})

vi.mock('@/hooks/use-confirm', () => ({
  useConfirm: () => ({ confirm: confirmMock, ConfirmDialogRenderer: () => null }),
}))

vi.mock('@/gen-app/client', () => ({
  listMyApps: listMyAppsMock,
  listTrashApps: listTrashAppsMock,
  deleteGenApp: deleteGenAppMock,
  restoreGenApp: restoreGenAppMock,
}))

vi.mock('@/lib/date-format', () => ({
  createDateFormatter: () => ({ format: () => '12-26 10:00' }),
}))

vi.mock('@/components/common/row-delete-button', () => ({
  RowDeleteButton: ({
    'aria-label': ariaLabel,
    onClick,
    disabled,
  }: {
    'aria-label'?: string
    onClick?: () => void
    disabled?: boolean
  }) => (
    <button type="button" aria-label={ariaLabel} onClick={onClick} disabled={disabled}>
      删除
    </button>
  ),
}))

vi.mock('@/stores/ai-panel', () => ({
  useAiPanelStore: { getState: () => ({ openPanel: vi.fn() }) },
}))

vi.mock('@/components/common', () => ({
  toast: { success: toastSuccessMock, error: toastErrorMock },
  AuthGatePrompt: ({ message }: { message?: string }) => <div>{message}</div>,
  Empty: ({ title }: { title?: string }) => <div>{title}</div>,
}))

vi.mock('@/hooks/use-auth-gate', () => ({
  useAuthGate: () => ({ allow: true }),
}))

vi.mock('@/lib/api', () => ({
  apiOrThrow: apiOrThrowMock,
}))

vi.mock('@/lib/format', () => ({
  formatDateYmd: () => '2026-12-26',
}))

vi.mock('@/lib/display-currency', () => ({
  formatYuan: (value: number) => `¥${value}`,
}))

vi.mock('@/components/data/Avatar', () => ({
  Avatar: () => <span />,
}))

vi.mock('@/components/common/ErrorState', () => ({
  ErrorState: ({
    message,
    onRetry,
    retryLabel,
  }: {
    message?: string
    onRetry?: () => void
    retryLabel?: string
  }) => (
    <div>
      <p>{message}</p>
      <button type="button" onClick={onRetry}>
        {retryLabel}
      </button>
    </div>
  ),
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
    for (const key of ['children']) delete dom[key]
    return <select {...dom}>{props.children}</select>
  }
  const Card = (props: { children?: ReactNode } & Record<string, unknown>) => {
    const dom: Record<string, unknown> = { ...props }
    delete dom.children
    return <div {...dom}>{props.children}</div>
  }
  const CardContent = (props: { children?: ReactNode } & Record<string, unknown>) => {
    const dom: Record<string, unknown> = { ...props }
    delete dom.children
    return <div {...dom}>{props.children}</div>
  }
  const TapTarget = (props: { children?: ReactNode } & Record<string, unknown>) => {
    const dom: Record<string, unknown> = { ...props }
    delete dom.children
    return (
      <button type="button" {...dom}>
        {props.children}
      </button>
    )
  }
  return { Button, NativeSelect, Card, CardContent, TapTarget }
})

import { GenAppsPanel } from '../../app/(main)/apps/GenAppsPanel'
import { MyAgentsPanel } from '../../app/(main)/agents/my/MyAgentsPanel'
import type { GenAppDetail } from '@/gen-app/types'

function genApp(id: string, name: string) {
  return {
    id,
    name,
    description: '应用简介',
    slug: id,
    shortCode: id,
    status: 'draft',
    icon: null,
    cover: null,
    version: 1,
    publishedVersion: null,
    pageCount: 1,
    collectionCount: 0,
    listed: false,
    publishedAt: null,
    updatedAt: '2026-12-26T10:00:00.000Z',
    createdAt: '2026-12-26T10:00:00.000Z',
  } as unknown as GenAppDetail
}

function agent(id: string, name: string) {
  return {
    agentId: id,
    name,
    description: '智能体简介',
    avatar: null,
    status: 'published',
    price: 0,
    isFree: true,
    createdAt: '2026-12-26T10:00:00.000Z',
    updatedAt: '2026-12-26T10:00:00.000Z',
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
})

describe('GenAppsPanel 生成式应用列表', () => {
  it('首次加载失败显示错误与重试，不伪装成空态', async () => {
    listMyAppsMock
      .mockRejectedValueOnce(new Error('网络异常'))
      .mockResolvedValueOnce({
        items: [genApp('app-1', '示例应用')],
        total: 1,
        page: 1,
        pageSize: 60,
      })

    render(<GenAppsPanel />)

    const alert = await screen.findByRole('alert')
    expect(alert).toBeTruthy()
    expect(screen.queryByText('apps.noGenApps')).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'common.retry' }))
    expect(await screen.findByText('示例应用')).toBeTruthy()
  })

  it('支持加载更多并追加下一页结果', async () => {
    listMyAppsMock
      .mockResolvedValueOnce({
        items: [genApp('app-1', '示例应用一')],
        total: 2,
        page: 1,
        pageSize: 60,
      })
      .mockResolvedValueOnce({
        items: [genApp('app-2', '示例应用二')],
        total: 2,
        page: 2,
        pageSize: 60,
      })

    render(<GenAppsPanel />)
    expect(await screen.findByText('示例应用一')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'apps.loadMore' }))
    expect(await screen.findByText('示例应用二')).toBeTruthy()
    expect(listMyAppsMock).toHaveBeenCalledTimes(2)
    expect(listMyAppsMock.mock.calls[1][0]).toMatchObject({ page: 2, pageSize: 60 })
  })

  it('回收站加载中不提前显示“回收站是空的”', async () => {
    let resolveTrash!: (value: { items: never[] }) => void
    listMyAppsMock.mockResolvedValue({ items: [], total: 0, page: 1, pageSize: 60 })
    listTrashAppsMock.mockImplementation(
      () =>
        new Promise<{ items: never[] }>((resolve) => {
          resolveTrash = resolve
        }),
    )

    render(<GenAppsPanel />)
    await screen.findByText('apps.noGenApps')
    fireEvent.click(screen.getByRole('button', { name: /apps\.trash/ }))

    expect(screen.queryByText('apps.trashEmpty')).toBeNull()
    expect(screen.getByText('common.loading')).toBeTruthy()
    resolveTrash({ items: [] })
    await waitFor(() => expect(screen.getByText('apps.trashEmpty')).toBeTruthy())
  })
})

describe('MyAgentsPanel 我的智能体列表', () => {
  it('超过一页时支持加载更多、去重并保留已有结果', async () => {
    apiOrThrowMock
      .mockResolvedValueOnce({ list: [agent('agent-1', '智能体甲')], total: 2 })
      .mockResolvedValueOnce({
        list: [agent('agent-1', '智能体甲'), agent('agent-2', '智能体乙')],
        total: 2,
      })

    renderWithQuery(<MyAgentsPanel />)
    expect(await screen.findByText('智能体甲')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'agentsMyPage.loadMore' }))
    expect(await screen.findByText('智能体乙')).toBeTruthy()
    expect(screen.getAllByText('智能体甲')).toHaveLength(1)
    expect(String(apiOrThrowMock.mock.calls[0][0])).toContain('page=1')
    expect(String(apiOrThrowMock.mock.calls[1][0])).toContain('page=2')
    expect(String(apiOrThrowMock.mock.calls[1][0])).toContain('pageSize=100')
  })
})

describe('应用与智能体页面结构守卫', () => {
  const root = path.resolve(__dirname, '../..')

  it('能力应用删除有确认，生成式应用搜索防抖分页与我的智能体分页均已接入', () => {
    const apps = fs.readFileSync(path.join(root, 'app/(main)/apps/AppsClient.tsx'), 'utf8')
    const gen = fs.readFileSync(path.join(root, 'app/(main)/apps/GenAppsPanel.tsx'), 'utf8')
    const my = fs.readFileSync(path.join(root, 'app/(main)/agents/my/MyAgentsPanel.tsx'), 'utf8')

    expect(apps).toContain('const confirmed = await confirm')
    expect(apps).toContain("t('deleteConfirm'")
    expect(apps).toContain('void refresh()')
    expect(gen).toContain('debouncedQ')
    expect(gen).toContain('requestSeq')
    expect(gen).toContain('page + 1')
    expect(my).toContain('useInfiniteQuery')
    expect(my).toContain('fetchNextPage')
  })
})