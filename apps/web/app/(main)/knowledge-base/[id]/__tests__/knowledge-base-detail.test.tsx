// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 知识库条目阅读页 × 共享屏装配钉桩(2026-12-06)。
 *
 * 钉三件事(其中①是此前的线上真相 bug):
 *  ① 后端详情只回 `{ item }`,承载器必须归一成 article —— 旧页按 `{ article }` 读恒 undefined,
 *     正文区运行时崩;这里断言 article.title / content 真的到了共享屏;
 *  ② categoryName 用分类列表按 categoryId 解析(后端只给 id);authorName/tags/prev/next 如实留空;
 *  ③ 正文经 renderContent 注入 MarkdownViewer(web 保住 Markdown 排版),不传则屏内走纯文本。
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import React from 'react'
import { render, cleanup, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'

import KBDetailPage from '../PageClient'

interface CapturedProps {
  article: {
    id: string
    title: string
    content: string
    categoryName?: string | null
    authorName?: string | null
    tags?: string[]
    viewCount?: number | null
  } | null
  prev: unknown
  next: unknown
  loading: boolean
  error: string
  renderContent?: React.ReactNode
  onBack: () => void
}

const mocks = vi.hoisted(() => ({
  captured: null as CapturedProps | null,
  pushes: [] as string[],
  missing: false,
}))

vi.mock('next-intl', () => ({ useTranslations: () => (key: string) => key }))
vi.mock('next/navigation', () => ({
  useParams: () => ({ id: 'K1' }),
  useRouter: () => ({ push: (u: string) => mocks.pushes.push(u), back: vi.fn() }),
}))

vi.mock('@ihui/api-client', () => ({
  getKnowledgeBase: () => {
    if (mocks.missing) return Promise.resolve({ success: false, error: '知识库不存在' })
    return Promise.resolve({
      success: true,
      data: {
        item: {
          id: 'K1',
          title: '如何写验收报告',
          summary: '三点讲清',
          content: '## 小标题\n正文',
          categoryId: 'CAT9',
          viewCount: 12,
          updatedAt: '2026-12-01T00:00:00.000Z',
        },
      },
    })
  },
  getKnowledgeBaseCategories: () =>
    Promise.resolve({ success: true, data: { list: [{ id: 'CAT9', name: '工程规范' }] } }),
}))

vi.mock('@/components/media', () => ({
  MarkdownViewer: ({ content }: { content: string }) =>
    React.createElement('div', { 'data-testid': 'markdown-viewer' }, content),
}))

vi.mock('@ihui/rn-app/pilot', () => ({
  KnowledgeEntryReadingScreen: (props: CapturedProps) => {
    mocks.captured = props
    return React.createElement('div', { 'data-testid': 'kb-reading-screen' })
  },
}))

function renderPage() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(React.createElement(QueryClientProvider, { client: qc }, React.createElement(KBDetailPage)))
}

function lastProps(): CapturedProps {
  if (!mocks.captured) throw new Error('页面没有渲染 KnowledgeEntryReadingScreen —— 共享屏被绕开了')
  return mocks.captured
}

afterEach(cleanup)
beforeEach(() => {
  mocks.captured = null
  mocks.pushes = []
  mocks.missing = false
})

describe('知识库条目阅读页 × KnowledgeEntryReadingScreen 装配', () => {
  it('后端 {item} 归一成 article(旧页按 {article} 读会崩)', async () => {
    const { getByTestId } = renderPage()
    expect(getByTestId('kb-reading-screen')).toBeTruthy()
    await waitFor(() => expect(lastProps().article?.title).toBe('如何写验收报告'))
    expect(lastProps().article?.content).toContain('## 小标题')
    expect(lastProps().article?.viewCount).toBe(12)
    expect(lastProps().error).toBe('')
  })

  it('分类名按 categoryId 解析;作者/标签(后端无)如实留空', async () => {
    renderPage()
    await waitFor(() => expect(lastProps().article?.categoryName).toBe('工程规范'))
    expect(lastProps().article?.authorName).toBeNull()
    expect(lastProps().article?.tags).toEqual([])
  })

  it('正文注入 MarkdownViewer,保住 Markdown 排版', async () => {
    renderPage()
    await waitFor(() => expect(lastProps().article).not.toBeNull())
    expect(lastProps().renderContent).toBeTruthy()
  })

  it('查无此条时错误文案进共享屏错误态', async () => {
    mocks.missing = true
    renderPage()
    await waitFor(() => expect(lastProps().error).toBe('知识库不存在'))
    expect(lastProps().article).toBeNull()
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
