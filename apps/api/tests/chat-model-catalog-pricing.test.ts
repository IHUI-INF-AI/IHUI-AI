import { describe, expect, it } from 'vitest'
import {
  applyPromotionToCatalogGroup,
  type ChatModelCatalogItem,
} from '../src/routes/chat-model-catalog.js'
import type { ActivePointsPromotion } from '../src/services/points-promotion.js'
import type { MediaModelPricing } from '../src/services/media-model-pricing.js'
import type { LlmPointsRates } from '../src/services/llm-points-pricing.js'

const promo: ActivePointsPromotion = {
  id: 'promo-1',
  name: '跨年盛惠',
  modelId: null,
  discountMultiplier: 0.6,
  startsAt: '2026-12-20T16:00:00.000Z',
  endsAt: '2026-12-31T16:00:00.000Z',
  matchKeys: [],
}

function row(overrides: Partial<ChatModelCatalogItem>): ChatModelCatalogItem {
  return {
    id: 'test-model',
    name: 'Test Model',
    provider: 'test',
    channel: 'platform',
    context_length: 128000,
    input_price: 0,
    ...overrides,
  }
}

describe('applyPromotionToCatalogGroup', () => {
  it('媒体活动展示与实扣同源:折后跌破成本×1.8 时不下折', () => {
    const mediaPricing = new Map<string, MediaModelPricing>([
      [
        'gpt-image-2',
        {
          billingMode: 'per_image',
          perUnitPrice: 30,
          videoUnit: null,
          costUnitPrice: 18,
        },
      ],
    ])
    const [result] = applyPromotionToCatalogGroup(
      [
        row({
          id: 'gpt-image-2',
          name: 'GPT Image 2',
          billing_mode: 'per_image',
          per_unit_price: 30,
        }),
      ],
      [promo],
      mediaPricing,
    )
    expect(result?.per_unit_price).toBe(30)
    expect(result?.base_per_unit_price).toBeUndefined()
    expect(result?.promotion).toBeUndefined()
  })

  it('媒体日常价为成本×3 时照常打折到成本×1.8', () => {
    const mediaPricing = new Map<string, MediaModelPricing>([
      [
        'gpt-image-2',
        {
          billingMode: 'per_image',
          perUnitPrice: 54,
          videoUnit: null,
          costUnitPrice: 18,
        },
      ],
    ])
    const [result] = applyPromotionToCatalogGroup(
      [
        row({
          id: 'gpt-image-2',
          name: 'GPT Image 2',
          billing_mode: 'per_image',
          per_unit_price: 54,
        }),
      ],
      [promo],
      mediaPricing,
    )
    expect(result?.per_unit_price).toBe(32.4)
    expect(result?.base_per_unit_price).toBe(54)
    expect(result?.promotion?.discountLabel).toBe('6折')
  })

  it('TTS/:batch 分项模型按真实输入/输出费率展示,不套单一倍率', () => {
    const splitRates = new Map<string, LlmPointsRates>([
      [
        'gpt-6.2-astra:batch',
        {
          inputPointsPer1k: 8.64,
          outputPointsPer1k: 43.2,
          pricingModelId: 'gpt-6.2-astra:batch',
          inputCostPer1k: 2.88,
          outputCostPer1k: 14.4,
          costBasis: 'config',
          displayMultiplier: 43.2,
        },
      ],
    ])
    const [result] = applyPromotionToCatalogGroup(
      [
        row({
          id: 'gpt-6.2-astra:batch',
          name: 'GPT-6.2 Astra (batch)',
          points_multiplier: 43.2,
        }),
      ],
      [promo],
      undefined,
      splitRates,
    )
    expect(result?.inputPricePerMillion).toBe(51.84)
    expect(result?.outputPricePerMillion).toBe(259.2)
    expect(result?.points_multiplier).toBe(25.92)
    expect(result?.base_points_multiplier).toBe(43.2)
    expect(result?.promotion?.discountLabel).toBe('6折')
  })

  it('分项模型无活动时也按真实分项费率展示', () => {
    const splitRates = new Map<string, LlmPointsRates>([
      [
        'deepseek-v4.1-flash:batch',
        {
          inputPointsPer1k: 0.324,
          outputPointsPer1k: 0.972,
          pricingModelId: 'deepseek-v4.1-flash:batch',
          inputCostPer1k: 0.036,
          outputCostPer1k: 0.108,
          costBasis: 'config',
          displayMultiplier: 0.972,
        },
      ],
    ])
    const [result] = applyPromotionToCatalogGroup(
      [
        row({
          id: 'deepseek-v4.1-flash:batch',
          name: 'DeepSeek V4.1 Flash (batch)',
          points_multiplier: 1,
        }),
      ],
      [],
      undefined,
      splitRates,
    )
    expect(result?.inputPricePerMillion).toBe(3.24)
    expect(result?.outputPricePerMillion).toBe(9.72)
    expect(result?.points_multiplier).toBe(0.972)
    expect(result?.promotion).toBeUndefined()
  })

  it('分项模型折后跌破成本×1.8 时不放大也不打折', () => {
    const splitRates = new Map<string, LlmPointsRates>([
      [
        'cheap:batch',
        {
          inputPointsPer1k: 1,
          outputPointsPer1k: 1,
          pricingModelId: 'cheap:batch',
          inputCostPer1k: 1,
          outputCostPer1k: 1,
          costBasis: 'config',
          displayMultiplier: 1,
        },
      ],
    ])
    const [result] = applyPromotionToCatalogGroup(
      [row({ id: 'cheap:batch', name: 'Cheap Batch', points_multiplier: 1 })],
      [promo],
      undefined,
      splitRates,
    )
    expect(result?.inputPricePerMillion).toBe(10)
    expect(result?.outputPricePerMillion).toBe(10)
    expect(result?.points_multiplier).toBe(1)
    expect(result?.promotion).toBeUndefined()
  })

  it('普通 token 倍率活动价同样守住成本×1.8:薄利模型不下折,成本×3 照常 6 折', () => {
    const tokenCostPer1k = new Map<string, number>([
      ['p:test|glm-5.4', 3.168],
      ['p:test|gpt-6', 12],
    ])
    const results = applyPromotionToCatalogGroup(
      [
        row({ id: 'glm-5.4', name: 'GLM-5.4', points_multiplier: 0.69 }),
        row({ id: 'gpt-6', name: 'GPT-6', points_multiplier: 36 }),
      ],
      [promo],
      undefined,
      undefined,
      tokenCostPer1k,
    )
    expect(results[0]?.points_multiplier).toBe(0.69)
    expect(results[0]?.promotion).toBeUndefined()
    expect(results[1]?.points_multiplier).toBe(21.6)
    expect(results[1]?.base_points_multiplier).toBe(36)
    expect(results[1]?.promotion?.discountLabel).toBe('6折')
  })
})
