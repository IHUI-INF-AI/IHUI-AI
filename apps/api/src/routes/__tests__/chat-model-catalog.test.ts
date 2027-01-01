// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 商用须遵守 LICENSE（源码开放；生产使用与对外服务需商业授权）。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * GET /api/chat/models — 统一模型目录契约测试(2026-12-02 立,2026-12-03 聚合)。
 *
 * 锁五件事:
 * 1. 平台行打 channel=platform,号池行打 channel=pool;
 * 2. 同名模型按 model_key 聚成一行,routes 里同时保留平台与各端口号池通道;
 * 3. 非管理员看不到受限模型;
 * 4. 号池清单失败只降级为「只有平台行」,不拖垮整份目录;
 * 5. 平台判死清单不跨通道误杀号池通道。
 */
import { describe, it, expect, vi, beforeEach } from 'vitest'
import Fastify, { type FastifyInstance } from 'fastify'

vi.hoisted(() => {
  process.env.DATABASE_URL ??= 'postgresql://test:test@localhost:5432/test'
  process.env.JWT_SECRET ??= 'test-jwt-secret-for-vitest-at-least-32-chars'
})

const hoisted = vi.hoisted(() => ({
  admin: false,
  poolItems: [] as Array<Record<string, unknown>>,
  poolError: false,
  poolOpts: null as unknown,
  upstreamError: false,
  upstreamCalls: 0,
  lastUpstreamUrl: '',
  upstreamModels: [] as Array<Record<string, unknown>>,
  upstreamUnavailable: [{ id: 'stepfun/dead', reason: 'quota' }] as Array<Record<string, unknown>>,
  contextIndex: new Map<string, number>(),
}))

vi.mock('../../plugins/auth.js', () => ({
  checkAuth: async (request: { userId?: string }) => {
    request.userId = 'u-test'
  },
}))
vi.mock('../../plugins/require-permission.js', () => ({
  isSystemAdmin: () => hoisted.admin,
}))
vi.mock('../../db/queries.js', () => ({
  isSystemAdminUser: async () => hoisted.admin,
}))
vi.mock('../../utils/ai-service-fetch.js', () => ({
  aiServiceFetch: async (_ctx: unknown, url?: string) => {
    hoisted.upstreamCalls += 1
    hoisted.lastUpstreamUrl = String(url ?? '')
    if (hoisted.upstreamError) throw new Error('ai-service down')
    return new Response(
      JSON.stringify({
        models: hoisted.upstreamModels,
        unavailable: hoisted.upstreamUnavailable,
        default: 'auto',
        stub_mode: false,
      }),
      { status: 200, headers: { 'Content-Type': 'application/json' } },
    )
  },
}))
vi.mock('../../services/relay-account-pool-service.js', () => ({
  listUserPoolModels: async (_userId: string, opts: unknown) => {
    hoisted.poolOpts = opts
    if (hoisted.poolError) throw new Error('pool down')
    return hoisted.poolItems
  },
}))
vi.mock('../../services/pool-reasoning-efforts.js', () => ({
  attachPoolReasoningEfforts: (rows: Array<Record<string, unknown>>) => rows,
}))
vi.mock('../../services/model-context-index.js', () => ({
  loadModelContextIndex: async () => hoisted.contextIndex,
}))
vi.mock('../llm-models.js', () => ({
  attachPointsMultiplier: async (data: unknown) => data,
  isRestrictedModel: (id: string) => id.startsWith('stepfun/'),
}))

import {
  chatModelCatalogRoutes,
  resetChatModelCatalogPlatformCacheForTest,
} from '../chat-model-catalog.js'

let app: FastifyInstance
beforeEach(async () => {
  resetChatModelCatalogPlatformCacheForTest()
  hoisted.admin = false
  hoisted.poolError = false
  hoisted.poolOpts = null
  hoisted.upstreamError = false
  hoisted.upstreamCalls = 0
  hoisted.lastUpstreamUrl = ''
  hoisted.poolItems = []
  hoisted.upstreamModels = []
  hoisted.contextIndex = new Map()
  hoisted.upstreamUnavailable = [{ id: 'stepfun/dead', reason: 'quota' }]
  app = Fastify()
  await app.register(chatModelCatalogRoutes, { prefix: '/api/chat' })
  await app.ready()
})

