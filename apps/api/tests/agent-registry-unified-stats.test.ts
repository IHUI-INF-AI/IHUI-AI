// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 统一智能体视图 · 战绩透传锁（2026-12-06）。
 *
 * 背景：`listAgentDefinitions` 早就把「跑过几次、近 7 天成功率、最近结局」算好了，
 * 但 `/unified` 组装时没往 registry 项上抄，前端卡片只能显示"派过 N 次"——
 * 典型的「造好没装车」。本锁钉住：有 stats 必须原样透传，没有就不能凭空造键。
 */
import { describe, it, expect } from 'vitest'

import { assembleUnifiedAgents } from '../src/routes/agent-registry'
import type { AgentDefinitionView } from '../src/services/agent-registry-service'

function registryRow(overrides: Record<string, unknown> = {}): AgentDefinitionView {
  return {
    id: '11111111-1111-1111-1111-111111111111',
    name: 'weekly-reporter',
    displayName: '周报整理员',
    description: '把一周消息整理成周报',
    role: 'researcher',
    status: 'active',
    scope: 'personal',
    updatedAt: '2026-12-06T00:00:00.000Z',
    tools: ['search_web'],
    ...overrides,
  } as unknown as AgentDefinitionView
}

describe('assembleUnifiedAgents stats', () => {
  it('把注册表战绩原样透传到统一项', () => {
    const stats = {
      runs7d: 5,
      runsTotal: 9,
      successRate: 0.8,
      costPoints7d: 12,
      lastRunAt: '2026-12-05T08:00:00.000Z',
      lastRunStatus: 'succeeded' as const,
    }

    const payload = assembleUnifiedAgents({
      registry: [registryRow({ stats })],
      workspace: [],
      roles: [],
    })

    const item = payload.items.find((row) => row.source === 'registry')
    expect(item?.stats).toEqual(stats)
  })

  it('没有战绩时不造 stats 键（前端据此判断"还没跑过"）', () => {
    const payload = assembleUnifiedAgents({
      registry: [registryRow()],
      workspace: [],
      roles: [],
    })

    const item = payload.items.find((row) => row.source === 'registry')
    expect(item).toBeTruthy()
    expect('stats' in (item ?? {})).toBe(false)
  })

  it('工作台与自定义角色项不携带注册表战绩', () => {
    const payload = assembleUnifiedAgents({
      registry: [],
      workspace: [
        {
          agentId: '22222222-2222-2222-2222-222222222222',
          name: '市场智能体',
          description: '',
          status: 'published',
          updatedAt: '2026-12-06T00:00:00.000Z',
          dispatchable: false,
        } as never,
      ],
      roles: [
        {
          id: 'cr_1',
          role: 'copywriter',
          displayName: '文案',
          systemPrompt: '',
          skills: [],
          recommendedTasks: ['写推文'],
          createdAt: '2026-12-06T00:00:00.000Z',
          updatedAt: '2026-12-06T00:00:00.000Z',
        } as never,
      ],
    })

    for (const item of payload.items) {
      expect('stats' in item).toBe(false)
    }
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
