// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 「@智能体」候选源的筛选判据（2026-12-14）。
 *
 * 真实数据长什么样（生产账号现读）：统一清单 137 条 = 注册表 11 条 + 工作台 126 条，
 * 工作台那 126 条全是市场模板且 `dispatchable` 为空，总管派不动它们。
 * 第一版没筛，浮层里 136 行——真正的 10 只被模板淹掉，功能等于废。
 * 所以这里钉住三件事：只留派得动的、去掉总管自己、把「名称:用途」拆成两行。
 */
import { describe, expect, it } from 'vitest'

import { toMentionOptions } from '@/hooks/use-mention-agents'
import type { UnifiedAgentItem, UnifiedAgentPayload } from '@/components/master/master-types'

function item(over: Partial<UnifiedAgentItem>): UnifiedAgentItem {
  return {
    id: over.id ?? 'id-' + (over.name ?? 'x'),
    source: 'registry',
    sourceLabel: '注册表',
    name: over.name ?? 'x',
    displayName: over.displayName ?? '',
    description: over.description ?? '',
    status: 'active',
    role: '',
    updatedAt: '',
    tools: [],
    actions: [],
    ...over,
  } as UnifiedAgentItem
}

function payload(items: UnifiedAgentItem[]): UnifiedAgentPayload {
  return {
    items,
    counts: { registry: 0, workspace: 0, subagentRole: 0, total: items.length },
    degraded: [],
    note: '',
  }
}

describe('@智能体候选:只端上派得动的', () => {
  it('注册表 11 只去掉总管 = 10 只', () => {
    const items = [
      ...['frontend-dev', 'devops', 'architect', 'researcher', 'reviewer'].map((n) =>
        item({ name: n, displayName: n + ':用途' }),
      ),
      item({ name: 'master', displayName: '总管', role: 'custom' }),
    ]
    const out = toMentionOptions(payload(items))
    expect(out).toHaveLength(5)
    expect(out.map((o) => o.name)).not.toContain('总管')
  })

  it('工作台模板(dispatchable 为空)一律不列 —— 真实 126 条就是这种', () => {
    const items = Array.from({ length: 5 }, (_, i) =>
      item({
        id: 'ws' + i,
        source: 'workspace',
        sourceLabel: '工作台',
        name: '[视频]模板' + i,
        displayName: '[视频]模板' + i,
        status: 'published',
      }),
    )
    expect(toMentionOptions(payload(items))).toHaveLength(0)
  })

  it('已接进派单面的工作台智能体保留,并标出来源', () => {
    const out = toMentionOptions(
      payload([
        item({
          id: 'ws1',
          source: 'workspace',
          sourceLabel: '工作台',
          name: '小红书二创',
          displayName: '小红书二创:写种草笔记',
          status: 'published',
          dispatchable: true,
        }),
      ]),
    )
    expect(out).toEqual([{ id: 'ws1', name: '小红书二创', detail: '工作台 · 写种草笔记' }])
  })

  it('「名称:用途」拆两行,name 只留名称', () => {
    const out = toMentionOptions(
      payload([
        item({
          id: 'a1',
          name: 'security-auditor',
          displayName: '安全审计专家:OWASP Top 10/CWE 检测,熟悉 RCE/SSRF/SQL注入/XSS 等漏洞模式',
        }),
      ]),
    )
    expect(out[0].name).toBe('安全审计专家')
    expect(out[0].detail).toContain('OWASP Top 10')
    expect(out[0].detail).not.toContain('安全审计专家')
  })

  it('停用/归档/已删的不给点名', () => {
    const out = toMentionOptions(
      payload([
        item({ id: 'd1', name: '停用的', status: 'disabled' }),
        item({ id: 'd2', name: '归档的', status: 'archived' }),
        item({ id: 'd3', name: '删掉的', status: 'deleted' }),
        item({ id: 'd4', name: '在用的', status: 'active' }),
      ]),
    )
    expect(out.map((o) => o.name)).toEqual(['在用的'])
  })

  it('同名只留一只(注册表与工作台重复条目)', () => {
    const out = toMentionOptions(
      payload([
        item({ id: 'r1', name: '代码助手', displayName: '代码助手:写代码' }),
        item({ id: 'w1', source: 'workspace', name: '代码助手', displayName: '代码助手:写代码', dispatchable: true }),
      ]),
    )
    expect(out).toHaveLength(1)
    expect(out[0].id).toBe('r1')
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
