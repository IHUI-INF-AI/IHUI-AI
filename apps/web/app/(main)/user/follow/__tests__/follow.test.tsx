// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 我的关注 × 页面收敛钉桩（2026-12-10 起）。
 *
 * 背景：`/user/follow` 已在 2026-12-10 收敛为跳转页（见 page.tsx 头注），
 * 关注/粉丝列表统一由 `/following` 承载。旧的"渲染 FollowScreen"钉桩随产品收敛作废，
 * 改成钉新契约：
 *  ① 进入即 `replace('/following')`，旧书签不落空页；
 *  ② 跳转前只渲染加载态，不出现自绘列表。
 */
import { describe, it, expect, vi, beforeEach } from 'vitest'
import React from 'react'
import { render, act } from '@testing-library/react'

import FollowPage from '../page'

interface CapturedProps {
  items: { id: string; followedAt: string; username: string }[]
  showTabs?: boolean
  metaOf?: (item: { followedAt: string }) => string
  renderEmptyExtra?: () => React.ReactNode
  onUnfollow: (item: { id: string }) => void
  error: string
}

const mocks = vi.hoisted(() => ({
  replace: vi.fn(),
  captured: null as CapturedProps | null,
  deletes: [] as string[],
  pushError: vi.fn(),
  data: [
    { id: 'u1', nickname: '阿一', avatar: null, bio: '签名', createdAt: '2026-12-01T10:00:00Z' },
  ] as unknown[],
}))

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string) => key,
  useLocale: () => 'zh-CN',
}))

vi.mock('next/navigation', () => ({
  useRouter: () => ({ back: vi.fn(), push: vi.fn(), replace: mocks.replace, refresh: vi.fn(), prefetch: vi.fn() }),
}))

vi.mock('@/hooks/use-theme', () => ({ useTheme: () => ({ resolvedTheme: 'light' }) }))
vi.mock('@/hooks/use-auth-gate', () => ({ useAuthGate: () => ({ allow: true }) }))
vi.mock('@/components/common', () => ({ AuthGatePrompt: () => React.createElement('div') }))
vi.mock('@/components/common/Toaster', () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}))
vi.mock('@/components/ai/ai-assist', () => ({
  AiAssistButton: () => React.createElement('div', { 'data-testid': 'ai-assist' }),
}))
vi.mock('@/stores/auth', () => ({
  useAuthStore: (sel: (s: { user: { id: string } }) => unknown) => sel({ user: { id: 'me' } }),
}))
vi.mock('@/stores/error-banner', () => ({ pushError: mocks.pushError }))

vi.mock('@/lib/api', () => ({
  fetchApi: () => Promise.resolve({ success: true, data: mocks.data }),
  apiOrThrow: (url: string, init?: { method?: string }) => {
    if (init?.method === 'DELETE') mocks.deletes.push(url)
    return Promise.resolve({})
  },
}))

vi.mock('@tanstack/react-query', () => ({
  useQuery: () => ({
    data: mocks.data,
    isLoading: false,
    error: null,
    isFetching: false,
    refetch: vi.fn(),
  }),
  useMutation: (opts: {
    mutationFn: (id: string) => Promise<unknown>
    onSuccess?: () => void
  }) => ({
    mutate: (id: string) => {
      void opts.mutationFn(id).then(() => opts.onSuccess?.())
    },
  }),
  useQueryClient: () => ({ invalidateQueries: vi.fn() }),
}))

vi.mock('@ihui/rn-app/pilot', () => ({
  FollowScreen: (props: CapturedProps) => {
    mocks.captured = props
    return React.createElement('div', { 'data-testid': 'follow-screen' })
  },
}))

function lastProps(): CapturedProps {
  if (!mocks.captured) throw new Error('页面没有渲染 FollowScreen —— 共享屏被绕开了')
  return mocks.captured
}

beforeEach(() => {
  mocks.captured = null
  mocks.deletes.length = 0
  mocks.pushError.mockClear()
})

describe('我的关注 × 页面收敛', () => {
  it('进入即跳到 /following（canonical）', () => {
    render(React.createElement(FollowPage))
    expect(mocks.replace).toHaveBeenCalledWith('/following')
  })

  it('跳转期间只渲染加载态，不渲染自绘列表', () => {
    const { container } = render(React.createElement(FollowPage))
    expect(container.querySelector('.animate-spin')).toBeTruthy()
    expect(container.textContent || '').not.toContain('取关')
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
