// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 会员帮助中心 × 共享屏装配钉桩(2026-12-06)。
 *
 * 钉三件事:
 *  ① 渲染体交给 `@ihui/rn-app/pilot` 的 HelpScreen(改回自绘卡片即 captured 为 null);
 *  ② 摘要/分类·日期标签走新槽位 showSummary + metaOf,搜索词受控在承载器;
 *  ③ 点条目跳 /help/<slug>,客服按钮给的是 mailto 出口(不留在端内死链)。
 */
import { describe, it, expect, vi, beforeEach } from 'vitest'
import React from 'react'
import { render } from '@testing-library/react'

import MemberHelpPage from '../page'

interface CapturedProps {
  items: Array<{
    id: string
    question: string
    summary?: string
    category?: string
    updatedAt?: string
  }>
  subtitle?: string
  showSummary?: boolean
  metaOf?: (item: { category?: string; updatedAt?: string }) => string | undefined
  footerText?: string
  onPressFooter?: () => void
  onOpenArticle?: (slug: string) => void
  searchValue?: string
  onSearchChange?: (v: string) => void
}

const mocks = vi.hoisted(() => ({
  captured: null as CapturedProps | null,
  push: vi.fn(),
  items: [
    {
      id: 'a1',
      slug: 'getting-started',
      title: '如何开始',
      content: '正文一',
      summary: '三分钟上手',
      category: '入门',
      updatedAt: '2026-12-01T00:00:00.000Z',
    },
    {
      id: 'a2',
      slug: 'billing',
      title: '账单问题',
      content: '正文二',
      summary: null,
      category: null,
      updatedAt: null,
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
vi.mock('@/hooks/use-toast', () => ({ useToast: () => ({ success: vi.fn(), error: vi.fn() }) }))
vi.mock('@/components/ai/ai-assist', () => ({
  AiAlert: () => React.createElement('div', { 'data-testid': 'ai-alert' }),
}))

vi.mock('@ihui/api-client', () => ({
  listHelpArticles: () => Promise.resolve({ success: true, data: { list: mocks.items } }),
}))

vi.mock('@tanstack/react-query', () => ({
  useQuery: () => ({ data: mocks.items, isLoading: false, error: null, refetch: vi.fn() }),
}))

vi.mock('@ihui/rn-app/pilot', () => ({
  HelpScreen: (props: CapturedProps) => {
    mocks.captured = props
    return React.createElement('div', { 'data-testid': 'help-screen' })
  },
}))

function lastProps(): CapturedProps {
  if (!mocks.captured) throw new Error('页面没有渲染 HelpScreen —— 共享屏被绕开了')
  return mocks.captured
}

beforeEach(() => {
  mocks.captured = null
  mocks.push.mockClear()
})

describe('会员帮助中心 × HelpScreen 装配', () => {
  it('渲染体交给共享屏,并开启摘要槽', () => {
    const { getByTestId } = render(React.createElement(MemberHelpPage))
    expect(getByTestId('help-screen')).toBeTruthy()
    expect(lastProps().showSummary).toBe(true)
  })

  it('分类与日期拼进 meta,空值不出标签', () => {
    render(React.createElement(MemberHelpPage))
    const props = lastProps()
    expect(props.items[0]!.question).toBe('如何开始')
    expect(props.items[0]!.summary).toBe('三分钟上手')
    const meta1 = props.metaOf!(props.items[0]!)
    expect(meta1).toContain('入门')
    expect(meta1).not.toContain('T00:00')
    expect(props.metaOf!(props.items[1]!)).toBeUndefined()
  })

  it('点条目跳详情、客服按钮有出口', () => {
    render(React.createElement(MemberHelpPage))
    const props = lastProps()
    props.onOpenArticle!('billing')
    expect(mocks.push).toHaveBeenCalledWith('/help/billing')
    expect(props.footerText).toBe('联系客服')
    expect(props.onPressFooter).toBeTypeOf('function')
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
