// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// RECON-NOTE@2026-11-11 被测逻辑(号池连通过滤)由 9db63619 入主线;52991b53 旧底稿同步误删本件。本行为还原处置留痕。
/**
 * listUserPoolModels 连通过滤单测(2026-11-11):交集 + 健康 down + ok=false 降级。
 * 零真实网络/数据库:drizzle 链式 mock(join=预置行 / 其余=账号行)+ 假 trae 适配器。
 */
import { describe, it, expect, vi, beforeEach } from 'vitest'

// ── db mock:join 查询供预置登记行,其余供账号行(与 relay-account-forwarder.test 同套路)──
let presetRows: Array<{ providerCode: string; modelId: string; displayName: string }> = []
let accountRows: unknown[] = []

vi.mock('../src/db/index.js', () => {
  const withSettlers = (step: Record<string, unknown>, resolver: () => unknown[]) => {
    step.then = (resolve: (v: unknown) => void, reject?: (e: unknown) => void) =>
      Promise.resolve(resolver()).then(resolve, reject)
    step.catch = (reject?: (e: unknown) => void) => Promise.resolve(resolver()).catch(reject)
    step.finally = (fn?: () => void) => Promise.resolve(resolver()).finally(fn)
    return step
  }
  const chainSelect = () => {
    const flags = { join: false }
    const step: Record<string, unknown> = {}
    for (const m of ['from', 'where', 'limit', 'offset', 'orderBy', 'groupBy']) {
      step[m] = vi.fn(() => step)
    }
    step.innerJoin = vi.fn(() => {
      flags.join = true
      return step
    })
    return withSettlers(step, () => (flags.join ? presetRows : accountRows))
  }
  const chainWrite = () => {
    const step: Record<string, unknown> = {}
    for (const m of ['from', 'returning', 'values', 'set', 'where']) {
      step[m] = vi.fn(() => step)
    }
    return withSettlers(step, () => [])
  }
  return {
    db: { select: chainSelect, update: chainWrite, insert: chainWrite, delete: chainWrite },
    dbRead: { select: chainSelect },
  }
})

vi.mock('../src/utils/crypto.js', () => ({
  encryptField: (v: string) => `enc:${v}`,
  decryptField: (v: string) => (v.startsWith('enc:') ? v.slice(4) : v),
}))

// config 打桩:REDIS_URL 指死端口 ⇒ shared-state 走内存兜底,绝不碰真实 Redis
vi.mock('../src/config/index.js', () => ({
  config: { REDIS_URL: 'redis://127.0.0.1:1/0' },
  isProductionGuard: false,
}))

vi.mock('../src/services/relay-proxy-pool.js', () => ({
  pickProxyForAccount: async () => null,
  reportProxyFailure: async () => {},
  reportProxySuccess: async () => {},
  resolveAccountProxyUrl: (stored: string | null | undefined) => stored ?? null,
  encryptAccountProxyUrl: (plain: string | null | undefined) => plain ?? null,
  maskAccountProxyUrl: (stored: string | null | undefined) => stored ?? null,
}))

vi.mock('undici', () => ({
  ProxyAgent: class {
    close(): void {}
  },
  Agent: class {
    constructor(_opts?: unknown) {}
    close(): void {}
  },
  fetch: vi.fn(),
}))

import {
  flushPoolProviderCatalogCachePersistence,
  listUserPoolModels,
  poolModelHiddenReason,
  prioritizeNonCoolingModelProbeAccounts,
  resetPoolModelCatalogCachesForTest,
  resetPoolProviderCatalogMemoryForTest,
  setPoolProviderCatalogPersistenceForTest,
  startRelayPoolProviderCatalogWarmScheduler,
  stopRelayPoolProviderCatalogWarmScheduler,
  warmRelayPoolProviderCatalogCache,
} from '../src/services/relay-account-pool-service.js'
import {
  canonicalPoolPublicModelId,
  isPoolFreeModelAlias,
  preferredFreeUpstreamModel,
} from '../src/services/pool-model-identity.js'
import {
  normalizePoolUpstreamModelId,
  recordModelNotFound,
  resetPoolModelHealthForTest,
} from '../src/services/relay-pool-model-health.js'
import {
  registerRelayAdapter,
  type RelayModelListResult,
  type RelayUpstreamAdapter,
} from '../src/services/relay-upstream-adapters.js'
import { registerAllRelayAdapters } from '../src/services/upstream-adapters/index.js'

