// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest'
import { cleanup, render, screen, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'

const mocks = vi.hoisted(() => ({
  captured: null as Record<string, unknown> | null,
  getArticle: vi.fn(),
  listArticles: vi.fn(),
  push: vi.fn(),
}))

vi.mock('next/navigation', () => ({
  useParams: () => ({ slug: 'a1' }),
  useRouter: () => ({ push: mocks.push, replace: vi.fn(), back: vi.fn() }),
}))

vi.mock('next-intl', () => ({
  useTranslations: () => (k: string) => k,
}))

vi.mock('@/hooks/use-theme', () => ({
  useTheme: () => ({ resolvedTheme: 'light' }),
}))

vi.mock('@/lib/content', () => ({
  markdownComponents: {},
}))

vi.mock('@ihui/api-client', () => ({
  getHelpArticle: mocks.getArticle,
  listHelpArticles: mocks.listArticles,
}))

vi.mock('@ihui/rn-app/pilot', () => ({
  KnowledgeEntryReadingScreen: (p: Record<string, unknown>) => {
    mocks.captured = p
    const a = p.article as { title?: string; categoryName?: string | null } | null
    const prev = p.prev as { id: string; title: string } | null
    return (
      <div>
        <span data-testid="title">{a?.title ?? 'none'}</span>
        <span data-testid="category">{a?.categoryName ?? 'none'}</span>
        <span data-testid="prev">{prev ? `${prev.id}|${prev.title}` : 'none'}</span>
        <button type="button" onClick={() => prev && (p.onPrev as (x: unknown) => void)(prev)}>
          go-prev
        </button>
      </div>
    )
  },
}))

import HelpArticlePage from '../PageClient'

function renderPage() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={client}>
      <HelpArticlePage />
    </QueryClientProvider>,
  )
}

beforeEach(() => {
  mocks.captured = null
  mocks.push.mockReset()
  mocks.getArticle.mockResolvedValue({
    success: true,
    data: {
      article: { slug: 'a1', title: '如何绑定账号', content: '## 步骤\n正文', category: 'account', viewCount: 12 },
      categoryName: '账号与安全',
      prev: { slug: 'a0', title: '开篇' },
      next: { slug: 'a2', title: '下一篇标题' },
    },
  })
  mocks.listArticles.mockResolvedValue({ success: true, data: { list: [{ slug: 'a2', title: '下一篇标题' }] } })
})

afterEach(() => {
  cleanup()
  vi.clearAllMocks()
})

describe('帮助文章详情承载器', () => {
  it('归一文章:分类名优先 data.categoryName,正文与浏览量透传', async () => {
    renderPage()
    await waitFor(() => expect(screen.getByTestId('title').textContent).toBe('如何绑定账号'))
    expect(screen.getByTestId('category').textContent).toBe('账号与安全')
    const a = mocks.captured?.article as { content: string; viewCount: number | null }
    expect(a.content).toContain('## 步骤')
    expect(a.viewCount).toBe(12)
  })

  it('上下篇注入,点上一篇跳 /help/a0', async () => {
    renderPage()
    await waitFor(() => expect(screen.getByTestId('prev').textContent).toBe('a0|开篇'))
    screen.getByText('go-prev').click()
    await waitFor(() => expect(mocks.push).toHaveBeenCalledWith('/help/a0'))
  })

  it('取数失败时把错误原文交给屏的错误态', async () => {
    mocks.getArticle.mockResolvedValue({ success: false, error: '文章已被删除' })
    renderPage()
    await waitFor(() => expect(mocks.captured?.error).toBe('文章已被删除'))
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
