import * as React from 'react'
import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest'
import { cleanup, render, screen, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'

const mocks = vi.hoisted(() => ({
  getArticle: vi.fn(),
  listArticles: vi.fn(),
  push: vi.fn(),
}))

vi.mock('next/navigation', () => ({
  useParams: () => ({ slug: 'a1' }),
  useRouter: () => ({ push: mocks.push, replace: vi.fn(), back: vi.fn() }),
}))

vi.mock('next-intl', () => ({
  useTranslations: (ns?: string) => (key: string) => (ns ? `${ns}.${key}` : key),
  useLocale: () => 'zh-CN',
}))

vi.mock('@/lib/content', () => ({
  extractToc: () => [],
}))

vi.mock('@/components/common', () => ({
  PageShell: ({ children }: { children?: React.ReactNode }) => <div>{children}</div>,
}))

vi.mock('@/components/docs/markdown-body', () => ({
  MarkdownBody: ({ content }: { content: string }) => (
    <div data-testid="markdown-body">{content}</div>
  ),
}))

vi.mock('@ihui/api-client', async (importOriginal) => {
  const actual = (await importOriginal()) as Record<string, unknown>
  return {
    ...actual,
    getHelpArticle: (...a: unknown[]) => mocks.getArticle(...a),
    listHelpArticles: (...a: unknown[]) => mocks.listArticles(...a),
  }
})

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
  mocks.getArticle.mockReset()
  mocks.listArticles.mockReset()
  mocks.push.mockReset()
  mocks.getArticle.mockResolvedValue({
    success: true,
    data: {
      article: {
        slug: 'a1',
        title: '如何绑定账号',
        content: '## 步骤\n正文',
        category: 'account',
        viewCount: 12,
        updatedAt: '2026-12-01T00:00:00.000Z',
      },
      categoryName: '账号与安全',
      prev: { slug: 'a0', title: '开篇' },
      next: { slug: 'a2', title: '下一篇标题' },
    },
  })
  mocks.listArticles.mockResolvedValue({
    success: true,
    data: { list: [{ slug: 'a2', title: '相关文章' }] },
  })
})

afterEach(() => {
  cleanup()
  vi.clearAllMocks()
})

describe('帮助文章详情页', () => {
  it('展示标题、分类名、正文与浏览量', async () => {
    renderPage()
    await waitFor(() => expect(screen.getByText('如何绑定账号')).toBeTruthy())
    expect(screen.getByText('账号与安全')).toBeTruthy()
    expect(screen.getByTestId('markdown-body').textContent).toContain('## 步骤')
    expect(mocks.getArticle).toHaveBeenCalledWith('a1')
  })

  it('上一篇 / 下一篇与相关文章按地址链接跳转', async () => {
    renderPage()
    await waitFor(() => expect(screen.getByText('开篇')).toBeTruthy())
    expect(screen.getByText('开篇').closest('a')?.getAttribute('href')).toBe('/help/a0')
    expect(screen.getByText('下一篇标题').closest('a')?.getAttribute('href')).toBe('/help/a2')
    await waitFor(() => expect(screen.getByText('相关文章')).toBeTruthy())
    expect(screen.getByText('相关文章').closest('a')?.getAttribute('href')).toBe('/help/a2')
  })

  it('取数失败时展示接口返回的错误文案', async () => {
    mocks.getArticle.mockResolvedValue({ success: false, error: '文章已被删除' })
    renderPage()
    await waitFor(() => expect(screen.getByText('文章已被删除')).toBeTruthy())
  })
})
