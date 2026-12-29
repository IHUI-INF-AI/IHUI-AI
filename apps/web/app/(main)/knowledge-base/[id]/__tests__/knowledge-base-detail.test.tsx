import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest'
import { cleanup, render, screen, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'

const mocks = vi.hoisted(() => ({
  getKb: vi.fn(),
  getCategories: vi.fn(),
  missing: false,
  useArticleKey: false,
}))

vi.mock('next-intl', () => ({
  useTranslations: (ns?: string) => (key: string) => (ns ? `${ns}.${key}` : key),
  useLocale: () => 'zh-CN',
}))
vi.mock('next/navigation', () => ({
  useParams: () => ({ id: 'K1' }),
}))

vi.mock('@/lib/content', () => ({
  extractToc: () => [{ id: 'xiao-biao-ti', text: '小标题', level: 2 }],
}))

vi.mock('@/components/media/MarkdownViewer', () => ({
  MarkdownViewer: ({ content }: { content: string }) => (
    <div data-testid="markdown-viewer">{content}</div>
  ),
}))

vi.mock('@ihui/api-client', async (importOriginal) => {
  const actual = (await importOriginal()) as Record<string, unknown>
  return {
    ...actual,
    getKnowledgeBase: (...a: unknown[]) => mocks.getKb(...a),
    getKnowledgeBaseCategories: (...a: unknown[]) => mocks.getCategories(...a),
  }
})

import KBDetailPage from '../PageClient'

const ITEM = {
  id: 'K1',
  title: '如何写验收报告',
  summary: '三点讲清',
  content: '## 小标题\n正文',
  categoryId: 'CAT9',
  viewCount: 12,
  updatedAt: '2026-12-01T00:00:00.000Z',
}

function renderPage() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={qc}>
      <KBDetailPage />
    </QueryClientProvider>,
  )
}

beforeEach(() => {
  mocks.missing = false
  mocks.useArticleKey = false
  mocks.getKb.mockReset()
  mocks.getKb.mockImplementation(() => {
    if (mocks.missing) return Promise.resolve({ success: false, error: '知识库不存在' })
    return Promise.resolve({
      success: true,
      data: mocks.useArticleKey ? { article: ITEM } : { item: ITEM },
    })
  })
  mocks.getCategories.mockReset()
  mocks.getCategories.mockResolvedValue({
    success: true,
    data: { list: [{ id: 'CAT9', name: '工程规范' }] },
  })
})

afterEach(cleanup)

describe('知识库条目阅读页', () => {
  it('后端返回 { item } 时正常渲染标题、摘要、正文与目录', async () => {
    renderPage()
    await waitFor(() => expect(screen.getByText('如何写验收报告')).toBeTruthy())
    expect(screen.getByText('三点讲清')).toBeTruthy()
    await waitFor(() =>
      expect(screen.getByTestId('markdown-viewer').textContent).toBe('## 小标题\n正文'),
    )
    expect(screen.getByText('小标题').closest('a')?.getAttribute('href')).toBe('#xiao-biao-ti')
  })

  it('后端只给 categoryId 时按分类列表解析出分类名展示', async () => {
    renderPage()
    await waitFor(() => expect(screen.getByText('工程规范')).toBeTruthy())
    expect(mocks.getCategories).toHaveBeenCalled()
  })

  it('兼容 { article } 返回形态', async () => {
    mocks.useArticleKey = true
    renderPage()
    await waitFor(() => expect(screen.getByText('如何写验收报告')).toBeTruthy())
  })

  it('查无此条时展示接口错误文案', async () => {
    mocks.missing = true
    renderPage()
    await waitFor(() => expect(screen.getByText('知识库不存在')).toBeTruthy())
  })
})
