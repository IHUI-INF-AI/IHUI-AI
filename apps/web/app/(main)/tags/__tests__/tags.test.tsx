// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 标签广场 × 共享屏装配钉桩(2026-12-06)。
 *
 * 钉三件事:
 *  ① 渲染体交给 `@ihui/rn-app/pilot` 的 TagsScreen,标签数据原样传入;
 *  ② 词条归属分裂由 labels 覆盖槽解决 —— 六个键全部注入,usageCount 是带参函数而非成品串;
 *  ③ 点标签跳 /tags/:slug,重试真调 refetch。
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import React from 'react'
import { render, act, cleanup } from '@testing-library/react'

import TagsPage from '../page'

interface CapturedProps {
  t: (key: string) => string
  tags?: { id: string; slug: string; name: string; usageCount: number }[]
  loading?: boolean
  error?: string | null
  onTagPress: (slug: string) => void
  onRefresh?: () => void
  onBack: () => void
  colorScheme?: 'light' | 'dark'
  labels?: {
    title?: string
    subtitle?: string
    empty?: string
    popular?: string
    refresh?: string
    usageCount?: (count: number) => string
  }
}

const mocks = vi.hoisted(() => ({
  captured: null as CapturedProps | null,
  pushes: [] as string[],
  refetches: 0,
  errored: false,
}))

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string) => key,
}))

vi.mock('next/navigation', () => ({
  useRouter: () => ({
    push: (p: string) => mocks.pushes.push(p),
    back: vi.fn(),
  }),
}))

vi.mock('@/hooks/use-theme', () => ({ useTheme: () => ({ resolvedTheme: 'light' }) }))

vi.mock('@/lib/api', () => ({
  apiOrThrow: () =>
    Promise.resolve({
      tags: [
        { id: 't1', slug: 'ai', name: 'AI', usageCount: 42 },
        { id: 't2', slug: 'rag', name: 'RAG', usageCount: 7 },
      ],
    }),
}))

vi.mock('@tanstack/react-query', () => ({
  useQuery: () => ({
    data: [
      { id: 't1', slug: 'ai', name: 'AI', usageCount: 42 },
      { id: 't2', slug: 'rag', name: 'RAG', usageCount: 7 },
    ],
    isLoading: false,
    error: mocks.errored ? new Error('boom') : null,
    refetch: () => {
      mocks.refetches += 1
    },
  }),
}))

vi.mock('@ihui/rn-app/pilot', () => ({
  TagsScreen: (props: CapturedProps) => {
    mocks.captured = props
    return React.createElement('div', { 'data-testid': 'tags-screen' })
  },
}))

function lastProps(): CapturedProps {
  if (!mocks.captured) throw new Error('页面没有渲染 TagsScreen —— 共享屏被绕开了')
  return mocks.captured
}

afterEach(cleanup)

beforeEach(() => {
  mocks.captured = null
  mocks.pushes.length = 0
  mocks.refetches = 0
  mocks.errored = false
})

describe('标签广场 × TagsScreen 装配', () => {
  it('渲染体交给共享屏,标签数据原样传入', () => {
    const { getByTestId } = render(React.createElement(TagsPage))
    expect(getByTestId('tags-screen')).toBeTruthy()
    const props = lastProps()
    expect(props.tags?.map((x) => x.slug)).toEqual(['ai', 'rag'])
    expect(props.loading).toBe(false)
    expect(props.colorScheme).toBe('light')
  })

  it('六个词条槽全部注入,usageCount 是带参函数', () => {
    render(React.createElement(TagsPage))
    const labels = lastProps().labels
    expect(labels?.title).toBe('title')
    expect(labels?.subtitle).toBe('subtitle')
    expect(labels?.empty).toBe('empty')
    expect(labels?.popular).toBe('popular')
    expect(labels?.refresh).toBe('retry')
    expect(typeof labels?.usageCount).toBe('function')
    expect(labels?.usageCount?.(42)).toBe('usageCount')
  })

  it('点标签跳详情,重试真调 refetch,错误原文透传', async () => {
    render(React.createElement(TagsPage))
    await act(async () => {
      lastProps().onTagPress('ai')
    })
    expect(mocks.pushes).toEqual(['/tags/ai'])

    act(() => {
      lastProps().onRefresh?.()
    })
    expect(mocks.refetches).toBe(1)

    cleanup()
    mocks.errored = true
    render(React.createElement(TagsPage))
    expect(lastProps().error).toBe('boom')
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
