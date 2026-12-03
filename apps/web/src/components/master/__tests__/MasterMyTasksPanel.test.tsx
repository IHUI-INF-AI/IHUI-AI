// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { MasterMyTasksPanel } from '../MasterMyTasksPanel'

interface FetchCall {
  url: string
  init?: RequestInit
}

function ok(data: unknown) {
  return {
    ok: true,
    json: async () => ({ code: 0, message: 'ok', data }),
  }
}

const runningRun = {
  id: 'run-1',
  definitionName: '内容策划助手',
  goal: '拆三个今天的选题',
  status: 'running',
  mode: 'single',
  createdAt: '2026-11-28T02:00:00.000Z',
  startedAt: null,
  endedAt: null,
  artifactCount: 0,
  errorMessage: null,
}

const doneRun = {
  ...runningRun,
  id: 'run-2',
  definitionName: '数据复盘助手',
  goal: '复盘上周发布数据',
  status: 'succeeded',
  parentRunId: 'parent-run-1',
  createdAt: '2026-11-27T02:00:00.000Z',
  artifactCount: 2,
}

let calls: FetchCall[] = []

beforeEach(() => {
  calls = []
  window.localStorage.clear()
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input)
      calls.push({ url, init })
      if (url.includes('/runs?limit=100')) {
        return ok({ items: [runningRun, doneRun], total: 2 })
      }
      return ok({ items: [] })
    }),
  )
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

