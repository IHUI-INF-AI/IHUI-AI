// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { MasterCreatedAgentsPanel } from '../MasterCreatedAgentsPanel'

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

const activeDefinition = {
  id: 'd-active',
  name: 'content-planner',
  displayName: '内容策划助手',
  description: '按热点拆选题，给出可拍的口播结构。',
  scope: 'personal',
  role: 'custom',
  status: 'active',
  version: 2,
  tools: ['web_search', 'image_search'],
  isBuiltin: false,
  updatedAt: '2026-11-28T02:00:00.000Z',
}

const disabledDefinition = {
  ...activeDefinition,
  id: 'd-disabled',
  name: 'data-reviewer',
  displayName: '数据复盘助手',
  description: '汇总发布数据，指出异常。',
  status: 'disabled',
  version: 1,
  tools: ['web_search'],
  updatedAt: '2026-11-27T02:00:00.000Z',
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
  createdAt: '2026-11-27T02:00:00.000Z',
  artifactCount: 2,
}

let calls: FetchCall[] = []
let definitionItems = [activeDefinition, disabledDefinition]

beforeEach(() => {
  calls = []
  definitionItems = [activeDefinition, disabledDefinition]
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input)
      calls.push({ url, init })
      if (url.includes('/definitions?mine=1')) {
        return ok({ items: definitionItems, total: definitionItems.length })
      }
      if (url.includes('/runs?limit=100')) {
        return ok({ items: [runningRun, doneRun], total: 2 })
      }
      if (url.endsWith('/precheck-delete')) {
        return ok({ precheckToken: 'pc_token_1234567890' })
      }
      if (url.includes('/definitions/d-active') && init?.method === 'DELETE') {
        return ok({ approvalId: 'a-1', status: 'pending' })
      }
      if (url.endsWith('/approvals/a-1/approve')) {
        definitionItems = definitionItems.filter((item) => item.id !== 'd-active')
        return ok({ approval: { id: 'a-1', status: 'consumed' } })
      }
      return ok({ items: [] })
    }),
  )
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

describe('MasterCreatedAgentsPanel', () => {
  it('列当前用户创建的全部智能体，不再按总管会话裁剪', async () => {
    render(<MasterCreatedAgentsPanel />)

    await waitFor(() => expect(screen.getAllByText('内容策划助手').length).toBeGreaterThan(0))
    expect(screen.getAllByText('数据复盘助手').length).toBeGreaterThan(0)
    expect(screen.getByText('我创建的智能体')).toBeTruthy()
    expect(screen.getByText('我发起过的运行')).toBeTruthy()
    expect(screen.getByRole('heading', { name: '进行中' })).toBeTruthy()
    expect(screen.getByRole('heading', { name: '已完成' })).toBeTruthy()
    expect(screen.getByLabelText('进行中')).toBeTruthy()

    const definitionsCall = calls.find((call) => call.url.includes('/definitions?mine=1'))
    const runsCall = calls.find((call) => call.url.includes('/runs?limit=100'))
    expect(definitionsCall?.url).toContain('mine=1')
    expect(runsCall?.url).not.toContain('sessionId')
  })

  it('每个自建智能体都能停用、启用和删除', async () => {
    render(<MasterCreatedAgentsPanel />)

    await waitFor(() => expect(screen.getAllByText('内容策划助手').length).toBeGreaterThan(0))
    expect(screen.getByRole('button', { name: /停用/ })).toBeTruthy()
    expect(screen.getByRole('button', { name: /启用/ })).toBeTruthy()
    expect(screen.getAllByRole('button', { name: /删除/ }).length).toBe(2)
  })

  it('删除先输入标识确认，再预检、建审批、批准，最后从列表移除', async () => {
    render(<MasterCreatedAgentsPanel />)

    await waitFor(() => expect(screen.getByText('content-planner')).toBeTruthy())
    const cards = screen.getAllByRole('listitem')
    const firstCard = cards.find((card) => card.textContent?.includes('content-planner'))
    expect(firstCard).toBeTruthy()
    const deleteButton = within(firstCard!).getByRole('button', { name: /删除/ })
    fireEvent.click(deleteButton)

    const dialog = await screen.findByRole('dialog')
    const input = within(dialog).getByPlaceholderText('content-planner')
    fireEvent.change(input, { target: { value: 'content-planner' } })
    fireEvent.click(within(dialog).getByRole('button', { name: '确认删除' }))

    await waitFor(() => {
      const precheck = calls.find((call) => call.url.endsWith('/precheck-delete'))
      const create = calls.find(
        (call) => call.url.includes('/definitions/d-active') && call.init?.method === 'DELETE',
      )
      const approve = calls.find((call) => call.url.endsWith('/approvals/a-1/approve'))
      expect(JSON.parse(String(create?.init?.body))).toMatchObject({
        precheckToken: 'pc_token_1234567890',
      })
      expect(JSON.parse(String(approve?.init?.body))).toMatchObject({
        typedName: 'content-planner',
      })
      expect(precheck).toBeTruthy()
    })

    await waitFor(() => expect(screen.queryByText('content-planner')).toBeNull())
  })
})
