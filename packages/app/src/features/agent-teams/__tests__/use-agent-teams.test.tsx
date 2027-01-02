// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { act, renderHook, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import type { AgentTeamInboxEntry, AgentTeamListRow, AgentTeamView } from '@ihui/shared/agent-teams'
import type { TFunction } from '../../../types'
import type { AgentTeamsApi } from '../use-agent-teams'
import { INBOX_POLL_MS, useAgentTeams } from '../use-agent-teams'

const NOW = '2026-12-17T10:00:00+08:00'

const TEST_TEXT: Record<string, string> = {
  'agentTeams.createNotice': '已建好「{name}」。',
  'agentTeams.confirmDissolve': '再点一次确认解散。',
  'agentTeams.dissolved': '团队已解散。',
  'agentTeams.dispatchFailed': '派单没有送达：{reason}',
  'agentTeams.unknownReason': '未知原因',
  'agentTeams.dispatchSkipped': '这次没有派给智能体：{reason}',
  'agentTeams.reasonUnspecified': '原因未说明',
  'agentTeams.dispatchNotice': '已交给这个智能体，它的回复会出现在团队通讯里。',
  'agentTeams.discussFailed': '全队研讨没有启动：{reason}',
  'agentTeams.discussSkippedFallback': '这次没有启动全队研讨。',
  'agentTeams.discussNoticeAll': '已交给全队智能体，回复会自动出现在团队通讯里。',
  'agentTeams.discussNoticeRounds':
    '已交给全队智能体，自动 {rounds} 轮研讨，回复会自动出现在团队通讯里。',
  'agentTeams.discussNoticeAgents': '已交给全队 {count} 个智能体，回复会自动出现在团队通讯里。',
  'agentTeams.discussNoticeAgentsRounds':
    '已交给全队 {count} 个智能体，自动 {rounds} 轮研讨，回复会自动出现在团队通讯里。',
  'agentTeams.markedRead': '已把 {count} 条标成已读。',
  'agentTeams.nothingUnread': '没有需要标的未读。',
  'agentTeams.me': '我',
  'agentTeams.discussionSummary': '全队研讨汇总',
  'agentTeamBoard.handoffSuccess': '产物已转交，回执在团队通讯里。',
}

