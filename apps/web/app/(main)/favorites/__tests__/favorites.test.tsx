// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 收藏页（Web 原生）装配钉桩。
 *
 * 钉五件事：
 *  ① 分类筛选与共享收藏接口的八类枚举对齐，切换分类带 resourceType 查询；
 *  ② 类型标签走文案而非原始英文枚举，异常日期不崩页；
 *  ③ 可直达资源带站内详情链接；
 *  ④ 删除按钮始终可见（触屏可用），确认后才发删除请求并给出反馈；
 *  ⑤ 未登录显示登录引导且不发请求。
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import React from 'react'
import { render, cleanup, waitFor, act, screen } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'

import FavoritesPage from '../page'

const mocks = vi.hoisted(() => ({
  ready: true,
  allow: true,
  confirmResult: true,
  queries: [] as Array<{ pageSize: number; resourceType?: string }>,
  deleted: [] as Array<{ type: string; id: string }>,
  confirmCalls: [] as Array<Record<string, unknown>>,
  toastSuccess: vi.fn(),
  toastError: vi.fn(),
  items: [
    {
      id: 'f1',
      resourceType: 'project',
      resourceId: 'p1',
      title: '项目甲',
      createdAt: '2026-12-01T08:30:00.000Z',
    },
    {
      id: 'f2',
      resourceType: 'doc',
      resourceId: 'd1',
      title: '文档乙',
      createdAt: 'not-a-date',
    },
  ],
}))

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string) => key,
  useLocale: () => 'zh-CN',
}))
vi.mock('next/link', () => ({
  default: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) =>
    React.createElement('a', { href, ...rest }, children),
}))
vi.mock('@/hooks/use-auth-gate', () => ({
  useAuthGate: () => ({ ready: mocks.ready, allow: mocks.allow }),
}))
vi.mock('@/hooks/use-confirm', () => ({
  useConfirm: () => ({
    confirm: (config: Record<string, unknown>) => {
      mocks.confirmCalls.push(config)
      return Promise.resolve(mocks.confirmResult)
    },
    ConfirmDialogRenderer: () => null,
  }),
}))
vi.mock('@/components/common', () => ({
  AuthGatePrompt: ({ message }: { message: string }) =>
    React.createElement('div', { 'data-testid': 'auth-gate' }, message),
  PageShell: ({ children }: { children: React.ReactNode }) =>
    React.createElement('div', null, children),
}))
vi.mock('@/components/common/ErrorState', () => ({
  ErrorState: ({ message, onRetry }: { message: string; onRetry?: () => void }) =>
    React.createElement('button', { type: 'button', onClick: onRetry }, message),
}))
vi.mock('@/components/common/Toaster', () => ({
  toast: {
    success: (...args: unknown[]) => mocks.toastSuccess(...args),
    error: (...args: unknown[]) => mocks.toastError(...args),
  },
}))
vi.mock('@/components/feedback', () => ({
  Tooltip: ({ children }: { children: React.ReactNode }) =>
    React.createElement(React.Fragment, null, children),
}))
vi.mock('@ihui/api-client', () => ({
  listFavorites: (query: { pageSize: number; resourceType?: string }) => {
    mocks.queries.push(query)
    return Promise.resolve({ success: true, data: { list: mocks.items } })
  },
  deleteFavorite: (type: string, id: string) => {
    mocks.deleted.push({ type, id })
    return Promise.resolve({ success: true, data: {} })
  },
}))

function renderPage() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    React.createElement(QueryClientProvider, { client: qc }, React.createElement(FavoritesPage)),
  )
}

afterEach(cleanup)
beforeEach(() => {
  mocks.ready = true
  mocks.allow = true
  mocks.confirmResult = true
  mocks.queries.length = 0
  mocks.deleted.length = 0
  mocks.confirmCalls.length = 0
  mocks.toastSuccess.mockClear()
  mocks.toastError.mockClear()
})

describe('收藏页（Web 原生）', () => {
  it('提供八类筛选，切换分类带 resourceType 查询', async () => {
    renderPage()
    await waitFor(() => expect(mocks.queries.length).toBeGreaterThan(0))
    for (const key of [
      'tabs.all',
      'tabs.project',
      'tabs.file',
      'tabs.doc',
      'tabs.post',
      'tabs.comment',
      'tabs.aiworld',
      'tabs.agent',
    ]) {
      expect(screen.getByText(key)).toBeTruthy()
    }
    await act(async () => {
      screen.getByText('tabs.doc').click()
    })
    await waitFor(() => expect(mocks.queries.some((q) => q.resourceType === 'doc')).toBe(true))
  })

  it('类型标签走文案、异常日期保留原文、资源可直达详情', async () => {
    renderPage()
    await waitFor(() => expect(screen.getByText('项目甲')).toBeTruthy())
    expect(screen.getAllByText('tabs.project').length).toBeGreaterThan(1)
    expect(screen.queryByText('project')).toBeNull()
    expect(screen.getByText(/not-a-date/)).toBeTruthy()
    const link = screen.getByText('项目甲').closest('a')
    expect(link?.getAttribute('href')).toBe('/workspace/p1')
  })

  it('删除按钮常显，确认后删除并提示成功', async () => {
    renderPage()
    await waitFor(() => expect(screen.getByText('项目甲')).toBeTruthy())
    const delBtn = screen.getAllByRole('button', { name: 'remove' })[0]!
    expect(delBtn.className).not.toContain('opacity-0')
    await act(async () => {
      delBtn.click()
    })
    await waitFor(() => expect(mocks.confirmCalls.length).toBe(1))
    expect(mocks.confirmCalls[0]?.title).toBe('deleteConfirmTitle')
    await waitFor(() => expect(mocks.deleted).toEqual([{ type: 'project', id: 'p1' }]))
    await waitFor(() => expect(mocks.toastSuccess).toHaveBeenCalledWith('deleteSuccess'))
  })

  it('未登录显示登录引导且不发请求', async () => {
    mocks.allow = false
    renderPage()
    await waitFor(() =>
      expect(screen.getByTestId('auth-gate').textContent).toContain('loginRequired'),
    )
    expect(mocks.queries.length).toBe(0)
  })
})
