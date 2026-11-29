// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 差距①(2026-10-30 立)网关侧两格:inputId 上行透传 + admission 帧下行透传。
 *
 * ① 请求侧:网关 body 构造是**字段白名单**(chatStreamSchema zod strip + streamToClient
 *    显式 JSON.stringify),inputId 不声明就被静默剥离 —— 与 workspaceContext/mode/
 *    permissionMode/sandboxMode 同型断链(每条都有"前端发了、界面看着正常、上游收不到"
 *    的先例)。本文件锁死:声明了、解构了、到达上游 body 同名键;不带时不注入 key。
 * ② 响应侧:上游 admission 帧(`event: admission` + data {type,inputId,disposition,...})
 *    的事件名**不在**网关命名帧配对白名单(usage|steer|fallback)里,走通用逐行透传路径;
 *    本文件证明它不被吞、不被改名(首帧只被有意注入 openTiming,additive 字段)。
 *
 * Mock 策略独立实现 ai-chat-stream-tools.test.ts(同一网关路由、同一 global.fetch 捕获面)。
 */
import { describe, it, expect, beforeAll, afterAll, beforeEach, vi } from 'vitest'
import Fastify from 'fastify'

vi.mock('jose', () => ({
  decodeJwt: () => ({}),
  SignJWT: class {
    setProtectedHeader() {
      return this
    }
    setIssuer() {
      return this
    }
    setAudience() {
      return this
    }
    setSubject() {
      return this
    }
    setIssuedAt() {
      return this
    }
    setExpirationTime() {
      return this
    }
    async sign() {
      return 'mock-system-access-token'
    }
  },
}))
vi.mock('../src/services/ai-points-billing.js', () => ({
  ensureLlmPointsBalance: vi.fn(async () => true),
  readMaxCompletionTokens: vi.fn((body: { max_tokens?: number }) => body.max_tokens ?? 4096),
}))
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
    AI_SERVICE_URL: 'http://mock-ai-service:8803',
    CREDENTIALS_ENCRYPTION_KEY: 'a'.repeat(32),
  },
}))

