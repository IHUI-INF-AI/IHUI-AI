// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
import { describe, expect, it } from 'vitest'

import {
  computeFilingCoverage,
  periodLastMonth,
  type CoverageHistory,
  type CoverageProfile,
  type CoverageTask,
} from '../src/services/fin-accounting/filing-coverage-service.js'

/**
 * 申报覆盖体检单测(2026-12-24 立)。
 * 只测纯口径:期间展开、顺延截止日、已覆盖判据(税局历史/平台已受理)、
 * 任务未受理与查无记录的区分、生效期起止、回看窗口、跨客户隔离。不连库。
 */

function profile(over: Partial<CoverageProfile> = {}): CoverageProfile {
  return {
    id: 'p-1',
    clientId: 'c-1',
    clientName: '测试公司',
    taxType: 'VAT',
    filingCycle: 'monthly',
    dueDay: 15,
    dueMonthOffset: 1,
    effectiveFrom: '2026-01-01',
    effectiveTo: null,
    ...over,
  }
}

function hist(over: Partial<CoverageHistory> = {}): CoverageHistory {
  return { clientId: 'c-1', taxType: 'VAT', period: '2026-01', ...over }
}

function task(over: Partial<CoverageTask> = {}): CoverageTask {
  return { clientId: 'c-1', taxType: 'VAT', period: '2026-01', status: 'drafted', ...over }
}

describe('periodLastMonth', () => {
  it('月报/季报/年报分别落到期间最后一个月', () => {
    expect(periodLastMonth('2026-03')).toBe('2026-03')
    expect(periodLastMonth('2026-Q2')).toBe('2026-06')
    expect(periodLastMonth('2025')).toBe('2025-12')
  })
})

describe('computeFilingCoverage:按月体检', () => {
  it('税局历史与平台已受理都算已覆盖,只报未覆盖的已过期期间', () => {
    const r = computeFilingCoverage({
      today: '2026-04-20',
      profiles: [profile()],
      history: [hist({ period: '2026-01' })],
      tasks: [task({ period: '2026-02', status: 'accepted' })],
    })
    expect(r.checkedPeriods).toBe(3)
    expect(r.missed.map((m) => m.period)).toEqual(['2026-03'])
    expect(r.missed[0]).toMatchObject({
      taxType: 'VAT',
      taxName: '增值税',
      dueDate: '2026-04-15',
      daysOverdue: 5,
      evidence: 'no_record',
      taskStatus: null,
    })
    expect(r.summary).toEqual({ missed: 1, noRecord: 1, taskUnfinished: 0, checkedPeriods: 3 })
  })

  it('平台有任务但一直未受理 ⇒ task_unfinished,仍算疑似漏报', () => {
    const r = computeFilingCoverage({
      today: '2026-04-20',
      profiles: [profile()],
      history: [hist({ period: '2026-01' }), hist({ period: '2026-02' })],
      tasks: [task({ period: '2026-03', status: 'drafted' })],
    })
    expect(r.missed).toHaveLength(1)
    expect(r.missed[0]).toMatchObject({ period: '2026-03', evidence: 'task_unfinished', taskStatus: 'drafted' })
    expect(r.summary.taskUnfinished).toBe(1)
  })

  it('同一期间同时有 drafted 与 accepted 任务时,accepted 优先视为已覆盖', () => {
    const r = computeFilingCoverage({
      today: '2026-04-20',
      profiles: [profile()],
      history: [],
      tasks: [
        task({ period: '2026-01', status: 'drafted' }),
        task({ period: '2026-01', status: 'accepted' }),
      ],
    })
    expect(r.missed.map((m) => m.period)).toEqual(['2026-02', '2026-03'])
  })

  it('当天才到截止日不算漏报(已过截止日才判)', () => {
    const r = computeFilingCoverage({
      today: '2026-04-15',
      profiles: [profile()],
      history: [hist({ period: '2026-01' }), hist({ period: '2026-02' })],
      tasks: [],
    })
    expect(r.missed).toEqual([])
    expect(r.checkedPeriods).toBe(2)
  })
})

