// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 知识库搜索结果页 Web 原生实现回归钉桩。
 *
 * 当前页面已从旧共享移动屏迁移为 Web 原生搜索页，测试对齐现实现：
 *  ① q 来自 URL，挂载按关键词与每页 50 条查询，结果标题与摘要高亮展示；
 *  ② 修改关键词并提交表单只更新 URL（router.push），不直接改请求数据；
 *  ③ 未输入关键词时不发请求，页面提示 inputKeyword。
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import React from 'react'
import { render, cleanup, waitFor, fireEvent } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'

import KBSearchPage from '../PageClient'

interface SearchCall {
  q: string
  opts: Record<string, unknown>
}

const mocks = vi.hoisted(() => ({
  calls: [] as SearchCall[],
  replaces: [] as string[],
  pushes: [] as string[],
  query: new URLSearchParams('q=备案&category=all'),
}))

vi.mock('next-intl', () => ({
  useLocale: () => 'zh-CN',
  useTranslations: () => (key: string) => key,
}))
vi.mock('next/navigation', () => ({
  useRouter: () => ({
    push: (u: string) => mocks.pushes.push(u),
    replace: (u: string) => mocks.replaces.push(u),
    back: vi.fn(),
  }),
  useSearchParams: () => mocks.query,
}))
vi.mock('@/hooks/use-auth-gate', () => ({ useAuthGate: () => ({ ready: true, allow: true }) }))
vi.mock('@/components/common', () => ({
  AuthGatePrompt: () => React.createElement('div', { 'data-testid': 'auth-gate' }),
}))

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

function renderPage() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    React.createElement(QueryClientProvider, { client: qc }, React.createElement(KBSearchPage)),
  )
}

afterEach(cleanup)
beforeEach(() => {
  mocks.calls = []
  mocks.replaces = []
  mocks.pushes = []
  mocks.query = new URLSearchParams('q=备案&category=all')
})

describe('知识库搜索结果页 Web 原生实现', () => {
  it('按 URL 关键词与每页 50 条查一次，标题与摘要高亮展示', async () => {
    const { container, findByText } = renderPage()
    await waitFor(() => expect(mocks.calls.length).toBe(1))
    expect(mocks.calls[0]?.q).toBe('备案')
    expect(mocks.calls[0]?.opts.pageSize).toBe(50)
    expect(await findByText('resultSummary')).toBeTruthy()
    await waitFor(() => expect(container.textContent).toContain('算法备案要点'))
    expect(container.textContent).toContain('备案流程摘要')
    expect(mocks.replaces.length).toBe(0)
  })

  it('修改关键词并提交只更新 URL，不直接改请求数据', async () => {
    const { getByRole } = renderPage()
    await waitFor(() => expect(mocks.calls.length).toBe(1))
    const input = getByRole('searchbox')
    fireEvent.change(input, { target: { value: ' 算法 ' } })
    fireEvent.submit(input.closest('form') as HTMLFormElement)
    await waitFor(() => expect(mocks.pushes.length).toBe(1))
    expect(mocks.pushes[0]).toBe('/knowledge-base/search?q=%E7%AE%97%E6%B3%95')
    expect(mocks.calls.length).toBe(1)
  })

  it('未输入关键词时不发请求并提示 inputKeyword', async () => {
    mocks.query = new URLSearchParams('')
    const { findByText } = renderPage()
    expect(await findByText('inputKeyword')).toBeTruthy()
    expect(mocks.calls.length).toBe(0)
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