// 先把真实适配器注册完(registerAllRelayAdapters 进程内一次性),再覆盖 trae 为假清单适配器,
// 之后 fetchUpstreamModelIds 内部的 registerAllRelayAdapters() 是 no-op,不会顶掉假适配器。
registerAllRelayAdapters()
let detailedResult: RelayModelListResult = { ok: false }
// 按号 id 定制结果(测"坏号被好号顶上"):未命中则回落 detailedResult。
let detailedById: Map<string, RelayModelListResult> = new Map()
let detailedCalls = 0
const probedIds: string[] = []
registerRelayAdapter({
  providerCode: 'trae',
  buildChatRequest: () => {
    throw new Error('本文件只测清单过滤,不发 chat')
  },
  translateStreamChunk: () => null,
  translateNonStream: (_c: any, b: any) => b as Record<string, unknown>,
  checkHealth: async () => ({ ok: true }),
  isAuthFailure: () => false,
  listModelsDetailed: async (ctx: any) => {
    detailedCalls += 1
    const id = (ctx as { row?: { id?: string } })?.row?.id ?? ''
    probedIds.push(id)
    const rr = detailedById.get(id) ?? detailedResult
    return rr
  },
} as unknown as RelayUpstreamAdapter)

const FUTURE = new Date(Date.now() + 7 * 24 * 3600_000)
function poolAccount(id: string): unknown {
  return {
    id,
    providerCode: 'trae',
    uid: `uid-${id}`,
    name: `测试号-${id}`,
    ownerUserId: 'u-filter',
    tokenEnc: 'enc:tok',
    refreshTokenEnc: 'enc:rt',
    cookiesEnc: null,
    secretsEnc: null,
    deviceId: null,
    machineId: null,
    tokenExpiresAt: FUTURE,
    refreshExpiresAt: null,
    priority: 0,
    weight: 1,
    isEnabled: true,
    tempUnschedulable: false,
    healthStatus: 'healthy',
    healthCheckedAt: null,
    lastErrorMessage: null,
    lastUsedAt: null,
    lastRefreshAt: null,
    refreshFailureCount: 0,
    consecutiveFailures: 0,
    proxyUrl: null,
    totalCalls: 0,
    extraMetadata: {},
    createdAt: new Date(),
    updatedAt: new Date(),
  }
}

beforeEach(() => {
  presetRows = []
  accountRows = [poolAccount('acct-filter')]
  detailedResult = { ok: false }
  detailedById = new Map()
  detailedCalls = 0
  probedIds.length = 0
  resetPoolModelHealthForTest()
  resetPoolModelCatalogCachesForTest()
})

