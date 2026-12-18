// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest'
import { cleanup, render, screen, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'

const mocks = vi.hoisted(() => ({
  captured: null as Record<string, unknown> | null,
  apiOrThrow: vi.fn(),
  checkFavorite: vi.fn(),
  addFavorite: vi.fn(),
  deleteFavorite: vi.fn(),
  authed: false,
}))

vi.mock('next/navigation', () => ({
  useParams: () => ({ id: 'w1' }),
}))

vi.mock('next-intl', () => ({
  useTranslations: () => (k: string) => k,
}))

vi.mock('next/link', () => ({
  default: ({ href, children }: { href: string; children: React.ReactNode }) => (
    <a href={href}>{children}</a>
  ),
}))

vi.mock('next/image', () => ({
  default: (p: Record<string, unknown>) => <img alt={String(p.alt ?? '')} />,
}))

vi.mock('@/lib/api', () => ({
  apiOrThrow: mocks.apiOrThrow,
}))

vi.mock('@ihui/api-client', () => ({
  checkFavorite: mocks.checkFavorite,
  addFavorite: mocks.addFavorite,
  deleteFavorite: mocks.deleteFavorite,
}))

vi.mock('@/stores/auth', () => ({
  useAuthStore: (sel: (s: { isAuthenticated: boolean }) => unknown) =>
    sel({ isAuthenticated: mocks.authed }),
}))

vi.mock('@/hooks/use-theme', () => ({
  useTheme: () => ({ resolvedTheme: 'light' }),
}))

vi.mock('@/components/ai/ai-assist', () => ({
  AiAssistButton: () => <span data-testid="ai-assist" />,
}))

vi.mock('@ihui/rn-app/pilot', () => ({
  AiWorldDetailScreen: (p: Record<string, unknown>) => {
    mocks.captured = p
    const d = p.data as { title?: string; categoryName?: string | null } | null
    return (
      <div>
        <span data-testid="title">{d?.title ?? 'none'}</span>
        <span data-testid="category">{d?.categoryName ?? 'none'}</span>
        <span data-testid="showfav">{String(p.showFavorite)}</span>
        <div data-testid="footer">{p.footer as React.ReactNode}</div>
      </div>
    )
  },
}))

import PageClient from '../PageClient'

function renderPage() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={client}>
      <PageClient />
    </QueryClientProvider>,
  )
}

beforeEach(() => {
  mocks.captured = null
  mocks.authed = false
  mocks.apiOrThrow.mockImplementation((url: string) => {
    if (url === '/api/ai-world/items/w1') {
      return Promise.resolve({
        id: 'w1',
        kind: 'app',
        title: '智能体甲',
        content: '正文',
        coverImage: null,
        viewCount: 7,
        createdAt: '2026-01-01T00:00:00Z',
        updatedAt: '2026-01-02T00:00:00Z',
        metadata: { categoryId: 'c-1', category: '工具' },
      })
    }
    if (url === '/api/ai-world/categories') {
      return Promise.resolve([{ id: 'c-1', name: '生产力' }])
    }
    if (url.startsWith('/api/ai-world/apps')) {
      return Promise.resolve({ items: [{ id: 'w2', title: '同类乙' }] })
    }
    if (url.startsWith('/api/ai-world/news')) {
      return Promise.resolve({ items: [{ id: 'n2', title: '情报乙' }] })
    }
    return Promise.resolve({})
  })
  mocks.checkFavorite.mockResolvedValue({ success: true, data: { favorited: false } })
})

afterEach(() => {
  cleanup()
  vi.clearAllMocks()
})

describe('AI 世界详情承载器', () => {
  it('主取数归一:分类名按 categoryId 从 categories 解析,footer 带同类推荐', async () => {
    renderPage()
    await waitFor(() => expect(screen.getByTestId('title').textContent).toBe('智能体甲'))
    await waitFor(() => expect(screen.getByTestId('category').textContent).toBe('生产力'))
    await waitFor(() => expect(screen.getByTestId('footer').textContent).toContain('同类推荐'))
    const d = mocks.captured?.data as { viewCount: number; stars: number | null }
    expect(d.viewCount).toBe(7)
    expect(d.stars).toBeNull()
  })

  it('未登录时不查收藏,showFavorite=false', async () => {
    renderPage()
    await waitFor(() => expect(screen.getByTestId('showfav').textContent).toBe('false'))
    expect(mocks.checkFavorite).not.toHaveBeenCalled()
  })

  it('news 类型走 /api/ai-world/news 端点并显示「相关情报」', async () => {
    mocks.apiOrThrow.mockImplementation((url: string) => {
      if (url === '/api/ai-world/items/w1') {
        return Promise.resolve({
          id: 'w1',
          kind: 'news',
          title: '情报甲',
          content: '正文',
          metadata: { newsCategory: 'model' },
          createdAt: '',
          updatedAt: '',
        })
      }
      if (url === '/api/ai-world/categories') return Promise.resolve([])
      return Promise.resolve({ items: [{ id: 'n2', title: '情报乙' }] })
    })
    renderPage()
    await waitFor(() => expect(screen.getByTestId('footer').textContent).toContain('相关情报'))
    const urls = mocks.apiOrThrow.mock.calls.map((c) => String(c[0]))
    expect(
      urls.some((u) =>
        u.startsWith('/api/ai-world/news?limit=8&provider=aihot&newsCategory=model'),
      ),
    ).toBe(true)
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
