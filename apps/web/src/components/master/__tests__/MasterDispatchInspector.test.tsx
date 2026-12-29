// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('next-intl', async () => {
  const { default: zh } = await import('@ihui/i18n/messages/web/zh-CN.json')
  const lookup = (ns: string, key: string) => {
    let node: unknown = zh
    for (const part of `${ns}.${key}`.split('.')) {
      node = (node as Record<string, unknown> | undefined)?.[part]
    }
    return typeof node === 'string' ? node : key
  }
  const nsCache = new Map<string, (key: string, values?: Record<string, unknown>) => string>()
  const withNs = (ns: string) => {
    const cached = nsCache.get(ns)
    if (cached) return cached
    const fn = (key: string, values?: Record<string, unknown>) =>
      lookup(ns, key).replace(/\{(\w+)\}/g, (m, k) =>
        values && k in values ? String(values[k]) : m,
      )
    nsCache.set(ns, fn)
    return fn
  }
  return {
    useTranslations: (ns = '') => withNs(ns),
    useLocale: () => 'zh-CN',
    NextIntlClientProvider: ({ children }: { children: unknown }) => children,
  }
})

import { getAllSubagentDispatches } from '@ihui/api-client'
import {
  fetchDispatchDag,
  fetchDispatchMessages,
  fetchDispatchQuotas,
  openDispatchMessagesStream,
} from '@/lib/subagents-api'
import { MasterDispatchInspector } from '../MasterDispatchInspector'
import { __resetOverlayStack } from '@ihui/ui-react'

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
  __resetOverlayStack()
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

    expect(await screen.findByTestId('dag-graph')).toBeTruthy()
    expect(screen.getByText('DAG 可视化')).toBeTruthy()
    expect(screen.getByText('资源配额')).toBeTruthy()
    expect(screen.getByText('智能体消息')).toBeTruthy()
    expect(await screen.findByText('20,000 / 120,000')).toBeTruthy()

    await waitFor(() => {
      expect(mockDag).toHaveBeenCalledWith('disp-1')
      expect(mockQuotas).toHaveBeenCalledWith('disp-1')
      expect(mockMessages).toHaveBeenCalledWith('disp-1')
    })
  })

  it('智能体消息可在「消息 / 时间线」间切换，时间线按真实事件排出步骤轴', async () => {
    mockMessages.mockResolvedValue({
      messages: [
        {
          id: 'msg-tl-1',
          fromAgent: 'researcher',
          toAgent: 'coder',
          messageType: 'result',
          content: '时间线里的交付结果',
          timestamp: '2026-12-07T00:00:00.000Z',
        } as never,
      ],
    })
    render(<MasterDispatchInspector onClose={() => {}} />)
    fireEvent.click(await screen.findByText(dispatch.goal))

    const timelineTab = await screen.findByRole('button', { name: '时间线' })
    expect(timelineTab.getAttribute('aria-pressed')).toBe('false')
    fireEvent.click(timelineTab)

    expect(timelineTab.getAttribute('aria-pressed')).toBe('true')
    expect(await screen.findByTestId('dispatch-timeline')).toBeTruthy()
    expect(screen.getByText('派单创建')).toBeTruthy()
    expect(await screen.findByText('researcher → coder')).toBeTruthy()
    expect(screen.getByText('时间线里的交付结果')).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: '消息' }))
    expect(screen.queryByTestId('dispatch-timeline')).toBeNull()
    expect(await screen.findByText('时间线里的交付结果')).toBeTruthy()
  })

  it('没有任何消息事件时，时间线说明还没产生事件而不是一片空白', async () => {
    render(<MasterDispatchInspector onClose={() => {}} />)
    fireEvent.click(await screen.findByText(dispatch.goal))
    fireEvent.click(await screen.findByRole('button', { name: '时间线' }))

    expect(await screen.findByText(/还没有产生消息事件/)).toBeTruthy()
    expect(screen.queryByTestId('dispatch-timeline')).toBeNull()
  })

  it('消息读取失败时，切到时间线仍给出重新读取入口', async () => {
    mockMessages.mockRejectedValue(new Error('消息暂时读不到'))
    render(<MasterDispatchInspector onClose={() => {}} />)
    fireEvent.click(await screen.findByText(dispatch.goal))

    expect(await screen.findByText('消息暂时读不到')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: '时间线' }))
    expect(screen.getByText('消息暂时读不到')).toBeTruthy()
    expect(screen.queryByTestId('dispatch-timeline')).toBeNull()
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

  it('按 Esc 关掉派单实况抽屉', async () => {
    const onClose = vi.fn()
    render(<MasterDispatchInspector onClose={onClose} />)
    await screen.findByText(dispatch.goal)

    fireEvent.keyDown(document, { key: 'Escape' })
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it('DAG 读取失败时给「重新读取」，重试成功后图正常出现', async () => {
    mockDag.mockRejectedValueOnce(new Error('DAG 暂时读不到')).mockResolvedValueOnce({
      nodes: [],
      edges: [],
    } as never)
    render(<MasterDispatchInspector onClose={() => {}} />)
    fireEvent.click(await screen.findByText(dispatch.goal))

    expect(await screen.findByText('DAG 暂时读不到')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: '重新读取' }))
    expect(await screen.findByTestId('dag-graph')).toBeTruthy()
  })

  it('消息读取失败时给「重新读取」，重试成功后消息正常上屏', async () => {
    mockMessages
      .mockRejectedValueOnce(new Error('消息暂时读不到'))
      // useSmartPoll 挂载即补一拍（与首读并行），这一拍也让它失败，才留得住错误态待用户点重试
      .mockRejectedValueOnce(new Error('消息暂时读不到'))
      .mockResolvedValueOnce({
        messages: [
          {
            id: 'msg-retry-1',
            fromAgent: 'researcher',
            toAgent: 'coder',
            messageType: 'result',
            content: '重试后恢复的消息',
            timestamp: '2026-12-07T00:00:00.000Z',
          } as never,
        ],
      })
    render(<MasterDispatchInspector onClose={() => {}} />)
    fireEvent.click(await screen.findByText(dispatch.goal))

    expect(await screen.findByText('消息暂时读不到')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: '重新读取' }))
    expect(await screen.findByText('重试后恢复的消息')).toBeTruthy()
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
