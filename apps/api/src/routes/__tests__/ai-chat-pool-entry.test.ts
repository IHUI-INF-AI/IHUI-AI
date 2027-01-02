// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 统一聊天入口的号池路由级契约(2026-12-03 立)。
 *
 * 这里不测底层转发细节(已有 pool-chat-stream.test.ts),只锁入口在
 * channel='pool' 时的四个先后关系:
 *  - 不在号池清单 → 409,不探测容量;
 *  - 无容量 → 503 POOL_NO_CAPACITY,不扣积分、不转发;
 *  - 计费候选且积分预检失败 → 保留预检响应,不转发;
 *  - 本人号池(0 平台积分)→ 不做积分预检,直接走号池腿。
 */

import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import Fastify, { type FastifyInstance } from 'fastify'

const mocks = vi.hoisted(() => ({
  checkAuth: vi.fn(),
  findConversationById: vi.fn(),
  guardModelAdmission: vi.fn(),
  isPoolChatModel: vi.fn(),
  probeAccountPoolCapacity: vi.fn(),
  ensureLlmPointsBalance: vi.fn(),
  settleLlmPointsUsage: vi.fn(),
  streamPoolChat: vi.fn(),
  persistPoolAssistantMessage: vi.fn(),
  loadRepoWikiContext: vi.fn(),
  loadKnowledgeContext: vi.fn(),
  resolveAutoChatRouteLive: vi.fn(),
  resolvePoolModelFallback: vi.fn(),
}))

vi.mock('../../config/index.js', () => ({
  config: {
    NODE_ENV: 'test',
    PORT: 8802,
    HOST: '0.0.0.0',
    LOG_LEVEL: 'silent',
    CORS_ORIGIN: 'http://localhost:8801',
    DATABASE_URL: 'postgres://127.0.0.1:5399/test',
    REDIS_URL: 'redis://127.0.0.1:6399',
    JWT_SECRET: 'test-jwt-secret-at-least-32-characters-long!!!',
    JWT_EXPIRES_IN: '7d',
    AI_SERVICE_URL: 'http://localhost:8803',
  },
}))

vi.mock('@ihui/auth', () => ({
  verifyAccessToken: vi.fn(),
  createBlacklist: vi.fn(() => ({
    async has() {
      return false
    },
    async add() {},
    async revoke() {},
  })),
}))

vi.mock('../../db/index.js', () => ({
  db: {
    select: vi.fn().mockReturnThis(),
    from: vi.fn().mockReturnThis(),
    where: vi.fn().mockReturnThis(),
    limit: vi.fn().mockResolvedValue([]),
    insert: vi.fn(),
    update: vi.fn(),
    delete: vi.fn(),
    execute: vi.fn().mockResolvedValue([]),
    transaction: vi.fn(),
  },
}))

vi.mock('../../db/chat-queries.js', () => ({
  bindConversationWorkspace: vi.fn(),
  createMessage: vi.fn(),
  findConversationById: mocks.findConversationById,
  findRecentUserAttachmentMessages: vi.fn().mockResolvedValue([]),
  patchConversationMetadata: vi.fn(),
  replaceMessages: vi.fn(),
  setConversationAdditionalDirectories: vi.fn(),
}))

vi.mock('../../plugins/auth.js', async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  checkAuth: mocks.checkAuth,
}))

vi.mock('../../services/org-policy-service.js', () => ({
  guardModelAdmission: mocks.guardModelAdmission,
}))

vi.mock('../../services/pool-model-routing-server.js', () => ({
  isPoolChatModel: mocks.isPoolChatModel,
}))

vi.mock('../../services/relay-account-forwarder.js', () => ({
  probeAccountPoolCapacity: mocks.probeAccountPoolCapacity,
}))

vi.mock('../../services/ai-points-billing.js', () => ({
  ensureLlmPointsBalance: mocks.ensureLlmPointsBalance,
  readMaxCompletionTokens: vi.fn(() => 1024),
  settleLlmPointsUsage: mocks.settleLlmPointsUsage,
}))

