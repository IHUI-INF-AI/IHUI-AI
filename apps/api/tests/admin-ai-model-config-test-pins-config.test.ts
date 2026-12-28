// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 2026-11-27 回归锁: admin 配置级连通测试必须锁定当前配置行。
 *
 * 旧实现只把 model 传给 ai-service,网关按 provider_code 取第一行配置,
 * A 配置的测试结果会写进 B 配置的 lastTestStatus。本用例钉住:
 *  1. 测试目标使用目标配置自己的 baseUrl / apiKeyEnc / apiFormat;
 *  2. 模型优先 modelIdForTest,否则取该配置的启用模型行;
 *  3. 测试结果只回写到当前 config id。
 */
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import Fastify, { type FastifyInstance } from 'fastify'

const h = vi.hoisted(() => ({
  configs: [] as Array<Record<string, unknown>>,
  models: [] as Array<Record<string, unknown>>,
  testCalls: [] as Array<Record<string, unknown>>,
  updates: [] as Array<{ id: number; payload: Record<string, unknown> }>,
}))

vi.mock('../src/plugins/auth.js', () => ({
  authenticate: vi.fn(),
}))

vi.mock('../src/plugins/require-permission.js', () => ({
  requireAdmin: vi.fn().mockResolvedValue(undefined),
  requirePermission: vi.fn(() => vi.fn().mockResolvedValue(undefined)),
  requireAuth: vi.fn().mockResolvedValue(undefined),
}))

vi.mock('../src/services/llm-connectivity-test.js', () => ({
  testLlmConnectivity: vi.fn(async (target: Record<string, unknown>) => {
    h.testCalls.push(target)
    return { ok: true, status: 'success', responseMs: 42, modelEcho: 'echo-model' }
  }),
}))

vi.mock('../src/db/index.js', () => {
  function selectChain(result: () => unknown[]) {
    const thenFn = (resolve: (v: unknown) => void) => Promise.resolve(result()).then(resolve)
    const make = (): Record<string, unknown> =>
      new Proxy({} as Record<string, unknown>, {
        get(_target, prop: string) {
          if (prop === 'then') return thenFn
          return vi.fn().mockReturnValue(make())
        },
      })
    return make()
  }
  const dbMock = {
    select: vi.fn(() => {
      const row = h.configs.length > 0 ? h.configs : h.models
      return selectChain(() => row.splice(0, row.length))
    }),
    update: vi.fn(() => ({
      set: vi.fn((payload: Record<string, unknown>) => ({
        where: vi.fn(async () => {
          h.updates.push({ id: Number(payload.configId ?? 0), payload })
          return []
        }),
      })),
    })),
    insert: vi.fn(() => ({})),
    delete: vi.fn(() => ({})),
    execute: vi.fn().mockResolvedValue([]),
  }
  return { db: dbMock, dbRead: dbMock, dbClient: {} }
})

const { default: statsRoutes } = await import('../src/routes/admin/stats.js')

describe('admin ai-model-config 连通测试锁定配置行', () => {
  let app: FastifyInstance

  beforeEach(async () => {
    h.configs.length = 0
    h.models.length = 0
    h.testCalls.length = 0
    h.updates.length = 0
    app = Fastify({ logger: false })
    await app.register(statsRoutes, { prefix: '/api/admin' })
    await app.ready()
  })

  afterEach(async () => {
    await app.close()
  })

  it('优先 modelIdForTest,并使用目标配置的 baseUrl/apiKeyEnc/apiFormat', async () => {
    h.configs.push({
      id: 45,
      name: 'Agnes',
      providerCode: 'agnes',
      baseUrl: 'https://agnes.example.com/v1',
      apiKeyEnc: 'enc-key-45',
      apiFormat: 'openai_chat',
      modelIdForTest: 'agnes-3.0-flash',
      defaultModelId: null,
      enabled: true,
    })
    h.models.push({ modelId: 'agnes-3.0-pro' })

    const res = await app.inject({
      method: 'POST',
      url: '/api/admin/ai-model-config/45/test',
    })

    expect(res.statusCode).toBe(200)
    expect(res.json().data.status).toBe('success')
    expect(h.testCalls).toHaveLength(1)
    expect(h.testCalls[0]).toMatchObject({
      baseUrl: 'https://agnes.example.com/v1',
      apiKeyEnc: 'enc-key-45',
      providerCode: 'agnes',
      apiFormat: 'openai_chat',
      modelId: 'agnes-3.0-flash',
    })
    expect(h.updates).toHaveLength(1)
    expect(h.updates[0]!.payload.lastTestStatus).toBe('success')
    expect(h.updates[0]!.payload.lastTestResponseMs).toBe(42)
  })

  it('无 modelIdForTest 时回退该配置的启用模型行,不串到其他配置', async () => {
    h.configs.push({
      id: 4,
      name: 'Anthropic',
      providerCode: 'anthropic',
      baseUrl: 'https://api.anthropic.com',
      apiKeyEnc: 'enc-key-4',
      apiFormat: 'anthropic_messages',
      modelIdForTest: null,
      defaultModelId: null,
      enabled: true,
    })
    h.models.push({ modelId: 'claude-sonnet-4-5' })

    const res = await app.inject({
      method: 'POST',
      url: '/api/admin/ai-model-config/4/test',
    })

    expect(res.statusCode).toBe(200)
    expect(h.testCalls[0]).toMatchObject({
      baseUrl: 'https://api.anthropic.com',
      apiKeyEnc: 'enc-key-4',
      apiFormat: 'anthropic_messages',
      modelId: 'claude-sonnet-4-5',
      fallbackModelId: 'claude-sonnet-4-5',
    })
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
