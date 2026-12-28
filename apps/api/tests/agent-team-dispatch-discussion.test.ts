// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { beforeEach, describe, expect, it, vi } from 'vitest'

const { aiServiceFetch, appendAgentReply, appendTeamSummary, getTeam } = vi.hoisted(() => ({
  aiServiceFetch: vi.fn(),
  appendAgentReply: vi.fn(),
  appendTeamSummary: vi.fn(),
  getTeam: vi.fn(),
}))

vi.mock('../src/utils/ai-service-fetch.js', () => ({
  aiServiceFetch: (...args: unknown[]) => aiServiceFetch(...args),
}))

vi.mock('@ihui/auth', () => ({
  signAccessToken: vi.fn(async () => 'signed-token'),
}))

vi.mock('../src/services/agent-team-service.js', () => ({
  agentTeamService: {
    appendAgentReply: (...args: unknown[]) => appendAgentReply(...args),
    appendTeamSummary: (...args: unknown[]) => appendTeamSummary(...args),
    getTeam: (...args: unknown[]) => getTeam(...args),
  },
}))

import { dispatchTeamDiscussion } from '../src/services/agent-team-dispatch.js'

const BASE = {
  request: null,
  authHeader: 'Bearer test-token',
  actorUserId: 'user-1',
  teamId: 'team-1',
  agentIds: ['agent-a', 'agent-b'],
  text: '围绕本周增长写一份行动方案',
  sourceEntryId: 'entry-1',
}

function reply(text: string) {
  return {
    ok: true,
    status: 200,
    json: async () => ({ code: 0, data: { final_response: text } }),
  }
}

const REPORT_PATH = '/api/v1/ai/master/chat/reports'

function reportOk() {
  return { ok: true, status: 200, json: async () => ({ code: 0 }) }
}

beforeEach(() => {
  aiServiceFetch.mockReset()
  appendAgentReply.mockReset()
  appendAgentReply.mockResolvedValue({ entry: { id: 'reply-entry' } })
  appendTeamSummary.mockReset()
  appendTeamSummary.mockResolvedValue({ entry: { id: 'summary-entry' } })
  getTeam.mockReset()
  getTeam.mockResolvedValue({ team: { id: 'team-1', name: '内容组' }, members: [] })
})

