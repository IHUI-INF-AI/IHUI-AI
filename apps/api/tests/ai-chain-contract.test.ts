// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * AI 对话链路契约测试 ?防止 API ?AI-service 字段名漂?+ /api/llm/models 路由回归
 *
 * 背景:2026-07-17 发现 ai-chat-stream.ts ?modelId ?AI-service,
 * ?AI-service LLMCompleteRequest 期望 model,导致用户切换模型无效? * 本测试锁定契?API 必须?model 字段(?modelId),?/api/llm/models 必须可用? */
import { describe, it, expect, afterAll, beforeAll, vi, afterEach } from 'vitest'
import Fastify from 'fastify'

// Mock config 避免 env 校验触发 process.exit(1)
vi.mock('jose', () => ({ decodeJwt: () => ({}) }))
vi.mock('../src/config/index.js', () => ({
  config: {
    NODE_ENV: 'test',
    PORT: 8802,
    HOST: '0.0.0.0',
    LOG_LEVEL: 'silent',
    CORS_ORIGIN: 'http://localhost:8801',
    DATABASE_URL: 'postgres://localhost:5432/test',
    REDIS_URL: 'redis://localhost:6379',
    JWT_SECRET: 'test-jwt-secret-at-least-32-characters-long!!!',
    JWT_EXPIRES_IN: '7d',
    AI_SERVICE_URL: 'http://mock-ai-service:8803',
    CREDENTIALS_ENCRYPTION_KEY: 'a'.repeat(32),
  },
}))

// Mock @ihui/auth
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

// 2026-08-06 修复:auth.ts P2-14 安全加固新增 getUserStatus 查询,
// mock 返回 status=1(active),避免 401 '用户不存?
vi.mock('../src/db/usercenter-queries.js', () => ({ getUserStatus: vi.fn().mockResolvedValue(1) }))

// Mock db
function createChainableMock() {
  const thenFn = (resolve: (v: unknown) => void) => Promise.resolve([]).then(resolve)
  const make = (): Record<string, unknown> => {
    const proxy = new Proxy({} as Record<string, unknown>, {
      get(_target, prop: string) {
        if (prop === 'then') return thenFn
        return vi.fn().mockReturnValue(make())
      },
    })
    return proxy
  }
  return make()
}
vi.mock('../src/db/index.js', () => ({
  registerPoolTrackerCleanup: vi.fn(),
  db: {
    select: vi.fn(() => createChainableMock()),
    insert: vi.fn(() => ({
      values: vi.fn(() => ({ returning: vi.fn().mockResolvedValue([{ id: 'mock-id' }]) })),
    })),
    update: vi.fn(() => ({
      set: vi.fn(() => ({
        where: vi.fn(() => ({ returning: vi.fn().mockResolvedValue([{ id: 'mock-id' }]) })),
      })),
    })),
    delete: vi.fn(() => ({ where: vi.fn().mockResolvedValue(undefined) })),
    execute: vi.fn().mockResolvedValue([]),
  },
  dbRead: {
    select: vi.fn(() => createChainableMock()),
    execute: vi.fn().mockResolvedValue([]),
  },
  dbClient: {},
}))

// 计费不是本文件锁定的契约面:字段名映射与模型清单才是,预扣/结算直接放行。
vi.mock('../src/services/ai-points-billing.js', async (importOriginal) => {
  const actual = await importOriginal<Record<string, unknown>>()
  return {
    ...actual,
    ensureLlmPointsBalance: async () => true,
    settleLlmPointsUsage: async () => ({ points: 0, deducted: 0, shortfall: 0 }),
  }
})

// Mock @ihui/types message-repair(避免依赖真实实现)
vi.mock('@ihui/types', async (importOriginal) => {
  const actual = (await importOriginal()) as Record<string, unknown>
  return {
    ...actual,
    repairMessages: (msgs: unknown[]) => ({ repaired: msgs, removed: 0 }),
  }
})

import { llmModelsRoutes } from '../src/routes/llm-models.js'
import { aiChatStreamRoutes } from '../src/routes/ai-chat-stream.js'

// 受限模型过滤自安全强化第 1 批起 fail-closed(isSystemAdminUser 查库,桩不返行 ⇒ false
// ⇒ 清单被过滤成空)。本文件锁的是代理契约,不是过滤判据,故把该出口桩成管理员。
vi.mock('../src/db/queries.js', async (importOriginal) => {
  const actual = (await importOriginal()) as Record<string, unknown>
  return { ...actual, isSystemAdminUser: vi.fn(async () => true) }
})

const ADMIN_TOKEN = 'Bearer admin-token'

function mockAdmin() {
  mockVerifyAccessToken.mockResolvedValue({
    userId: '00000000-0000-4000-8000-000000000001',
    phone: '13800000001',
    familyId: '00000000-0000-4000-8000-000000000002',
    roleId: 1,
  })
}