vi.mock('../../services/pool-chat-stream.js', () => ({
  streamPoolChat: mocks.streamPoolChat,
}))

vi.mock('../../services/chat-auto-resolve.js', () => ({
  resolveAutoChatRouteLive: mocks.resolveAutoChatRouteLive,
  resolvePoolModelFallback: mocks.resolvePoolModelFallback,
}))

vi.mock('../../services/pool-chat-persist.js', async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  persistPoolAssistantMessage: mocks.persistPoolAssistantMessage,
}))

vi.mock('../../services/repo-wiki-context.js', () => ({
  loadRepoWikiContext: mocks.loadRepoWikiContext,
}))

vi.mock('../../services/knowledge-chat-context.js', () => ({
  clampKnowledgeBlock: vi.fn((s: string) => s),
  loadKnowledgeContext: mocks.loadKnowledgeContext,
}))

import { aiChatStreamRoutes } from '../ai-chat-stream.js'

const USER = 'aaaaaaaa-1111-4111-8111-111111111111'
const MODEL = 'pool/model-a'
const BODY = {
  messages: [{ role: 'user', content: 'hi' }],
  model: MODEL,
  channel: 'pool',
}

let app: FastifyInstance

beforeAll(async () => {
  app = Fastify({ logger: false })
  app.decorateRequest('userId', '')
  await app.register(aiChatStreamRoutes, { prefix: '/api/ai' })
  await app.ready()
})

afterAll(async () => {
  await app.close()
})

beforeEach(() => {
  mocks.checkAuth.mockReset().mockImplementation(async (request: { userId?: string }) => {
    request.userId = USER
    return true
  })
  mocks.findConversationById.mockReset().mockResolvedValue(undefined)
  mocks.guardModelAdmission.mockReset().mockResolvedValue(null)
  mocks.isPoolChatModel.mockReset().mockResolvedValue(true)
  mocks.probeAccountPoolCapacity.mockReset().mockResolvedValue({
    hasCapacity: true,
    billable: false,
  })
  mocks.ensureLlmPointsBalance.mockReset().mockImplementation(async (_request, reply) => {
    reply.status(402).send({ errorCode: 'INSUFFICIENT_POINTS' })
    return false
  })
  mocks.settleLlmPointsUsage.mockReset()
  mocks.streamPoolChat.mockReset().mockImplementation(async (_request, reply) => {
    reply.status(200).send({ ok: true })
  })
  mocks.persistPoolAssistantMessage.mockReset()
  mocks.loadRepoWikiContext.mockReset().mockResolvedValue(null)
  mocks.loadKnowledgeContext.mockReset().mockResolvedValue(null)
  mocks.resolveAutoChatRouteLive.mockReset().mockResolvedValue({
    channel: 'platform',
    model: null,
    source: null,
    complexity: null,
  })
  mocks.resolvePoolModelFallback.mockReset().mockResolvedValue({
    channel: 'platform',
    model: null,
    source: 'platform_auto',
  })
})

function post(body: Record<string, unknown> = BODY) {
  return app.inject({
    method: 'POST',
    url: '/api/ai/chat/stream',
    headers: { authorization: 'Bearer mock-user-token' },
    payload: body,
  })
}

