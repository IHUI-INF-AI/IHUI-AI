import { describe, expect, it } from 'vitest'
import {
  lookupOfficialSpecializedPrice,
  resolveOfficialSpecializedPrice,
} from '../pricing/official-specialized-price.js'

describe('专用计费模型官方价口径', () => {
  it('按模型全名精确匹配，保留 Pro 付费版与同名免费版的边界', () => {
    const pro = lookupOfficialSpecializedPrice('Pro/BAAI/bge-reranker-v2-m3')
    expect(pro?.unit).toBe('input_token')
    expect(pro?.minYuan).toBe(0.07)
    expect(lookupOfficialSpecializedPrice('siliconflow/Pro/BAAI/bge-reranker-v2-m3')?.minYuan).toBe(
      0.07,
    )
    expect(lookupOfficialSpecializedPrice('BAAI/bge-reranker-v2-m3')).toBeNull()
    expect(lookupOfficialSpecializedPrice('unknown-model')).toBeNull()
  })

  it('分档官方价保留区间', () => {
    const quote = lookupOfficialSpecializedPrice('gemini-embedding-2')
    expect(quote?.unit).toBe('input_token')
    expect(quote?.minYuan).toBe(1.44)
    expect(quote?.maxYuan).toBe(86.4)
  })

  it('输入 token 单位一致时计算官方价倍率', () => {
    const result = resolveOfficialSpecializedPrice('gemini-embedding-001', {
      billingMode: 'token',
      inputPer1k: 0.3888,
    })
    expect(result?.unit).toBe('input_token')
    expect(result?.multiplierMin).toBe(3.6)
    expect(result?.multiplierMax).toBe(3.6)
  })

  it('单位不一致时只展示官方价，不硬算倍率', () => {
    const result = resolveOfficialSpecializedPrice('gemini-nano-banana-2.1', {
      billingMode: 'token',
      inputPer1k: 3.888,
    })
    expect(result?.unit).toBe('image')
    expect(result?.minYuan).toBeGreaterThan(0)
    expect(result?.multiplierMin).toBeNull()
    expect(result?.multiplierMax).toBeNull()
  })

  it('按张/按秒单位一致时计算区间倍率', () => {
    const image = resolveOfficialSpecializedPrice('gpt-image-2.5', {
      billingMode: 'per_image',
      perUnitPriceCents: 51.84,
    })
    expect(image?.multiplierMin).toBeGreaterThan(0)
    expect(image?.multiplierMax).toBeGreaterThan(image?.multiplierMin ?? 0)

    const video = resolveOfficialSpecializedPrice('MiniMaxAI/minimax-h3', {
      billingMode: 'per_video',
      videoUnit: 'second',
      perUnitPriceCents: 60,
    })
    expect(video?.unit).toBe('second')
    expect(video?.multiplierMin).toBe(1.2)
    expect(video?.multiplierMax).toBe(1.2)

    const wrongUnit = resolveOfficialSpecializedPrice('MiniMaxAI/minimax-h3', {
      billingMode: 'per_video',
      videoUnit: 'call',
      perUnitPriceCents: 60,
    })
    expect(wrongUnit?.multiplierMin).toBeNull()
  })

  it('按首计费缺少同口径售价时不误比', () => {
    const song = resolveOfficialSpecializedPrice('lyria-3-clip-preview', {
      billingMode: 'per_call',
      perUnitPriceCents: 60,
    })
    expect(song?.unit).toBe('song')
    expect(song?.minYuan).toBe(0.288)
    expect(song?.multiplierMin).toBeNull()
  })
})