describe('AI 对话链路契约', () => {
  describe('/api/llm/models 路由', () => {
    const server = Fastify({ logger: false })

    beforeAll(async () => {
      await server.register(llmModelsRoutes, { prefix: '/api/llm' })
      await server.ready()
    })

    afterAll(async () => {
      await server.close()
    })

    it('未登录可匿名浏览公开模型目录(2026-12-15 起 /models 放开,不再 401)', async () => {
      const originalFetch = globalThis.fetch
      globalThis.fetch = vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => ({
          models: [{ id: 'gpt-4o' }, { id: 'public-model' }],
          default: 'public-model',
        }),
      }) as unknown as typeof globalThis.fetch
      try {
        const res = await server.inject({ method: 'GET', url: '/api/llm/models' })
        expect(res.statusCode).toBe(200)
        const body = res.json()
        expect(body.code).toBe(0)
        // 匿名身份走 fail-closed 过滤:真实付费 key 的受限模型不得泄给未登录访客
        expect(body.data.models.map((m: { id: string }) => m.id)).toEqual(['public-model'])
      } finally {
        globalThis.fetch = originalFetch
      }
    })

    it('admin 登录后返回模型列?代理 AI-service)', async () => {
      mockAdmin()
      const mockModels = {
        models: [
          {
            id: 'stepfun/step-3.7-flash',
            name: 'Step 3.7 Flash',
            provider: 'meta',
            context_length: 128000,
            input_price: 0,
          },
          {
            id: 'gpt-4o',
            name: 'GPT-4o',
            provider: 'openai',
            context_length: 128000,
            input_price: 2.5,
          },
        ],
        default: 'stepfun/step-3.7-flash',
        stub_mode: false,
      }

      const originalFetch = globalThis.fetch
      globalThis.fetch = vi.fn().mockResolvedValue({
        ok: true,
        json: async () => mockModels,
      }) as unknown as typeof globalThis.fetch

      try {
        const res = await server.inject({
          method: 'GET',
          url: '/api/llm/models',
          headers: { authorization: ADMIN_TOKEN },
        })
        expect(res.statusCode).toBe(200)
        const body = res.json()
        expect(body.code).toBe(0)
        expect(body.data.models).toHaveLength(2)
        expect(body.data.models[0].id).toBe('stepfun/step-3.7-flash')
        expect(body.data.default).toBe('stepfun/step-3.7-flash')
      } finally {
        globalThis.fetch = originalFetch
      }
    })

    it('AI-service 不可用时返回 502', async () => {
      mockAdmin()
      const originalFetch = globalThis.fetch
      globalThis.fetch = vi.fn().mockResolvedValue({
        ok: false,
        status: 500,
        text: async () => 'Internal Server Error',
      }) as unknown as typeof globalThis.fetch

      try {
        const res = await server.inject({
          method: 'GET',
          url: '/api/llm/models',
          headers: { authorization: ADMIN_TOKEN },
        })
        expect(res.statusCode).toBe(502)
      } finally {
        globalThis.fetch = originalFetch
      }
    })
  })

  describe('ai-chat-stream 字段名契?model ?modelId)', () => {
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

    it('接受 model 字段(?AI-service LLMCompleteRequest 契约对齐)', async () => {
      mockAdmin()
      const fetchCalls: unknown[] = []
      const originalFetch = globalThis.fetch
      globalThis.fetch = vi.fn().mockImplementation((_url, init) => {
        const body = JSON.parse((init as RequestInit).body as string)
        fetchCalls.push(body)
        return Promise.resolve({
          ok: true,
          body: new ReadableStream({
            start(controller) {
              controller.close()
            },
          }),
        })
      }) as unknown as typeof globalThis.fetch

      try {
        const res = await server.inject({
          method: 'POST',
          url: '/api/ai/chat/stream',
          headers: { authorization: ADMIN_TOKEN },
          body: {
            messages: [{ role: 'user', content: 'hi' }],
            model: 'gpt-4o',
          },
        })
        expect(res.statusCode).toBe(200)
        // 验证传给 AI-service ?body ?model 字段(?modelId)
        expect(fetchCalls).toHaveLength(1)
        const sentBody = fetchCalls[0] as Record<string, unknown>
        expect(sentBody.model).toBe('gpt-4o')
        expect(sentBody.modelId).toBeUndefined()
      } finally {
        globalThis.fetch = originalFetch
      }
    })

    it('向后兼容:接受 modelId 字段并映射为 model', async () => {
      mockAdmin()
      const fetchCalls: unknown[] = []
      const originalFetch = globalThis.fetch
      globalThis.fetch = vi.fn().mockImplementation((_url, init) => {
        const body = JSON.parse((init as RequestInit).body as string)
        fetchCalls.push(body)
        return Promise.resolve({
          ok: true,
          body: new ReadableStream({
            start(controller) {
              controller.close()
            },
          }),
        })
      }) as unknown as typeof globalThis.fetch

      try {
        const res = await server.inject({
          method: 'POST',
          url: '/api/ai/chat/stream',
          headers: { authorization: ADMIN_TOKEN },
          body: {
            messages: [{ role: 'user', content: 'hi' }],
            modelId: 'claude-3-5-sonnet',
          },
        })
        expect(res.statusCode).toBe(200)
        expect(fetchCalls).toHaveLength(1)
        const sentBody = fetchCalls[0] as Record<string, unknown>
        // modelId 应被映射?model(向后兼容)
        expect(sentBody.model).toBe('claude-3-5-sonnet')
        expect(sentBody.modelId).toBeUndefined()
      } finally {
        globalThis.fetch = originalFetch
      }
    })

    it('model 优先?modelId(同时传时 model 胜出)', async () => {
      mockAdmin()
      const fetchCalls: unknown[] = []
      const originalFetch = globalThis.fetch
      globalThis.fetch = vi.fn().mockImplementation((_url, init) => {
        const body = JSON.parse((init as RequestInit).body as string)
        fetchCalls.push(body)
        return Promise.resolve({
          ok: true,
          body: new ReadableStream({
            start(controller) {
              controller.close()
            },
          }),
        })
      }) as unknown as typeof globalThis.fetch

      try {
        await server.inject({
          method: 'POST',
          url: '/api/ai/chat/stream',
          headers: { authorization: ADMIN_TOKEN },
          body: {
            messages: [{ role: 'user', content: 'hi' }],
            model: 'gpt-4o',
            modelId: 'claude-3-5-sonnet',
          },
        })
        const sentBody = fetchCalls[0] as Record<string, unknown>
        expect(sentBody.model).toBe('gpt-4o')
      } finally {
        globalThis.fetch = originalFetch
      }
    })
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
