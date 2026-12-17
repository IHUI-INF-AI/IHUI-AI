// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { beforeEach, describe, expect, it, vi } from 'vitest'

const { aiServiceFetch, appendAgentReply, appendTeamSummary } = vi.hoisted(() => ({
  aiServiceFetch: vi.fn(),
  appendAgentReply: vi.fn(),
  appendTeamSummary: vi.fn(),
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

beforeEach(() => {
  aiServiceFetch.mockReset()
  appendAgentReply.mockReset()
  appendAgentReply.mockResolvedValue({ entry: { id: 'reply-entry' } })
  appendTeamSummary.mockReset()
  appendTeamSummary.mockResolvedValue({ entry: { id: 'summary-entry' } })
})

describe('dispatchTeamDiscussion 全队两轮研讨', () => {
  it('第 1 轮并行分给全队，第 2 轮带着上一轮摘要接力，回复逐条写回通讯', async () => {
    aiServiceFetch.mockImplementation(
      async (_req: unknown, path: string, init: { body: string }) => {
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
    expect(aiServiceFetch).toHaveBeenCalledTimes(4)
    const bodies = aiServiceFetch.mock.calls.map(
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
  })

  it('某个成员执行失败时写失败说明，不拖垮另一个成员继续产出', async () => {
    aiServiceFetch.mockImplementation(async (_req: unknown, path: string) => {
      if (path.includes('agent-a')) return reply('A 的方案')
      return { ok: false, status: 503, json: async () => ({ message: '模型通道繁忙' }) }
    })

    const outcome = await dispatchTeamDiscussion({ ...BASE, rounds: 1 })

    expect(outcome).toMatchObject({ state: 'completed', rounds: 1, replies: 1 })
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
    aiServiceFetch.mockResolvedValue({
      ok: false,
      status: 500,
      json: async () => ({ detail: '入口异常' }),
    })

    const outcome = await dispatchTeamDiscussion({ ...BASE, rounds: 2 })

    expect(outcome).toMatchObject({ state: 'failed', rounds: 2, replies: 0 })
    expect(aiServiceFetch).toHaveBeenCalledTimes(2)
    expect(appendAgentReply).toHaveBeenCalledTimes(2)
    expect(appendTeamSummary).not.toHaveBeenCalled()
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
