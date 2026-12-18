// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 知识库列表页 × 共享屏装配钉桩(2026-12-06)。
 *
 * 钉三件事:
 *  ① 挂载取一次列表(20 条/批),条目映射兜底 null 字段、分类映射进 chips;
 *  ② 搜索词变化由共享屏去抖回吐,承载器据此重查(带 search 参数);
 *  ③ 上拉加载更多追加而不是替换。
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import React from 'react'
import { render, cleanup, waitFor } from '@testing-library/react'

import KnowledgeBasePageClient from '../PageClient'

interface CapturedProps {
  t: (key: string) => string
  titleText?: string
  subtitleText?: string
  items: { id: string; title: string; summary: string | null; categoryName: string | null; authorName: string | null; updatedAt: string | null }[]
  categories: { id: string; name: string; count: number }[]
  activeCategoryId: string
  search: string
  total: number
  loading: boolean
  refreshing: boolean
  loadingMore: boolean
  hasMore: boolean
  error: string
  onSearchChange: (v: string) => void
  onCategoryChange: (v: string) => void
  onLoadMore: () => void
  onRefresh: () => void
  onRetry: () => void
  onSelect: (item: { id: string }) => void
}

const mocks = vi.hoisted(() => ({
  captured: null as CapturedProps | null,
  calls: [] as Record<string, unknown>[],
  pushes: [] as string[],
}))

vi.mock('next-intl', () => ({ useTranslations: () => (key: string) => key }))
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: (u: string) => mocks.pushes.push(u), back: vi.fn() }),
}))
vi.mock('@/hooks/use-auth-gate', () => ({ useAuthGate: () => ({ ready: true, allow: true }) }))
vi.mock('@/components/common', () => ({ AuthGatePrompt: () => React.createElement('div') }))

vi.mock('@ihui/api-client', () => ({
  getKnowledgeBaseCategories: () =>
    Promise.resolve({
      success: true,
      data: { list: [{ id: 'c1', name: '入门', count: 3 }] },
    }),
  listKnowledgeBases: (q: Record<string, unknown>) => {
    mocks.calls.push(q)
    const page = Number(q.page ?? 1)
    return Promise.resolve({
      success: true,
      data: {
        list: [
          {
            id: `a${page}-1`,
            title: `文章 ${page}`,
            summary: null,
            categoryName: null,
            authorName: '李春川',
            updatedAt: '2026-12-01T00:00:00Z',
          },
        ],
        total: 40,
      },
    })
  },
}))

vi.mock('@ihui/rn-app/pilot', () => ({
  KnowledgeBaseListScreen: (props: CapturedProps) => {
    mocks.captured = props
    return React.createElement('div', { 'data-testid': 'kb-list-screen' })
  },
}))

function lastProps(): CapturedProps {
  if (!mocks.captured) throw new Error('页面没有渲染 KnowledgeBaseListScreen —— 共享屏被绕开了')
  return mocks.captured
}

afterEach(cleanup)
beforeEach(() => {
  mocks.captured = null
  mocks.calls = []
  mocks.pushes = []
})

describe('知识库列表页 × KnowledgeBaseListScreen 装配', () => {
  it('挂载取一次列表,条目与分类映射进共享屏', async () => {
    const { getByTestId } = render(React.createElement(KnowledgeBasePageClient))
    expect(getByTestId('kb-list-screen')).toBeTruthy()
    await waitFor(() => expect(mocks.calls.length).toBe(1))
    expect(mocks.calls[0]?.page).toBe(1)
    expect(mocks.calls[0]?.pageSize).toBe(20)
    await waitFor(() => expect(lastProps().items.length).toBe(1))
    const item = lastProps().items[0]
    expect(item?.summary).toBeNull()
    expect(item?.authorName).toBe('李春川')
    await waitFor(() => expect(lastProps().categories.length).toBe(1))
    expect(lastProps().titleText).toBe('title')
    expect(lastProps().subtitleText).toBe('subtitle')
    expect(lastProps().total).toBe(40)
    expect(lastProps().hasMore).toBe(true)
  })

  it('搜索词回吐后带 search 重查', async () => {
    render(React.createElement(KnowledgeBasePageClient))
    await waitFor(() => expect(mocks.calls.length).toBe(1))
    lastProps().onSearchChange('备案')
    await waitFor(() => expect(mocks.calls.length).toBe(2))
    expect(mocks.calls[1]?.search).toBe('备案')
    expect(mocks.calls[1]?.page).toBe(1)
  })

  it('加载更多追加第二页而不是替换', async () => {
    render(React.createElement(KnowledgeBasePageClient))
    await waitFor(() => expect(mocks.calls.length).toBe(1))
    await waitFor(() => expect(lastProps().items.length).toBe(1))
    lastProps().onLoadMore()
    await waitFor(() => expect(mocks.calls.length).toBe(2))
    expect(mocks.calls[1]?.page).toBe(2)
    await waitFor(() => expect(lastProps().items.length).toBe(2))
    expect(lastProps().items[1]?.id).toBe('a2-1')
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
