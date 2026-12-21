// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import React from 'react'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'

const apiState = vi.hoisted(() => ({ signedIn: false }))

vi.mock('next/navigation', () => ({
  usePathname: () => '/chat',
}))

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string, params?: Record<string, string | number>) =>
    params ? `${key}:${JSON.stringify(params)}` : key,
}))

vi.mock('@ihui/ui-react', async () => {
  const R = await import('react')
  const Dialog = ({ open, children }: { open?: boolean; children?: React.ReactNode }) =>
    open ? R.createElement('div', { role: 'dialog' }, children) : null
  const Div = (props: React.ComponentProps<'div'>) => R.createElement('div', props)
  const H = (tag: string) => (props: React.ComponentProps<'div'>) => R.createElement(tag, props)
  const Button = (props: React.ComponentProps<'button'>) =>
    R.createElement('button', { type: 'button', ...props })
  return {
    Dialog,
    DialogContent: Div,
    DialogHeader: H('div'),
    DialogFooter: H('div'),
    DialogTitle: H('h2'),
    DialogDescription: H('p'),
    Button,
    CloseButton: Button,
  }
})

vi.mock('@/hooks/use-auth-gate', () => ({
  useAuthGate: () => ({ ready: true, allow: true }),
}))

vi.mock('@/stores/auth', () => ({
  useAuthStore: (selector: (s: { user: { id: string } }) => unknown) =>
    selector({ user: { id: 'u1' } }),
}))

vi.mock('@/hooks/use-minute-now', () => ({
  useMinuteNow: () => Date.parse('2026-12-21T12:37:30.000Z'),
}))

vi.mock('sonner', () => ({
  toast: { success: vi.fn(), error: vi.fn(), info: vi.fn() },
}))

vi.mock('@/lib/api', () => ({
  apiOrThrow: vi.fn(async (url: string, options?: { method?: string }) => {
    if (url === '/api/zhihui-value/checkin/today') {
      return {
        date: '2026-12-21',
        signedIn: apiState.signedIn,
        consecutiveDays: apiState.signedIn ? 3 : 2,
        todayReward: 20,
        week: [],
      }
    }
    if (url === '/api/zhihui-value/checkin' && options?.method === 'POST') {
      apiState.signedIn = true
      return {
        record: { consecutiveDays: 3, rewardPoints: 20 },
        points: { balanceCents: 1000 },
      }
    }
    if (url === '/api/zhihui-value/account') {
      return {
        dailyCredit: {
          date: '2026-12-21',
          granted: 100,
          used: 0,
          remaining: 100,
          expiresAt: '2026-12-21T16:00:00.000Z',
        },
      }
    }
    throw new Error(`unexpected ${url}`)
  }),
}))

import { toast } from 'sonner'
import { apiOrThrow } from '@/lib/api'
import { DailyCheckInPrompt } from '../DailyCheckInPrompt'

function renderPrompt(): void {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  })
  render(
    <QueryClientProvider client={client}>
      <DailyCheckInPrompt />
    </QueryClientProvider>,
  )
}

describe('DailyCheckInPrompt 每日签到自动弹窗', () => {
  beforeEach(() => {
    apiState.signedIn = false
    window.localStorage.clear()
    vi.clearAllMocks()
  })
  afterEach(() => cleanup())

  it('未签到时自动弹出，展示赠送金失效倒计时，关闭后当天不再弹', async () => {
    renderPrompt()
    await waitFor(() => expect(screen.getByTestId('daily-checkin-prompt')).toBeTruthy())
    const expiry = screen.getByTestId('daily-checkin-expiry')
    expect(expiry.textContent).toContain('dailyCreditHint')
    expect(expiry.textContent).toContain('"hours":3')
    expect(expiry.textContent).toContain('"minutes":23')
    expect(expiry.className).toContain('text-caption')
    expect(expiry.className).not.toContain('bg-amber')

    fireEvent.click(screen.getByTestId('daily-checkin-dismiss'))
    await waitFor(() => expect(screen.queryByTestId('daily-checkin-prompt')).toBeNull())
    expect(window.localStorage.getItem('ihui:daily-checkin-dismissed:u1:2026-12-21')).toBe('1')

    cleanup()
    renderPrompt()
    await waitFor(() => expect(apiOrThrow).toHaveBeenCalled())
    expect(screen.queryByTestId('daily-checkin-prompt')).toBeNull()
  })

  it('点击立即签到：走统一签到接口、展示成功态并记录当天已处理', async () => {
    renderPrompt()
    await waitFor(() => expect(screen.getByTestId('daily-checkin-submit')).toBeTruthy())
    fireEvent.click(screen.getByTestId('daily-checkin-submit'))

    await waitFor(() => expect(screen.getByTestId('daily-checkin-success')).toBeTruthy())
    expect(apiOrThrow).toHaveBeenCalledWith('/api/zhihui-value/checkin', { method: 'POST' })
    expect(window.localStorage.getItem('ihui:daily-checkin-dismissed:u1:2026-12-21')).toBe('1')
    expect(toast.success).toHaveBeenCalled()
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