describe('GET /api/chat/models', () => {
  it('平台行与号池行按模型名聚成一行,routes 展开两腿通道', async () => {
    hoisted.upstreamModels = [
      { id: 'stepfun/step-3.7-flash', name: 'Step 3.7', provider: 'stepfun' },
      {
        id: 'deepseek/deepseek-v4-flash',
        name: 'DeepSeek V4',
        provider: 'deepseek',
        public_name: 'DeepSeek V4',
      },
    ]
    hoisted.poolItems = [
      {
        // 接入端口是 workbuddy,id 还带厂商命名空间:目录仍应与平台腿聚成一行
        id: 'workbuddy/deepseek/deepseek-v4-flash',
        name: '池里的 DeepSeek',
        provider: 'workbuddy',
        public_name: 'DeepSeek V4',
        accountCount: 2,
        source: 'preset',
        verified: true,
        verifiedAt: 100,
        pointsMultiplier: 3,
        category: 'chat',
        modelTier: 'latest',
      },
      {
        id: 'workbuddy/hy4flash-free',
        name: 'HY4 Flash',
        provider: 'workbuddy',
        public_name: 'HY4 Flash',
        accountCount: 1,
        source: 'upstream',
        verified: true,
        verifiedAt: 200,
        pointsMultiplier: 1,
        contextLength: 128000,
        inputPricePerMillion: 3.5,
        outputPricePerMillion: 7,
        category: 'chat',
        modelTier: 'latest',
      },
    ]

    const res = await app.inject({ method: 'GET', url: '/api/chat/models' })
    expect(res.statusCode).toBe(200)
    const body = res.json() as {
      code: number
      data: {
        models: Array<Record<string, unknown>>
        default: string
        unavailable: Array<Record<string, unknown>>
      }
    }
    expect(body.code).toBe(0)
    expect(body.data.default).toBe('auto')
    expect(body.data.unavailable).toHaveLength(1)
    // 非管理员:stepfun 受限模型被过滤;剩下 DeepSeek 一行 + HY4 Flash 一行
    expect(body.data.models.map((m) => m.id)).toEqual([
      'deepseek/deepseek-v4-flash',
      'workbuddy/hy4flash-free',
    ])
    expect(hoisted.poolOpts).toEqual({
      includeOpsPool: true,
      splitScopes: true,
      fast: true,
      applyPromotion: false,
    })

    const deepseek = body.data.models[0]!
    expect(deepseek.channel).toBe('platform')
    // 2026-12-14:普通用户保留真实模型名,不暴露上游聚合商名;
    // 不再把模型名改写成「通用 XX」这类看不懂的代号。
    expect(String(deepseek.name)).toBe('DeepSeek V4')
    expect(String(deepseek.name)).not.toContain('智汇AI')
    expect(deepseek.provider).toBe('zhihui')
    expect(deepseek.public_brand).toBe(true)
    expect(deepseek.model_key).toBe('|deepseek-v4-flash')
    // 顶层发送值是平台句柄,裸名跟平台通道一致;号池通道自己保留真实上游名
    expect(deepseek.bare_model).toBe('deepseek-v4-flash')
    expect(deepseek.route_count).toBe(2)
    expect(deepseek.account_count).toBe(2)
    // 平台优先,号池通道挂在同一行的 routes 里
    expect(
      (deepseek.routes as Array<Record<string, unknown>>).map((r) => [r.id, r.channel]),
    ).toEqual([
      ['deepseek/deepseek-v4-flash', 'platform'],
      ['workbuddy/deepseek/deepseek-v4-flash', 'pool'],
    ])
    expect((deepseek.routes as Array<Record<string, unknown>>)[1]?.bare_model).toBe(
      'deepseek/deepseek-v4-flash',
    )

    const hy4 = body.data.models[1]!
    expect(hy4.channel).toBe('pool')
    expect(hy4.account_count).toBe(1)
    expect(hy4.context_length).toBe(1_048_576)
    expect(hy4.inputPricePerMillion).toBe(3.5)
    expect(hy4.outputPricePerMillion).toBe(7)
    // 号池行已带输入/输出分项真实单价时原样保留，不再被单一倍率覆盖成同价。
    expect(hy4.points_multiplier).toBe(1)
    expect(hy4.health_status).toBe('healthy')
  })

  it('号池行的 32000 占位值被官方精确窗口覆盖', async () => {
    hoisted.upstreamModels = []
    hoisted.poolItems = [
      {
        id: 'glm-5.4',
        name: 'glm-5.4',
        provider: 'trae',
        accountCount: 2,
        source: 'preset',
        verified: true,
        contextLength: 32000,
        pointsMultiplier: 1,
      },
    ]
    const res = await app.inject({ method: 'GET', url: '/api/chat/models' })
    expect(res.statusCode).toBe(200)
    const model = (res.json() as { data: { models: Array<Record<string, unknown>> } }).data
      .models[0]!
    expect(model.context_length).toBe(1_048_576)
    expect((model.routes as Array<Record<string, unknown>>)[0]?.context_length).toBe(1_048_576)
  })

  it('号池上报 0 时用官方精确窗口补全', async () => {
    hoisted.upstreamModels = []
    hoisted.poolItems = [
      {
        id: 'Doubao-Seed-2.1-Pro',
        name: 'Seed 2.1 Pro',
        provider: 'workbuddy',
        accountCount: 1,
        source: 'preset',
        verified: true,
        contextLength: 0,
      },
      {
        id: 'hunyuan-2.0-thinking',
        name: 'Hunyuan 2.0 Thinking',
        provider: 'workbuddy',
        accountCount: 1,
        source: 'preset',
        verified: true,
        contextLength: 0,
      },
    ]
    const res = await app.inject({ method: 'GET', url: '/api/chat/models' })
    expect(res.statusCode).toBe(200)
    const models = (res.json() as { data: { models: Array<Record<string, unknown>> } }).data.models
    const byId = new Map(models.map((m) => [m.id, m]))
    expect(byId.get('Doubao-Seed-2.1-Pro')?.context_length).toBe(1_048_576)
    expect(byId.get('hunyuan-2.0-thinking')?.context_length).toBe(192_000)
  })

  it('未登记模型的 32000 占位值不会进目录', async () => {
    hoisted.upstreamModels = [
      {
        id: 'swiftapi/custom-no-window',
        name: 'Custom No Window',
        provider: 'swiftapi',
        context_length: 32000,
      },
    ]
    hoisted.poolItems = [
      {
        id: 'workbuddy/custom-no-window',
        name: 'Custom No Window',
        provider: 'workbuddy',
        accountCount: 1,
        source: 'preset',
        verified: true,
        contextLength: 32000,
      },
    ]
    const res = await app.inject({ method: 'GET', url: '/api/chat/models' })
    expect(res.statusCode).toBe(200)
    const model = (res.json() as { data: { models: Array<Record<string, unknown>> } }).data
      .models[0]!
    expect(model.context_length).toBe(0)
    expect(
      (model.routes as Array<Record<string, unknown>>).every(
        (route) => route.context_length === undefined,
      ),
    ).toBe(true)
  })

  it('顶层上下文取全库最大明确窗口,不被先命中的小窗口盖住', async () => {
    hoisted.upstreamModels = [
      {
        id: 'swiftapi/gpt-6-luna',
        name: 'GPT-6 Luna',
        provider: 'swiftapi',
        context_length: 200_000,
      },
    ]
    hoisted.contextIndex = new Map([['|gpt-6-luna', 1_050_000]])
    const res = await app.inject({ method: 'GET', url: '/api/chat/models' })
    expect(res.statusCode).toBe(200)
    const model = (res.json() as { data: { models: Array<Record<string, unknown>> } }).data
      .models[0]!
    expect(model.context_length).toBe(1_050_000)
    expect((model.routes as Array<Record<string, unknown>>)[0]?.context_length).toBe(200_000)
  })

  it('同一裸模型挂在多个反代端口时,routes 不因 id 相同而丢端口', async () => {
    hoisted.upstreamModels = []
    hoisted.poolItems = ['trae', 'workbuddy', 'zcode'].map((provider) => ({
      id: 'glm-5.3-flash',
      name: 'GLM-5.3-Flash',
      provider,
      public_name: 'GLM-5.3 Flash',
      accountCount: 1,
      source: 'preset',
      verified: true,
      pointsMultiplier: 1,
    }))
    const res = await app.inject({ method: 'GET', url: '/api/chat/models' })
    expect(res.statusCode).toBe(200)
    const body = res.json() as { data: { models: Array<Record<string, unknown>> } }
    expect(body.data.models).toHaveLength(1)
    const row = body.data.models[0]!
    expect(row.model_key).toBe('|glm-5.3-flash')
    expect(row.route_count).toBe(3)
    expect(
      (row.routes as Array<Record<string, unknown>>).map((r) => [r.provider, r.id, r.channel]),
    ).toEqual([
      ['trae', 'glm-5.3-flash', 'pool'],
      ['workbuddy', 'glm-5.3-flash', 'pool'],
      ['zcode', 'glm-5.3-flash', 'pool'],
    ])
  })

  it('管理员可见受限模型;号池失败只返回平台行', async () => {
    hoisted.admin = true
    hoisted.poolError = true
    hoisted.upstreamModels = [
      { id: 'stepfun/step-3.7-flash', name: 'Step 3.7', provider: 'stepfun' },
    ]
    const res = await app.inject({ method: 'GET', url: '/api/chat/models' })
    expect(res.statusCode).toBe(200)
    const body = res.json() as { data: { models: Array<Record<string, unknown>> } }
    expect(body.data.models).toHaveLength(1)
    expect(body.data.models[0]?.channel).toBe('platform')
  })

  it('平台判死清单不跨通道标死号池独有行', async () => {
    hoisted.upstreamModels = []
    hoisted.upstreamUnavailable = [{ id: 'workbuddy/hy4flash-free', reason: 'quota' }]
    hoisted.poolItems = [
      {
        id: 'workbuddy/hy4flash-free',
        name: 'HY4 Flash',
        provider: 'workbuddy',
        public_name: 'HY4 Flash',
        accountCount: 1,
        source: 'upstream',
        verified: true,
        pointsMultiplier: 1,
      },
    ]
    const res = await app.inject({ method: 'GET', url: '/api/chat/models' })
    expect(res.statusCode).toBe(200)
    const body = res.json() as {
      data: { models: Array<Record<string, unknown>>; unavailable: Array<Record<string, unknown>> }
    }
    expect(body.data.models).toHaveLength(1)
    expect(body.data.models[0]?.channel).toBe('pool')
    // 上游 unavailable 里写的是平台同名 id,但这份目录里该 id 只属于号池 —— 不能连带标死
    expect(body.data.unavailable).toHaveLength(0)
  })

  it('平台腿判死保留给平台通道,同模型的号池通道仍可选中', async () => {
    hoisted.upstreamModels = [
      {
        id: 'deepseek/deepseek-v4-flash',
        name: 'DeepSeek V4',
        provider: 'deepseek',
        public_name: 'DeepSeek V4',
      },
    ]
    hoisted.upstreamUnavailable = [{ id: 'deepseek/deepseek-v4-flash', reason: 'quota' }]
    hoisted.poolItems = [
      {
        id: 'workbuddy/deepseek/deepseek-v4-flash',
        name: '池里的 DeepSeek',
        provider: 'workbuddy',
        public_name: 'DeepSeek V4',
        accountCount: 2,
        source: 'preset',
        verified: true,
      },
    ]
    const res = await app.inject({ method: 'GET', url: '/api/chat/models' })
    expect(res.statusCode).toBe(200)
    const body = res.json() as {
      data: { models: Array<Record<string, unknown>>; unavailable: Array<Record<string, unknown>> }
    }
    expect(body.data.models).toHaveLength(1)
    const row = body.data.models[0]!
    expect(row.route_count).toBe(2)
    expect(body.data.unavailable).toHaveLength(1)
    expect(body.data.unavailable[0]?.id).toBe('deepseek/deepseek-v4-flash')
    // 平台通道已判死:顶层发送值改走还有账号的号池,不再默认打官方 key
    expect(row.channel).toBe('pool')
    expect(row.id).toBe('workbuddy/deepseek/deepseek-v4-flash')
  })

  it('平台目录整体失败时仍返回号池行,不把两边一起判死', async () => {
    hoisted.upstreamError = true
    hoisted.poolItems = [
      {
        id: 'workbuddy/hy4flash-free',
        name: 'HY4 Flash',
        provider: 'workbuddy',
        public_name: 'HY4 Flash',
        accountCount: 1,
        source: 'upstream',
        verified: true,
        pointsMultiplier: 1,
      },
    ]
    const res = await app.inject({ method: 'GET', url: '/api/chat/models' })
    expect(res.statusCode).toBe(200)
    const body = res.json() as {
      data: { models: Array<Record<string, unknown>>; default: string }
    }
    expect(body.data.models).toHaveLength(1)
    expect(body.data.models[0]?.channel).toBe('pool')
    // 平台目录整体失败时不能再把 default 指回 'auto'(auto 仍要走平台腿)
    expect(body.data.default).toBe('workbuddy/hy4flash-free')
  })

  it('平台目录短暂失败时回退最近一次成功快照,实测能力字段不消失', async () => {
    hoisted.upstreamModels = [
      {
        id: 'swiftapi/glm-5.4',
        name: 'glm-5.4',
        provider: 'swiftapi',
        caps_verified: {
          stream: true,
          tools: true,
          context: { ok: true, tokens: 16000 },
        },
        capabilities: { vision: true, reasoning: true, tools: true, fim: false },
      },
    ]
    const first = await app.inject({ method: 'GET', url: '/api/chat/models' })
    const firstBody = first.json() as {
      data: { models: Array<Record<string, unknown>> }
    }
    expect(firstBody.data.models[0]?.caps_verified).toMatchObject({ stream: true })

    // 模拟 ai-service 重启窗口:平台腿失败(force 强制真打上游),但最近成功快照仍在 10 分钟有效期内。
    hoisted.upstreamError = true
    const second = await app.inject({ method: 'GET', url: '/api/chat/models?force=1' })
    expect(hoisted.upstreamCalls).toBe(2)
    const secondBody = second.json() as {
      data: { models: Array<Record<string, unknown>> }
    }
    const row = secondBody.data.models[0]
    expect(row?.channel).toBe('platform')
    expect(row?.caps_verified).toEqual({
      stream: true,
      tools: true,
      context: { ok: true, tokens: 16000 },
    })
    expect(row?.capabilities).toEqual({ vision: true, reasoning: true, tools: true, fim: false })
  })

  it('force=1 绕过 15 秒快照新鲜窗并取到 AI 服务最新目录', async () => {
    hoisted.upstreamModels = [{ id: 'swiftapi/first', name: 'First', provider: 'swiftapi' }]
    const first = await app.inject({ method: 'GET', url: '/api/chat/models' })
    expect(
      (first.json() as { data: { models: Array<{ id: string }> } }).data.models.map((m) => m.id),
    ).toEqual(['swiftapi/first'])
    expect(hoisted.upstreamCalls).toBe(1)
    expect(hoisted.lastUpstreamUrl).toBe('/api/llm/models')

    // 15 秒新鲜窗内普通请求仍走快照,不打 AI 服务。
    hoisted.upstreamModels = [{ id: 'swiftapi/second', name: 'Second', provider: 'swiftapi' }]
    const cached = await app.inject({ method: 'GET', url: '/api/chat/models' })
    expect(
      (cached.json() as { data: { models: Array<{ id: string }> } }).data.models.map((m) => m.id),
    ).toEqual(['swiftapi/first'])
    expect(hoisted.upstreamCalls).toBe(1)

    // force=1 必须同步绕过快照,并要求 AI 服务跳过自身缓存。
    const forced = await app.inject({ method: 'GET', url: '/api/chat/models?force=1' })
    expect(hoisted.upstreamCalls).toBe(2)
    expect(hoisted.lastUpstreamUrl).toBe('/api/llm/models?fresh=1')
    expect(
      (forced.json() as { data: { models: Array<{ id: string }> } }).data.models.map((m) => m.id),
    ).toEqual(['swiftapi/second'])
  })

  it('平台目录成功返回空时覆盖旧快照,后续请求不再复活已下线模型', async () => {
    hoisted.upstreamModels = [{ id: 'swiftapi/old', name: 'Old', provider: 'swiftapi' }]
    const first = await app.inject({ method: 'GET', url: '/api/chat/models' })
    expect(
      (first.json() as { data: { models: Array<{ id: string }> } }).data.models.map((m) => m.id),
    ).toEqual(['swiftapi/old'])

    // 全部模型被判死/隐藏:AI 服务成功返回空列表,不得回退旧快照。
    hoisted.upstreamModels = []
    const emptied = await app.inject({ method: 'GET', url: '/api/chat/models?force=1' })
    expect(emptied.statusCode).toBe(200)
    expect(
      (emptied.json() as { data: { models: Array<{ id: string }> } }).data.models,
    ).toEqual([])
    expect(hoisted.upstreamCalls).toBe(2)

    // 后续普通请求命中"成功空"快照,仍为空而不是旧的 swiftapi/old。
    const after = await app.inject({ method: 'GET', url: '/api/chat/models' })
    expect(
      (after.json() as { data: { models: Array<{ id: string }> } }).data.models,
    ).toEqual([])
    expect(hoisted.upstreamCalls).toBe(2)
  })

  it('普通用户看到的模型名剥掉 @cf 路由前缀，但 id 保持不变', async () => {
    hoisted.upstreamModels = [
      {
        id: '@cf/qwen/qwen2.5-coder-32b-instruct',
        name: '@cf Qwen Qwen2.5 Coder 32B Instruct',
        provider: 'cloudflare_workers_ai',
      },
    ]
    const res = await app.inject({ method: 'GET', url: '/api/chat/models' })
    expect(res.statusCode).toBe(200)
    const body = res.json() as { data: { models: Array<Record<string, unknown>> } }
    const row = body.data.models[0]!
    expect(row.id).toBe('@cf/qwen/qwen2.5-coder-32b-instruct')
    expect(row.name).toBe('Qwen2.5 Coder 32B Instruct')
    expect((row.routes as Array<Record<string, unknown>>)[0]?.name).toBe(
      'Qwen2.5 Coder 32B Instruct',
    )
  })

  it('普通用户保留原始模型名，只隐藏上游供应商字段', async () => {
    hoisted.upstreamModels = [
      { id: 'auto', name: 'Auto', provider: 'ihui' },
      { id: 'dmodel', name: 'Default Model', provider: 'ihui' },
    ]
    hoisted.poolItems = [
      {
        id: 'workbuddy/legacy-alias',
        name: 'Legacy Alias',
        provider: 'workbuddy',
        accountCount: 1,
        source: 'upstream',
        verified: true,
      },
    ]
    const res = await app.inject({ method: 'GET', url: '/api/chat/models' })
    expect(res.statusCode).toBe(200)
    const body = res.json() as { data: { models: Array<Record<string, unknown>> } }
    expect(body.data.models.map((m) => m.name)).toEqual(['自动', 'Default Model', 'Legacy Alias'])
    expect(body.data.models.every((m) => m.provider === 'zhihui')).toBe(true)
  })
})
// [IHUI-AI-PROVENANCE]: 版权所有者 李春川 (Li Chunchuan) · https://aizhs.top
