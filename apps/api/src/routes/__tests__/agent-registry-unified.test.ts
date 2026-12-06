// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, it, expect } from 'vitest'
import { assembleUnifiedAgents } from '../agent-registry.js'
import type { AgentDefinitionView } from '../../services/agent-registry-service.js'

function registryItem(overrides: Partial<AgentDefinitionView> = {}): AgentDefinitionView {
  return {
    id: 'def-1',
    ownerUserId: 'user-a',
    teamId: null,
    scope: 'private',
    name: 'researcher',
    displayName: '调研员',
    description: '查资料',
    role: 'researcher',
    promptVersion: 1,
    model: null,
    temperature: '0.7',
    maxTokens: null,
    tools: ['web_search'],
    skills: [],
    permissions: {},
    memoryPolicy: {},
    budget: {},
    concurrencyLimit: 1,
    status: 'active',
    isBuiltin: false,
    isDispatchable: true,
    marketAgentId: null,
    metadata: {},
    version: 1,
    createdAt: '2026-12-01T00:00:00.000Z',
    updatedAt: '2026-12-04T00:00:00.000Z',
    deletedAt: null,
    purgeAfter: null,
    ...overrides,
  } as AgentDefinitionView
}

describe('统一智能体清单（三套体系只读合并）', () => {
  it('三源各出一项，来源标签与计数对得上', () => {
    const { items, counts } = assembleUnifiedAgents({
      registry: [registryItem()],
      workspace: [
        {
          agentId: 'ws-1',
          name: '上架机器人',
          description: '市场里的',
          status: 'published',
          updatedAt: new Date('2026-12-03T00:00:00.000Z'),
        },
      ],
      roles: [
        {
          id: 'role-1',
          ownerUserId: 'user-a',
          role: 'reviewer',
          displayName: '审稿人',
          recommendedTasks: ['看合同', '挑错'],
          updatedAt: '2026-12-02T00:00:00.000Z',
        },
      ],
    })

    expect(items).toHaveLength(3)
    expect(counts).toEqual({ registry: 1, workspace: 1, subagentRole: 1, total: 3 })
    expect(items.map((item) => item.sourceLabel).sort()).toEqual(
      ['工作台', '子智能体角色', '注册表'].sort(),
    )
  })

  it('每项只给出该源真正能做的动作', () => {
    const { items } = assembleUnifiedAgents({
      registry: [registryItem({ id: 'def-1' })],
      workspace: [
        {
          agentId: 'ws-1',
          name: 'ws',
          description: null,
          status: 'pending',
          updatedAt: new Date('2026-12-03T00:00:00.000Z'),
        },
      ],
      roles: [
        {
          id: 'role-1',
          ownerUserId: 'user-a',
          role: 'reviewer',
          displayName: '审稿人',
          recommendedTasks: [],
          updatedAt: '2026-12-02T00:00:00.000Z',
        },
      ],
    })
    const byId = new Map(items.map((item) => [item.id, item]))
    expect(byId.get('def-1')?.actions).toEqual(['chat', 'edit', 'toggle', 'delete', 'restore'])
    expect(byId.get('ws-1')?.actions).toEqual(['open', 'delete'])
    expect(byId.get('role-1')?.actions).toEqual(['open', 'delete'])
    // 工作台没写简介时给空串，避免前端对 null 再做一次判断
    expect(byId.get('ws-1')?.description).toBe('')
  })

  it('按最近改动倒序，三源混排', () => {
    const { items } = assembleUnifiedAgents({
      registry: [registryItem({ id: 'old', updatedAt: '2026-11-01T00:00:00.000Z' })],
      workspace: [
        {
          agentId: 'mid',
          name: 'mid',
          description: '',
          status: 'published',
          updatedAt: new Date('2026-12-01T00:00:00.000Z'),
        },
      ],
      roles: [
        {
          id: 'new',
          ownerUserId: 'user-a',
          role: 'reviewer',
          displayName: '新角色',
          recommendedTasks: ['甲', '乙'],
          updatedAt: '2026-12-05T00:00:00.000Z',
        },
      ],
    })
    expect(items.map((item) => item.id)).toEqual(['new', 'mid', 'old'])
    expect(items[0]?.description).toBe('甲、乙')
  })

  it('工作台项接进派单面后带 dispatchable 与机器名，未接时不带该键', () => {
    const { items } = assembleUnifiedAgents({
      registry: [],
      workspace: [
        {
          agentId: 'ws-linked',
          name: '已接的',
          description: null,
          status: 'draft',
          updatedAt: new Date('2026-12-06T00:00:00.000Z'),
          definitionName: 'ws_abc12345',
          definitionId: 'def-abc12345',
          dispatchable: true,
        },
        {
          agentId: 'ws-linked-off',
          name: '绑过但关掉开关的',
          description: null,
          status: 'draft',
          updatedAt: new Date('2026-12-05T12:00:00.000Z'),
          definitionName: 'ws_abc12345',
          definitionId: 'def-abc12345',
          dispatchable: false,
        },
        {
          agentId: 'ws-raw',
          name: '没接的',
          description: null,
          status: 'draft',
          updatedAt: new Date('2026-12-05T00:00:00.000Z'),
        },
      ],
      roles: [],
    })
    const byId = new Map(items.map((item) => [item.id, item]))
    expect(byId.get('ws-linked')?.dispatchable).toBe(true)
    expect(byId.get('ws-linked')?.definitionName).toBe('ws_abc12345')
    // 编辑提示词要用定义 id，前端不能拿 agentId 硬猜
    expect(byId.get('ws-linked')?.definitionId).toBe('def-abc12345')
    // 2026-12-06：关掉「接进总管调度」后徽章必须灭，但定义 id 仍要给，
    // 否则用户再想打开开关时连编辑抽屉都进不去。
    expect(byId.get('ws-linked-off')?.dispatchable).toBe(false)
    expect(byId.get('ws-linked-off')?.definitionId).toBe('def-abc12345')
    expect(byId.get('ws-raw') && 'dispatchable' in byId.get('ws-raw')!).toBe(false)
  })

  it('三源全空时返回空清单而不是抛错', () => {
    const { items, counts } = assembleUnifiedAgents({ registry: [], workspace: [], roles: [] })
    expect(items).toEqual([])
    expect(counts).toEqual({ registry: 0, workspace: 0, subagentRole: 0, total: 0 })
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
