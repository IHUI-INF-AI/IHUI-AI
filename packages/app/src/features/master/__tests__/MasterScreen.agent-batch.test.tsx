/** 移动端「我的智能体」：登记态条目单聊/编辑不再依赖 definitionId，批量启停入口可用。 */
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { MasterScreen, type MasterAgentSummary } from '../MasterScreen'

const baseProps = {
  messages: [],
  sending: false,
  onSend: vi.fn(),
  onNewSession: vi.fn(),
  onRefreshAgents: vi.fn(),
}

/** 后端统一清单的真实形状：登记态条目的 id 就是定义 id，不另填 definitionId。 */
const registryAgent = (id: string, name: string): MasterAgentSummary => ({
  id,
  source: 'registry',
  sourceLabel: '注册表',
  name,
  description: '按热点拆选题',
  status: 'active',
  dispatchable: null,
  definitionId: null,
  actions: ['chat', 'edit', 'toggle', 'delete', 'restore'],
})

function openAgents() {
  fireEvent.click(screen.getByLabelText('更多'))
  fireEvent.click(screen.getByLabelText('智能体'))
}

afterEach(() => {
  cleanup()
  vi.clearAllMocks()
})

describe('MasterScreen 登记态智能体的单聊与编辑入口', () => {
  it('definitionId 为空时仍以条目 id 作为定义 id 打开编辑', async () => {
    const agentDraftLoader = vi.fn(async () => null)
    render(
      <MasterScreen
        {...baseProps}
        agents={[registryAgent('def-1', '内容策划助手')]}
        agentDraftLoader={agentDraftLoader}
        agentDraftSaver={vi.fn(async () => true)}
      />,
    )
    openAgents()
    fireEvent.click(screen.getByLabelText('改提示词:内容策划助手'))
    await waitFor(() => expect(agentDraftLoader).toHaveBeenCalledWith('def-1'))
  })

  it('definitionId 为空时仍以条目 id 作为定义 id 打开单聊', () => {
    const onOpenAgentChat = vi.fn()
    render(
      <MasterScreen
        {...baseProps}
        agents={[registryAgent('def-1', '内容策划助手')]}
        onOpenAgentChat={onOpenAgentChat}
      />,
    )
    openAgents()
    fireEvent.click(screen.getByLabelText('单聊:内容策划助手'))
    expect(onOpenAgentChat).toHaveBeenCalledWith('def-1', '内容策划助手')
  })
})

describe('MasterScreen 智能体批量启停', () => {
  it('勾选登记态条目后点停用，把选中的定义 id 和动作交给宿主', async () => {
    const onToggleDefinitions = vi.fn(async () => true)
    render(
      <MasterScreen
        {...baseProps}
        agents={[registryAgent('def-1', '内容策划助手'), registryAgent('def-2', '审稿助手')]}
        agentDraftLoader={vi.fn(async () => null)}
        agentDraftSaver={vi.fn(async () => true)}
        onToggleDefinitions={onToggleDefinitions}
      />,
    )
    openAgents()
    fireEvent.click(screen.getByText('批量'))
    fireEvent.click(screen.getByLabelText('选择智能体:内容策划助手'))
    fireEvent.click(screen.getByLabelText('选择智能体:审稿助手'))
    expect(screen.getByText('已选 2 个')).toBeTruthy()
    fireEvent.click(screen.getByText('停用所选'))
    await waitFor(() =>
      expect(onToggleDefinitions).toHaveBeenCalledWith(['def-1', 'def-2'], 'disable'),
    )
  })
})