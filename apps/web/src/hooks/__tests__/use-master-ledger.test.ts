// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, expect, it } from 'vitest'

import type { UnifiedAgentItem } from '@/components/master/master-types'
import { buildLedgerEmployees, buildLedgerStaff, foldLedgerSchedule } from '../use-master-ledger'

function item(over: Partial<UnifiedAgentItem>): UnifiedAgentItem {
  return {
    id: 'id-1',
    source: 'registry',
    sourceLabel: '系统内置',
    name: 'tester',
    displayName: '测试员',
    description: '',
    status: 'active',
    role: 'custom',
    updatedAt: '2026-12-17T00:00:00.000Z',
    tools: [],
    actions: [],
    ...over,
  }
}

describe('buildLedgerEmployees', () => {
  it('只收注册表里带战绩的员工，总管本人与非注册表来源不入列', () => {
    const rows = buildLedgerEmployees([
      item({
        id: 'master',
        name: 'master',
        displayName: '总管',
        stats: {
          runs7d: 5,
          runsTotal: 9,
          successRate: 1,
          costPoints7d: '10',
          lastRunAt: null,
          lastRunStatus: 'succeeded',
        },
      }),
      item({
        id: 'ws-1',
        source: 'workspace',
        name: '市场智能体',
        stats: {
          runs7d: 2,
          runsTotal: 2,
          successRate: 1,
          costPoints7d: '3',
          lastRunAt: null,
          lastRunStatus: 'succeeded',
        },
      }),
      item({
        id: 'role-1',
        source: 'subagent-role',
        name: '编剧',
      }),
      item({
        id: 'def-a',
        displayName: '口播写手:短视频文案',
        stats: {
          runs7d: 3,
          runsTotal: 8,
          successRate: 0.67,
          costPoints7d: '12.5',
          lastRunAt: '2026-12-17T01:00:00.000Z',
          lastRunStatus: 'succeeded',
        },
      }),
      item({
        id: 'def-b',
        displayName: '调研助手',
        stats: {
          runs7d: 1,
          runsTotal: 1,
          successRate: 1,
          costPoints7d: '0.4',
          lastRunAt: '2026-12-16T01:00:00.000Z',
          lastRunStatus: 'succeeded',
        },
      }),
    ])

    expect(rows.map((r) => r.id)).toEqual(['def-a', 'def-b'])
    // 名称按统一口径拆掉「：」后缀，标题位只留短名。
    expect(rows[0]?.title).toBe('口播写手')
    expect(rows[0]?.costPoints7d).toBe(12.5)
    expect(rows[0]?.successRate).toBeCloseTo(0.67)
  })

  it('按消耗从高到低排；积分读不出来时按 0，不抛错', () => {
    const rows = buildLedgerEmployees([
      item({
        id: 'low',
        displayName: '低消耗',
        stats: {
          runs7d: 9,
          runsTotal: 9,
          successRate: 1,
          costPoints7d: 'abc',
          lastRunAt: null,
          lastRunStatus: 'succeeded',
        },
      }),
      item({
        id: 'high',
        displayName: '高消耗',
        stats: {
          runs7d: 1,
          runsTotal: 1,
          successRate: 1,
          costPoints7d: '99.9',
          lastRunAt: null,
          lastRunStatus: 'succeeded',
        },
      }),
    ])

    expect(rows.map((r) => r.id)).toEqual(['high', 'low'])
    expect(rows[1]?.costPoints7d).toBe(0)
  })
})

describe('buildLedgerStaff', () => {
  it('三套体系全收、总管本人除外；标题与账本同一套拆分口径', () => {
    const staff = buildLedgerStaff([
      item({ id: 'master', name: 'master', displayName: '总管' }),
      item({ id: 'def-a', displayName: '口播写手:短视频文案', role: 'custom' }),
      item({
        id: 'ws-1',
        source: 'workspace',
        sourceLabel: '工作台',
        name: '市场智能体',
        displayName: '',
        status: 'published',
        role: '',
      }),
      item({
        id: 'role-1',
        source: 'subagent-role',
        sourceLabel: '自定义角色',
        name: '编剧',
        displayName: '编剧',
        status: 'active',
      }),
    ])

    expect(staff.map((s) => s.id)).toEqual(['def-a', 'ws-1', 'role-1'])
    expect(staff[0]?.title).toBe('口播写手')
    expect(staff[1]?.title).toBe('市场智能体')
    expect(staff[2]?.source).toBe('subagent-role')
  })

  it('清单是空数组时给空花名册，不抛错', () => {
    expect(buildLedgerStaff([])).toEqual([])
  })
})

describe('foldLedgerSchedule', () => {
  it('折出总条数、启用条数与最近一次触发点', () => {
    const folded = foldLedgerSchedule([
      { enabled: true, nextRunAt: '2026-12-18T09:00:00+08:00' },
      { enabled: false, nextRunAt: null },
      { enabled: true, nextRunAt: '2026-12-17T09:00:00+08:00' },
    ])

    expect(folded.total).toBe(3)
    expect(folded.enabled).toBe(2)
    expect(folded.nextRunAt).toBe('2026-12-17T09:00:00+08:00')
  })

  it('一条排班都没有时给零，不返回 null', () => {
    expect(foldLedgerSchedule([])).toEqual({ total: 0, enabled: 0, nextRunAt: null })
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
