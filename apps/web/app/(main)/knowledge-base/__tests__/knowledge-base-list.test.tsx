// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 知识库列表页 Web 原生实现回归钉桩。
 *
 * 当前页面已从旧共享移动屏迁移为 Web 原生列表，测试对齐现实现：
 *  ① 挂载按第 1 页、每页 10 条取数，分类与条目字段正确展示，总数驱动分页器；
 *  ② 搜索框输入经去抖后带 search 从第 1 页重查；
 *  ③ 分页器下一页以 page=2 重查并展示新页条目，而不是本地追加旧数据。
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import React from 'react'
import { render, cleanup, waitFor, fireEvent } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'

import KnowledgeBasePageClient from '../PageClient'

interface ListQuery {
  page?: number
  pageSize?: number
  search?: string
  categoryId?: string
}

interface PagerProps {
  summary: string
  page: number
  totalPages: number
  onPrev: () => void
  onNext: () => void
}

const mocks = vi.hoisted(() => ({
  calls: [] as ListQuery[],
}))

vi.mock('next-intl', () => ({
  useLocale: () => 'zh-CN',
  useTranslations: () => (key: string) => key,
}))
vi.mock('@/hooks/use-auth-gate', () => ({ useAuthGate: () => ({ ready: true, allow: true }) }))
vi.mock('@/components/common', () => ({
  AuthGatePrompt: () => React.createElement('div', { 'data-testid': 'auth-gate' }),
  ListPager: ({ summary, page, totalPages, onPrev, onNext }: PagerProps) =>
    React.createElement(
      'div',
      { 'data-testid': 'kb-pager' },
      React.createElement('span', null, summary),
      React.createElement('button', { type: 'button', onClick: onPrev }, '上一页'),
      React.createElement('button', { type: 'button', onClick: onNext }, '下一页'),
      React.createElement('span', null, page + '/' + totalPages),
    ),
}))

vi.mock('@ihui/api-client', () => ({
  getKnowledgeBaseCategories: () =>
    Promise.resolve({
      success: true,
      data: { list: [{ id: 'c1', name: '入门', count: 3 }] },
    }),
  listKnowledgeBases: (q: ListQuery) => {
    mocks.calls.push(q)
    const page = Number(q.page ?? 1)
    return Promise.resolve({
      success: true,
      data: {
        list: [
          {
            id: 'a' + page + '-1',
            title: '文章 ' + page,
            summary: null,
            categoryName: null,
            authorName: '李春川',
            coverImage: null,
            viewCount: 0,
            updatedAt: '2026-12-01T00:00:00Z',
          },
        ],
        total: 40,
      },
    })
  },
}))

function renderPage() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    React.createElement(
      QueryClientProvider,
      { client: qc },
      React.createElement(KnowledgeBasePageClient),
    ),
  )
}

afterEach(cleanup)
beforeEach(() => {
  mocks.calls = []
})

describe('知识库列表页 Web 原生实现', () => {
  it('挂载按第 1 页每页 10 条取数，分类、条目与分页器正常渲染', async () => {
    const { findByText, getByTestId } = renderPage()
    await waitFor(() => expect(mocks.calls.length).toBe(1))
    expect(mocks.calls[0]?.page).toBe(1)
    expect(mocks.calls[0]?.pageSize).toBe(10)
    expect(mocks.calls[0]?.search).toBeUndefined()
    expect(await findByText('文章 1')).toBeTruthy()
    expect(await findByText('入门')).toBeTruthy()
    expect(await findByText('李春川')).toBeTruthy()
    expect(getByTestId('kb-pager').textContent).toContain('1 / 4')
  })

  it('搜索框输入经去抖后带 search 从第 1 页重查', async () => {
    const { getByRole } = renderPage()
    await waitFor(() => expect(mocks.calls.length).toBe(1))
    fireEvent.change(getByRole('searchbox'), { target: { value: '备案' } })
    await waitFor(() => expect(mocks.calls.length).toBe(2), { timeout: 2000 })
    expect(mocks.calls[1]?.search).toBe('备案')
    expect(mocks.calls[1]?.page).toBe(1)
  })

  it('分页器下一页以 page=2 重查并展示新页条目', async () => {
    const { findByText, getByText } = renderPage()
    await waitFor(() => expect(mocks.calls.length).toBe(1))
    expect(await findByText('文章 1')).toBeTruthy()
    fireEvent.click(getByText('下一页'))
    await waitFor(() => expect(mocks.calls.length).toBe(2))
    expect(mocks.calls[1]?.page).toBe(2)
    expect(await findByText('文章 2')).toBeTruthy()
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
