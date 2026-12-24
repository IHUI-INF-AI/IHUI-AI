// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * AI 世界编辑页（Web 原生）行为锁。
 *
 * 钉三件事:
 *  ① 取到条目后把 title/content/categoryId/coverImage 水合进表单，且不覆盖用户输入;
 *  ② 提交走 PUT /api/ai-world/:id,body 不含 config(后端 zod 无此字段，旧页那个框填了也不生效);
 *  ③ 名称为空时只在页内报 errNameRequired，不发请求。
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, cleanup, waitFor, screen, fireEvent } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'

const mocks = vi.hoisted(() => ({
  puts: [] as { url: string; body: string }[],
  pushes: [] as string[],
  toastSuccess: vi.fn(),
}))

vi.mock('next-intl', () => ({ useTranslations: () => (key: string) => key }))
vi.mock('next/navigation', () => ({
  useParams: () => ({ id: 'W9' }),
  useRouter: () => ({ push: (u: string) => mocks.pushes.push(u), back: vi.fn() }),
}))
vi.mock('@/hooks/use-theme', () => ({ useTheme: () => ({ resolvedTheme: 'light' }) }))
vi.mock('@/components/common/Toaster', () => ({
  toast: { success: mocks.toastSuccess, error: vi.fn() },
}))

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

import AiWorldEditPage from '../PageClient'

function renderPage() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={qc}>
      <AiWorldEditPage />
    </QueryClientProvider>,
  )
}

afterEach(cleanup)
beforeEach(() => {
  mocks.puts = []
  mocks.pushes = []
  mocks.toastSuccess.mockReset()
})

describe('AI 世界编辑页（Web 原生）', () => {
  it('取到条目后把原值水合进表单，并加载分类选项', async () => {
    renderPage()
    await waitFor(() =>
      expect((screen.getByLabelText('nameLabel') as HTMLInputElement).value).toBe('原标题'),
    )
    expect((screen.getByLabelText('descLabel') as HTMLTextAreaElement).value).toBe('原描述')
    expect((screen.getByLabelText('categoryLabel') as HTMLSelectElement).value).toBe('C1')
    expect((screen.getByLabelText('coverLabel') as HTMLInputElement).value).toBe(
      'https://cdn/x.png',
    )
    await waitFor(() => expect(screen.getByRole('option', { name: '绘画' })).toBeTruthy())
  })

  it('提交走 PUT，body 不含 config，成功后跳转详情', async () => {
    renderPage()
    await waitFor(() =>
      expect((screen.getByLabelText('nameLabel') as HTMLInputElement).value).toBe('原标题'),
    )
    fireEvent.click(screen.getByRole('button', { name: 'save' }))
    await waitFor(() => expect(mocks.puts.length).toBe(1))
    expect(mocks.puts[0]?.url).toBe('/api/ai-world/W9')
    const body = JSON.parse(mocks.puts[0]?.body ?? '{}')
    expect(body.title).toBe('原标题')
    expect('config' in body).toBe(false)
    await waitFor(() => expect(mocks.pushes).toEqual(['/news/ai-world/W9']))
    expect(mocks.toastSuccess).toHaveBeenCalledWith('toastUpdated')
  })

  it('名称为空时只在页内报 errNameRequired，不发请求', async () => {
    renderPage()
    await waitFor(() =>
      expect((screen.getByLabelText('nameLabel') as HTMLInputElement).value).toBe('原标题'),
    )
    fireEvent.change(screen.getByLabelText('nameLabel'), { target: { value: '   ' } })
    fireEvent.click(screen.getByRole('button', { name: 'save' }))
    await waitFor(() => expect(screen.getByText('errNameRequired')).toBeTruthy())
    expect(mocks.puts.length).toBe(0)
  })
})

// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