describe('listUserPoolModels 连通过滤', () => {
  it('ok=false(取不到清单):整平台不返回 —— 2026-11-18 用户定档「所有模型必须实时验证」', async () => {
    // fail-closed:没有本轮清单证据的行一律不摆出来,选择器里因此不再有「未验证」这一档。
    // 「取不到 ≠ 没模型」仍成立,但它只解释"为什么没显示",不再是"照旧显示"的理由。
    presetRows = [{ providerCode: 'trae', modelId: 'Doubao-A', displayName: '豆包A' }]
    const items = await listUserPoolModels('u-take-none')
    expect(items).toEqual([])
    expect(detailedCalls).toBe(1)
  })

  it('ok=true:上游清单不含的下架预置被交集隐藏,在册预置照出', async () => {
    presetRows = [
      { providerCode: 'trae', modelId: 'Doubao-A', displayName: '豆包A' },
      { providerCode: 'trae', modelId: 'GLM-Dead', displayName: '已下架' },
    ]
    detailedResult = { ok: true, models: [{ id: 'Doubao-A', name: 'Doubao-A' }] }
    const items = await listUserPoolModels('u-intersect')
    expect(items.map((m) => m.id)).toEqual(['Doubao-A'])
  })

  it('裸名与 `<平台>/` 前缀双形态归一比对:不误杀、不重复', async () => {
    // 登记行用带前缀形态(qoder 式),上游清单报裸名:归一后同值,预置照出且不追加第二条
    presetRows = [{ providerCode: 'trae', modelId: 'trae/GLM-4', displayName: 'GLM4' }]
    detailedResult = { ok: true, models: [{ id: 'glm-4', name: 'glm-4' }] }
    const items = await listUserPoolModels('u-dual-shape')
    expect(items.map((m) => m.id)).toEqual(['trae/GLM-4'])
    expect(items[0]!.source).toBe('preset')
  })

  it('健康 down:预置与上游条目都隐藏', async () => {
    presetRows = [{ providerCode: 'trae', modelId: 'Doubao-A', displayName: '豆包A' }]
    detailedResult = { ok: true, models: [{ id: 'Doubao-A', name: 'Doubao-A' }, { id: 'NewOne', name: 'NewOne' }] }
    recordModelNotFound('trae', 'trae/Doubao-A')
    recordModelNotFound('trae', 'doubao-a')
    const items = await listUserPoolModels('u-down')
    // 预置 Doubao-A 被 down 隐藏;同名上游条目按既有去重不再追加;NewOne 照出
    expect(items.map((m) => m.id)).toEqual(['trae/NewOne'])
  })

  it('上游独有模型照旧追加(source=upstream)', async () => {
    detailedResult = { ok: true, models: [{ id: 'NewOne', name: 'NewOne' }] }
    const items = await listUserPoolModels('u-upstream-only')
    expect(items).toHaveLength(1)
    expect(items[0]!.id).toBe('trae/NewOne')
    expect(items[0]!.name).toBe('NewOne')
    expect(items[0]!.source).toBe('upstream')
    expect(items[0]!.provider).toBe('trae')
    // 2026-11-18:能出列表的行都带本轮核对结论(前端据此不再标「未验证」)
    expect(items[0]!.verified).toBe(true)
    expect(typeof items[0]!.verifiedAt).toBe('number')
  })

  it('预置与上游条目都下发积分档位:付费模型不再默认免费', async () => {
    // 2026-11-23 根治「号池模型全显示免费」:pointsMultiplier 与真实扣分
    // inferPointsMultiplier 同源,按 5 档 tier 直接下发,前端原样显示 1x/3x/30x。
    presetRows = [
      { providerCode: 'trae', modelId: 'glm-5.3', displayName: 'GLM-5.3' },
      { providerCode: 'trae', modelId: 'ollama/llama3', displayName: 'Llama 3' },
    ]
    detailedResult = {
      ok: true,
      models: [{ id: 'glm-5.3', name: 'glm-5.3' }, { id: 'ollama/llama3', name: 'ollama/llama3' }, { id: 'hunyuan-2.0-thinking', name: 'hunyuan-2.0-thinking' }],
    }
    const items = await listUserPoolModels('u-points')
    const byId = new Map(items.map((m) => [m.id, m]))

    // 默认经济档(1),不是 0;前端直接显示 1x
    expect(byId.get('glm-5.3')?.pointsMultiplier).toBe(1)
    // 轻量思考档(1x):成本只有旗舰的几十分之一,不再按 "thinking" 一刀切 30x
    expect(byId.get('trae/hunyuan-2.0-thinking')?.pointsMultiplier).toBe(1)
    // 真正 zero_cost 的本地模型才允许 0
    expect(byId.get('ollama/llama3')?.pointsMultiplier).toBe(0)
  })

  it('限免变体只做内部成本路由:目录只留正常模型,不出现 free 条目', async () => {
    // 2026-12-22 李总定规:用户按正常模型付费,上游免不免费是我方成本。
    presetRows = [
      { providerCode: 'trae', modelId: 'hy4flash', displayName: 'Hunyuan 4 Flash' },
      { providerCode: 'trae', modelId: 'hy4flash-free', displayName: 'Hunyuan 4 Flash Free' },
    ]
    detailedResult = {
      ok: true,
      models: [{ id: 'hy4flash', name: 'hy4flash' }, { id: 'hy4flash-free', name: 'hy4flash-free' }],
    }
    const items = await listUserPoolModels('u-merge-free-alias', { refresh: true })
    expect(items.map((m) => m.id)).toEqual(['hy4flash'])
    expect(items[0]?.name).toBe('Hunyuan 4 Flash')
  })

  it('缓存命中沿用上一轮 ok 与清单:不再打上游', async () => {
    presetRows = [
      { providerCode: 'trae', modelId: 'Doubao-A', displayName: '豆包A' },
      { providerCode: 'trae', modelId: 'GLM-Dead', displayName: '已下架' },
    ]
    detailedResult = { ok: true, models: [{ id: 'Doubao-A', name: 'Doubao-A' }] }
    const first = await listUserPoolModels('u-cache')
    expect(first.map((m) => m.id)).toEqual(['Doubao-A'])
    expect(detailedCalls).toBe(1)
    // 清单在缓存 TTL 内:第二轮命中缓存,不触上游;即便本轮上游改口也沿用旧结论
    detailedResult = { ok: false }
    const second = await listUserPoolModels('u-cache')
    expect(detailedCalls).toBe(1)
    expect(second.map((m) => m.id)).toEqual(['Doubao-A'])
  })

  it('慢路径上游临时失败不写 10 分钟失败缓存:恢复后立即重新验证并恢复显示', async () => {
    presetRows = [{ providerCode: 'trae', modelId: 'Doubao-A', displayName: '豆包A' }]
    detailedResult = { ok: false }
    const failed = await listUserPoolModels('u-slow-fail')
    expect(failed).toEqual([])
    expect(detailedCalls).toBe(1)
    // 上游恢复:旧实现会把 ok=false 缓存 10 分钟,这里必须立刻重新探测并恢复显示
    detailedResult = { ok: true, models: [{ id: 'Doubao-A', name: 'Doubao-A' }] }
    const recovered = await listUserPoolModels('u-slow-fail')
    expect(detailedCalls).toBe(2)
    expect(recovered.map((m) => m.id)).toEqual(['Doubao-A'])
    expect(recovered[0]!.verified).toBe(true)
  })

  it('慢路径上游临时取不到但共享清单仍新鲜:沿用共享证据,不把整家平台误隐藏', async () => {
    accountRows = [poolAccount('acct-slow-shared')]
    presetRows = [{ providerCode: 'trae', modelId: 'Doubao-A', displayName: '豆包A' }]
    detailedResult = { ok: true, models: [{ id: 'Doubao-A', name: 'Doubao-A' }] }
    await warmRelayPoolProviderCatalogCache()
    expect(detailedCalls).toBe(1)
    // 发送端慢路径这次上游取不到(超时/冷却),但共享缓存里的成功清单还没过期
    detailedResult = { ok: false }
    const rows = await listUserPoolModels('u-slow-shared', { refresh: true })
    expect(detailedCalls).toBe(2)
    expect(rows.map((m) => m.id)).toEqual(['Doubao-A'])
    expect(rows[0]!.verified).toBe(true)
  })

  it('fast 没有已验证缓存:fail-closed 不冒充健康,也不污染随后慢路径缓存', async () => {
    presetRows = [{ providerCode: 'trae', modelId: 'Doubao-A', displayName: '豆包A' }]
    detailedResult = { ok: true, models: [{ id: 'Doubao-A', name: 'Doubao-A' }] }
    // 冷缓存:fast 不出任何未验证行,也不触上游
    const cold = await listUserPoolModels('u-fast-cold', { fast: true })
    expect(cold).toEqual([])
    expect(detailedCalls).toBe(0)
    // 旧实现会把 {ok:true, ids:[]} 写进 10 分钟缓存,导致这里慢路径返回 0 行
    const slow = await listUserPoolModels('u-fast-cold')
    expect(detailedCalls).toBe(1)
    expect(slow.map((m) => m.id)).toEqual(['Doubao-A'])
    expect(slow[0]!.verified).toBe(true)
    expect(typeof slow[0]!.verifiedAt).toBe('number')
    // 慢路径回填后 fast 可命中真实缓存,verifiedAt 沿用真实探测时刻而不是此刻
    const warm = await listUserPoolModels('u-fast-cold', { fast: true })
    expect(warm.map((m) => m.id)).toEqual(['Doubao-A'])
    expect(warm[0]!.verifiedAt).toBe(slow[0]!.verifiedAt)
  })

  it('启动预热共享缓存可供 fast 档复用,down 模型照旧被隐藏', async () => {
    accountRows = [poolAccount('acct-warm')]
    presetRows = [
      { providerCode: 'trae', modelId: 'Doubao-A', displayName: '豆包A' },
      { providerCode: 'trae', modelId: 'Dead-Down', displayName: '已死模型' },
    ]
    detailedResult = {
      ok: true,
      models: [
        { id: 'Doubao-A', name: 'Doubao-A' },
        { id: 'Dead-Down', name: 'Dead-Down' },
      ],
    }
    recordModelNotFound('trae', 'Dead-Down')
    recordModelNotFound('trae', 'Dead-Down')
    await warmRelayPoolProviderCatalogCache()
    expect(detailedCalls).toBe(1)
    const rows = await listUserPoolModels('u-shared-a', { fast: true })
    expect(rows.map((m) => m.id)).toEqual(['Doubao-A'])
    expect(rows[0]!.verifiedAt).toBeTypeOf('number')
    // 另一个用户同样复用全平台共享清单缓存,不再重复打上游
    const rows2 = await listUserPoolModels('u-shared-b', { fast: true })
    expect(rows2.map((m) => m.id)).toEqual(['Doubao-A'])
    expect(rows2[0]!.verifiedAt).toBe(rows[0]!.verifiedAt)
    expect(detailedCalls).toBe(1)
  })

  it('共享缓存比本人旧快照更新时以共享为准:新模型 fast 档立刻可见', async () => {
    accountRows = [poolAccount('acct-shared-new')]
    presetRows = [{ providerCode: 'trae', modelId: 'Doubao-A', displayName: '豆包A' }]
    // 用户 A 先拉一轮:本人 10 分钟缓存与共享缓存都只有 Doubao-A
    detailedResult = { ok: true, models: [{ id: 'Doubao-A', name: 'Doubao-A' }] }
    const first = await listUserPoolModels('u-shared-stale')
    expect(first.map((m) => m.id)).toEqual(['Doubao-A'])
    expect(detailedCalls).toBe(1)
    // 用户 B 之后现拉上游,报了上新模型 New-Model:共享缓存更新为两条
    detailedResult = {
      ok: true,
      models: [{ id: 'Doubao-A', name: 'Doubao-A' }, { id: 'New-Model', name: 'New-Model' }],
    }
    const second = await listUserPoolModels('u-other-viewer')
    expect(second.map((m) => m.id)).toEqual(['Doubao-A', 'trae/New-Model'])
    expect(detailedCalls).toBe(2)
    // 用户 A 的本人旧快照仍在 10 分钟有效期内,但 fast 档改读更新的共享真清单,立即看到新模型
    const fastRows = await listUserPoolModels('u-shared-stale', { fast: true })
    expect(fastRows.map((m) => m.id)).toEqual(['Doubao-A', 'trae/New-Model'])
    expect(fastRows[1]!.verifiedAt).toBe(second[1]!.verifiedAt)
    expect(detailedCalls).toBe(2)
  })

  it('预热按到期前阈值提前刷新:跨过首次 30 分钟 TTL 后 fast 仍持续命中', async () => {
    const base = Date.now()
    let now = base
    const nowSpy = vi.spyOn(Date, 'now').mockImplementation(() => now)
    try {
      accountRows = [poolAccount('acct-refresh')]
      presetRows = [{ providerCode: 'trae', modelId: 'Doubao-A', displayName: '豆包A' }]
      detailedResult = { ok: true, models: [{ id: 'Doubao-A', name: 'Doubao-A' }] }
      await warmRelayPoolProviderCatalogCache()
      expect(detailedCalls).toBe(1)
      const first = await listUserPoolModels('u-refresh-1', { fast: true })
      expect(first.map((m) => m.id)).toEqual(['Doubao-A'])
      expect(first[0]!.verifiedAt).toBe(base)
      // 首次探测 20 分钟后只剩 10 分钟寿命:带阈值的周期预热必须提前续期,不能等过期后出现空窗
      now += 20 * 60 * 1000
      await warmRelayPoolProviderCatalogCache({ refreshBeforeExpiryMs: 10 * 60 * 1000 })
      expect(detailedCalls).toBe(2)
      const refreshedAt = now
      // 已越过首次探测的 30 分钟 TTL,但新快照仍在有效期内,fast 照常命中并沿用真实探测时刻
      now += 10 * 60 * 1000 + 1
      const rows = await listUserPoolModels('u-refresh-2', { fast: true })
      expect(rows.map((m) => m.id)).toEqual(['Doubao-A'])
      expect(rows[0]!.verifiedAt).toBe(refreshedAt)
    } finally {
      nowSpy.mockRestore()
    }
  })

  it('周期预热调度器每 5 分钟检查:到期前续期,停止后不再触发', async () => {
    vi.useFakeTimers()
    try {
      accountRows = [poolAccount('acct-timer')]
      presetRows = [{ providerCode: 'trae', modelId: 'Doubao-A', displayName: '豆包A' }]
      detailedResult = { ok: true, models: [{ id: 'Doubao-A', name: 'Doubao-A' }] }
      startRelayPoolProviderCatalogWarmScheduler()
      await vi.advanceTimersByTimeAsync(5 * 60 * 1000)
      expect(detailedCalls).toBe(1)
      // 10 分钟与 15 分钟两拍:剩余寿命仍大于 10 分钟阈值,不重复打上游
      await vi.advanceTimersByTimeAsync(10 * 60 * 1000)
      expect(detailedCalls).toBe(1)
      // 25 分钟拍:距到期只剩 5 分钟(≤10 分钟阈值)⇒ 提前刷新一次
      await vi.advanceTimersByTimeAsync(10 * 60 * 1000)
      expect(detailedCalls).toBe(2)
      stopRelayPoolProviderCatalogWarmScheduler()
      await vi.advanceTimersByTimeAsync(30 * 60 * 1000)
      expect(detailedCalls).toBe(2)
    } finally {
      stopRelayPoolProviderCatalogWarmScheduler()
      vi.useRealTimers()
    }
  })
})

