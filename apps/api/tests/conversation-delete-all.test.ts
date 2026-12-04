// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 商用须遵守 LICENSE（源码开放；生产使用与对外服务需商业授权）。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * POST /api/chat/conversations/agent-delete-all 离线回归(2026-12-04 立,不连库)。
 *
 * 这一格最大的风险不是"删不掉",是"删多了":keepConversationId 不属于本人时
 * 必须整单拒绝,一个副作用都不能发生(不查清单、不删行、不回写小程序)。
 * 次风险是"删后补账":小程序回写引用必须在删除前收集,删后再查恒得空集。
 */
import { describe, it, expect, beforeEach, vi } from 'vitest'
import Fastify, { type FastifyInstance } from 'fastify'

vi.mock('../src/config/index.js', () => ({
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

const {
  mockVerifyAccessToken,
  mockOwnedRows,
  mockListIds,
  mockDeleteAll,
  mockCollectRefs,
  mockRemoveRefs,
} = vi.hoisted(() => ({
  mockVerifyAccessToken: vi.fn(),
  /** 归属预查询(chat.ts 的 keep 校验)返回值,由每个用例现设 */
  mockOwnedRows: vi.fn((): { id: string }[] => []),
  /** 删前清单 */
  mockListIds: vi.fn(async (): Promise<string[]> => []),
  /** 库侧确认删掉的 id */
  mockDeleteAll: vi.fn(async (): Promise<string[]> => []),
  mockCollectRefs: vi.fn(async (): Promise<string[]> => []),
  mockRemoveRefs: vi.fn(async (): Promise<number> => 0),
}))

vi.mock('@ihui/auth', () => ({
  verifyAccessToken: mockVerifyAccessToken,
  createBlacklist: vi.fn(() => ({
    async has() {
      return false
    },
    async add() {},
    async revoke() {},
  })),
}))
vi.mock('jose', () => ({ decodeJwt: vi.fn(() => ({ type: 'access' })) }))
vi.mock('../src/db/usercenter-queries.js', () => ({
  getUserStatus: vi.fn().mockResolvedValue(1),
}))

vi.mock('../src/db/index.js', () => {
  const chain = () => {
    const step: Record<string, unknown> = {}
    for (const m of ['from', 'where', 'values', 'returning', 'set']) {
      step[m] = vi.fn(() => step)
    }
    step.then = (resolve: (v: unknown) => void) => resolve(mockOwnedRows())
    return step
  }
  return {
    db: {
      select: vi.fn(() => chain()),
      insert: vi.fn(() => chain()),
      update: vi.fn(() => chain()),
      delete: vi.fn(() => chain()),
      execute: vi.fn().mockResolvedValue([]),
      transaction: vi.fn(),
    },
    dbRead: { select: vi.fn(() => chain()) },
  }
})

vi.mock('../src/routes/conversation-miniapp-backflow.js', () => ({
  backflowMiniappPatch: vi.fn(),
  backflowMiniappPatchMany: vi.fn(),
  backflowMiniappRemove: vi.fn(),
  collectMiniappRefs: mockCollectRefs,
  removeMiniappHistoryRows: mockRemoveRefs,
}))

vi.mock('../src/services/audit-service.js', () => ({
  logAction: vi.fn(async () => {}),
}))

vi.mock('../src/db/chat-queries.js', () => ({
  createConversation: vi.fn(),
  findConversationsByUser: vi.fn(),
  findConversationById: vi.fn(),
  updateConversation: vi.fn(),
  deleteConversation: vi.fn(),
  deleteConversationsBatch: vi.fn(async () => 0),
  listConversationIdsForUser: mockListIds,
  deleteAllConversations: mockDeleteAll,
  favoriteConversationsBatch: vi.fn(async () => 0),
  unfavoriteConversationsBatch: vi.fn(async () => 0),
  setConversationsArchivedBatch: vi.fn(async () => 0),
  findMessages: vi.fn(),
  createMessage: vi.fn(),
  findMessageById: vi.fn(),
  deleteMessage: vi.fn(),
  clearMessages: vi.fn(),
  favoriteConversation: vi.fn(),
  unfavoriteConversation: vi.fn(),
  findFavoriteConversations: vi.fn(),
  archiveConversation: vi.fn(),
  unarchiveConversation: vi.fn(),
  findMessagesForExport: vi.fn(),
  findMessagesForShare: vi.fn(),
  saveCompressedContext: vi.fn(),
  setConversationShareToken: vi.fn(),
  findConversationByShareToken: vi.fn(),
  regenerateConversationMessages: vi.fn(),
  branchConversationFrom: vi.fn(),
}))

import { chatRoutes } from '../src/routes/chat.js'

const USER_A = 'aaaaaaaa-1111-4111-8111-111111111111'
const KEEP_ID = '44444444-4444-4444-8444-444444444444'
const OLD_ID = '55555555-5555-4555-8555-555555555555'

async function buildChatApp(): Promise<FastifyInstance> {
  mockVerifyAccessToken.mockResolvedValue({
    userId: USER_A,
    phone: '13800000000',
    familyId: USER_A,
    roleId: 1,
  })
  const app = Fastify()
  await app.register(chatRoutes, { prefix: '/api/chat' })
  await app.ready()
  return app
}

describe('POST /conversations/agent-delete-all', () => {
  beforeEach(() => {
    // 调数与返回值都要清:上一格的调用残留会让"副作用没发生"的断言假红。
    vi.clearAllMocks()
    mockOwnedRows.mockReturnValue([])
    mockListIds.mockResolvedValue([])
    mockDeleteAll.mockResolvedValue([])
    mockCollectRefs.mockResolvedValue([])
    mockRemoveRefs.mockResolvedValue(0)
  })

  it('① 保留本人在用的当前会话 ⇒ 只删其余,回报库侧条数', async () => {
    mockOwnedRows.mockReturnValue([{ id: KEEP_ID }])
    mockListIds.mockResolvedValue([OLD_ID])
    mockCollectRefs.mockResolvedValue(['ref-1'])
    mockDeleteAll.mockResolvedValue([OLD_ID])
    const app = await buildChatApp()

    const res = await app.inject({
      method: 'POST',
      url: '/api/chat/conversations/agent-delete-all',
      payload: { keepConversationId: KEEP_ID },
      headers: { authorization: 'Bearer mock-user-token' },
    })

    expect(res.statusCode).toBe(200)
    expect(res.json()).toEqual({
      code: 0,
      message: 'success',
      data: { deleted: 1, keptConversationId: KEEP_ID },
    })
    // 删前清单与删除都带 userId + keep,且回写引用在删除前已收
    expect(mockListIds).toHaveBeenCalledWith(USER_A, KEEP_ID)
    expect(mockDeleteAll).toHaveBeenCalledWith(USER_A, KEEP_ID)
    expect(mockCollectRefs).toHaveBeenCalledWith(USER_A, [OLD_ID])
    expect(mockRemoveRefs).toHaveBeenCalledWith(USER_A, ['ref-1'])
    await app.close()
  })

  it('② keep 不属于本人 ⇒ 404,且一个副作用都不发生', async () => {
    mockOwnedRows.mockReturnValue([])
    const app = await buildChatApp()

    const res = await app.inject({
      method: 'POST',
      url: '/api/chat/conversations/agent-delete-all',
      payload: { keepConversationId: KEEP_ID },
      headers: { authorization: 'Bearer mock-user-token' },
    })

    expect(res.statusCode).toBe(404)
    expect(mockListIds).not.toHaveBeenCalled()
    expect(mockDeleteAll).not.toHaveBeenCalled()
    expect(mockRemoveRefs).not.toHaveBeenCalled()
    await app.close()
  })

  it('③ keep 不是 UUID ⇒ 400,不触库', async () => {
    const app = await buildChatApp()

    const res = await app.inject({
      method: 'POST',
      url: '/api/chat/conversations/agent-delete-all',
      payload: { keepConversationId: 'not-a-uuid' },
      headers: { authorization: 'Bearer mock-user-token' },
    })

    expect(res.statusCode).toBe(400)
    expect(mockDeleteAll).not.toHaveBeenCalled()
    await app.close()
  })

  it('④ 不传 keep(无在写会话)⇒ 名下全删,keptConversationId 为 null', async () => {
    mockListIds.mockResolvedValue([OLD_ID])
    mockDeleteAll.mockResolvedValue([OLD_ID])
    const app = await buildChatApp()

    const res = await app.inject({
      method: 'POST',
      url: '/api/chat/conversations/agent-delete-all',
      headers: { authorization: 'Bearer mock-user-token' },
    })

    expect(res.statusCode).toBe(200)
    expect(res.json().data).toEqual({ deleted: 1, keptConversationId: null })
    expect(mockDeleteAll).toHaveBeenCalledWith(USER_A, undefined)
    await app.close()
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
