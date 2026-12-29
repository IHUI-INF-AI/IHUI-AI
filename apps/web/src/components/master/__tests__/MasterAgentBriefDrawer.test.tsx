// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

// next-intl：真站有 provider，组件单测没有；按 zh-CN 真词条解析，断言照旧读中文。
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
  return {
    useTranslations: (ns = '') => withNs(ns),
    useLocale: () => 'zh-CN',
    NextIntlClientProvider: ({ children }: { children: unknown }) => children,
  }
})

import { __resetOverlayStack } from '@ihui/ui-react'
import { MasterAgentBriefDrawer } from '../MasterAgentBriefDrawer'
import type { CreatedAgentsCtx } from '../created-agents-data'
import type { UnifiedAgentItem } from '../master-types'

/**
 * 履历抽屉的回归锁（2026-12-14）。
 *
 * 锁的是「它靠谱吗、这次为什么失败」这条判断链：
 *  1. 读不到履历不能挡「派一件活」—— 抽屉的用处是帮人决定派不派，不是拦人。
 *  2. 没接调度的条目要说清「没有记录」而不是「没有数据」。
 *  3. 点「派一件活」就地弹输入框，写完任务回车直接交给总管派发（2026-12-16 起）。
 */

const spies = vi.hoisted(() => ({
  masterApi: vi.fn(),
  setPendingAiPrompt: vi.fn(),
  openMaster: vi.fn(),
  enqueue: vi.fn(),
}))

vi.mock('../master-api', () => ({ masterApi: spies.masterApi }))
vi.mock('@/lib/ai-handoff-pending', () => ({
  setPendingAiPrompt: spies.setPendingAiPrompt,
}))
vi.mock('@/stores/ai-panel', () => ({
  useAiPanelStore: { getState: () => ({ openMaster: spies.openMaster }) },
}))
vi.mock('@/stores/master-followup', () => ({
  useMasterFollowupStore: { getState: () => ({ enqueue: spies.enqueue }) },
}))

function makeItem(over: Partial<UnifiedAgentItem> = {}): UnifiedAgentItem {
  return {
    id: 'd1',
    source: 'registry',
    sourceLabel: '注册表',
    name: '代码助手',
    displayName: '',
    description: '实现功能、修复 bug、写代码',
    status: 'active',
    role: '',
    updatedAt: '2026-12-14T02:00:00.000Z',
    tools: [],
    actions: [],
    stats: {
      runs7d: 5,
      runsTotal: 12,
      successRate: 0.4,
      costPoints7d: '0',
      lastRunAt: '2026-12-14T02:00:00.000Z',
      lastRunStatus: 'failed',
    },
    ...over,
  }
}

function makeCtx(over: Record<string, unknown> = {}) {
  return {
    defById: new Map(),
    setChatTarget: vi.fn(),
    ...over,
  } as unknown as CreatedAgentsCtx
}

const RUNS = [
  {
    id: 'r1',
    status: 'succeeded',
    goal: '把登录页的按钮对齐修一下',
    startedAt: '2026-12-14T01:00:00.000Z',
    endedAt: '2026-12-14T01:01:00.000Z',
    errorMessage: null,
    createdAt: '2026-12-14T01:00:00.000Z',
  },
  {
    id: 'r2',
    status: 'failed',
    goal: '跑一遍全量回归',
    startedAt: '2026-12-13T10:00:00.000Z',
    endedAt: '2026-12-13T10:00:30.000Z',
    errorMessage: '上游模型返回了失败标记但没给原因',
    createdAt: '2026-12-13T10:00:00.000Z',
  },
]

beforeEach(() => {
  spies.masterApi.mockReset()
  spies.setPendingAiPrompt.mockReset()
  spies.openMaster.mockReset()
  spies.enqueue.mockReset()
  spies.masterApi.mockResolvedValue({ items: RUNS })
})

afterEach(() => cleanup())