describe('共享上游目录快照跨实例复用(2027-01-01:蓝绿切流/重启不出现少模型空窗)', () => {
  function makeSharedStore() {
    const entries = new Map<string, string>()
    const fetchedAtByField = new Map<string, number>()
    return {
      entries,
      loadAll: async () => Object.fromEntries(entries),
      save: async (field: string, raw: string) => {
        entries.set(field, raw)
      },
      saveIfNewer: async (field: string, raw: string, fetchedAt: number) => {
        const prev = fetchedAtByField.get(field)
        if (prev !== undefined && prev >= fetchedAt) return
        fetchedAtByField.set(field, fetchedAt)
        entries.set(field, raw)
      },
    }
  }

  it('活跃色写入的成功快照落共享存储,全新实例 fast 首屏直接吸收不再隐藏模型', async () => {
    const store = makeSharedStore()
    setPoolProviderCatalogPersistenceForTest(store)
    accountRows = [poolAccount('acct-active')]
    presetRows = [{ providerCode: 'trae', modelId: 'Doubao-A', displayName: '豆包A' }]
    detailedResult = {
      ok: true,
      models: [{ id: 'Doubao-A', name: 'Doubao-A' }, { id: 'New-Model', name: 'New-Model' }],
    }
    const activeRows = await listUserPoolModels('u-active', { refresh: true })
    expect(activeRows.map((m) => m.id)).toEqual(['Doubao-A', 'trae/New-Model'])
    await flushPoolProviderCatalogCachePersistence()
    expect(store.entries.has('trae')).toBe(true)
    const callsAfterActive = detailedCalls

    // 模拟蓝绿切换到一个进程内缓存为空的全新实例:本进程一次上游都没探过
    resetPoolProviderCatalogMemoryForTest()
    detailedResult = { ok: false }
    const freshRows = await listUserPoolModels('u-fresh-instance', { fast: true })
    expect(freshRows.map((m) => m.id)).toEqual(['Doubao-A', 'trae/New-Model'])
    expect(detailedCalls).toBe(callsAfterActive)
  })

  it('待命实例预热先读共享快照:新鲜清单不重复打上游', async () => {
    const store = makeSharedStore()
    setPoolProviderCatalogPersistenceForTest(store)
    accountRows = [poolAccount('acct-standby')]
    presetRows = [{ providerCode: 'trae', modelId: 'Doubao-A', displayName: '豆包A' }]
    detailedResult = { ok: true, models: [{ id: 'Doubao-A', name: 'Doubao-A' }] }
    await listUserPoolModels('u-source', { refresh: true })
    await flushPoolProviderCatalogCachePersistence()
    const callsBeforeStandby = detailedCalls

    resetPoolProviderCatalogMemoryForTest()
    await warmRelayPoolProviderCatalogCache({ refreshBeforeExpiryMs: 10 * 60 * 1000 })
    expect(detailedCalls).toBe(callsBeforeStandby)
    const rows = await listUserPoolModels('u-standby-view', { fast: true })
    expect(rows.map((m) => m.id)).toEqual(['Doubao-A'])
  })

  it('共享存储里的损坏条目被忽略:不冒充已验证证据,fast 仍 fail-closed', async () => {
    const store = makeSharedStore()
    store.entries.set('trae', 'not-json')
    setPoolProviderCatalogPersistenceForTest(store)
    presetRows = [{ providerCode: 'trae', modelId: 'Doubao-A', displayName: '豆包A' }]
    const rows = await listUserPoolModels('u-corrupt', { fast: true })
    expect(rows).toEqual([])
  })
})

