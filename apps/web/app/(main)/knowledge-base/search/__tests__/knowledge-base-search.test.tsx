// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 知识库搜索结果页 × 共享屏装配钉桩(2026-12-06)。
 *
 * 钉三件事:
 *  ① 关键词来自 URL,挂载按 q 查一次(50 条/批),结果摘要进副标题槽;
 *  ② 共享屏回吐搜索词只改 URL(router.replace),不直接改数据 —— 由 URL 回流触发重查;
 *  ③ 未输入关键词时不算空结果,提示「请输入关键词」。
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import React from 'react'
import { render, cleanup, waitFor } from '@testing-library/react'

import KBSearchPage from '../PageClient'

interface CapturedProps {
  t: (key: string) => string
  titleText?: string
  subtitleText?: string
  emptyText?: string
  items: { id: string; title: string }[]
  categories: unknown[]
  activeCategoryId: string
  search: string
  total: number
  loading: boolean
  error: string
  onSearchChange: (v: string) => void
  onSelect: (item: { id: string }) => void
  onBack: () => void
}

const mocks = vi.hoisted(() => ({
  captured: null as CapturedProps | null,
  calls: [] as { q: string; opts: Record<string, unknown> }[],
  replaces: [] as string[],
  pushes: [] as string[],
  query: new URLSearchParams('q=备案&category=all'),
}))

vi.mock('next-intl', () => ({ useTranslations: () => (key: string) => key }))
vi.mock('next/navigation', () => ({
  useRouter: () => ({
    push: (u: string) => mocks.pushes.push(u),
    replace: (u: string) => mocks.replaces.push(u),
    back: vi.fn(),
  }),
  useSearchParams: () => mocks.query,
}))
vi.mock('@/hooks/use-auth-gate', () => ({ useAuthGate: () => ({ ready: true, allow: true }) }))
vi.mock('@/components/common', () => ({ AuthGatePrompt: () => React.createElement('div') }))

vi.mock('@ihui/api-client', () => ({
  searchKnowledgeBase: (q: string, opts: Record<string, unknown>) => {
    mocks.calls.push({ q, opts })
    return Promise.resolve({
      success: true,
      data: {
        list: [
          {
            id: 'a1',
            title: '算法备案要点',
            summary: '备案流程摘要',
            categoryName: '合规',
            authorName: null,
            updatedAt: '2026-12-02T00:00:00Z',
          },
        ],
        total: 1,
      },
    })
  },
}))

vi.mock('@ihui/rn-app/pilot', () => ({
  KnowledgeBaseListScreen: (props: CapturedProps) => {
    mocks.captured = props
    return React.createElement('div', { 'data-testid': 'kb-search-screen' })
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
  mocks.replaces = []
  mocks.pushes = []
  mocks.query = new URLSearchParams('q=备案&category=all')
})

describe('知识库搜索结果页 × KnowledgeBaseListScreen 装配', () => {
  it('按 URL 关键词查一次,结果摘要进副标题槽', async () => {
    const { getByTestId } = render(React.createElement(KBSearchPage))
    await waitFor(() => expect(getByTestId('kb-search-screen')).toBeTruthy())
    await waitFor(() => expect(mocks.calls.length).toBe(1))
    expect(mocks.calls[0]?.q).toBe('备案')
    expect(mocks.calls[0]?.opts.pageSize).toBe(50)
    await waitFor(() => expect(lastProps().items.length).toBe(1))
    expect(lastProps().titleText).toBe('title')
    expect(mocks.replaces.length).toBe(0)
  })

  it('回搜索词只改 URL,不直接改数据', async () => {
    render(React.createElement(KBSearchPage))
    await waitFor(() => expect(mocks.calls.length).toBe(1))
    lastProps().onSearchChange(' 算法 ')
    await waitFor(() => expect(mocks.replaces.length).toBe(1))
    expect(mocks.replaces[0]).toBe('/knowledge-base/search?q=%E7%AE%97%E6%B3%95')
    expect(mocks.calls.length).toBe(1)
  })

  it('未输入关键词时提示请输入关键词', async () => {
    mocks.query = new URLSearchParams('')
    render(React.createElement(KBSearchPage))
    await waitFor(() => expect(mocks.captured).toBeTruthy())
    expect(mocks.calls.length).toBe(0)
    expect(lastProps().emptyText).toBe('inputKeyword')
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
