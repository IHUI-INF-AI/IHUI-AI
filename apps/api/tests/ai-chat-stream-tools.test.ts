// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 原生 function calling 网关透传测试 — /chat/stream + /chat/answer 的 tools/tool_choice
 *
 * 背景(2026-08-31):CLI 直连 ai-service 时原生 FC 已通(tools 字段透传 +
 * tool-call-start SSE 事件下发),但 apps/api 8802 网关的 zod schema 不含 tools,
 * safeParse 默认 strip 未声明字段 → 经网关中转的客户端(Web 等)的 tools 被丢弃。
 *
 * 本测试锁定契约:
 * 1. 请求侧:tools / tool_choice 原样到达 ai-service(字段名与
 *    LLMCompleteRequest tools: list[dict] | None, tool_choice: str | dict | None 对齐)
 * 2. 响应侧:event: tool-call-start / tool-result SSE 事件逐行透传给客户端(不被过滤/改名)
 * 3. 不带 tools 的请求不注入(undefined 时 JSON.stringify 省略 key)
 *
 * Mock 策略(参照 chat-questions.test.ts):
 * - config / @ihui/auth / @ihui/types / @ihui/context-compaction / chat-queries 全 mock
 * - global.fetch mock 捕获出站 body 并返回带 tool-call-start 的 SSE 流
 */
import { describe, it, expect, afterAll, beforeAll, afterEach, beforeEach, vi } from 'vitest'
import Fastify from 'fastify'

// 1. Mock config 避免 env 校验触发 process.exit(1)
// SignJWT:getSystemAccessToken(2026-09-04 起 aiServiceFetch 对 request=null 注入系统 token)
// 的签名链;mock 为返回固定 token 的链式 stub,摘要路径即可正常走通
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

