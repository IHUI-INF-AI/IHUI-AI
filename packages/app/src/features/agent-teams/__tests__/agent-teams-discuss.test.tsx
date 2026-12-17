// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { cleanup, fireEvent, render, screen } from '@testing-library/react'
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
    dissolving: false,
    onDissolve: vi.fn(),
    ...overrides,
  }
}

describe('AgentTeamsScreen 全队研讨入口', () => {
  it('队内至少两个智能体时显示全队研讨按钮，点击把输入任务交给全队', () => {
    const onDiscuss = vi.fn()
    render(<AgentTeamsScreen {...makeProps({ onDiscuss })} />)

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
      />,
    )
    expect(screen.queryByText('agentTeamBoard.discussAction')).toBeNull()
    expect(screen.queryByText('agentTeamBoard.discussHint')).toBeNull()
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
