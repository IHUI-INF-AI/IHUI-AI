// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({
  recordAiCost: vi.fn(async () => ({ cost: 1, currency: 'CNY' })),
  getPointsHoldPricingSnapshot: vi.fn(async () => null),
  settlePointsUsage: vi.fn(async () => ({
    deducted: 20,
    remaining: 100,
    shortfall: 0,
    alreadySettled: false,
  })),
  getLlmPointsRates: vi.fn(async () => ({
    inputPointsPer1k: 10,
    outputPointsPer1k: 10,
    inputCostPer1k: 1,
    outputCostPer1k: 1,
    costBasis: 'config' as const,
    pricingModelId: 'glm-5.4',
  })),
}))

vi.mock('../src/plugins/ai-cost.js', () => ({ recordAiCost: mocks.recordAiCost }))
vi.mock('../src/services/points-service.js', () => ({
  getPointsHoldPricingSnapshot: mocks.getPointsHoldPricingSnapshot,
  reservePointsUsage: vi.fn(),
  settlePointsUsage: mocks.settlePointsUsage,
}))
vi.mock('../src/services/llm-points-pricing.js', () => ({
  LLM_COST_MARKUP: 3,
  getLlmPointsRates: mocks.getLlmPointsRates,
}))
vi.mock('../src/services/points-multiplier-resolver.js', () => ({
  getPointsMultiplier: vi.fn(async () => 10),
}))
vi.mock('../src/services/points-promotion-resolver.js', () => ({
  getActivePointsPromotionForModel: vi.fn(async () => null),
}))
vi.mock('../src/services/points-promotion.js', () => ({
  applyPromotionToUnitPrice: vi.fn((price: number) => price),
  applySplitTokenPromotion: vi.fn((rates: unknown) => rates),
}))

import { settleLlmPointsUsage } from '../src/services/ai-points-billing.js'

describe('llm_chat 自动成本去重', () => {
  beforeEach(() => {
    mocks.recordAiCost.mockClear()
    mocks.settlePointsUsage.mockClear()
  })

  it('自动成本与调用方共用同一幂等键，流式与回调同引用只落一条成本', async () => {
    await settleLlmPointsUsage({
      userId: 'u-1',
      modelId: 'glm-5.4',
      promptTokens: 1000,
      completionTokens: 1000,
      source: 'llm_chat',
      referenceId: 'conv-1:msg-1',
    })

    expect(mocks.recordAiCost).toHaveBeenCalledTimes(1)
    expect(mocks.recordAiCost).toHaveBeenCalledWith(
      expect.objectContaining({
        requestType: 'llm_chat',
        idempotencyKey: 'llm_cost:conv-1:msg-1',
      }),
    )
  })

  it('调用方已落成本时不再补记', async () => {
    await settleLlmPointsUsage({
      userId: 'u-1',
      modelId: 'glm-5.4',
      promptTokens: 1000,
      completionTokens: 1000,
      source: 'llm_chat',
      referenceId: 'conv-1:msg-2',
      costRecordedByCaller: true,
    })

    expect(mocks.recordAiCost).not.toHaveBeenCalled()
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
