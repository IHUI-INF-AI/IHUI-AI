// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 我的关注 × 共享屏装配钉桩(2026-12-06)。
 *
 * 钉三件事:
 *  ① 渲染体交给 `@ihui/rn-app/pilot` 的 FollowScreen(改回自绘用户卡即 captured 为 null);
 *  ② showTabs=false 且日期走 metaOf 本地化,空态挂 AiAssistButton(不丢 AI 入口);
 *  ③ 取关按钮打到 DELETE /api/follows/:id。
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
  useRouter: () => ({ back: vi.fn(), push: vi.fn() }),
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

describe('我的关注 × FollowScreen 装配', () => {
  it('渲染体交给共享屏,且不带并不存在的粉丝页签', () => {
    const { getByTestId } = render(React.createElement(FollowPage))
    expect(getByTestId('follow-screen')).toBeTruthy()
    expect(lastProps().showTabs).toBe(false)
  })

  it('日期走 metaOf 本地化,空态挂 AiAssistButton', () => {
    render(React.createElement(FollowPage))
    const props = lastProps()
    expect(props.items[0]?.followedAt).toBe('2026-12-01T10:00:00Z')
    const localized = props.metaOf?.({ followedAt: '2026-12-01T10:00:00Z' })
    expect(localized).toBeTruthy()
    expect(localized).not.toContain('T10:00')
    const extra = props.renderEmptyExtra?.()
    expect(React.isValidElement(extra)).toBe(true)
  })

  it('取关打到 DELETE /api/follows/:id', async () => {
    render(React.createElement(FollowPage))
    await act(async () => {
      lastProps().onUnfollow({ id: 'u1' })
    })
    expect(mocks.deletes).toEqual(['/api/follows/u1'])
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
