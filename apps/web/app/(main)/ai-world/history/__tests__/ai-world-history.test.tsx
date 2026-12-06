// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * AI 世界历史版本 × 共享屏装配钉桩(2026-12-06)。
 *
 * 钉三件事:
 *  ① 渲染体交给 HistoryScreen(封面/浏览量不再自绘卡片);
 *  ② 封面走 thumbnail、浏览量走 meta、类型标 version —— 共享屏 2026-12-06 新增槽位;
 *  ③ 点击条目跳 /ai-world/<id>,返回键回 /ai-world。
 */
import { describe, it, expect, vi, beforeEach } from 'vitest'
import React from 'react'
import { render } from '@testing-library/react'

import AiWorldHistoryPage from '../page'

interface CapturedProps {
  items: Array<{
    id: string
    targetId: string
    targetType: string
    title: string | null
    visitedAt: string
    meta?: string
    thumbnail?: string | null
  }>
  onPressItem: (item: { targetId: string }) => void
  onBack: () => void
  subtitle?: string
  emptyTitle?: string
}

const mocks = vi.hoisted(() => ({
  captured: null as CapturedProps | null,
  push: vi.fn(),
  items: [
    {
      id: 'a1',
      title: '第一版',
      coverImage: 'https://cdn.example.com/a1.png',
      viewCount: 42,
      status: 1,
      createdAt: '2026-12-01T00:00:00.000Z',
      updatedAt: '2026-12-02T08:30:00.000Z',
    },
    {
      id: 'a2',
      title: '无封面',
      coverImage: null,
      viewCount: 0,
      status: 1,
      createdAt: '2026-12-01T00:00:00.000Z',
      updatedAt: 'bad-date',
    },
  ],
}))

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string) => key,
  useLocale: () => 'zh-CN',
}))

vi.mock('next/navigation', () => ({
  useRouter: () => ({ back: vi.fn(), push: mocks.push }),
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

vi.mock('@/lib/api', () => ({
  apiOrThrow: () => Promise.resolve({ list: mocks.items }),
}))

vi.mock('@tanstack/react-query', () => ({
  useQuery: () => ({ data: { list: mocks.items }, isLoading: false, error: null, refetch: vi.fn() }),
}))

vi.mock('@ihui/rn-app/pilot', () => ({
  HistoryScreen: (props: CapturedProps) => {
    mocks.captured = props
    return React.createElement('div', { 'data-testid': 'history-screen' })
  },
}))

function lastProps(): CapturedProps {
  if (!mocks.captured) throw new Error('页面没有渲染 HistoryScreen —— 共享屏被绕开了')
  return mocks.captured
}

beforeEach(() => {
  mocks.captured = null
  mocks.push.mockClear()
})

describe('AI 世界历史版本 × HistoryScreen 装配', () => {
  it('渲染体交给共享屏', () => {
    const { getByTestId } = render(React.createElement(AiWorldHistoryPage))
    expect(getByTestId('history-screen')).toBeTruthy()
  })

  it('封面进 thumbnail、浏览量进 meta、类型标 version', () => {
    render(React.createElement(AiWorldHistoryPage))
    const items = lastProps().items
    expect(items[0]!.thumbnail).toBe('https://cdn.example.com/a1.png')
    expect(items[0]!.meta).toContain('42')
    expect(items[0]!.targetType).toBe('version')
    expect(items[0]!.visitedAt).not.toContain('T08:30')
    expect(items[1]!.thumbnail).toBeNull()
    expect(items[1]!.visitedAt).toBe('-')
  })

  it('点击条目跳详情、返回回列表', () => {
    render(React.createElement(AiWorldHistoryPage))
    const props = lastProps()
    props.onPressItem({ targetId: 'a1' })
    props.onBack()
    expect(mocks.push).toHaveBeenCalledWith('/ai-world/a1')
    expect(mocks.push).toHaveBeenCalledWith('/ai-world')
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
