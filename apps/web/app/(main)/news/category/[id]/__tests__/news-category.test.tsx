import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest'
import { cleanup, render, screen, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'

const mocks = vi.hoisted(() => ({
  newsQueries: [] as Record<string, unknown>[],
  fail: false,
}))

vi.mock('next-intl', () => ({
  useTranslations: (ns?: string) => (key: string) => (ns ? `${ns}.${key}` : key),
}))
vi.mock('next/navigation', () => ({
  useParams: () => ({ id: 'CAT1' }),
  useSearchParams: () => new URLSearchParams('page=2'),
}))

vi.mock('@/components/news/NewsCoverImage', () => ({
  NewsCoverImage: ({ alt }: { alt: string }) => <span role="img" aria-label={alt} />,
}))

vi.mock('@ihui/api-client', async (importOriginal) => {
  const actual = (await importOriginal()) as Record<string, unknown>
  return {
    ...actual,
    getNewsCategories: () =>
      mocks.fail
        ? Promise.resolve({ success: false, error: '接口挂了' })
        : Promise.resolve({
            success: true,
            data: { list: [{ id: 'CAT1', name: '行业动态', sort: 1, status: 1 }] },
          }),
    getNews: (query: Record<string, unknown>) => {
      mocks.newsQueries.push(query)
      return mocks.fail
        ? Promise.resolve({ success: false, error: '接口挂了' })
        : Promise.resolve({
            success: true,
            data: {
              list: [{ id: 'A21', title: '第二页第一篇', viewCount: 7 }],
              total: 45,
              page: 2,
              pageSize: 20,
            },
          })
    },
  }
})

import NewsCategoryPageClient from '../PageClient'

function renderPage() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={qc}>
      <NewsCategoryPageClient />
    </QueryClientProvider>,
  )
}

afterEach(cleanup)
beforeEach(() => {
  mocks.newsQueries = []
  mocks.fail = false
})

describe('资讯分类页', () => {
  it('展示分类名与 URL 指定页的文章，请求带分类与页码', async () => {
    renderPage()
    await waitFor(() => expect(screen.getByText('行业动态')).toBeTruthy())
    await waitFor(() => expect(screen.getByText('第二页第一篇')).toBeTruthy())
    expect(mocks.newsQueries[0]).toMatchObject({ page: 2, pageSize: 20, categoryId: 'CAT1' })
    expect(mocks.newsQueries[0]).not.toHaveProperty('keyword')
    expect(screen.getByText('2 / 3')).toBeTruthy()
    expect(screen.getByText('news.prev').closest('a')?.getAttribute('href')).toBe(
      '/news/category/CAT1?page=1',
    )
    expect(screen.getByText('news.next').closest('a')?.getAttribute('href')).toBe(
      '/news/category/CAT1?page=3',
    )
  })

  it('文章卡片按 id 链接到资讯详情', async () => {
    renderPage()
    await waitFor(() => expect(screen.getByText('第二页第一篇')).toBeTruthy())
    expect(screen.getByText('第二页第一篇').closest('a')?.getAttribute('href')).toBe('/news/A21')
  })

  it('接口失败时展示错误文案与重试按钮', async () => {
    mocks.fail = true
    renderPage()
    await waitFor(() => expect(screen.getByText('接口挂了')).toBeTruthy())
    expect(screen.getByText('common.retry')).toBeTruthy()
  })
})
