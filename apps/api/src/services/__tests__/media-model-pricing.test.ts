import { describe, expect, it } from 'vitest'
import {
  lookupMediaModelPricing,
  type MediaModelPricing,
} from '../media-model-pricing.js'

const image: MediaModelPricing = {
  billingMode: 'per_image',
  perUnitPrice: 60,
  videoUnit: null,
  costUnitPrice: 20,
}
const video: MediaModelPricing = {
  billingMode: 'per_video',
  perUnitPrice: 180,
  videoUnit: 'second',
  costUnitPrice: 60,
}

describe('媒体模型定价查表', () => {
  const map = new Map<string, MediaModelPricing>([
    ['kling-v3', image],
    ['kling-v3|per_image', image],
    ['kling-v3|per_video', video],
  ])

  it('按计费模式命中同名模型的对应价格与成本', () => {
    expect(lookupMediaModelPricing(map, 'kling-v3', 'per_video')).toEqual(video)
    expect(lookupMediaModelPricing(map, 'kling-v3', 'per_image')).toEqual(image)
    expect(lookupMediaModelPricing(map, 'vendor/Kling-V3', 'per_video')).toEqual(video)
  })

  it('指定模式不存在时不回落到其他模式的价格', () => {
    expect(lookupMediaModelPricing(map, 'kling-v3', 'per_call')).toBeUndefined()
  })

  it('不指定模式时保持原有模型级兜底', () => {
    expect(lookupMediaModelPricing(map, 'kling-v3')).toEqual(image)
  })
})