describe('computeFilingCoverage:季报与年报', () => {
  it('季报按季展开,只查已过截止日的季度', () => {
    const r = computeFilingCoverage({
      today: '2026-07-20',
      profiles: [profile({ taxType: 'CIT', filingCycle: 'quarterly' })],
      history: [hist({ taxType: 'CIT', period: '2026-Q1' })],
      tasks: [],
    })
    expect(r.missed.map((m) => [m.period, m.dueDate])).toEqual([['2026-Q2', '2026-07-15']])
  })

  it('年报按年展开,汇算截止日按 dueMonthOffset/dueDay 并顺延到工作日', () => {
    const r = computeFilingCoverage({
      today: '2026-06-02',
      profiles: [
        profile({
          taxType: 'CIT',
          filingCycle: 'annual',
          dueMonthOffset: 5,
          dueDay: 31,
          effectiveFrom: '2025-01-01',
        }),
      ],
      history: [],
      tasks: [],
    })
    expect(r.missed).toHaveLength(1)
    expect(r.missed[0]).toMatchObject({ period: '2025', dueDate: '2026-06-01', daysOverdue: 1 })
  })
})

describe('computeFilingCoverage:边界与隔离', () => {
  it('核定终止期之后的期间不判漏报', () => {
    const r = computeFilingCoverage({
      today: '2026-05-20',
      profiles: [profile({ effectiveTo: '2026-02-28' })],
      history: [],
      tasks: [],
    })
    expect(r.missed.map((m) => m.period)).toEqual(['2026-01', '2026-02'])
  })

  it('核定生效期未到则零期间', () => {
    const r = computeFilingCoverage({
      today: '2026-04-20',
      profiles: [profile({ effectiveFrom: '2026-06-01' })],
      history: [],
      tasks: [],
    })
    expect(r.checkedPeriods).toBe(0)
    expect(r.missed).toEqual([])
  })

  it('lookbackMonths 限制回看窗口', () => {
    const r = computeFilingCoverage({
      today: '2026-12-20',
      lookbackMonths: 3,
      profiles: [profile({ effectiveFrom: '2024-01-01' })],
      history: [],
      tasks: [],
    })
    expect(r.missed.map((m) => m.period)).toEqual(['2026-10', '2026-11'])
  })

  it('回看窗口上限 48 个月,不早于窗口起点', () => {
    const r = computeFilingCoverage({
      today: '2026-12-20',
      lookbackMonths: 999,
      profiles: [profile({ effectiveFrom: '2020-01-01' })],
      history: [],
      tasks: [],
    })
    expect(r.missed[0]?.period).toBe('2023-01')
    expect(r.missed).toHaveLength(47)
  })

  it('lookbackMonths 非法(NaN)时回落到默认 24 个月,不炸也不无限放大', () => {
    const r = computeFilingCoverage({
      today: '2026-04-20',
      lookbackMonths: Number.NaN,
      profiles: [profile({ effectiveFrom: '2024-01-01' })],
      history: [],
      tasks: [],
    })
    expect(r.missed[0]?.period).toBe('2024-05')
    expect(r.missed).toHaveLength(23)
  })

  it('跨客户不串账:甲客户的税局历史不能覆盖乙客户', () => {
    const r = computeFilingCoverage({
      today: '2026-04-20',
      profiles: [
        profile({ id: 'p-a', clientId: 'c-a', clientName: '甲公司' }),
        profile({ id: 'p-b', clientId: 'c-b', clientName: '乙公司' }),
      ],
      history: [hist({ clientId: 'c-a', period: '2026-01' }), hist({ clientId: 'c-a', period: '2026-02' })],
      tasks: [],
    })
    const bMissed = r.missed.filter((m) => m.clientId === 'c-b').map((m) => m.period)
    expect(bMissed).toEqual(['2026-01', '2026-02', '2026-03'])
    expect(r.missed.filter((m) => m.clientId === 'c-a').map((m) => m.period)).toEqual(['2026-03'])
  })

  it('未知申报周期不展开、不猜', () => {
    const r = computeFilingCoverage({
      today: '2026-04-20',
      profiles: [profile({ filingCycle: 'weekly' })],
      history: [],
      tasks: [],
    })
    expect(r.checkedPeriods).toBe(0)
    expect(r.missed).toEqual([])
  })
})