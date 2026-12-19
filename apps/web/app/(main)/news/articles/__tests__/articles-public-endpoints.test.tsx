// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

/**
 * 公开文章页（AI 技术文章）匿名可读回归锁。
 *
 * 钉住：
 *  ① 列表、热榜、详情只走匿名可读的 /api/news/*（api-client 的 getNews /
 *     getNewsCategories / getNewsById），禁止回调需登录的 /api/article/*；
 *  ② 远程封面用 NewsCoverImage 直连原图地址，不走 next/image 代理；
 *  ③ 公开详情对可空正文做归一，匿名访问不触发登录态写接口。
 */
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import React from 'react'
import { act, cleanup, render, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'

import ArticlesPageClient from '../PageClient'
import HotArticlesPage from '../hot/page'
import ArticleDetailPage from '../[id]/PageClient'

interface CapturedListProps {
  items: { id: string; title: string }[]
  isLoading: boolean
  total: number
}
interface CapturedSidebarProps {
  categories: { id: string; name: string }[]
  categoryId: string
  onSelectCategory: (id: string) => void
}

const mocks = vi.hoisted(() => ({
  list: null as CapturedListProps | null,
  sidebar: null as CapturedSidebarProps | null,
  getNews: vi.fn(),
  getNewsCategories: vi.fn(),
  getNewsById: vi.fn(),
  recordBrowseVisit: vi.fn(),
}))

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string, vars?: Record<string, unknown>) =>
    vars ? `${key}:${JSON.stringify(vars)}` : key,
  useLocale: () => 'zh-CN',
}))
vi.mock('next/navigation', () => ({ useParams: () => ({ id: 'ART1' }) }))
vi.mock('next/link', () => ({
  default: ({ children, href, ...rest }: { children: React.ReactNode; href: string }) =>
    React.createElement('a', { href, ...rest }, children),
}))
vi.mock('@/lib/api-result', () => ({
  unwrapApiResult: (r: { success: boolean; data?: unknown; error?: string }) => {
    if (!r.success) throw new Error(r.error ?? 'failed')
    return r.data
  },
}))
vi.mock('@ihui/ui-react', () => ({
  Card: ({ children }: { children: React.ReactNode }) => React.createElement('div', null, children),
  CardContent: ({ children }: { children: React.ReactNode }) =>
    React.createElement('div', null, children),
}))
vi.mock('@ihui/ui-react/search-input', () => ({
  SearchInput: (props: Record<string, unknown>) =>
    React.createElement('input', { 'aria-label': String(props['aria-label'] ?? '') }),
}))
vi.mock('@/components/common', () => ({
  PageShell: ({ children }: { children: React.ReactNode }) => React.createElement('div', null, children),
  Empty: ({ title }: { title: string }) => React.createElement('div', null, title),
  ListPager: () => React.createElement('div'),
  SafeHtml: ({ html }: { html: string }) => React.createElement('div', { 'data-testid': 'safe-html' }, html),
}))
vi.mock('@/components/common/ErrorState', () => ({
  ErrorState: ({ message }: { message: string }) => React.createElement('div', null, message),
}))
vi.mock('@/components/news/NewsCoverImage', () => ({
  NewsCoverImage: ({ src, alt }: { src: string; alt: string }) =>
    React.createElement('img', { 'data-testid': 'news-cover', src, alt }),
}))
vi.mock('../ArticlesList', () => ({
  ArticlesList: (props: CapturedListProps) => {
    mocks.list = props
    return React.createElement('div', { 'data-testid': 'articles-list' })
  },
}))
vi.mock('../ArticlesSidebar', () => ({
  ArticlesSidebar: (props: CapturedSidebarProps) => {
    mocks.sidebar = props
    return React.createElement('div', { 'data-testid': 'articles-sidebar' })
  },
}))
vi.mock('@/stores/auth', () => ({
  useAuthStore: (selector: (s: { isAuthenticated: boolean }) => unknown) =>
    selector({ isAuthenticated: false }),
}))
vi.mock('@/lib/format', () => ({ formatLocaleDate: () => '2026-12-20' }))
vi.mock('@/lib/seo/schema-article', () => ({ generateArticleSchema: () => ({}) }))
vi.mock('@/lib/seo/json-ld', () => ({ jsonLdHtml: () => '{}' }))
vi.mock('@ihui/api-client', () => ({
  getNews: (...args: unknown[]) => mocks.getNews(...args),
  getNewsCategories: (...args: unknown[]) => mocks.getNewsCategories(...args),
  getNewsById: (...args: unknown[]) => mocks.getNewsById(...args),
  recordBrowseVisit: (...args: unknown[]) => mocks.recordBrowseVisit(...args),
}))

