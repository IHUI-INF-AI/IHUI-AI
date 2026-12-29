// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * BYOK 计费链路单测(P0-5 BYOK,2026-07-30 立)。
 *
 * 覆盖点:
 * - isFreeProvider:免费 provider 前缀匹配
 * - calculateByokCost:上游原价(不乘网关倍率),平台手续费恒 0
 * - isByokCall:用户私有 ai_model_config 配置存在性判断
 * - getByokCommissionRate:历史兼容接口(恒返回 0)
 * - recordCall mode='byok':平台手续费恒 0,不扣 upstreamCostCents,metadata.byokMode=true
 *
 * 测试模式:vi.mock 掉 db / @ihui/database(对齐 api-key-quota.test.ts)。
 * 测试文件豁免 any(mock 类型断言必需,AGENTS.md §3)。
 */
import { describe, it, expect, beforeEach, vi } from 'vitest'
import type { FastifyRequest } from 'fastify'

/**
 * 构建链式 mock:dbRead.select(...).from(...).where(...).limit() / .orderBy().limit()
 * 返回值是 dbRead.select() 的返回值(即 { from: fn }),从 from 开始链式调用。
 *
 * 同时支持两种链式:
 * - select().from().where().limit()(calculateByokCost modelRow / isByokCall)
 * - select().from().where().orderBy().limit()(calculateByokCost pricingRow)
 */
function chain(limitReturn: unknown[]) {
  const limit = vi.fn().mockResolvedValue(limitReturn)
  const orderBy = vi.fn().mockReturnValue({ limit })
  // where 返回既有 limit 又有 orderBy 的对象(两种链式都满足)
  const where = vi.fn().mockReturnValue({ limit, orderBy })
  const from = vi.fn().mockReturnValue({ where })
  return { from }
}

const { mockDbReadSelect, mockDbInsert, mockDbUpdate, mockIncrementUsage } = vi.hoisted(() => ({
  mockDbReadSelect: vi.fn(),
  mockDbInsert: vi.fn(),
  mockDbUpdate: vi.fn(),
  mockIncrementUsage: vi.fn(),
}))

vi.mock('../src/db/index.js', () => ({
  registerPoolTrackerCleanup: vi.fn(),
  db: {
    execute: vi.fn(async () => []),
    select: vi.fn(),
    insert: mockDbInsert,
    update: mockDbUpdate,
  },
  // dbRead.select 直接用 mockDbReadSelect,mockReturnValueOnce 直接控制返回值
  dbRead: {
    select: mockDbReadSelect,
  },
  dbClient: {},
}))

vi.mock('@ihui/database', () => ({
  // 2026-11-19 补:上游导出里新增 users,手抄 mock 缺它 ⇒ 模块加载期整片崩。
  // 纯表身份桩(列对象按属性名缓存,保证 eq(users.id) 两次取值同引用)。
  users: new Proxy({} as Record<string, unknown>, {
    get: (cache, prop) =>
      (cache[prop as string] ??= {
        name: String(prop),
        toString: () => String(prop),
      }),
  }),
  developerApiKeys: {
    id: 'id',
    userId: 'user_id',
    status: 'status',
    tokenBalance: 'token_balance',
    costBalanceCents: 'cost_balance_cents',
    tokenUsedTotal: 'token_used_total',
    costUsedTotalCents: 'cost_used_total_cents',
    updatedAt: 'updated_at',
  },
  llmCallLogs: { id: 'id' },
  aiPricing: {
    modelId: 'model_id',
    inputTokenPrice: 'input_token_price',
    outputTokenPrice: 'output_token_price',
    effectiveAt: 'effective_at',
    expiresAt: 'expires_at',
  },
  aiModelConfigModels: {
    id: 'id',
    modelId: 'model_id',
    configId: 'config_id',
    inputPricePer1k: 'input_price_per_1k',
    outputPricePer1k: 'output_price_per_1k',
    relayPriceMultiplier: 'relay_price_multiplier',
    isRelayPublic: 'is_relay_public',
    enabled: 'enabled',
  },
  aiModelConfig: {
    id: 'id',
    ownerUuid: 'owner_uuid',
    providerCode: 'provider_code',
    enabled: 'enabled',
    byokCommissionRate: 'byok_commission_rate',
  },
  apiKeyGroups: { id: 'id' },
}))

// Mock 外部 service(避免真实调用消耗 dbRead.select mock 队列 / .innerJoin 不支持)
vi.mock('../src/services/api-key-group-service.js', () => ({
  getKeyGroup: vi.fn().mockResolvedValue(null),
}))
vi.mock('../src/services/user-billing-group-service.js', () => ({
  getUserModelMultiplier: vi.fn().mockResolvedValue(1),
}))
vi.mock('../src/services/tiered-pricing-service.js', () => ({
  getCurrentTierMultiplier: vi.fn().mockResolvedValue({
    multiplier: 1,
    currentTokens: 0,
    nextTierThreshold: null,
    nextTierMultiplier: null,
  }),
}))
vi.mock('../src/services/peak-pricing-service.js', () => ({
  resolvePeakMultiplier: vi.fn().mockResolvedValue({ multiplier: 1 }),
  listPublicPeakWindows: vi.fn().mockResolvedValue([]),
}))
vi.mock('../src/services/relay-commission-service.js', () => ({
  recordRelayCommission: vi.fn().mockResolvedValue(undefined),
}))
vi.mock('../src/services/webhook-relay-notifier.js', () => ({
  notifyRelayEvent: vi.fn().mockResolvedValue(undefined),
}))
vi.mock('../src/services/api-key-share-service.js', () => ({
  incrementUsage: mockIncrementUsage,
}))
// SDB-04:checkQuota 的订阅窗口检查单独替身化(保留其余真实实现,
// 含 recordCall 结算用的 consumeSubscriptionWindowUsage)。
vi.mock('../src/services/subscription-window-service.js', async (importOriginal) => {
  const actual = await importOriginal<Record<string, unknown>>()
  return {
    ...actual,
    checkSubscriptionWindowQuota: vi.fn().mockResolvedValue({ allowed: true }),
  }
})

