// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 图生图生成历史 × 共享屏装配钉桩(2026-12-06)。
 *
 * 钉三件事:
 *  ① 渲染体交给 HistoryScreen(生成图缩略图不再自绘卡片);
 *  ② 生成图走 thumbnail、尺寸走 meta、类型标 image;
 *  ③ 返回键回 /image-gen。
 */
import { describe, it, expect, vi, beforeEach } from 'vitest'
import React from 'react'
import { render } from '@testing-library/react'

import ImageGenHistoryPage from '../page'

interface CapturedProps {
  items: Array<{
    id: string
    targetType: string
    title: string | null
    visitedAt: string
    meta?: string
    thumbnail?: string | null
  }>
  onBack: () => void
  subtitle?: string
  emptyTitle?: string
}

const mocks = vi.hoisted(() => ({
  captured: null as CapturedProps | null,
  push: vi.fn(),
  items: [
    {
      id: 'g1',
      prompt: '赛博朋克猫',
      imageUrl: 'https://cdn.example.com/g1.png',
      size: '1024x1024',
      createdAt: '2026-12-01T08:30:00.000Z',
    },
    {
      id: 'g2',
      prompt: '无尺寸',
      imageUrl: 'https://cdn.example.com/g2.png',
      size: null,
      createdAt: 'bad-date',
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

vi.mock('@ihui/api-client', () => ({
  getImageHistory: () => Promise.resolve({ success: true, data: { list: mocks.items } }),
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

describe('图生图历史 × HistoryScreen 装配', () => {
  it('渲染体交给共享屏', () => {
    const { getByTestId } = render(React.createElement(ImageGenHistoryPage))
    expect(getByTestId('history-screen')).toBeTruthy()
  })

  it('生成图进 thumbnail、尺寸进 meta、类型标 image', () => {
    render(React.createElement(ImageGenHistoryPage))
    const items = lastProps().items
    expect(items[0]!.thumbnail).toBe('https://cdn.example.com/g1.png')
    expect(items[0]!.meta).toBe('1024x1024')
    expect(items[0]!.targetType).toBe('image')
    expect(items[1]!.meta).toBeUndefined()
    expect(items[1]!.visitedAt).toBe('-')
  })

  it('返回键回 /image-gen', () => {
    render(React.createElement(ImageGenHistoryPage))
    lastProps().onBack()
    expect(mocks.push).toHaveBeenCalledWith('/image-gen')
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
