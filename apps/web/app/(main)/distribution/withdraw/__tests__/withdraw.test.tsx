// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 分销提现 × 共享屏装配钉桩(2026-12-06)。
 *
 * 钉三件事:
 *  ① 渲染体交给 `@ihui/rn-app/pilot` 的 WithdrawScreen,汇总三卡与格式化余额走槽位注入;
 *  ② 原页没有的到账方式/银行卡/记录入口/methods 不注入,共享屏即不渲染(不新增块);
 *  ③ 金额校验在前:非法或超额不发 POST,合法才按分提交。
 */
import { describe, it, expect, vi, beforeEach } from 'vitest'
import React from 'react'
import { render, act } from '@testing-library/react'

import WithdrawPage from '../page'

interface CapturedProps {
  amount: string
  balance?: number
  balanceText?: string
  loading: boolean
  submitting: boolean
  error: string
  success: string
  stats?: { label: string; value: string }[]
  statsTitle?: string
  texts?: Record<string, string>
  onAmountChange: (v: string) => void
  onSubmit: () => void
  onBack: () => void
}

const mocks = vi.hoisted(() => ({
  captured: null as CapturedProps | null,
  posts: [] as string[],
  pushes: [] as string[],
  toasts: [] as string[],
}))

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string) => key,
}))

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: (p: string) => mocks.pushes.push(p), back: vi.fn() }),
}))

vi.mock('sonner', () => ({
  toast: {
    success: vi.fn(),
    error: (m: string) => mocks.toasts.push(m),
  },
}))

vi.mock('@/hooks/use-theme', () => ({ useTheme: () => ({ resolvedTheme: 'light' }) }))
vi.mock('@/hooks/use-auth-gate', () => ({ useAuthGate: () => ({ allow: true }) }))
vi.mock('@/components/common', () => ({ AuthGatePrompt: () => React.createElement('div') }))

vi.mock('@/lib/api', () => ({
  apiOrThrow: (url: string) => {
    if (url.includes('available')) return Promise.resolve({ available: 123456 })
    return Promise.resolve({ totalWithdrawn: 10000, pendingAmount: 2000 })
  },
  fetchApi: (url: string, init?: { method?: string }) => {
    if (init?.method === 'POST') mocks.posts.push(url)
    return Promise.resolve({ success: true, data: { id: 'w1', status: 0 } })
  },
}))

vi.mock('@tanstack/react-query', () => ({
  useQuery: () => ({ data: { available: 123456 }, isLoading: false, error: null, refetch: vi.fn() }),
  useMutation: (opts: {
    mutationFn: (cents: number) => Promise<unknown>
    onSuccess?: () => void
  }) => ({
    mutate: (cents: number) => {
      void opts.mutationFn(cents).then(() => opts.onSuccess?.())
    },
    isPending: false,
  }),
}))

vi.mock('@ihui/rn-app/pilot', () => ({
  WithdrawScreen: (props: CapturedProps) => {
    mocks.captured = props
    return React.createElement('div', { 'data-testid': 'withdraw-screen' })
  },
}))

function lastProps(): CapturedProps {
  if (!mocks.captured) throw new Error('页面没有渲染 WithdrawScreen —— 共享屏被绕开了')
  return mocks.captured
}

beforeEach(() => {
  mocks.captured = null
  mocks.posts.length = 0
  mocks.pushes.length = 0
  mocks.toasts.length = 0
})

describe('分销提现 × WithdrawScreen 装配', () => {
  it('渲染体交给共享屏,汇总三卡与格式化余额走槽位', () => {
    const { getByTestId } = render(React.createElement(WithdrawPage))
    expect(getByTestId('withdraw-screen')).toBeTruthy()
    const props = lastProps()
    expect(props.statsTitle).toBe('withdrawSummary')
    expect(props.stats?.map((s) => s.label)).toEqual([
      'totalWithdrawn',
      'processingAmount',
      'completedAmount',
    ])
    expect(props.balanceText).toBeTruthy()
    expect(props.balanceText).not.toBe('1234.56')
  })

  it('原页没有的到账方式与记录入口不注入', () => {
    render(React.createElement(WithdrawPage))
    const props = lastProps() as unknown as Record<string, unknown>
    expect(props.methods).toBeUndefined()
    expect(props.bankCards).toBeUndefined()
    expect(props.onRecords).toBeUndefined()
    expect(props.recordsLabel).toBeUndefined()
    expect(lastProps().texts?.feeHint).toBe('')
  })

  it('金额非法或超额不发请求,合法按分提交并跳记录页', async () => {
    render(React.createElement(WithdrawPage))
    await act(async () => {
      lastProps().onSubmit()
    })
    expect(mocks.posts).toEqual([])
    expect(mocks.toasts).toContain('withdrawAmountInvalid')

    await act(async () => {
      lastProps().onAmountChange('99999')
    })
    await act(async () => {
      lastProps().onSubmit()
    })
    expect(mocks.posts).toEqual([])
    expect(mocks.toasts).toContain('withdrawInsufficient')

    await act(async () => {
      lastProps().onAmountChange('12.34')
    })
    await act(async () => {
      lastProps().onSubmit()
    })
    expect(mocks.posts).toEqual(['/api/finance/withdrawal/apply?amount=1234'])
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