describe('MasterMyTasksPanel', () => {
  it('列当前账号发起过的全部运行，不按 sessionId 裁剪', async () => {
    render(<MasterMyTasksPanel />)

    await waitFor(() => expect(screen.getByText('拆三个今天的选题')).toBeTruthy())
    expect(screen.getByText('复盘上周发布数据')).toBeTruthy()
    expect(screen.getByText('子任务')).toBeTruthy()
    expect(screen.getByRole('heading', { name: '我的任务' })).toBeTruthy()
    expect(screen.getByRole('heading', { name: '进行中' })).toBeTruthy()
    expect(screen.getByRole('heading', { name: '已成功' })).toBeTruthy()
    expect(screen.getByLabelText('进行中')).toBeTruthy()

    const runsCall = calls.find((call) => call.url.includes('/runs?limit=100'))
    expect(runsCall?.url).not.toContain('sessionId')
  })

  it('任务控制并进本页，不再单独开一个任务运行入口', async () => {
    render(<MasterMyTasksPanel />)

    await waitFor(() => expect(screen.getByText('拆三个今天的选题')).toBeTruthy())
    fireEvent.click(screen.getByText('卡住的任务？按编号精确控制'))

    await waitFor(() =>
      expect(screen.getByRole('heading', { name: '精确控制某条任务' })).toBeTruthy(),
    )
    expect(screen.getByPlaceholderText('粘贴任务编号')).toBeTruthy()
  })

  it('把失败单独列出来，不混进已成功', async () => {
    const failedRun = {
      ...runningRun,
      id: 'run-failed',
      goal: '生成失败的一次任务',
      status: 'failed',
      errorMessage: '模型超时',
    }
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL) => {
        const url = String(input)
        if (url.includes('/runs?limit=100')) {
          return ok({ items: [failedRun], total: 1 })
        }
        return ok({ items: [] })
      }),
    )

    render(<MasterMyTasksPanel />)
    await waitFor(() => expect(screen.getByText(/模型超时/)).toBeTruthy())
    expect(screen.getByRole('heading', { name: '失败' })).toBeTruthy()
    expect(screen.getByText('没跑成')).toBeTruthy()
    expect(screen.queryByText(/e2e-delete-ui/i)).toBeNull()
  })

  it('从任务卡片点控制时自动带入 runId，不用手工复制', async () => {
    render(<MasterMyTasksPanel />)
    await waitFor(() =>
      expect(screen.getAllByRole('button', { name: '控制' }).length).toBeGreaterThan(0),
    )
    const controlButton = screen.getAllByRole('button', { name: '控制' })[0]
    if (!controlButton) throw new Error('control button not found')
    fireEvent.click(controlButton)

    await waitFor(() => {
      expect((screen.getByLabelText('runId') as HTMLInputElement).value).toBe('run-1')
    })
  })

  it('任务详情留在本页，能看到完整目标和任务编号', async () => {
    render(<MasterMyTasksPanel />)
    await waitFor(() =>
      expect(screen.getAllByRole('button', { name: '详情' }).length).toBeGreaterThan(0),
    )
    fireEvent.click(screen.getAllByRole('button', { name: '详情' })[0] as HTMLElement)

    expect(screen.getByText('任务详情')).toBeTruthy()
    expect(screen.getByText('完整目标')).toBeTruthy()
    expect(screen.getByText('run-1')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: '关闭' }))
    expect(screen.queryByText('任务详情')).toBeNull()
  })

  it('按任务名搜索时只列匹配结果', async () => {
    render(<MasterMyTasksPanel />)
    await waitFor(() => expect(screen.getByText('拆三个今天的选题')).toBeTruthy())
    fireEvent.change(screen.getByPlaceholderText('搜索任务'), { target: { value: '复盘' } })

    expect(screen.getByRole('heading', { name: '搜索结果' })).toBeTruthy()
    expect(screen.getByText('复盘上周发布数据')).toBeTruthy()
    expect(screen.queryByText('拆三个今天的选题')).toBeNull()
  })

  it('把 hierarchical 的父 run、3 个任务和每任务 2 个子智能体展示成树', async () => {
    const parent = {
      id: 'hier-parent-1',
      definitionName: 'researcher',
      goal: '用三个对话任务验证总管真实运行链路',
      status: 'succeeded',
      mode: 'decomposed',
      createdAt: '2026-11-29T09:07:22.667Z',
      startedAt: '2026-11-29T09:07:22.667Z',
      endedAt: '2026-11-29T09:09:12.547Z',
      artifactCount: 0,
      errorMessage: null,
      metadata: {
        source: 'master_tools.agent_ops.dispatch',
        hierarchy: 'conversation_tasks',
        requestedMode: 'hierarchical',
        dispatchPayload: { maxConversationTasks: 3, maxSubTasks: 2 },
      },
    }
    const child = (suffix: string, index: number, lead: string) => ({
      ...parent,
      id: `hier-child-${suffix}`,
      parentRunId: parent.id,
      goal: `对话任务${index}的检查目标`,
      definitionName: lead,
      metadata: {
        source: 'master_tools.agent_ops.dispatch.hierarchical',
        conversationTaskIndex: index,
        leadAgent: lead,
        requestedMode: 'hierarchical',
      },
    })
    const children = [child('a', 1, 'architect'), child('b', 2, 'coder'), child('c', 3, 'reviewer')]
    const steps: Record<string, Array<{ agent: string; status: string; durationMs: number }>> = {
      'hier-child-a': [
        { agent: 'debugger', status: 'succeeded', durationMs: 9000 },
        { agent: 'writer', status: 'succeeded', durationMs: 12000 },
      ],
      'hier-child-b': [
        { agent: 'tester', status: 'succeeded', durationMs: 15000 },
        { agent: 'reviewer', status: 'succeeded', durationMs: 18000 },
      ],
      'hier-child-c': [
        { agent: 'architect', status: 'succeeded', durationMs: 21000 },
        { agent: 'researcher', status: 'succeeded', durationMs: 24000 },
      ],
    }

    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL) => {
        const url = String(input)
        if (url.includes('/runs?limit=100')) {
          return ok({ items: [parent, ...children], total: 4 })
        }
        const match = url.match(/\/runs\/(hier-child-[abc])\/logs/)
        if (match) {
          const stepKey = match[1] as keyof typeof steps
          const stepItems = steps[stepKey] ?? []
          return ok({
            items: stepItems.map((payload) => ({ type: 'step', payload })),
          })
        }
        return ok({ items: [] })
      }),
    )

    render(<MasterMyTasksPanel />)

    await waitFor(() => expect(screen.getByText('总管派发 · 任务分解')).toBeTruthy())
    expect(screen.getByText('总管拆成 3 个任务 · 共 6 个子智能体')).toBeTruthy()
    expect(screen.getByText('任务一')).toBeTruthy()
    expect(screen.getByText('任务二')).toBeTruthy()
    expect(screen.getByText('任务三')).toBeTruthy()
    expect(screen.getAllByText('调试员').length).toBeGreaterThan(0)
    expect(screen.getAllByText('文案').length).toBeGreaterThan(0)
    expect(screen.getAllByText('测试员').length).toBeGreaterThan(0)
    expect(screen.getAllByText('架构师').length).toBeGreaterThan(0)
    expect(screen.getAllByText('调研员').length).toBeGreaterThan(0)
    expect(screen.getAllByText('任务1的检查目标').length).toBeGreaterThan(0)
    expect(screen.getAllByText('任务2的检查目标').length).toBeGreaterThan(0)
    expect(screen.getAllByText('任务3的检查目标').length).toBeGreaterThan(0)
  })

  it('任务分解下父任务和所有子任务都收尾后弹窗确认，并可从列表清除这组记录', async () => {
    const parent = {
      id: 'finished-parent',
      definitionName: '内容策划助手',
      goal: '整理一批已经结束的选题任务',
      status: 'succeeded',
      mode: 'decomposed',
      createdAt: '2026-11-29T09:07:22.667Z',
      startedAt: '2026-11-29T09:07:22.667Z',
      endedAt: '2026-11-29T09:09:12.547Z',
      artifactCount: 1,
      errorMessage: null,
      metadata: {
        source: 'master_tools.agent_ops.dispatch',
        hierarchy: 'conversation_tasks',
        requestedMode: 'hierarchical',
        masterSessionId: 'master-session-1',
        dispatchPayload: { maxConversationTasks: 2, maxSubTasks: 1 },
      },
    }
    const child = {
      ...parent,
      id: 'finished-child',
      parentRunId: parent.id,
      goal: '子任务：核对选题结果',
      status: 'succeeded',
      metadata: {
        source: 'master_tools.agent_ops.dispatch.hierarchical',
        conversationTaskIndex: 1,
        leadAgent: 'reviewer',
        requestedMode: 'hierarchical',
      },
    }

    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
        const url = String(input)
        calls.push({ url, init })
        if (url.includes('/runs?limit=100')) {
          return ok({ items: [parent, child], total: 2 })
        }
        if (url.includes('/runs/hide')) {
          return ok({ hidden: 2, skipped: 0 })
        }
        if (url.includes('/runs/finished-child/logs')) {
          return ok({ items: [] })
        }
        return ok({ items: [] })
      }),
    )

    render(<MasterMyTasksPanel />)

    await waitFor(() => expect(screen.getByRole('dialog')).toBeTruthy())
    expect(screen.getByText('这组任务已经全部收尾')).toBeTruthy()
    expect(screen.getByText(/下的 1 个任务、1 个子智能体都已结束/)).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: '清除这组记录' }))

    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(screen.queryByText('总管派发 · 任务分解')).toBeNull()
    expect(
      calls.some(
        (call) =>
          call.url.includes('/api/v1/ai/agents/sessions/master-session-1') &&
          call.init?.method === 'DELETE',
      ),
    ).toBe(true)
    const hideCall = calls.find((call) => call.url.includes('/api/agent-registry/runs/hide'))
    expect(hideCall?.init?.method).toBe('POST')
    expect(String(hideCall?.init?.body)).toContain('finished-parent')
    expect(String(hideCall?.init?.body)).toContain('finished-child')
    const hiddenIds = JSON.parse(window.localStorage.getItem('ihui.master.hiddenRunIds') ?? '[]')
    expect(hiddenIds).toContain('finished-parent')
    expect(hiddenIds).toContain('finished-child')
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
