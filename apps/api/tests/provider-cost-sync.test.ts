// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, expect, it } from 'vitest'
import {
  buildOpenRouterPriceIndex,
  isFreeQuotaChannel,
  matchOpenRouterModelPrice,
  matchSwiftApiGroupRatio,
  parseSwiftApiGroupRatios,
  resolveOpenRouterCostDecision,
  resolveFreeQuotaVerification,
  resolvePackageCostVerification,
} from '../src/services/provider-cost-sync.js'

const SWIFT_GROUPS = {
  auto: 1,
  '国外系列（生图+模型）': 0.3,
  '国模自营（1号主力池）': 0.1,
  '国模自营（2号主力池）': 0.1,
  '国模自营（3号备用池）': 0.12,
  '国模自营（4号兜底池）': 0.15,
  测试勿选: 1,
}

describe('provider-cost-sync SwiftAPI group ratio verification', () => {
  it('parses group_ratio from provider pricing payload', () => {
    expect(parseSwiftApiGroupRatios({ group_ratio: SWIFT_GROUPS })).toEqual(SWIFT_GROUPS)
    expect(parseSwiftApiGroupRatios({})).toBeNull()
    expect(parseSwiftApiGroupRatios({ group_ratio: {} })).toBeNull()
  })

  it('verifies domestic SwiftAPI only when the public API returns a matching 国模自营 ratio', () => {
    const match = matchSwiftApiGroupRatio('swiftapi', 0.1, SWIFT_GROUPS)
    expect(match).not.toBeNull()
    expect(match?.ratio).toBe(0.1)
    expect(match?.matchedGroup).toContain('国模自营（1号主力池）')
    expect(match?.evidenceRef).toContain('group_ratio=0.1')
  })

  it('does not verify hidden Claude/GPT groups from an unrelated same-value public group', () => {
    expect(matchSwiftApiGroupRatio('swiftapi_claude', 0.05, SWIFT_GROUPS)).toBeNull()
    expect(matchSwiftApiGroupRatio('swiftapi_gpt', 0.1, SWIFT_GROUPS)).toBeNull()
    expect(matchSwiftApiGroupRatio('swiftapi_image', 1, SWIFT_GROUPS)).toBeNull()
  })

  it('verifies foreign SwiftAPI against the 国外系列 group and rejects mismatches', () => {
    const match = matchSwiftApiGroupRatio('swiftapi_foreign', 0.3, SWIFT_GROUPS)
    expect(match?.matchedGroup).toBe('国外系列（生图+模型）')
    expect(matchSwiftApiGroupRatio('swiftapi_foreign', 0.1, SWIFT_GROUPS)).toBeNull()
  })
})

describe('provider-cost-sync package pool verification', () => {
  it('verifies WorkBuddy cost when upstream credits × 0.25 matches current cost columns', () => {
    const result = resolvePackageCostVerification({
      providerCode: 'workbuddy',
      costInputPricePer1k: 0.0425,
      costOutputPricePer1k: 0.0425,
      metadata: { upstreamCreditRate: 0.17 },
    })
    expect(result?.source).toBe('account_pool_package')
    expect(result?.evidenceRef).toContain('credits/千token=0.17')
    expect(result?.evidenceRef).toContain('0.25 分/积分')
  })

  it('skips WorkBuddy rows without interface credit rate or with drifted cost columns', () => {
    expect(
      resolvePackageCostVerification({
        providerCode: 'workbuddy',
        costInputPricePer1k: 0.0425,
        costOutputPricePer1k: 0.0425,
        metadata: {},
      }),
    ).toBeNull()
    expect(
      resolvePackageCostVerification({
        providerCode: 'workbuddy',
        costInputPricePer1k: 0.05,
        costOutputPricePer1k: 0.05,
        metadata: { upstreamCreditRate: 0.17 },
      }),
    ).toBeNull()
  })

  it('verifies Trae only when upstream input/output credit rates × 2.5 match cost columns', () => {
    const result = resolvePackageCostVerification({
      providerCode: 'trae',
      costInputPricePer1k: 1.15,
      costOutputPricePer1k: 3.4525,
      metadata: { upstreamCreditRates: { inputPer1k: 0.46, outputPer1k: 1.381 } },
    })
    expect(result?.source).toBe('account_pool_package')
    expect(result?.evidenceRef).toContain('输入0.46/输出1.381')
    expect(result?.evidenceRef).toContain('2.5 分/积分')
  })

  it('skips Trae rows without observed upstream credit rates', () => {
    expect(
      resolvePackageCostVerification({
        providerCode: 'trae',
        costInputPricePer1k: 1.008,
        costOutputPricePer1k: 3.168,
        metadata: {},
      }),
    ).toBeNull()
  })
})

