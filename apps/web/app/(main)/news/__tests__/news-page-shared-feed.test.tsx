// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * Web 资讯首页 × 跨端共享模型回归锁(2026-12-19 立)。
 *
 * 钉四件事:
 *  ① 请求参数由 @ihui/shared/news 唯一构造:只发 page/pageSize/categoryId/search,搜索键是 search 不是 keyword;
 *  ② 输入停顿 300ms 防抖自动搜、回车立即提交(与 RN NewsScreen 同一个 useNewsFeed);
 *  ③ 分类/置顶走统一端点并归一成共享形状(「全部」由 buildNewsCategoryOptions 合成,置顶只认 pinned 接口);
 *  ④ 网页内不得再手写第二套防抖/拼参/类型文件(RN 端也钉在同一条链上)。
 */
import { existsSync, readFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import React from 'react'
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'

import NewsPageClient from '../PageClient'

const TEST_DIR = dirname(fileURLToPath(import.meta.url))
const NEWS_DIR = resolve(TEST_DIR, '..')
const REPO_ROOT = resolve(TEST_DIR, '../../../../../..')
const read = (rel: string) => readFileSync(join(REPO_ROOT, rel), 'utf8')

interface HeaderProps {
  search: string
  onSearchChange: (v: string) => void
  onSearchSubmit?: () => void
}
interface ListProps {
  items: { id: string; title: string; isPinned: boolean; summary: string | null }[]
  isLoading: boolean
  error: unknown
  page: number
  totalPages: number
  total: number
  onPageChange: (p: number) => void
  onRetry?: () => void
  readIds?: string[]
  onItemOpen?: (id: string) => void
  favoriteIds?: readonly string[]
  onToggleFavorite?: (id: string) => void
  emptyTitle?: string
  emptyDescription?: string
}
interface Option {
  id: string
  label: string
}
interface SidebarProps {
  options: Option[]
  categoryId: string
  onCategoryChange: (id: string) => void
  pinned: { id: string; title: string; isPinned: boolean }[]
  onItemOpen?: (id: string) => void
}
type BarProps = Pick<SidebarProps, 'options' | 'categoryId' | 'onCategoryChange'>

const mocks = vi.hoisted(() => ({
  capture: {
    header: null as HeaderProps | null,
    list: null as ListProps | null,
    sidebar: null as SidebarProps | null,
    bar: null as BarProps | null,
  },
  calls: [] as Array<Record<string, unknown>>,
  getNews: vi.fn(),
  getNewsCategories: vi.fn(),
  getPinnedNewsArticles: vi.fn(),
  getNewsFavorites: vi.fn(),
}))

vi.mock('next-intl', async () => {
  const fs = await import('node:fs')
  const path = await import('node:path')
  const messages = JSON.parse(
    fs.readFileSync(
      path.resolve(process.cwd(), '../../packages/i18n/messages/web/zh-CN.json'),
      'utf8',
    ),
  ) as Record<string, unknown>
  const read = (key: string): string | undefined => {
    const found = key.split('.').reduce<unknown>((node, part) => {
      if (node && typeof node === 'object' && part in (node as Record<string, unknown>)) {
        return (node as Record<string, unknown>)[part]
      }
      return undefined
    }, messages)
    return typeof found === 'string' ? found : undefined
  }
  return {
    useLocale: () => 'zh-CN',
    useTranslations: (namespace?: string) => {
      const translate = (key: string, vars?: Record<string, unknown>) => {
        const template = (namespace ? read(`${namespace}.${key}`) : undefined) ?? read(key) ?? key
        return vars
          ? template.replace(/\{(\w+)\}/g, (_, name: string) => String(vars[name] ?? `{${name}}`))
          : template
      }
      translate.has = (key: string) =>
        (namespace ? read(`${namespace}.${key}`) !== undefined : false) || read(key) !== undefined
      return translate
    },
  }
})
vi.mock('next/navigation', () => ({
  usePathname: () => '/news',
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn(), prefetch: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
}))
vi.mock('next/link', () => ({
  default: ({ children, href, ...rest }: { children: React.ReactNode; href: string }) =>
    React.createElement('a', { href, ...rest }, children),
}))
vi.mock('@/components/common', () => ({
  PageShell: ({ children }: { children: React.ReactNode }) =>
    React.createElement('div', { 'data-testid': 'shell' }, children),
}))
vi.mock('../NewsDeskNav', () => ({
  NewsDeskNav: () => React.createElement('div', { 'data-testid': 'news-desk-nav' }),
  NewsDeskActions: () => React.createElement('div', { 'data-testid': 'news-desk-actions' }),
}))
vi.mock('@/components/layout', () => ({
  FeaturePageShell: ({ children }: { children: React.ReactNode }) =>
    React.createElement('div', { 'data-testid': 'shell' }, children),
}))
vi.mock('../NewsHero', () => ({
  NewsHero: () => React.createElement('div', { 'data-testid': 'news-hero' }),
}))
vi.mock('../NewsTrendCard', () => ({
  NewsTrendCard: () => React.createElement('div', { 'data-testid': 'news-trend-card' }),
}))
vi.mock('../NewsHeader', () => ({
  NewsHeader: (props: HeaderProps) => {
    mocks.capture.header = props
    return React.createElement('div', { 'data-testid': 'news-header' })
  },
}))
vi.mock('../NewsList', () => ({
  NewsList: (props: ListProps) => {
    mocks.capture.list = props
    return React.createElement('div', { 'data-testid': 'news-list' })
  },
}))
vi.mock('../NewsSidebar', () => ({
  NewsCategoryBar: (props: BarProps) => {
    mocks.capture.bar = props
    return React.createElement('div', { 'data-testid': 'news-category-bar' })
  },
  NewsSidebar: (props: SidebarProps) => {
    mocks.capture.sidebar = props
    return React.createElement('div', { 'data-testid': 'news-sidebar' })
  },
}))
vi.mock('@ihui/api-client', async (importOriginal) => {
  const actual = await importOriginal<Record<string, unknown>>()
  return {
    ...actual,
    getNews: (...args: unknown[]) => mocks.getNews(...args),
    getNewsCategories: (...args: unknown[]) => mocks.getNewsCategories(...args),
    getPinnedNewsArticles: (...args: unknown[]) => mocks.getPinnedNewsArticles(...args),
    getNewsFavorites: (...args: unknown[]) => mocks.getNewsFavorites(...args),
    getNewsIntelligence: async () => ({
      success: true,
      data: {
        stats: {
          totalArticles: 0,
          totalSources: 0,
          hotTopics: 0,
          latestReportPeriod: null,
          maxAiScore: null,
          selectedCount: 0,
        },
        hotTopics: [],
        reports: { daily: null, weekly: null, monthly: null },
        updatedAt: '',
        source: 'test',
      },
    }),
    getNewsReport: async (kind: string) => ({
      success: true,
      data: { kind, report: null, archive: [] },
    }),
  }
})

function renderPage() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    React.createElement(QueryClientProvider, { client: qc }, React.createElement(NewsPageClient)),
  )
}

