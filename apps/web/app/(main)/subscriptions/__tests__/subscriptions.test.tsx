// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 我的订阅 × 共享屏装配钉桩(2026-12-06)。
 *
 * 钉三件事:
 *  ① 渲染体交给 `@ihui/rn-app/pilot` 的 SubscriptionsScreen(筛选条不再端内自绘);
 *  ② 四个筛选项与本地化类型名由承载器注入(共享屏不认识的 key 一律不猜);
 *  ③ 取消订阅打到 cancelSubscription,并带上 targetType/targetId。
 */
import { describe, it, expect, vi, beforeEach } from 'vitest'
import React from 'react'
import { render, act } from '@testing-library/react'

import SubscriptionsPage from '../page'

interface CapturedProps {
  items: Array<{ id: string; targetType: string; targetId: string; createdAt: string }>
  tabs?: Array<{ key: string; label: string }>
  activeTab?: string
  onTabChange?: (key: string) => void
  typeLabelOf?: (item: { targetType: string }) => string
  onCancel?: (item: { targetType: string; targetId: string }) => void
  subtitle?: string
}

const mocks = vi.hoisted(() => ({
  captured: null as CapturedProps | null,
  cancelled: [] as Array<{ targetType: string; targetId: string }>,
  items: [
    { id: 's1', targetType: 'user', targetId: 'u-1', createdAt: '2026-12-01T08:30:00.000Z' },
    { id: 's2', targetType: 'tag', targetId: 't-9', createdAt: 'bad-date' },
  ],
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
vi.mock('@/stores/ai-panel', () => ({
  useAiPanelStore: (sel: (s: { openPanel: () => void }) => unknown) =>
    sel({ openPanel: vi.fn() }),
}))
vi.mock('@/components/common', () => ({ AuthGatePrompt: () => React.createElement('div') }))
vi.mock('@/components/ai/ai-assist', () => ({
  AiAlert: () => React.createElement('div', { 'data-testid': 'ai-alert' }),
}))

vi.mock('@ihui/api-client', () => ({
  getSubscriptions: () => Promise.resolve({ success: true, data: { list: mocks.items } }),
  cancelSubscription: (targetType: string, targetId: string) => {
    mocks.cancelled.push({ targetType, targetId })
    return Promise.resolve({ success: true, data: {} })
  },
}))

vi.mock('@tanstack/react-query', () => ({
  useQuery: () => ({ data: mocks.items, isLoading: false, error: null, refetch: vi.fn() }),
  useMutation: (opts: {
    mutationFn: (arg: { targetType: string; targetId: string }) => Promise<unknown>
  }) => ({
    mutate: (arg: { targetType: string; targetId: string }) => {
      void opts.mutationFn(arg)
    },
    isPending: false,
  }),
  useQueryClient: () => ({ invalidateQueries: vi.fn() }),
}))

vi.mock('@ihui/rn-app/pilot', () => ({
  SubscriptionsScreen: (props: CapturedProps) => {
    mocks.captured = props
    return React.createElement('div', { 'data-testid': 'subscriptions-screen' })
  },
}))

function lastProps(): CapturedProps {
  if (!mocks.captured) throw new Error('页面没有渲染 SubscriptionsScreen —— 共享屏被绕开了')
  return mocks.captured
}

beforeEach(() => {
  mocks.captured = null
  mocks.cancelled.length = 0
})

describe('我的订阅 × SubscriptionsScreen 装配', () => {
  it('渲染体交给共享屏', () => {
    const { getByTestId } = render(React.createElement(SubscriptionsPage))
    expect(getByTestId('subscriptions-screen')).toBeTruthy()
  })

  it('四个筛选项与类型名都由承载器注入', () => {
    render(React.createElement(SubscriptionsPage))
    const props = lastProps()
    expect(props.tabs!.map((x) => x.key)).toEqual(['all', 'user', 'project', 'tag'])
    expect(props.activeTab).toBe('all')
    expect(props.typeLabelOf!({ targetType: 'tag' })).toBe('types.tag')
    expect(props.items[0]!.createdAt).not.toContain('T08:30')
    expect(props.items[1]!.createdAt).toBe('bad-date')
  })

  it('取消订阅带 targetType/targetId', async () => {
    render(React.createElement(SubscriptionsPage))
    await act(async () => {
      lastProps().onCancel!({ targetType: 'user', targetId: 'u-1' })
    })
    expect(mocks.cancelled).toEqual([{ targetType: 'user', targetId: 'u-1' }])
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
