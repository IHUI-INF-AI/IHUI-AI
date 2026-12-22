// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type * as React from 'react'

const mocks = vi.hoisted(() => ({
  apiOrThrow: vi.fn(),
  upload: vi.fn(),
  push: vi.fn(),
  searchParams: new URLSearchParams(),
}))

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: mocks.push, replace: vi.fn(), back: vi.fn() }),
  useSearchParams: () => mocks.searchParams,
  usePathname: () => '/community/circles/post',
}))

vi.mock('@/hooks/use-auth', () => ({
  useAuth: () => ({ isAuthenticated: true }),
}))

vi.mock('next-intl', () => ({
  useTranslations: () => (k: string) => k,
}))

vi.mock('@/lib/api', () => ({
  apiOrThrow: mocks.apiOrThrow,
}))

vi.mock('@ihui/api-client', () => ({
  uploadFileMultipart: mocks.upload,
}))

vi.mock('lucide-react', () => {
  const Icon = () => <span data-testid="icon" />
  return { ImagePlus: Icon, Loader2: Icon, X: Icon }
})

vi.mock('@/components/common', () => ({
  PageShell: ({ children }: { children?: React.ReactNode }) => <div>{children}</div>,
}))

vi.mock('@ihui/ui-react', () => {
  const Passthrough = (tag: string) =>
    function PassthroughComponent({
      children,
      className,
      ...rest
    }: React.PropsWithChildren<Record<string, unknown>>) {
      void className
      if (tag === 'button') {
        const { onClick, disabled, type } = rest as {
          onClick?: () => void
          disabled?: boolean
          type?: 'button' | 'submit'
        }
        return (
          <button type={type ?? 'button'} onClick={onClick} disabled={disabled}>
            {children}
          </button>
        )
      }
      if (tag === 'input') {
        const { id, value, onChange, placeholder, disabled } = rest as {
          id?: string
          value?: string
          onChange?: (e: React.ChangeEvent<HTMLInputElement>) => void
          placeholder?: string
          disabled?: boolean
        }
        return (
          <input
            id={id}
            value={value}
            placeholder={placeholder}
            disabled={disabled}
            onChange={onChange}
          />
        )
      }
      if (tag === 'textarea') {
        const { id, value, onChange, placeholder, rows } = rest as {
          id?: string
          value?: string
          onChange?: (e: React.ChangeEvent<HTMLTextAreaElement>) => void
          placeholder?: string
          rows?: number
        }
        return (
          <textarea
            id={id}
            value={value}
            placeholder={placeholder}
            rows={rows}
            onChange={onChange}
          />
        )
      }
      if (tag === 'select') {
        const { id, value, onChange, disabled } = rest as {
          id?: string
          value?: string
          onChange?: (e: React.ChangeEvent<HTMLSelectElement>) => void
          disabled?: boolean
        }
        return (
          <select id={id} value={value} disabled={disabled} onChange={onChange}>
            {children as React.ReactNode}
          </select>
        )
      }
      return <div className={typeof className === 'string' ? className : undefined}>{children}</div>
    }
  return {
    Button: Passthrough('button'),
    Card: Passthrough('card'),
    CardContent: Passthrough('card-content'),
    Input: Passthrough('input'),
    Textarea: Passthrough('textarea'),
    NativeSelect: Passthrough('select'),
  }
})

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
  mocks.searchParams = new URLSearchParams()
  mocks.apiOrThrow.mockImplementation((url: string) => {
    if (url.startsWith('/api/circles?')) {
      return Promise.resolve({
        list: [{ id: 'c1', name: '圈子一', isJoined: true }],
        total: 1,
      })
    }
    return Promise.resolve({ post: { id: 'p1' } })
  })
  mocks.upload.mockResolvedValue({ success: true, data: { id: 'f1', name: 'a.png' } })
})

afterEach(() => {
  cleanup()
  vi.clearAllMocks()
})

const postCalls = () =>
  mocks.apiOrThrow.mock.calls.filter((c) => (c[1] as { method?: string } | undefined)?.method === 'POST')

describe('圈子发帖页（Web 原生版）', () => {
  it('未选圈时提交被拦下并提示必选，且不发 POST', async () => {
    renderPage()
    await waitFor(() => expect(screen.getByText(/圈子一/)).toBeTruthy())
    fireEvent.click(screen.getByRole('button', { name: 'submit' }))
    await waitFor(() => expect(screen.getByText('errorCircleRequired')).toBeTruthy())
    expect(postCalls()).toHaveLength(0)
  })

  it('选圈填标题正文后 POST 到 /api/circles/c1/posts 并跳圈子详情', async () => {
    renderPage()
    await waitFor(() => expect(screen.getByText(/圈子一/)).toBeTruthy())
    fireEvent.change(screen.getByLabelText('selectCircle'), { target: { value: 'c1' } })
    fireEvent.change(screen.getByLabelText('titleLabel'), { target: { value: '标题' } })
    fireEvent.change(screen.getByLabelText('contentLabel'), { target: { value: '正文' } })
    fireEvent.click(screen.getByRole('button', { name: 'submit' }))
    await waitFor(() => {
      const call = postCalls()[0]
      expect(call?.[0]).toBe('/api/circles/c1/posts')
    })
    const body = JSON.parse((postCalls()[0]?.[1] as { body?: string }).body ?? '{}') as {
      title?: string
      content?: string
    }
    expect(body.title).toBe('标题')
    expect(body.content).toBe('正文')
    await waitFor(() => expect(mocks.push).toHaveBeenCalledWith('/community/circles/c1'))
  })

  it('选中文件后走 uploadFileMultipart 并把 /uploads/<id> 回填到 images', async () => {
    renderPage()
    await waitFor(() => expect(screen.getByText(/圈子一/)).toBeTruthy())
    const input = screen.getByTestId('circle-post-file') as HTMLInputElement
    const file = new File(['x'], 'a.png', { type: 'image/png' })
    Object.defineProperty(input, 'files', { value: [file], configurable: true })
    fireEvent.change(input)
    await waitFor(() => expect(mocks.upload).toHaveBeenCalled())
    await waitFor(() => {
      expect(document.querySelector('[style*="/uploads/f1"]')).toBeTruthy()
    })
  })
})

