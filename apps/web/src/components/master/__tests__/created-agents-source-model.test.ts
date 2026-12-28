// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, expect, it } from 'vitest'

import type { AgentCreateDraft } from '../agent-create-types'
import type { AgentDefinitionView } from '../created-agents-card-meta'
import type { UnifiedAgentItem } from '../master-types'
import {
  buildCreateAgentPayload,
  collectUnifiedDetailTargets,
  staleUnifiedDetailIds,
} from '../created-agents-source-model'

function unifiedItem(
  over: Partial<UnifiedAgentItem> & { id: string; source: UnifiedAgentItem['source'] },
): UnifiedAgentItem {
  return {
    id: over.id,
    source: over.source,
    sourceLabel: over.source,
    name: over.id,
    displayName: over.id,
    description: '',
    status: 'active',
    role: 'custom',
    updatedAt: '2026-12-01T00:00:00.000Z',
    tools: [],
    actions: [],
    ...over,
  }
}

function definition(id: string, updatedAt: string): AgentDefinitionView {
  return {
    id,
    name: id,
    displayName: id,
    description: '',
    scope: 'personal',
    role: 'custom',
    status: 'active',
    version: 1,
    tools: [],
    isBuiltin: false,
    updatedAt,
  }
}

function draft(over: Partial<AgentCreateDraft> = {}): AgentCreateDraft {
  return {
    displayName: '  审稿助手  ',
    scope: 'personal',
    teamId: '',
    role: '',
    model: '  gpt-test  ',
    description: '  逐条挑错  ',
    tools: ['search'],
    skills: ['review'],
    systemPrompt: '  你是审稿助手  ',
    ...over,
  }
}

describe('created-agents-source-model', () => {
  it('明细补齐目标：注册表按自身 id，工作台只在注册表缺项时兜底 definitionId', () => {
    const targets = collectUnifiedDetailTargets([
      unifiedItem({
        id: 'reg-a',
        source: 'registry',
        updatedAt: '2026-12-02T00:00:00.000Z',
      }),
      unifiedItem({ id: 'ws-a', source: 'workspace', definitionId: 'reg-a' }),
      unifiedItem({ id: 'ws-b', source: 'workspace', definitionId: 'reg-b' }),
      unifiedItem({ id: 'ws-none', source: 'workspace', definitionId: null }),
      unifiedItem({ id: 'role-a', source: 'subagent-role' }),
    ])

    expect([...targets.entries()]).toEqual([
      ['reg-a', '2026-12-02T00:00:00.000Z'],
      ['reg-b', null],
    ])
  })

  it('工作台排在注册表前也保留注册表的 updatedAt，不被 null 覆盖', () => {
    const targets = collectUnifiedDetailTargets([
      unifiedItem({ id: 'ws-a', source: 'workspace', definitionId: 'reg-a' }),
      unifiedItem({
        id: 'reg-a',
        source: 'registry',
        updatedAt: '2026-12-03T00:00:00.000Z',
      }),
    ])

    expect(targets.get('reg-a')).toBe('2026-12-03T00:00:00.000Z')
  })

  it('只补缓存缺失或 updatedAt 变过的项；失败项 60 秒内不重复请求', () => {
    const now = 1_000_000
    const targets = new Map<string, string | null>([
      ['fresh', 'v1'],
      ['changed', 'v2'],
      ['workspace-hit', null],
      ['missing', 'v1'],
      ['cooling', 'v1'],
      ['recent', 'v1'],
    ])
    const cached = {
      fresh: definition('fresh', 'v1'),
      changed: definition('changed', 'v1'),
      'workspace-hit': definition('workspace-hit', 'any'),
    }

    expect(
      staleUnifiedDetailIds(
        targets,
        cached,
        { changed: now - 60_000, cooling: now - 60_000, recent: now - 59_999 },
        now,
      ),
    ).toEqual(['changed', 'missing', 'cooling'])
  })

  it('新建请求体：名称与字段统一 trim，空角色/模型/团队走约定缺省值', () => {
    const payload = buildCreateAgentPayload(
      draft({ scope: 'personal', teamId: 'team-should-not-send' }),
      'review-helper',
    )

    expect(payload).toEqual({
      scope: 'personal',
      name: 'review-helper',
      displayName: '审稿助手',
      description: '逐条挑错',
      role: 'custom',
      model: 'gpt-test',
      tools: ['search'],
      skills: ['review'],
      systemPrompt: '你是审稿助手',
      teamId: null,
    })
  })

  it('团队范围才带 teamId；空模型和空提示词回 undefined/null 而不是空串', () => {
    const teamPayload = buildCreateAgentPayload(
      draft({ scope: 'team', teamId: 'team-1', model: '  ', systemPrompt: '  ', description: ' ' }),
      'team-helper',
    )
    const noTeamPayload = buildCreateAgentPayload(draft({ scope: 'team', teamId: '' }), 'solo')

    expect(teamPayload.teamId).toBe('team-1')
    expect(teamPayload.model).toBeNull()
    expect(teamPayload.systemPrompt).toBeUndefined()
    expect(teamPayload.description).toBeUndefined()
    expect(noTeamPayload.teamId).toBeNull()
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
