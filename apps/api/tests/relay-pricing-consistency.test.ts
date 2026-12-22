import { describe, expect, it } from 'vitest'
import {
  pickModelConfigRow,
  pickPricingRowForCallType,
  pricingLookupKey,
  resolvePublicDisplayBasePrices,
  resolveRelayPriceMultiplier,
  selectModelConfigRow,
} from '../src/services/relay-pricing-consistency.js'

describe('relay-pricing-consistency — 公开展示与计费同源', () => {
  it('同模型多条公开配置行:展示选行与计费选行必须是同一行', () => {
    const rows = [
      {
        id: 3699,
        provider: 'openrouter',
        enabled: true,
        isRelayPublic: true,
        costInputPricePer1k: 1.026,
        costOutputPricePer1k: 3.078,
        relayPriceMultiplier: '1.2',
      },
      {
        id: 3800,
        provider: 'trae',
        enabled: true,
        isRelayPublic: true,
        costInputPricePer1k: 1.026,
        costOutputPricePer1k: 3.078,
        relayPriceMultiplier: '1.0',
      },
    ]
    const display = pickModelConfigRow(rows)
    const billing = selectModelConfigRow(rows)
    expect(display?.id).toBe(billing?.id)
    expect(display?.id).toBe(3699)
    expect(display?.relayPriceMultiplier).toBe('1.2')
    expect(billing?.relayPriceMultiplier).toBe('1.2')
  })

  it('公开目录基础价与计费基础价一致:ai_pricing 优先于陈旧的配置价', () => {
    // 复现 gpt-6.2-astra 类漂移:配置行 4.32/21.6,ai_pricing 17.28/86.4,倍率 1.2
    const display = resolvePublicDisplayBasePrices({
      configInput: '4.32',
      configOutput: '21.6',
      pricingRow: {
        billingMode: 'token',
        inputTokenPrice: '17.28',
        outputTokenPrice: '86.4',
      },
    })
    const billingBase = { inputBase: 17.28, outputBase: 86.4 }
    const multiplier = resolveRelayPriceMultiplier('1.2')
    expect(display.inputBase).toBe(billingBase.inputBase)
    expect(display.outputBase).toBe(billingBase.outputBase)
    expect(display.inputBase * multiplier).toBeCloseTo(20.736, 10)
    expect(display.outputBase * multiplier).toBeCloseTo(103.68, 10)
  })

  it('非 token 计费或没有 ai_pricing 时回落配置价;动态成本负哨兵展示为 0', () => {
    expect(
      resolvePublicDisplayBasePrices({
        configInput: 2,
        configOutput: 3,
        pricingRow: { billingMode: 'per_image', inputTokenPrice: 999, outputTokenPrice: 999 },
      }),
    ).toEqual({ inputBase: 2, outputBase: 3 })
    expect(
      resolvePublicDisplayBasePrices({ configInput: 2, configOutput: 3, pricingRow: null }),
    ).toEqual({ inputBase: 2, outputBase: 3 })
    expect(
      resolvePublicDisplayBasePrices({
        configInput: 2,
        configOutput: 3,
        pricingRow: {
          billingMode: 'dynamic_cost',
          inputTokenPrice: -100000,
          outputTokenPrice: -100000,
        },
      }),
    ).toEqual({ inputBase: 2, outputBase: 3 })
  })

  it('查表键大小写不敏感:官方大小写配置与全小写定价命中同一键', () => {
    expect(pricingLookupKey('Kuka-T')).toBe('kuka-t')
    expect(pricingLookupKey('kuka-t')).toBe('kuka-t')
    expect(pricingLookupKey('DeepSeek-V4-Pro-Official')).toBe('deepseek-v4-pro-official')
    expect(pricingLookupKey('inclusionAI/ling-3.0-flash')).toBe(
      pricingLookupKey('inclusionai/ling-3.0-flash'),
    )
  })

  it('多计费模式并存:聊天展示/计费优先 token 行,不被更新的按次/视频行顶掉', () => {
    const rows = [
      { billingMode: 'per_video', inputTokenPrice: 0, outputTokenPrice: 0, effectiveAt: 2 },
      { billingMode: 'token', inputTokenPrice: 1.944, outputTokenPrice: 7.776, effectiveAt: 1 },
    ]
    expect(pickPricingRowForCallType(rows, 'chat')?.billingMode).toBe('token')
    expect(pickPricingRowForCallType(rows, 'video')?.billingMode).toBe('per_video')
    expect(
      pickPricingRowForCallType([{ billingMode: 'per_call', effectiveAt: 1 }], 'chat')?.billingMode,
    ).toBe('per_call')
  })

  it('倍率归一:0/负数/非法值按 1 倍,正数保留', () => {
    expect(resolveRelayPriceMultiplier('0.0000')).toBe(1)
    expect(resolveRelayPriceMultiplier(0)).toBe(1)
    expect(resolveRelayPriceMultiplier(-2)).toBe(1)
    expect(resolveRelayPriceMultiplier('not-a-number')).toBe(1)
    expect(resolveRelayPriceMultiplier(null)).toBe(1)
    expect(resolveRelayPriceMultiplier(undefined)).toBe(1)
    expect(resolveRelayPriceMultiplier('1.2')).toBe(1.2)
    expect(resolveRelayPriceMultiplier('0.8')).toBe(0.8)
  })
})
