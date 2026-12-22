// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 私信会话窗（Web 原生）体验钉桩。
 *
 * 钉三件事：
 *  ① 历史消息加载失败显示可重试的错误态，由文案键提供而不是硬编码中文；
 *  ② 删除按钮常显（触屏可见），不再依赖 hover；
 *  ③ 删除成功后给出反馈并移除该条消息。
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import React from 'react'
import { render, cleanup, waitFor, act, screen } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'

import { ChatWindow } from '../ChatWindow'

const mocks = vi.hoisted(() => ({
  calls: [] as Array<{ url: string; init?: RequestInit }>,
  failLoad: false,
  deleted: [] as number[],
  toastSuccess: vi.fn(),
  toastError: vi.fn(),
  list: [
    {
      id: 1,
      senderId: 'u1',
      receiverId: 'u2',
      content: '你好呀',
      isRead: true,
      createdAt: '2026-12-01T08:30:00.000Z',
    },
  ],
}))

vi.mock('next-intl', () => ({
  useTranslations: (ns?: string) => (key: string) => (ns ? `${ns}.${key}` : key),
}))
vi.mock('@/hooks/use-auth-gate', () => ({
  useAuthGate: () => ({ allow: true }),
}))
vi.mock('@ihui/ui-react', () => ({
  Button: ({ children, variant: _v, size: _s, ...rest }: Record<string, unknown>) =>
    React.createElement('button', { type: 'button', ...rest }, children as React.ReactNode),
  Input: (props: Record<string, unknown>) => React.createElement('input', props),
  TapTarget: ({ children, ...rest }: Record<string, unknown>) =>
    React.createElement('button', { type: 'button', ...rest }, children as React.ReactNode),
}))
vi.mock('@/components/feedback', () => ({
  Tooltip: ({ children }: { children: React.ReactNode }) =>
    React.createElement(React.Fragment, null, children),
  ConfirmDialog: ({
    open,
    onConfirm,
    confirmText,
  }: {
    open: boolean
    onConfirm?: () => void
    confirmText?: string
  }) =>
    open
      ? React.createElement(
          'button',
          { type: 'button', 'data-testid': 'confirm-delete', onClick: onConfirm },
          confirmText,
        )
      : null,
}))
vi.mock('@/components/common', () => ({
  Empty: ({ title }: { title: string }) =>
    React.createElement('div', { 'data-testid': 'empty' }, title),
}))
vi.mock('@/components/common/Toaster', () => ({
  toast: {
    success: (...args: unknown[]) => mocks.toastSuccess(...args),
    error: (...args: unknown[]) => mocks.toastError(...args),
  },
}))
vi.mock('@/lib/api', () => ({
  fetchApi: (url: string, init?: RequestInit) => {
    mocks.calls.push({ url, init })
    if (init?.method === 'DELETE') {
      const body = JSON.parse(String(init.body)) as { id: number }
      mocks.deleted.push(body.id)
      return Promise.resolve({ success: true, data: { id: body.id, deleted: true } })
    }
    if (mocks.failLoad) return Promise.resolve({ success: false, error: 'boom' })
    return Promise.resolve({
      success: true,
      data: { currentUserId: 'u1', list: mocks.list },
    })
  },
}))

function renderChat() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    React.createElement(
      QueryClientProvider,
      { client: qc },
      React.createElement(ChatWindow, { memberId: 'u2', memberName: '小李' }),
    ),
  )
}

afterEach(cleanup)
beforeEach(() => {
  mocks.calls.length = 0
  mocks.failLoad = false
  mocks.deleted.length = 0
  mocks.toastSuccess.mockClear()
  mocks.toastError.mockClear()
})

describe('私信会话窗（Web 原生）', () => {
  it('加载失败显示可重试错误态，重试后恢复消息', async () => {
    mocks.failLoad = true
    renderChat()
    await waitFor(() => expect(screen.getByText('eduAi.letters.error')).toBeTruthy())
    mocks.failLoad = false
    await act(async () => {
      screen.getByText('common.retry').click()
    })
    await waitFor(() => expect(screen.getByText('你好呀')).toBeTruthy())
  })

  it('删除按钮常显（触屏可见），且不依赖 hover', async () => {
    renderChat()
    await waitFor(() => expect(screen.getByText('你好呀')).toBeTruthy())
    const delBtn = screen.getByRole('button', { name: 'eduAi.letters.delete' })
    expect(delBtn.className).not.toContain('opacity-0')
    expect(delBtn.className).not.toContain('group-hover')
  })

  it('删除需确认，成功后给出反馈并移除该条消息', async () => {
    renderChat()
    await waitFor(() => expect(screen.getByText('你好呀')).toBeTruthy())
    await act(async () => {
      screen.getByRole('button', { name: 'eduAi.letters.delete' }).click()
    })
    await waitFor(() => expect(screen.getByTestId('confirm-delete')).toBeTruthy())
    await act(async () => {
      screen.getByTestId('confirm-delete').click()
    })
    await waitFor(() => expect(mocks.deleted).toEqual([1]))
    await waitFor(() => expect(mocks.toastSuccess).toHaveBeenCalledWith('eduAi.letters.deleteSuccess'))
    await waitFor(() => expect(screen.queryByText('你好呀')).toBeNull())
  })
})
