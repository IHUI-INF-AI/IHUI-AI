// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { AgentTeamsScreen, type AgentTeamsScreenProps } from '../AgentTeamsScreen'

afterEach(cleanup)

const t: AgentTeamsScreenProps['t'] = ((key: string) => key) as AgentTeamsScreenProps['t']

const TEST_COLOR_SCHEME: 'light' | 'dark' = 'light'

function makeProps(overrides: Partial<AgentTeamsScreenProps> = {}): AgentTeamsScreenProps {
  return {
    t,
    colorScheme: TEST_COLOR_SCHEME,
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

describe('AgentTeamsScreen 全队研讨入口', () => {
  it('队内至少两个智能体时显示全队研讨按钮，点击把输入任务交给全队', () => {
    const onDiscuss = vi.fn()
    render(<AgentTeamsScreen {...makeProps({ onDiscuss })} colorScheme={TEST_COLOR_SCHEME} />)

    const input = screen.getByPlaceholderText('agentTeamBoard.dispatchPlaceholder')
    fireEvent.change(input, { target: { value: '把本周增长方案一起讨论清楚' } })
    expect(screen.getByText('agentTeamBoard.discussHint')).toBeTruthy()
    fireEvent.click(screen.getByText('agentTeamBoard.discussAction'))
    expect(onDiscuss).toHaveBeenCalledWith('把本周增长方案一起讨论清楚')
  })

  it('只有一个智能体时不显示全队研讨，避免点了个没效果的按钮', () => {
    render(
      <AgentTeamsScreen
        {...makeProps({
          members: [
            { memberId: 'owner-1', memberKind: 'human', label: '我', roleLabel: '', isOwner: true },
            { memberId: 'agent-a', memberKind: 'agent', label: '策划助手', roleLabel: '' },
          ],
        })}
        colorScheme={TEST_COLOR_SCHEME}
      />,
    )
    expect(screen.queryByText('agentTeamBoard.discussAction')).toBeNull()
    expect(screen.queryByText('agentTeamBoard.discussHint')).toBeNull()
  })
})

describe('AgentTeamsScreen 协作总览', () => {
  it('列表页汇总进行中团队、在队成员与已解散数量，并可一键交给总管协调', () => {
    const onCoordinateMaster = vi.fn()
    render(
      <AgentTeamsScreen
        {...makeProps({
          selectedTeamId: null,
          teams: [
            {
              id: 'team-1',
              name: '增长小队',
              status: 'active',
              memberCount: 3,
              createdAtText: '12-17 09:00',
            },
            {
              id: 'team-2',
              name: '投放小队',
              status: 'active',
              memberCount: 2,
              createdAtText: '12-17 10:00',
            },
            {
              id: 'team-3',
              name: '旧项目',
              status: 'dissolved',
              memberCount: 4,
              createdAtText: '12-16 09:00',
            },
          ],
          onCoordinateMaster,
        })}
        colorScheme={TEST_COLOR_SCHEME}
      />,
    )

    const overview = screen.getByTestId('agent-teams-overview')
    const scope = within(overview)
    expect(scope.getByText('agentTeamBoard.overviewActive')).toBeTruthy()
    expect(scope.getByText('agentTeamBoard.overviewMembers')).toBeTruthy()
    expect(scope.getByText('agentTeamBoard.overviewDissolved')).toBeTruthy()
    expect(overview.textContent).toContain('2')
    expect(overview.textContent).toContain('5')
    expect(overview.textContent).toContain('1')

    fireEvent.click(screen.getByTestId('agent-teams-coordinate'))
    expect(onCoordinateMaster).toHaveBeenCalledTimes(1)
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
