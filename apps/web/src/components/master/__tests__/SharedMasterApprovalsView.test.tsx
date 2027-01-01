// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * Web 原生「待你确认」统一队列契约测试（Y1-Q2-01，2027-01-01）。
 *
 * 守的是四件事：① 取数走 /api/master/pending-decisions；② 行内一键确认/驳回
 * 按条目自带端点与 body 提交（审批单仍带逐字 typedName）；③ 运行中决策点「去处理」
 * 切会话并打开对话；④ 预检摘要漂移时展示「内容已变，请重新发起」。
 */
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const h = vi.hoisted(() => ({
  push: vi.fn(),
  setConversationId: vi.fn(),
  refresh: vi.fn(),
}))

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string, values?: Record<string, unknown>) => {
    if (values && typeof values.name === 'string') return `${key}:${values.name}`
    return key
  },
}))
vi.mock('next/navigation', () => ({ useRouter: () => ({ push: h.push }) }))
vi.mock('@/stores/chat', () => ({
  useChatStore: (sel: (s: { setConversationId: typeof h.setConversationId }) => unknown) =>
    sel({ setConversationId: h.setConversationId }),
}))
vi.mock('@/hooks/use-master-pending-count', () => ({
  refreshMasterPendingCount: h.refresh,
}))

import { SharedMasterApprovalsView } from '../SharedMasterApprovalsView'

const fetchMock = vi.fn()

beforeEach(() => {
  vi.stubGlobal('fetch', fetchMock)
  fetchMock.mockReset()
  h.push.mockReset()
  h.setConversationId.mockReset()
  h.refresh.mockReset()
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

function jsonResponse(data: unknown) {
  const body = JSON.stringify({ code: 0, message: 'ok', data })
  return {
    ok: true,
    status: 200,
    headers: new Headers({ 'content-type': 'application/json' }),
    text: async () => body,
    json: async () => JSON.parse(body),
  }
}

function queuePayload() {
  return {
    total: 3,
    counts: { registry: 1, master: 1, runtime: 1 },
    items: [
      {
        id: 'a1',
        kind: 'agent_delete',
        source: 'registry',
        title: '删除智能体「小周」',
        summary: '将移入回收站保留 30 天',
        detail: '',
        createdAt: '2027-01-01T08:00:00Z',
        expiresAt: null,
        confirmable: true,
        confirmEndpoint: '/api/agent-registry/approvals/a1/approve',
        confirmBody: { typedName: '小周', reason: '总管批准' },
        rejectEndpoint: '/api/agent-registry/approvals/a1/reject',
        rejectBody: { typedName: '小周', reason: '总管驳回' },
        definitionName: '小周',
      },
      {
        id: 'tool:mc_0123456789abcdef0123',
        kind: 'memory_update',
        source: 'master',
        title: '更新一条长期记忆',
        summary: '记住李总偏好简洁汇报',
        detail: '偏好：先给结论',
        createdAt: '2027-01-01T07:00:00Z',
        expiresAt: null,
        confirmable: true,
        confirmEndpoint: '/api/master/pending-decisions/tool/mc_0123456789abcdef0123/confirm',
        confirmBody: {},
        rejectEndpoint: '/api/master/pending-decisions/tool/mc_0123456789abcdef0123/reject',
        rejectBody: {},
      },
      {
        id: 'rt1',
        kind: 'tool_approval',
        source: 'runtime',
        title: '工具审批',
        summary: 'run_command: git push',
        detail: '',
        createdAt: '2027-01-01T06:00:00Z',
        expiresAt: null,
        confirmable: false,
        sessionId: 'conv-1',
      },
    ],
  }
}

describe('SharedMasterApprovalsView（统一待拍板队列）', () => {
  it('取到统一队列后按条渲染标题、摘要与类型', async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse(queuePayload()))
    render(<SharedMasterApprovalsView />)

    await waitFor(() => {
      expect(screen.getByText('删除智能体「小周」')).toBeTruthy()
    })
    expect(screen.getByText('更新一条长期记忆')).toBeTruthy()
    expect(screen.getByText('run_command: git push')).toBeTruthy()
    expect(screen.getByTestId('master-approvals-item-list').children).toHaveLength(3)
  })

  it('行内一键确认：按条目端点与 body 提交并刷新列表与全局计数', async () => {
    const second = queuePayload()
    second.items = second.items.filter((item) => item.id !== 'a1')
    second.total = 2
    fetchMock
      .mockResolvedValueOnce(jsonResponse(queuePayload()))
      .mockResolvedValueOnce(jsonResponse({ success: true }))
      .mockResolvedValueOnce(jsonResponse(second))

    render(<SharedMasterApprovalsView />)
    await waitFor(() => expect(screen.getByText('删除智能体「小周」')).toBeTruthy())

    fireEvent.click(screen.getAllByTestId('master-approvals-item-confirm')[0]!)
    await waitFor(() => {
      const calls = fetchMock.mock.calls as Array<[string, RequestInit?]>
      expect(
        calls.some(
          ([url, init]) =>
            String(url).endsWith('/api/agent-registry/approvals/a1/approve') &&
            String(init?.body).includes('"typedName":"小周"'),
        ),
      ).toBe(true)
    })
    expect(h.refresh).toHaveBeenCalledTimes(1)
    await waitFor(() => expect(screen.queryByText('删除智能体「小周」')).toBeNull())
  })

  it('运行中决策点「去处理」切会话并打开对话', async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse(queuePayload()))
    render(<SharedMasterApprovalsView />)
    await waitFor(() => expect(screen.getByText('run_command: git push')).toBeTruthy())

    fireEvent.click(screen.getByTestId('master-approvals-item-open'))
    expect(h.setConversationId).toHaveBeenCalledWith('conv-1')
    expect(h.push).toHaveBeenCalledWith('/chat')
  })

  it('预检摘要漂移（CONFIRMATION_STALE）时提示重新发起', async () => {
    fetchMock
      .mockResolvedValueOnce(jsonResponse(queuePayload()))
      .mockResolvedValueOnce({
        ok: false,
        status: 409,
        headers: new Headers({ 'content-type': 'application/json' }),
        text: async () =>
          JSON.stringify({ code: 409, message: 'CONFIRMATION_STALE: 预检内容已变化', data: null }),
      })

    render(<SharedMasterApprovalsView />)
    await waitFor(() => expect(screen.getAllByTestId('master-approvals-item-confirm')).toHaveLength(2))

    fireEvent.click(screen.getAllByTestId('master-approvals-item-confirm')[1]!)
    await waitFor(() => expect(fetchMock.mock.calls.length).toBeGreaterThanOrEqual(2))
    await waitFor(() => expect(screen.getByRole('alert').textContent).toBe('stale'))
    expect(h.refresh).not.toHaveBeenCalled()
  })
})