// 2. Mock @ihui/auth(提供 verifyAccessToken 给 authenticate plugin)
const { mockVerifyAccessToken } = vi.hoisted(() => ({
  mockVerifyAccessToken: vi.fn(),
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

// auth.ts P2-14 安全加固新增 getUserStatus 查询,mock 返回 active
vi.mock('../src/db/usercenter-queries.js', () => ({ getUserStatus: vi.fn().mockResolvedValue(1) }))

// 3. Mock @ihui/types message-repair(避免依赖真实实现)
vi.mock('@ihui/types', async (importOriginal) => {
  const actual = (await importOriginal()) as Record<string, unknown>
  return {
    ...actual,
    repairMessages: (msgs: unknown[]) => ({ repaired: msgs, removed: 0 }),
  }
})

// 4. Mock @ihui/context-compaction(默认不压缩;保留真实 estimateMessagesTokens 供断言,
//    手动压缩用例可切换到真实 compressContextIfNeeded 验证伪造阈值的触发数学)
const { mockCompressContextIfNeeded, realCompactionRef } = vi.hoisted(() => ({
  mockCompressContextIfNeeded: vi.fn(),
  // vi.mock factory 提升期执行,顶层 let 不可达;用 hoisted 容器持有真实实现引用
  realCompactionRef: {
    current: null as null | ((...args: unknown[]) => unknown),
  },
}))
vi.mock('@ihui/context-compaction', async (importOriginal) => {
  const actual = (await importOriginal()) as Record<string, unknown>
  realCompactionRef.current = actual.compressContextIfNeeded as (...args: unknown[]) => unknown
  return {
    ...actual,
    compressContextIfNeeded: mockCompressContextIfNeeded,
  }
})

// 5. Mock chat-queries(/chat/answer 持久化 + 压缩 replaceMessages + chat.ts 会话查询)
//    chat.ts import 了全部查询函数,factory 需逐一提供具名导出(缺导出会导致 named import 为 undefined)
vi.mock('../src/db/chat-queries.js', () => ({
  createMessage: vi.fn().mockResolvedValue({ id: 'mock-msg-id' }),
  patchConversationMetadata: vi.fn().mockResolvedValue(undefined),
  replaceMessages: vi.fn().mockResolvedValue(undefined),
  createConversation: vi.fn(),
  findConversationsByUser: vi.fn(),
  findConversationById: vi.fn(),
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

// 5b. Mock db 实例(conversation-archive 归档落库用;insert 失败由其内部 try/catch 降级为 console.warn)
vi.mock('../src/db/index.js', () => ({ db: {}, dbRead: {} }))

// 6. Mock ai-cost(semantic-summary 计费用;避免拉起真实 db/pricing 模块链,与 services-plugins-smoke 同策略)
const { mockRecordAiCost } = vi.hoisted(() => ({ mockRecordAiCost: vi.fn() }))
vi.mock('../src/plugins/ai-cost.js', () => ({ recordAiCost: mockRecordAiCost }))

import { aiChatStreamRoutes } from '../src/routes/ai-chat-stream.js'
import { chatRoutes } from '../src/routes/chat.js'
import type { FastifyRequest } from 'fastify'
import { estimateMessagesTokens, type ChatMessage } from '@ihui/context-compaction'
import {
  findConversationById,
  findMessagesForExport,
  replaceMessages,
} from '../src/db/chat-queries.js'
import {
  generateSemanticSummary,
  primeSemanticSummary,
  getCachedSemanticSummary,
  getSemanticSummaryCacheStats,
  __clearSemanticSummaryCacheForTests,
} from '../src/utils/semantic-summary.js'

const USER_TOKEN = 'Bearer user-token'

/** findMessagesForExport 返回的 DB 消息行类型(含 conversationId / createdAt 等必填列) */
type ChatMessageRow = Awaited<ReturnType<typeof findMessagesForExport>>[number]

/** 补齐 DB 消息行的可空列(测试只关心正文与顺序) */
function makeMessageRow(
  over: Pick<ChatMessageRow, 'id' | 'conversationId' | 'role' | 'content' | 'createdAt'>,
): ChatMessageRow {
  return {
    metadata: {},
    tokens: null,
    reasoning: null,
    turnOrdinal: null,
    parentMessageId: null,
    siblingIndex: null,
    pinnedAt: null,
    bookmarkedAt: null,
    ...over,
  }
}

/** findConversationById 返回的 DB 会话行类型 */
type ChatConversationRow = NonNullable<Awaited<ReturnType<typeof findConversationById>>>

/** 补齐 DB 会话行的可空列(测试只关心归属与标题) */
function makeConversationRow(
  over: Pick<ChatConversationRow, 'id' | 'userId' | 'title' | 'model'>,
): ChatConversationRow {
  return {
    metadata: {},
    systemPrompt: null,
    lastMessageAt: null,
    lastReadAt: null,
    createdAt: new Date(),
    updatedAt: new Date(),
    archivedAt: null,
    compressedAt: null,
    compressedContext: null,
    pinned: false,
    pinnedAt: null,
    groupId: null,
    source: 'chat',
    shareToken: null,
    shareTokenExpiresAt: null,
    sourceRef: null,
    historyProjectionState: null,
    ...over,
  }
}

function mockUser() {
  mockVerifyAccessToken.mockResolvedValue({
    userId: '00000000-0000-4000-8000-000000000001',
    phone: '13800000001',
    familyId: '00000000-0000-4000-8000-000000000002',
    roleId: 0,
  })
}

/** ai-service 下发的 tool-call-start SSE 事件 data(与 llm.py 契约一致) */
const TOOL_CALL_START_DATA = {
  type: 'tool-call-start',
  toolCallId: 'call_abc123',
  toolName: 'get_weather',
  args: { city: '北京' },
}

/** mock ai-service SSE 流:tool-call-start → tool-result → chunk → done */
const UPSTREAM_SSE = [
  `event: tool-call-start\ndata: ${JSON.stringify(TOOL_CALL_START_DATA)}\n\n`,
  `event: tool-result\ndata: ${JSON.stringify({
    type: 'tool-result',
    toolCallId: 'call_abc123',
    result: '{"temp":25}',
  })}\n\n`,
  `event: chunk\ndata: ${JSON.stringify({ type: 'chunk', content: '今天 25 度' })}\n\n`,
  `event: done\ndata: ${JSON.stringify({ type: 'done' })}\n\n`,
].join('')

/** mock fetch:捕获出站 body + 返回 SSE 流,返回恢复函数 */
function mockAIServiceSSEWithTools() {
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

const OPENAI_TOOLS = [
  {
    type: 'function',
    function: {
      name: 'get_weather',
      description: '查询城市天气',
      parameters: {
        type: 'object',
        properties: { city: { type: 'string' } },
        required: ['city'],
      },
    },
  },
]

describe('原生 function calling 网关透传(/chat/stream + /chat/answer)', () => {
  const server = Fastify({ logger: false })

  beforeAll(async () => {
    await server.register(aiChatStreamRoutes, { prefix: '/api/ai' })
    await server.ready()
  })

  afterAll(async () => {
    await server.close()
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  describe('POST /api/ai/chat/stream — 请求侧 tools/tool_choice 透传', () => {
    it('tools + tool_choice 原样到达 ai-service(不被 zod strip)', async () => {
      mockUser()
      const { capturedBodies, restore } = mockAIServiceSSEWithTools()
      try {
        const res = await server.inject({
          method: 'POST',
          url: '/api/ai/chat/stream',
          headers: { authorization: USER_TOKEN },
          body: {
            messages: [{ role: 'user', content: '北京天气' }],
            model: 'gpt-4o',
            tools: OPENAI_TOOLS,
            tool_choice: 'auto',
          },
        })
        expect(res.statusCode).toBe(200)
        expect(capturedBodies).toHaveLength(1)
        const sentBody = capturedBodies[0]!
        // tools 数组原样透传(JSON schema parameters 等字段不丢失)
        expect(sentBody.tools).toEqual(OPENAI_TOOLS)
        expect(sentBody.tool_choice).toBe('auto')
      } finally {
        restore()
      }
    })

    it('tool_choice 支持对象形式({type:function, function:{name}})', async () => {
      mockUser()
      const { capturedBodies, restore } = mockAIServiceSSEWithTools()
      const toolChoice = { type: 'function', function: { name: 'get_weather' } }
      try {
        await server.inject({
          method: 'POST',
          url: '/api/ai/chat/stream',
          headers: { authorization: USER_TOKEN },
          body: {
            messages: [{ role: 'user', content: 'hi' }],
            tools: OPENAI_TOOLS,
            tool_choice: toolChoice,
          },
        })
        expect(capturedBodies[0]!.tool_choice).toEqual(toolChoice)
      } finally {
        restore()
      }
    })

    it('不带 tools 的请求不注入(undefined 不产生 key)', async () => {
      mockUser()
      const { capturedBodies, restore } = mockAIServiceSSEWithTools()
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
        const sentBody = capturedBodies[0]!
        expect('tools' in sentBody).toBe(false)
        expect('tool_choice' in sentBody).toBe(false)
        expect(sentBody.tools).toBeUndefined()
        expect(sentBody.tool_choice).toBeUndefined()
      } finally {
        restore()
      }
    })
  })

  describe('POST /api/ai/chat/stream — 响应侧 SSE 事件透传', () => {
    it('tool-call-start / tool-result 事件原样透传给客户端(不改名/不丢 data)', async () => {
      mockUser()
      const { restore } = mockAIServiceSSEWithTools()
      try {
        const res = await server.inject({
          method: 'POST',
          url: '/api/ai/chat/stream',
          headers: { authorization: USER_TOKEN },
          body: {
            messages: [{ role: 'user', content: '北京天气' }],
            tools: OPENAI_TOOLS,
          },
        })
        expect(res.statusCode).toBe(200)
        const body = res.body
        // event 名原样透传(无 agentId 时不做任何改写)
        expect(body).toContain('event: tool-call-start')
        expect(body).toContain('event: tool-result')
        expect(body).toContain('event: chunk')
        // data 原样透传:toolCallId / toolName / args 不丢
        // 口径改过一次(2026-10-05,G-998168 票5 / 拍板⑥):首帧现在**有意**被注入
        // `openTiming`(分段耗时只回传、不落库),所以"整份 data 逐字相等"这条断言
        // 会把一条已拍板的合法注入判成回归 —— required 检查因此恒红。
        // 但"不改名 / 不丢字段"这一维必须留住,而且要更严:逐字段验原样,并显式要求
        // **除 openTiming 外不得多出任何键**(否则一次误改名或偷偷加字段会被"JSON 反正变了"
        // 的噪声淹没)。逐字段断言仍然在下方,两条不重复。
        const startFrame = body.match(/event: tool-call-start\ndata: (.*)\n/)?.[1]
        expect(startFrame, 'tool-call-start 帧必须仍在,且 data 是可解析 JSON').toBeDefined()
        const forwarded = JSON.parse(startFrame as string) as Record<string, unknown>
        expect(Object.keys(forwarded).sort()).toEqual(
          [...Object.keys(TOOL_CALL_START_DATA), 'openTiming'].sort(),
        )
        expect(forwarded.type).toBe(TOOL_CALL_START_DATA.type)
        expect(forwarded.toolCallId).toBe(TOOL_CALL_START_DATA.toolCallId)
        expect(forwarded.toolName).toBe(TOOL_CALL_START_DATA.toolName)
        expect(forwarded.args).toEqual(TOOL_CALL_START_DATA.args)
        expect(typeof forwarded.openTiming).toBe('object')
        expect(body).toContain('"toolCallId":"call_abc123"')
        expect(body).toContain('"toolName":"get_weather"')
      } finally {
        restore()
      }
    })
  })

  describe('POST /api/ai/chat/answer — tools/tool_choice 同样透传(继承 schema)', () => {
    it('tools + tool_choice 到达 ai-service 且 tool-call-start 事件透传', async () => {
      mockUser()
      const { capturedBodies, restore } = mockAIServiceSSEWithTools()
      try {
        const res = await server.inject({
          method: 'POST',
          url: '/api/ai/chat/answer',
          headers: { authorization: USER_TOKEN },
          body: {
            messages: [{ role: 'user', content: 'hi' }],
            model: 'gpt-4o',
            tools: OPENAI_TOOLS,
            tool_choice: 'auto',
            questionId: 'q-1',
            answer: '继续',
          },
        })
        expect(res.statusCode).toBe(200)
        expect(capturedBodies).toHaveLength(1)
        const sentBody = capturedBodies[0]!
        expect(sentBody.tools).toEqual(OPENAI_TOOLS)
        expect(sentBody.tool_choice).toBe('auto')
        // SSE 事件同样透传
        expect(res.body).toContain('event: tool-call-start')
        expect(res.body).toContain('"toolCallId":"call_abc123"')
      } finally {
        restore()
      }
    })

    it('不带 tools 的 answer 请求不注入', async () => {
      mockUser()
      const { capturedBodies, restore } = mockAIServiceSSEWithTools()
      try {
        await server.inject({
          method: 'POST',
          url: '/api/ai/chat/answer',
          headers: { authorization: USER_TOKEN },
          body: {
            messages: [{ role: 'user', content: 'hi' }],
            questionId: 'q-1',
            answer: '继续',
          },
        })
        const sentBody = capturedBodies[0]!
        expect('tools' in sentBody).toBe(false)
        expect('tool_choice' in sentBody).toBe(false)
      } finally {
        restore()
      }
    })
  })
})

describe('generateSemanticSummary(LLM 语义摘要辅助函数,压缩触发前预生成)', () => {
  afterEach(() => {
    vi.useRealTimers()
  })

  /** 构造 8 条非 system 消息(> keepRecent=6,有 2 条落入摘要范围) */
  function buildLongMessages() {
    return Array.from({ length: 8 }, (_, i) => ({
      role: (i % 2 === 0 ? 'user' : 'assistant') as 'user' | 'assistant',
      content: `历史消息 ${i + 1}`,
    }))
  }

  it('成功:返回 LLM 摘要正文(trim),请求含 model/max_tokens=300/摘要 prompt,toCompress 为除最近 6 条外全部', async () => {
    const captured: Array<{ url: string; body: Record<string, unknown> }> = []
    const originalFetch = globalThis.fetch
    globalThis.fetch = vi.fn().mockImplementation(async (url: string, init: RequestInit) => {
      captured.push({ url, body: JSON.parse(init.body as string) as Record<string, unknown> })
      return {
        ok: true,
        json: async () => ({
          content: '  用户在调试压缩功能,关键决策:keepRecent=6  ',
          stub: false,
        }),
      }
    }) as unknown as typeof globalThis.fetch
    try {
      const summary = await generateSemanticSummary(null, buildLongMessages(), 'test-model-x')
      expect(summary).toBe('用户在调试压缩功能,关键决策:keepRecent=6')
      expect(captured).toHaveLength(1)
      expect(captured[0]!.url).toBe('http://mock-ai-service:8803/api/llm/complete')
      const body = captured[0]!.body as {
        model: string
        max_tokens: number
        messages: Array<{ role: string; content: string }>
      }
      expect(body.model).toBe('test-model-x')
      expect(body.max_tokens).toBe(300)
      expect(body.messages[0]!.role).toBe('system')
      // 摘要 prompt 要求保留任务目标/关键决策/重要数据/未完成事项
      expect(body.messages[0]!.content).toContain('任务目标')
      expect(body.messages[0]!.content).toContain('未完成事项')
      // toCompress = 非 system 消息除最近 6 条外(8-6=2 条:历史消息 1/2)
      const convText = body.messages[1]!.content
      expect(convText).toContain('历史消息 1')
      expect(convText).toContain('历史消息 2')
      expect(convText).not.toContain('历史消息 8')
    } finally {
      globalThis.fetch = originalFetch
    }
  })

  it('超时:fetch 挂起超过 3 秒被 AbortController 中断 → 返回 null(静默降级)', async () => {
    vi.useFakeTimers()
    const originalFetch = globalThis.fetch
    globalThis.fetch = vi.fn().mockImplementation((_url: string, init: RequestInit) => {
      // 永不 resolve,只在 abort 信号触发时 reject(模拟真实 fetch 的 signal 行为)
      return new Promise((_resolve, reject) => {
        init.signal?.addEventListener('abort', () => {
          const err = new Error('The operation was aborted')
          err.name = 'AbortError'
          reject(err)
        })
      })
    }) as unknown as typeof globalThis.fetch
    try {
      const promise = generateSemanticSummary(null, buildLongMessages(), 'test-model')
      const summary = await vi.advanceTimersByTimeAsync(3_000).then(() => promise)
      expect(summary).toBeNull()
    } finally {
      globalThis.fetch = originalFetch
      vi.useRealTimers()
    }
  })

  it('失败降级:HTTP 500 / stub 响应(无 LLM key)/ fetch 抛异常 → 全部返回 null', async () => {
    const originalFetch = globalThis.fetch
    try {
      // ① HTTP 500:非 2xx 直接降级
      globalThis.fetch = vi.fn().mockResolvedValue({
        ok: false,
        status: 500,
      }) as unknown as typeof globalThis.fetch
      expect(await generateSemanticSummary(null, buildLongMessages(), 'm')).toBeNull()

      // ② stub 模式(复用 batch-worker callLlmComplete 的 json.stub 判断):降级
      globalThis.fetch = vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({ content: '', stub: true }),
      }) as unknown as typeof globalThis.fetch
      expect(await generateSemanticSummary(null, buildLongMessages(), 'm')).toBeNull()

      // ③ fetch 网络异常:降级
      globalThis.fetch = vi
        .fn()
        .mockRejectedValue(new Error('ECONNREFUSED')) as unknown as typeof globalThis.fetch
      expect(await generateSemanticSummary(null, buildLongMessages(), 'm')).toBeNull()
    } finally {
      globalThis.fetch = originalFetch
    }
  })

  it('keepRecent 对齐:非 system 消息 ≤ 6 条(无可摘要部分)→ 不调 LLM 直接返回 null', async () => {
    const fetchSpy = vi.fn()
    const originalFetch = globalThis.fetch
    globalThis.fetch = fetchSpy as unknown as typeof globalThis.fetch
    try {
      const messages = Array.from({ length: 6 }, (_, i) => ({
        role: (i % 2 === 0 ? 'user' : 'assistant') as 'user' | 'assistant',
        content: `msg ${i}`,
      }))
      expect(await generateSemanticSummary(null, messages, 'm')).toBeNull()
      expect(fetchSpy).not.toHaveBeenCalled()
    } finally {
      globalThis.fetch = originalFetch
    }
  })
})

describe('语义摘要预压缩缓存(prime 70% 预生成 → getCached 88% 命中,后台预压缩能力)', () => {
  beforeEach(() => {
    __clearSemanticSummaryCacheForTests()
  })

  /** 构造 8 条非 system 消息(> keepRecent=6,toCompress 为前 2 条) */
  function buildLongMessages() {
    return Array.from({ length: 8 }, (_, i) => ({
      role: (i % 2 === 0 ? 'user' : 'assistant') as 'user' | 'assistant',
      content: `历史消息 ${i + 1}`,
    }))
  }

  /** mock ai-service 摘要接口:返回固定正文,返回恢复函数 */
  function mockSummaryFetch(content: string) {
    const originalFetch = globalThis.fetch
    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ content, stub: false }),
    }) as unknown as typeof globalThis.fetch
    return () => {
      globalThis.fetch = originalFetch
    }
  }

  /** prime 是 fire-and-forget:让一个宏任务跑完,后台微任务链(含 mocked fetch)即全部完成 */
  async function flushAsync() {
    await new Promise((resolve) => setTimeout(resolve, 0))
  }

  it('prime 后 getCached 命中(同消息)→ 返回同摘要', async () => {
    const restore = mockSummaryFetch('预生成的会话摘要')
    try {
      const messages = buildLongMessages()
      await primeSemanticSummary(null, messages, 'test-model', 'conv-1')
      await flushAsync()
      expect(getCachedSemanticSummary('conv-1', messages)).toBe('预生成的会话摘要')
    } finally {
      restore()
    }
  })

  it('消息变化后 hash 失效:getCached 返回 null', async () => {
    const restore = mockSummaryFetch('旧摘要')
    try {
      const messages = buildLongMessages()
      await primeSemanticSummary(null, messages, 'test-model', 'conv-1')
      await flushAsync()
      expect(getCachedSemanticSummary('conv-1', messages)).toBe('旧摘要')
      // 改动 toCompress 范围内的消息(第 1 条)→ 序列化文本变化 → hash 自然失效
      const changed = messages.map((m, i) => (i === 0 ? { ...m, content: '被编辑过的历史' } : m))
      expect(getCachedSemanticSummary('conv-1', changed)).toBeNull()
    } finally {
      restore()
    }
  })

  it('prime 阶段 LLM 失败(HTTP 500 / fetch 异常):不抛异常且缓存不写入', async () => {
    const originalFetch = globalThis.fetch
    try {
      // ① HTTP 500:prime 本身正常 resolve,后台生成降级为 null → 不写缓存
      globalThis.fetch = vi
        .fn()
        .mockResolvedValue({ ok: false, status: 500 }) as unknown as typeof globalThis.fetch
      await expect(
        primeSemanticSummary(null, buildLongMessages(), 'm', 'conv-err'),
      ).resolves.toBeUndefined()
      await flushAsync()
      expect(getCachedSemanticSummary('conv-err', buildLongMessages())).toBeNull()

      // ② fetch 网络异常:后台任务吞掉一切异常,不影响调用方
      globalThis.fetch = vi
        .fn()
        .mockRejectedValue(new Error('ECONNREFUSED')) as unknown as typeof globalThis.fetch
      await expect(
        primeSemanticSummary(null, buildLongMessages(), 'm', 'conv-err2'),
      ).resolves.toBeUndefined()
      await flushAsync()
      expect(getCachedSemanticSummary('conv-err2', buildLongMessages())).toBeNull()
    } finally {
      globalThis.fetch = originalFetch
    }
  })

  it('缓存容量 200:写入 201 条后最老的条目被 FIFO 淘汰', async () => {
    const restore = mockSummaryFetch('容量测试摘要')
    try {
      const messages = buildLongMessages()
      for (let i = 0; i < 201; i++) {
        await primeSemanticSummary(null, messages, 'm', `conv-${i}`)
        await flushAsync()
      }
      // 最老(conv-0)已被淘汰,最新(conv-200)仍在
      expect(getCachedSemanticSummary('conv-0', messages)).toBeNull()
      expect(getCachedSemanticSummary('conv-200', messages)).toBe('容量测试摘要')
    } finally {
      restore()
    }
  })

  it('conversationId 缺省(undefined):key 仍可用(undefined 串入 key)', async () => {
    const restore = mockSummaryFetch('匿名会话摘要')
    try {
      const messages = buildLongMessages()
      await primeSemanticSummary(null, messages, 'test-model')
      await flushAsync()
      expect(getCachedSemanticSummary(undefined, messages)).toBe('匿名会话摘要')
    } finally {
      restore()
    }
  })
})

describe('语义摘要观测与计费(hit/miss 统计 + recordAiCost 配额接入)', () => {
  /** 构造 8 条非 system 消息(> keepRecent=6,toCompress 为前 2 条) */
  function buildLongMessages() {
    return Array.from({ length: 8 }, (_, i) => ({
      role: (i % 2 === 0 ? 'user' : 'assistant') as 'user' | 'assistant',
      content: `历史消息 ${i + 1}`,
    }))
  }

  /** mock ai-service 摘要接口:返回完整 json(可带 usage),返回恢复函数 */
  function mockSummaryJsonFetch(json: Record<string, unknown>) {
    const originalFetch = globalThis.fetch
    globalThis.fetch = vi
      .fn()
      .mockResolvedValue({ ok: true, json: async () => json }) as unknown as typeof globalThis.fetch
    return () => {
      globalThis.fetch = originalFetch
    }
  }

  /** 最小 FastifyRequest 形状:aiServiceFetch 只读 headers,计费只读 userId(auth 插件挂载字段) */
  const fakeRequest = { headers: {}, userId: 'u-semantic-1' } as unknown as FastifyRequest

  beforeEach(() => {
    __clearSemanticSummaryCacheForTests()
    mockRecordAiCost.mockReset()
    mockRecordAiCost.mockResolvedValue(undefined)
  })

  it('getSemanticSummaryCacheStats:未命中 +1 miss,生成成功后命中 +1 hit,size 同步增长', async () => {
    const restore = mockSummaryJsonFetch({ content: '统计测试摘要', stub: false })
    try {
      const messages = buildLongMessages()
      const before = getSemanticSummaryCacheStats()
      // 未命中(未预生成)→ misses +1
      expect(getCachedSemanticSummary('conv-stats', messages)).toBeNull()
      const afterMiss = getSemanticSummaryCacheStats()
      expect(afterMiss.misses).toBe(before.misses + 1)
      expect(afterMiss.hits).toBe(before.hits)
      // 生成成功写缓存(generate 内部带 conversationId 的 key)→ getCached 命中,size 精确 +1
      await generateSemanticSummary(null, messages, 'm', 'conv-stats')
      expect(getCachedSemanticSummary('conv-stats', messages)).toBe('统计测试摘要')
      const afterHit = getSemanticSummaryCacheStats()
      expect(afterHit.hits).toBe(afterMiss.hits + 1)
      expect(afterHit.misses).toBe(afterMiss.misses)
      expect(afterHit.size).toBe(before.size + 1)
    } finally {
      restore()
    }
  })

  it('计费:生成成功后调 recordAiCost,usage 透传,metadata 标注 source=semantic-summary', async () => {
    const restore = mockSummaryJsonFetch({
      content: '计费测试摘要',
      stub: false,
      usage: { prompt_tokens: 120, completion_tokens: 30, total_tokens: 150 },
    })
    try {
      const summary = await generateSemanticSummary(
        fakeRequest,
        buildLongMessages(),
        'stepfun/step-3.7-flash',
        'conv-billing',
      )
      expect(summary).toBe('计费测试摘要')
      expect(mockRecordAiCost).toHaveBeenCalledTimes(1)
      const arg = mockRecordAiCost.mock.calls[0]![0] as Record<string, unknown>
      expect(arg).toMatchObject({
        userId: 'u-semantic-1',
        model: 'stepfun/step-3.7-flash',
        provider: 'stepfun',
        promptTokens: 120,
        completionTokens: 30,
        totalTokens: 150,
        requestType: 'semantic-summary',
      })
      expect(JSON.parse(arg.metadata as string)).toEqual({ source: 'semantic-summary' })
    } finally {
      restore()
    }
  })

  it('计费异常被吞:recordAiCost 抛异常时 generateSemanticSummary 仍正常返回摘要', async () => {
    const restore = mockSummaryJsonFetch({ content: '异常测试摘要', stub: false })
    try {
      mockRecordAiCost.mockRejectedValueOnce(new Error('db down'))
      await expect(
        generateSemanticSummary(fakeRequest, buildLongMessages(), 'm', 'conv-err-billing'),
      ).resolves.toBe('异常测试摘要')
    } finally {
      restore()
    }
  })

  it('request 为 null(后台路径)时跳过计费且不抛异常', async () => {
    const restore = mockSummaryJsonFetch({ content: '匿名路径摘要', stub: false })
    try {
      const summary = await generateSemanticSummary(null, buildLongMessages(), 'm', 'conv-null')
      expect(summary).toBe('匿名路径摘要')
      expect(mockRecordAiCost).not.toHaveBeenCalled()
    } finally {
      restore()
    }
  })

  it('上游无 usage 字段时按字符估算 tokens(中文为主 ~2 字符/token)', async () => {
    const restore = mockSummaryJsonFetch({ content: '无 usage 的摘要', stub: false })
    try {
      await generateSemanticSummary(fakeRequest, buildLongMessages(), 'm', 'conv-estimate')
      expect(mockRecordAiCost).toHaveBeenCalledTimes(1)
      const arg = mockRecordAiCost.mock.calls[0]![0] as {
        promptTokens: number
        completionTokens: number
        totalTokens: number
      }
      expect(Number.isInteger(arg.promptTokens)).toBe(true)
      expect(arg.promptTokens).toBeGreaterThan(0)
      expect(arg.completionTokens).toBe(Math.ceil('无 usage 的摘要'.length / 2))
      expect(arg.totalTokens).toBe(arg.promptTokens + arg.completionTokens)
    } finally {
      restore()
    }
  })
})

describe('POST /api/chat/compact — API 端手动压缩上下文', () => {
  const CONV_ID = 'conv-compact-0001'
  const USER_ID = '00000000-0000-4000-8000-000000000001'
  const server = Fastify({ logger: false })

  beforeAll(async () => {
    await server.register(chatRoutes, { prefix: '/api/chat' })
    await server.ready()
  })

  afterAll(async () => {
    await server.close()
  })

  /** 构造 12 条长中文消息(> keepRecent=6,toCompress 为前 6 条;tokens 充足覆盖伪造 limit 的 ceil 分支) */
  function buildLongRows(): ChatMessageRow[] {
    return Array.from({ length: 12 }, (_, i) =>
      makeMessageRow({
        id: `msg-${i + 1}`,
        conversationId: CONV_ID,
        role: i % 2 === 0 ? 'user' : 'assistant',
        content:
          `这是第 ${i + 1} 条历史消息,围绕上下文压缩功能展开讨论并记录关键决策与未完成事项。`.repeat(
            8,
          ),
        createdAt: new Date(),
      }),
    )
  }

  /** mock ai-service 摘要接口:返回固定正文,返回恢复函数 */
  function mockSummaryFetch(content: string) {
    const originalFetch = globalThis.fetch
    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ content, stub: false }),
    }) as unknown as typeof globalThis.fetch
    return () => {
      globalThis.fetch = originalFetch
    }
  }

  beforeEach(() => {
    mockUser()
    vi.mocked(findConversationById).mockReset()
    vi.mocked(findConversationById).mockResolvedValue(
      makeConversationRow({
        id: CONV_ID,
        userId: USER_ID,
        title: '测试会话',
        model: 'test-model',
      }),
    )
    vi.mocked(findMessagesForExport).mockReset()
    vi.mocked(findMessagesForExport).mockResolvedValue([])
    vi.mocked(replaceMessages).mockReset()
    vi.mocked(replaceMessages).mockResolvedValue(undefined)
    __clearSemanticSummaryCacheForTests()
    // 默认:压缩器不压缩(个别用例自行覆盖返回值/切换真实实现)
    mockCompressContextIfNeeded.mockReset()
    mockCompressContextIfNeeded.mockImplementation(() => ({
      compressed: false,
      messages: [],
      originalTokens: 0,
      compressedTokens: 0,
      removedCount: 0,
      trigger: 'none',
    }))
  })

  it('too_few_messages:消息 < 3 条 → 200 + reason(不报错),不进压缩器不持久化', async () => {
    vi.mocked(findMessagesForExport).mockResolvedValue([
      makeMessageRow({
        id: 'm1',
        conversationId: CONV_ID,
        role: 'user',
        content: '你好',
        createdAt: new Date(),
      }),
      makeMessageRow({
        id: 'm2',
        conversationId: CONV_ID,
        role: 'assistant',
        content: '你好,有什么可以帮你?',
        createdAt: new Date(),
      }),
    ])
    const res = await server.inject({
      method: 'POST',
      url: '/api/chat/compact',
      headers: { authorization: USER_TOKEN },
      body: { conversationId: CONV_ID },
    })
    expect(res.statusCode).toBe(200)
    const data = res.json().data
    expect(data.compressed).toBe(false)
    expect(data.reason).toBe('too_few_messages')
    expect(typeof data.originalTokens).toBe('number')
    expect(data.compressedTokens).toBe(data.originalTokens)
    expect(data.removedCount).toBe(0)
    expect(mockCompressContextIfNeeded).not.toHaveBeenCalled()
    expect(vi.mocked(replaceMessages)).not.toHaveBeenCalled()
  })

  it('压缩成功:完整管线(LLM 摘要 → 压缩器 → replaceMessages 持久化),伪造 contextLimit 按公式计算', async () => {
    const rows = buildLongRows()
    vi.mocked(findMessagesForExport).mockResolvedValue(rows)
    const compressedMessages: ChatMessage[] = [
      { role: 'user', content: '[上下文摘要 — 之前 6 条消息已压缩]\n手动压缩语义摘要' },
      ...rows.slice(6).map((m) => ({ role: m.role as ChatMessage['role'], content: m.content })),
    ]
    mockCompressContextIfNeeded.mockImplementation(() => ({
      compressed: true,
      messages: compressedMessages,
      originalTokens: 1000,
      compressedTokens: 690,
      removedCount: 6,
      trigger: 'ratio',
      usageRatio: 0.87,
    }))
    const restore = mockSummaryFetch('手动压缩语义摘要')
    try {
      const res = await server.inject({
        method: 'POST',
        url: '/api/chat/compact',
        headers: { authorization: USER_TOKEN },
        body: { conversationId: CONV_ID },
      })
      expect(res.statusCode).toBe(200)
      const data = res.json().data
      expect(data).toEqual({
        compressed: true,
        originalTokens: 1000,
        compressedTokens: 690,
        removedCount: 6,
        trigger: 'ratio',
      })
      // 手动压缩语义(CLI /compact 同构):contextLimit = max(2000, ceil(tokens / 0.87)),triggerRatio 固定 0.87
      expect(mockCompressContextIfNeeded).toHaveBeenCalledTimes(1)
      const [msgs, opts] = mockCompressContextIfNeeded.mock.calls[0]!
      expect(opts.contextLimit).toBe(Math.max(2000, Math.ceil(estimateMessagesTokens(msgs) / 0.87)))
      expect(opts.triggerRatio).toBe(0.87)
      // LLM 语义摘要透传给压缩器(缓存未命中 → 实时生成)
      expect(opts.customSummary).toBe('手动压缩语义摘要')
      // 压缩结果原子性持久化(replaceMessages);归档走旁路(db mock 失败仅 console.warn 不阻塞)
      expect(vi.mocked(replaceMessages)).toHaveBeenCalledTimes(1)
      expect(vi.mocked(replaceMessages)).toHaveBeenCalledWith(CONV_ID, compressedMessages, USER_ID)
    } finally {
      restore()
    }
  })

  it('incompressible:压缩器判定压不动 → 200 + reason,compressedTokens=originalTokens 且不持久化', async () => {
    vi.mocked(findMessagesForExport).mockResolvedValue(buildLongRows())
    mockCompressContextIfNeeded.mockImplementation(() => ({
      compressed: false,
      messages: [],
      originalTokens: 5000,
      compressedTokens: 5000,
      removedCount: 0,
      trigger: 'incompressible',
    }))
    const restore = mockSummaryFetch('降级摘要')
    try {
      const res = await server.inject({
        method: 'POST',
        url: '/api/chat/compact',
        headers: { authorization: USER_TOKEN },
        body: { conversationId: CONV_ID },
      })
      expect(res.statusCode).toBe(200)
      const data = res.json().data
      expect(data.compressed).toBe(false)
      expect(data.reason).toBe('incompressible')
      expect(data.originalTokens).toBe(5000)
      expect(data.compressedTokens).toBe(5000)
      expect(data.trigger).toBe('incompressible')
      expect(mockCompressContextIfNeeded).toHaveBeenCalledTimes(1)
      expect(vi.mocked(replaceMessages)).not.toHaveBeenCalled()
    } finally {
      restore()
    }
  })

  it('404:会话不存在 / 非本人会话一律 404(不泄露存在性),不进压缩器', async () => {
    // ① 会话不存在
    vi.mocked(findConversationById).mockResolvedValue(undefined)
    const resMissing = await server.inject({
      method: 'POST',
      url: '/api/chat/compact',
      headers: { authorization: USER_TOKEN },
      body: { conversationId: 'conv-missing' },
    })
    expect(resMissing.statusCode).toBe(404)
    expect(resMissing.json().message).toBe('对话不存在或无权限')
    // ② 会话存在但属于他人
    vi.mocked(findConversationById).mockResolvedValue(
      makeConversationRow({
        id: CONV_ID,
        userId: 'someone-else-user',
        title: '他人会话',
        model: 'test-model',
      }),
    )
    const resForbidden = await server.inject({
      method: 'POST',
      url: '/api/chat/compact',
      headers: { authorization: USER_TOKEN },
      body: { conversationId: CONV_ID },
    })
    expect(resForbidden.statusCode).toBe(404)
    expect(mockCompressContextIfNeeded).not.toHaveBeenCalled()
    expect(vi.mocked(replaceMessages)).not.toHaveBeenCalled()
  })

  it('真实压缩管线冒烟:切换真实 compressContextIfNeeded,伪造阈值使触发检查自然通过(必然压缩)', async () => {
    vi.mocked(findMessagesForExport).mockResolvedValue(buildLongRows())
    // 切换到真实实现,验证 max(2000, ceil(tokens/0.87)) + triggerRatio 0.87 的触发数学真正生效
    mockCompressContextIfNeeded.mockImplementation(
      (messages: ChatMessage[], opts: Record<string, unknown>) =>
        realCompactionRef.current!(messages, opts),
    )
    const restore = mockSummaryFetch('真实管线冒烟摘要')
    try {
      const res = await server.inject({
        method: 'POST',
        url: '/api/chat/compact',
        headers: { authorization: USER_TOKEN },
        body: { conversationId: CONV_ID },
      })
      expect(res.statusCode).toBe(200)
      const data = res.json().data
      // 无视 88% 自动阈值:手动压缩必然压缩成功(trigger=ratio,tokens 显著下降)
      expect(data.compressed).toBe(true)
      expect(data.trigger).toBe('ratio')
      expect(data.originalTokens).toBeGreaterThan(data.compressedTokens)
      expect(data.removedCount).toBeGreaterThan(0)
      // 压缩结果持久化:消息数变少(摘要 + 保留的最近消息)
      expect(vi.mocked(replaceMessages)).toHaveBeenCalledTimes(1)
      const persisted = vi.mocked(replaceMessages).mock.calls[0]![1] as ChatMessage[]
      expect(persisted.length).toBeLessThan(12)
    } finally {
      restore()
    }
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
