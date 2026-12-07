// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('../MasterChatPanel', () => ({
  MasterChatPanel: () => <div data-testid="master-chat-panel-stub" />,
}))

vi.mock('../MasterWorkspaceDrawer', () => ({
  MasterWorkspaceDrawer: ({ open, view }: { open: boolean; view: string }) =>
    open ? <div data-testid="master-workspace-drawer">{view}</div> : null,
}))

import { MasterAssistantPanel } from '../MasterAssistantPanel'

beforeEach(() => {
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
      if (url.includes('/api/agent-registry/approvals')) {
        return {
          ok: true,
          json: async () => ({
            code: 0,
            message: 'ok',
            data: { total: 1, items: [{ id: 'ap1' }] },
          }),
        }
      }
      if (url.includes('/api/agent-registry/runs')) {
        const now = new Date().toISOString()
        return {
          ok: true,
          json: async () => ({
            code: 0,
            message: 'ok',
            data: {
              items: [
                { id: 'r1', status: 'running', createdAt: now },
                { id: 'r2', status: 'queued', createdAt: now },
              ],
              total: 2,
            },
          }),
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
  it('总管就在 AI 面板里:身份卡 + 去工作区的四条入口', async () => {
    render(<MasterAssistantPanel />)

    await waitFor(() => expect(screen.getByRole('heading', { name: '总管' })).toBeTruthy())
    expect(screen.getByTestId('master-open-artifacts').textContent).toContain('当前对话产物')
    expect(screen.getByTestId('master-open-agents').textContent).toContain('我的智能体')
    expect(screen.getByTestId('master-open-tasks').textContent).toContain('我的任务')
    expect(screen.getByTestId('master-open-approvals').textContent).toContain('待你确认')
    // 角标收进活动带：在跑与待确认分开报数，且都能点回对应工作区。
    await waitFor(() => expect(screen.getByLabelText(/2 个任务在跑（含排队与暂停）/)).toBeTruthy())
    expect(screen.getByLabelText(/1 条申请等你确认/)).toBeTruthy()

    // 状态带同样走抽屉：看到「在跑 2」点一下就地看任务，不整页跳走。
    fireEvent.click(screen.getByLabelText(/2 个任务在跑（含排队与暂停）/))
    expect(screen.getByTestId('master-workspace-drawer').textContent).toBe('tasks')
  })

  it('点工作区入口在右侧抽屉打开,不把当前对话整页换掉', async () => {
    render(<MasterAssistantPanel />)
    await waitFor(() => expect(screen.getByRole('heading', { name: '总管' })).toBeTruthy())

    expect(screen.queryByTestId('master-workspace-drawer')).toBeNull()
    fireEvent.click(screen.getByTestId('master-open-agents'))

    expect(screen.getByTestId('master-workspace-drawer').textContent).toBe('registry')
    // 对话主体仍在，入口只是叠了一层工作区。
    expect(screen.getByTestId('master-chat-panel-stub')).toBeTruthy()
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
