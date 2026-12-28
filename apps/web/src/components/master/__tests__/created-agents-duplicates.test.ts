// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, expect, it } from 'vitest'

import type { AgentDefinitionView } from '../created-agents-card-meta'
import {
  findDuplicateAgentSummary,
  normalizeAgentNameKey,
} from '../created-agents-duplicates'

function makeAgent(
  overrides: Partial<AgentDefinitionView> & Pick<AgentDefinitionView, 'id' | 'displayName'>,
): AgentDefinitionView {
  const { id, displayName, ...rest } = overrides
  return {
    id,
    displayName,
    name: displayName,
    description: '',
    scope: 'personal',
    role: 'custom',
    status: 'active',
    version: 1,
    tools: [],
    isBuiltin: false,
    updatedAt: '2026-12-20T00:00:00.000Z',
    ...rest,
  }
}

describe('created-agents-duplicates', () => {
  it('同名归组时忽略首尾空白、连续空白与大小写', () => {
    expect(normalizeAgentNameKey('  Data   Helper  ')).toBe('data helper')
    expect(normalizeAgentNameKey('数据助手')).toBe('数据助手')
  })

  it('每组保留启用优先、派活多优先的一项，其余作为可整理项', () => {
    const summary = findDuplicateAgentSummary([
      makeAgent({ id: 'a', displayName: '数据助手', status: 'disabled' }),
      makeAgent({
        id: 'b',
        displayName: '数据助手',
        status: 'active',
        stats: { runs7d: 0, runsTotal: 3, lastRunAt: null, successRate: 1, costPoints7d: '0' },
      }),
      makeAgent({
        id: 'c',
        displayName: ' 数据助手 ',
        status: 'active',
        stats: { runs7d: 0, runsTotal: 5, lastRunAt: null, successRate: 1, costPoints7d: '0' },
      }),
      makeAgent({ id: 'd', displayName: '写作助手' }),
      makeAgent({ id: 'e', displayName: '数据助手', isBuiltin: true }),
    ])

    expect(summary.groupCount).toBe(1)
    expect(summary.groups[0]?.keepId).toBe('c')
    expect(summary.extraIds.sort()).toEqual(['a', 'b'])
  })

  it('活跃度相同时保留最近更新的，再相同则按 id 稳定排序', () => {
    const summary = findDuplicateAgentSummary([
      makeAgent({
        id: 'old',
        displayName: 'Data Helper',
        updatedAt: '2026-12-18T00:00:00.000Z',
      }),
      makeAgent({
        id: 'new',
        displayName: ' data helper ',
        updatedAt: '2026-12-23T00:00:00.000Z',
      }),
    ])

    expect(summary.groups[0]?.keepId).toBe('new')
    expect(summary.extraIds).toEqual(['old'])
  })

  it('没有同名项时返回空结果，不发任何整理动作', () => {
    const summary = findDuplicateAgentSummary([
      makeAgent({ id: 'x', displayName: '数据助手' }),
      makeAgent({ id: 'y', displayName: '写作助手' }),
      makeAgent({ id: 'z', displayName: '数据助手', isBuiltin: true }),
    ])

    expect(summary.groupCount).toBe(0)
    expect(summary.extraIds).toEqual([])
    expect(summary.groups).toEqual([])
  })
})