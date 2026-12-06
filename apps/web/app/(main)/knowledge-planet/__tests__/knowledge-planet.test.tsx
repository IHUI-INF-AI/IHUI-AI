// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 知识星球 × 共享屏装配钉桩(2026-12-06)。
 *
 * 钉三件事:
 *  ① 页面确实把渲染交给 `@ihui/rn-app/pilot` 的 KnowledgePlanetScreen(反向判据:改回自绘即 captured 为 null);
 *  ② 取数契约的字段映射正确 —— `publishedAt`(ISO 串)→ `createdAt`(毫秒数)、
 *     `coverImage` → `cover`、`summary: null` → `undefined`,这三处是 Web 后端字段与
 *     共享屏字段的唯一差异点,映射错了手机端与桌面端看到的日期/封面就会不一致;
 *  ③ 点击与重试真的接到路由和数据层。
 *
 * 共享屏本体桩掉:RNW 渲染不在单测范围(与 legal / security-audit 同一做法)。
 */
import { describe, it, expect, vi, beforeEach } from 'vitest'
import React from 'react'
import { render, act } from '@testing-library/react'

import KnowledgePlanetPage from '../page'

interface CapturedProps {
  t: (key: string) => string
  items: Array<{ id: string; title: string; cover?: string; summary?: string; createdAt: number }>
  planet: { name: string; memberCount: number; description: string } | null
  loading: boolean
  refreshing: boolean
  error: string
  onRefresh: () => void
  onItemClick: (id: string) => void
  onBack: () => void
  onRetry?: () => void
  colorScheme?: string
}

const mocks = vi.hoisted(() => ({
  captured: null as CapturedProps | null,
  push: vi.fn(),
  back: vi.fn(),
  refetch: vi.fn(),
  isError: false,
  isLoading: false,
  info: { name: '智汇星球', memberCount: 42, description: 'AI 学习社区' } as
    { name: string; memberCount: number; description: string } | undefined,
  news: {
    list: [
      {
        id: 'n1',
        title: '第一篇',
        summary: '摘要一',
        coverImage: 'https://cdn.example.com/a.png',
        publishedAt: '2026-12-01T08:00:00.000Z',
      },
      { id: 'n2', title: '第二篇', summary: null, coverImage: null, publishedAt: null },
    ],
    total: 2,
  } as { list: Array<Record<string, unknown>>; total: number } | undefined,
}))

vi.mock('next-intl', () => ({
  useTranslations: (ns?: string) => (key: string) => (ns ? `${ns}.${key}` : key),
}))

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: mocks.push, back: mocks.back }),
}))

vi.mock('@/hooks/use-theme', () => ({
  useTheme: () => ({ resolvedTheme: 'dark' }),
}))

vi.mock('@tanstack/react-query', () => ({
  useQuery: (opts: { queryKey: string[] }) => {
    const isInfo = opts.queryKey[1] === 'info'
    return {
      data: isInfo ? mocks.info : mocks.news,
      isLoading: mocks.isLoading,
      isError: mocks.isError,
      isFetching: false,
      refetch: mocks.refetch,
    }
  },
}))

vi.mock('@ihui/rn-app/pilot', () => ({
  KnowledgePlanetScreen: (props: CapturedProps) => {
    mocks.captured = props
    return React.createElement('div', { 'data-testid': 'knowledge-planet' })
  },
}))

function lastProps(): CapturedProps {
  if (!mocks.captured) throw new Error('页面没有渲染 KnowledgePlanetScreen —— 共享屏被绕开了')
  return mocks.captured
}

beforeEach(() => {
  mocks.captured = null
  mocks.isError = false
  mocks.isLoading = false
  mocks.push.mockClear()
  mocks.back.mockClear()
  mocks.refetch.mockClear()
})

describe('知识星球 × KnowledgePlanetScreen 装配', () => {
  it('字段映射:publishedAt→createdAt 毫秒、coverImage→cover、summary null→undefined', () => {
    render(React.createElement(KnowledgePlanetPage))
    const props = lastProps()

    expect(props.items).toHaveLength(2)
    expect(props.items[0]).toEqual({
      id: 'n1',
      title: '第一篇',
      cover: 'https://cdn.example.com/a.png',
      summary: '摘要一',
      createdAt: Date.parse('2026-12-01T08:00:00.000Z'),
    })
<<<<<<< 1911bbb5b771de8065210d5954c9809370a69e27
    expect(props.items[1]!.cover).toBeUndefined()
    expect(props.items[1]!.summary).toBeUndefined()
    expect(Number.isFinite(props.items[1]!.createdAt)).toBe(true)
=======
    const second = props.items[1]!
    expect(second.cover).toBeUndefined()
    expect(second.summary).toBeUndefined()
    expect(Number.isFinite(second.createdAt)).toBe(true)
>>>>>>> origin/main
    expect(props.planet).toEqual(mocks.info)
    expect(props.colorScheme).toBe('dark')
    expect(props.error).toBe('')
  })

  it('点击资讯走 /news/:id,返回走浏览器历史,重试接 refetch', () => {
    render(React.createElement(KnowledgePlanetPage))
    const props = lastProps()

    act(() => props.onItemClick('n1'))
    expect(mocks.push).toHaveBeenCalledWith('/news/n1')

    act(() => props.onBack())
    expect(mocks.back).toHaveBeenCalled()

    act(() => props.onRetry?.())
    expect(mocks.refetch).toHaveBeenCalled()
  })

  it('错误态:error 取 knowledgePlanet.loadFailed 词条', () => {
    mocks.isError = true
    render(React.createElement(KnowledgePlanetPage))
    expect(lastProps().error).toBe('knowledgePlanet.loadFailed')
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
