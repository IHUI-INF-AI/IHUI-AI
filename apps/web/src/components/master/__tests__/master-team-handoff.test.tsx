// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 团队产物转交（2027-01-02 Y1-Q4-01）：卡片校验摘要、提交真实产物并刷新通讯；
 * 客户端函数把省略摘要/发件人的请求发到公开 handoff 路由。
 */
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const apiOrThrowMock = vi.hoisted(() => vi.fn())
const clientIdState = vi.hoisted(() => ({ seq: 0 }))
vi.mock('@/lib/api', () => ({ apiOrThrow: apiOrThrowMock }))
vi.mock('@/lib/client-id', () => ({ createClientId: () => `cid-${++clientIdState.seq}` }))

import zh from '@ihui/i18n/messages/web/zh-CN.json'
import { handoffAgentTeam } from '@/lib/agent-team'
import { MasterTeamHandoffCard } from '../master-team-handoff-card'
import type { MasterTeamsController } from '../use-master-teams'

const t = ((key: string) => (zh.masterCockpit as Record<string, string>)[key] ?? key) as never

function controller(refreshInbox: () => Promise<void>): MasterTeamsController {
  return {
    t,
    selected: {
      team: { id: 'team-1', name: '交付组', status: 'active', ownerId: 'owner-1' },
      role: 'lead',
    },
    members: [
      {
        id: 'm1',
        teamId: 'team-1',
        memberKind: 'agent',
        memberId: 'agent-1',
        role: 'member',
        joinedAt: '2027-01-01T00:00:00.000Z',
        leftAt: null,
      },
    ],
    agentNames: { 'agent-1': '写作智能体' },
    refreshInbox,
  } as unknown as MasterTeamsController
}

beforeEach(() => {
  clientIdState.seq = 0
  apiOrThrowMock.mockReset()
  apiOrThrowMock.mockResolvedValue({ id: 'entry-1' })
})

afterEach(cleanup)

describe('团队产物转交', () => {
  it('选收件人、填产物路径后可省略摘要提交，并提示回执已进通讯', async () => {
    const refreshInbox = vi.fn(async () => {})
    render(<MasterTeamHandoffCard team={controller(refreshInbox)} />)

    const select = screen.getByTestId('master-team-handoff-recipient') as HTMLSelectElement
    fireEvent.change(select, { target: { value: 'agent-1' } })
    fireEvent.change(screen.getByTestId('master-team-handoff-path'), {
      target: { value: '  reports/final.md  ' },
    })
    fireEvent.change(screen.getByTestId('master-team-handoff-sha'), { target: { value: 'abc123' } })
    expect((screen.getByTestId('master-team-handoff-submit') as HTMLButtonElement).disabled).toBe(
      true,
    )
    expect(screen.getByText(/64 位十六进制/)).toBeTruthy()

    fireEvent.change(screen.getByTestId('master-team-handoff-sha'), { target: { value: '' } })
    fireEvent.click(screen.getByTestId('master-team-handoff-submit'))

    await waitFor(() =>
      expect(apiOrThrowMock).toHaveBeenCalledWith(
        '/api/agent-teams/team-1/handoffs',
        expect.objectContaining({
          method: 'POST',
          body: JSON.stringify({
            artifactPath: 'reports/final.md',
            toMember: { memberKind: 'agent', memberId: 'agent-1' },
            idempotencyKey: 'handoff_cid-1',
          }),
        }),
      ),
    )
    await waitFor(() => expect(screen.getByTestId('master-team-handoff-notice')).toBeTruthy())
    expect(refreshInbox).toHaveBeenCalledWith('team-1')
  })

  it('同一份转交失败重试复用同一幂等键，换了路径才生成新键并保留输入', async () => {
    const refreshInbox = vi.fn(async () => {})
    apiOrThrowMock.mockRejectedValueOnce(new Error('网络断开'))
    render(<MasterTeamHandoffCard team={controller(refreshInbox)} />)

    fireEvent.change(screen.getByTestId('master-team-handoff-recipient'), {
      target: { value: 'agent-1' },
    })
    const pathInput = screen.getByTestId('master-team-handoff-path') as HTMLInputElement
    fireEvent.change(pathInput, { target: { value: 'reports/a.md' } })

    fireEvent.click(screen.getByTestId('master-team-handoff-submit'))
    await waitFor(() => expect(screen.getByTestId('master-team-handoff-error')).toBeTruthy())
    expect(pathInput.value).toBe('reports/a.md')

    fireEvent.click(screen.getByTestId('master-team-handoff-submit'))
    await waitFor(() => expect(screen.getByTestId('master-team-handoff-notice')).toBeTruthy())
    const bodyAt = (index: number): Record<string, unknown> => {
      const init = apiOrThrowMock.mock.calls[index]?.[1] as { body?: string } | undefined
      return JSON.parse(init?.body ?? '{}') as Record<string, unknown>
    }
    const firstBody = bodyAt(0)
    const secondBody = bodyAt(1)
    expect(firstBody.idempotencyKey).toBe('handoff_cid-1')
    expect(secondBody.idempotencyKey).toBe('handoff_cid-1')
    expect(refreshInbox).toHaveBeenCalledWith('team-1')

    fireEvent.change(screen.getByTestId('master-team-handoff-path'), {
      target: { value: 'reports/b.md' },
    })
    fireEvent.click(screen.getByTestId('master-team-handoff-submit'))
    await waitFor(() => expect(apiOrThrowMock).toHaveBeenCalledTimes(3))
    const thirdBody = bodyAt(2)
    expect(thirdBody.idempotencyKey).toBe('handoff_cid-2')
  })

  it('团队成员里没有智能体时明说，不摆一个点了必败的表单', () => {
    const team = controller(async () => {})
    ;(team as unknown as { members: unknown[] }).members = []
    render(<MasterTeamHandoffCard team={team} />)
    expect(screen.getByText(/先把智能体拉进团队/)).toBeTruthy()
    expect(screen.queryByTestId('master-team-handoff-submit')).toBeNull()
  })

  it('handoffAgentTeam 直接封装公开 handoff 路由的 POST 请求', async () => {
    await handoffAgentTeam('team-9', {
      artifactPath: 'out/a.md',
      toMember: { memberKind: 'agent', memberId: 'writer' },
      sha256: 'a'.repeat(64),
      idempotencyKey: 'k-9',
    })
    expect(apiOrThrowMock).toHaveBeenLastCalledWith(
      '/api/agent-teams/team-9/handoffs',
      expect.objectContaining({ method: 'POST' }),
    )
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