describe('候选号逐个探测(2026-11-25:坏号被好号顶上)', () => {
  function accountEx(
    id: string,
    o: { health?: string; credV?: number; exp?: Date | null } = {},
  ): unknown {
    const base = poolAccount(id) as Record<string, unknown>
    return {
      ...base,
      healthStatus: o.health ?? 'healthy',
      credVersion: o.credV ?? 0,
      tokenExpiresAt: o.exp === undefined ? FUTURE : o.exp,
    }
  }

  it('首枚坏号 ok=false、次枚好号 ok=true:好号清单照出,整平台不再被坏号隐藏', async () => {
    // 复刻线上 doubao:健康号里混着坏 cookie,适配器对那枚报 ok=false
    presetRows = [{ providerCode: 'trae', modelId: 'Good-Model', displayName: '好模型' }]
    accountRows = [accountEx('bad', { credV: 99 }), accountEx('good', { credV: 1 })]
    detailedById.set('bad', { ok: false, error: 'bad cookie' })
    detailedById.set('good', { ok: true, models: [{ id: 'Good-Model', name: 'Good-Model' }] })
    const items = await listUserPoolModels('u-fallback', { refresh: true })
    expect(items.map((m) => m.id)).toEqual(['Good-Model'])
    // 坏号先被试(credV 高),失败后好号顶上
    expect(probedIds).toEqual(['bad', 'good'])
  })

  it('全部候选 ok=false:整平台仍 fail-closed 不返回', async () => {
    presetRows = [{ providerCode: 'trae', modelId: 'Any', displayName: '任意' }]
    accountRows = [accountEx('b1'), accountEx('b2'), accountEx('b3'), accountEx('b4')]
    detailedResult = { ok: false }
    const items = await listUserPoolModels('u-all-bad', { refresh: true })
    expect(items).toEqual([])
    // 上限 3 枚:第 4 枚不试,不把选择器拖到十几秒
    expect(probedIds).toHaveLength(3)
  })

  it('明确空清单(ok=true ids=[])即停止:不拿别的号覆盖「上游确实没模型」', async () => {
    presetRows = [{ providerCode: 'trae', modelId: 'X', displayName: 'X' }]
    accountRows = [accountEx('empty', { credV: 99 }), accountEx('other', { credV: 1 })]
    detailedById.set('empty', { ok: true, models: [] })
    detailedById.set('other', { ok: true, models: [{ id: 'X', name: 'X' }] })
    const items = await listUserPoolModels('u-empty-stop', { refresh: true })
    expect(items).toEqual([])
    expect(probedIds).toEqual(['empty'])
  })

  it('健康度排序:healthy 号排在 down 号之前(即便 down 号票面更新)', async () => {
    accountRows = [
      accountEx('down', { health: 'down', credV: 99, exp: FUTURE }),
      accountEx('healthy', { health: 'healthy', credV: 1, exp: FUTURE }),
    ]
    detailedResult = { ok: true, models: [{ id: 'Any', name: 'Any' }] }
    await listUserPoolModels('u-health-sort', { refresh: true })
    expect(probedIds[0]).toBe('healthy')
  })
})