describe('provider-cost-sync OpenRouter interface pricing', () => {
  const payload = {
    data: [
      {
        id: 'aion-labs/aion-3.0',
        pricing: { prompt: '0.000003', completion: '0.000006' },
      },
      { id: 'openai/gpt-5', pricing: { prompt: '0.00000125', completion: '0.00001' } },
      { id: 'free/model', pricing: { prompt: '0', completion: '0' } },
      { id: 'broken/model', pricing: { prompt: 'n/a', completion: '0.000001' } },
    ],
  }

  it('parses model-level pricing and matches exact or unique suffix ids', () => {
    const index = buildOpenRouterPriceIndex(payload)
    expect(index).not.toBeNull()
    expect(matchOpenRouterModelPrice('aion-labs/aion-3.0', index!)?.id).toBe('aion-labs/aion-3.0')
    expect(matchOpenRouterModelPrice('gpt-5', index!)?.id).toBe('openai/gpt-5')
    expect(matchOpenRouterModelPrice('missing-model', index!)).toBeNull()
    expect(buildOpenRouterPriceIndex({})).toBeNull()
  })

  it('refuses ambiguous suffix matches and never guesses', () => {
    const index = buildOpenRouterPriceIndex({
      data: [
        { id: 'vendor-a/shared-model', pricing: { prompt: '0.000001', completion: '0.000002' } },
        { id: 'vendor-b/shared-model', pricing: { prompt: '0.000003', completion: '0.000004' } },
      ],
    })
    expect(matchOpenRouterModelPrice('shared-model', index!)).toBeNull()
    expect(matchOpenRouterModelPrice('vendor-a/shared-model', index!)?.id).toBe(
      'vendor-a/shared-model',
    )
  })

  it('converts USD/token interface pricing to cents per 1k tokens with CNY rate', () => {
    const index = buildOpenRouterPriceIndex(payload)!
    const price = matchOpenRouterModelPrice('aion-labs/aion-3.0', index)!
    const decision = resolveOpenRouterCostDecision({ price, usdToCny: 7.2 })
    expect(decision?.source).toBe('verified_purchase')
    expect(decision?.costInputPricePer1k).toBe(2.16)
    expect(decision?.costOutputPricePer1k).toBe(4.32)
    expect(decision?.evidenceRef).toBe('https://openrouter.ai/api/v1/models#aion-labs/aion-3.0')
  })

  it('treats zero-priced OpenRouter models as free quota and rejects invalid exchange rates', () => {
    const index = buildOpenRouterPriceIndex(payload)!
    const free = matchOpenRouterModelPrice('free/model', index)!
    const freeDecision = resolveOpenRouterCostDecision({ price: free, usdToCny: 7.2 })
    expect(freeDecision?.source).toBe('free_quota')
    expect(freeDecision?.costInputPricePer1k).toBe(0)
    expect(freeDecision?.costOutputPricePer1k).toBe(0)
    const paid = matchOpenRouterModelPrice('openai/gpt-5', index)!
    expect(resolveOpenRouterCostDecision({ price: paid, usdToCny: 0 })).toBeNull()
  })
})

describe('provider-cost-sync free quota channels', () => {
  it('recognizes explicit free-tier channel names and descriptions only', () => {
    expect(isFreeQuotaChannel({ name: '阿里通义千问(免费额度)' })).toBe(true)
    expect(isFreeQuotaChannel({ name: 'Hugging Face Inference(免费层)' })).toBe(true)
    expect(isFreeQuotaChannel({ name: 'LLM7(免费镜像,5M tokens/天)' })).toBe(true)
    expect(
      isFreeQuotaChannel({
        name: 'Agnes AI',
        description: 'Agnes AI 免费 plan(agnes-2.5-flash)',
      }),
    ).toBe(true)
    expect(isFreeQuotaChannel({ name: 'Google Gemini' })).toBe(false)
    expect(isFreeQuotaChannel({ name: 'OpenRouter(:free 模型)' })).toBe(false)
  })

  it('returns free_quota verification only for enabled free-tier channels', () => {
    const decision = resolveFreeQuotaVerification({
      enabled: true,
      channel: { name: 'NVIDIA NIM(免费层)' },
    })
    expect(decision?.source).toBe('free_quota')
    expect(decision?.evidenceRef).toContain('NVIDIA NIM(免费层)')
    expect(
      resolveFreeQuotaVerification({
        enabled: false,
        channel: { name: 'NVIDIA NIM(免费层)' },
      }),
    ).toBeNull()
    expect(
      resolveFreeQuotaVerification({
        enabled: true,
        channel: { name: 'Google Gemini' },
      }),
    ).toBeNull()
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
