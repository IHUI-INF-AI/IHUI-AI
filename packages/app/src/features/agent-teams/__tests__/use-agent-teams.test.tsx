// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { act, renderHook, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import type { AgentTeamInboxEntry, AgentTeamListRow, AgentTeamView } from '@ihui/shared/agent-teams'
import type { AgentTeamsApi } from '../use-agent-teams'
import { useAgentTeams } from '../use-agent-teams'

const NOW = '2026-12-17T10:00:00+08:00'

const TEAM_VIEW: AgentTeamView = {
  team: {
    id: 'team-1',
    ownerId: 'user-1',
    name: '增长小队',
    status: 'active',
    createdAt: NOW,
    dissolvedAt: null,
  },
  members: [
    {
      id: 'm-owner',
      teamId: 'team-1',
      memberKind: 'human',
      memberId: 'user-1',
      role: 'lead',
      joinedAt: NOW,
      leftAt: null,
    },
    {
      id: 'm-agent',
      teamId: 'team-1',
      memberKind: 'agent',
      memberId: 'agent-1',
      role: 'member',
      joinedAt: NOW,
      leftAt: null,
    },
  ],
}

const ROW: AgentTeamListRow = {
  team: TEAM_VIEW.team,
  memberCount: 2,
}

const INBOX: AgentTeamInboxEntry[] = [
  {
    id: 'e1',
    teamId: 'team-1',
    fromMemberKind: 'agent',
    fromMemberId: 'agent-1',
    toMemberKind: 'human',
    toMemberId: 'user-1',
    kind: 'message',
    payload: { text: '第一轮调研已完成，等你确认下一步' },
    readAt: null,
    createdAt: NOW,
  },
]

function makeApi(overrides: Partial<AgentTeamsApi> = {}): AgentTeamsApi {
  return {
    listTeams: vi.fn(async () => ({ items: [ROW] })),
    createTeam: vi.fn(async () => TEAM_VIEW),
    getTeam: vi.fn(async () => TEAM_VIEW),
    dissolveTeam: vi.fn(async () => ({ ...TEAM_VIEW.team, status: 'dissolved' as const })),
    addMember: vi.fn(async () => undefined),
    removeMember: vi.fn(async () => undefined),
    listInbox: vi.fn(async () => ({ entries: INBOX })),
    sendMessage: vi.fn(async () => ({ dispatch: { state: 'pending' } })),
    markAllRead: vi.fn(async () => ({ marked: 1 })),
    listAgents: vi.fn(async () => [
      { id: 'agent-1', label: '增长策划' },
      { id: 'agent-2', label: '文案写手' },
    ]),
    ...overrides,
  }
}

describe('useAgentTeams 共享状态层', () => {
  it('加载团队与候选智能体，选中后打开团队详情和通讯并归属未读', async () => {
    const api = makeApi()
    const { result } = renderHook(() => useAgentTeams(api))

    await waitFor(() => expect(result.current.teams).toHaveLength(1))
    expect(result.current.teams[0]).toMatchObject({
      id: 'team-1',
      name: '增长小队',
      status: 'active',
      memberCount: 2,
    })
    expect(api.listTeams).toHaveBeenCalledWith({ includeDissolved: true, limit: 50 })

    act(() => {
      result.current.onSelectTeam('team-1')
    })
    await waitFor(() => expect(result.current.selectedTeamId).toBe('team-1'))
    await waitFor(() => expect(result.current.entries).toHaveLength(1))
    expect(result.current.entries[0]).toMatchObject({
      fromLabel: '增长策划',
      direction: 'in',
      unread: true,
      text: '第一轮调研已完成，等你确认下一步',
    })
    expect(result.current.unreadOwnCount).toBe(1)
    expect(result.current.members.map((m) => m.label)).toEqual(['我', '增长策划'])
    expect(result.current.memberCandidates).toEqual([{ memberId: 'agent-2', label: '文案写手' }])
  })

  it('派单会带幂等键并要求服务端真的执行，已读后重拉通讯', async () => {
    const api = makeApi()
    const { result } = renderHook(() => useAgentTeams(api))

    await waitFor(() => expect(result.current.teams).toHaveLength(1))
    act(() => {
      result.current.onSelectTeam('team-1')
    })
    await waitFor(() => expect(result.current.entries).toHaveLength(1))

    act(() => {
      result.current.onDispatch('整理本周复盘', 'agent-1')
    })
    await waitFor(() => expect(api.sendMessage).toHaveBeenCalled())
    const call = vi.mocked(api.sendMessage).mock.calls[0]
    expect(call?.[0]).toBe('team-1')
    expect(call?.[1]).toMatchObject({
      toMemberKind: 'agent',
      toMemberId: 'agent-1',
      text: '整理本周复盘',
      dispatch: true,
    })
    expect(call?.[1]?.idempotencyKey).toContain('team-')
    await waitFor(() =>
      expect(result.current.notice).toBe('已交给这个智能体,它的回复会出现在团队通讯里。'),
    )

    act(() => {
      result.current.onMarkAllRead()
    })
    await waitFor(() => expect(api.markAllRead).toHaveBeenCalledWith('team-1'))
    await waitFor(() => expect(result.current.notice).toBe('已把 1 条标成已读。'))
  })

  it('解散需要二次确认，第一次只提示、第二次才真正调用接口', async () => {
    const api = makeApi()
    const { result } = renderHook(() => useAgentTeams(api))

    await waitFor(() => expect(result.current.teams).toHaveLength(1))
    act(() => {
      result.current.onSelectTeam('team-1')
    })
    await waitFor(() => expect(result.current.entries).toHaveLength(1))

    act(() => {
      result.current.onDissolve()
    })
    expect(api.dissolveTeam).not.toHaveBeenCalled()
    expect(result.current.notice).toBe('再点一次确认解散。')

    act(() => {
      result.current.onDissolve()
    })
    await waitFor(() => expect(api.dissolveTeam).toHaveBeenCalledWith('team-1'))
    await waitFor(() => expect(result.current.notice).toBe('团队已解散。'))
    await waitFor(() => expect(result.current.selectedTeamId).toBeNull())
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
