// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { getAllSubagentDispatches } from '@ihui/api-client'
import {
  fetchDispatchDag,
  fetchDispatchMessages,
  fetchDispatchQuotas,
  openDispatchMessagesStream,
} from '@/lib/subagents-api'
import { MasterDispatchInspector } from '../MasterDispatchInspector'

/** DAG 图用 @xyflow/react，jsdom 里需要尺量能力；本测试只钉数据接线，图体渲染交给组件自身测试。 */
vi.mock('@/components/subagents/DagGraph', () => ({
  DagGraph: () => <div data-testid="dag-graph" />,
}))

vi.mock('@ihui/api-client', () => ({
  getAllSubagentDispatches: vi.fn(),
}))

vi.mock('@/lib/subagents-api', () => ({
  fetchDispatchDag: vi.fn(),
  fetchDispatchQuotas: vi.fn(),
  fetchDispatchMessages: vi.fn(),
  openDispatchMessagesStream: vi.fn(),
}))

const dispatch = {
  id: 'disp-1',
  goal: '把季度数据拆给三个子智能体并行分析',
  status: 'running',
  agentRole: 'researcher',
  createdAt: '2026-12-06T01:30:00.000Z',
}

const mockList = vi.mocked(getAllSubagentDispatches)
const mockDag = vi.mocked(fetchDispatchDag)
const mockQuotas = vi.mocked(fetchDispatchQuotas)
const mockMessages = vi.mocked(fetchDispatchMessages)
const mockStream = vi.mocked(openDispatchMessagesStream)

type StreamHandlers = Parameters<typeof openDispatchMessagesStream>[1]
let streamHandlers: StreamHandlers | null = null

beforeEach(() => {
  mockList.mockResolvedValue({ dispatches: [dispatch as never] })
  mockDag.mockResolvedValue({ nodes: [], edges: [] } as never)
  mockQuotas.mockResolvedValue({
    quota: { timeoutMs: 600000, tokenQuota: 120000, maxRetries: 3 },
    used: { elapsedMs: 30000, tokensUsed: 20000, retriesUsed: 1 },
    exceeded: false,
  } as never)
  mockMessages.mockResolvedValue({ messages: [] })
  streamHandlers = null
  mockStream.mockImplementation((_id, handlers) => {
    streamHandlers = handlers
    return () => {}
  })
})

afterEach(() => {
  cleanup()
  vi.clearAllMocks()
})

describe('MasterDispatchInspector', () => {
  it('列出当前账号的派单，标题取目标原文', async () => {
    render(<MasterDispatchInspector onClose={() => {}} />)

    expect(await screen.findByText(dispatch.goal)).toBeTruthy()
    expect(screen.getByText('运行中')).toBeTruthy()
    expect(mockList).toHaveBeenCalledWith({ limit: 100 })
  })

  it('点开一条派单后同时接通 DAG、配额与消息三块', async () => {
    render(<MasterDispatchInspector onClose={() => {}} />)
    fireEvent.click(await screen.findByText(dispatch.goal))

    // 2026-12-07 详情拆三段 Tab:概览(DAG+配额)/ 步骤时间轴 / 消息
    expect(screen.getByRole('tab', { name: '概览' })).toBeTruthy()
    expect(screen.getByRole('tab', { name: '步骤时间轴' })).toBeTruthy()
    expect(screen.getByRole('tab', { name: '消息' })).toBeTruthy()

    expect(await screen.findByTestId('dag-graph')).toBeTruthy()
    expect(screen.getByText('DAG 可视化')).toBeTruthy()
    expect(screen.getByText('资源配额')).toBeTruthy()
    expect(await screen.findByText('20,000 / 120,000')).toBeTruthy()

    // 消息在三块接口里照旧要拉,切到消息 Tab 才上屏
    fireEvent.click(screen.getByRole('tab', { name: '消息' }))
    expect(await screen.findByText('智能体消息')).toBeTruthy()

    await waitFor(() => {
      expect(mockDag).toHaveBeenCalledWith('disp-1')
      expect(mockQuotas).toHaveBeenCalledWith('disp-1')
      expect(mockMessages).toHaveBeenCalledWith('disp-1')
    })
  })

  it('列表接口失败时给出重试入口而不是空白', async () => {
    mockList.mockRejectedValue(new Error('服务开小差'))
    render(<MasterDispatchInspector onClose={() => {}} />)

    expect(await screen.findByText(/服务开小差/)).toBeTruthy()
    expect(screen.getByRole('button', { name: '重试' })).toBeTruthy()
  })

  it('详情优先走真 SSE：服务端推一帧就上屏，onDone 表示这条流收口', async () => {
    render(<MasterDispatchInspector onClose={() => {}} />)
    fireEvent.click(await screen.findByText(dispatch.goal))

    await waitFor(() => expect(mockStream).toHaveBeenCalled())
    expect(mockStream.mock.calls[0]![0]).toBe('disp-1')
    expect(streamHandlers).not.toBeNull()

    // 消息块在独立 Tab(2026-12-07),先切过去再验 SSE 上屏
    fireEvent.click(screen.getByRole('tab', { name: '消息' }))

    act(() => {
      streamHandlers!.onMessages([
        {
          id: 'msg-sse-1',
          fromAgent: 'researcher',
          toAgent: 'coder',
          messageType: 'result',
          content: 'SSE 推来的第一条',
          timestamp: '2026-12-07T00:00:00.000Z',
        } as never,
      ])
    })

    expect(await screen.findByText('SSE 推来的第一条')).toBeTruthy()

    act(() => {
      streamHandlers!.onDone?.()
    })
    // onDone 只把轮询还回来，不清空已经收到的消息
    expect(screen.getByText('SSE 推来的第一条')).toBeTruthy()
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
