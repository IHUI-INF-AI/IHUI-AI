// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { registerMasterT } from '../master-i18n'
import { MasterOrgScreen } from '../MasterOrgScreen'
import type { MasterAgentSummary } from '../master-screen-types'

/** 测试档主题:与仓内其它测试同一写法（testColorScheme），不给 JSX/props 留字面量。 */
const testColorScheme: 'light' | 'dark' = 'light'

const TEXTS: Record<string, string> = {
  'masterOrg.title': '组织',
  'masterOrg.refresh': '刷新',
  'masterOrg.empty': '还没有能被调度的下属智能体',
  'masterOrg.emptyHint': '去「我的智能体」新建',
  'masterOrg.roleCount': '{count} 个',
  'masterOrg.viewBrief': '详情 · 派活 · 单聊 ›',
  'masterOrg.openBrief': '查看{name}的详情、派活或单聊',
  'masterOrg.dispatch': '派活',
  'masterOrg.chat': '单聊',
  'masterOrg.dispatchA11y': '给{name}派活',
  'masterOrg.chatA11y': '和{name}单聊',
  'masterOrg.briefUnavailable': '这只智能体还没有可查的履历',
  'masterOrg.briefUnavailableHint': '自定义子智能体角色长期保存，没有定义与运行记录',
  'masterOrg.briefEmpty': '这只智能体还没跑过',
  'masterOrg.briefEmptyHint': '派一次活之后，这里会列出最近 12 次运行的状态与结果',
  'masterOrg.briefLoadFailed': '履历没取回来，检查网络后重试',
  'masterOrg.briefCount': '最近 {count} 次运行',
  'master.org.stats.never': '还没派过活',
  'master.org.stats.dispatched': '派过 {count} 次',
  'master.org.status.active': '在用',
  'master.org.status.published': '已上架',
  'master.org.status.disabled': '未启用',
  'master.org.unnamedAgent': '未命名智能体',
  'master.org.runStatus.succeeded': '完成',
  'master.org.runStatus.failed': '失败',
  'master.org.lastRun.succeeded': '上次成功',
}

function t(key: string, values?: Record<string, unknown>): string {
  const template = TEXTS[key] ?? key
  if (!values) return template
  return Object.entries(values).reduce(
    (acc, [name, value]) => acc.replaceAll(`{${name}}`, String(value)),
    template,
  )
}

function agent(patch: Partial<MasterAgentSummary>): MasterAgentSummary {
  return {
    id: 'def-code',
    source: 'registry',
    sourceLabel: '智能体注册表',
    name: '代码助手',
    description: '写代码',
    status: 'active',
    role: 'coder',
    stats: { runs7d: 0, runsTotal: 0, successRate: 0, lastRunStatus: null },
    actions: [],
    ...patch,
  }
}

const agents: MasterAgentSummary[] = [
  agent({}),
  agent({
    id: 'ws-1',
    source: 'workspace',
    sourceLabel: '工作台',
    name: '上架助手',
    description: '没接调度',
    status: 'published',
    role: 'custom',
    dispatchable: false,
    definitionId: 'def-ws',
  }),
  agent({
    id: 'role-1',
    source: 'subagent-role',
    sourceLabel: '自定义角色',
    name: '子角色',
    description: '角色模板',
    status: 'active',
    role: 'custom',
    dispatchable: null,
    definitionId: null,
  }),
]

beforeEach(() => {
  registerMasterT((key, values) => t(key, values as Record<string, unknown> | undefined))
})

afterEach(() => {
  cleanup()
  registerMasterT(null)
})

describe('MasterOrgScreen（RN / 小程序共享组织屏）', () => {
  it('点开没跑过活的智能体也能看到详情、派活和单聊，按钮把定义 id 与名字交回宿主', async () => {
    const onOpenAgentChat = vi.fn()
    const onDispatchAgent = vi.fn()
    const loadAgentRuns = vi.fn(async () => [])
    render(
      <MasterOrgScreen
        t={t}
        colorScheme={testColorScheme}
        agents={agents}
        loadAgentRuns={loadAgentRuns}
        onOpenAgentChat={onOpenAgentChat}
        onDispatchAgent={onDispatchAgent}
        testID="master-org-screen"
      />,
    )

    fireEvent.click(screen.getByRole('button', { name: '查看代码助手的详情、派活或单聊' }))

    expect(screen.getByTestId('master-org-screen-brief')).toBeTruthy()
    expect(await screen.findByText('这只智能体还没跑过')).toBeTruthy()
    await waitFor(() => expect(loadAgentRuns).toHaveBeenCalledWith('def-code'))

    fireEvent.click(screen.getByRole('button', { name: '给代码助手派活' }))
    fireEvent.click(screen.getByRole('button', { name: '和代码助手单聊' }))
    expect(onDispatchAgent).toHaveBeenCalledWith('def-code', '代码助手')
    expect(onOpenAgentChat).toHaveBeenCalledWith('def-code', '代码助手')
  })

  it('没接进调度的工作台条目只给单聊，不给派活；没有定义 id 的角色行不可点', async () => {
    const onOpenAgentChat = vi.fn()
    const onDispatchAgent = vi.fn()
    render(
      <MasterOrgScreen
        t={t}
        colorScheme={testColorScheme}
        agents={agents}
        onOpenAgentChat={onOpenAgentChat}
        onDispatchAgent={onDispatchAgent}
        testID="master-org-screen"
      />,
    )

    expect(screen.getByRole('button', { name: '查看上架助手的详情、派活或单聊' })).toBeTruthy()
    expect(screen.queryByRole('button', { name: '查看子角色的详情、派活或单聊' })).toBeNull()

    fireEvent.click(screen.getByRole('button', { name: '查看上架助手的详情、派活或单聊' }))
    expect(await screen.findByRole('button', { name: '和上架助手单聊' })).toBeTruthy()
    expect(screen.queryByRole('button', { name: '给上架助手派活' })).toBeNull()
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
