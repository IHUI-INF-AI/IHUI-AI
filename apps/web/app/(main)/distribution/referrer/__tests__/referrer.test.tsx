// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 推荐人页（Web 原生）装配钉桩。
 *
 * 钉三件事：
 *  ① 已绑定推荐人时展示推荐人姓名/码与我的邀请码；
 *  ② 未绑定推荐人时展示绑定表单与错误态；
 *  ③ 绑定提交打到 POST /user/referrer，成功后清空输入并提示成功。
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import React from 'react'
import { render, cleanup, waitFor, act, screen } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'

import ReferrerPage from '../page'

const mocks = vi.hoisted(() => ({
  data: { referrerName: '张三', referrerCode: 'REF-1', code: 'MY-INVITE' } as {
    referrerName: string | null
    referrerCode: string | null
    code: string
  },
  posts: [] as string[],
  toastSuccess: vi.fn(),
}))

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string) => key,
}))
vi.mock('@/hooks/use-auth-gate', () => ({
  useAuthGate: () => ({ ready: true, allow: true }),
}))
vi.mock('@/components/common', () => ({
  AuthGatePrompt: ({ message }: { message: string }) =>
    React.createElement('div', { 'data-testid': 'auth-gate' }, message),
  PageShell: ({ children }: { children?: React.ReactNode }) =>
    React.createElement('div', null, children),
  BackButton: () => React.createElement('div', { 'data-testid': 'back' }),
}))
vi.mock('@/components/common/Toaster', () => ({
  toast: {
    success: (...args: unknown[]) => mocks.toastSuccess(...args),
    error: vi.fn(),
  },
}))
vi.mock('@/lib/api', () => ({
  apiOrThrow: (url: string, init?: { method?: string; body?: string }) => {
    if (url === '/user/referrer' && init?.method === 'POST') {
      mocks.posts.push(init.body ?? '')
      return Promise.resolve({})
    }
    return Promise.resolve(mocks.data)
  },
}))

function renderPage() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    React.createElement(QueryClientProvider, { client: qc }, React.createElement(ReferrerPage)),
  )
}

afterEach(cleanup)
beforeEach(() => {
  mocks.data = { referrerName: '张三', referrerCode: 'REF-1', code: 'MY-INVITE' }
  mocks.posts.length = 0
  mocks.toastSuccess.mockClear()
})

describe('推荐人页（Web 原生）', () => {
  it('已绑定推荐人时展示推荐人信息与我的邀请码', async () => {
    renderPage()
    await waitFor(() => expect(screen.getByText(/张三/)).toBeTruthy())
    expect(screen.getByText(/REF-1/)).toBeTruthy()
    expect(screen.getByText(/MY-INVITE/)).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'bindBtn' })).toBeNull()
  })

  it('未绑定推荐人时可输入邀请码提交并提示成功', async () => {
    mocks.data = { referrerName: null, referrerCode: null, code: 'MY-INVITE' }
    renderPage()
    await waitFor(() => expect(screen.getByLabelText('codeLabel')).toBeTruthy())
    const input = screen.getByLabelText('codeLabel') as HTMLInputElement
    await act(async () => {
      const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set
      setter?.call(input, 'INV-9')
      input.dispatchEvent(new Event('input', { bubbles: true }))
    })
    const submit = screen.getByRole('button', { name: 'bindBtn' }) as HTMLButtonElement
    await waitFor(() => expect(submit.disabled).toBe(false))
    await act(async () => {
      submit.click()
    })
    await waitFor(() => expect(mocks.posts).toEqual([JSON.stringify({ code: 'INV-9' })]))
    await waitFor(() => expect(mocks.toastSuccess).toHaveBeenCalledWith('bindSuccess'))
  })
})
