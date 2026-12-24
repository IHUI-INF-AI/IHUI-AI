// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 邀请奖励页（Web 原生）装配钉桩。
 *
 * 钉四件事：
 *  ① 未登录：登录门出现，两段请求都不发；
 *  ② 登录后渲染邀请码与已邀请用户；
 *  ③ 复制邀请码写入剪贴板并给出「已复制」反馈；
 *  ④ 复制邀请链接带 invitationCode 参数（好友注册时兑换智汇值奖励）。
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import React from 'react'
import { render, cleanup, waitFor, act, screen } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'

import InvitationsPage from '../page'

const mocks = vi.hoisted(() => ({
  ready: true,
  allow: true,
  calls: [] as string[],
  clipboard: [] as string[],
}))

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string, vars?: Record<string, unknown>) =>
    vars ? `${key}:${JSON.stringify(vars)}` : key,
  useLocale: () => 'zh-CN',
}))
vi.mock('next/link', () => ({
  default: ({ href, children }: { href: string; children: React.ReactNode }) =>
    React.createElement('a', { href }, children),
}))
vi.mock('@/hooks/use-auth-gate', () => ({
  useAuthGate: () => ({ ready: mocks.ready, allow: mocks.allow }),
}))
vi.mock('@/lib/clipboard', () => ({
  copyTextToClipboard: (text: string) => {
    mocks.clipboard.push(text)
    return Promise.resolve(true)
  },
}))
vi.mock('@/components/common', () => ({
  AuthGatePrompt: ({ message }: { message: string }) =>
    React.createElement('div', { 'data-testid': 'auth-gate' }, message),
  PageShell: ({ children }: { children?: React.ReactNode }) =>
    React.createElement('div', null, children),
  BackButton: () => React.createElement('div', { 'data-testid': 'back' }),
}))
vi.mock('@/components/common/ErrorState', () => ({
  ErrorState: ({ message }: { message: string }) =>
    React.createElement('div', { 'data-testid': 'error-state' }, message),
}))
vi.mock('@/components/data/Avatar', () => ({
  Avatar: ({ name }: { name?: string }) => React.createElement('span', null, name),
}))
vi.mock('@/lib/api', () => ({
  apiOrThrow: (url: string) => {
    mocks.calls.push(url)
    if (url === '/api/invitations') {
      return Promise.resolve({
        list: [
          {
            id: 'I1',
            code: 'ABC123',
            rewardInviter: 10,
            rewardInvitee: 5,
            status: 'unused',
            expiresAt: '2026-12-31T00:00:00.000Z',
          },
        ],
      })
    }
    if (url === '/api/invitations/invitees') {
      return Promise.resolve({
        list: [
          {
            invitationId: 'I1',
            inviteeNickname: '小明',
            inviteeEmail: null,
            status: 'used',
            rewardInviter: 10,
            rewardInvitee: 5,
            usedAt: '2026-12-02T03:00:00.000Z',
            createdAt: '2026-12-01T00:00:00.000Z',
          },
        ],
      })
    }
    return Promise.resolve({ invitation: { id: 'I2', code: 'NEW' } })
  },
}))

function renderPage() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    React.createElement(QueryClientProvider, { client: qc }, React.createElement(InvitationsPage)),
  )
}

afterEach(cleanup)
beforeEach(() => {
  mocks.ready = true
  mocks.allow = true
  mocks.calls.length = 0
  mocks.clipboard.length = 0
})

describe('邀请奖励页（Web 原生）', () => {
  it('未登录：显示登录门且不发请求', async () => {
    mocks.allow = false
    renderPage()
    await waitFor(() =>
      expect(screen.getByTestId('auth-gate').textContent).toContain('loginRequired'),
    )
    expect(mocks.calls.length).toBe(0)
  })

  it('登录后展示邀请码与邀请链接，复制按钮写入剪贴板', async () => {
    renderPage()
    await waitFor(() => expect(screen.getByText('ABC123')).toBeTruthy())
    await waitFor(() => expect(screen.getAllByText('小明').length).toBeGreaterThan(0))
    const expectedLink = 'https://www.aizhs.top/sso/register?invitationCode=ABC123'
    await waitFor(() => expect(screen.getByTitle(expectedLink)).toBeTruthy())

    const buttons = screen.getAllByRole('button')
    const copyCodeBtn = buttons.find((b) => b.textContent === 'copy')
    const copyLinkBtn = buttons.find((b) => b.textContent === 'copyLink')
    expect(copyCodeBtn).toBeTruthy()
    expect(copyLinkBtn).toBeTruthy()

    await act(async () => {
      copyCodeBtn!.click()
    })
    await waitFor(() => expect(mocks.clipboard).toContain('ABC123'))
    await act(async () => {
      copyLinkBtn!.click()
    })
    await waitFor(() => expect(mocks.clipboard).toContain(expectedLink))
  })
})