const testT: TFunction = (key, values) =>
  (TEST_TEXT[key] ?? key).replace(/\{(\w+)\}/g, (_, name: string) => String(values?.[name] ?? ''))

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
    discussTeam: vi.fn(async () => ({
      discussion: { state: 'pending', agents: 2, rounds: 2 },
    })),
    handoffTeam: vi.fn(async () => ({})),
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
    const { result } = renderHook(() => useAgentTeams(api, testT))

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
    const { result } = renderHook(() => useAgentTeams(api, testT))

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
      expect(result.current.notice).toBe('已交给这个智能体，它的回复会出现在团队通讯里。'),
    )

    act(() => {
      result.current.onMarkAllRead()
    })
    await waitFor(() => expect(api.markAllRead).toHaveBeenCalledWith('team-1'))
    await waitFor(() => expect(result.current.notice).toBe('已把 1 条标成已读。'))
  })

  it('全队研讨带上幂等键启动两轮接力，被跳过时直说原因', async () => {
    const api = makeApi()
    const { result } = renderHook(() => useAgentTeams(api, testT))

    await waitFor(() => expect(result.current.teams).toHaveLength(1))
    act(() => {
      result.current.onSelectTeam('team-1')
    })
    await waitFor(() => expect(result.current.entries).toHaveLength(1))

    act(() => {
      result.current.onDiscuss('把本周增长方案一起讨论清楚')
    })
    await waitFor(() => expect(api.discussTeam).toHaveBeenCalled())
    expect(vi.mocked(api.discussTeam).mock.calls[0]?.[0]).toBe('team-1')
    expect(vi.mocked(api.discussTeam).mock.calls[0]?.[1]).toMatchObject({
      text: '把本周增长方案一起讨论清楚',
    })
    expect(vi.mocked(api.discussTeam).mock.calls[0]?.[1]?.idempotencyKey).toContain('discuss-')
    await waitFor(() =>
      expect(result.current.notice).toBe(
        '已交给全队 2 个智能体，自动 2 轮研讨，回复会自动出现在团队通讯里。',
      ),
    )

    vi.mocked(api.discussTeam).mockResolvedValueOnce({
      discussion: {
        state: 'skipped',
        reason: '团队里只有 1 个智能体，直接在下面留言派单给它就行。',
      },
    })
    act(() => {
      result.current.onDiscuss('再试一次')
    })
    await waitFor(() =>
      expect(result.current.notice).toBe('团队里只有 1 个智能体，直接在下面留言派单给它就行。'),
    )
  })

  it('选中团队后定时自动刷新通讯，后台回复不用手点刷新就会出现', async () => {
    const api = makeApi()
    const { result, unmount } = renderHook(() => useAgentTeams(api, testT))
    await waitFor(() => expect(result.current.teams).toHaveLength(1))

    // 只在选队之后接管定时器：避免影响 waitFor 自己的轮询。
    const callbacks: Array<() => void> = []
    const setIntervalSpy = vi.spyOn(globalThis, 'setInterval').mockImplementation(((
      fn: () => void,
    ) => {
      callbacks.push(fn)
      return 0 as unknown as ReturnType<typeof setInterval>
    }) as typeof setInterval)
    const clearIntervalSpy = vi
      .spyOn(globalThis, 'clearInterval')
      .mockImplementation((() => undefined) as typeof clearInterval)
    const flush = async () => {
      for (let i = 0; i < 8; i += 1) await Promise.resolve()
    }
    try {
      act(() => {
        result.current.onSelectTeam('team-1')
      })
      await act(async () => {
        await flush()
      })
      expect(result.current.entries).toHaveLength(1)

      // 模拟一个轮询周期后后台才写入的接力回复。
      vi.mocked(api.listInbox).mockResolvedValueOnce({
        entries: [
          ...INBOX,
          {
            ...INBOX[0]!,
            id: 'e2',
            payload: { text: '第二轮接力结果已写回' },
          },
          {
            ...INBOX[0]!,
            id: 'e3',
            fromMemberKind: 'human',
            fromMemberId: 'user-1',
            toMemberKind: 'human',
            toMemberId: 'user-1',
            kind: 'system',
            payload: { text: '全队研讨汇总：2 轮 · 2 名成员', teamDiscussionSummary: true },
          },
        ],
      })
      const tick = callbacks[callbacks.length - 1]
      expect(tick).toBeTypeOf('function')
      await act(async () => {
        tick?.()
        await flush()
      })
      expect(result.current.entries).toHaveLength(3)
      expect(result.current.entries[1]?.text).toBe('第二轮接力结果已写回')
      // 自动汇总的系统条目不显示成“我”发的，而是醒目的「全队研讨汇总」。
      expect(result.current.entries[2]).toMatchObject({
        fromLabel: '全队研讨汇总',
        direction: 'system',
      })
      expect(INBOX_POLL_MS).toBe(5000)
      unmount()
    } finally {
      setIntervalSpy.mockRestore()
      clearIntervalSpy.mockRestore()
    }
  })

  it('产物转交调用 handoffTeam 并刷新团队通讯，成功给出回执提示', async () => {
    const api = makeApi()
    const { result } = renderHook(() => useAgentTeams(api, testT))

    await waitFor(() => expect(result.current.teams).toHaveLength(1))
    act(() => {
      result.current.onSelectTeam('team-1')
    })
    await waitFor(() => expect(result.current.entries).toHaveLength(1))
    const inboxCallsBefore = vi.mocked(api.listInbox).mock.calls.length

    await act(async () => {
      result.current.onHandoff('reports/final.md', 'agent-1', 'a'.repeat(64))
      await Promise.resolve()
    })

    expect(api.handoffTeam).toHaveBeenCalledWith(
      'team-1',
      expect.objectContaining({
        artifactPath: 'reports/final.md',
        sha256: 'a'.repeat(64),
        toMember: 'agent-1',
        idempotencyKey: expect.stringContaining('handoff'),
      }),
    )
    await waitFor(() => expect(result.current.notice).toBe('产物已转交，回执在团队通讯里。'))
    expect(vi.mocked(api.listInbox).mock.calls.length).toBeGreaterThan(inboxCallsBefore)
  })

  it('转交失败重试复用同一幂等键，换了产物路径才换新键', async () => {
    const handoffTeam = vi
      .fn()
      .mockRejectedValueOnce(new Error('NETWORK_DOWN'))
      .mockResolvedValue({})
      .mockResolvedValue({})
    const api = makeApi({ handoffTeam })
    const { result } = renderHook(() => useAgentTeams(api, testT))

    await waitFor(() => expect(result.current.teams).toHaveLength(1))
    act(() => {
      result.current.onSelectTeam('team-1')
    })
    await waitFor(() => expect(result.current.entries).toHaveLength(1))

    await act(async () => {
      await result.current.onHandoff('reports/final.md', 'agent-1')
    })
    await waitFor(() => expect(result.current.error).toBeTruthy())
    await act(async () => {
      await result.current.onHandoff('reports/final.md', 'agent-1')
    })
    await act(async () => {
      await result.current.onHandoff('reports/other.md', 'agent-1')
    })

    const keys = vi
      .mocked(api.handoffTeam)
      .mock.calls.map((call) => (call[1] as { idempotencyKey?: string }).idempotencyKey)
    expect(keys).toHaveLength(3)
    expect(keys[0]).toBeTruthy()
    expect(keys[1]).toBe(keys[0])
    expect(keys[2]).not.toBe(keys[0])
  })

  it('解散需要二次确认，第一次只提示、第二次才真正调用接口', async () => {
    const api = makeApi()
    const { result } = renderHook(() => useAgentTeams(api, testT))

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
