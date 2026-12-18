// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, expect, it, vi, beforeEach } from 'vitest'
import { render, waitFor } from '@testing-library/react'

const captured: { props?: Record<string, unknown> } = {}

vi.mock('@ihui/rn-app/pilot', () => ({
  SupportScreen: (props: Record<string, unknown>) => {
    captured.props = props
    return <div data-testid="support-screen">screen</div>
  },
}))

const api = vi.fn()
vi.mock('@/lib/api', () => ({ apiOrThrow: (...a: unknown[]) => api(...a) }))
vi.mock('next/navigation', () => ({ useRouter: () => ({ back: vi.fn(), push: vi.fn() }) }))
vi.mock('@/hooks/use-theme', () => ({ useTheme: () => ({ resolvedTheme: 'light' }) }))
vi.mock('next-intl', () => ({ useTranslations: () => (k: string) => k }))

const refetch = vi.fn(async () => undefined)
vi.mock('@tanstack/react-query', async () => {
  // 用 Record 承接真实模块:避免 `typeof import()` 类型注解(consistent-type-imports 门禁)
  const actual = await vi.importActual<Record<string, unknown>>('@tanstack/react-query')
  return {
    ...actual,
    useQuery: ({ queryKey }: { queryKey: unknown[] }) => {
      const kind = String(queryKey[0])
      if (kind === 'cs-tickets')
        return {
          data: {
            list: [
              {
                id: 't1',
                ticketNo: 'CS-1',
                categoryId: null,
                title: '测试工单',
                description: '描述',
                status: 'pending',
                priority: 'medium',
                source: 'web',
                resolvedAt: null,
                closedAt: null,
                createdAt: '2026-12-08T00:00:00.000Z',
                updatedAt: '2026-12-08T00:00:00.000Z',
              },
            ],
            total: 1,
          },
          isLoading: false,
          error: null,
          refetch,
        }
      if (kind === 'cs-categories')
        return {
          data: { list: [{ id: 'c1', name: '分类一', slug: 'one' }] },
          isLoading: false,
          error: null,
          refetch,
        }
      return { data: undefined, isLoading: false, error: null, refetch }
    },
  }
})

import SupportPage from '../page'

describe('客服中心（共享屏承载器）', () => {
  beforeEach(() => {
    captured.props = undefined
    api.mockReset()
    refetch.mockClear()
  })

  it('工单与分类按屏的契约传下去', async () => {
    render(<SupportPage />)
    await waitFor(() => expect(captured.props).toBeDefined())

    const props = captured.props as {
      tickets: Array<{ id: string; title: string }>
      categories: Array<{ id: string; name: string }>
      loading: boolean
    }
    expect(props.tickets).toHaveLength(1)
    expect(props.tickets[0]).toMatchObject({ id: 't1', title: '测试工单' })
    expect(props.categories).toEqual([{ id: 'c1', name: '分类一', slug: 'one' }])
    expect(props.loading).toBe(false)
  })

  it('创建成功后刷新并返回 true，失败返回 false；详情失败返回 null', async () => {
    render(<SupportPage />)
    await waitFor(() => expect(captured.props).toBeDefined())
    const props = captured.props as {
      onCreate: (i: {
        title: string
        description: string
        categoryId: string | null
        priority: 'low' | 'medium' | 'high' | 'urgent'
      }) => Promise<boolean>
      onOpenDetail: (id: string) => Promise<unknown>
    }

    api.mockResolvedValueOnce({ ticket: { id: 't2' } })
    const ok = await props.onCreate({
      title: ' 新工单 ',
      description: ' 描述 ',
      categoryId: null,
      priority: 'high',
    })
    expect(ok).toBe(true)
    expect(refetch).toHaveBeenCalled()
    const [url, init] = api.mock.calls[0] as [string, { method: string; body: string }]
    expect(url).toBe('/api/customer-service/tickets')
    expect(init.method).toBe('POST')
    expect(JSON.parse(init.body)).toEqual({
      title: '新工单',
      description: '描述',
      categoryId: null,
      priority: 'high',
    })

    api.mockRejectedValueOnce(new Error('boom'))
    const bad = await props.onCreate({
      title: 'x',
      description: 'y',
      categoryId: null,
      priority: 'low',
    })
    expect(bad).toBe(false)

    api.mockRejectedValueOnce(new Error('nope'))
    expect(await props.onOpenDetail('t1')).toBeNull()
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
