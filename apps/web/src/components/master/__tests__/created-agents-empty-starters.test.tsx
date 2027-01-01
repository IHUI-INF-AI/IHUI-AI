// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('next-intl', async () => {
  const { default: zh } = await import('@ihui/i18n/messages/web/zh-CN.json')
  const { default: sharedZh } = await import('@ihui/i18n/messages/shared/zh-CN.json')
  const lookupIn = (root: unknown, ns: string, key: string) => {
    let node: unknown = root
    const path = ns ? `${ns}.${key}` : key
    for (const part of path.split('.')) {
      node = (node as Record<string, unknown> | undefined)?.[part]
    }
    return typeof node === 'string' ? node : undefined
  }
  const lookup = (ns: string, key: string) =>
    lookupIn(zh, ns, key) ?? lookupIn(sharedZh, ns, key) ?? key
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

import { CreatedAgentsEmptyStart } from '../created-agents-empty-starters'
import type { CreatedAgentsCtx } from '../created-agents-data'

/**
 * 空态清单的回归锁（2026-12-14）。
 *
 * 锁三件已经踩过坑的事：
 *  1. 默认只铺 4 行 —— 曾经一次铺满把「新建智能体」推出视口。
 *  2. 点「派一件活」只预填、不发送 —— 旧实现走 followup 队列直接发消息，白烧一轮模型。
 *  3. 剩下的几只就地展开 —— 不能把人送去「全部（三套）」那 137 条里重新找。
 */

const spies = vi.hoisted(() => ({
  setPendingAiPrompt: vi.fn(),
  openMaster: vi.fn(),
  enqueue: vi.fn(),
}))

vi.mock('@/lib/ai-handoff-pending', () => ({
  setPendingAiPrompt: spies.setPendingAiPrompt,
}))

vi.mock('@/stores/ai-panel', () => ({
  useAiPanelStore: { getState: () => ({ openMaster: spies.openMaster }) },
}))

vi.mock('@/stores/master-followup', () => ({
  useMasterFollowupStore: { getState: () => ({ enqueue: spies.enqueue }) },
}))

const ROWS = [
  {
    id: 'r1',
    name: '代码助手',
    description: '实现功能、修复 bug、写代码',
    stats: { runsTotal: 9 },
  },
  { id: 'r2', name: 'DevOps 工程师', description: 'Docker/CI/CD', stats: { runsTotal: 5 } },
  { id: 'r3', name: '研究助手', description: '调研、收集信息', stats: { runsTotal: 1 } },
  { id: 'r4', name: '前端开发专家', description: 'React/Next.js', stats: { runsTotal: 0 } },
  { id: 'r5', name: '架构师', description: '设计方案', stats: { runsTotal: 0 } },
  { id: 'r6', name: '测试工程师', description: 'Vitest/Playwright', stats: { runsTotal: 0 } },
].map((row) => ({ ...row, source: 'registry', status: 'active', displayName: null }))

/** 总管本人与已归档那只：都该被剔掉，不能算进「能派活的」。 */
const NOISE = [
  {
    id: 'm1',
    name: 'master',
    displayName: '总管',
    description: '总管本人',
    source: 'registry',
    status: 'active',
    stats: { runsTotal: 0 },
  },
  {
    id: 'x1',
    name: '已归档的',
    description: '旧版',
    source: 'registry',
    status: 'archived',
    stats: { runsTotal: 0 },
  },
]

function makeCtx(items: unknown[] = [...ROWS, ...NOISE], over: Record<string, unknown> = {}) {
  return {
    unified: { counts: { registry: items.length }, items },
    unifiedLoading: false,
    unifiedError: null,
    loadUnified: vi.fn(),
    load: vi.fn(),
    setView: vi.fn(),
    setCreateError: vi.fn(),
    setJustCreated: vi.fn(),
    setCreateOpen: vi.fn(),
    ...over,
  } as unknown as CreatedAgentsCtx
}

beforeEach(() => {
  spies.setPendingAiPrompt.mockReset()
  spies.openMaster.mockReset()
  spies.enqueue.mockReset()
  window.localStorage.clear()
  vi.spyOn(Date.prototype, 'getHours').mockReturnValue(9)
})

afterEach(() => {
  vi.restoreAllMocks()
  window.localStorage.clear()
  cleanup()
})

