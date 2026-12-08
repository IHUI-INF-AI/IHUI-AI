// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 号池助手消息落库契约(2026-12-03 立)。
 *
 * 锁两件事:
 * 1. 占位行已存在 ⇒ 合并旧 metadata 后更新,不整体覆盖 pendingQuestion 等键;
 * 2. 占位行不存在 ⇒ createMessage 带 messageId/userMessageId,同一 id 幂等。
 */
import { describe, it, expect, vi, beforeEach } from 'vitest'

const hoisted = vi.hoisted(() => ({
  prev: null as null | { id: string; metadata?: Record<string, unknown> },
  updates: [] as Array<Record<string, unknown>>,
  creates: [] as Array<Record<string, unknown>>,
}))

vi.mock('../../db/chat-queries.js', () => ({
  findMessageById: async () => hoisted.prev,
  updateMessage: async (
    _id: string,
    _userId: string,
    patch: Record<string, unknown>,
  ) => {
    hoisted.updates.push(patch)
    return hoisted.prev ? { id: hoisted.prev.id, ...patch } : undefined
  },
  createMessage: async (input: Record<string, unknown>) => {
    hoisted.creates.push(input)
    return { id: input.id ?? 'new-id', ...input }
  },
}))

import { persistPoolAssistantMessage } from '../pool-chat-persist.js'

beforeEach(() => {
  hoisted.prev = null
  hoisted.updates = []
  hoisted.creates = []
})

describe('persistPoolAssistantMessage', () => {
  it('占位行存在 ⇒ 更新并浅合并旧 metadata', async () => {
    hoisted.prev = { id: 'msg-1', metadata: { pendingQuestion: { id: 'q-1' }, keep: 1 } }
    const saved = await persistPoolAssistantMessage({
      conversationId: 'conv-1',
      userId: 'u-1',
      messageId: 'msg-1',
      content: '答案',
      reasoning: '想过',
      tokens: 12,
      modelId: 'workbuddy/hy4flash-free',
      providerCode: 'workbuddy',
    })
    expect(saved).toMatchObject({ id: 'msg-1', content: '答案' })
    expect(hoisted.updates).toHaveLength(1)
    expect(hoisted.creates).toHaveLength(0)
    expect(hoisted.updates[0]?.metadata).toMatchObject({
      pendingQuestion: { id: 'q-1' },
      keep: 1,
      channel: 'pool',
      modelId: 'workbuddy/hy4flash-free',
      poolProvider: 'workbuddy',
    })
  })

  it('占位行不存在 ⇒ createMessage 带 messageId/userMessageId 与通道 metadata', async () => {
    await persistPoolAssistantMessage({
      conversationId: 'conv-1',
      userId: 'u-1',
      messageId: 'msg-2',
      userMessageId: 'user-2',
      content: '答案',
      modelId: 'workbuddy/hy4flash-free',
      providerCode: 'workbuddy',
      toolCalls: [{ id: 'call-1', name: 'lookup', args: '{}', isError: false }],
      citations: [{ source: 'rag', label: '项目百科' }],
    })
    expect(hoisted.creates).toHaveLength(1)
    expect(hoisted.creates[0]).toMatchObject({
      id: 'msg-2',
      conversationId: 'conv-1',
      role: 'assistant',
      content: '答案',
      userMessageId: 'user-2',
      metadata: {
        channel: 'pool',
        modelId: 'workbuddy/hy4flash-free',
        poolProvider: 'workbuddy',
      },
    })
    expect(hoisted.creates[0]?.metadata).toHaveProperty('toolCalls')
    expect(hoisted.creates[0]?.metadata).toHaveProperty('citations', [
      { source: 'rag', label: '项目百科' },
    ])
  })

  it('usageDetail 随 metadata 落库(徽章刷新后可回放)', async () => {
    await persistPoolAssistantMessage({
      conversationId: 'conv-1',
      userId: 'u-1',
      messageId: 'msg-3',
      content: '答案',
      modelId: 'glm-5.3',
      usageDetail: {
        totalTokens: 1429,
        promptTokens: 1420,
        completionTokens: 9,
        reasoningTokens: null,
        firstTokenMs: 812,
        durationMs: 2103,
        model: 'glm-5.3',
        costUsd: null,
      },
    })
    expect(hoisted.creates[0]?.metadata).toMatchObject({
      usageDetail: {
        totalTokens: 1429,
        promptTokens: 1420,
        completionTokens: 9,
        model: 'glm-5.3',
      },
    })
  })

  it('buildPoolUsageDetail:三项 token 全 0 ⇒ undefined(不落空对象)', async () => {
    const { buildPoolUsageDetail } = await import('../pool-chat-persist.js')
    expect(
      buildPoolUsageDetail({ promptTokens: 0, completionTokens: 0, totalTokens: 0, model: 'm' }),
    ).toBeUndefined()
    expect(
      buildPoolUsageDetail({
        promptTokens: 12,
        completionTokens: 0,
        totalTokens: 0,
        firstTokenMs: 120.9,
        durationMs: -5,
        model: 'm',
      }),
    ).toEqual({
      totalTokens: 12,
      promptTokens: 12,
      completionTokens: 0,
      reasoningTokens: null,
      firstTokenMs: 120,
      durationMs: 0,
      model: 'm',
      costUsd: null,
    })
  })

  it('buildPoolUsageDetail:上游缺思考分项时用思考正文补展示拆项,不改总量', async () => {
    const { buildPoolUsageDetail } = await import('../pool-chat-persist.js')
    const detail = buildPoolUsageDetail({
      promptTokens: 1440,
      completionTokens: 510,
      totalTokens: 1950,
      reasoningText: '先分析题意，再给出结论。',
      firstTokenMs: 812,
      durationMs: 2103,
      model: 'glm-5.3',
    })
    expect(detail).toMatchObject({
      totalTokens: 1950,
      promptTokens: 1440,
      completionTokens: 510,
      reasoningTokens: 8,
      reasoningTokensEstimated: true,
      model: 'glm-5.3',
    })
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
