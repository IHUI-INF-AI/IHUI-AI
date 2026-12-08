// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import {
  MasterApprovalInbox,
  approvalIdsFromMessages,
} from '@/components/master/MasterApprovalInbox'
import type { ChatMessage } from '@/stores/chat'

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

function messageWithApproval(approvalId: string, toolName = 'agent_registry'): ChatMessage {
  return {
    id: `m-${approvalId}`,
    role: 'assistant',
    content: '已生成删除审批。',
    createdAt: Date.now(),
    toolCalls: [
      {
        id: `tool-${approvalId}`,
        toolName,
        args: { action: 'delete' },
        result: {
          ok: false,
          error: {
            code: 'APPROVAL_REQUIRED',
            message: '已生成删除审批',
            details: { approvalId },
          },
        },
        status: 'error',
        isError: true,
        iteration: 1,
        serverSource: 'builtin',
      },
    ],
  } as ChatMessage
}

function jsonResponse(body: unknown, status = 200): Response {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
  } as Response
}

const APPROVAL = {
  code: 0,
  message: 'success',
  data: {
    id: '11111111-1111-4111-8111-111111111111',
    action: 'delete',
    status: 'pending',
    definitionName: '小红书文案',
    definitionVersion: 3,
    impactSnapshot: {
      findings: [{ domain: '运行记录', count: 2, hint: '会被保留' }],
    },
    expiresAt: new Date(Date.now() + 60_000).toISOString(),
  },
}

describe('approvalIdsFromMessages', () => {
  it('只挑 APPROVAL_REQUIRED 的编号，并按出现顺序去重', () => {
    const a = '11111111-1111-4111-8111-111111111111'
    const b = '22222222-2222-4222-8222-222222222222'
    const messages = [
      messageWithApproval(a),
      messageWithApproval(a),
      messageWithApproval(b),
      {
        id: 'plain',
        role: 'assistant',
        content: '普通回答',
        createdAt: Date.now(),
      } as ChatMessage,
    ]
    expect(approvalIdsFromMessages(messages)).toEqual([a, b])
  })

  it('没有工具记录时返回空数组', () => {
    expect(approvalIdsFromMessages([])).toEqual([])
  })
})

describe('MasterApprovalInbox', () => {
  it('拉到详情后显示名称；输入逐字一致才允许确认，确认后调批准接口', async () => {
    const calls: Array<{ url: string; method: string; body?: string }> = []
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string, init?: RequestInit) => {
        calls.push({
          url: String(url),
          method: init?.method ?? 'GET',
          body: typeof init?.body === 'string' ? init.body : undefined,
        })
        if (String(url).includes('/approve')) {
          return jsonResponse({ code: 0, message: 'success', data: { status: 'approved' } })
        }
        return jsonResponse(APPROVAL)
      }),
    )

    render(<MasterApprovalInbox messages={[messageWithApproval(APPROVAL.data.id)]} />)

    expect(await screen.findByText('删除「小红书文案」需要你确认')).toBeTruthy()
    expect(screen.getByText('运行记录 2 · 会被保留')).toBeTruthy()

    const confirm = screen.getByRole('button', { name: '确认删除' }) as HTMLButtonElement
    expect(confirm.disabled).toBe(true)

    fireEvent.change(screen.getByLabelText('输入智能体名称确认删除'), {
      target: { value: '小红书文案' },
    })
    expect(confirm.disabled).toBe(false)

    fireEvent.click(confirm)
    await waitFor(() => {
      expect(calls.some((call) => call.url.includes('/approve'))).toBe(true)
    })
    const approve = calls.find((call) => call.url.includes('/approve'))
    expect(approve?.method).toBe('POST')
    expect(JSON.parse(approve?.body ?? '{}')).toMatchObject({ typedName: '小红书文案' })
    expect(await screen.findByText('已确认，删除已执行。')).toBeTruthy()
  })

  it('点「不删了」只调拒绝接口，不调批准', async () => {
    const calls: string[] = []
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string, init?: RequestInit) => {
        calls.push(`${init?.method ?? 'GET'} ${String(url)}`)
        if (String(url).includes('/reject')) {
          return jsonResponse({ code: 0, message: 'success', data: { status: 'rejected' } })
        }
        return jsonResponse(APPROVAL)
      }),
    )

    render(<MasterApprovalInbox messages={[messageWithApproval(APPROVAL.data.id)]} />)
    await screen.findByText('删除「小红书文案」需要你确认')

    fireEvent.click(screen.getByRole('button', { name: '不删了' }))
    await screen.findByText('已取消，不会删除。')
    expect(calls.some((call) => call.includes('/reject'))).toBe(true)
    expect(calls.some((call) => call.includes('/approve'))).toBe(false)
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