async function waitReady() {
  await waitFor(() => expect(mocks.capture.sidebar).not.toBeNull())
  await waitFor(() => expect(mocks.capture.list?.isLoading).toBe(false))
  await waitFor(() => expect(mocks.capture.sidebar?.options.length).toBeGreaterThan(1))
}

beforeEach(() => {
  mocks.capture.header = null
  mocks.capture.list = null
  mocks.capture.sidebar = null
  mocks.capture.bar = null
  mocks.calls = []
  mocks.getNewsCategories.mockReset()
  mocks.getPinnedNewsArticles.mockReset()
  mocks.getNews.mockReset()
  mocks.getNewsFavorites.mockReset()
  window.localStorage.clear()

  mocks.getNewsCategories.mockResolvedValue({
    success: true,
    data: {
      list: [
        { id: 'CAT1', name: 'AI', sort: 1, status: 1 },
        { id: '', name: '' },
      ],
    },
  })
  mocks.getPinnedNewsArticles.mockResolvedValue({
    success: true,
    data: {
      list: [
        {
          id: 'p1',
          title: '置顶一',
          summary: null,
          coverImage: '/uploads/p.png',
          authorName: null,
          categoryId: 'CAT1',
          categoryName: null,
          viewCount: 2,
          publishedAt: '2026-12-18T00:00:00.000Z',
          isPinned: true,
        },
      ],
    },
  })
  mocks.getNews.mockImplementation(async (query: Record<string, unknown>) => {
    mocks.calls.push(query)
    return {
      success: true,
      data: {
        list: [
          {
            id: 'a1',
            title: '资讯一',
            summary: '摘要',
            coverImage: null,
            authorName: '作者',
            categoryName: 'AI',
            viewCount: 5,
            publishedAt: '2026-12-19T00:00:00.000Z',
            isPinned: false,
          },
        ],
        total: 45,
        page: query.page ?? 1,
        pageSize: query.pageSize ?? 20,
      },
    }
  })
})