describe('MasterAgentBriefDrawer', () => {
  it('把战绩与最近运行摆出来（含失败原因）', async () => {
    render(<MasterAgentBriefDrawer item={makeItem()} ctx={makeCtx()} onClose={vi.fn()} />)

    expect(screen.getByText('代码助手')).toBeTruthy()
    expect(screen.getByText('12 次')).toBeTruthy()
    expect(screen.getByText('40%')).toBeTruthy()

    expect(await screen.findByText('把登录页的按钮对齐修一下')).toBeTruthy()
    expect(screen.getByText('跑一遍全量回归')).toBeTruthy()
    expect(screen.getByText('上游只回了失败标记、没给具体原因')).toBeTruthy()
    expect(screen.getByText('完成')).toBeTruthy()
    expect(screen.getByText('失败')).toBeTruthy()
  })

  it('请求带上定义 id，一次取 12 条', async () => {
    render(<MasterAgentBriefDrawer item={makeItem()} ctx={makeCtx()} onClose={vi.fn()} />)

    await screen.findByText('把登录页的按钮对齐修一下')
    expect(spies.masterApi).toHaveBeenCalledWith('/api/agent-registry/definitions/d1/runs?limit=12')
  })

  it('读不到履历时不挡「派一件活」', async () => {
    spies.masterApi.mockRejectedValue(new Error('请求过于频繁'))
    const onClose = vi.fn()
    render(<MasterAgentBriefDrawer item={makeItem()} ctx={makeCtx()} onClose={onClose} />)

    expect(await screen.findByText(/这次没读到履历/)).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: /派一件活/ }))
    // 不再只预填：就地弹输入框，写完任务回车才派
    expect(spies.setPendingAiPrompt).not.toHaveBeenCalled()
    expect(spies.openMaster).not.toHaveBeenCalled()

    const input = screen.getByTestId('master-dispatch-input')
    fireEvent.change(input, { target: { value: '把登录页的按钮对齐修一下' } })
    fireEvent.keyDown(input, { key: 'Enter' })

    expect(spies.openMaster).toHaveBeenCalledTimes(1)
    expect(spies.enqueue).toHaveBeenCalledWith('@代码助手 把登录页的按钮对齐修一下')
    expect(spies.setPendingAiPrompt).not.toHaveBeenCalled()
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it('没跑过就说「一次都没跑过」，不显示成空数据', async () => {
    spies.masterApi.mockResolvedValue({ items: [] })
    render(<MasterAgentBriefDrawer item={makeItem()} ctx={makeCtx()} onClose={vi.fn()} />)

    expect(await screen.findByText(/一次都没跑过/)).toBeTruthy()
  })

  it('后端用单 l 的 canceled 也要翻成「取消」，不能漏成英文原文', async () => {
    spies.masterApi.mockResolvedValue({
      items: [
        {
          id: 'r9',
          status: 'canceled',
          goal: '中途被用户停掉的那条',
          startedAt: '2026-12-14T03:00:00.000Z',
          endedAt: '2026-12-14T03:02:00.000Z',
          errorMessage: '用户取消执行',
          createdAt: '2026-12-14T03:00:00.000Z',
        },
      ],
    })
    render(<MasterAgentBriefDrawer item={makeItem()} ctx={makeCtx()} onClose={vi.fn()} />)

    expect(await screen.findByText('取消')).toBeTruthy()
    expect(screen.queryByText('canceled')).toBeNull()
  })

  it('只有跑砸的那次才给「查这次为什么失败」，完成的那次不给', async () => {
    render(<MasterAgentBriefDrawer item={makeItem()} ctx={makeCtx()} onClose={vi.fn()} />)

    await screen.findByText('把登录页的按钮对齐修一下')
    expect(
      screen.getAllByRole('button', { name: '查「代码助手」这次运行为什么失败' }),
    ).toHaveLength(1)
  })

  it('点「查这次为什么失败」把目标与报错带进对话，并写明别重跑', async () => {
    const onClose = vi.fn()
    render(<MasterAgentBriefDrawer item={makeItem()} ctx={makeCtx()} onClose={onClose} />)

    await screen.findByText('跑一遍全量回归')
    fireEvent.click(screen.getByRole('button', { name: '查「代码助手」这次运行为什么失败' }))

    const prompt = String(spies.setPendingAiPrompt.mock.calls[0]?.[0] ?? '')
    expect(prompt).toContain('代码助手')
    expect(prompt).toContain('跑一遍全量回归')
    expect(prompt).toContain('上游只回了失败标记、没给具体原因')
    expect(prompt).toContain('别重跑')
    expect(spies.openMaster).toHaveBeenCalledTimes(1)
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it('没接调度的工作台条目：说明没有记录，而不是「没有数据」', async () => {
    const item = makeItem({
      id: 'ws-1',
      source: 'workspace',
      sourceLabel: '工作台',
      definitionId: null,
      stats: undefined,
    })
    render(<MasterAgentBriefDrawer item={item} ctx={makeCtx()} onClose={vi.fn()} />)

    expect(await screen.findByText(/还没接进总管调度/)).toBeTruthy()
    // 派不了就别给按钮：点了只会让总管「找不到这个名字」，等于骗点击。
    expect(screen.queryByRole('button', { name: /派一件活/ })).toBeNull()
    expect(screen.getByText(/接过之后才能派活/)).toBeTruthy()
    expect(spies.masterApi).not.toHaveBeenCalled()
  })

  it('子智能体角色：说清它不是可派活的智能体，也不给「派一件活」', async () => {
    const item = makeItem({
      id: 'role-1',
      source: 'subagent-role',
      sourceLabel: '子智能体角色',
      name: 'reviewer',
      displayName: '评审员',
      definitionId: undefined,
      stats: undefined,
    })
    render(<MasterAgentBriefDrawer item={item} ctx={makeCtx()} onClose={vi.fn()} />)

    expect(await screen.findByText(/自定义子智能体角色/)).toBeTruthy()
    expect(screen.queryByRole('button', { name: /派一件活/ })).toBeNull()
    expect(screen.getByText(/子智能体角色不能直接派活/)).toBeTruthy()
    expect(spies.masterApi).not.toHaveBeenCalled()
  })

  it('工作台条目接了调度时，用 definitionId 去取履历', async () => {
    const item = makeItem({
      id: 'ws-2',
      source: 'workspace',
      sourceLabel: '工作台',
      definitionId: 'def-9',
      stats: undefined,
    })
    render(<MasterAgentBriefDrawer item={item} ctx={makeCtx()} onClose={vi.fn()} />)

    await screen.findByText('把登录页的按钮对齐修一下')
    expect(spies.masterApi).toHaveBeenCalledWith(
      '/api/agent-registry/definitions/def-9/runs?limit=12',
    )
  })

  it('状态码翻成中文：工作台的 published 显示「已上架」，不露英文', async () => {
    const item = makeItem({
      id: 'ws-3',
      source: 'workspace',
      sourceLabel: '工作台',
      status: 'published',
      definitionId: 'def-3',
      stats: undefined,
    })
    render(<MasterAgentBriefDrawer item={item} ctx={makeCtx()} onClose={vi.fn()} />)

    expect(await screen.findByText('工作台 · 已上架')).toBeTruthy()
    expect(screen.queryByText(/published/)).toBeNull()
  })
})

/**
 * 键盘可达（2026-12-14）。这三件肉眼验收完全看不出来，只有键盘/读屏用户会撞到：
 * Esc 该能关、Tab 不该跑到背后的清单上、关掉后焦点该回到点开它的那颗按钮。
 */
describe('MasterAgentBriefDrawer 键盘可达', () => {
  beforeEach(() => {
    __resetOverlayStack()
  })

  it('按 Esc 就关', async () => {
    const onClose = vi.fn()
    render(<MasterAgentBriefDrawer item={makeItem()} ctx={makeCtx()} onClose={onClose} />)
    fireEvent.keyDown(document, { key: 'Escape' })
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it('打开后焦点在面板里，Tab 到头会绕回面板内', async () => {
    render(<MasterAgentBriefDrawer item={makeItem()} ctx={makeCtx()} onClose={vi.fn()} />)
    const panel = screen.getByTestId('agent-brief-drawer')
    expect(panel.contains(document.activeElement)).toBe(true)

    const focusable = Array.from(
      panel.querySelectorAll<HTMLElement>(
        'a[href], button:not([disabled]), textarea, input, select, [tabindex]:not([tabindex="-1"])',
      ),
    )
    expect(focusable.length).toBeGreaterThan(1)
    const first = focusable[0]
    focusable[focusable.length - 1]?.focus()
    fireEvent.keyDown(document, { key: 'Tab' })
    expect(document.activeElement).toBe(first)
  })

  it('关掉之后焦点回到点开它的那颗按钮', () => {
    const trigger = document.createElement('button')
    trigger.textContent = '看履历'
    document.body.appendChild(trigger)
    trigger.focus()

    const { unmount } = render(
      <MasterAgentBriefDrawer item={makeItem()} ctx={makeCtx()} onClose={vi.fn()} />,
    )
    unmount()
    expect(document.activeElement).toBe(trigger)
    trigger.remove()
  })

  it('跑成了几件产物就标几件，0 件不写', async () => {
    spies.masterApi.mockResolvedValue({
      items: [
        { ...RUNS[0], id: 'art-1', goal: '写一份周报', artifactCount: 3 },
        { ...RUNS[0], id: 'art-0', goal: '只回一句话', artifactCount: 0 },
      ],
    })
    render(<MasterAgentBriefDrawer item={makeItem()} ctx={makeCtx()} onClose={vi.fn()} />)

    expect(await screen.findByText('写一份周报')).toBeTruthy()
    expect(screen.getByText('· 3 个产物')).toBeTruthy()
    expect(screen.getAllByText(/个产物/)).toHaveLength(1)
  })

  it('点「对话」打开单聊抽屉的同时收起履历，不让两层盖在一起', async () => {
    const def = { id: 'd1', name: '代码助手', displayName: '代码助手', status: 'active' }
    const ctx = makeCtx({ defById: new Map([['d1', def]]) })
    const onClose = vi.fn()
    render(<MasterAgentBriefDrawer item={makeItem()} ctx={ctx} onClose={onClose} />)

    fireEvent.click(screen.getByRole('button', { name: /对话/ }))
    expect(ctx.setChatTarget).toHaveBeenCalledWith(def)
    expect(onClose).toHaveBeenCalledTimes(1)
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