import {
  isFreeProvider,
  calculateByokCost,
  isByokCall,
  getByokCommissionRate,
  recordCall,
  resolveTraceId,
  selectHandedOnAttempts,
  checkQuota,
  selectModelConfigRow,
  resolveProviderCost,
} from '../src/services/relay-billing-service.js'
import { runWithRequestScope } from '../src/plugins/principal.js'

describe('relay-billing-service — 同模型多配置定价行选择', () => {
  it('优先启用公开行，忽略停用行与同模型缺成本重复行', () => {
    const selected = selectModelConfigRow([
      {
        id: 10,
        enabled: false,
        isRelayPublic: true,
        inputPricePer1k: 1,
        outputPricePer1k: 2,
        costInputPricePer1k: 9,
        costOutputPricePer1k: 9,
        relayPriceMultiplier: '2.0',
      },
      {
        id: 20,
        enabled: true,
        isRelayPublic: false,
        inputPricePer1k: 1,
        outputPricePer1k: 2,
        costInputPricePer1k: 0.5,
        costOutputPricePer1k: 1,
        relayPriceMultiplier: '1.0',
      },
      {
        id: 30,
        enabled: true,
        isRelayPublic: true,
        inputPricePer1k: 1,
        outputPricePer1k: 2,
        costInputPricePer1k: null,
        costOutputPricePer1k: null,
        relayPriceMultiplier: '1.2',
      },
    ])
    expect(selected?.id).toBe(30)
    expect(selected?.relayPriceMultiplier).toBe('1.2')
    // 成本必须保守取所有启用行的最高值，不能把公开行缺失成本记成未知/0
    expect(selected?.costInputPricePer1k).toBe(0.5)
    expect(selected?.costOutputPricePer1k).toBe(1)
  })

  it('多个启用行都有成本时优先显式成本且取最高成本，售价行保持公开行', () => {
    const selected = selectModelConfigRow([
      {
        id: 1,
        enabled: true,
        isRelayPublic: true,
        inputPricePer1k: 2,
        outputPricePer1k: 4,
        costInputPricePer1k: 0.5,
        costOutputPricePer1k: 1,
        relayPriceMultiplier: '1.2',
      },
      {
        id: 2,
        enabled: true,
        isRelayPublic: true,
        inputPricePer1k: 2,
        outputPricePer1k: 4,
        costInputPricePer1k: 0.8,
        costOutputPricePer1k: 1.6,
        relayPriceMultiplier: '1.2',
      },
    ])
    expect(selected?.id).toBe(2)
    expect(selected?.inputPricePer1k).toBe(2)
    expect(selected?.costInputPricePer1k).toBe(0.8)
    expect(selected?.costOutputPricePer1k).toBe(1.6)
  })

  it('显式零成本保留为 0，不被缺失成本行覆盖成未知', () => {
    const selected = selectModelConfigRow([
      {
        id: 1,
        enabled: true,
        isRelayPublic: true,
        inputPricePer1k: 0,
        outputPricePer1k: 0,
        costInputPricePer1k: null,
        costOutputPricePer1k: null,
        relayPriceMultiplier: '1.0',
      },
      {
        id: 2,
        enabled: true,
        isRelayPublic: true,
        inputPricePer1k: 0,
        outputPricePer1k: 0,
        costInputPricePer1k: 0,
        costOutputPricePer1k: 0,
        relayPriceMultiplier: '1.0',
      },
    ])
    expect(selected?.id).toBe(2)
    expect(selected?.costInputPricePer1k).toBe(0)
    expect(selected?.costOutputPricePer1k).toBe(0)
  })

  it('全部启用行都缺成本时保持未知，不伪造 0', () => {
    const selected = selectModelConfigRow([
      {
        id: 1,
        enabled: true,
        isRelayPublic: true,
        inputPricePer1k: 1,
        outputPricePer1k: 2,
        costInputPricePer1k: null,
        costOutputPricePer1k: null,
        relayPriceMultiplier: '1.0',
      },
    ])
    expect(selected?.costInputPricePer1k).toBeNull()
    expect(selected?.costOutputPricePer1k).toBeNull()
  })
})

