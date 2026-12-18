// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * AI 世界编辑页 × 共享屏装配钉桩(2026-12-06)。
 *
 * 钉三件事:
 *  ① 取到条目后把 title/content/categoryId/coverImage 水合进 form(只水合一次,不覆盖用户输入);
 *  ② 提交走 PUT /api/ai-world/:id,body 不含 config(后端 zod 无此字段,旧页那个框填了也不生效);
 *  ③ 名称为空时只在屏内报 formError,不发请求。
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import React from 'react'
import { render, cleanup, waitFor, act } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'

import AiWorldEditPage from '../PageClient'

interface FormState {
  name: string
  description: string
  categoryId: string
  coverImage: string
}

interface CapturedProps {
  form: FormState
  onChange: (patch: Partial<FormState>) => void
  formError: string
  categories: { id: string; name: string }[]
  categoriesLoading: boolean
  saving: boolean
  onSubmit: () => void
  loading: boolean
  error: string
  onBack: () => void
}

const mocks = vi.hoisted(() => ({
  captured: null as CapturedProps | null,
  puts: [] as { url: string; body: string }[],
  pushes: [] as string[],
}))

vi.mock('next-intl', () => ({ useTranslations: () => (key: string) => key }))
vi.mock('next/navigation', () => ({
  useParams: () => ({ id: 'W9' }),
  useRouter: () => ({ push: (u: string) => mocks.pushes.push(u), back: vi.fn() }),
}))
vi.mock('@/hooks/use-theme', () => ({ useTheme: () => ({ resolvedTheme: 'light' }) }))
vi.mock('sonner', () => ({ toast: { success: vi.fn() } }))

vi.mock('@/lib/api', () => ({
  apiOrThrow: (url: string, init?: { method?: string; body?: string }) => {
    if (init?.method === 'PUT') {
      mocks.puts.push({ url, body: init.body ?? '' })
      return Promise.resolve({ ok: true })
    }
    if (url === '/api/ai-world/categories') {
      return Promise.resolve({ list: [{ id: 'C1', name: '绘画' }] })
    }
    return Promise.resolve({
      world: {
        id: 'W9',
        title: '原标题',
        content: '原描述',
        categoryId: 'C1',
        coverImage: 'https://cdn/x.png',
        config: '{"a":1}',
      },
    })
  },
}))

vi.mock('@ihui/rn-app/pilot', () => ({
  AiWorldEditScreen: (props: CapturedProps) => {
    mocks.captured = props
    return React.createElement('div', { 'data-testid': 'ai-world-edit-screen' })
  },
}))

function renderPage() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    React.createElement(QueryClientProvider, { client: qc }, React.createElement(AiWorldEditPage)),
  )
}

function lastProps(): CapturedProps {
  if (!mocks.captured) throw new Error('页面没有渲染 AiWorldEditScreen —— 共享屏被绕开了')
  return mocks.captured
}

afterEach(cleanup)
beforeEach(() => {
  mocks.captured = null
  mocks.puts = []
  mocks.pushes = []
})

describe('AI 世界编辑页 × AiWorldEditScreen 装配', () => {
  it('取到条目后水合进 form', async () => {
    const { getByTestId } = renderPage()
    expect(getByTestId('ai-world-edit-screen')).toBeTruthy()
    await waitFor(() => expect(lastProps().form.name).toBe('原标题'))
    expect(lastProps().form.description).toBe('原描述')
    expect(lastProps().form.categoryId).toBe('C1')
    expect(lastProps().form.coverImage).toBe('https://cdn/x.png')
    await waitFor(() => expect(lastProps().categories.length).toBe(1))
  })

  it('提交走 PUT,body 不含 config', async () => {
    renderPage()
    await waitFor(() => expect(lastProps().form.name).toBe('原标题'))
    act(() => lastProps().onSubmit())
    await waitFor(() => expect(mocks.puts.length).toBe(1))
    expect(mocks.puts[0]?.url).toBe('/api/ai-world/W9')
    const body = JSON.parse(mocks.puts[0]?.body ?? '{}')
    expect(body.title).toBe('原标题')
    expect('config' in body).toBe(false)
    await waitFor(() => expect(mocks.pushes).toEqual(['/news/ai-world/W9']))
  })

  it('名称为空时只报 formError,不发请求', async () => {
    renderPage()
    await waitFor(() => expect(lastProps().form.name).toBe('原标题'))
    act(() => lastProps().onChange({ name: '   ' }))
    await waitFor(() => expect(lastProps().form.name).toBe('   '))
    act(() => lastProps().onSubmit())
    await waitFor(() => expect(lastProps().formError).toContain('errNameRequired'))
    expect(mocks.puts.length).toBe(0)
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
