// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { AgentTeamsScreen, type AgentTeamsScreenProps } from '../AgentTeamsScreen'

afterEach(cleanup)

const t: AgentTeamsScreenProps['t'] = ((key: string) => key) as AgentTeamsScreenProps['t']

function makeProps(overrides: Partial<AgentTeamsScreenProps> = {}): AgentTeamsScreenProps {
  return {
    t,
    colorScheme: 'light',
    teams: [
      {
        id: 'team-1',
        name: '增长小队',
        status: 'active',
        memberCount: 3,
        createdAtText: '12-17 09:00',
      },
    ],
    selectedTeamId: 'team-1',
    onSelectTeam: vi.fn(),
    onBackToList: vi.fn(),
    loading: false,
    error: null,
    notice: null,
    onRefresh: vi.fn(),
    creating: false,
    onCreate: vi.fn(),
    members: [
      {
        memberId: 'owner-1',
        memberKind: 'human',
        label: '我',
        roleLabel: '',
        isOwner: true,
      },
      { memberId: 'agent-a', memberKind: 'agent', label: '策划助手', roleLabel: '' },
      { memberId: 'agent-b', memberKind: 'agent', label: '分析助手', roleLabel: '' },
    ],
    memberCandidates: [],
    adding: false,
    onAddMember: vi.fn(),
    onRemoveMember: vi.fn(),
    entries: [],
    inboxLoading: false,
    unreadOwnCount: 0,
    readingAll: false,
    onMarkAllRead: vi.fn(),
    onRefreshInbox: vi.fn(),
    dispatching: false,
    onDispatch: vi.fn(),
    discussing: false,
    onDiscuss: vi.fn(),
    handingOff: false,
    onHandoff: vi.fn(),
    dissolving: false,
    onDissolve: vi.fn(),
    ...overrides,
  }
}

describe('AgentTeamsScreen 产物转交', () => {
  it('转交失败保留路径与摘要，成功后清空输入', async () => {
    let resolveFirst: (ok: boolean) => void = () => {}
    const onHandoff = vi
      .fn()
      .mockImplementationOnce(
        () =>
          new Promise<boolean>((resolve) => {
            resolveFirst = resolve
          }),
      )
      .mockResolvedValueOnce(true)
    render(<AgentTeamsScreen {...makeProps({ onHandoff })} />)

    fireEvent.change(screen.getByTestId('agent-teams-handoff-path'), {
      target: { value: 'reports/a.md' },
    })
    fireEvent.change(screen.getByTestId('agent-teams-handoff-sha'), {
      target: { value: 'a'.repeat(64) },
    })
    fireEvent.click(screen.getByTestId('agent-teams-handoff-submit'))

    expect(onHandoff).toHaveBeenCalledWith('reports/a.md', 'agent-a', 'a'.repeat(64))
    expect((screen.getByTestId('agent-teams-handoff-path') as HTMLInputElement).value).toBe(
      'reports/a.md',
    )
    resolveFirst(false)
    await waitFor(() =>
      expect((screen.getByTestId('agent-teams-handoff-path') as HTMLInputElement).value).toBe(
        'reports/a.md',
      ),
    )

    fireEvent.click(screen.getByTestId('agent-teams-handoff-submit'))
    await waitFor(() =>
      expect((screen.getByTestId('agent-teams-handoff-path') as HTMLInputElement).value).toBe(''),
    )
    expect((screen.getByTestId('agent-teams-handoff-sha') as HTMLInputElement).value).toBe('')
  })
})