afterEach(cleanup)

describe('Web 资讯首页 × 共享资讯模型', () => {
  it('首屏发标准参数,分类/文章/置顶都归一成共享形状', async () => {
    renderPage()
    await waitReady()
    expect(mocks.calls[0]).toEqual({ page: 1, pageSize: 20, selected: '1' })
    expect(mocks.calls.every((q) => !('keyword' in q))).toBe(true)
    expect(mocks.capture.sidebar?.options).toEqual([
      { id: 'all', label: '全部分类' },
      { id: 'CAT1', label: 'AI' },
    ])
    expect(mocks.capture.bar?.options).toEqual(mocks.capture.sidebar?.options)
    expect(mocks.capture.list?.total).toBe(45)
    expect(mocks.capture.list?.totalPages).toBe(3)
    expect(mocks.capture.list?.items[0]).toMatchObject({
      id: 'a1',
      title: '资讯一',
      isPinned: false,
      summary: '摘要',
    })
    expect(mocks.capture.sidebar?.pinned[0]).toMatchObject({
      id: 'p1',
      title: '置顶一',
      isPinned: true,
    })
  })

  it('输入走 300ms 防抖,发 search 键绝不发 keyword', async () => {
    renderPage()
    await waitReady()
    const before = mocks.calls.length
    act(() => mocks.capture.header?.onSearchChange('  具身AI  '))
    // 防抖未到,不许立刻打请求
    expect(mocks.calls.length).toBe(before)
    await waitFor(() => expect(mocks.calls.some((q) => q.search === '具身AI')).toBe(true), {
      timeout: 2000,
    })
    const hit = mocks.calls.find((q) => q.search === '具身AI')
    expect(hit).toEqual({ page: 1, pageSize: 20, selected: '1', search: '具身AI' })
    expect(mocks.calls.some((q) => 'keyword' in q)).toBe(false)
  })

  it('回车提交立即生效,不等防抖', async () => {
    renderPage()
    await waitReady()
    act(() => mocks.capture.header?.onSearchChange('即时'))
    act(() => mocks.capture.header?.onSearchSubmit?.())
    await waitFor(() => expect(mocks.calls.some((q) => q.search === '即时')).toBe(true))
  })

  it('频道条对齐 AIHOT:全部 / 一手 / 论文 分别发对应筛选参数', async () => {
    renderPage()
    await waitReady()
    fireEvent.click(screen.getByRole('tab', { name: '全部' }))
    await waitFor(() =>
      expect(
        mocks.calls.some(
          (q) => q.page === 1 && q.pageSize === 20 && !('selected' in q) && !('firstParty' in q),
        ),
      ).toBe(true),
    )
    fireEvent.click(screen.getByRole('tab', { name: '一手' }))
    await waitFor(() =>
      expect(mocks.calls.some((q) => q.firstParty === '1' && !('selected' in q))).toBe(true),
    )
    fireEvent.click(screen.getByRole('tab', { name: '论文' }))
    await waitFor(() => expect(mocks.calls.some((q) => q.topic === 'paper')).toBe(true))
  })

  it('切换分类带 categoryId 且页码立即回落第 1 页(不拿旧页码多打一次请求)', async () => {
    renderPage()
    await waitReady()
    act(() => mocks.capture.list?.onPageChange(2))
    await waitFor(() => expect(mocks.calls.some((q) => q.page === 2)).toBe(true))
    act(() => mocks.capture.bar?.onCategoryChange('CAT1'))
    await waitFor(() =>
      expect(mocks.calls.some((q) => q.categoryId === 'CAT1' && q.page === 1)).toBe(true),
    )
    expect(mocks.capture.sidebar?.categoryId).toBe('CAT1')
    expect(mocks.calls.some((q) => q.categoryId === 'CAT1' && q.page === 2)).toBe(false)
  })

  it('已读状态走共享 useNewsReadIds:读 localStorage 同键,点击后写入并传给列表', async () => {
    window.localStorage.setItem('news_read_ids', JSON.stringify(['old-id']))
    renderPage()
    await waitReady()
    await waitFor(() => expect(mocks.capture.list?.readIds).toEqual(['old-id']))
    expect(typeof mocks.capture.list?.onItemOpen).toBe('function')
    expect(typeof mocks.capture.sidebar?.onItemOpen).toBe('function')
    act(() => mocks.capture.list?.onItemOpen?.('a1'))
    await waitFor(() => expect(mocks.capture.list?.readIds).toEqual(['old-id', 'a1']))
    expect(JSON.parse(window.localStorage.getItem('news_read_ids') ?? '[]')).toEqual([
      'old-id',
      'a1',
    ])
    // 重复点击同一篇不重复追加
    act(() => mocks.capture.list?.onItemOpen?.('a1'))
    expect(mocks.capture.list?.readIds).toEqual(['old-id', 'a1'])
  })

  it('收藏走共享 useNewsFavorites:本地持久化、收藏视图按 id 批量拉取并按收藏顺序展示', async () => {
    window.localStorage.setItem('news_favorite_ids', JSON.stringify(['a1', 'p1']))
    mocks.getNewsFavorites.mockResolvedValue({
      success: true,
      data: {
        list: [
          {
            id: 'p1',
            title: '置顶一',
            summary: null,
            coverImage: null,
            authorName: '作者',
            categoryName: 'AI',
            viewCount: 2,
            publishedAt: '2026-12-18T00:00:00.000Z',
            isPinned: true,
          },
          {
            id: 'a1',
            title: '资讯一',
            summary: '摘要',
            coverImage: null,
            authorName: '作者',
            categoryName: 'AI',
            viewCount: 5,
            publishedAt: '2026-12-19T00:00:00.000Z',
            isPinned: false,
          },
        ],
      },
    })
    renderPage()
    await waitReady()
    await waitFor(() => expect(mocks.capture.list?.favoriteIds).toEqual(['a1', 'p1']))
    expect(mocks.getNewsFavorites).toHaveBeenCalledWith(['a1', 'p1'])

    mocks.capture.list = null
    fireEvent.click(screen.getByRole('tab', { name: '我的收藏' }))
    await waitFor(() =>
      expect(mocks.capture.list?.items.map((item) => item.id)).toEqual(['a1', 'p1']),
    )

    act(() => mocks.capture.list?.onToggleFavorite?.('a1'))
    await waitFor(() =>
      expect(JSON.parse(window.localStorage.getItem('news_favorite_ids') ?? '[]')).toEqual(['p1']),
    )
    const lastList = (mocks.capture as { list: ListProps | null }).list
    expect(lastList?.favoriteIds).toEqual(['p1'])
  })
})

