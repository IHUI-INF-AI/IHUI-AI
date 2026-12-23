// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import type * as ReactQuery from '@tanstack/react-query'

const mocks = vi.hoisted(() => ({
  push: vi.fn(),
  isAuthenticated: false,
  getAsks: vi.fn(),
}))

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: mocks.push }),
  usePathname: () => '/community',
  useSearchParams: () => new URLSearchParams(),
}))

vi.mock('next/image', () => ({
  default: function MockImage({ src, alt }: { src?: string; alt?: string }) {
    return <img src={typeof src === 'string' ? src : ''} alt={alt ?? ''} />
  },
}))

vi.mock('sonner', () => ({ toast: { info: vi.fn() } }))

vi.mock('next-intl', () => ({
  useTranslations: (ns: string) => (k: string) => `${ns}.${k}`,
  useLocale: () => 'zh-CN',
}))

vi.mock('@/hooks/use-auth', () => ({
  useAuth: () => ({ isAuthenticated: mocks.isAuthenticated }),
}))

vi.mock('@/hooks/use-agent', () => ({
  useAgent: () => ({ agents: [], loading: false, fetchAgents: vi.fn(async () => undefined) }),
}))

vi.mock('@/lib/api', () => ({ apiOrThrow: vi.fn(async () => ({ list: [] })) }))
vi.mock('@/lib/media-proxy', () => ({ toMediaImageUrl: (s: string) => s }))
vi.mock('@/lib/login-dialog-trigger', () => ({ openLoginDialogOnce: vi.fn() }))

vi.mock('@ihui/api-client', () => ({
  getAsks: (...args: unknown[]) => mocks.getAsks(...args),
}))

vi.mock('../../agents/AgentGrid', () => ({
  AgentGrid: ({ agents }: { agents: Array<{ name: string }> }) => (
    <div data-testid="agent-grid">{agents.map((a) => a.name).join(',')}</div>
  ),
}))

vi.mock('../../agents/helpers', () => ({
  fetchCategories: vi.fn(async () => ({ list: [] })),
  fetchAgents: vi.fn(async () => ({ list: [] })),
}))

vi.mock('@tanstack/react-query', async () => {
  const actual = await vi.importActual<typeof ReactQuery>('@tanstack/react-query')
  return {
    ...actual,
    useQuery: ({ queryKey }: { queryKey: unknown[] }) => {
      const kind = String(queryKey[1])
      if (kind === 'categories')
        return {
          data: { list: [{ categoryId: 'c1', name: '分类一', icon: null }] },
          isLoading: false,
          error: null,
        }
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
          error: null,
        }
      if (kind === 'banners')
        return {
          data: [
            {
              id: 'b1',
              title: '横幅一',
              image: 'https://x/1.png',
              linkUrl: '/recharge',
            },
          ],
          isLoading: false,
          error: null,
        }
      if (kind === 'recent')
        return {
          data: [{ agentId: 'a2', name: '最近一', avatar: null }],
          isLoading: false,
          error: null,
        }
      if (kind === 'circles-preview')
        return {
          data: {
            list: [
              {
                id: 'ci1',
                name: '热圈一',
                memberCount: 3,
                postCount: 5,
                isJoined: false,
              },
            ],
            total: 1,
            page: 1,
            pageSize: 4,
          },
          isLoading: false,
          error: null,
        }
      if (kind === 'asks-preview')
        return {
          data: {
            list: [
              {
                id: 'q1',
                title: '问题一',
                content: '问题正文内容',
                answerCount: 2,
                viewCount: 10,
                createdAt: '2026-12-01T00:00:00Z',
                isResolved: false,
                tags: null,
              },
            ],
            total: 1,
            page: 1,
            pageSize: 5,
          },
          isLoading: false,
          error: null,
        }
      return { data: undefined, isLoading: false, error: null }
    },
  }
})

import CommunityPageClient from '../PageClient'

describe('社区首页（Web 原生版）', () => {
  beforeEach(() => {
    mocks.push.mockReset()
    mocks.isAuthenticated = false
    mocks.getAsks.mockReset()
    mocks.getAsks.mockResolvedValue({
      success: true,
      data: { list: [], total: 0, page: 1, pageSize: 5 },
    })
  })

  afterEach(() => {
    cleanup()
  })

  it('渲染三个频道入口、发布入口与热门圈子预览', async () => {
    render(<CommunityPageClient />)
    await waitFor(() => expect(screen.getByText('热圈一')).toBeTruthy())

    expect(screen.getByText('community.entryPlaza').closest('a')?.getAttribute('href')).toBe(
      '/community/plaza',
    )
    expect(screen.getByText('community.entryAsks').closest('a')?.getAttribute('href')).toBe(
      '/community/asks',
    )
    expect(screen.getByText('community.entryCircles').closest('a')?.getAttribute('href')).toBe(
      '/community/circles',
    )
    // 发布入口指向真实存在的发帖页，不再是已下线的旧路径
    expect(screen.getByText('plaza.publish').closest('a')?.getAttribute('href')).toBe(
      '/community/plaza/new',
    )
    expect(screen.getByText('热圈一').closest('a')?.getAttribute('href')).toBe(
      '/community/circles/ci1',
    )
    // 社区动态分区与横幅（历史 /recharge 归一为真实充值入口）
    expect(screen.getByText('community.dynamics')).toBeTruthy()
    expect(screen.getByText('横幅一').closest('a')?.getAttribute('href')).toBe(
      '/purchase?tab=topup',
    )
  })

  it('游客看到问答登录引导，不展示提问列表', async () => {
    render(<CommunityPageClient />)
    await waitFor(() => expect(screen.getByText('热圈一')).toBeTruthy())
    expect(screen.getByText('community.asksLoginTitle')).toBeTruthy()
    expect(screen.queryByText('问题一')).toBeNull()
    expect(mocks.getAsks).not.toHaveBeenCalled()
  })

  it('登录后展示最新提问，分类点击是开关语义，推荐智能体走网格', async () => {
    mocks.isAuthenticated = true
    render(<CommunityPageClient />)
    await waitFor(() => expect(screen.getByText('问题一')).toBeTruthy())
    expect(screen.getByText('问题一').closest('a')?.getAttribute('href')).toBe(
      '/community/asks/q1',
    )
    expect(screen.getByTestId('agent-grid').textContent).toBe('智能体一')

    const cat = screen.getByRole('button', { name: '分类一' })
    expect(cat.getAttribute('aria-pressed')).toBe('false')
    fireEvent.click(cat)
    expect(cat.getAttribute('aria-pressed')).toBe('true')
    fireEvent.click(cat)
    expect(cat.getAttribute('aria-pressed')).toBe('false')
  })
})

