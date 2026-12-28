// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 限时活动价纯函数测试(2026-12-21 立)。
 * 钉住:日常基准不动、活动折扣只允许 0.60~1.00、展示=实扣同源、到期自动恢复。
 */
import { describe, expect, it } from 'vitest'
import {
  applyPromotionToMultiplier,
  applyPromotionToUnitPrice,
  parsePromotionDiscount,
  promotionDiscountLabel,
  selectActivePointsPromotion,
  toActivePointsPromotion,
  toPublicPointsPromotion,
  type PromotionScheduleLike,
} from '../src/services/points-promotion.js'

const NOW = Date.parse('2026-12-21T12:00:00.000+08:00')

function schedule(overrides: Partial<PromotionScheduleLike> = {}): PromotionScheduleLike {
  return {
    id: 'promo-1',
    name: '年末全场 6 折',
    modelId: null,
    discountMultiplier: '0.60',
    startsAt: new Date(NOW - 60_000),
    endsAt: new Date(NOW + 60_000),
    enabled: true,
    ...overrides,
  }
}

describe('points promotion', () => {
  it('折扣下限 0.60(成本×1.8)且不允许加价,非法折扣 fail-closed', () => {
    expect(parsePromotionDiscount('0.60')).toBe(0.6)
    expect(parsePromotionDiscount(1)).toBe(1)
    expect(parsePromotionDiscount('0.59')).toBeNull()
    expect(parsePromotionDiscount('0.10')).toBeNull()
    expect(parsePromotionDiscount('1.20')).toBeNull()
    expect(parsePromotionDiscount('')).toBeNull()
  })

  it('活动折扣应用到倍率与媒体单价,展示值与实扣值一致', () => {
    // 成本×3 日常:34.56 / 4.76;6 折后约等于 WorkBuddy/Trae 以下且仍为成本×1.8。
    expect(applyPromotionToMultiplier(34.56, 0.6)).toBe(20.74)
    expect(applyPromotionToMultiplier(4.76, 0.6)).toBe(2.86)
    expect(applyPromotionToMultiplier(0, 0.6)).toBe(0)
    expect(applyPromotionToMultiplier(4.76, null)).toBe(4.76)
    expect(applyPromotionToMultiplier(4.76, 1)).toBe(4.76)
    expect(applyPromotionToUnitPrice(43.2, 0.6)).toBe(25.92)
    // 有成本时:成本×3 的日常价照常 6 折到成本×1.8;低于成本×3 的历史价不得被活动打穿成本。
    expect(applyPromotionToUnitPrice(43.2, 0.6, 14.4)).toBe(25.92)
    expect(applyPromotionToUnitPrice(74, 0.6, 50)).toBe(74)
    expect(applyPromotionToUnitPrice(45, 0.6, 30)).toBe(45)
    // 成本缺失/为 0 不猜,沿用原折扣。
    expect(applyPromotionToUnitPrice(43.2, 0.6, null)).toBe(25.92)
    expect(applyPromotionToUnitPrice(43.2, 0.6, 0)).toBe(25.92)
  })

  it('普通 token 倍率活动折后同样守住成本×1.8,不借活动亏钱', () => {
    // 成本×3 日常:34.56 折后 20.74,正好成本×1.8。
    expect(applyPromotionToMultiplier(34.56, 0.6, 11.52)).toBe(20.74)
    // 日常倍率本身已低于成本×1.8(如 0.69 对成本 3.168):退回日常倍率,不再打折。
    expect(applyPromotionToMultiplier(0.69, 0.6, 3.168)).toBe(0.69)
    // 日常倍率在成本×1.8 与成本×3 之间:折后托底到成本×1.8。
    expect(applyPromotionToMultiplier(8, 0.6, 3)).toBe(5.4)
    // 成本缺失/为 0 沿用原折扣;免费与无活动保持原值。
    expect(applyPromotionToMultiplier(34.56, 0.6, null)).toBe(20.74)
    expect(applyPromotionToMultiplier(34.56, 0.6, 0)).toBe(20.74)
    expect(applyPromotionToMultiplier(0, 0.6, 3.168)).toBe(0)
    expect(applyPromotionToMultiplier(0.69, 1, 3.168)).toBe(0.69)
  })

  it('时间窗口:未开始/已结束/停用/越界折扣均不生效', () => {
    expect(toActivePointsPromotion(schedule(), NOW)).not.toBeNull()
    expect(
      toActivePointsPromotion(
        schedule({ startsAt: new Date(NOW + 1), endsAt: new Date(NOW + 60_000) }),
        NOW,
      ),
    ).toBeNull()
    expect(
      toActivePointsPromotion(
        schedule({ startsAt: new Date(NOW - 60_000), endsAt: new Date(NOW) }),
        NOW,
      ),
    ).toBeNull()
    expect(toActivePointsPromotion(schedule({ enabled: false }), NOW)).toBeNull()
    expect(toActivePointsPromotion(schedule({ discountMultiplier: '0.59' }), NOW)).toBeNull()
  })

  it('同一逻辑模型跨渠道同价:全模型活动与模型专属别名命中同一活动', () => {
    const globalPromo = toActivePointsPromotion(
      schedule({ id: 'promo-1', discountMultiplier: '0.80' }),
      NOW,
    )!
    const deepseekPromo = toActivePointsPromotion(
      schedule({ id: 'promo-ds', modelId: 'deepseek/deepseek-v4.1-flash-1017' }),
      NOW,
    )!
    const promotions = [globalPromo, deepseekPromo]
    const poolHit = selectActivePointsPromotion(
      promotions,
      'workbuddy/deepseek-v4.1-flash',
      'DeepSeek V4.1 Flash',
    )
    expect(poolHit?.id).toBe('promo-ds')
    expect(poolHit?.discountMultiplier).toBe(0.6)
  })

  it('多个活动同时命中取最优惠(折扣最低);公开元数据带中文折数', () => {
    const globalEight = toActivePointsPromotion(
      schedule({ id: 'g8', discountMultiplier: '0.80' }),
      NOW,
    )!
    const specificSix = toActivePointsPromotion(
      schedule({ id: 's6', modelId: 'gpt-5.6', discountMultiplier: '0.60' }),
      NOW,
    )!
    const hit = selectActivePointsPromotion([globalEight, specificSix], 'openrouter/gpt-5.6')
    expect(hit?.id).toBe('s6')
    const publicPromo = toPublicPointsPromotion(hit!)
    expect(publicPromo.discountLabel).toBe('6折')
    expect(promotionDiscountLabel(0.75)).toBe('7.5折')
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