describe('dispatchTeamDiscussion 全队两轮研讨', () => {
  it('第 1 轮并行分给全队，第 2 轮带着上一轮摘要接力，回复逐条写回通讯', async () => {
    aiServiceFetch.mockImplementation(
      async (_req: unknown, path: string, init: { body: string }) => {
        if (path === REPORT_PATH) return reportOk()
        const body = JSON.parse(init.body) as { message: string; session_id: string }
        if (path.includes('agent-a'))
          return reply(body.message.includes('上一轮') ? 'A 第二轮接力' : 'A 第一轮方案')
        return reply(body.message.includes('上一轮') ? 'B 第二轮接力' : 'B 第一轮方案')
      },
    )

    const outcome = await dispatchTeamDiscussion({ ...BASE, rounds: 2 })

    expect(outcome).toMatchObject({
      state: 'completed',
      rounds: 2,
      agentCount: 2,
      replies: 4,
      summaryEntryId: 'summary-entry',
    })
    const chatCalls = aiServiceFetch.mock.calls.filter((call) =>
      String(call[1]).includes('/agents/'),
    )
    expect(chatCalls).toHaveLength(4)
    const bodies = chatCalls.map(
      (call) =>
        JSON.parse((call[2] as { body: string }).body) as { message: string; session_id: string },
    )
    const round1 = bodies.filter((b) => !b.message.includes('上一轮全队结论摘要'))
    const round2 = bodies.filter((b) => b.message.includes('上一轮全队结论摘要'))
    expect(round1).toHaveLength(2)
    expect(round2).toHaveLength(2)
    // 第 2 轮每个成员都拿到上一轮两名成员的具体结论，而不是空壳上下文。
    for (const body of round2) {
      expect(body.message).toContain('A 第一轮方案')
      expect(body.message).toContain('B 第一轮方案')
      expect(body.message).toContain('不要重复别人已经说过的内容')
    }
    // 同一智能体两轮保持同一会话线。
    expect(round1.map((b) => b.session_id).sort()).toEqual(round2.map((b) => b.session_id).sort())

    const appendCalls = appendAgentReply.mock.calls.map(
      (call) => call[1] as { idempotencyKey: string; agentId: string },
    )
    expect(appendCalls).toHaveLength(4)
    expect(new Set(appendCalls.map((c) => c.idempotencyKey)).size).toBe(4)
    expect(new Set(appendCalls.map((c) => c.agentId))).toEqual(new Set(['agent-a', 'agent-b']))

    // 研讨结束自动写回一条系统汇总：最后一轮结论、几轮几人、幂等键齐全。
    expect(appendTeamSummary).toHaveBeenCalledTimes(1)
    const summaryInput = appendTeamSummary.mock.calls[0]?.[1] as {
      text: string
      idempotencyKey: string
      toUserId: string
      discussionOf: string
    }
    expect(summaryInput.idempotencyKey).toBe('discussion-summary:entry-1')
    expect(summaryInput.toUserId).toBe('user-1')
    expect(summaryInput.discussionOf).toBe('entry-1')
    expect(summaryInput.text).toContain('全队研讨汇总：2 轮 · 2 名成员 · 共写回 4 条回复')
    expect(summaryInput.text).toContain('A 第二轮接力')
    expect(summaryInput.text).toContain('B 第二轮接力')

    // 研讨收口后自动写一条总管值班汇报：标题带团队名，摘要带任务与最终结论。
    const reportCall = aiServiceFetch.mock.calls.find((call) => call[1] === REPORT_PATH)
    expect(reportCall).toBeTruthy()
    expect((reportCall?.[2] as { headers?: Record<string, string> }).headers?.Authorization).toBe(
      'Bearer test-token',
    )
    const reportBody = JSON.parse((reportCall?.[2] as { body: string }).body) as {
      title: string
      text: string
      source: string
      metadata: Record<string, unknown>
      push_im: boolean
      auto_followup: boolean
    }
    expect(reportBody).toMatchObject({
      title: '全队研讨 · 内容组',
      source: 'team_discussion',
      push_im: true,
      auto_followup: true,
    })
    expect(reportBody.text).toContain('全队研讨收口了（completed）')
    expect(reportBody.text).toContain('2 轮研讨、2 名成员、共写回 4 条回复')
    expect(reportBody.text).toContain('【成员 1】A 第二轮接力')
    expect(reportBody.text).toContain('【成员 2】B 第二轮接力')
    expect(reportBody.metadata).toMatchObject({
      teamId: 'team-1',
      sourceEntryId: 'entry-1',
      ok: true,
      rounds: 2,
      agentCount: 2,
      replies: 4,
    })
  })

  it('某个成员执行失败时写失败说明，不拖垮另一个成员继续产出', async () => {
    aiServiceFetch.mockImplementation(async (_req: unknown, path: string) => {
      if (path === REPORT_PATH) return reportOk()
      if (path.includes('agent-a')) return reply('A 的方案')
      return { ok: false, status: 503, json: async () => ({ message: '模型通道繁忙' }) }
    })

    const outcome = await dispatchTeamDiscussion({ ...BASE, rounds: 1 })

    expect(outcome).toMatchObject({ state: 'completed', rounds: 1, replies: 1 })
    const partialReport = aiServiceFetch.mock.calls.find((call) => call[1] === REPORT_PATH)
    const partialBody = JSON.parse((partialReport?.[2] as { body: string }).body) as {
      text: string
      metadata: Record<string, unknown>
    }
    expect(partialBody.text).toContain('1 轮研讨、2 名成员、共写回 1 条回复')
    expect(partialBody.text).toContain('【成员 1】A 的方案')
    expect(partialBody.metadata).toMatchObject({ ok: true, rounds: 1, agentCount: 2, replies: 1 })
    expect(appendTeamSummary.mock.calls[0]?.[1]).toMatchObject({
      idempotencyKey: 'discussion-summary:entry-1',
    })
    const failed = appendAgentReply.mock.calls.find(
      (call) => (call[1] as { failed?: boolean }).failed === true,
    )
    expect(failed?.[1]).toMatchObject({ agentId: 'agent-b', failed: true })
    expect(String((failed?.[1] as { text?: string }).text)).toContain('模型通道繁忙')
  })

  it('全队都失败时不再空跑下一轮，并明确返回失败', async () => {
    aiServiceFetch.mockImplementation(async (_req: unknown, path: string) => {
      if (path === REPORT_PATH) return reportOk()
      return { ok: false, status: 500, json: async () => ({ detail: '入口异常' }) }
    })

    const outcome = await dispatchTeamDiscussion({ ...BASE, rounds: 2 })

    expect(outcome).toMatchObject({ state: 'failed', rounds: 2, replies: 0 })
    const agentCalls = aiServiceFetch.mock.calls.filter((call) =>
      String(call[1]).includes('/agents/'),
    )
    expect(agentCalls).toHaveLength(2)
    expect(appendAgentReply).toHaveBeenCalledTimes(2)
    expect(appendTeamSummary).not.toHaveBeenCalled()
    // 全队都没产出时也要写一条失败值班汇报，不能只在团队屏里留失败说明。
    const failedReport = aiServiceFetch.mock.calls.find((call) => call[1] === REPORT_PATH)
    const failedBody = JSON.parse((failedReport?.[2] as { body: string }).body) as {
      text: string
      metadata: Record<string, unknown>
      auto_followup: boolean
    }
    expect(failedBody.text).toContain('全队研讨没跑成：全队 2 次执行都没有产出回复')
    expect(failedBody.metadata).toMatchObject({ ok: false, rounds: 2, agentCount: 2, replies: 0 })
    expect(failedBody.auto_followup).toBe(false)
  })

  it('值班汇报写失败不回滚已完成的研讨，团队名读不到时用通用标题', async () => {
    getTeam.mockRejectedValue(new Error('团队已解散'))
    aiServiceFetch.mockImplementation(async (_req: unknown, path: string) => {
      if (path === REPORT_PATH) throw new Error('值班汇报入口超时')
      return reply('方案可用')
    })

    const outcome = await dispatchTeamDiscussion({ ...BASE, rounds: 1 })

    expect(outcome).toMatchObject({ state: 'completed', replies: 2 })
    const reportCall = aiServiceFetch.mock.calls.find((call) => call[1] === REPORT_PATH)
    expect(reportCall).toBeTruthy()
    const reportBody = JSON.parse((reportCall?.[2] as { body: string }).body) as { title: string }
    expect(reportBody.title).toBe('全队研讨')
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