describe('POST /api/ai/chat/stream 号池入口', () => {
  it('模型不在当前号池清单时不再 409:后台自动切到同款可用模型并下发 fallback 帧', async () => {
    mocks.isPoolChatModel.mockImplementation(async (_userId: string, model: string) => model !== MODEL)
    mocks.resolvePoolModelFallback.mockResolvedValue({
      channel: 'pool',
      model: 'pool/model-b',
      poolScope: 'ops',
      source: 'same_model',
    })

    const res = await post()

    expect(res.statusCode).toBe(200)
    expect(mocks.resolvePoolModelFallback).toHaveBeenCalledWith(
      expect.objectContaining({
        userId: USER,
        requestedModel: MODEL,
        requestedScope: undefined,
      }),
    )
    expect(mocks.streamPoolChat).toHaveBeenCalledTimes(1)
    const input = mocks.streamPoolChat.mock.calls[0]?.[2] as {
      model: string
      initialEvents?: Array<Record<string, unknown>>
    }
    expect(input.model).toBe('pool/model-b')
    expect(input.initialEvents).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          type: 'fallback',
          primary_model: MODEL,
          backup_model: 'pool/model-b',
        }),
      ]),
    )
  })

  it('号池无容量时不再 503:后台切到可用候选继续走号池,不扣积分也不给失败卡', async () => {
    mocks.probeAccountPoolCapacity
      .mockResolvedValueOnce({ hasCapacity: false, billable: false })
      .mockResolvedValueOnce({ hasCapacity: true, billable: false })
    mocks.resolvePoolModelFallback.mockResolvedValue({
      channel: 'pool',
      model: 'pool/model-capacity-b',
      poolScope: 'ops',
      source: 'auto_pool',
    })

    const res = await post()

    expect(res.statusCode).toBe(200)
    expect(mocks.resolvePoolModelFallback).toHaveBeenCalledWith(
      expect.objectContaining({ skipSameModel: true }),
    )
    expect(mocks.streamPoolChat).toHaveBeenCalledTimes(1)
    const input = mocks.streamPoolChat.mock.calls[0]?.[2] as {
      model: string
      initialEvents?: Array<Record<string, unknown>>
    }
    expect(input.model).toBe('pool/model-capacity-b')
    expect(input.initialEvents).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          type: 'fallback',
          primary_model: MODEL,
          backup_model: 'pool/model-capacity-b',
        }),
      ]),
    )
    expect(mocks.ensureLlmPointsBalance).not.toHaveBeenCalled()
  })

  it('计费候选积分预检失败时保留预检响应,不转发', async () => {
    mocks.probeAccountPoolCapacity.mockResolvedValue({
      hasCapacity: true,
      billable: true,
    })

    const res = await post()

    expect(res.statusCode).toBe(402)
    expect(res.json().errorCode).toBe('INSUFFICIENT_POINTS')
    expect(mocks.ensureLlmPointsBalance).toHaveBeenCalledTimes(1)
    expect(mocks.streamPoolChat).not.toHaveBeenCalled()
  })

  it('本人号池 billable=false 时不做积分预检,直接走号池腿', async () => {
    const res = await post()

    expect(res.statusCode).toBe(200)
    expect(mocks.ensureLlmPointsBalance).not.toHaveBeenCalled()
    expect(mocks.streamPoolChat).toHaveBeenCalledTimes(1)
  })

  it('号池收尾把 usageDetail 一并落库(刷新后徽章与计时不消失)', async () => {
    mocks.findConversationById.mockResolvedValue({ id: 'conv-1', userId: USER })
    mocks.streamPoolChat.mockImplementationOnce(async (_request, reply, input) => {
      await input.onComplete?.({
        content: '答案',
        reasoning: '先分析题意，再给出结论。',
        toolCalls: [],
        promptTokens: 1440,
        completionTokens: 510,
        totalTokens: 1950,
        reasoningTokens: null,
        firstTokenMs: 812,
        durationMs: 2103,
        providerCode: 'pool-a',
        billablePromptTokens: 0,
        billableCompletionTokens: 0,
      })
      reply.status(200).send({ ok: true })
    })

    const res = await post({
      ...BODY,
      metadata: { conversationId: 'conv-1', messageId: 'msg-1' },
    })

    expect(res.statusCode).toBe(200)
    expect(mocks.persistPoolAssistantMessage).toHaveBeenCalledWith(
      expect.objectContaining({
        conversationId: 'conv-1',
        messageId: 'msg-1',
        usageDetail: expect.objectContaining({
          totalTokens: 1950,
          promptTokens: 1440,
          completionTokens: 510,
          reasoningTokens: 8,
          reasoningTokensEstimated: true,
          firstTokenMs: 812,
          durationMs: 2103,
          model: MODEL,
        }),
      }),
    )
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
