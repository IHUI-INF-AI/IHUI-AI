// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'

/**
 * 移动端总管是李总在手机上唯一的入口：四个页签必须留在页内，
 * 不能再把人送回桌面布局；派活后要回到对话去接手这份草稿。
 */
vi.mock('@/components/master/MasterChatPanel', () => ({
  MasterChatPanel: ({ initialSessionId }: { initialSessionId?: string }) => (
    <div data-testid="chat-panel">{initialSessionId ? `会话:${initialSessionId}` : '新会话'}</div>
  ),
}))

vi.mock('@/components/master/MasterCreatedAgentsPanel', () => ({
  MasterCreatedAgentsPanel: ({ onDispatched }: { onDispatched?: () => void }) => (
    <div data-testid="agents-panel">
      <button type="button" onClick={onDispatched}>
        派活
      </button>
    </div>
  ),
}))

vi.mock('@/components/master/MasterMyTasksPanel', () => ({
  MasterMyTasksPanel: ({ masterName }: { masterName?: string }) => (
    <div data-testid="tasks-panel">{masterName ?? ''}</div>
  ),
}))

vi.mock('@/components/master/MasterTeamRunsPanel', () => ({
  MasterTeamRunsPanel: () => <div data-testid="teams-panel" />,
}))

vi.mock('@/components/shared-agent-teams-page', () => ({
  SharedAgentTeamsPage: () => <div data-testid="teams-collab-panel" />,
}))

import MobileMasterPage from '../page'

beforeEach(() => {
  window.localStorage.clear()
})

afterEach(cleanup)

describe('移动端总管工作区', () => {
  it('默认停在对话，四个页签都在页内', async () => {
    render(<MobileMasterPage />)
    expect(await screen.findByTestId('chat-panel')).toBeTruthy()
    for (const label of ['对话', '智能体', '任务', '团队']) {
      expect(screen.getByRole('button', { name: label })).toBeTruthy()
    }
    expect(screen.queryByTestId('agents-panel')).toBeNull()
  })

  it('切到智能体后对话仍然挂着，草稿不会因为切页签丢', async () => {
    render(<MobileMasterPage />)
    await screen.findByTestId('chat-panel')
    fireEvent.click(screen.getByRole('button', { name: '智能体' }))
    expect(screen.getByTestId('agents-panel')).toBeTruthy()
    // 对话面板还在 DOM 里，只是被隐藏。
    expect(screen.getByTestId('chat-panel')).toBeTruthy()
    expect(screen.getByTestId('chat-panel').parentElement?.className).toContain('hidden')
  })

  it('派活后自动切回对话', async () => {
    render(<MobileMasterPage />)
    await screen.findByTestId('chat-panel')
    fireEvent.click(screen.getByRole('button', { name: '智能体' }))
    fireEvent.click(screen.getByRole('button', { name: '派活' }))
    expect(screen.getByTestId('chat-panel').parentElement?.className).toContain('h-full')
  })

  it('恢复上次会话 id', async () => {
    window.localStorage.setItem('ihui.master.mobile.session', 'sess-42')
    render(<MobileMasterPage />)
    await waitFor(() => expect(screen.getByTestId('chat-panel').textContent).toContain('sess-42'))
  })

  it('团队页签里能在派单流水和协作团队之间切换', async () => {
    render(<MobileMasterPage />)
    await screen.findByTestId('chat-panel')
    fireEvent.click(screen.getByRole('button', { name: '团队' }))

    expect(await screen.findByTestId('teams-panel')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: '协作团队' }))
    expect(screen.getByTestId('teams-collab-panel')).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: '派单流水' }))
    expect(screen.getByTestId('teams-panel')).toBeTruthy()
    expect(screen.queryByTestId('teams-collab-panel')).toBeNull()
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
