// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, expect, it } from 'vitest'
import {
  buildMasterOrg,
  definitionIdForAgent,
  orgRowLabel,
  orgRowStatsLine,
  orgStatusText,
  parseDefinitionRuns,
  runStatusLabel,
  runStatusTone,
} from '../master-org-meta'
import type { MasterAgentSummary } from '../master-screen-types'

function agent(patch: Partial<MasterAgentSummary>): MasterAgentSummary {
  return {
    id: 'a1',
    source: 'registry',
    sourceLabel: '智能体注册表',
    name: '代码助手',
    description: '写代码',
    status: 'active',
    role: 'coding',
    stats: null,
    actions: [],
    ...patch,
  }
}

describe('master-org-meta', () => {
  it('buildMasterOrg 排除总管本人并按来源→角色分组', () => {
    const tree = buildMasterOrg([
      agent({ id: 'm', name: 'master', role: 'master' }),
      agent({ id: 'r1', role: 'coding' }),
      agent({ id: 'r2', role: 'coding', status: 'disabled' }),
      agent({ id: 'r3', role: 'research', stats: { runs7d: 1, runsTotal: 2, successRate: 0.5, lastRunStatus: 'failed' } }),
      agent({ id: 'w1', source: 'workspace', sourceLabel: '工作台', role: '', definitionId: 'd9' }),
      agent({ id: 's1', source: 'subagent-role', sourceLabel: '子智能体角色', role: 'custom' }),
    ])
    expect(tree.total).toBe(5)
    expect(tree.activeCount).toBe(4)
    expect(tree.ranCount).toBe(1)
    expect(tree.groups.map((g) => g.source)).toEqual(['registry', 'workspace', 'subagent-role'])
    expect(tree.groups[0]?.count).toBe(3)
    expect(tree.groups[0]?.roles.map((r) => r.role)).toEqual(['coding', 'research'])
    expect(tree.groups[0]?.roles[0]?.items).toHaveLength(2)
  })

  it('orgRowStatsLine 没跑过不画 0% 成功率，跑过才拼战绩', () => {
    expect(orgRowStatsLine(agent({ stats: null }))).toBe('还没派过活')
    const line = orgRowStatsLine(
      agent({ stats: { runs7d: 3, runsTotal: 5, successRate: 0.6, lastRunStatus: 'succeeded' } }),
    )
    expect(line).toContain('派过 5 次')
    expect(line).toContain('近 7 天 3 次')
    expect(line).toContain('60%')
    expect(line).toContain('上次成功')
  })

  it('definitionIdForAgent 三套来源各有口径', () => {
    expect(definitionIdForAgent(agent({ id: 'reg1', source: 'registry' }))).toBe('reg1')
    expect(definitionIdForAgent(agent({ id: 'w1', source: 'workspace', definitionId: 'def-w1' }))).toBe('def-w1')
    expect(definitionIdForAgent(agent({ id: 'w2', source: 'workspace', definitionId: null }))).toBe('')
    expect(definitionIdForAgent(agent({ id: 's1', source: 'subagent-role', definitionId: null }))).toBe('')
  })

  it('orgRowLabel 拆标题前缀并剥重复描述', () => {
    const label = orgRowLabel({ name: '前端专家:React/Next.js', description: '前端专家:写页面' })
    expect(label.title).toBe('前端专家')
    expect(label.description).toBe('写页面')
    expect(orgRowLabel({ name: '前端专家:React', description: '' }).description).toBe('React')
  })

  it('状态标签与运行履历解析不吞异常信息', () => {
    expect(orgStatusText('active')).toBe('在用')
    expect(orgStatusText('what')).toBe('状态未知')
    expect(runStatusLabel('succeeded')).toBe('完成')
    expect(runStatusLabel('canceled')).toBe('取消')
    expect(runStatusLabel('cancelled')).toBe('取消')
    expect(runStatusTone('failed')).toBe('bad')
    expect(runStatusTone('running')).toBe('warn')

    const runs = parseDefinitionRuns([
      { id: 'r1', status: 'failed', goal: '修一个 bug', errorMessage: '超时', createdAt: '2026-12-16T01:00:00Z' },
      { status: 'succeeded' },
      null,
    ])
    expect(runs).toHaveLength(1)
    expect(runs[0]?.errorMessage).toBe('超时')
    expect(parseDefinitionRuns(undefined)).toEqual([])
  })
})