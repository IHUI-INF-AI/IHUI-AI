// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import * as React from 'react'
import { describe, expect, it, vi, beforeEach } from 'vitest'
import { render, waitFor } from '@testing-library/react'
import type * as ReactQuery from '@tanstack/react-query'

const captured: { props?: Record<string, unknown> } = {}

vi.mock('@ihui/rn-app/pilot', () => ({
  CommunityHomeScreen: (props: Record<string, unknown>) => {
    captured.props = props
    return <div data-testid="community-screen">screen</div>
  },
}))

const fetchCategories = vi.fn()
const fetchAgents = vi.fn()

vi.mock('../../agents/helpers', () => ({
  fetchCategories: (...a: unknown[]) => fetchCategories(...a),
  fetchAgents: (...a: unknown[]) => fetchAgents(...a),
}))

vi.mock('@/hooks/use-agent', () => ({
  useAgent: () => ({ agents: [], fetchAgents: vi.fn(async () => undefined) }),
}))

vi.mock('@/lib/api', () => ({ apiOrThrow: vi.fn(async () => ({ list: [] })) }))
vi.mock('@/lib/media-proxy', () => ({ toMediaImageUrl: (s: string) => s }))
vi.mock('@/hooks/use-theme', () => ({ useTheme: () => ({ resolvedTheme: 'light' }) }))

const push = vi.fn()
vi.mock('next/navigation', () => ({ useRouter: () => ({ push }) }))
vi.mock('sonner', () => ({ toast: { info: vi.fn() } }))
vi.mock('next-intl', () => ({ useTranslations: () => (k: string) => k }))

vi.mock('@tanstack/react-query', async () => {
  const actual = await vi.importActual<typeof ReactQuery>('@tanstack/react-query')
  return {
    ...actual,
    useQuery: ({ queryKey }: { queryKey: unknown[] }) => {
      const kind = String(queryKey[1])
      if (kind === 'categories')
        return { data: { list: [{ categoryId: 'c1', name: '分类一', icon: null }] }, isLoading: false }
      if (kind === 'agents')
        return {
          data: {
            list: [
              {
                agentId: 'a1',
                name: '智能体一',
                description: null,
                avatar: null,
                cover: null,
                price: 0,
                isFree: true,
                isVipExclusive: null,
              },
            ],
          },
          isLoading: false,
        }
      if (kind === 'banners')
        return {
          data: [
            { id: 'b1', title: '横幅一', image: 'https://x/1.png', linkUrl: '/recharge' },
          ],
          isLoading: false,
        }
      if (kind === 'recent')
        return { data: [{ agentId: 'a2', name: '最近一', avatar: null }], isLoading: false }
      return { data: undefined, isLoading: false }
    },
  }
})

import CommunityPageClient from '../PageClient'

describe('社区首页（共享屏承载器）', () => {
  beforeEach(() => {
    captured.props = undefined
    push.mockReset()
    fetchCategories.mockReset()
    fetchAgents.mockReset()
  })

  it('把横幅、分类、推荐按屏的契约映射后传下去', async () => {
    render(<CommunityPageClient />)
    await waitFor(() => expect(captured.props).toBeDefined())

    await waitFor(() => {
      const p = captured.props as { banners: unknown[] }
      expect(p.banners).toHaveLength(1)
    })

    const props = captured.props as {
      banners: Array<{ id: string; title?: string }>
      categories: Array<{ id: string; name: string }>
      recommended: Array<{ id: string; name: string }>
      recent: Array<{ id: string; name: string }>
    }
    expect(props.banners[0]).toMatchObject({ id: 'b1', title: '横幅一' })
    expect(props.categories).toEqual([{ id: 'c1', name: '分类一', icon: undefined }])
    expect(props.recommended[0]).toMatchObject({ id: 'a1', name: '智能体一' })
    expect(props.recent[0]).toMatchObject({ id: 'a2', name: '最近一' })
  })

  it('分类点击是开关语义，横幅走历史路径归一后的跳转', async () => {
    render(<CommunityPageClient />)
    await waitFor(() => expect(captured.props).toBeDefined())

    const props = captured.props as {
      onPressCategory: (c: { id: string; name: string }) => void
      onPressBanner: (b: { id: string }) => void
      onPressMoreMyAgents: () => void
    }

    props.onPressCategory({ id: 'c1', name: '分类一' })
    await waitFor(() =>
      expect((captured.props as { activeCategoryId?: string }).activeCategoryId).toBe('c1'),
    )

    ;(captured.props as { onPressCategory: (c: { id: string; name: string }) => void }).onPressCategory(
      { id: 'c1', name: '分类一' },
    )
    await waitFor(() =>
      expect((captured.props as { activeCategoryId?: string }).activeCategoryId).toBeUndefined(),
    )

    ;(captured.props as { onPressBanner: (b: { id: string }) => void }).onPressBanner({ id: 'b1' })
    expect(push).toHaveBeenCalledWith('/wallet/recharge')

    ;(captured.props as { onPressMoreMyAgents: () => void }).onPressMoreMyAgents()
    expect(push).toHaveBeenCalledWith('/agents/my')
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
