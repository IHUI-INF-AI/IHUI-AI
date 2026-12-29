// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 续接入口的号池计费引用路由级契约(2026-12-03 立)。
 *
 * 同一 messageId 的首轮已经结算过 `conversationId:messageId`;续接若复用它,
 * ensureLlmPointsBalance 会按 alreadySettled 返回 409。这里从 HTTP 入口锁住:
 * 同前缀重试 → 同一 resume 引用;前缀变长 → 新引用。
 */

import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import Fastify, { type FastifyInstance } from 'fastify'

const mocks = vi.hoisted(() => ({
  checkAuth: vi.fn(),
  findConversationById: vi.fn(),
  findMessageById: vi.fn(),
  isPoolChatModel: vi.fn(),
  probeAccountPoolCapacity: vi.fn(),
  ensureLlmPointsBalance: vi.fn(),
}))

vi.mock('../../config/index.js', () => ({
  config: {
    NODE_ENV: 'test',
    CORS_ORIGIN: 'http://localhost:8801',
    EXTENSION_IDS: [],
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
  findConversationById: mocks.findConversationById,
  findMessageById: mocks.findMessageById,
}))

vi.mock('../../plugins/auth.js', async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  checkAuth: mocks.checkAuth,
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
  settleLlmPointsUsage: vi.fn(),
}))

vi.mock('../../services/pool-chat-stream.js', () => ({
  streamPoolChat: vi.fn(),
}))

vi.mock('../../services/pool-chat-persist.js', () => ({
  persistPoolAssistantMessage: vi.fn(),
}))

vi.mock('../../services/repo-wiki-context.js', () => ({
  loadRepoWikiContext: vi.fn().mockResolvedValue(null),
}))

import { chatResumeRoutes } from '../chat-resume.js'

const USER = 'aaaaaaaa-1111-4111-8111-111111111111'
const CONV = 'cccccccc-3333-4333-8333-333333333333'
const MSG = 'eeeeeeee-5555-4555-8555-555555555555'
const MODEL = 'pool/model-a'

let app: FastifyInstance

beforeAll(async () => {
  app = Fastify({ logger: false })
  app.decorateRequest('userId', '')
  await app.register(chatResumeRoutes, { prefix: '/api/chat' })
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
  mocks.findConversationById.mockReset().mockResolvedValue({ id: CONV, userId: USER })
  mocks.findMessageById.mockReset().mockResolvedValue(undefined)
  mocks.isPoolChatModel.mockReset().mockResolvedValue(true)
  mocks.probeAccountPoolCapacity.mockReset().mockResolvedValue({
    hasCapacity: true,
    billable: true,
  })
  mocks.ensureLlmPointsBalance.mockReset()
})

function resume(prefix: string) {
  return app.inject({
    method: 'POST',
    url: '/api/chat/resume',
    headers: { authorization: 'Bearer mock-user-token' },
    payload: {
      conversationId: CONV,
      messageId: MSG,
      messages: [
        { role: 'user', content: 'q' },
        { role: 'assistant', content: prefix },
      ],
      model: MODEL,
      channel: 'pool',
    },
  })
}

describe('POST /api/chat/resume 号池续接引用', () => {
  it('同前缀重试引用相同,前缀变长产生新引用', async () => {
    const refs: string[] = []
    mocks.ensureLlmPointsBalance.mockImplementation(
      async (
        _request: unknown,
        reply: { status: (code: number) => { send: (body: unknown) => unknown } },
        _model: string,
        _prompt: number,
        _completion: number,
        opts: { source: string; referenceId: string },
      ) => {
        refs.push(opts.referenceId)
        reply.status(402).send({ errorCode: 'INSUFFICIENT_POINTS' })
        return false
      },
    )

    const first = await resume('abc')
    const retry = await resume('abc')
    const longer = await resume('abcd')

    expect(first.statusCode).toBe(402)
    expect(retry.statusCode).toBe(402)
    expect(longer.statusCode).toBe(402)
    expect(refs).toHaveLength(3)
    expect(refs[0]).toMatch(new RegExp(`^${CONV}:${MSG}:resume:3:[a-f0-9]{16}$`))
    expect(refs[0]).toBe(refs[1])
    expect(refs[2]).not.toBe(refs[0])
    expect(refs[2]).toMatch(new RegExp(`^${CONV}:${MSG}:resume:4:[a-f0-9]{16}$`))
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