describe('relay-billing-service — 缓存调用采购成本口径', () => {
  it('缓存命中按 0.1 倍入价、缓存写入按 1.25 倍入价计入采购成本', () => {
    const row = {
      id: 1,
      inputPricePer1k: 3,
      outputPricePer1k: 6,
      costInputPricePer1k: 1,
      costOutputPricePer1k: 2,
      costSource: 'verified_purchase',
      costEvidenceRef: 'bill-2026-12',
      costVerifiedAt: new Date('2026-12-27T00:00:00.000Z'),
    }
    const res = resolveProviderCost({
      modelRow: row,
      billingMode: 'token',
      promptTokens: 1000,
      completionTokens: 1000,
      totalCostCents: 999,
      cacheReadTokens: 800,
      cacheCreationTokens: 100,
    })
    expect(res.providerCostBasis).toBe('actual')
    expect(res.providerCostSource).toBe('verified_purchase')
    // 100 普通输入×1 + 800 缓存读×0.1 + 100 缓存写×1.25 + 1000 输出×2 = 2.305
    expect(res.providerCostCents).toBeCloseTo(2.305, 6)
  })

  it('无缓存字段时保持原全量输入口径', () => {
    const row = {
      id: 1,
      inputPricePer1k: 3,
      outputPricePer1k: 6,
      costInputPricePer1k: 1,
      costOutputPricePer1k: 2,
      costSource: 'verified_purchase',
      costEvidenceRef: 'bill-2026-12',
      costVerifiedAt: new Date('2026-12-27T00:00:00.000Z'),
    }
    const res = resolveProviderCost({
      modelRow: row,
      billingMode: 'token',
      promptTokens: 1000,
      completionTokens: 1000,
      totalCostCents: 999,
    })
    expect(res.providerCostCents).toBeCloseTo(3, 6)
  })

  it('动态成本免费模型未回传 USD 时采购成本记 0(有成本口径)', () => {
    const res = resolveProviderCost({
      modelRow: null,
      billingMode: 'dynamic_cost',
      promptTokens: 1000,
      completionTokens: 1000,
      totalCostCents: 1.2,
      dynamicCostUsd: null,
      isFreeModel: true,
    })
    expect(res.providerCostBasis).toBe('actual')
    expect(res.providerCostSource).toBe('dynamic_upstream')
    expect(res.providerCostCents).toBe(0)
  })

  it('动态成本非免费模型未回传 USD 且无配置成本时保持未知', () => {
    const res = resolveProviderCost({
      modelRow: null,
      billingMode: 'dynamic_cost',
      promptTokens: 1000,
      completionTokens: 1000,
      totalCostCents: 1.2,
      dynamicCostUsd: null,
      isFreeModel: false,
    })
    expect(res).toEqual({})
  })

  it('动态成本降级兜底有配置成本列时按 token 采购价算,不按兜底实收反推', () => {
    const res = resolveProviderCost({
      modelRow: {
        inputPricePer1k: 0.02484,
        outputPricePer1k: 0.3672,
        costInputPricePer1k: 0.00828,
        costOutputPricePer1k: 0.1224,
        costSource: 'verified_purchase',
        costEvidenceRef: 'bill-2026-12',
        costVerifiedAt: new Date('2026-12-27T00:00:00.000Z'),
      },
      billingMode: 'dynamic_cost',
      promptTokens: 24,
      completionTokens: 512,
      totalCostCents: 1.2,
      dynamicCostUsd: null,
      isFreeModel: false,
    })
    expect(res.providerCostBasis).toBe('actual')
    expect(res.providerCostSource).toBe('verified_purchase')
    // 24/1000×0.00828 + 512/1000×0.1224 = 0.06286752,而不是 1.2×(0.1224/0.3672)=0.4
    expect(res.providerCostCents).toBeCloseTo(0.062868, 6)
  })

  it('配置成本未核验时只算参考口径，不冒充真实采购成本', () => {
    const res = resolveProviderCost({
      modelRow: {
        inputPricePer1k: 3,
        outputPricePer1k: 6,
        costInputPricePer1k: 1,
        costOutputPricePer1k: 2,
        costSource: 'unverified',
      },
      billingMode: 'token',
      promptTokens: 1000,
      completionTokens: 1000,
      totalCostCents: 9,
    })
    expect(res.providerCostCents).toBeCloseTo(3, 6)
    expect(res.providerCostBasis).toBe('reference')
    expect(res.providerCostSource).toBe('unverified')
  })

  it('声称已验证但缺少凭证或核验时间时降级为未核验参考', () => {
    const missingEvidence = resolveProviderCost({
      modelRow: {
        costInputPricePer1k: 1,
        costOutputPricePer1k: 2,
        costSource: 'verified_purchase',
        costEvidenceRef: '',
        costVerifiedAt: new Date('2026-12-27T00:00:00.000Z'),
      },
      billingMode: 'token',
      promptTokens: 1000,
      completionTokens: 1000,
      totalCostCents: 9,
    })
    expect(missingEvidence.providerCostBasis).toBe('reference')
    expect(missingEvidence.providerCostSource).toBe('unverified')

    const missingVerifiedAt = resolveProviderCost({
      modelRow: {
        costInputPricePer1k: 1,
        costOutputPricePer1k: 2,
        costSource: 'verified_purchase',
        costEvidenceRef: 'bill-1',
        costVerifiedAt: null,
      },
      billingMode: 'token',
      promptTokens: 1000,
      completionTokens: 1000,
      totalCostCents: 9,
    })
    expect(missingVerifiedAt.providerCostBasis).toBe('reference')
    expect(missingVerifiedAt.providerCostSource).toBe('unverified')
  })
})

