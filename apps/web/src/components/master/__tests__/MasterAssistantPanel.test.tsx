// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('../MasterChatPanel', () => ({
  MasterChatPanel: () => <div data-testid="master-chat-panel-stub" />,
}))

// 体检读数走共享轮询源；单测里直接给一份快照，不由测试去碰轮询定时器。
const healthState = vi.hoisted(() => ({ critical: 0 }))
vi.mock('@/hooks/use-master-health', () => ({
  useMasterHealth: () => ({
    windowDays: 7,
    since: '2026-12-11T00:00:00.000Z',
    generatedAt: '2026-12-18T00:00:00.000Z',
    counts: { agents: 3, healthy: 2, watch: 0, critical: healthState.critical, idle: 1 },
    rows: [],
    unavailable: false,
    settled: true,
  }),
}))

import { MasterAssistantPanel } from '../MasterAssistantPanel'

beforeEach(() => {
  healthState.critical = 0
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input)
      if (url.includes('/api/master/profile') && init?.method === 'PUT') {
        const body = JSON.parse(String(init.body ?? '{}')) as { displayName?: string }
        return {
          ok: true,
          json: async () => ({
            code: 0,
            message: 'ok',
            data: { displayName: body.displayName, maxLength: 24, isCustom: true },
          }),
        }
      }
      if (url.includes('/api/master/profile')) {
        return {
          ok: true,
          json: async () => ({
            code: 0,
            message: 'ok',
            data: { displayName: '总管', maxLength: 24, isCustom: false },
          }),
        }
      }
      if (url.includes('/api/agent-registry/runs')) {
        return {
          ok: true,
          json: async () => ({ code: 0, message: 'ok', data: { items: [], total: 2 } }),
        }
      }
      return {
        ok: true,
        json: async () => ({ code: 0, message: 'ok', data: { items: [{ id: 'a1' }] } }),
      }
    }),
  )
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

describe('MasterAssistantPanel', () => {
  it('总管就在 AI 面板里:身份卡 + 去工作区的快捷入口', async () => {
    render(<MasterAssistantPanel />)

    await waitFor(() => expect(screen.getByRole('heading', { name: '总管' })).toBeTruthy())
    expect(screen.getByTestId('master-open-artifacts').textContent).toContain('当前对话产物')
    expect(screen.getByTestId('master-open-agents').textContent).toContain('我的智能体')
    expect(screen.getByTestId('master-open-tasks').textContent).toContain('我的任务')
    expect(screen.getByTestId('master-open-approvals').textContent).toContain('待你确认')
    expect(screen.getByTestId('master-open-teams').textContent).toContain('协作团队')
    expect(screen.getByTestId('master-open-approvals').textContent).toContain('1')
    // 正在干活的角标与"待你确认"分开：一个是要我拍板，一个是替我跑着。
    await waitFor(() =>
      expect(screen.getByTestId('master-running-badge').textContent).toContain('2'),
    )
  })

  it('有角标的入口自动顶到最前：待你确认第一、我的任务第二，不被横滑挡住', async () => {
    render(<MasterAssistantPanel />)
    await waitFor(() =>
      expect(screen.getByTestId('master-running-badge').textContent).toContain('2'),
    )
    const approvals = screen.getByTestId('master-open-approvals')
    const tasks = screen.getByTestId('master-open-tasks')
    const artifacts = screen.getByTestId('master-open-artifacts')
    const comesBefore = (a: Element, b: Element) =>
      Boolean(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING)
    expect(comesBefore(approvals, tasks)).toBe(true)
    expect(comesBefore(tasks, artifacts)).toBe(true)
    expect(comesBefore(approvals, artifacts)).toBe(true)
  })

  it('快捷工具条带体检与经营账本入口：有红灯时体检带角标并顶到前面', async () => {
    healthState.critical = 2
    render(<MasterAssistantPanel />)

    await waitFor(() => expect(screen.getByRole('heading', { name: '总管' })).toBeTruthy())
    // 体检与账本就在同一条横滑工具条上，链接直接落到工作区的对应页签。
    expect(screen.getByTestId('master-open-health').getAttribute('href')).toBe(
      '/master?view=health',
    )
    expect(screen.getByTestId('master-open-ledger').getAttribute('href')).toBe(
      '/master?view=ledger',
    )
    expect(screen.getByTestId('master-health-badge').textContent).toBe('2')

    // 有需处置项时，体检与「我的任务」同档自动前移，排在普通入口（当前对话产物）之前。
    const health = screen.getByTestId('master-open-health')
    const artifacts = screen.getByTestId('master-open-artifacts')
    expect(
      Boolean(health.compareDocumentPosition(artifacts) & Node.DOCUMENT_POSITION_FOLLOWING),
    ).toBe(true)
  })

  it('扩编 / 变现 / 定时任务也有快捷入口，直接落到工作区对应深链', async () => {
    render(<MasterAssistantPanel />)
    await waitFor(() => expect(screen.getByRole('heading', { name: '总管' })).toBeTruthy())

    expect(screen.getByTestId('master-open-expand').getAttribute('href')).toBe(
      '/master?view=expand',
    )
    expect(screen.getByTestId('master-open-expand').textContent).toContain('扩编')
    expect(screen.getByTestId('master-open-monetize').getAttribute('href')).toBe(
      '/master?view=monetize',
    )
    expect(screen.getByTestId('master-open-monetize').textContent).toContain('变现')
    expect(screen.getByTestId('master-open-schedule').getAttribute('href')).toBe(
      '/master?view=schedule',
    )
    expect(screen.getByTestId('master-open-schedule').textContent).toContain('定时任务')
  })

  it('改名成功后,面板里的名字跟着变', async () => {
    render(<MasterAssistantPanel />)
    await waitFor(() => expect(screen.getByRole('heading', { name: '总管' })).toBeTruthy())

    fireEvent.click(screen.getByRole('button', { name: '重命名' }))
    fireEvent.change(screen.getByLabelText('总智能体名字'), { target: { value: '小度' } })
    fireEvent.click(screen.getByRole('button', { name: '保存' }))

    await waitFor(() => expect(screen.getByRole('heading', { name: '小度' })).toBeTruthy())
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
