// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * AI 世界「我的收藏」页 × 共享屏装配钉桩(2026-12-06)。
 *
 * 钉三件事:
 *  ① 未登录:loginRequiredText 非空、不发请求(与旧页 AuthGatePrompt 同口径,不撞注定 401);
 *  ② 登录后取列表并按共享屏行形状映射(date 取 createdAt);
 *  ③ 点卡按项目 id 跳详情。
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import React from 'react'
import { render, cleanup, waitFor, act } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'

import AiWorldFavoritesPage from '../page'

interface CapturedProps {
  variant: 'favorites' | 'history'
  title: string
  loginRequiredText: string
  loginLabel: string
  loading: boolean
  error: string
  items: { id: string; title: string; coverImage: string | null; viewCount: number; date: string }[]
  onLogin: () => void
  onBack: () => void
  onPressItem: (id: string) => void
}

const mocks = vi.hoisted(() => ({
  captured: null as CapturedProps | null,
  pushes: [] as string[],
  allow: true,
  calls: 0,
}))

vi.mock('next-intl', () => ({ useTranslations: () => (key: string) => key }))
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: (u: string) => mocks.pushes.push(u), back: vi.fn() }),
}))
vi.mock('@/hooks/use-auth-gate', () => ({ useAuthGate: () => ({ allow: mocks.allow }) }))

vi.mock('@/lib/api', () => ({
  apiOrThrow: () => {
    mocks.calls += 1
    return Promise.resolve({
      list: [
        {
          id: 'W1',
          title: 'AI 画一只猫',
          coverImage: null,
          viewCount: 9,
          createdAt: '2026-11-30T02:00:00.000Z',
        },
      ],
    })
  },
}))

vi.mock('@ihui/rn-app/pilot', () => ({
  AiWorldCollectionScreen: (props: CapturedProps) => {
    mocks.captured = props
    return React.createElement('div', { 'data-testid': 'ai-world-collection-screen' })
  },
}))

function renderPage() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    React.createElement(
      QueryClientProvider,
      { client: qc },
      React.createElement(AiWorldFavoritesPage),
    ),
  )
}

function lastProps(): CapturedProps {
  if (!mocks.captured) throw new Error('页面没有渲染 AiWorldCollectionScreen —— 共享屏被绕开了')
  return mocks.captured
}

afterEach(cleanup)
beforeEach(() => {
  mocks.captured = null
  mocks.pushes = []
  mocks.allow = true
  mocks.calls = 0
})

describe('AI 世界收藏页 × AiWorldCollectionScreen 装配', () => {
  it('未登录:登录门文案进屏,不发请求', async () => {
    mocks.allow = false
    const { getByTestId } = renderPage()
    expect(getByTestId('ai-world-collection-screen')).toBeTruthy()
    await waitFor(() => expect(lastProps().loginRequiredText).toContain('请先登录'))
    expect(mocks.calls).toBe(0)
    expect(lastProps().variant).toBe('favorites')
  })

  it('登录后列表按共享屏行形状映射(date 取 createdAt)', async () => {
    renderPage()
    await waitFor(() => expect(lastProps().items.length).toBe(1))
    expect(lastProps().items[0]?.title).toBe('AI 画一只猫')
    expect(lastProps().items[0]?.date).toBe('2026-11-30T02:00:00.000Z')
    expect(lastProps().loginRequiredText).toBe('')
    expect(lastProps().error).toBe('')
  })

  it('点卡按项目 id 跳详情', async () => {
    renderPage()
    await waitFor(() => expect(lastProps().items.length).toBe(1))
    act(() => lastProps().onPressItem('W1'))
    expect(mocks.pushes).toEqual(['/news/ai-world/W1'])
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