describe('CreatedAgentsEmptyStart', () => {
  it('默认只铺 4 行，并把总数和剩余数写在文案里', () => {
    render(<CreatedAgentsEmptyStart ctx={makeCtx()} />)

    expect(screen.getAllByRole('listitem')).toHaveLength(4)
    expect(screen.getByText(/现在有 6 只现成的/)).toBeTruthy()
    expect(screen.getByText('展开剩下 2 只')).toBeTruthy()
  })

  it('剔掉总管本人和已归档的，不拿它们凑「能派活的」', () => {
    render(<CreatedAgentsEmptyStart ctx={makeCtx()} />)

    expect(screen.queryByText('总管本人')).toBeNull()
    expect(screen.queryByText(/已归档的/)).toBeNull()
  })

  it('按跑过的次数排序，跑得多的排在前面', () => {
    render(<CreatedAgentsEmptyStart ctx={makeCtx()} />)

    const names = screen.getAllByRole('listitem').map((li) => li.textContent ?? '')
    expect(names[0]).toContain('代码助手')
    expect(names[1]).toContain('DevOps 工程师')
    expect(names[2]).toContain('研究助手')
  })

  it('展开后就地铺开剩下的，而不是跳到「全部」页签', () => {
    const ctx = makeCtx()
    render(<CreatedAgentsEmptyStart ctx={ctx} />)

    fireEvent.click(screen.getByText('展开剩下 2 只'))

    expect(screen.getAllByRole('listitem')).toHaveLength(6)
    expect(screen.getByText('收起来')).toBeTruthy()
    expect(ctx.setView).not.toHaveBeenCalled()
  })

  it('点「派一件活」就地弹输入框，写完任务回车直接交给总管派发', () => {
    render(<CreatedAgentsEmptyStart ctx={makeCtx()} />)

    fireEvent.click(screen.getByRole('button', { name: '派一件活给代码助手' }))
    // 不再只预填：先在按钮旁问「要它做什么」，填完才发
    expect(spies.setPendingAiPrompt).not.toHaveBeenCalled()
    expect(spies.openMaster).not.toHaveBeenCalled()

    const input = screen.getByTestId('master-dispatch-input')
    fireEvent.change(input, { target: { value: '修一下登录页的报错' } })
    fireEvent.keyDown(input, { key: 'Enter' })

    expect(spies.openMaster).toHaveBeenCalledTimes(1)
    expect(spies.enqueue).toHaveBeenCalledWith('@代码助手 修一下登录页的报错')
    expect(spies.setPendingAiPrompt).not.toHaveBeenCalled()
  })

  it('任务空着时按回车不派活，也不打开总管', () => {
    render(<CreatedAgentsEmptyStart ctx={makeCtx()} />)

    fireEvent.click(screen.getByRole('button', { name: '派一件活给代码助手' }))
    fireEvent.keyDown(screen.getByTestId('master-dispatch-input'), { key: 'Enter' })

    expect(spies.openMaster).not.toHaveBeenCalled()
    expect(spies.enqueue).not.toHaveBeenCalled()
  })

  it('清单还没回来时先给一句人话，不装作「没有」', () => {
    render(<CreatedAgentsEmptyStart ctx={makeCtx([], { unified: null, unifiedLoading: true })} />)

    expect(screen.getByText('正在看现在有哪些手能干活…')).toBeTruthy()
  })

  it('取不到清单时给重试入口', () => {
    const ctx = makeCtx([], { unified: null, unifiedError: '限流' })
    render(<CreatedAgentsEmptyStart ctx={ctx} />)

    fireEvent.click(screen.getByText('重试'))
    expect(ctx.loadUnified).toHaveBeenCalledWith(false)
  })

  it('自己那份清单读失败（429）时，现成能派活的照常摆出来，只多一行淡提示', () => {
    const ctx = makeCtx(undefined, { error: '请求过于频繁，请稍后再试' })
    render(<CreatedAgentsEmptyStart ctx={ctx} listError="请求过于频繁，请稍后再试" />)

    expect(screen.getAllByRole('listitem')).toHaveLength(4)
    expect(screen.getByText(/你自己那份清单这次没读到/)).toBeTruthy()
  })

  it('两批清单一起失败时只留一行提示，点重试两批都重拉', () => {
    const ctx = makeCtx([], {
      unified: null,
      unifiedError: '请先登录',
      error: '请先登录',
    })
    render(<CreatedAgentsEmptyStart ctx={ctx} listError="请先登录" />)

    expect(screen.getByText(/你自己那份清单这次没读到/)).toBeTruthy()
    expect(screen.queryByText('现成能派活的清单暂时没读到')).toBeNull()
    fireEvent.click(screen.getByText('重试'))
    expect(ctx.load).toHaveBeenCalledWith(false)
    expect(ctx.loadUnified).toHaveBeenCalledWith(false)
  })

  it('三句开口示例取共享词库真中文，按钮只露短标签、点一下只预填不自动发', () => {
    render(<CreatedAgentsEmptyStart ctx={makeCtx()} />)

    const cases: Array<[string, string]> = [
      [
        '让代码助手查一下最近的构建和测试哪里在报错，先挑最影响交付的修',
        '查报错',
      ],
      [
        '把这周改动最多的几个文件过一遍，看看有没有漏掉的边界情况和测试',
        '查改动',
      ],
      ['新的一天先帮我把今天的活儿排个轻重缓急，挑出最该先动手的三件', '排今天'],
    ]
    for (const [prompt, label] of cases) {
      const button = screen.getByRole('button', { name: prompt })
      expect(button.textContent).toBe(label)
      expect(button.getAttribute('data-tooltip')).toBe(prompt)
    }

    fireEvent.click(
      screen.getByRole('button', {
        name: '让代码助手查一下最近的构建和测试哪里在报错，先挑最影响交付的修',
      }),
    )
    expect(spies.setPendingAiPrompt).toHaveBeenCalledWith(
      '让代码助手查一下最近的构建和测试哪里在报错，先挑最影响交付的修',
    )
    expect(spies.enqueue).not.toHaveBeenCalled()
  })

  it('空态换角色后底部示例跟着换成该角色，本地记住选择', () => {
    render(<CreatedAgentsEmptyStart ctx={makeCtx()} />)
    fireEvent.click(screen.getByTestId('master-starter-role-operations'))
    expect(
      screen.getByRole('button', {
        name: '把最近各渠道的曝光、点击和转化拉出来比一比，找出最该调整投放的那一项',
      }).textContent,
    ).toBe('看投放')
    expect(window.localStorage.getItem('master:starter-role')).toBe('operations')
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