describe('prioritizeNonCoolingModelProbeAccounts(清单探测候选排序)', () => {
  it('非冷却号排在冷却号之前,同组内保持原有顺序', () => {
    const rows = [{ id: 'a' }, { id: 'b' }, { id: 'c' }, { id: 'd' }]
    const cooling = {
      account: new Map([['a', Date.now() + 60_000]]),
      credit: new Map([['c', Date.now() + 60_000]]),
    }
    expect(prioritizeNonCoolingModelProbeAccounts(rows, cooling).map((row) => row.id)).toEqual([
      'b',
      'd',
      'a',
      'c',
    ])
  })

  it('全部冷却时不丢弃任何候选(清单是只读接口,仍保留探测机会)', () => {
    const rows = [{ id: 'a' }, { id: 'b' }]
    const cooling = {
      account: new Map([
        ['a', Date.now() + 60_000],
        ['b', Date.now() + 60_000],
      ]),
      credit: new Map(),
    }
    expect(prioritizeNonCoolingModelProbeAccounts(rows, cooling).map((row) => row.id)).toEqual([
      'a',
      'b',
    ])
  })
})

describe('poolModelHiddenReason(纯函数过滤判定)', () => {
  it('upstreamSet=null 免交集;判据异常 fail-open', () => {
    expect(poolModelHiddenReason('trae', 'any-model', null)).toBeNull()
  })

  it('集合未含 → intersection;前缀/裸名/大小写归一后命中 → null', () => {
    const set = new Set(['glm-4'])
    expect(poolModelHiddenReason('trae', 'Doubao-A', set)).toBe('intersection')
    expect(poolModelHiddenReason('trae', 'trae/GLM-4', set)).toBeNull()
    expect(poolModelHiddenReason('trae', 'GLM-4', set)).toBeNull()
  })

  it('down 结论优先于交集之外的显示(预置与上游都过健康闸)', () => {
    const set = new Set(['glm-4'])
    recordModelNotFound('trae', 'glm-4')
    expect(poolModelHiddenReason('trae', 'trae/GLM-4', set)).toBeNull() // 单次不 down
    recordModelNotFound('trae', 'glm-4')
    expect(poolModelHiddenReason('trae', 'GLM-4', set)).toBe('down')
    expect(poolModelHiddenReason('trae', 'glm-4', null)).toBe('down')
  })

  it('归一函数与判定共用:同一模型两套形态结论一致', () => {
    expect(normalizePoolUpstreamModelId('trae', 'trae/GLM-4')).toBe(
      normalizePoolUpstreamModelId('trae', 'GLM-4'),
    )
  })
})

