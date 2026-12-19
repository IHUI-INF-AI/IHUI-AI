// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, expect, it } from 'vitest'

import type { AgentTeamsTeamRow } from '@ihui/rn-app/features/agent-teams/AgentTeamsScreen'
import { buildTeamCoordinationPrompt, summarizeAgentTeams } from '../team-coordination'

const TEAMS: AgentTeamsTeamRow[] = [
  { id: 't1', name: '内容组', status: 'active', memberCount: 3, createdAtText: '10:00' },
  { id: 't2', name: '投放组', status: 'active', memberCount: 2, createdAtText: '11:00' },
  { id: 't3', name: '旧项目', status: 'dissolved', memberCount: 4, createdAtText: '09:00' },
]

describe('team-coordination', () => {
  it('总览只统计进行中团队的在队成员，并单列已解散数量', () => {
    expect(summarizeAgentTeams(TEAMS)).toEqual({
      activeCount: 2,
      totalMembers: 5,
      dissolvedCount: 1,
    })
  })

  it('协调提示词带上团队名称、成员数与催办/接管要求', () => {
    const prompt = buildTeamCoordinationPrompt(TEAMS)
    expect(prompt).toContain('2 支进行中团队')
    expect(prompt).toContain('5 名成员')
    expect(prompt).toContain('「内容组」3 人')
    expect(prompt).toContain('「投放组」2 人')
    expect(prompt).not.toContain('旧项目')
    expect(prompt).toContain('催办和接管')
  })

  it('团队超过 6 支时只列前 6 个名字并注明总数', () => {
    const many: AgentTeamsTeamRow[] = Array.from({ length: 8 }, (_, i) => ({
      id: `t${i}`,
      name: `团队${i + 1}`,
      status: 'active' as const,
      memberCount: 1,
      createdAtText: '10:00',
    }))
    const prompt = buildTeamCoordinationPrompt(many)
    expect(prompt).toContain('团队6」1 人')
    expect(prompt).not.toContain('团队7')
    expect(prompt).toContain('等 8 支')
  })
})
