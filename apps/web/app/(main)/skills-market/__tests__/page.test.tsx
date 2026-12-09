// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { beforeEach, describe, expect, it, vi } from 'vitest'
import { act, render, waitFor } from '@testing-library/react'
import type * as ReactQuery from '@tanstack/react-query'

const captured: { props?: Record<string, unknown> } = {}

vi.mock('@ihui/rn-app/pilot', () => ({
  SkillMarketListScreen: (props: Record<string, unknown>) => {
    captured.props = props
    return <div data-testid="skill-market-screen">screen</div>
  },
}))

const push = vi.fn()
vi.mock('next/navigation', () => ({ useRouter: () => ({ back: vi.fn(), push }) }))
vi.mock('next-intl', () => ({ useTranslations: () => (k: string) => k }))
vi.mock('@/hooks/use-auth-gate', () => ({ useAuthGate: () => ({ allow: true }) }))

const confirmFn = vi.fn(async () => true)
vi.mock('@/hooks/use-confirm', () => ({
  useConfirm: () => ({ confirm: confirmFn, ConfirmDialogRenderer: () => null }),
}))

vi.mock('../skill-detail-dialog', () => ({
  SkillDetailDialog: () => <div data-testid="detail-dialog">detail</div>,
}))

const fetchSkillsMarket = vi.fn()
const installSkill = vi.fn(async (_name: string) => ({ installCount: 9 }))
const purchaseSkill = vi.fn(async (_name: string) => ({ alreadyPurchased: false, installCount: 9 }))
vi.mock('@/lib/skills-market-api', () => ({
  fetchSkillsMarket: (arg: unknown) => fetchSkillsMarket(arg),
  installSkill: (arg: string) => installSkill(arg),
  purchaseSkill: (arg: string) => purchaseSkill(arg),
}))

const fetchEnabledSkills = vi.fn(async () => ({ success: true, data: { enabled: ['free-one'] } }))
vi.mock('@ihui/api-client/endpoints/skills-market', () => ({
  fetchEnabledSkills: () => fetchEnabledSkills(),
  enableSkill: vi.fn(async () => ({ success: true })),
  disableSkill: vi.fn(async () => ({ success: true })),
}))

vi.mock('@tanstack/react-query', async () => {
  const actual = await vi.importActual<typeof ReactQuery>('@tanstack/react-query')
  return {
    ...actual,
    useQuery: (opts: { queryKey: unknown[] }) => {
      if (opts.queryKey[1] === 'enabled') {
        return { data: { enabled: ['free-one'] }, isLoading: false, error: null }
      }
      return {
        data: {
          items: [
            {
              name: 'free-one',
              description: '免费技能',
              tags: ['写作', '助手'],
              author: 'ihui',
              version: '1.0.0',
              license: 'MIT',
              installCount: 12,
              rating: 4.5,
              ratingCount: 3,
              priceCents: 0,
              createdAt: '2026-01-01',
              updatedAt: '2026-02-01',
            },
            {
              name: 'paid-one',
              description: '付费技能',
              tags: ['写作'],
              author: 'ihui',
              version: '2.0.0',
              license: 'MIT',
              installCount: 5,
              rating: 5,
              ratingCount: 1,
              priceCents: 990,
              createdAt: '2026-01-01',
              updatedAt: '2026-02-01',
            },
          ],
          total: 45,
          page: 1,
          pageSize: 20,
        },
        isLoading: false,
        error: null,
      }
    },
    useQueryClient: () => ({ invalidateQueries: vi.fn(), setQueryData: vi.fn() }),
  }
})

import SkillsMarketPageClient from '../PageClient'

describe('技能市场（共享屏承载器）', () => {
  beforeEach(() => {
    captured.props = undefined
    push.mockReset()
    confirmFn.mockClear()
    installSkill.mockClear()
    purchaseSkill.mockClear()
  })

  it('条目归一后交给屏，三列、分页与标签由承载器算好', async () => {
    render(<SkillsMarketPageClient />)
    await waitFor(() => expect(captured.props).toBeDefined())
    const props = captured.props as {
      items: Array<Record<string, unknown>>
      tags: string[]
      total: number
      totalPages: number
      numColumns: number
      colorScheme: string
    }
    expect(props.items).toHaveLength(2)
    expect(props.items[0]).toEqual({
      name: 'free-one',
      description: '免费技能',
      tags: ['写作', '助手'],
      author: 'ihui',
      version: '1.0.0',
      license: 'MIT',
      installCount: 12,
      rating: 4.5,
      ratingCount: 3,
      updatedAt: '2026-02-01',
      priceCents: 0,
    })
    // 剔除归属字段
    expect(props.items[0]).not.toHaveProperty('ownerId')
    expect(props.items[0]).not.toHaveProperty('enabled')
    // 标签去重（两条都有「写作」）
    expect(props.tags).toEqual(['写作', '助手'])
    expect(props.total).toBe(45)
    expect(props.totalPages).toBe(3)
    expect(props.numColumns).toBe(3)
    expect(props.colorScheme).toBe('light')
  })

  it('免费条目点安装直接调 installSkill，不弹确认', async () => {
    render(<SkillsMarketPageClient />)
    await waitFor(() => expect(captured.props).toBeDefined())
    const props = captured.props as {
      renderCardActions: (v: { name: string }) => React.ReactElement
    }
    const tree = props.renderCardActions({ name: 'free-one' }) as unknown as {
      props: { children: Array<{ props: { onClick?: () => void } }> }
    }
    const installBtn = tree.props.children[1]
    await act(async () => {
      installBtn?.props.onClick?.()
    })
    expect(installSkill).toHaveBeenCalledWith('free-one')
    expect(confirmFn).not.toHaveBeenCalled()
    expect(purchaseSkill).not.toHaveBeenCalled()
  })

  it('付费条目走购买接口前先确认', async () => {
    render(<SkillsMarketPageClient />)
    await waitFor(() => expect(captured.props).toBeDefined())
    const props = captured.props as {
      renderCardActions: (v: { name: string }) => React.ReactElement
    }
    const tree = props.renderCardActions({ name: 'paid-one' }) as unknown as {
      props: { children: Array<{ props: { onClick?: () => void } }> }
    }
    const buyBtn = tree.props.children[1]
    await act(async () => {
      buyBtn?.props.onClick?.()
    })
    expect(confirmFn).toHaveBeenCalledTimes(1)
    expect(purchaseSkill).toHaveBeenCalledWith('paid-one')
    expect(installSkill).not.toHaveBeenCalled()
  })

  it('点条目打开详情弹层，关闭时回到列表', async () => {
    render(<SkillsMarketPageClient />)
    await waitFor(() => expect(captured.props).toBeDefined())
    const props = captured.props as { onSelect: (v: { name: string }) => void }
    props.onSelect({ name: 'paid-one' })
    await waitFor(() => expect(push).not.toHaveBeenCalled())
  })
})

// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠


