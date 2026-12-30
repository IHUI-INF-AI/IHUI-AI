import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const h = vi.hoisted(() => ({
  routerReplace: vi.fn(),
  fetchApi: vi.fn(),
  loginOnce: vi.fn(),
}))

vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace: h.routerReplace, push: vi.fn(), prefetch: vi.fn() }),
  usePathname: () => '/chat/history',
}))
vi.mock('next/link', () => ({
  default: ({
    href,
    children,
    ...props
  }: {
    href: string
    children?: React.ReactNode
    [key: string]: unknown
  }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}))
vi.mock('next-intl', () => ({
  useTranslations: (ns: string) => (key: string) => `${ns}.${key}`,
  useLocale: () => 'zh-CN',
}))
vi.mock('@/lib/api', () => ({ fetchApi: h.fetchApi }))
vi.mock('@/lib/api-result', () => ({
  unwrapApiResult: (res: { data?: unknown }) => res.data,
}))
vi.mock('@ihui/shared/utils', () => ({ toUserFriendlyMessage: (e: unknown) => String(e) }))
vi.mock('@ihui/shared', () => ({ sortPinnedFirst: (items: unknown[]) => items }))
vi.mock('@/components/feedback', () => ({
  Tooltip: ({ children }: { children?: React.ReactNode }) => <>{children}</>,
}))
vi.mock('@/components/chat/conversation-list', () => ({
  ConversationList: ({ items }: { items: Array<{ id: string; title: string }> }) => (
    <div data-testid="conversation-list">{items.map((item) => item.title).join(',')}</div>
  ),
}))
vi.mock('@/stores/auth', () => ({
  useAuthStore: (sel: (state: { isAuthenticated: boolean }) => unknown) =>
    sel({ isAuthenticated: true }),
}))
vi.mock('@/hooks/use-auth-bootstrap', () => ({ useAuthBootstrap: () => ({ ready: true }) }))
vi.mock('@/hooks/use-debounce', () => ({ useDebounce: (value: string) => value }))
vi.mock('@/components/common/ErrorState', () => ({
  ErrorState: () => <div data-testid="error-state" />,
}))
vi.mock('@/components/common', () => ({
  ListPager: () => null,
  PageShell: ({ children }: { children?: React.ReactNode }) => <main>{children}</main>,
}))
vi.mock('@/lib/login-dialog-trigger', () => ({ openLoginDialogOnce: h.loginOnce }))
vi.mock('@/lib/open-chat-home', () => ({ openChatHome: vi.fn() }))
vi.mock('@ihui/ui-react', () => ({
  Loading: () => <span>loading</span>,
  Button: ({ children, ...props }: { children?: React.ReactNode; [key: string]: unknown }) => (
    <button {...props}>{children}</button>
  ),
}))
vi.mock('@ihui/ui-react/search-input', () => ({
  SearchInput: (props: Record<string, unknown>) => <input {...props} />,
}))

import ChatHistoryPage from '../page'

const ACTIVE_ITEM = {
  id: 'active-1',
  title: '当前任务',
  model: 'gpt-4o',
  lastMessageAt: '',
  messageCount: 1,
}
const ARCHIVED_ITEM = {
  id: 'archived-1',
  title: '已归档任务',
  model: 'gpt-4o',
  lastMessageAt: '',
  messageCount: 1,
  archivedAt: '2026-12-31T00:00:00.000Z',
}

function mockList(url: string) {
  const archivedOnly = url.includes('archivedOnly=1')
  const list = archivedOnly ? [ARCHIVED_ITEM] : [ACTIVE_ITEM]
  return {
    success: true,
    data: { conversations: list, total: list.length, page: 1, pageSize: 20 },
  }
}

function renderPage() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={client}>
      <ChatHistoryPage />
    </QueryClientProvider>,
  )
}

beforeEach(() => {
  h.routerReplace.mockReset()
  h.fetchApi.mockReset()
  h.fetchApi.mockImplementation(async (url: string) => mockList(url))
  window.history.replaceState({}, '', '/chat/history')
})

afterEach(() => {
  cleanup()
})

describe('/chat/history 归档视图', () => {
  it('带 archived=1 进入时向服务端请求 archivedOnly=1,并渲染归档标题与列表', async () => {
    window.history.replaceState({}, '', '/chat/history?archived=1')
    renderPage()

    await waitFor(() => {
      expect(screen.getByTestId('conversation-list').textContent).toContain(ARCHIVED_ITEM.title)
    })
    expect(h.fetchApi).toHaveBeenCalledWith(expect.stringContaining('archivedOnly=1'))
    expect(h.fetchApi).toHaveBeenCalledWith(expect.stringContaining('pageSize=20'))
    expect(screen.getByRole('heading', { level: 1 }).textContent).toContain('chat.archiveTitle')
    expect(screen.getByTestId('chat-history-archive-toggle').getAttribute('aria-pressed')).toBe(
      'true',
    )
  })

  it('点击归档开关在当前任务与已归档任务之间切换,并同步地址栏查询参数', async () => {
    renderPage()
    await waitFor(() => {
      expect(screen.getByTestId('conversation-list').textContent).toContain(ACTIVE_ITEM.title)
    })

    const toggle = screen.getByTestId('chat-history-archive-toggle')
    expect(toggle.getAttribute('aria-pressed')).toBe('false')
    expect(screen.getByRole('heading', { level: 1 }).textContent).toContain('chatHistory.title')

    fireEvent.click(toggle)
    await waitFor(() => {
      expect(h.routerReplace).toHaveBeenCalledWith('/chat/history?archived=1', { scroll: false })
      expect(screen.getByTestId('conversation-list').textContent).toContain(ARCHIVED_ITEM.title)
    })
    expect(screen.getByTestId('chat-history-archive-toggle').getAttribute('aria-pressed')).toBe(
      'true',
    )
    expect(screen.getByRole('heading', { level: 1 }).textContent).toContain('chat.archiveTitle')

    fireEvent.click(toggle)
    await waitFor(() => {
      expect(h.routerReplace).toHaveBeenCalledWith('/chat/history', { scroll: false })
      expect(screen.getByTestId('conversation-list').textContent).toContain(ACTIVE_ITEM.title)
    })
  })
})
