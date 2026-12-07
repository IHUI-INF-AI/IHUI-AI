// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, expect, it } from 'vitest'
import {
  ACTIVE_MONETIZATION_PRODUCTS,
  MIN_GROSS_MARGIN_BPS,
  MONETIZATION_PRODUCTS,
  estimateProductCostCents,
  findSeatLimitedProductByOffer,
  grossMarginBps,
  passesMarginFloor,
  toPublicProduct,
} from '../monetization'

describe('盈利模式商品目录的硬约束', () => {
  it('在售商品必须有正价，免费版除外', () => {
    for (const product of ACTIVE_MONETIZATION_PRODUCTS) {
      if (product.kind === 'free') {
        expect(product.priceCents, `${product.name} 免费版不应标价`).toBe(0)
        continue
      }
      expect(product.priceCents, `${product.name} 必须有正价`).toBeGreaterThan(0)
    }
  })

  it('不允许一元测试档、终身承诺与无限用量', () => {
    for (const product of MONETIZATION_PRODUCTS) {
      expect(product.priceCents, `${product.name} 不允许一分钱占位价`).not.toBe(1)
      expect(product.name).not.toMatch(/永久|终身/)
      expect(product.promise).not.toMatch(/无限|不限量|终身/)
      expect(product.deliverables.join(' ')).not.toMatch(/无限|不限量|终身/)
      if (product.limits) {
        expect(JSON.stringify(product.limits)).not.toMatch(/unlimited|infinite/i)
      }
    }
  })

  it('每个付费商品都过品类毛利线', () => {
    for (const product of ACTIVE_MONETIZATION_PRODUCTS) {
      if (product.kind === 'free') continue
      expect(
        passesMarginFloor(product),
        `${product.name} 毛利 ${grossMarginBps(product) / 100}% 低于下限 ${
          MIN_GROSS_MARGIN_BPS[product.kind] / 100
        }%`,
      ).toBe(true)
    }
  })

  it('年付必须比按月付满 12 个月便宜，且不是假折扣', () => {
    const monthly = MONETIZATION_PRODUCTS.find((product) => product.id === 'creator_monthly')
    const annual = MONETIZATION_PRODUCTS.find((product) => product.id === 'creator_annual')
    expect(monthly && annual).toBeTruthy()
    if (!monthly || !annual) return
    const annualFullPrice = monthly.priceCents * 12
    expect(annual.priceCents).toBeLessThan(annualFullPrice)
    expect(annual.priceCents / annualFullPrice).toBeGreaterThan(0.7)
  })

  it('付费会员都带可计算的点数，且点数成本低于售价', () => {
    for (const product of ACTIVE_MONETIZATION_PRODUCTS) {
      if (
        product.kind !== 'subscription' &&
        product.kind !== 'service' &&
        product.kind !== 'enterprise'
      )
        continue
      expect(product.pointsIncluded, `${product.name} 必须写清随赠点数`).toBeGreaterThan(0)
      expect(estimateProductCostCents(product), `${product.name} 成本不得高于售价`).toBeLessThan(
        product.priceCents,
      )
    }
  })

  it('企业版与服务包不能误走自助 VIP 支付', () => {
    const contentPack = MONETIZATION_PRODUCTS.find((product) => product.id === 'content_pack')
    const operator = MONETIZATION_PRODUCTS.find((product) => product.id === 'operator_annual')
    const enterprise = MONETIZATION_PRODUCTS.find((product) => product.id === 'enterprise_annual')
    expect(contentPack?.purchaseMode).toBe('manual')
    expect(operator?.purchaseMode).toBe('manual')
    expect(enterprise?.purchaseMode).toBe('contact')
    for (const product of MONETIZATION_PRODUCTS) {
      expect(product.purchaseMode, `${product.name} 未声明购买方式`).toMatch(
        /self_serve|manual|contact/,
      )
    }
  })

  it('公开目录不暴露内部档', () => {
    const publicIds = ACTIVE_MONETIZATION_PRODUCTS.map((product) => product.id)
    expect(publicIds).not.toContain('pro_monthly')
    expect(publicIds).not.toContain('pro_annual')
  })

  it('公开目录不泄露成本字段', () => {
    const serialized = JSON.stringify(ACTIVE_MONETIZATION_PRODUCTS.map(toPublicProduct))
    expect(serialized).not.toContain('deliveryCostCents')
    expect(serialized).not.toContain('billingMonths')
  })

  it('限量档按售价与有效期唯一反查，不误伤普通会员', () => {
    expect(findSeatLimitedProductByOffer({ priceCents: 198000, durationDays: 1095 })?.id).toBe(
      'founder_3y',
    )
    // 操盘手、企业版是人工/联系购买，不走 VIP 自助下单，不能误加席位锁。
    expect(findSeatLimitedProductByOffer({ priceCents: 398000, durationDays: 365 })).toBeUndefined()
    expect(findSeatLimitedProductByOffer({ priceCents: 6900, durationDays: 30 })).toBeUndefined()
    expect(findSeatLimitedProductByOffer({ priceCents: 69900, durationDays: 365 })).toBeUndefined()
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
