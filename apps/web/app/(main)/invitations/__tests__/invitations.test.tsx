// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 邀请奖励页 × 共享屏装配钉桩(2026-12-06)。
 *
 * 钉三件事:
 *  ① 未登录:登录门文案进屏,两段请求都不发;
 *  ② 登录后把后端行映射成屏要的预格式化视图(rewardText / expiresText / registeredText);
 *  ③ 复制回填 copiedId(屏据此把按钮文案切成「已复制」)。
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import React from 'react'
import { render, cleanup, waitFor, act } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'

import InvitationsPage from '../page'

interface CapturedProps {
  loginRequiredText: string
  codes: { id: string; code: string; status: string; rewardText: string; expiresText: string }[]
  codesLoading: boolean
  codesError: string | null
  copiedId: string | null
  onCopy: (id: string, code: string) => void
  invitees: { id: string; name: string; registeredText: string; rewardText: string }[]
  inviteesLoading: boolean
  generating: boolean
  onGenerate: () => void
  onBack: () => void
}

const mocks = vi.hoisted(() => ({
  captured: null as CapturedProps | null,
  allow: true,
  calls: 0,
  clipboard: [] as string[],
}))

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string, vars?: Record<string, unknown>) =>
    vars ? `${key}:${JSON.stringify(vars)}` : key,
  useLocale: () => 'zh-CN',
}))
vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn(), back: vi.fn() }) }))
vi.mock('@/hooks/use-auth-gate', () => ({ useAuthGate: () => ({ allow: mocks.allow }) }))
vi.mock('@/hooks/use-theme', () => ({ useTheme: () => ({ resolvedTheme: 'light' }) }))

vi.mock('@/lib/api', () => ({
  apiOrThrow: (url: string) => {
    mocks.calls += 1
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

vi.mock('@ihui/rn-app/pilot', () => ({
  InvitationsScreen: (props: CapturedProps) => {
    mocks.captured = props
    return React.createElement('div', { 'data-testid': 'invitations-screen' })
  },
}))

function renderPage() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    React.createElement(QueryClientProvider, { client: qc }, React.createElement(InvitationsPage)),
  )
}

function lastProps(): CapturedProps {
  if (!mocks.captured) throw new Error('页面没有渲染 InvitationsScreen —— 共享屏被绕开了')
  return mocks.captured
}

afterEach(cleanup)
beforeEach(() => {
  mocks.captured = null
  mocks.allow = true
  mocks.calls = 0
  mocks.clipboard = []
  Object.defineProperty(navigator, 'clipboard', {
    value: { writeText: (t: string) => (mocks.clipboard.push(t), Promise.resolve()) },
    configurable: true,
  })
})

describe('邀请奖励页 × InvitationsScreen 装配', () => {
  it('未登录:登录门文案进屏,不发请求', async () => {
    mocks.allow = false
    renderPage()
    await waitFor(() => expect(lastProps().loginRequiredText).toContain('请先登录'))
    expect(mocks.calls).toBe(0)
  })

  it('登录后后端行按屏要的视图映射', async () => {
    renderPage()
    await waitFor(() => expect(lastProps().codes.length).toBe(1))
    expect(lastProps().codes[0]?.code).toBe('ABC123')
    expect(lastProps().codes[0]?.rewardText).toContain('rewardValue')
    expect(lastProps().codes[0]?.expiresText).toContain('expiresAt')
    await waitFor(() => expect(lastProps().invitees.length).toBe(1))
    expect(lastProps().invitees[0]?.name).toBe('小明')
    expect(lastProps().invitees[0]?.rewardText).toBe('5')
    expect(lastProps().invitees[0]?.registeredText).not.toBe('-')
  })

  it('复制把 code 写进剪贴板并回填 copiedId', async () => {
    renderPage()
    await waitFor(() => expect(lastProps().codes.length).toBe(1))
    await act(async () => {
      await lastProps().onCopy('I1', 'ABC123')
    })
    expect(mocks.clipboard).toEqual(['ABC123'])
    await waitFor(() => expect(lastProps().copiedId).toBe('I1'))
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
