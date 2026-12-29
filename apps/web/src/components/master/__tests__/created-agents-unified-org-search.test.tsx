// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

vi.mock('next-intl', async () => {
  const { default: zh } = await import('@ihui/i18n/messages/web/zh-CN.json')
  const lookup = (ns: string, key: string) => {
    let node: unknown = zh
    for (const part of `${ns}.${key}`.split('.')) {
      node = (node as Record<string, unknown> | undefined)?.[part]
    }
    return typeof node === 'string' ? node : key
  }
  const nsCache = new Map<string, (key: string, values?: Record<string, unknown>) => string>()
  const withNs = (ns: string) => {
    const cached = nsCache.get(ns)
    if (cached) return cached
    const fn = (key: string, values?: Record<string, unknown>) =>
      lookup(ns, key).replace(/\{(\w+)\}/g, (m, k) =>
        values && k in values ? String(values[k]) : m,
      )
    nsCache.set(ns, fn)
    return fn
  }
  return { useTranslations: (ns = '') => withNs(ns), useLocale: () => 'zh-CN' }
})

vi.mock('../MasterOrgChart', () => ({
  MasterOrgChart: ({
    items,
    queryActive,
  }: {
    items: Array<{ name: string }>
    queryActive?: boolean
  }) => (
    <div data-testid="org-chart" data-query-active={String(Boolean(queryActive))}>
      {items.map((item) => item.name).join(',')}
    </div>
  ),
}))

import { CreatedAgentsUnified } from '../created-agents-unified'
import type { CreatedAgentsCtx } from '../created-agents-data'
import type { UnifiedAgentItem } from '../master-types'

function makeItem(
  overrides: Partial<UnifiedAgentItem> & { id: string; name: string },
): UnifiedAgentItem {
  return {
    source: 'workspace',
    sourceLabel: '工作台',
    displayName: overrides.name,
    description: '',
    status: 'active',
    role: 'coder',
    updatedAt: '2026-12-19T00:00:00.000Z',
    tools: [],
    actions: [],
    ...overrides,
  }
}

const items: UnifiedAgentItem[] = [
  makeItem({
    id: 'agent-1',
    name: 'content-planner',
    displayName: '内容策划助手',
    description: '负责选题与脚本',
    role: 'researcher',
  }),
  makeItem({
    id: 'agent-2',
    name: 'code-helper',
    displayName: '代码助手',
    description: '写代码与排查问题',
    role: 'coder',
    tools: ['shell'],
  }),
]

function makeCtx(overrides: { keyword?: string; layout?: 'list' | 'org' } = {}): CreatedAgentsCtx {
  return {
    unified: {
      items,
      counts: { registry: 0, workspace: 2, subagentRole: 0, total: 2 },
      degraded: [],
      note: '',
    },
    unifiedLoading: false,
    unifiedError: null,
    unifiedStale: false,
    keyword: overrides.keyword ?? '',
    setKeyword: vi.fn(),
    bulkReceipt: null,
    defById: new Map(),
    layout: overrides.layout ?? 'org',
    setLayout: vi.fn(),
    loadUnified: vi.fn(),
  } as unknown as CreatedAgentsCtx
}

afterEach(() => {
  cleanup()
  vi.clearAllMocks()
})

describe('全部（三套）· 组织视图搜索', () => {
  it('组织视图也显示搜索框，并按关键字收窄传给组织图', () => {
    render(<CreatedAgentsUnified ctx={makeCtx({ layout: 'org', keyword: '策划' })} />)

    expect(screen.getByLabelText('搜索全部智能体')).toBeTruthy()
    expect(screen.getByTestId('org-chart').textContent).toBe('content-planner')
    expect(screen.getByTestId('org-chart').getAttribute('data-query-active')).toBe('true')
    expect(screen.getByText('筛出 1/2 个')).toBeTruthy()
  })

  it('首次汇总还在路上时显示共用卡片骨架，不再是孤立一行文字', () => {
    const ctx = { ...makeCtx(), unified: null, unifiedLoading: true } as unknown as CreatedAgentsCtx
    const { container } = render(<CreatedAgentsUnified ctx={ctx} />)

    const status = screen.getByRole('status')
    expect(status.getAttribute('aria-busy')).toBe('true')
    expect(status.textContent).toContain('正在把三套体系的智能体汇到一起…')
    expect(container.querySelectorAll('.animate-pulse').length).toBeGreaterThan(0)
  })

  it('按已翻译的角色名也能搜到组织成员', () => {
    render(<CreatedAgentsUnified ctx={makeCtx({ layout: 'org', keyword: '编码' })} />)

    expect(screen.getByTestId('org-chart').textContent).toBe('code-helper')
  })

  it('没有命中时给出无结果提示，并可就地一键清空搜索', () => {
    const ctx = makeCtx({ layout: 'org', keyword: '财务' })
    render(<CreatedAgentsUnified ctx={ctx} />)

    expect(screen.queryByTestId('org-chart')).toBeNull()
    expect(screen.getByText(/没有匹配「财务」的智能体/)).toBeTruthy()
    const empty = screen.getByText(/没有匹配「财务」的智能体/).parentElement!
    fireEvent.click(within(empty).getByRole('button', { name: '清空搜索' }))
    expect(ctx.setKeyword).toHaveBeenCalledWith('')
    expect(document.activeElement).toBe(screen.getByLabelText('搜索全部智能体'))
  })

  it('清单视图筛选无结果时，点「清空搜索」恢复清单', () => {
    const ctx = makeCtx({ layout: 'list', keyword: '财务' })
    render(<CreatedAgentsUnified ctx={ctx} />)

    const empty = screen.getByText(/没有匹配「财务」的智能体/).parentElement!
    expect(within(empty).getByRole('button', { name: '清空搜索' })).toBeTruthy()
    fireEvent.click(within(empty).getByRole('button', { name: '清空搜索' }))
    expect(ctx.setKeyword).toHaveBeenCalledWith('')
  })

  it('清单视图仍按状态档叠加关键字筛选', () => {
    render(<CreatedAgentsUnified ctx={makeCtx({ layout: 'list', keyword: '助手' })} />)

    expect(screen.getByLabelText('搜索全部智能体')).toBeTruthy()
    expect(screen.getByText('筛出 2/2 个')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: /能派活/ }))
    expect(screen.queryByText(/没有匹配「助手」/)).toBeTruthy()
  })
})