const {
  mockVerifyAccessToken,
  mockFindConversationById,
  mockFindRecentUserAttachmentMessages,
  mockCreateMessage,
} = vi.hoisted(() => ({
  mockVerifyAccessToken: vi.fn(),
  mockFindConversationById: vi.fn(),
  mockFindRecentUserAttachmentMessages: vi.fn(),
  mockCreateMessage: vi.fn().mockResolvedValue({ id: 'mock-msg-id' }),
}))
vi.mock('@ihui/auth', () => ({
  // 2026-11-11 fail-closed:getTokenBlacklist() 返回 null 即判已吊销 ⇒ 401。
  // 覆盖为内存假黑名单(has 恒 false),不回退生产 fail-closed 语义。
  createBlacklist: vi.fn(() => ({
    async has() {
      return false
    },
    async add() {},
    async revoke() {},
  })),
  signAccessToken: vi.fn().mockResolvedValue('mock-access-token'),
  signRefreshToken: vi.fn().mockResolvedValue('mock-refresh-token'),
  verifyAccessToken: mockVerifyAccessToken,
  createFamilyId: vi.fn().mockReturnValue('00000000-0000-4000-8000-000000000002'),
}))
vi.mock('../src/db/usercenter-queries.js', () => ({ getUserStatus: vi.fn().mockResolvedValue(1) }))
vi.mock('@ihui/types', async (importOriginal) => {
  const actual = (await importOriginal()) as Record<string, unknown>
  return {
    ...actual,
    repairMessages: (msgs: unknown[]) => ({ repaired: msgs, removed: 0 }),
  }
})
vi.mock('@ihui/context-compaction', async (importOriginal) => {
  const actual = (await importOriginal()) as Record<string, unknown>
  return { ...actual, compressContextIfNeeded: vi.fn() }
})
vi.mock('../src/db/chat-queries.js', () => ({
  createMessage: mockCreateMessage,
  patchConversationMetadata: vi.fn().mockResolvedValue(undefined),
  replaceMessages: vi.fn().mockResolvedValue(undefined),
  createConversation: vi.fn(),
  findConversationsByUser: vi.fn(),
  findConversationById: mockFindConversationById,
  findRecentUserAttachmentMessages: mockFindRecentUserAttachmentMessages,
  updateConversation: vi.fn(),
  deleteConversation: vi.fn(),
  deleteConversationsBatch: vi.fn(),
  favoriteConversationsBatch: vi.fn(),
  unfavoriteConversationsBatch: vi.fn(),
  setConversationsArchivedBatch: vi.fn(),
  findMessages: vi.fn(),
  findMessageById: vi.fn(),
  deleteMessage: vi.fn(),
  clearMessages: vi.fn(),
  favoriteConversation: vi.fn(),
  unfavoriteConversation: vi.fn(),
  findFavoriteConversations: vi.fn(),
  archiveConversation: vi.fn(),
  unarchiveConversation: vi.fn(),
  findMessagesForExport: vi.fn().mockResolvedValue([]),
  findMessagesForShare: vi.fn(),
  saveCompressedContext: vi.fn(),
  setConversationShareToken: vi.fn(),
  findConversationByShareToken: vi.fn(),
  regenerateConversationMessages: vi.fn(),
  branchConversationFrom: vi.fn(),
}))
vi.mock('../src/db/index.js', () => ({ db: {}, dbRead: {} }))
const { mockRecordAiCost } = vi.hoisted(() => ({ mockRecordAiCost: vi.fn() }))
vi.mock('../src/plugins/ai-cost.js', () => ({ recordAiCost: mockRecordAiCost }))
const { mockBuildChatAttachmentContext } = vi.hoisted(() => ({
  mockBuildChatAttachmentContext: vi.fn(),
}))
vi.mock('../src/services/chat-attachment-context.js', async (importOriginal) => {
  const actual = (await importOriginal()) as Record<string, unknown>
  return {
    ...actual,
    buildChatAttachmentContext: mockBuildChatAttachmentContext,
  }
})

import { aiChatStreamRoutes } from '../src/routes/ai-chat-stream.js'

const USER_TOKEN = 'Bearer user-token'
const INPUT_ID = 'input-019cfe1234567890abcdef'
const USER_ID = '00000000-0000-4000-8000-000000000001'

function mockUser() {
  mockVerifyAccessToken.mockResolvedValue({
    userId: USER_ID,
    phone: '13800000001',
    familyId: '00000000-0000-4000-8000-000000000002',
    roleId: 0,
  })
  // F-03(2026-11-08):/chat/stream 先核会话归属,非本人/查不到一律 404。
  // 归属查询走 chat-queries.findConversationById,本文件桩成"存在且属于当前用户"。
  mockFindConversationById.mockResolvedValue({ id: 'conv-owned', userId: USER_ID })
  mockFindRecentUserAttachmentMessages.mockReset()
  mockFindRecentUserAttachmentMessages.mockResolvedValue([])
}

/** 上游 admission 帧载荷(send-admission.ts 帧形状:事件名 admission,data 顶层平铺) */
const ADMISSION_DATA = {
  type: 'admission',
  inputId: INPUT_ID,
  disposition: 'accepted',
  messageId: 'msg-admission-1',
}

/** mock ai-service SSE 流:admission(首帧)→ chunk → done */
const UPSTREAM_SSE = [
  `event: admission\ndata: ${JSON.stringify(ADMISSION_DATA)}\n\n`,
  `event: chunk\ndata: ${JSON.stringify({ type: 'chunk', content: '你好' })}\n\n`,
  `event: done\ndata: ${JSON.stringify({ type: 'done' })}\n\n`,
].join('')

