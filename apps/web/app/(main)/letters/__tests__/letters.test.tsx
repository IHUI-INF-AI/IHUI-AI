// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 私信页（Web 原生）装配钉桩。
 *
 * 钉四件事：
 *  ① 登录态未就绪只显示加载，不误显登录引导、不发请求；
 *  ② 确认未登录显示登录引导且不发请求；
 *  ③ 列表加载失败可重试；
 *  ④ 选中会话展示聊天窗，窄屏返回可回到会话列表。
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import React from 'react'
import { render, cleanup, waitFor, act, screen } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'

import LettersPage from '../page'

const mocks = vi.hoisted(() => ({
  ready: true,
  allow: true,
  calls: 0,
  fail: false,
  lastChatProps: null as { memberId: string; memberName: string; onBack?: () => void } | null,
  members: [
    {
      counterpartId: 'u2',
      counterpartName: '小李',
      letter: {
        id: 1,
        senderId: 'u2',
        receiverId: 'u1',
        content: '你好',
        isRead: false,
        createdAt: '2026-12-01T08:30:00.000Z',
      },
    },
  ],
}))

vi.mock('next-intl', () => ({
  useTranslations: (ns?: string) => (key: string) => (ns ? `${ns}.${key}` : key),
}))
vi.mock('@/hooks/use-auth-gate', () => ({
  useAuthGate: () => ({ ready: mocks.ready, allow: mocks.allow }),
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
vi.mock('@/lib/api', () => ({
  fetchApi: () => {
    mocks.calls += 1
    if (mocks.fail) return Promise.resolve({ success: false, error: 'boom' })
    return Promise.resolve({ success: true, data: { list: mocks.members } })
  },
}))
vi.mock('../ChatWindow', () => ({
  ChatWindow: (props: { memberId: string; memberName: string; onBack?: () => void }) => {
    mocks.lastChatProps = props
    return React.createElement(
      'div',
      { 'data-testid': 'chat-window' },
      props.memberName,
      props.onBack
        ? React.createElement(
            'button',
            { type: 'button', 'data-testid': 'chat-back', onClick: props.onBack },
            'back',
          )
        : null,
    )
  },
}))

function renderPage() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    React.createElement(QueryClientProvider, { client: qc }, React.createElement(LettersPage)),
  )
}

afterEach(cleanup)
beforeEach(() => {
  mocks.ready = true
  mocks.allow = true
  mocks.calls = 0
  mocks.fail = false
  mocks.lastChatProps = null
})

describe('私信页（Web 原生）', () => {
  it('登录态未就绪只显示加载，不误显登录引导、不发请求', async () => {
    mocks.ready = false
    mocks.allow = false
    renderPage()
    await waitFor(() => expect(screen.getByText('eduAi.letters.loading')).toBeTruthy())
    expect(screen.queryByTestId('auth-gate')).toBeNull()
    expect(mocks.calls).toBe(0)
  })

  it('未登录显示登录引导且不发请求', async () => {
    mocks.allow = false
    renderPage()
    await waitFor(() =>
      expect(screen.getByTestId('auth-gate').textContent).toContain('eduAi.letters.loginRequired'),
    )
    expect(mocks.calls).toBe(0)
  })

  it('列表加载失败可重试', async () => {
    mocks.fail = true
    renderPage()
    await waitFor(() => expect(screen.getByText('eduAi.letters.error')).toBeTruthy())
    mocks.fail = false
    await act(async () => {
      screen.getByText('eduAi.letters.error').click()
    })
    await waitFor(() => expect(screen.getByText('小李')).toBeTruthy())
  })

  it('选中会话展示聊天窗，返回后回到列表', async () => {
    renderPage()
    await waitFor(() => expect(screen.getByText('小李')).toBeTruthy())
    expect(screen.queryByTestId('chat-window')).toBeNull()
    await act(async () => {
      screen.getByText('小李').closest('button')!.click()
    })
    await waitFor(() => expect(screen.getByTestId('chat-window')).toBeTruthy())
    expect(mocks.lastChatProps?.memberName).toBe('小李')
    await act(async () => {
      screen.getByTestId('chat-back').click()
    })
    await waitFor(() => expect(screen.queryByTestId('chat-window')).toBeNull())
  })
})
