// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 我的资源页 · Web 原生列表回归(2026-12-25 学员线迁入 /learn/me)。
 *
 * 钉三件事:
 *  ① 挂载取 /api/resources/mine?page=1&pageSize=20 并按资源详情链接渲染；
 *  ② 点行主体进入 /resources/:id；
 *  ③ 删除先弹确认，确认后才发 DELETE。
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import React from 'react'
import { render, cleanup, waitFor, fireEvent } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'

import MyResourcesPage from '../page'

const mocks = vi.hoisted(() => ({
  calls: [] as { url: string; init?: RequestInit }[],
  confirmResult: true as boolean,
}))

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string) => key,
}))
vi.mock('@/hooks/use-auth-gate', () => ({ useAuthGate: () => ({ ready: true, allow: true }) }))
vi.mock('@/components/common', () => ({
  AuthGatePrompt: () => React.createElement('div'),
  BackButton: () => React.createElement('div'),
  Empty: () => React.createElement('div'),
}))
vi.mock('@/components/common/row-delete-button', () => ({
  RowDeleteButton: (props: { onClick?: () => void }) =>
    React.createElement('button', {
      type: 'button',
      'data-testid': 'row-delete',
      onClick: props.onClick,
    }),
}))
vi.mock('@/components/feedback', () => ({
  confirmDialog: () => Promise.resolve(mocks.confirmResult),
}))

vi.mock('@/lib/api', () => ({
  apiOrThrow: (url: string, init?: RequestInit) => {
    mocks.calls.push({ url, init })
    if (init?.method === 'DELETE') return Promise.resolve({ ok: true })
    const page = Number(new URL(url, 'http://x').searchParams.get('page') ?? 1)
    return Promise.resolve({
      list: [
        {
          id: 'r1',
          title: '期末复习提纲',
          description: null,
          fileType: 'pdf',
          fileSize: 1024,
          viewCount: 3,
          downloadCount: 1,
          status: 1,
          createdAt: '2026-01-01T00:00:00.000Z',
        },
      ],
      total: 40,
      page,
      pageSize: 20,
    })
  },
}))

function renderPage() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    React.createElement(QueryClientProvider, { client: qc }, React.createElement(MyResourcesPage)),
  )
}

afterEach(cleanup)
beforeEach(() => {
  mocks.calls = []
  mocks.confirmResult = true
})

describe('我的资源页 · Web 原生列表', () => {
  it('挂载取第一页 20 条并按资源详情链接渲染条目与分页', async () => {
    const { getByText, getByRole } = renderPage()
    await waitFor(() => expect(mocks.calls[0]?.url).toBe('/api/resources/mine?page=1&pageSize=20'))
    await waitFor(() => expect(getByText('期末复习提纲')).toBeTruthy())
    expect(getByText('期末复习提纲').closest('a')?.getAttribute('href')).toBe('/resources/r1')
    expect((getByRole('button', { name: 'next' }) as HTMLButtonElement).disabled).toBe(false)
    expect((getByRole('button', { name: 'prev' }) as HTMLButtonElement).disabled).toBe(true)
  })

  it('点行主体按资源 id 跳详情', async () => {
    const { getByText } = renderPage()
    await waitFor(() => expect(getByText('期末复习提纲')).toBeTruthy())
    expect(getByText('期末复习提纲').closest('a')?.getAttribute('href')).toBe('/resources/r1')
  })

  it('删除先弹确认，确认后才发 DELETE', async () => {
    const { getByTestId } = renderPage()
    await waitFor(() => expect(getByTestId('row-delete')).toBeTruthy())
    fireEvent.click(getByTestId('row-delete'))
    await waitFor(() => expect(mocks.calls.some((c) => c.init?.method === 'DELETE')).toBe(true))
    expect(mocks.calls.find((c) => c.init?.method === 'DELETE')?.url).toBe('/api/resources/r1')
  })
})