describe('资讯页单一真相源结构锁', () => {
  it('Web 首页只做薄视图:防抖/拼参/本地类型文件都已退场', () => {
    const page = readFileSync(join(NEWS_DIR, 'PageClient.tsx'), 'utf8')
    expect(page).toContain('useNewsFeed')
    expect(page, '已读状态必须复用跨端共享 hook,不得端内自写 storage 读写').toContain(
      'useNewsReadIds',
    )
    expect(page).toContain('@ihui/shared/news')
    expect(page, '页面内不得再写第二套防抖').not.toContain('setTimeout(')
    expect(page, '页面内不得再手拼 URLSearchParams').not.toContain('URLSearchParams')
    expect(page, '搜索键不得再出现 keyword').not.toMatch(/['"`]keyword['"`]/)
    expect(existsSync(join(NEWS_DIR, 'types.ts')), '本地重复类型文件应已删除').toBe(false)
    const sidebar = readFileSync(join(NEWS_DIR, 'NewsSidebar.tsx'), 'utf8')
    expect(sidebar).toContain("from '@ihui/shared/news'")
    const list = readFileSync(join(NEWS_DIR, 'NewsList.tsx'), 'utf8')
    expect(list).toContain("from '@ihui/shared/news'")
    expect(list, '分页常量不得在端内写死').not.toMatch(/PAGE_SIZE\s*=\s*20/)
  })

  it('RN 资讯屏与 Web 消费同一个共享 hook 和参数构造器', () => {
    const rn = read('apps/mobile-rn/src/screens/NewsScreen.tsx')
    expect(rn).toContain('useNewsFeed')
    expect(rn, '已读状态必须与 Web 共用 useNewsReadIds').toContain('useNewsReadIds')
    expect(rn).toContain('@ihui/shared/news')
    expect(rn, 'RN 屏不得再手拼 keyword 字段').not.toMatch(/keyword\s*\?:/)
    expect(rn).toContain('getNewsCategories')
    expect(rn).toContain('getPinnedNewsArticles')
    const feed = read('packages/shared/src/news/feed.ts')
    expect(feed).toMatch(/sp\.set\(\s*'search'/)
    expect(feed).not.toMatch(/set\(\s*['"`]keyword['"`]/)
  })

  it('Web 与 RN 资讯详情页共用 api-client 取数与共享归一,不得各自定义裸行/拆标签', () => {
    const web = readFileSync(join(NEWS_DIR, '[id]', 'PageClient.tsx'), 'utf8')
    expect(web).toContain('getNewsById')
    expect(web).toContain('normalizeNewsArticleDetail')
    expect(web, '详情页不得绕开 api-client 直连').not.toContain('apiOrThrow')
    expect(web, '详情页不得保留本地 NewsArticle/ArticleDetail 类型').not.toContain(
      'interface NewsArticle',
    )
    expect(web, '标签拆分必须由共享归一完成').not.toContain(".split(',')")

    const rn = read('apps/mobile-rn/src/screens/NewsArticleScreen.tsx')
    expect(rn).toContain('getNewsById')
    expect(rn).toContain('normalizeNewsArticleDetail')
    expect(rn, 'RN 详情壳不得绕开 api-client 直连').not.toContain('fetchApi')
    expect(rn, 'RN 详情壳不得保留本地裸行类型/标签拆分/投影函数').not.toMatch(
      /interface NewsRawArticle|function normalizeTags|function toArticle/,
    )

    const api = read('packages/api-client/src/endpoints/community.ts')
    expect(api).toContain('interface NewsDetailRow')
    expect(api).toMatch(
      /getNewsById\(\s*id: string,?\s*\): Promise<ApiResult<\{ article: NewsDetailRow; story\?: unknown \}>>/,
    )
    expect(read('packages/shared/src/news/index.ts')).toContain("export * from './detail'")
  })

  it('Web 与 RN 搜索态共用同一份「情报直答」链路,不得端内各造一套', () => {
    const webPage = readFileSync(join(NEWS_DIR, 'PageClient.tsx'), 'utf8')
    const webCard = readFileSync(join(NEWS_DIR, 'NewsAnswerCard.tsx'), 'utf8')
    const rnScreen = read('apps/mobile-rn/src/screens/NewsScreen.tsx')
    const rnCard = read('packages/app/src/features/NewsAnswerCard.tsx')
    const hook = read('packages/shared/src/hooks/use-news-ask.ts')

    expect(webPage).toContain('NewsAnswerCard')
    expect(rnScreen).toContain('NewsAnswerCard')
    expect(webCard).toContain('useNewsAsk')
    expect(webCard).not.toContain('useState')
    expect(webCard, 'Web 卡片不得端内直连接口').not.toContain('fetchApi')
    expect(rnCard).toContain('useNewsAsk')
    expect(rnCard, 'RN 卡片不得端内直连接口').not.toContain('fetchApi')
    expect(hook).toContain('getNewsAsk')
    expect(hook).toContain('normalizeNewsAskResult')
    expect(read('packages/api-client/src/endpoints/news.ts')).toContain('getNewsAsk')
    expect(read('packages/shared/src/news/index.ts')).toContain("export * from './ask'")
    expect(webPage).toContain('onAsk')
    expect(rnScreen).toContain('onAsk')
    expect(webCard).toContain('followUps')
    expect(rnCard).toContain('followUps')
    expect(webCard).toContain('data.stats.sourceCount')
    expect(rnCard).toContain('data.stats.sourceCount')
  })

  it('Web 与 RN 的 7 日情报脉搏共用同一份趋势链路,不得端内各造一套', () => {
    const webPage = readFileSync(join(NEWS_DIR, 'PageClient.tsx'), 'utf8')
    const webCard = readFileSync(join(NEWS_DIR, 'NewsTrendCard.tsx'), 'utf8')
    const rnScreen = read('apps/mobile-rn/src/screens/NewsScreen.tsx')
    const rnPanel = read('packages/app/src/features/news/NewsTrendPanel.tsx')
    const hook = read('packages/shared/src/hooks/use-news-trends.ts')

    expect(webPage).toContain('NewsTrendCard')
    expect(webPage).toContain('onSelectTopic={feed.selectTopic}')
    expect(rnScreen).toContain('NewsTrendPanel')
    expect(webCard).toContain('useNewsTrends')
    expect(webCard).not.toContain('fetchApi')
    expect(rnPanel).toContain('useNewsTrends')
    expect(rnPanel).not.toContain('fetchApi')
    expect(hook).toContain('getNewsTrends')
    expect(hook).toContain('normalizeNewsTrends')
    expect(read('packages/api-client/src/endpoints/community.ts')).toContain('getNewsTrends')
    expect(read('packages/shared/src/news/index.ts')).toContain("export * from './trends'")
  })

  it('Web 分类页同走 api-client 统一出口,不得再直连 /api/news', () => {
    const categoryPage = readFileSync(join(NEWS_DIR, 'category', '[id]', 'PageClient.tsx'), 'utf8')
    expect(categoryPage).toContain('getNewsCategories')
    expect(categoryPage).toMatch(/\bgetNews\s*\(/)
    expect(categoryPage, '分类页不得绕开 api-client 直连').not.toContain('apiOrThrow')
    expect(categoryPage, '分类页不得再手拼 /api/news 地址').not.toContain('/api/news')
    expect(categoryPage, '请求参数必须由共享构造器生成').toContain('buildNewsArticlesQuery')
  })
})
