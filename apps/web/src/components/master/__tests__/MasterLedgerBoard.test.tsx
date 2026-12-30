// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

// next-intl：真站有 provider，组件单测没有；按 zh-CN 真词条解析，断言照旧读中文。
vi.mock('next-intl', async () => {
  const { default: zh } = await import('@ihui/i18n/messages/web/zh-CN.json')
  const { default: sharedZh } = await import('@ihui/i18n/messages/shared/zh-CN.json')
  const lookup = (ns: string, key: string) => {
    const full = ns ? `${ns}.${key}` : key
    for (const dict of [zh, sharedZh]) {
      let node: unknown = dict
      for (const part of full.split('.')) {
        node = (node as Record<string, unknown> | undefined)?.[part]
      }
      if (typeof node === 'string') return node
    }
    return key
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
import { cleanup, fireEvent, render, screen } from '@testing-library/react'

import { MasterLedgerBoard } from '../MasterLedgerBoard'

/** 账本数据源整体替身：这一屏只负责「怎么展示数字」，不在用例里真发请求。 */
const refresh = vi.fn()
const ledgerState = {
  summary: null as Record<string, unknown> | null,
  employees: [] as Array<Record<string, unknown>>,
  roster: { registry: 3, workspace: 1, subagentRole: 1, total: 5 },
  schedule: { total: 2, enabled: 2, nextRunAt: '2026-12-17T09:00:00+08:00' },
  unavailable: false,
  settled: true,
  guest: false,
  refresh,
}

vi.mock('@/hooks/use-master-ledger', () => ({
  useMasterLedger: () => ledgerState,
}))
vi.mock('@/lib/login-dialog-trigger', () => ({ openLoginDialogOnce: vi.fn() }))

import { openLoginDialogOnce } from '@/lib/login-dialog-trigger'

const enqueue = vi.fn()
const openMaster = vi.fn()
vi.mock('@/stores/ai-panel', () => ({
  useAiPanelStore: { getState: () => ({ openMaster }) },
}))
vi.mock('@/stores/master-followup', () => ({
  useMasterFollowupStore: { getState: () => ({ enqueue }) },
}))
vi.mock('@/components/common/Toaster', () => ({ toast: { success: vi.fn(), error: vi.fn() } }))

function summary(over: Record<string, unknown> = {}) {
  return {
    windowDays: 7,
    since: '2026-12-10T00:00:00.000Z',
    total: 12,
    succeeded: 9,
    failed: 3,
    canceled: 0,
    inFlight: 0,
    successRate: 0.75,
    avgDurationMs: 1200,
    p90DurationMs: 2400,
    totalTokens: 12345,
    totalCostPoints: 45.5,
    byMode: [
      {
        mode: 'hierarchical',
        total: 7,
        succeeded: 6,
        failed: 1,
        successRate: 6 / 7,
        avgDurationMs: 1300,
      },
      { mode: 'single', total: 5, succeeded: 3, failed: 2, successRate: 0.6, avgDurationMs: 900 },
    ],
    ...over,
  }
}

function employee(over: Record<string, unknown> = {}) {
  return {
    id: 'def-a',
    title: '口播写手',
    sourceLabel: '系统内置',
    status: 'active',
    runs7d: 4,
    runsTotal: 8,
    successRate: 0.75,
    costPoints7d: 12.5,
    lastRunStatus: 'succeeded',
    lastRunAt: '2026-12-17T01:00:00.000Z',
    ...over,
  }
}

beforeEach(() => {
  ledgerState.summary = summary()
  ledgerState.employees = [employee()]
  ledgerState.unavailable = false
  ledgerState.settled = true
  ledgerState.guest = false
  vi.mocked(openLoginDialogOnce).mockClear()
  refresh.mockClear()
  enqueue.mockClear()
  openMaster.mockClear()
})

afterEach(() => cleanup())

describe('MasterLedgerBoard', () => {
  it('总账四格与按活种列表直接展示后端数字，不二次计算', () => {
    const { container } = render(<MasterLedgerBoard onClose={() => {}} />)
    const text = container.textContent ?? ''

    expect(text).toContain('经营账本')
    expect(text).toContain('近 7 天 · 花名册 5 条 · 排班 2 条')
    expect(text).toContain('派活')
    expect(text).toContain('12')
    expect(text).toContain('75%')
    expect(text).toContain('45.5')
    expect(text).toContain('1.2 万')
    // 活种用中文标签，不把 hierarchical 之类的英文模式名甩给用户
    expect(text).toContain('两级编排')
    expect(text).toContain('7 次 · 成功率 86%')
    expect(text).not.toContain('hierarchical')
  })

  it('员工产出与成本：派过活的列三个数，没派过活的不写「成功率 0%」', () => {
    ledgerState.employees = [
      employee(),
      employee({
        id: 'def-b',
        title: '冷板凳',
        runs7d: 0,
        runsTotal: 0,
        successRate: 0,
        costPoints7d: 0,
      }),
    ]

    const { container } = render(<MasterLedgerBoard onClose={() => {}} />)
    const text = container.textContent ?? ''

    expect(text).toContain('派 4 次 · 成功率 75% · 消耗 12.5 智汇值')
    expect(text).not.toContain('冷板凳')
    expect(text).not.toContain('成功率 0%')
    expect(text).toContain('另有 1 人在花名册里但近 7 天没派过活')
  })

  it('读不到就写读不到：不画一排 0 冒充「没有花费」', () => {
    ledgerState.summary = null
    ledgerState.employees = []
    ledgerState.unavailable = true

    const { container } = render(<MasterLedgerBoard onClose={() => {}} />)
    const text = container.textContent ?? ''

    expect(text).toContain('账本数据暂时读不到')
    expect(text).not.toContain('0%')
    expect(text).toContain('—')
    expect(screen.getByRole('button', { name: /再试一次/ })).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: /再试一次/ }))
    expect(refresh).toHaveBeenCalled()
  })

  it('第一次还没回来时写「正在翻经营账本」，不提前说读不到', () => {
    ledgerState.settled = false
    ledgerState.unavailable = true
    ledgerState.summary = null

    const { container } = render(<MasterLedgerBoard onClose={() => {}} />)
    const text = container.textContent ?? ''

    expect(text).toContain('正在翻经营账本')
    expect(text).not.toContain('账本数据暂时读不到')
  })

  it('近 7 天一次都没派过活时给下一步出口，而不是只报 0', () => {
    ledgerState.summary = summary({
      total: 0,
      succeeded: 0,
      failed: 0,
      successRate: 0,
      totalTokens: 0,
      totalCostPoints: 0,
      byMode: [],
    })
    ledgerState.employees = []

    const { container } = render(<MasterLedgerBoard onClose={() => {}} />)
    const text = container.textContent ?? ''

    expect(text).toContain('这 7 天还没有派活记录')
    expect(text).toContain('让总管来安排')
  })

  it('底部按钮把账本递给总管：带真数字口径，打开面板并收起账本', () => {
    const onClose = vi.fn()
    render(<MasterLedgerBoard onClose={onClose} />)

    fireEvent.click(screen.getByRole('button', { name: /让总管把账本读一遍/ }))

    expect(openMaster).toHaveBeenCalledTimes(1)
    expect(enqueue).toHaveBeenCalledTimes(1)
    expect(enqueue.mock.calls[0]?.[0]).toContain('run_summary')
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it('扩编入口把「先盘点再问方向、缺岗补岗」递给总管', () => {
    const onClose = vi.fn()
    render(<MasterLedgerBoard onClose={onClose} />)

    fireEvent.click(screen.getByRole('button', { name: '让总管按目标扩编数字员工' }))

    expect(openMaster).toHaveBeenCalledTimes(1)
    expect(enqueue.mock.calls[0]?.[0]).toContain('扩编数字员工团队')
    expect(enqueue.mock.calls[0]?.[0]).toContain('定时任务')
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it('传了 onOpenExpand 才出「一键补岗」入口，点了交给驾驶舱切到扩编面板', () => {
    const onOpenExpand = vi.fn()
    render(<MasterLedgerBoard onClose={() => {}} onOpenExpand={onOpenExpand} />)

    fireEvent.click(
      screen.getByRole('button', { name: '打开扩编套件：按现成班组一键补齐缺的岗位' }),
    )
    expect(onOpenExpand).toHaveBeenCalledTimes(1)
  })

  it('没传 onOpenExpand 时不出「一键补岗」按钮', () => {
    render(<MasterLedgerBoard onClose={() => {}} />)
    expect(screen.queryByRole('button', { name: /打开扩编套件/ })).toBeNull()
  })

  it('传了 onOpenMonetize 才出「变现路径」入口，点了交给驾驶舱切到变现面板', () => {
    const onOpenMonetize = vi.fn()
    render(<MasterLedgerBoard onClose={() => {}} onOpenMonetize={onOpenMonetize} />)

    fireEvent.click(screen.getByRole('button', { name: '打开变现路径：把手里的产出变成钱' }))
    expect(onOpenMonetize).toHaveBeenCalledTimes(1)
  })

  it('没传 onOpenMonetize 时不出「变现路径」按钮', () => {
    render(<MasterLedgerBoard onClose={() => {}} />)
    expect(screen.queryByRole('button', { name: /打开变现路径/ })).toBeNull()
  })

  it('有近 7 天没派过活的员工时，可一键把真实空闲名单递给总管叫醒派第一单', () => {
    ledgerState.employees = [
      employee(),
      employee({
        id: 'def-idle',
        title: '冷板凳',
        runs7d: 0,
        runsTotal: 0,
        successRate: 0,
        costPoints7d: 0,
      }),
    ]
    const onClose = vi.fn()
    render(<MasterLedgerBoard onClose={onClose} />)

    fireEvent.click(screen.getByRole('button', { name: '让总管叫醒 1 个空闲员工派第一单' }))

    expect(openMaster).toHaveBeenCalledTimes(1)
    expect(enqueue).toHaveBeenCalledTimes(1)
    const prompt = String(enqueue.mock.calls[0]?.[0] ?? '')
    expect(prompt).toContain('《冷板凳》')
    expect(prompt).toContain('挑 1 到 3 个')
    expect(prompt).toContain('不要替我停用、删除或改配置')
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it('全员都在产出时不出「叫醒空闲员工」按钮', () => {
    render(<MasterLedgerBoard onClose={() => {}} />)
    expect(screen.queryByRole('button', { name: /叫醒.*空闲员工/ })).toBeNull()
  })

  it('游客不报「读不到」，改为引导登录查看经营账本', () => {
    ledgerState.guest = true
    ledgerState.unavailable = true
    ledgerState.summary = null
    const { container } = render(<MasterLedgerBoard onClose={() => {}} />)

    expect(container.textContent).toContain('登录后查看经营账本')
    expect(container.textContent).not.toContain('暂时读不到')
    expect(screen.queryByRole('button', { name: '刷新经营账本' })).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: '登录查看账本' }))
    expect(vi.mocked(openLoginDialogOnce)).toHaveBeenCalledWith('/master')
  })

  it('底部动作条给左下角 AI 悬浮球让出左侧空间，避免第一行文案被盖住', () => {
    render(<MasterLedgerBoard onClose={() => {}} onOpenExpand={() => {}} />)
    const footer = screen.getByRole('button', { name: /让总管把账本读一遍/ }).parentElement
    expect(footer?.className).toContain('pl-16')
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
