// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 推荐人 × 共享屏装配钉桩(2026-12-06)。
 *
 * 钉三件事:
 *  ① 渲染体交给 `@ihui/rn-app/pilot` 的 ReferrerScreen(改回自绘卡片即 captured 为 null);
 *  ② 「我的邀请码」走 ownCode + ownCodeLabel 槽位,不再由端内拼文案;
 *  ③ 绑定提交打到 POST /user/referrer,成功后回填 success 文案。
 */
import { describe, it, expect, vi, beforeEach } from 'vitest'
import React from 'react'
import { render, act } from '@testing-library/react'

import ReferrerPage from '../page'

interface CapturedProps {
  info: { referrerName: string | null; referrerCode: string | null; ownCode?: string | null } | null
  code: string
  loading: boolean
  submitting: boolean
  error: string
  success: string
  ownCodeLabel?: string
  onCodeChange: (v: string) => void
  onSubmit: () => void
  onBack: () => void
}

const mocks = vi.hoisted(() => ({
  captured: null as CapturedProps | null,
  push: vi.fn(),
  posts: [] as string[],
  data: { referrerName: '张三', referrerCode: 'REF-1', code: 'MY-INVITE' },
}))

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string) => key,
}))

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: mocks.push, back: vi.fn() }),
}))

vi.mock('@/hooks/use-theme', () => ({ useTheme: () => ({ resolvedTheme: 'light' }) }))
vi.mock('@/hooks/use-auth-gate', () => ({ useAuthGate: () => ({ allow: true }) }))
vi.mock('@/components/common', () => ({ AuthGatePrompt: () => React.createElement('div') }))
vi.mock('@/components/common/Toaster', () => ({ toast: { success: vi.fn(), error: vi.fn() } }))

vi.mock('@/lib/api', () => ({
  apiOrThrow: (_url: string, init?: { method?: string; body?: string }) => {
    if (init?.method === 'POST') {
      mocks.posts.push(`${init.body ?? ''}`)
      return Promise.resolve({})
    }
    return Promise.resolve(mocks.data)
  },
}))

vi.mock('@tanstack/react-query', () => ({
  useQuery: () => ({ data: mocks.data, isLoading: false, isError: false, refetch: vi.fn() }),
  useMutation: (opts: {
    mutationFn: (arg: string) => Promise<unknown>
    onSuccess?: () => void
  }) => ({
    mutate: (arg: string) => {
      void opts.mutationFn(arg).then(() => opts.onSuccess?.())
    },
    isPending: false,
  }),
  useQueryClient: () => ({ invalidateQueries: vi.fn() }),
}))

vi.mock('@ihui/rn-app/pilot', () => ({
  ReferrerScreen: (props: CapturedProps) => {
    mocks.captured = props
    return React.createElement('div', { 'data-testid': 'referrer-screen' })
  },
}))

function lastProps(): CapturedProps {
  if (!mocks.captured) throw new Error('页面没有渲染 ReferrerScreen —— 共享屏被绕开了')
  return mocks.captured
}

beforeEach(() => {
  mocks.captured = null
  mocks.push.mockClear()
  mocks.posts.length = 0
})

describe('推荐人 × ReferrerScreen 装配', () => {
  it('渲染体交给共享屏', () => {
    const { getByTestId } = render(React.createElement(ReferrerPage))
    expect(getByTestId('referrer-screen')).toBeTruthy()
  })

  it('我的邀请码走 ownCode 槽位,标签由承载器注入', () => {
    render(React.createElement(ReferrerPage))
    const props = lastProps()
    expect(props.info?.ownCode).toBe('MY-INVITE')
    expect(props.ownCodeLabel).toBe('myInviteCode')
    expect(props.info?.referrerName).toBe('张三')
  })

  it('绑定提交打到 POST 并回填成功态', async () => {
    render(React.createElement(ReferrerPage))
    const props = lastProps()
    await act(async () => {
      props.onCodeChange('INV-9')
    })
    await act(async () => {
      lastProps().onSubmit()
    })
    expect(mocks.posts).toEqual([JSON.stringify({ code: 'INV-9' })])
    expect(lastProps().success).toBe('bindSuccess')
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