const ARTICLE = {
  id: 'ART1',
  title: '公开文章一',
  summary: '文章摘要',
  coverImage: 'https://example.com/cover.jpg',
  authorName: '作者',
  categoryId: 'CAT1',
  categoryName: 'AI 模型发布',
  content: '文章正文',
  viewCount: 12,
  likeCount: 0,
  isLiked: false,
  publishedAt: '2026-12-20T00:00:00.000Z',
}

function renderPage(node: React.ReactElement) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(React.createElement(QueryClientProvider, { client: qc }, node))
}

beforeEach(() => {
  mocks.list = null
  mocks.sidebar = null
  mocks.getNews.mockReset()
  mocks.getNewsCategories.mockReset()
  mocks.getNewsById.mockReset()
  mocks.recordBrowseVisit.mockReset()
  mocks.getNewsCategories.mockResolvedValue({
    success: true,
    data: { list: [{ id: 'CAT1', name: 'AI 模型发布', sort: 1, status: 1 }] },
  })
  mocks.getNews.mockResolvedValue({
    success: true,
    data: { list: [ARTICLE], total: 1, page: 1, pageSize: 20 },
  })
  mocks.getNewsById.mockResolvedValue({
    success: true,
    data: { article: { ...ARTICLE, title: '详情标题', content: null } },
  })
})

afterEach(cleanup)

describe('公开文章页匿名可读', () => {
  it('列表页走公开分类/文章接口，并按分类筛选', async () => {
    renderPage(React.createElement(ArticlesPageClient))
    await waitFor(() => expect(mocks.getNews).toHaveBeenCalledTimes(1))
    expect(mocks.getNewsCategories).toHaveBeenCalledTimes(1)
    expect(mocks.getNews).toHaveBeenCalledWith({
      page: 1,
      pageSize: 20,
      categoryId: undefined,
      search: undefined,
    })
    await waitFor(() => expect(mocks.sidebar?.categories.length).toBe(1))
    expect(mocks.list?.items[0]?.title).toBe('公开文章一')

    act(() => mocks.sidebar?.onSelectCategory('CAT1'))
    await waitFor(() => expect(mocks.getNews).toHaveBeenCalledTimes(2))
    expect(mocks.getNews).toHaveBeenLastCalledWith({
      page: 1,
      pageSize: 20,
      categoryId: 'CAT1',
      search: undefined,
    })
  })

  it('热榜页走公开资讯 score 排序并直连远程封面', async () => {
    const { getByText, getByTestId } = renderPage(React.createElement(HotArticlesPage))
    await waitFor(() => expect(mocks.getNews).toHaveBeenCalledTimes(1))
    expect(mocks.getNews).toHaveBeenCalledWith({ page: 1, pageSize: 20, sort: 'score' })
    await waitFor(() => expect(getByText('公开文章一')).toBeTruthy())
    expect(getByTestId('news-cover').getAttribute('src')).toBe('https://example.com/cover.jpg')
  })

  it('详情页走公开详情接口，正文可空不崩且匿名不写浏览历史', async () => {
    const { getByText, getByTestId } = renderPage(React.createElement(ArticleDetailPage))
    await waitFor(() => expect(mocks.getNewsById).toHaveBeenCalledWith('ART1'))
    await waitFor(() => expect(getByText('详情标题')).toBeTruthy())
    expect(getByTestId('news-cover').getAttribute('src')).toBe('https://example.com/cover.jpg')
    expect(getByTestId('safe-html').textContent).toBe('')
    expect(mocks.recordBrowseVisit).not.toHaveBeenCalled()
  })

  it('公开文章页源码不再引用需登录的 /api/article/* 封装', () => {
    const protectedNames =
      /\b(listArticleCategories|listArticles|listHotArticles|getArticleDetail)\b/
    for (const rel of ['../PageClient.tsx', '../hot/page.tsx', '../[id]/PageClient.tsx']) {
      const src = readFileSync(fileURLToPath(new URL(rel, import.meta.url)), 'utf8')
      expect(src).not.toMatch(protectedNames)
    }
  })
})