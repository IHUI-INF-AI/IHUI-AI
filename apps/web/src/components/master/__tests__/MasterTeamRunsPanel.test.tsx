// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { cleanup, fireEvent, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { renderWithIntl as render } from './intl-harness'

vi.mock('@ihui/api-client', () => ({
  getAllSubagentDispatches: vi.fn(),
  getSubagentStats: vi.fn(),
  cancelSubagentDispatch: vi.fn(),
  resumeSubagentDispatch: vi.fn(),
}))

import {
  cancelSubagentDispatch,
  getAllSubagentDispatches,
  getSubagentStats,
  resumeSubagentDispatch,
  type SubagentDispatch,
} from '@ihui/api-client'
import { MasterTeamRunsPanel } from '../MasterTeamRunsPanel'

const dispatches: SubagentDispatch[] = [
  {
    id: 'd-running',
    goal: '并行调研三个竞品',
    status: 'running',
    agentRole: 'researcher',
    orchestration: 'parallel',
    affectedFiles: [],
    createdAt: '2026-12-07T10:00:00.000Z',
    updatedAt: '2026-12-07T10:00:00.000Z',
  },
  {
    id: 'd-completed',
    goal: '写一份发布说明',
    status: 'completed',
    agentRole: 'coder',
    affectedFiles: [],
    createdAt: '2026-12-07T09:00:00.000Z',
    updatedAt: '2026-12-07T09:30:00.000Z',
    result: '发布说明已生成，包含 12 条变更。',
  },
  {
    id: 'd-failed',
    goal: '审查支付回调',
    status: 'failed',
    agentRole: 'reviewer',
    affectedFiles: [],
    createdAt: '2026-12-07T08:00:00.000Z',
    updatedAt: '2026-12-07T08:05:00.000Z',
    errorMessage: '仓库没有配置支付回调路由。',
  },
]

beforeEach(() => {
  vi.mocked(getAllSubagentDispatches).mockResolvedValue({ dispatches })
  vi.mocked(getSubagentStats).mockResolvedValue({
    active: 1,
    completed: 1,
    failed: 1,
    total: 3,
  })
  vi.mocked(cancelSubagentDispatch).mockResolvedValue({ cancelled: true })
  vi.mocked(resumeSubagentDispatch).mockResolvedValue({ resumed: true })
})

afterEach(() => {
  cleanup()
  vi.clearAllMocks()
})

describe('MasterTeamRunsPanel', () => {
  it('把总管派出去的团队任务按状态列出来，并给出汇总', async () => {
    render(<MasterTeamRunsPanel />)

    await waitFor(() => expect(screen.getByText('并行调研三个竞品')).toBeTruthy())
    expect(screen.getByText('写一份发布说明')).toBeTruthy()
    expect(screen.getByText('审查支付回调')).toBeTruthy()
    expect(screen.getByText('在跑 1 · 完成 1 · 失败 1')).toBeTruthy()
  })

  it('筛失败只剩失败项，点进去能看失败原因', async () => {
    render(<MasterTeamRunsPanel />)
    await waitFor(() => expect(screen.getByText('审查支付回调')).toBeTruthy())

    fireEvent.click(screen.getByRole('button', { name: '失败' }))

    expect(screen.getByText('审查支付回调')).toBeTruthy()
    expect(screen.queryByText('并行调研三个竞品')).toBeNull()

    fireEvent.click(screen.getByText('审查支付回调'))
    expect(screen.getByText('仓库没有配置支付回调路由。')).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: /返回团队运行/ }))
    expect(screen.queryByText('仓库没有配置支付回调路由。')).toBeNull()
    expect(screen.getByText('审查支付回调')).toBeTruthy()
  })

  it('没有派单时告诉用户怎么发起第一条', async () => {
    vi.mocked(getAllSubagentDispatches).mockResolvedValue({ dispatches: [] })
    render(<MasterTeamRunsPanel />)

    await waitFor(() => expect(screen.getByText('总管还没派过团队任务。')).toBeTruthy())
    expect(screen.getByText(/让三个智能体并行做这件事/)).toBeTruthy()
  })

  it('在跑的任务能在详情里停止，先确认再调取消接口', async () => {
    render(<MasterTeamRunsPanel />)
    await waitFor(() => expect(screen.getByText('并行调研三个竞品')).toBeTruthy())

    fireEvent.click(screen.getByText('并行调研三个竞品'))
    fireEvent.click(screen.getByRole('button', { name: '停止这个任务' }))
    expect(screen.getByText('停止这个任务？')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: '停止' }))

    await waitFor(() => expect(cancelSubagentDispatch).toHaveBeenCalledWith('d-running'))
  })

  it('失败的任务能从检查点继续', async () => {
    render(<MasterTeamRunsPanel />)
    await waitFor(() => expect(screen.getByText('审查支付回调')).toBeTruthy())

    fireEvent.click(screen.getByText('审查支付回调'))
    fireEvent.click(screen.getByRole('button', { name: '从检查点继续' }))

    await waitFor(() => expect(resumeSubagentDispatch).toHaveBeenCalledWith('d-failed'))
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