describe('relay-billing-service — BYOK 计费链路', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockIncrementUsage.mockResolvedValue(undefined)
  })

  // ===========================================================================
  // 1. isFreeProvider — 免费 provider 前缀匹配
  // ===========================================================================
  describe('isFreeProvider', () => {
    it('cloudflare/ 前缀命中 → true', () => {
      expect(isFreeProvider('cloudflare/llama-3.1-8b-instruct')).toBe(true)
    })

    it('huggingface/ 前缀命中 → true(大小写不敏感)', () => {
      expect(isFreeProvider('HuggingFace/mistral-7b')).toBe(true)
    })

    it('gpt-4o 未命中免费前缀 → false', () => {
      expect(isFreeProvider('gpt-4o')).toBe(false)
    })

    it('pollinations/ 命中 → true', () => {
      expect(isFreeProvider('pollinations/text')).toBe(true)
    })
  })

  // ===========================================================================
  // 2. calculateByokCost — 上游原价(不乘倍率),平台手续费恒 0
  // ===========================================================================
  describe('calculateByokCost', () => {
    it('付费 provider:历史抽成入参被忽略,platformFeeCents 恒为 0', async () => {
      // aiPricing 返回 inputPrice=10 分/千 token,outputPrice=30 分/千 token
      // 100 prompt + 200 completion → upstream = 10*100/1000 + 30*200/1000 = 1 + 6 = 7 分
      // 2026-12-21 起自带密钥永久免手续费,platformFee 恒 0
      mockDbReadSelect
        .mockReturnValueOnce(chain([])) // modelRow 空(第 1 次 select)
        .mockReturnValueOnce(chain([{ inputTokenPrice: 10, outputTokenPrice: 30 }])) // pricingRow(第 2 次)

      const result = await calculateByokCost('gpt-4o', 100, 200, 0.1)
      expect(result.upstreamCostCents).toBe(7)
      expect(result.platformFeeCents).toBe(0)
      expect(result.commissionRate).toBe(0)
      expect(result.isFree).toBe(false)
      expect(result.source).toBe('ai_pricing')
    })

    it('免费 provider(cloudflare/)→ platformFeeCents=0,upstreamCostCents 仍按定价算', async () => {
      mockDbReadSelect
        .mockReturnValueOnce(chain([{ inputPricePer1k: 5, outputPricePer1k: 5 }]))
        .mockReturnValueOnce(chain([]))

      const result = await calculateByokCost('cloudflare/llama-3.1-8b', 1000, 1000, 0.1)
      // upstream = 5*1000/1000 + 5*1000/1000 = 10 分
      expect(result.upstreamCostCents).toBe(10)
      expect(result.platformFeeCents).toBe(0)
      expect(result.isFree).toBe(true)
      expect(result.source).toBe('model_config')
    })

    it('不乘网关倍率:即使 ai_model_config_models.relayPriceMultiplier=2.0,BYOK 成本仍只按上游原价', async () => {
      // calculateByokCost 的 select 不查 relayPriceMultiplier 字段,所以倍率不参与计算
      mockDbReadSelect
        .mockReturnValueOnce(chain([{ inputPricePer1k: 10, outputPricePer1k: 10 }]))
        .mockReturnValueOnce(chain([]))

      const result = await calculateByokCost('deepseek-chat', 1000, 1000, 0.2)
      // upstream = 10*1000/1000 + 10*1000/1000 = 20 分(若误乘倍率会变 40)
      expect(result.upstreamCostCents).toBe(20)
      expect(result.platformFeeCents).toBe(0)
    })

    it('定价表无记录 + model_config 无记录 → 默认 0 成本,platformFee=0', async () => {
      mockDbReadSelect.mockReturnValueOnce(chain([])).mockReturnValueOnce(chain([]))

      const result = await calculateByokCost('unknown-model', 500, 500, 0.15)
      expect(result.upstreamCostCents).toBe(0)
      expect(result.platformFeeCents).toBe(0)
      expect(result.source).toBe('default')
    })
  })

  // ===========================================================================
  // 3. isByokCall — 用户私有配置存在性判断
  // ===========================================================================
  describe('isByokCall', () => {
    it('用户有私有 ai_model_config → true', async () => {
      mockDbReadSelect.mockReturnValueOnce(chain([{ id: 'cfg-1' }]))

      const result = await isByokCall('user-1', 'gpt-4o')
      expect(result).toBe(true)
    })

    it('用户无私有配置 → false', async () => {
      mockDbReadSelect.mockReturnValueOnce(chain([]))

      const result = await isByokCall('user-2', 'gpt-4o')
      expect(result).toBe(false)
    })

    it('deepseek- 前缀映射到 provider_code=deepseek', async () => {
      // 验证 _modelToProviderCode 的前缀映射(通过 isByokCall 间接覆盖)
      mockDbReadSelect.mockReturnValueOnce(chain([{ id: 'cfg-deepseek' }]))

      const result = await isByokCall('user-1', 'deepseek-chat')
      expect(result).toBe(true)
    })
  })

  // ===========================================================================
  // 4. getByokCommissionRate — 历史兼容接口(恒返回 0,不再查库)
  // ===========================================================================
  describe('getByokCommissionRate', () => {
    it('历史抽成字段不再生效:任何 provider 均返回 0 且不查询数据库', async () => {
      const rate = await getByokCommissionRate('openai')
      expect(rate).toBe(0)
      expect(mockDbReadSelect).not.toHaveBeenCalled()
    })
  })

  // ===========================================================================
  // 5. recordCall mode='byok' — 平台手续费恒 0,不扣 upstreamCostCents
  // ===========================================================================
  describe("recordCall mode='byok'", () => {
    it('付费 provider:平台手续费恒 0,metadata.byokMode=true,upstream 透传', async () => {
      // calculateByokCost 内部两次定价 select
      mockDbReadSelect
        .mockReturnValueOnce(chain([{ inputPricePer1k: 10, outputPricePer1k: 10 }]))
        .mockReturnValueOnce(chain([]))
      // llm_call_logs insert
      const returningFn = vi.fn().mockResolvedValue([{ id: 'log-1' }])
      const valuesFn = vi.fn().mockReturnValue({ returning: returningFn })
      mockDbInsert.mockReturnValue({ values: valuesFn })
      // developerApiKeys update(支持 .returning() 链式,返回扣减后余额)
      mockDbUpdate.mockReturnValue({
        set: vi.fn().mockReturnValue({
          where: vi.fn().mockReturnValue({
            returning: vi.fn().mockResolvedValue([{ tokenBalance: 800, costBalanceCents: 500 }]),
          }),
        }),
      })

      const result = await recordCall({
        apiKeyId: 'key-1',
        userId: 'user-1',
        model: 'deepseek-chat',
        prompt: 'hello',
        response: 'world',
        promptTokens: 100,
        completionTokens: 100,
        totalTokens: 200,
        latencyMs: 50,
        status: 'success',
        mode: 'byok',
        commissionRate: 0.1,
      })

      // upstream = 10*100/1000 + 10*100/1000 = 2 分,平台手续费永久为 0(历史 commissionRate 入参被忽略)
      expect(result.upstreamCostCents).toBe(2)
      expect(result.platformFeeCents).toBe(0)
      expect(result.costCents).toBe(0) // 不扣平台手续费,也不扣 upstream
      expect(result.newTokenBalance).toBe(800) // 1000 - 200
      // mock 的 update.returning 返回固定值,不模拟 SQL 扣减表达式 → 余额仍为初始 500
      expect(result.newCostBalanceCents).toBe(500)
      expect(result.logId).toBe('log-1')

      // 验证 insert 时 metadata 含 byokMode=true + upstreamCostCents + platformFeeCents
      const insertedValues = valuesFn.mock.calls[0]?.[0] as Record<string, unknown> | undefined
      expect(insertedValues).toBeDefined()
      const meta = insertedValues!.metadata as Record<string, unknown>
      expect(meta.byokMode).toBe(true)
      expect(meta.upstreamCostCents).toBe(2)
      expect(meta.platformFeeCents).toBe(0)
      expect(meta.commissionRate).toBe(0)
    })

    it('免费 provider:platformFeeCents=0,costCents=0,余额不扣成本', async () => {
      mockDbReadSelect
        .mockReturnValueOnce(chain([{ inputPricePer1k: 5, outputPricePer1k: 5 }]))
        .mockReturnValueOnce(chain([]))
      mockDbInsert.mockReturnValue({
        values: vi.fn().mockReturnValue({
          returning: vi.fn().mockResolvedValue([{ id: 'log-2' }]),
        }),
      })
      mockDbUpdate.mockReturnValue({
        set: vi.fn().mockReturnValue({
          where: vi.fn().mockReturnValue({
            returning: vi.fn().mockResolvedValue([{ tokenBalance: 1000, costBalanceCents: 500 }]),
          }),
        }),
      })

      const result = await recordCall({
        apiKeyId: 'key-1',
        userId: 'user-1',
        model: 'cloudflare/llama-3.1-8b',
        prompt: 'hi',
        response: 'hello',
        promptTokens: 1000,
        completionTokens: 1000,
        totalTokens: 2000,
        latencyMs: 100,
        status: 'success',
        mode: 'byok',
        commissionRate: 0.1,
      })

      // upstream = 5*1000/1000 + 5*1000/1000 = 10 分,platformFee = 0(所有 provider 均免手续费)
      expect(result.upstreamCostCents).toBe(10)
      expect(result.platformFeeCents).toBe(0)
      expect(result.costCents).toBe(0)
      expect(result.newCostBalanceCents).toBe(500) // 不扣
    })

    it('无限额度(-1):余额保持 -1,累计统计仍累加', async () => {
      mockDbReadSelect
        .mockReturnValueOnce(chain([{ inputPricePer1k: 10, outputPricePer1k: 10 }]))
        .mockReturnValueOnce(chain([]))
      mockDbInsert.mockReturnValue({
        values: vi.fn().mockReturnValue({
          returning: vi.fn().mockResolvedValue([{ id: 'log-3' }]),
        }),
      })
      const setMock = vi.fn().mockReturnValue({
        where: vi.fn().mockReturnValue({
          returning: vi.fn().mockResolvedValue([{ tokenBalance: -1, costBalanceCents: -1 }]),
        }),
      })
      mockDbUpdate.mockReturnValue({ set: setMock })

      const result = await recordCall({
        apiKeyId: 'key-admin',
        userId: 'admin-1',
        model: 'gpt-4o',
        prompt: 'admin task',
        response: 'ok',
        promptTokens: 100,
        completionTokens: 100,
        totalTokens: 200,
        latencyMs: 30,
        status: 'success',
        mode: 'byok',
        commissionRate: 0.2,
      })

      expect(result.newTokenBalance).toBe(-1)
      expect(result.newCostBalanceCents).toBe(-1)
      // set clause 含全部字段(原子 CASE WHEN 在 SQL 层处理 -1 不变,应用层始终传递)
      const setArg = setMock.mock.calls[0]?.[0] as Record<string, unknown> | undefined
      expect(setArg).toBeDefined()
      expect(setArg!.tokenBalance).toBeDefined()
      expect(setArg!.costBalanceCents).toBeDefined()
      expect(setArg!.tokenUsedTotal).toBeDefined()
      expect(setArg!.costUsedTotalCents).toBeDefined()
    })
  })

  // ===========================================================================
  // 6. D172(2026-09-29 立)— recordCall 落库时把"本轮 trace id"带进 llm_call_logs
  // ===========================================================================
  describe('D172 trace 关联键落库', () => {
    const TP = '00-0af7651916cd43dd8448eb211c80319c-b7ad6b7169203331-01'
    const TRACE = '0af7651916cd43dd8448eb211c80319c'
    const fakeReq = {
      headers: { traceparent: TP },
    } as unknown as FastifyRequest

    /** 复用 5. 的桩:两次定价 select + insert(捕获 values) + 余额 update。 */
    function stubInsert() {
      mockDbReadSelect
        .mockReturnValueOnce(chain([{ inputPricePer1k: 10, outputPricePer1k: 10 }]))
        .mockReturnValueOnce(chain([]))
      const valuesFn = vi.fn().mockReturnValue({
        returning: vi.fn().mockResolvedValue([{ id: 'log-t' }]),
      })
      mockDbInsert.mockReturnValue({ values: valuesFn })
      mockDbUpdate.mockReturnValue({
        set: vi.fn().mockReturnValue({
          where: vi.fn().mockReturnValue({
            returning: vi.fn().mockResolvedValue([{ tokenBalance: 1000, costBalanceCents: 0 }]),
          }),
        }),
      })
      return valuesFn
    }

    const byokInput = {
      apiKeyId: 'key-1',
      userId: 'user-1',
      model: 'deepseek-chat',
      prompt: 'hello',
      response: 'world',
      promptTokens: 100,
      completionTokens: 100,
      totalTokens: 200,
      latencyMs: 50,
      status: 'success',
      mode: 'byok',
      commissionRate: 0.1,
    } as const

    const firstValues = (valuesFn: ReturnType<typeof vi.fn>) =>
      valuesFn.mock.calls[0]?.[0] as { traceId?: string | null } | undefined

    /**
     * 这一条是本票的全部价值所在:15+ 个 `void recordCall({...})` 调用点**一行都没改**,
     * 却能带上编号 —— 因为 recordCall 在请求生命周期内**同步**进入,principal ALS 仍在。
     * 反过来它也证明"ALS 真被读了":桩里不注入作用域就拿不到值(见下一条)。
     */
    it('在请求 ALS 作用域内 ⇒ 自动带本轮 trace id', async () => {
      const valuesFn = stubInsert()
      await runWithRequestScope(fakeReq, () => recordCall({ ...byokInput }))
      expect(firstValues(valuesFn)?.traceId).toBe(TRACE)
    })

    it('不在请求作用域、也没显式传 ⇒ NULL(不造一个看起来像的编号)', async () => {
      const valuesFn = stubInsert()
      await recordCall({ ...byokInput })
      expect(firstValues(valuesFn)?.traceId).toBeNull()
    })

    /**
     * 显式 `null` 必须赢过 ALS —— 这是"后台补账/批量重放没有本轮请求"的合法出口。
     * 若判序反过来(先 ALS 后显式),补账行会被挂上一个毫不相关的编号,而那种错
     * 只有在事后反查时才发现,届时已污染了审计面。
     */
    it('显式 traceId:null 覆盖 ALS', async () => {
      const valuesFn = stubInsert()
      await runWithRequestScope(fakeReq, () => recordCall({ ...byokInput, traceId: null }))
      expect(firstValues(valuesFn)?.traceId).toBeNull()
    })

    it('显式字符串原样落库(出口只验形,不改写调用方给的值)', () => {
      expect(resolveTraceId('ffffffffffffffffffffffffffffffff')).toBe(
        'ffffffffffffffffffffffffffffffff',
      )
    })

    it('头非法时 ALS 里也拿不到 ⇒ NULL(出口与落库串起来仍然不写脏键)', async () => {
      const valuesFn = stubInsert()
      const bad = {
        headers: { traceparent: '00-nope-1' },
      } as unknown as FastifyRequest
      await runWithRequestScope(bad, () => recordCall({ ...byokInput }))
      expect(firstValues(valuesFn)?.traceId).toBeNull()
    })
  })

  // ===========================================================================
  // 7. F-185(2026-11-08)— share 凭据的真实用量回写 used_total_tokens
  // ===========================================================================
  describe('F-185 share 用量回写', () => {
    const shareInput = {
      apiKeyId: 'key-1',
      userId: 'user-1',
      model: 'deepseek-chat',
      prompt: 'hello',
      response: 'world',
      promptTokens: 100,
      completionTokens: 100,
      totalTokens: 200,
      latencyMs: 50,
      status: 'success',
      mode: 'byok',
      commissionRate: 0.1,
    } as const

    function stubBilling() {
      mockDbReadSelect
        .mockReturnValueOnce(chain([{ inputPricePer1k: 10, outputPricePer1k: 10 }]))
        .mockReturnValueOnce(chain([]))
      mockDbInsert.mockReturnValue({
        values: vi.fn().mockReturnValue({
          returning: vi.fn().mockResolvedValue([{ id: 'log-s' }]),
        }),
      })
      mockDbUpdate.mockReturnValue({
        set: vi.fn().mockReturnValue({
          where: vi.fn().mockReturnValue({
            returning: vi.fn().mockResolvedValue([{ tokenBalance: 800, costBalanceCents: 500 }]),
          }),
        }),
      })
    }

    it('share 凭据(apiKey.shareId)按 totalTokens 累加分享用量', async () => {
      stubBilling()

      await runWithRequestScope(
        {
          headers: {},
          apiKey: { shareId: 'share-1' },
        } as unknown as FastifyRequest,
        () => recordCall({ ...shareInput }),
      )

      expect(mockIncrementUsage).toHaveBeenCalledWith('share-1', 200)
      // 改前 incrementUsage 全仓零调用 ⇒ 本断言红,usedTotalTokens 永远是 0。
    })

    it('普通 API Key 不回写分享用量', async () => {
      stubBilling()

      await recordCall({ ...shareInput })

      expect(mockIncrementUsage).not.toHaveBeenCalled()
    })
  })

  // ===========================================================================
  // 8. SDB-04 — 余额闸必须识别 -1(不限),同时不放过真正的余额不足
  // ===========================================================================
  describe('checkQuota — -1(不限)哨兵识别(SDB-04)', () => {
    function keyRow(overrides: Record<string, unknown> = {}) {
      return {
        id: 'key-1',
        userId: 'user-1',
        status: 'active',
        tokenBalance: -1,
        costBalanceCents: -1,
        allowedIps: null,
        blockedIps: null,
        rateLimit5h: null,
        rateLimit1d: null,
        rateLimit7d: null,
        ...overrides,
      }
    }

    it('token/cost 均为 -1(仅 -1 窗口套餐的新 Key)→ 大额预估仍放行', async () => {
      mockDbReadSelect.mockReturnValueOnce(chain([keyRow()]))

      const result = await checkQuota('key-1', 10_000_000)

      expect(result.allowed).toBe(true)
      expect(result.tokenBalance).toBe(-1)
    })

    it('token=-1、cost>0 → token 维度不限,不因 -1 < 预估被误拒', async () => {
      mockDbReadSelect.mockReturnValueOnce(chain([keyRow({ costBalanceCents: 100 })]))

      const result = await checkQuota('key-1', 10_000_000)

      expect(result.allowed).toBe(true)
    })

    it('token=-1 但 cost=0 → 仍按真实成本余额不足拒绝(no_balance_cost)', async () => {
      mockDbReadSelect.mockReturnValueOnce(chain([keyRow({ costBalanceCents: 0 })]))

      const result = await checkQuota('key-1', 100)

      expect(result.allowed).toBe(false)
      expect(result.reason).toBe('no_balance_cost')
    })

    it('有限 token 余额 < 预估 → 仍拒绝(no_balance_token),不放宽限额闸', async () => {
      mockDbReadSelect.mockReturnValueOnce(chain([keyRow({ tokenBalance: 100 })]))

      const result = await checkQuota('key-1', 1000)

      expect(result.allowed).toBe(false)
      expect(result.reason).toBe('no_balance_token')
    })

    it('有限 token 余额 >= 预估 → 放行', async () => {
      mockDbReadSelect.mockReturnValueOnce(chain([keyRow({ tokenBalance: 1000 })]))

      const result = await checkQuota('key-1', 1000)

      expect(result.allowed).toBe(true)
    })
  })

  describe('recordCall mode=relay — 在线采购成本与毛利落账', () => {
    it('成功调用写入 providerCostCents/profitCents/costBasis/costedRevenueCents', async () => {
      mockDbReadSelect
        .mockReturnValueOnce(
          chain([
            {
              inputPricePer1k: 1,
              outputPricePer1k: 2,
              costInputPricePer1k: 0.5,
              costOutputPricePer1k: 1,
              costSource: 'verified_purchase',
              costEvidenceRef: 'bill-2026-12',
              costVerifiedAt: new Date('2026-12-27T00:00:00.000Z'),
              relayPriceMultiplier: '1.0000',
            },
          ]),
        )
        .mockReturnValueOnce(
          chain([{ inputTokenPrice: 1, outputTokenPrice: 2, billingMode: 'token' }]),
        )
      const valuesFn = vi.fn().mockReturnValue({
        returning: vi.fn().mockResolvedValue([{ id: 'log-live-cost' }]),
      })
      mockDbInsert.mockReturnValue({ values: valuesFn })
      mockDbUpdate.mockReturnValue({
        set: vi.fn().mockReturnValue({
          where: vi.fn().mockReturnValue({
            returning: vi.fn().mockResolvedValue([{ tokenBalance: 8000, costBalanceCents: 900 }]),
          }),
        }),
      })

      const result = await recordCall({
        apiKeyId: 'key-1',
        userId: 'user-1',
        model: 'live-cost-model',
        prompt: 'hello',
        response: 'world',
        promptTokens: 1000,
        completionTokens: 1000,
        totalTokens: 2000,
        latencyMs: 50,
        status: 'success',
        metadata: { providerCostCents: 999, profitCents: 999 },
      })

      expect(result.costCents).toBe(3)
      const inserted = valuesFn.mock.calls[0]?.[0] as Record<string, unknown>
      const meta = inserted.metadata as Record<string, unknown>
      expect(meta.providerCostCents).toBe(1.5)
      expect(meta.profitCents).toBe(1.5)
      expect(meta.costBasis).toBe('actual')
      expect(meta.providerCostSource).toBe('verified_purchase')
      expect(meta.costedRevenueCents).toBe(3)
    })

    it('模型配置没有成本列时保持成本未知,且不透传调用方伪造值', async () => {
      mockDbReadSelect
        .mockReturnValueOnce(
          chain([
            {
              inputPricePer1k: 1,
              outputPricePer1k: 2,
              relayPriceMultiplier: '1.0000',
            },
          ]),
        )
        .mockReturnValueOnce(
          chain([{ inputTokenPrice: 1, outputTokenPrice: 2, billingMode: 'token' }]),
        )
      const valuesFn = vi.fn().mockReturnValue({
        returning: vi.fn().mockResolvedValue([{ id: 'log-unknown-cost' }]),
      })
      mockDbInsert.mockReturnValue({ values: valuesFn })
      mockDbUpdate.mockReturnValue({
        set: vi.fn().mockReturnValue({
          where: vi.fn().mockReturnValue({
            returning: vi.fn().mockResolvedValue([{ tokenBalance: 8000, costBalanceCents: 900 }]),
          }),
        }),
      })

      await recordCall({
        apiKeyId: 'key-1',
        userId: 'user-1',
        model: 'unknown-cost-model',
        prompt: 'hello',
        response: 'world',
        promptTokens: 1000,
        completionTokens: 1000,
        totalTokens: 2000,
        latencyMs: 50,
        status: 'success',
        metadata: { providerCostCents: 999, profitCents: 999 },
      })

      const inserted = valuesFn.mock.calls[0]?.[0] as Record<string, unknown>
      const meta = inserted.metadata as Record<string, unknown>
      expect('providerCostCents' in meta).toBe(false)
      expect('profitCents' in meta).toBe(false)
    })

    it('未核验配置成本写入金额但只标参考口径，且不被调用方伪造来源覆盖', async () => {
      mockDbReadSelect
        .mockReturnValueOnce(
          chain([
            {
              inputPricePer1k: 3,
              outputPricePer1k: 6,
              costInputPricePer1k: 0.5,
              costOutputPricePer1k: 1,
              costSource: 'unverified',
              relayPriceMultiplier: '1.0000',
            },
          ]),
        )
        .mockReturnValueOnce(
          chain([{ inputTokenPrice: 1, outputTokenPrice: 2, billingMode: 'token' }]),
        )
      const valuesFn = vi.fn().mockReturnValue({
        returning: vi.fn().mockResolvedValue([{ id: 'log-reference-cost' }]),
      })
      mockDbInsert.mockReturnValue({ values: valuesFn })
      mockDbUpdate.mockReturnValue({
        set: vi.fn().mockReturnValue({
          where: vi.fn().mockReturnValue({
            returning: vi.fn().mockResolvedValue([{ tokenBalance: 8000, costBalanceCents: 900 }]),
          }),
        }),
      })

      await recordCall({
        apiKeyId: 'key-1',
        userId: 'user-1',
        model: 'reference-cost-model',
        prompt: 'hello',
        response: 'world',
        promptTokens: 1000,
        completionTokens: 1000,
        totalTokens: 2000,
        latencyMs: 50,
        status: 'success',
        metadata: { costBasis: 'actual', providerCostSource: 'verified_purchase' },
      })

      const inserted = valuesFn.mock.calls[0]?.[0] as Record<string, unknown>
      const meta = inserted.metadata as Record<string, unknown>
      expect(meta.providerCostCents).toBe(1.5)
      expect(meta.profitCents).toBe(7.5)
      expect(meta.costBasis).toBe('reference')
      expect(meta.providerCostSource).toBe('unverified')
    })
  })

  describe('第 290 批 handed_on 独立失败尝试行', () => {
    const attempts = [
      {
        provider_code: 'alpha',
        account_ref: 'key-alpha',
        model: 'm-1',
        status: 'failed',
        http_status: 429,
        latency_ms: 120,
        error: 'upstream 429',
        prompt_tokens: 300,
        completion_tokens: 20,
        total_tokens: 320,
      },
      {
        provider_code: 'beta',
        model: 'm-1',
        status: 'failed',
        http_status: 503,
        latency_ms: 80,
        error: 'upstream 503',
      },
      {
        provider_code: 'gamma',
        model: 'm-1',
        status: 'success',
        http_status: 200,
        latency_ms: 40,
      },
    ]

    it('成功请求时全部失败尝试各落一条 handed_on 行，不扣费且保留错误体用量', async () => {
      mockDbReadSelect
        .mockReturnValueOnce(chain([{ inputPricePer1k: 1, outputPricePer1k: 2 }]))
        .mockReturnValueOnce(chain([]))
      const valuesFn = vi
        .fn()
        .mockReturnValueOnce({
          returning: vi.fn().mockResolvedValue([{ id: 'log-main' }]),
        })
        .mockReturnValueOnce({})
      mockDbInsert.mockReturnValue({ values: valuesFn })
      mockDbUpdate.mockReturnValue({
        set: vi.fn().mockReturnValue({
          where: vi.fn().mockReturnValue({
            returning: vi.fn().mockResolvedValue([{ tokenBalance: 100, costBalanceCents: 100 }]),
          }),
        }),
      })

      await recordCall({
        apiKeyId: 'key-1',
        userId: 'user-1',
        model: 'm-1',
        prompt: 'hi',
        response: 'ok',
        promptTokens: 10,
        completionTokens: 5,
        totalTokens: 15,
        latencyMs: 300,
        status: 'success',
        metadata: { otel_attempts: attempts },
      })

      const rows = valuesFn.mock.calls[1]?.[0] as Array<Record<string, unknown>>
      expect(rows).toHaveLength(2)
      expect(rows[0]?.providerCode).toBe('alpha')
      expect(rows[0]?.keyPoolId).toBe('key-alpha')
      expect(rows[0]?.costCents).toBe(0)
      expect(rows[0]?.promptTokens).toBe(300)
      expect(rows[0]?.totalTokens).toBe(320)
      expect(rows[1]?.providerCode).toBe('beta')
      const meta = rows[0]?.metadata as Record<string, unknown>
      expect(meta.handed_on).toBe(true)
      expect(meta.handed_on_of_log_id).toBe('log-main')
      expect(meta.upstream_status).toBe(429)
    })

    it('最终 error 时只把最后一次失败留给主行，之前的失败尝试才写 handed_on', async () => {
      mockDbReadSelect
        .mockReturnValueOnce(chain([{ inputPricePer1k: 1, outputPricePer1k: 2 }]))
        .mockReturnValueOnce(chain([]))
      const valuesFn = vi
        .fn()
        .mockReturnValueOnce({
          returning: vi.fn().mockResolvedValue([{ id: 'log-fail' }]),
        })
        .mockReturnValueOnce({})
      mockDbInsert.mockReturnValue({ values: valuesFn })
      mockDbUpdate.mockReturnValue({
        set: vi.fn().mockReturnValue({
          where: vi.fn().mockReturnValue({
            returning: vi.fn().mockResolvedValue([{ tokenBalance: 100, costBalanceCents: 100 }]),
          }),
        }),
      })

      await recordCall({
        apiKeyId: 'key-1',
        userId: 'user-1',
        model: 'm-1',
        prompt: 'hi',
        response: null,
        promptTokens: 0,
        completionTokens: 0,
        totalTokens: 0,
        latencyMs: 300,
        status: 'error',
        errorMessage: 'all failed',
        metadata: { otel_attempts: attempts },
      })

      const rows = valuesFn.mock.calls[1]?.[0] as Array<Record<string, unknown>>
      expect(rows).toHaveLength(1)
      expect(rows[0]?.providerCode).toBe('alpha')
    })

    it('纯函数只挑 failed 且保持顺序（success/skipped 与非对象丢弃）', () => {
      expect(selectHandedOnAttempts(attempts, 'success')).toHaveLength(2)
      expect(selectHandedOnAttempts(attempts, 'error')).toHaveLength(1)
      expect(selectHandedOnAttempts(attempts, 'partial')).toHaveLength(2)
      expect(selectHandedOnAttempts(null, 'success')).toEqual([])
    })
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
