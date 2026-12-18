// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 搜索历史 × 共享屏装配钉桩(2026-12-06)。
 *
 * 钉三件事:
 *  ① 渲染体交给 `@ihui/rn-app/pilot` 的 HistoryScreen(改回自绘即 captured 为 null);
 *  ② 时间先格式化、条数进 meta、类型标 search —— 共享屏只排版不解析业务字段;
 *  ③ 单条删除与清空分别接 DELETE /api/search/history/:id 与 DELETE /api/search/history。
 */
import { describe, it, expect, vi, beforeEach } from 'vitest'
import React from 'react'
import { render, act } from '@testing-library/react'

import SearchHistoryPage from '../page'

interface CapturedProps {
  t: (key: string) => string
  items: Array<{
    id: string
    targetType: string
    title: string | null
    visitedAt: string
    meta?: string
    thumbnail?: string | null
  }>
  loading: boolean
  error: string
  onRefresh: () => void
  onPressItem: (item: { targetId: string; title: string | null }) => void
  onBack: () => void
  onClear?: () => void
  onDeleteItem?: (item: { id: string }) => void
  emptyTitle?: string
  subtitle?: string
  askAiLabel?: string
  onAskAi?: () => void
}

const mocks = vi.hoisted(() => ({
  captured: null as CapturedProps | null,
  push: vi.fn(),
  calls: [] as string[],
  openPanel: vi.fn(),
  items: [
    { id: 's1', query: '跨端共享屏', resultsCount: 12, createdAt: '2026-12-01T08:30:00.000Z' },
    { id: 's2', query: '坏时间', resultsCount: 3, createdAt: 'not-a-date' },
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
vi.mock('@/stores/ai-panel', () => ({ useAiPanelStore: (sel: (s: { openPanel: () => void }) => unknown) => sel({ openPanel: mocks.openPanel }) }))
vi.mock('@/components/common', () => ({ AuthGatePrompt: () => React.createElement('div') }))
vi.mock('@/components/ai/ai-assist', () => ({
  AiAlert: () => React.createElement('div', { 'data-testid': 'ai-alert' }),
}))

vi.mock('@/lib/api', () => ({
  fetchApi: vi.fn((url: string, init?: { method?: string }) => {
    mocks.calls.push(`${init?.method ?? 'GET'} ${url}`)
    return Promise.resolve({ success: true, data: { list: mocks.items } })
  }),
}))

vi.mock('@tanstack/react-query', () => ({
  useQuery: () => ({ data: mocks.items, isLoading: false, error: null, refetch: vi.fn() }),
  useMutation: (opts: { mutationFn: (arg: string) => Promise<unknown> }) => ({
    mutate: (arg: string) => {
      void opts.mutationFn(arg)
    },
    isPending: false,
    variables: undefined,
  }),
  useQueryClient: () => ({ invalidateQueries: vi.fn() }),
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
  mocks.openPanel.mockClear()
  mocks.calls.length = 0
})

describe('搜索历史 × HistoryScreen 装配', () => {
  it('渲染体交给共享屏,不是自绘列表', () => {
    const { getByTestId } = render(React.createElement(SearchHistoryPage))
    expect(getByTestId('history-screen')).toBeTruthy()
    lastProps()
  })

  it('时间先格式化、条数进 meta、类型标 search', () => {
    render(React.createElement(SearchHistoryPage))
    const items = lastProps().items
    expect(items[0]!.visitedAt).not.toContain('T08:30')
    // 词条在本用例里被 mock 成 key 原样返回;这里钉的是"承载器把 resultCount 当 meta 传了"
    expect(items[0]!.meta).toBe('resultCount')
    expect(items[0]!.targetType).toBe('search')
    expect(items[1]!.visitedAt).toBe('not-a-date')
  })

  it('单条删除与清空分别打到 DELETE 端点', async () => {
    render(React.createElement(SearchHistoryPage))
    const props = lastProps()
    await act(async () => {
      props.onDeleteItem!({ id: 's1' })
    })
    await act(async () => {
      props.onClear!()
    })
    expect(mocks.calls).toContain('DELETE /api/search/history/s1')
    expect(mocks.calls).toContain('DELETE /api/search/history')
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
