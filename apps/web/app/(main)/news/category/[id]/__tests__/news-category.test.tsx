// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 资讯分类页 × 共享屏装配钉桩(2026-12-06)。
 *
 * 钉三件事:
 *  ① 分类列表解析出分类名 + 文章第一页原样交给共享屏;
 *  ② web 有地址栏,分页保持 `?page=` 语义:翻页回调把 page 写回 URL(不走触底追加);
 *  ③ 点文章按 id 跳资讯详情。
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import React from 'react'
import { render, cleanup, waitFor, act } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'

import NewsCategoryPageClient from '../PageClient'

interface CapturedProps {
  categoryName: string | null
  items: { id: string; title: string }[]
  total: number
  loading: boolean
  error: string
  page?: number
  totalPages?: number
  onPageChange?: (page: number) => void
  onBack: () => void
  onRefresh: () => void
  onSelect: (id: string) => void
}

const mocks = vi.hoisted(() => ({
  captured: null as CapturedProps | null,
  pushes: [] as string[],
  newsQueries: [] as Record<string, unknown>[],
  fail: false,
}))

vi.mock('next-intl', () => ({ useTranslations: () => (key: string) => key }))
vi.mock('next/navigation', () => ({
  useParams: () => ({ id: 'CAT1' }),
  useSearchParams: () => new URLSearchParams('page=2'),
  useRouter: () => ({ push: (u: string) => mocks.pushes.push(u), back: vi.fn() }),
}))

vi.mock('@ihui/api-client', () => ({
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
}))

vi.mock('@ihui/rn-app/pilot', () => ({
  NewsCategoryScreen: (props: CapturedProps) => {
    mocks.captured = props
    return React.createElement('div', { 'data-testid': 'news-category-screen' })
  },
}))

function renderPage() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    React.createElement(
      QueryClientProvider,
      { client: qc },
      React.createElement(NewsCategoryPageClient),
    ),
  )
}

function lastProps(): CapturedProps {
  if (!mocks.captured) throw new Error('页面没有渲染 NewsCategoryScreen —— 共享屏被绕开了')
  return mocks.captured
}

afterEach(cleanup)
beforeEach(() => {
  mocks.captured = null
  mocks.pushes = []
  mocks.newsQueries = []
  mocks.fail = false
})

describe('资讯分类页 × NewsCategoryScreen 装配', () => {
  it('分类名与第一页文章交给共享屏,页码来自 URL', async () => {
    const { getByTestId } = renderPage()
    expect(getByTestId('news-category-screen')).toBeTruthy()
    await waitFor(() => expect(lastProps().categoryName).toBe('行业动态'))
    await waitFor(() => expect(lastProps().items.length).toBe(1))
    expect(lastProps().items[0]?.title).toBe('第二页第一篇')
    expect(lastProps().page).toBe(2)
    expect(lastProps().totalPages).toBe(3)
    expect(lastProps().total).toBe(45)
    expect(lastProps().error).toBe('')
    expect(mocks.newsQueries[0]).toMatchObject({ page: 2, pageSize: 20, categoryId: 'CAT1' })
    expect(mocks.newsQueries[0]).not.toHaveProperty('keyword')
  })

  it('翻页把 page 写回地址栏(保持 ?page= 语义)', async () => {
    renderPage()
    await waitFor(() => expect(lastProps().onPageChange).toBeTypeOf('function'))
    act(() => lastProps().onPageChange?.(3))
    expect(mocks.pushes).toEqual(['/news/category/CAT1?page=3'])
  })

  it('点文章按 id 跳资讯详情', async () => {
    renderPage()
    await waitFor(() => expect(lastProps().items.length).toBe(1))
    act(() => lastProps().onSelect('A21'))
    expect(mocks.pushes).toEqual(['/news/A21'])
  })

  it('接口失败时错误文案进共享屏错误态', async () => {
    mocks.fail = true
    renderPage()
    await waitFor(() => expect(lastProps().error).toBe('接口挂了'))
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
