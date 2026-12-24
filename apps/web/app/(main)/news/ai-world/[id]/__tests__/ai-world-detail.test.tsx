// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest'
import type { ReactNode } from 'react'
import { cleanup, render, screen, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'

const mocks = vi.hoisted(() => ({
  apiOrThrow: vi.fn(),
  checkFavorite: vi.fn(),
  addFavorite: vi.fn(),
  deleteFavorite: vi.fn(),
  authed: false,
}))

vi.mock('next/navigation', () => ({
  useParams: () => ({ id: 'w1' }),
  useRouter: () => ({ back: vi.fn(), push: vi.fn(), replace: vi.fn(), prefetch: vi.fn() }),
}))

vi.mock('next-intl', () => ({
  useTranslations: () => (k: string) => k,
}))

vi.mock('next/link', () => ({
  default: ({ href, children, ...rest }: { href: string; children: ReactNode }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}))

vi.mock('next/image', () => ({
  default: (p: Record<string, unknown>) => (
    <img alt={String(p.alt ?? '')} src={String(p.src ?? '')} />
  ),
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

describe('AI 世界详情页（Web 原生）', () => {
  it('主取数归一:分类名按 categoryId 解析，页面展示浏览数与同类推荐', async () => {
    renderPage()
    await waitFor(() =>
      expect(screen.getByRole('heading', { level: 2, name: '智能体甲' })).toBeTruthy(),
    )
    await waitFor(() => expect(screen.getByText('生产力')).toBeTruthy())
    expect(screen.getByText(/7 aiWorld\.viewCount/)).toBeTruthy()
    await waitFor(() => expect(screen.getByText('aiWorldDetailPage.relatedSimilar')).toBeTruthy())
    await waitFor(() => expect(screen.getByText('同类乙')).toBeTruthy())
    expect(screen.queryByText('GitHub Stars')).toBeNull()
  })

  it('未登录时不查收藏，也不显示收藏按钮', async () => {
    renderPage()
    await waitFor(() =>
      expect(screen.getByRole('heading', { level: 2, name: '智能体甲' })).toBeTruthy(),
    )
    expect(mocks.checkFavorite).not.toHaveBeenCalled()
    expect(screen.queryByRole('button', { name: /aiWorld\.favorites/ })).toBeNull()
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
    await waitFor(() => expect(screen.getByText('aiWorldDetailPage.relatedNews')).toBeTruthy())
    await waitFor(() => expect(screen.getByText('情报乙')).toBeTruthy())
    const urls = mocks.apiOrThrow.mock.calls.map((c) => String(c[0]))
    expect(
      urls.some((u) =>
        u.startsWith('/api/ai-world/news?limit=8&provider=aihot&newsCategory=model'),
      ),
    ).toBe(true)
  })
})

// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
