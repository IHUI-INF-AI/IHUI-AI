// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
// 中枢面板判据闸(2026-11-30,个人智能体批次 1c)。
//
// 覆盖:空态、四档渲染与未读点、提交成功反馈、云机 409 反馈、读失败(无旧数据)。
// 只判"看见了什么"和"点了发出去什么",不判样式像素。

import * as React from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string, values?: Record<string, unknown>) =>
    values ? `${key}:${JSON.stringify(values)}` : key,
}))

vi.mock('@ihui/api-client', () => ({
  getHubInbox: vi.fn(),
  syncHubInbox: vi.fn(),
  sendHubTurn: vi.fn(),
  markHubItemRead: vi.fn(),
}))

import type { HubInboxView, HubWorkItem } from '@ihui/api-client'
import { getHubInbox, markHubItemRead, sendHubTurn } from '@ihui/api-client'
import { HubInboxPanel } from '../hub-inbox-panel'

const mockedInbox = vi.mocked(getHubInbox)
const mockedTurn = vi.mocked(sendHubTurn)
const mockedMarkRead = vi.mocked(markHubItemRead)

function item(overrides: Partial<HubWorkItem> = {}): HubWorkItem {
  return {
    id: 'wi-1',
    ownerUserId: 'user-a',
    ticketId: 'ticket-1',
    parentId: null,
    title: '把首页轮播间距改小',
    goal: '把首页轮播间距改小',
    stage: 'working',
    attention: null,
    channel: 'web',
    workspaceId: null,
    workspacePath: null,
    executor: 'local',
    machineId: null,
    conversationId: null,
    resultSummary: null,
    artifacts: [],
    unread: true,
    createdAt: '2026-11-30T10:00:00.000Z',
    startedAt: null,
    endedAt: null,
    updatedAt: '2026-11-30T10:00:00.000Z',
    ...overrides,
  }
}

function view(overrides: Partial<HubInboxView> = {}): HubInboxView {
  return {
    needsPerson: [],
    working: [],
    idle: [],
    ended: [],
    counts: { needsPerson: 0, working: 0, idle: 0, ended: 0, unread: 0, total: 0 },
    ...overrides,
  }
}

function renderPanel() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    React.createElement(
      QueryClientProvider,
      { client: queryClient },
      React.createElement(HubInboxPanel),
    ),
  )
}

afterEach(() => {
  cleanup()
})

beforeEach(() => {
  vi.clearAllMocks()
  mockedInbox.mockResolvedValue(view())
})

describe('HubInboxPanel', () => {
  it('收件箱全空时画空态,不画四档骨架', async () => {
    renderPanel()
    expect(await screen.findByTestId('hub-empty')).toBeDefined()
    expect(screen.queryByTestId('hub-groups')).toBeNull()
  })

  it('有数据时按四档分组,未读项画点', async () => {
    mockedInbox.mockResolvedValue(
      view({
        needsPerson: [item({ id: 'wi-a', title: '确认发布文案', stage: 'person', unread: true })],
        working: [item({ id: 'wi-b', title: '跑回归', stage: 'working', unread: false })],
        counts: { needsPerson: 1, working: 1, idle: 0, ended: 0, unread: 1, total: 2 },
      }),
    )
    renderPanel()
    expect(await screen.findByTestId('hub-group-needsPerson')).toBeDefined()
    expect(screen.getByTestId('hub-group-working')).toBeDefined()
    expect(screen.getByText('确认发布文案')).toBeDefined()
    expect(screen.getByText('跑回归')).toBeDefined()
    expect(screen.getAllByTestId('hub-unread').length).toBe(1)
  })

  it('提交一句话:带上 web 端与轮次号,拿到记一笔的反馈', async () => {
    mockedTurn.mockResolvedValue({
      disposition: 'noted',
      reason: 'record_marker',
      destination: 'record',
      matched: ['记一下'],
      ticketId: null,
      item: null,
      counts: { needsPerson: 0, working: 0, idle: 0, ended: 1, unread: 1, total: 1 },
      dispatched: [],
    })
    renderPanel()
    fireEvent.change(screen.getByTestId('hub-input'), { target: { value: '记一下:下周交材料' } })
    fireEvent.click(screen.getByTestId('hub-submit'))

    await waitFor(() => expect(mockedTurn).toHaveBeenCalledTimes(1))
    const payload = mockedTurn.mock.calls[0]?.[0]
    expect(payload?.text).toBe('记一下:下周交材料')
    expect(payload?.channel).toBe('web')
    expect(typeof payload?.clientTurnId).toBe('string')
    expect((payload?.clientTurnId ?? '').length).toBeGreaterThan(0)

    const feedback = await screen.findByTestId('hub-feedback')
    expect(feedback.textContent).toContain('noted')
    expect(screen.getByTestId('hub-input')).toHaveProperty('value', '')
  })

  it('云机未上线(409)时不画通用报错,画"云机没接上"', async () => {
    mockedTurn.mockRejectedValue(Object.assign(new Error('cloud not ready'), { status: 409 }))
    renderPanel()
    fireEvent.change(screen.getByTestId('hub-input'), { target: { value: '在云机上跑一下' } })
    fireEvent.click(screen.getByTestId('hub-submit'))

    const feedback = await screen.findByTestId('hub-feedback')
    expect(feedback.textContent).toContain('cloudUnavailable')
  })

  it('点"标为已读"只发那一条的 id,不动档位', async () => {
    mockedInbox.mockResolvedValue(
      view({
        working: [item({ id: 'wi-r', title: '跑回归', stage: 'working', unread: true })],
        counts: { needsPerson: 0, working: 1, idle: 0, ended: 0, unread: 1, total: 1 },
      }),
    )
    renderPanel()
    const markButton = await screen.findByTestId('hub-mark-read')
    fireEvent.click(markButton)
    await waitFor(() => expect(mockedMarkRead).toHaveBeenCalledWith('wi-r'))
    // 档位仍是在跑:已读不是"这件事结束了"。
    expect(screen.getByTestId('hub-group-working')).toBeDefined()
  })

  it('读失败且没有旧数据时画错误态,输入框仍在(人能重试)', async () => {
    mockedInbox.mockRejectedValue(Object.assign(new Error('boom'), { status: 500 }))
    renderPanel()
    expect(await screen.findByTestId('hub-read-failed')).toBeDefined()
    expect(screen.getByTestId('hub-input')).toBeDefined()
  })
})
