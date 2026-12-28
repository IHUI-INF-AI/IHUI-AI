import { describe, expect, it } from 'vitest'
import {
  OFFICIAL_PRICE_STATUSES,
  resolveOfficialPriceStatus,
  type OfficialPriceStatus,
} from '../pricing/official-price-status.js'

describe('官方牌价状态分型', () => {
  it('已核实官方牌价永远第一优先', () => {
    expect(
      resolveOfficialPriceStatus({
        modelId: 'gemini-embedding-2',
        providerCode: 'gemini',
        billingMode: 'per_image',
        verified: true,
      }),
    ).toBe('verified')
  })

  it('按张/按次/按秒计费归为非 token 计费', () => {
    const statuses: OfficialPriceStatus[] = (['per_image', 'per_call', 'per_video'] as const).map(
      (billingMode) =>
        resolveOfficialPriceStatus({
          modelId: 'some-model',
          providerCode: 'swiftapi_image',
          billingMode,
          verified: false,
        }),
    )
    expect(statuses).toEqual(['non_token_billing', 'non_token_billing', 'non_token_billing'])
  })

  it('动态计费/免费模型按动态免费归类', () => {
    expect(
      resolveOfficialPriceStatus({
        modelId: 'nemotron-3.5-super-vl-120b-a12b',
        providerCode: 'nvidia_nim',
        billingMode: 'dynamic_cost',
        verified: false,
      }),
    ).toBe('dynamic_or_free')
    expect(
      resolveOfficialPriceStatus({
        modelId: 'free',
        providerCode: 'openrouter',
        billingMode: 'dynamic_cost',
        verified: false,
      }),
    ).toBe('dynamic_or_free')
  })

  it('batch 变体与历史旧型号给出明确原因', () => {
    expect(
      resolveOfficialPriceStatus({
        modelId: 'deepseek-v4.1-flash:batch',
        providerCode: 'openrouter',
        billingMode: 'token',
        verified: false,
      }),
    ).toBe('batch_no_official_price')
    expect(
      resolveOfficialPriceStatus({
        modelId: 'qwen-max-1201',
        providerCode: 'qwen',
        billingMode: 'token',
        verified: false,
      }),
    ).toBe('retired_or_unlisted')
  })

  it('专用能力模型不被误归为开源权重', () => {
    expect(
      resolveOfficialPriceStatus({
        modelId: 'Qwen/qwen3-vl-reranker-8b',
        providerCode: 'siliconflow',
        billingMode: 'token',
        verified: false,
      }),
    ).toBe('specialized_capability')
    expect(
      resolveOfficialPriceStatus({
        modelId: 'gemini-3.8-flash-tts',
        providerCode: 'gemini',
        billingMode: 'token',
        verified: false,
      }),
    ).toBe('specialized_capability')
  })

  it('私有/聚合模型与开源权重模型区分正确', () => {
    expect(
      resolveOfficialPriceStatus({
        modelId: 'aion-labs/aion-rp-llama-3.1-8b',
        providerCode: 'openrouter',
        billingMode: 'token',
        verified: false,
      }),
    ).toBe('proprietary_unpublished')
    expect(
      resolveOfficialPriceStatus({
        modelId: 'llama-3.3-70b-instruct',
        providerCode: 'openrouter',
        billingMode: 'token',
        verified: false,
      }),
    ).toBe('open_weight')
  })

  it('同一型号跨渠道命中已核实的型号属性,不误报待核实', () => {
    expect(
      resolveOfficialPriceStatus({
        modelId: 'gemini-nano-banana-2.1',
        providerCode: 'openrouter',
        billingMode: 'token',
        verified: false,
      }),
    ).toBe('specialized_capability')
    expect(
      resolveOfficialPriceStatus({
        modelId: 'glm-4.6',
        providerCode: 'zhipu',
        billingMode: 'token',
        verified: false,
      }),
    ).toBe('retired_or_unlisted')
    expect(
      resolveOfficialPriceStatus({
        modelId: 'reflection/beam-1.0-501b-a23b',
        providerCode: 'huggingface',
        billingMode: 'token',
        verified: false,
      }),
    ).toBe('proprietary_unpublished')
  })

  it('新出现的未分类模型落到待核实,不硬套私有模型原因', () => {
    expect(
      resolveOfficialPriceStatus({
        modelId: 'brand-new-model-2027',
        providerCode: 'openai',
        billingMode: 'token',
        verified: false,
      }),
    ).toBe('pending_verification')
  })

  it('状态码清单完整且不重复', () => {
    expect(OFFICIAL_PRICE_STATUSES).toHaveLength(9)
    expect(new Set(OFFICIAL_PRICE_STATUSES).size).toBe(9)
  })
})
