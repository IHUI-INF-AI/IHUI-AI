// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 标签广场（Web 原生页面）回归：
 *  ① 标签按 /tags/:slug 链接渲染，热门标签展示使用次数；
 *  ② 加载 / 空态 / 错误态三态齐全，错误态提供重试按钮并真调用 refetch。
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import React from 'react'
import { render, fireEvent, cleanup, screen } from '@testing-library/react'

import TagsPage from '../page'

interface QueryState {
  data: { id: string; slug: string; name: string; usageCount: number }[] | undefined
  isLoading: boolean
  error: Error | null
  refetch: ReturnType<typeof vi.fn>
}

const mocks = vi.hoisted(() => ({
  query: null as unknown as QueryState,
}))

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string) => key,
}))

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), back: vi.fn() }),
}))

vi.mock('@/hooks/use-theme', () => ({ useTheme: () => ({ resolvedTheme: 'light' }) }))

vi.mock('@tanstack/react-query', () => ({
  useQuery: () => mocks.query,
}))

const TAGS = [
  { id: 't1', slug: 'ai', name: 'AI', usageCount: 42 },
  { id: 't2', slug: 'rag', name: 'RAG', usageCount: 7 },
]

beforeEach(() => {
  mocks.query = { data: TAGS, isLoading: false, error: null, refetch: vi.fn() }
})

afterEach(cleanup)

describe('标签广场原生页面', () => {
  it('标签与热门标签都链接到详情页并展示使用次数', () => {
    const { container } = render(React.createElement(TagsPage))
    const links = Array.from(container.querySelectorAll('a[href^="/tags/"]'))
    expect(links.map((a) => a.getAttribute('href'))).toEqual([
      '/tags/ai',
      '/tags/rag',
      '/tags/ai',
      '/tags/rag',
    ])
    expect(screen.getByText('popular')).toBeTruthy()
    expect(screen.getByText('42')).toBeTruthy()
  })

  it('加载中显示加载态，空数据展示空态文案', () => {
    mocks.query = { ...mocks.query, data: undefined, isLoading: true }
    const { rerender } = render(React.createElement(TagsPage))
    expect(screen.getByText('loading')).toBeTruthy()

    cleanup()
    mocks.query = { ...mocks.query, data: [], isLoading: false }
    render(React.createElement(TagsPage))
    expect(screen.getByText('empty')).toBeTruthy()
  })

  it('加载失败显示重试按钮，点击会重新请求', () => {
    mocks.query = { ...mocks.query, data: undefined, error: new Error('boom') }
    render(React.createElement(TagsPage))
    const retry = screen.getByRole('button', { name: 'retry' })
    fireEvent.click(retry)
    expect(mocks.query.refetch).toHaveBeenCalledTimes(1)
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