function mockAIServiceSSE() {
  const capturedBodies: Record<string, unknown>[] = []
  const originalFetch = globalThis.fetch
  globalThis.fetch = vi.fn().mockImplementation((_url, init) => {
    const body = JSON.parse((init as RequestInit).body as string) as Record<string, unknown>
    capturedBodies.push(body)
    return Promise.resolve({
      ok: true,
      body: new ReadableStream({
        start(controller) {
          const encoder = new TextEncoder()
          controller.enqueue(encoder.encode(UPSTREAM_SSE))
          controller.close()
        },
      }),
    })
  }) as unknown as typeof globalThis.fetch
  return {
    capturedBodies,
    restore: () => {
      globalThis.fetch = originalFetch
    },
  }
}

describe('差距① 网关侧:inputId 上行 + admission 帧下行(/chat/stream)', () => {
  const server = Fastify({ logger: false })

  beforeAll(async () => {
    await server.register(aiChatStreamRoutes, { prefix: '/api/ai' })
    await server.ready()
  })

  afterAll(async () => {
    await server.close()
  })

  beforeEach(() => {
    mockCreateMessage.mockClear()
  })

  it('inputId 原样到达 ai-service 请求体(白名单已放行,不被 zod strip)', async () => {
    mockUser()
    const { capturedBodies, restore } = mockAIServiceSSE()
    try {
      const res = await server.inject({
        method: 'POST',
        url: '/api/ai/chat/stream',
        headers: { authorization: USER_TOKEN },
        body: {
          messages: [{ role: 'user', content: 'hi' }],
          model: 'gpt-4o',
          inputId: INPUT_ID,
          metadata: { conversationId: 'conv-i1', messageId: 'msg-i1' },
        },
      })
      expect(res.statusCode).toBe(200)
      expect(capturedBodies).toHaveLength(1)
      expect(capturedBodies[0]!.inputId).toBe(INPUT_ID)
    } finally {
      restore()
    }
  })

  it('不带 inputId 时不注入 key(undefined 经 JSON.stringify 省略,旧客户端零变化)', async () => {
    mockUser()
    const { capturedBodies, restore } = mockAIServiceSSE()
    try {
      const res = await server.inject({
        method: 'POST',
        url: '/api/ai/chat/stream',
        headers: { authorization: USER_TOKEN },
        body: {
          messages: [{ role: 'user', content: 'hi' }],
          model: 'gpt-4o',
        },
      })
      expect(res.statusCode).toBe(200)
      expect(capturedBodies).toHaveLength(1)
      expect('inputId' in capturedBodies[0]!).toBe(false)
    } finally {
      restore()
    }
  })

  it('带 userMessageId ⇒ 开流前先落用户消息,且先于上游 fetch(顺序保证不靠浏览器竞态)', async () => {
    mockUser()
    const USER_MSG_ID = '11111111-1111-4111-8111-111111111111'
    const { restore } = mockAIServiceSSE()
    try {
      const res = await server.inject({
        method: 'POST',
        url: '/api/ai/chat/stream',
        headers: { authorization: USER_TOKEN },
        body: {
          messages: [{ role: 'user', content: 'hi' }],
          model: 'gpt-4o',
          metadata: {
            conversationId: 'conv-owned',
            messageId: 'msg-a',
            userMessageId: USER_MSG_ID,
            userMessageContent: 'hi',
          },
        },
      })
      expect(res.statusCode).toBe(200)
      expect(mockCreateMessage).toHaveBeenCalledTimes(1)
      expect(mockCreateMessage.mock.calls[0]![0]).toEqual({
        id: USER_MSG_ID,
        conversationId: 'conv-owned',
        role: 'user',
        content: 'hi',
      })
      const createOrder = mockCreateMessage.mock.invocationCallOrder[0]!
      const fetchMock = globalThis.fetch as unknown as {
        mock: { invocationCallOrder: number[] }
      }
      expect(createOrder).toBeLessThan(fetchMock.mock.invocationCallOrder[0]!)
    } finally {
      restore()
    }
  })

  it('空正文用户消息也前置落库(纯附件轮不退回浏览器竞态)', async () => {
    mockUser()
    const USER_MSG_ID = '33333333-3333-4333-8333-333333333333'
    const { restore } = mockAIServiceSSE()
    try {
      const res = await server.inject({
        method: 'POST',
        url: '/api/ai/chat/stream',
        headers: { authorization: USER_TOKEN },
        body: {
          messages: [{ role: 'user', content: '' }],
          model: 'gpt-4o',
          metadata: {
            conversationId: 'conv-owned',
            messageId: 'msg-empty',
            userMessageId: USER_MSG_ID,
            userMessageContent: '',
          },
        },
      })
      expect(res.statusCode).toBe(200)
      expect(mockCreateMessage).toHaveBeenCalledTimes(1)
      expect(mockCreateMessage.mock.calls[0]![0]).toEqual({
        id: USER_MSG_ID,
        conversationId: 'conv-owned',
        role: 'user',
        content: '',
      })
    } finally {
      restore()
    }
  })

  it('前置落库失败 ⇒ 500 fail-closed,且上游 fetch 一次都不发', async () => {
    mockUser()
    mockCreateMessage.mockRejectedValueOnce(new Error('DB connection lost'))
    const { capturedBodies, restore } = mockAIServiceSSE()
    try {
      const res = await server.inject({
        method: 'POST',
        url: '/api/ai/chat/stream',
        headers: { authorization: USER_TOKEN },
        body: {
          messages: [{ role: 'user', content: 'hi' }],
          model: 'gpt-4o',
          metadata: {
            conversationId: 'conv-owned',
            messageId: 'msg-a',
            userMessageId: '22222222-2222-4222-8222-222222222222',
            userMessageContent: 'hi',
          },
        },
      })
      expect(res.statusCode).toBe(500)
      expect(capturedBodies).toHaveLength(0)
    } finally {
      restore()
    }
  })

  it('文档附件正文在网关侧注入本轮 user 消息,到达 ai-service', async () => {
    mockUser()
    mockBuildChatAttachmentContext.mockResolvedValue({
      text: '<attached_files>\n### 文件：季度报告.docx\n<document>季度营收 1200 万</document>\n</attached_files>',
      files: [{ name: '季度报告.docx', chars: 12, truncated: false }],
    })
    const { capturedBodies, restore } = mockAIServiceSSE()
    try {
      const res = await server.inject({
        method: 'POST',
        url: '/api/ai/chat/stream',
        headers: { authorization: USER_TOKEN },
        body: {
          messages: [{ role: 'user', content: '看看这份报告' }],
          model: 'gpt-4o',
          attachments: [
            {
              fileId: '00000000-0000-4000-8000-000000000001',
              name: '季度报告.docx',
            },
          ],
          metadata: { conversationId: 'conv-attach', messageId: 'msg-attach' },
        },
      })
      expect(res.statusCode).toBe(200)
      expect(capturedBodies).toHaveLength(1)
      const upstreamMessages = capturedBodies[0]!.messages as Array<{
        role: string
        content: string
      }>
      expect(upstreamMessages.at(-1)?.content).toContain('季度营收 1200 万')
      expect(upstreamMessages.at(-1)?.content).toContain('<attached_files>')
    } finally {
      restore()
    }
  })

  it('没有新增附件时从会话历史续读上一轮文件,并注入本轮 user 消息', async () => {
    mockUser()
    mockFindRecentUserAttachmentMessages.mockResolvedValue([
      {
        role: 'user',
        metadata: {
          attachments: [
            {
              fileId: '00000000-0000-4000-8000-000000000001',
              name: '季度报告.docx',
            },
          ],
        },
      },
    ])
    mockBuildChatAttachmentContext.mockResolvedValue({
      text: '<attached_files>\n### 文件：季度报告.docx\n<document>季度营收 1200 万</document>\n</attached_files>',
      files: [{ name: '季度报告.docx', chars: 12, truncated: false }],
    })
    const { capturedBodies, restore } = mockAIServiceSSE()
    try {
      const res = await server.inject({
        method: 'POST',
        url: '/api/ai/chat/stream',
        headers: { authorization: USER_TOKEN },
        body: {
          messages: [{ role: 'user', content: '继续' }],
          model: 'gpt-4o',
          metadata: { conversationId: 'conv-history', messageId: 'msg-history' },
        },
      })
      expect(res.statusCode).toBe(200)
      expect(mockFindRecentUserAttachmentMessages).toHaveBeenCalledWith('conv-history', 8)
      expect(mockBuildChatAttachmentContext).toHaveBeenCalledWith(
        USER_ID,
        [{ fileId: '00000000-0000-4000-8000-000000000001', name: '季度报告.docx' }],
        { source: 'conversation' },
      )
      const upstreamMessages = capturedBodies[0]!.messages as Array<{
        role: string
        content: string
      }>
      expect(upstreamMessages.at(-1)?.content).toContain('季度营收 1200 万')
    } finally {
      restore()
    }
  })

  it('会话级附件索引优先,压缩换行后仍能续读', async () => {
    mockUser()
    mockFindConversationById.mockResolvedValue({
      id: 'conv-registry',
      userId: USER_ID,
      metadata: {
        recentAttachments: [
          {
            fileId: '00000000-0000-4000-8000-000000000002',
            name: '年度预算.xlsx',
          },
        ],
      },
    })
    mockBuildChatAttachmentContext.mockResolvedValue({
      text: '<attached_files>\n### 文件：年度预算.xlsx\n<document>预算表正文</document>\n</attached_files>',
      files: [{ name: '年度预算.xlsx', chars: 8, truncated: false }],
    })
    const { capturedBodies, restore } = mockAIServiceSSE()
    try {
      const res = await server.inject({
        method: 'POST',
        url: '/api/ai/chat/stream',
        headers: { authorization: USER_TOKEN },
        body: {
          messages: [{ role: 'user', content: '继续' }],
          model: 'gpt-4o',
          metadata: { conversationId: 'conv-registry', messageId: 'msg-registry' },
        },
      })
      expect(res.statusCode).toBe(200)
      expect(mockFindRecentUserAttachmentMessages).not.toHaveBeenCalled()
      expect(mockBuildChatAttachmentContext).toHaveBeenCalledWith(
        USER_ID,
        [{ fileId: '00000000-0000-4000-8000-000000000002', name: '年度预算.xlsx' }],
        { source: 'conversation' },
      )
      const upstreamMessages = capturedBodies[0]!.messages as Array<{
        role: string
        content: string
      }>
      expect(upstreamMessages.at(-1)?.content).toContain('预算表正文')
    } finally {
      restore()
    }
  })

  it('admission 帧不被网关吞掉:事件名与 data 字段原样到达客户端', async () => {
    mockUser()
    const { restore } = mockAIServiceSSE()
    try {
      const res = await server.inject({
        method: 'POST',
        url: '/api/ai/chat/stream',
        headers: { authorization: USER_TOKEN },
        body: {
          messages: [{ role: 'user', content: 'hi' }],
          inputId: INPUT_ID,
          metadata: { conversationId: 'conv-i2', messageId: 'msg-i2' },
        },
      })
      expect(res.statusCode).toBe(200)
      // 事件名行原样透传(admission 不在 usage|steer|fallback 配对白名单里,走通用逐行路径)
      expect(res.body).toContain('event: admission')
      const dataLine = res.body
        .split('\n')
        .find((l) => l.startsWith('data:') && l.includes('"type":"admission"'))
      expect(dataLine, 'admission data 行必须到场(不许被帧级过滤吞掉)').toBeDefined()
      const frame = JSON.parse((dataLine as string).slice(5).trim()) as Record<string, unknown>
      // 契约字段逐字保留;首帧只允许被有意注入 openTiming(additive,见 G-998168 票5)
      expect(frame.type).toBe('admission')
      expect(frame.inputId).toBe(INPUT_ID)
      expect(frame.disposition).toBe('accepted')
      expect(frame.messageId).toBe('msg-admission-1')
      expect(Object.keys(frame).sort()).toEqual(
        [...Object.keys(ADMISSION_DATA), 'openTiming'].sort(),
      )
      // 主流不被 admission 帧截断:后续 chunk/done 同样到场
      expect(res.body).toContain('event: chunk')
      expect(res.body).toContain('event: done')
    } finally {
      restore()
    }
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
