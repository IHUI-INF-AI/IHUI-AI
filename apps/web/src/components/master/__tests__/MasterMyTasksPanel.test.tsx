// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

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
    expect(screen.getByRole('heading', { name: '已完成' })).toBeTruthy()
    expect(screen.getByLabelText('进行中')).toBeTruthy()

    const runsCall = calls.find((call) => call.url.includes('/runs?limit=100'))
    expect(runsCall?.url).not.toContain('sessionId')
  })

  it('任务控制并进本页，不再单独开一个任务运行入口', async () => {
    render(<MasterMyTasksPanel />)

    await waitFor(() => expect(screen.getByText('拆三个今天的选题')).toBeTruthy())
    fireEvent.click(screen.getByText('卡住的任务？按编号精确控制'))

    await waitFor(() => expect(screen.getByRole('heading', { name: '精确控制某条任务' })).toBeTruthy())
    expect(screen.getByPlaceholderText('粘贴任务编号')).toBeTruthy()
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
    const children = [
      child('a', 1, 'architect'),
      child('b', 2, 'coder'),
      child('c', 3, 'reviewer'),
    ]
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
          return ok({
            items: steps[match[1]].map((payload) => ({ type: 'step', payload })),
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
})

