// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest'
import { cleanup, render, screen, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'

const mocks = vi.hoisted(() => ({
  captured: null as Record<string, unknown> | null,
  apiOrThrow: vi.fn(),
  upload: vi.fn(),
  push: vi.fn(),
}))

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: mocks.push, replace: vi.fn(), back: vi.fn() }),
}))

vi.mock('next-intl', () => ({
  useTranslations: () => (k: string) => k,
}))

vi.mock('@/hooks/use-theme', () => ({
  useTheme: () => ({ resolvedTheme: 'light' }),
}))

vi.mock('@/lib/api', () => ({
  apiOrThrow: mocks.apiOrThrow,
}))

vi.mock('@ihui/api-client', () => ({
  uploadFileMultipart: mocks.upload,
}))

vi.mock('@ihui/rn-app/pilot', () => ({
  CirclePostScreen: (p: Record<string, unknown>) => {
    mocks.captured = p
    return (
      <div>
        <span data-testid="circles">{(p.circles as unknown[]).length}</span>
        <span data-testid="images">{(p.images as unknown[]).length}</span>
        <span data-testid="error">{String(p.error ?? '')}</span>
        <button type="button" onClick={() => (p.onSubmit as () => void)()}>
          submit
        </button>
      </div>
    )
  },
}))

import CirclePostPage from '../page'

function renderPage() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={client}>
      <CirclePostPage />
    </QueryClientProvider>,
  )
}

beforeEach(() => {
  mocks.captured = null
  mocks.apiOrThrow.mockImplementation((url: string) => {
    if (url.startsWith('/api/circles?')) {
      return Promise.resolve({ list: [{ id: 'c1', name: '圈子一' }], total: 1 })
    }
    return Promise.resolve({ post: { id: 'p1' } })
  })
  mocks.upload.mockResolvedValue({ success: true, data: { id: 'f1', name: 'a.png' } })
})

afterEach(() => {
  cleanup()
  vi.clearAllMocks()
})

const node = () => {
  expect(mocks.captured).not.toBeNull()
  return mocks.captured!
}

describe('圈子发帖承载器', () => {
  it('注入圈子列表,未选圈时提交被拦下且不发 POST', async () => {
    renderPage()
    await waitFor(() => expect(screen.getByTestId('circles').textContent).toBe('1'))
    screen.getByText('submit').click()
    await waitFor(() =>
      expect(screen.getByTestId('error').textContent).toContain('errorCircleRequired'),
    )
    expect(mocks.apiOrThrow.mock.calls.filter((c) => c[1]?.method === 'POST')).toHaveLength(0)
  })

  it('选圈填标题正文后 POST 到 /api/circles/c1/posts', async () => {
    renderPage()
    await waitFor(() => expect(screen.getByTestId('circles').textContent).toBe('1'))
    const p = node()
    const setCircle = p.onSelectCircle as (v: string) => void
    const setTitle = p.onTitleChange as (v: string) => void
    const setContent = p.onContentChange as (v: string) => void
    // 通过屏回调写状态,再提交
    setCircle('c1')
    setTitle('标题')
    setContent('正文')
    await waitFor(() => expect((mocks.captured?.title as string) === '标题').toBe(true))
    screen.getByText('submit').click()
    await waitFor(() => {
      const call = mocks.apiOrThrow.mock.calls.find((c) => c[1]?.method === 'POST')
      expect(call?.[0]).toBe('/api/circles/c1/posts')
    })
  })

  it('选中文件后走 uploadFileMultipart 并把 /uploads/<id> 回填到 images', async () => {
    renderPage()
    await waitFor(() => expect(screen.getByTestId('circles').textContent).toBe('1'))
    const input = screen.getByTestId('circle-post-file') as HTMLInputElement
    const file = new File(['x'], 'a.png', { type: 'image/png' })
    Object.defineProperty(input, 'files', { value: [file], configurable: true })
    input.dispatchEvent(new Event('change', { bubbles: true }))
    await waitFor(() => expect(mocks.upload).toHaveBeenCalled())
    await waitFor(() => expect(screen.getByTestId('images').textContent).toBe('1'))
    expect((mocks.captured?.images as Array<{ uri: string }> | undefined)?.[0]?.uri).toBe(
      '/uploads/f1',
    )
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
