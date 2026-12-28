// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 移动端「智能体抽屉」的删除分派回归（2026-12-06）。
 *
 * 三条来源共用一行渲染，但删除链完全不同：
 *  - 工作台条目：删市场智能体（后端连带停用它的调度定义）；
 *  - 注册表条目：删定义本身，预检 → 审批单 → 批准，进回收站 30 天可恢复；
 *  - 子智能体角色：只活在服务进程的 Map 里，没有回收站 —— 移动端不出删除。
 * 上轮按 actions 一刀切，角色条目也会出垃圾桶、点了打到 /api/agents/<角色id>；
 * 这组用例钉住「按来源分派」，任何一处串线都会红。
 */
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { MasterScreen, type MasterAgentSummary } from '../MasterScreen'

const baseProps = {
  messages: [],
  sending: false,
  onSend: vi.fn(),
  onNewSession: vi.fn(),
  onRefreshAgents: vi.fn(),
}

const workspaceAgent: MasterAgentSummary = {
  id: 'ws-1',
  source: 'workspace',
  sourceLabel: '工作台',
  name: '上架机器人',
  description: '在智能体市场里',
  status: 'published',
  dispatchable: true,
  definitionName: 'shelf-bot',
  definitionId: 'def-ws-1',
  actions: ['open', 'delete'],
}

const registryAgent: MasterAgentSummary = {
  id: 'def-1',
  source: 'registry',
  sourceLabel: '注册表',
  name: '内容策划助手',
  description: '按热点拆选题',
  status: 'active',
  dispatchable: null,
  definitionId: 'def-1',
  actions: ['chat', 'edit', 'toggle', 'delete', 'restore'],
}

const roleAgent: MasterAgentSummary = {
  id: 'role-1',
  source: 'subagent-role',
  sourceLabel: '子智能体角色',
  name: '审稿人',
  description: '看合同挑错',
  status: 'active',
  dispatchable: null,
  definitionId: null,
  actions: ['open', 'delete'],
}

/**
 * 2026-12-10 页头收敛后，低频入口收进「⋯」底部菜单：先点「更多」再点「智能体」。
 * 判据不变（仍按来源分派删除链），只补 UI 层这一步——
 * 不补就会把「入口搬家」误报成「删除链断了」。
 */
function openAgents() {
  fireEvent.click(screen.getByLabelText('更多'))
  fireEvent.click(screen.getByLabelText('智能体'))
}

afterEach(() => {
  cleanup()
  vi.clearAllMocks()
})

describe('MasterScreen 智能体抽屉的删除分派', () => {
  it('注册表条目删除走定义确认弹层，回调拿到定义 id', () => {
    const onDeleteDefinition = vi.fn()
    render(
      <MasterScreen
        {...baseProps}
        agents={[registryAgent]}
        onDeleteDefinition={onDeleteDefinition}
      />,
    )
    openAgents()
    fireEvent.click(screen.getByLabelText('删除智能体:内容策划助手'))
    expect(document.body.textContent).toContain('删除这个智能体定义?')
    fireEvent.click(screen.getByLabelText('确认删除定义'))
    expect(onDeleteDefinition).toHaveBeenCalledWith('def-1')
  })

  it('工作台条目删除仍走市场智能体确认弹层，两条链不串', () => {
    const onDeleteAgent = vi.fn()
    const onDeleteDefinition = vi.fn()
    render(
      <MasterScreen
        {...baseProps}
        agents={[workspaceAgent]}
        onDeleteAgent={onDeleteAgent}
        onDeleteDefinition={onDeleteDefinition}
      />,
    )
    openAgents()
    fireEvent.click(screen.getByLabelText('删除智能体:上架机器人'))
    expect(document.body.textContent).toContain('删除这个智能体?')
    fireEvent.click(screen.getByLabelText('确认删除'))
    expect(onDeleteAgent).toHaveBeenCalledWith('ws-1')
    expect(onDeleteDefinition).not.toHaveBeenCalled()
  })

  it('子智能体角色不出删除按钮，避免打到市场智能体端点', () => {
    render(
      <MasterScreen
        {...baseProps}
        agents={[roleAgent]}
        onDeleteAgent={vi.fn()}
        onDeleteDefinition={vi.fn()}
      />,
    )
    openAgents()
    expect(screen.queryByLabelText('删除智能体:审稿人')).toBeNull()
  })
})

describe('MasterScreen 智能体抽屉的「看详情」', () => {
  it('工作台条目出「看详情」并回传工作台智能体 id', () => {
    const onOpenAgent = vi.fn()
    render(<MasterScreen {...baseProps} agents={[workspaceAgent]} onOpenAgent={onOpenAgent} />)
    openAgents()
    fireEvent.click(screen.getByLabelText('看详情:上架机器人'))
    expect(onOpenAgent).toHaveBeenCalledWith('ws-1')
  })

  it('注册表/角色条目不出现「看详情」——它们的 id 打 AgentDetail 只会 404', () => {
    render(
      <MasterScreen
        {...baseProps}
        agents={[registryAgent, roleAgent]}
        onOpenAgent={vi.fn()}
      />,
    )
    openAgents()
    expect(screen.queryByLabelText('看详情:内容策划助手')).toBeNull()
    expect(screen.queryByLabelText('看详情:审稿人')).toBeNull()
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