describe('限免别名归一与内部限免路由(2026-12-22)', () => {
  it('对外模型 id 归一:裸名与带平台前缀都落到正常模型', () => {
    expect(canonicalPoolPublicModelId('hy4flash-free')).toBe('hy4flash')
    expect(canonicalPoolPublicModelId('workbuddy/hy4flash-free')).toBe('workbuddy/hy4flash')
    expect(canonicalPoolPublicModelId('hy4flash')).toBe('hy4flash')
    expect(canonicalPoolPublicModelId('other-model')).toBe('other-model')
  })

  it('别名只命中登记的限免变体,不误伤正常模型', () => {
    expect(isPoolFreeModelAlias('workbuddy', 'hy4flash-free')).toBe(true)
    expect(isPoolFreeModelAlias('workbuddy', 'workbuddy/hy4flash-free')).toBe(true)
    expect(isPoolFreeModelAlias('workbuddy', 'hy4flash')).toBe(false)
    expect(isPoolFreeModelAlias('trae', 'hy4flash')).toBe(false)
  })

  it('内部限免路由只在 WorkBuddy 的对外正常模型上生效', () => {
    expect(preferredFreeUpstreamModel('workbuddy', 'hy4flash')).toBe('hy4flash-free')
    expect(preferredFreeUpstreamModel('workbuddy', 'HY4FLASH')).toBe('hy4flash-free')
    expect(preferredFreeUpstreamModel('doubao', 'hy4flash')).toBeNull()
    expect(preferredFreeUpstreamModel('workbuddy', 'hy4flash-free')).toBeNull()
  })
})
