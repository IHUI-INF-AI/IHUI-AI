// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, expect, it } from 'vitest'
import {
  buildMonitorInsights,
  dynamicCostLookupKeys,
  evaluateMultiplierVerdict,
} from '../src/services/model-live-analysis.js'
import { resolveLiveProfitRange } from '../src/services/model-pricing-admin.js'
import {
  validateAlertRuleInput,
  __test__ as alertRuleTest,
} from '../src/services/relay-alert-rules-service.js'

const emptyProfitSummary = {
  calls: 0,
  costedCalls: 0,
  costCoverage: 0,
  revenueCalls: 0,
  revenueCostedCalls: 0,
  revenueCostCoverage: 0,
  revenueCents: 0,
  refundedRevenueCents: 0,
  costCents: 0,
  refundedCostCents: 0,
  profitCents: 0,
  margin: null,
  refundedCalls: 0,
  gapRevenueCents: 0,
  negativeModels: 0,
}

const emptyMultiplierSummary = {
  lossModels: 0,
  lowMarginModels: 0,
  missingCostModels: 0,
  mismatchModels: 0,
  unpricedModels: 0,
  internalModels: 0,
}

describe('dynamicCostLookupKeys 动态成本查表键', () => {
  it('保留厂商前缀，不剥离尾段，openrouter/auto 不会误命中 qoder/auto', () => {
    const keys = dynamicCostLookupKeys('openrouter/auto')
    expect(keys).toContain('openrouter/auto')
    expect(keys).not.toContain('auto')
  })
})

describe('evaluateMultiplierVerdict 模型倍率与毛利判定', () => {
  it('限时活动折后价计入网关有效倍率与挂牌毛利率，并按成本×1.8保底', () => {
    const verdict = evaluateMultiplierVerdict({
      model: 'demo-promo',
      config: {
        inputPricePer1k: 1,
        outputPricePer1k: 1,
        costInputPricePer1k: 0.4,
        costOutputPricePer1k: 0.4,
        relayPriceMultiplier: 1,
      },
      promotionDiscountMultiplier: 0.6,
    })
    // 6 折价 0.6 低于成本×1.8=0.72，保底到 0.72；日常 1 元价格毛利 60%，活动期降到 44.4%。
    expect(verdict.effectiveRelayMultiplierBeforePromotion).toBeCloseTo(1, 6)
    expect(verdict.effectiveRelayMultiplier).toBeCloseTo(0.72, 6)
    expect(verdict.estimatedMargin).toBeCloseTo(1 - 0.4 / 0.72, 6)
    expect(verdict.status).toBe('healthy')
    expect(verdict.suggestionAction).toBe('hold')
  })

  it('活动期实测倍率按活动前倍率链校验，不把正常折后价误报成偏差', () => {
    const verdict = evaluateMultiplierVerdict({
      model: 'demo-promo-peak',
      config: {
        inputPricePer1k: 1,
        outputPricePer1k: 1,
        costInputPricePer1k: 0.4,
        costOutputPricePer1k: 0.4,
        relayPriceMultiplier: 1.2,
      },
      peakMultiplier: 1.5,
      peakRuleName: '晚间高峰',
      promotionDiscountMultiplier: 0.6,
      observedMultiplier: 1.8,
      multiplierCalls: 8,
      revenueCents: 120,
    })
    expect(verdict.effectiveRelayMultiplierBeforePromotion).toBeCloseTo(1.8, 6)
    expect(verdict.effectiveRelayMultiplier).toBeCloseTo(1.296, 6)
    expect(verdict.estimatedMargin).toBeCloseTo(1 - 0.8 / (1.44 * 1.8), 6)
    expect(verdict.multiplierMismatch).toBe(false)
  })

  it('缺配置成本时活动折扣仍计入有效倍率，但不臆造成本保底或毛利', () => {
    const verdict = evaluateMultiplierVerdict({
      model: 'demo-promo-no-cost',
      config: {
        inputPricePer1k: 1,
        outputPricePer1k: 1,
        costInputPricePer1k: null,
        costOutputPricePer1k: null,
        relayPriceMultiplier: 1,
      },
      promotionDiscountMultiplier: 0.6,
      observedMultiplier: 1,
      multiplierCalls: 5,
      revenueCents: 60,
    })
    expect(verdict.effectiveRelayMultiplier).toBeCloseTo(0.6, 6)
    expect(verdict.estimatedMargin).toBeNull()
    expect(verdict.status).toBe('unknown_cost')
    expect(verdict.multiplierMismatch).toBe(false)
  })

  it('活动折后价按输入输出分别做成本×1.8保底，折算比按折后单价合计计算', () => {
    const verdict = evaluateMultiplierVerdict({
      model: 'demo-promo-side-floor',
      config: {
        inputPricePer1k: 1,
        outputPricePer1k: 1,
        costInputPricePer1k: 0.8,
        costOutputPricePer1k: 0.1,
        relayPriceMultiplier: 1,
      },
      promotionDiscountMultiplier: 0.6,
    })
    // 输入侧成本 0.8×1.8=1.44 高于日常价 1，按日常价；输出侧 6 折到 0.6；
    // 折后单价合计 1.6，折算比 0.8，有效倍率 0.8，输入侧毛利率 20% 为短板。
    expect(verdict.effectiveRelayMultiplierBeforePromotion).toBeCloseTo(1, 6)
    expect(verdict.effectiveRelayMultiplier).toBeCloseTo(0.8, 6)
    expect(verdict.estimatedMargin).toBeCloseTo(0.2, 6)
    expect(verdict.status).toBe('healthy')
  })

  it('日常价低于活动保底线时不借活动涨价也不跌破成本×1.8', () => {
    const verdict = evaluateMultiplierVerdict({
      model: 'demo-promo-low-base',
      config: {
        inputPricePer1k: 0.5,
        outputPricePer1k: 0.5,
        costInputPricePer1k: 0.3,
        costOutputPricePer1k: 0.3,
        relayPriceMultiplier: 1,
      },
      promotionDiscountMultiplier: 0.6,
    })
    // 成本×1.8=0.54 > 日常价 0.5，活动折后价退回日常价，不高于日常价也不破保底线。
    expect(verdict.effectiveRelayMultiplier).toBeCloseTo(1, 6)
    expect(verdict.estimatedMargin).toBeCloseTo(0.4, 6)
  })

  it('同一活动的多条排期合并为一条提示，命中模型按排期并集计数', () => {
    const promoA = {
      id: 'promo-a',
      name: '跨年盛惠',
      discountMultiplier: 0.6,
      discountLabel: '6折',
      startsAt: '2026-12-25T00:00:00.000Z',
      endsAt: '2026-12-31T16:00:00.000Z',
    }
    const promoB = { ...promoA, id: 'promo-b' }
    const insights = buildMonitorInsights({
      profit: {
        summary: emptyProfitSummary,
        comparison: {
          revenueCents: 0,
          profitDeltaCents: 0,
          costDeltaCents: 0,
          revenueDeltaPct: null,
          margin: null,
        },
        rows: [],
      },
      multiplier: {
        publicModels: 2,
        analyzedModels: 2,
        averageConfiguredMultiplier: 1,
        averageEffectiveMultiplier: 0.72,
        activePeakRuleCount: 0,
        peakRuleCount: 0,
        activePromotions: [promoA, promoB],
        rows: [
          { model: 'm1', pointsPromotion: promoA },
          { model: 'm2', pointsPromotion: promoB },
        ],
        summary: emptyMultiplierSummary,
      },
      connectivity: {
        summary: {
          calls: 0,
          degradedModels: 0,
          errorRateDelta: null,
          last1h: { calls: 0, errors: 0, errorRate: null },
          previous1h: { calls: 0, errors: 0 },
          realtime5m: { calls: 0, errors: 0 },
          testSummary: { totalModels: 0, pass: 0, fail: 0, never: 0, lastTestedAt: null },
          lastCallAt: null,
        },
        rows: [],
      },
    } as unknown as Parameters<typeof buildMonitorInsights>[0])
    const promoInsights = insights.filter((i) => i.id === 'points-promotion')
    expect(promoInsights).toHaveLength(1)
    expect(promoInsights[0]?.title).toContain('限时活动「跨年盛惠」生效中')
    expect(promoInsights[0]?.detail).toContain('当前有 2 个活跃计费模型命中活动')
    expect(promoInsights[0]?.detail).toContain('折后价已计入有效倍率与挂牌毛利率估算')
    expect(promoInsights[0]?.detail).not.toContain('仅作用于消费端')
  })

  it('多个不同活动分别展示并给出合并标题', () => {
    const promoA = {
      id: 'promo-a',
      name: '跨年盛惠',
      discountMultiplier: 0.6,
      discountLabel: '6折',
      startsAt: '2026-12-25T00:00:00.000Z',
      endsAt: '2026-12-31T16:00:00.000Z',
    }
    const promoB = {
      id: 'promo-b',
      name: '周末特惠',
      discountMultiplier: 0.8,
      discountLabel: '8折',
      startsAt: '2026-12-26T00:00:00.000Z',
      endsAt: '2026-12-28T16:00:00.000Z',
    }
    const insights = buildMonitorInsights({
      profit: {
        summary: emptyProfitSummary,
        comparison: {
          revenueCents: 0,
          profitDeltaCents: 0,
          costDeltaCents: 0,
          revenueDeltaPct: null,
          margin: null,
        },
        rows: [],
      },
      multiplier: {
        publicModels: 2,
        analyzedModels: 2,
        averageConfiguredMultiplier: 1,
        averageEffectiveMultiplier: 0.8,
        activePeakRuleCount: 0,
        peakRuleCount: 0,
        activePromotions: [promoA, promoB],
        rows: [
          { model: 'm1', pointsPromotion: promoA },
          { model: 'm2', pointsPromotion: promoB },
        ],
        summary: emptyMultiplierSummary,
      },
      connectivity: {
        summary: {
          calls: 0,
          degradedModels: 0,
          errorRateDelta: null,
          last1h: { calls: 0, errors: 0, errorRate: null },
          previous1h: { calls: 0, errors: 0 },
          realtime5m: { calls: 0, errors: 0 },
          testSummary: { totalModels: 0, pass: 0, fail: 0, never: 0, lastTestedAt: null },
          lastCallAt: null,
        },
        rows: [],
      },
    } as unknown as Parameters<typeof buildMonitorInsights>[0])
    const promoInsights = insights.filter((i) => i.id === 'points-promotion')
    expect(promoInsights).toHaveLength(1)
    expect(promoInsights[0]?.title).toBe('2 项限时活动生效中')
    expect(promoInsights[0]?.detail).toContain('「跨年盛惠」6折')
    expect(promoInsights[0]?.detail).toContain('「周末特惠」8折')
  })

  it('对外静默洞察明确标注口径，避免与全量连通性的最近调用时间混淆', () => {
    const insights = buildMonitorInsights({
      profit: {
        summary: emptyProfitSummary,
        comparison: {
          revenueCents: 0,
          profitDeltaCents: 0,
          costDeltaCents: 0,
          revenueDeltaPct: null,
          margin: null,
        },
        rows: [],
      },
      multiplier: {
        publicModels: 0,
        analyzedModels: 0,
        averageConfiguredMultiplier: null,
        averageEffectiveMultiplier: null,
        activePeakRuleCount: 0,
        peakRuleCount: 0,
        activePromotions: [],
        rows: [],
        summary: emptyMultiplierSummary,
      },
      connectivity: {
        summary: {
          calls: 12,
          degradedModels: 0,
          errorRateDelta: null,
          last1h: { calls: 0, errors: 0, errorRate: null },
          previous1h: { calls: 0, errors: 0 },
          realtime5m: { calls: 0, errors: 0 },
          testSummary: { totalModels: 0, pass: 0, fail: 0, never: 0, lastTestedAt: null },
          lastCallAt: '2026-12-24T15:57:20.000Z',
        },
        rows: [],
      },
    } as unknown as Parameters<typeof buildMonitorInsights>[0])
    const silent = insights.find((i) => i.id === 'connectivity-silent')
    expect(silent?.title).toContain('对外业务处于静默期')
    expect(silent?.detail).toContain('对外窗口内仍有 12 次调用')
    expect(silent?.detail).toContain('最近一次对外调用')
  })

  it('高空间模型按成本/挂牌价估算毛利,并给出可评估下调的建议', () => {
    const verdict = evaluateMultiplierVerdict({
      model: 'demo-high',
      config: {
        inputPricePer1k: 0.1,
        outputPricePer1k: 0.3,
        costInputPricePer1k: 0.05,
        costOutputPricePer1k: 0.15,
        relayPriceMultiplier: 1.5,
      },
    })
    expect(verdict.effectiveRelayMultiplier).toBeCloseTo(1.5, 6)
    expect(verdict.estimatedMargin).toBeCloseTo(1 - 0.2 / 0.6, 6)
    expect(verdict.status).toBe('high_margin')
    expect(verdict.suggestionAction).toBe('lower')
    expect(verdict.suggestedMultiplier).toBeCloseTo(1.4, 2)
  })

  it('个人号池优先使用配置分项成本判定，配置成本低于售价时不再误判亏损', () => {
    const loss = evaluateMultiplierVerdict({
      model: 'Doubao-Seed-2.1-Pro',
      config: {
        inputPricePer1k: 3.702888,
        outputPricePer1k: 18.514224,
        costInputPricePer1k: 5,
        costOutputPricePer1k: 6.171408,
        relayPriceMultiplier: 1,
        providerCode: 'trae',
        pointsMultiplier: 18.52,
      },
    })
    expect(loss.status).toBe('loss')
    expect(loss.estimatedMargin).toBeLessThan(0)

    const fixed = evaluateMultiplierVerdict({
      model: 'Doubao-Seed-2.1-Pro',
      config: {
        inputPricePer1k: 13.89,
        outputPricePer1k: 18.514224,
        costInputPricePer1k: 1.234296,
        costOutputPricePer1k: 6.171408,
        relayPriceMultiplier: 1,
        providerCode: 'trae',
        pointsMultiplier: 18.52,
      },
    })
    expect(fixed.status).not.toBe('loss')
    expect(fixed.estimatedMargin).toBeCloseTo(1 - 6.171408 / 18.514224, 5)
  })

  it('30% 毛利落在健康区间,维持当前倍率', () => {
    const verdict = evaluateMultiplierVerdict({
      model: 'demo-healthy',
      config: {
        inputPricePer1k: 1,
        outputPricePer1k: 1,
        costInputPricePer1k: 0.7,
        costOutputPricePer1k: 0.7,
        relayPriceMultiplier: 1,
      },
    })
    expect(verdict.status).toBe('healthy')
    expect(verdict.suggestionAction).toBe('hold')
    expect(verdict.suggestedMultiplier).toBe(1)
  })

  it('低毛利模型建议上调到至少覆盖 30% 毛利', () => {
    const verdict = evaluateMultiplierVerdict({
      model: 'demo-low',
      config: {
        inputPricePer1k: 1,
        outputPricePer1k: 1,
        costInputPricePer1k: 0.92,
        costOutputPricePer1k: 0.92,
        relayPriceMultiplier: 1,
      },
    })
    expect(verdict.status).toBe('low_margin')
    expect(verdict.suggestionAction).toBe('raise')
    expect(verdict.suggestedMultiplier).toBeCloseTo(1.32, 2)
    expect(verdict.suggestionText).toContain('×1.32')
  })

  it('成本超过挂牌收入判为亏损,并计算保本倍率', () => {
    const verdict = evaluateMultiplierVerdict({
      model: 'demo-loss',
      config: {
        inputPricePer1k: 1,
        outputPricePer1k: 1,
        costInputPricePer1k: 2,
        costOutputPricePer1k: 2,
        relayPriceMultiplier: 1,
      },
    })
    expect(verdict.status).toBe('loss')
    expect(verdict.estimatedMargin).toBeLessThan(0)
    expect(verdict.suggestionAction).toBe('raise')
    expect(verdict.suggestedMultiplier).toBeCloseTo(2.86, 2)
  })

  it('缺成本不能当零成本,判为待补成本', () => {
    const verdict = evaluateMultiplierVerdict({
      model: 'demo-missing',
      config: {
        inputPricePer1k: 1,
        outputPricePer1k: 1,
        costInputPricePer1k: null,
        costOutputPricePer1k: null,
        relayPriceMultiplier: 1.2,
      },
    })
    expect(verdict.status).toBe('unknown_cost')
    expect(verdict.estimatedMargin).toBeNull()
    expect(verdict.suggestionAction).toBe('review')
  })

  it('免费模型保持零价,分时倍率与窗口实测偏差会被识别', () => {
    const free = evaluateMultiplierVerdict({
      model: 'demo:free',
      config: {
        inputPricePer1k: 0,
        outputPricePer1k: 0,
        costInputPricePer1k: 0,
        costOutputPricePer1k: 0,
        relayPriceMultiplier: 1,
      },
    })
    expect(free.status).toBe('free')
    expect(free.suggestionAction).toBe('hold')

    const peak = evaluateMultiplierVerdict({
      model: 'demo-peak',
      config: {
        inputPricePer1k: 0.1,
        outputPricePer1k: 0.3,
        costInputPricePer1k: 0.05,
        costOutputPricePer1k: 0.15,
        relayPriceMultiplier: 1.2,
      },
      peakMultiplier: 1.5,
      peakRuleName: '晚间高峰',
      observedMultiplier: 1.2,
      multiplierCalls: 5,
    })
    expect(peak.effectiveRelayMultiplier).toBeCloseTo(1.8, 6)
    expect(peak.multiplierMismatch).toBe(true)
    expect(peak.suggestionText).toContain('晚间高峰')
  })

  it('零单价模型有实收时判为单价待补而非纯免费', () => {
    const verdict = evaluateMultiplierVerdict({
      model: 'demo/:free',
      config: {
        inputPricePer1k: 0,
        outputPricePer1k: 0,
        costInputPricePer1k: 0,
        costOutputPricePer1k: 0,
        relayPriceMultiplier: 1.2,
      },
      observedMultiplier: 1.2,
      multiplierCalls: 6,
      revenueCents: 7.2,
    })
    expect(verdict.status).toBe('unpriced')
    expect(verdict.suggestionAction).toBe('review')
    expect(verdict.estimatedMargin).toBeNull()
    expect(verdict.suggestionText).toContain('实收')
  })

  it('零收入调用的实测倍率差异不算计费偏差', () => {
    const verdict = evaluateMultiplierVerdict({
      model: 'demo-internal',
      config: {
        inputPricePer1k: 1,
        outputPricePer1k: 1,
        costInputPricePer1k: 0.5,
        costOutputPricePer1k: 0.5,
        relayPriceMultiplier: 1.2,
      },
      observedMultiplier: 1,
      multiplierCalls: 100,
      revenueCents: 0,
    })
    expect(verdict.multiplierMismatch).toBe(false)

    const billed = evaluateMultiplierVerdict({
      model: 'demo-billed',
      config: {
        inputPricePer1k: 1,
        outputPricePer1k: 1,
        costInputPricePer1k: 0.5,
        costOutputPricePer1k: 0.5,
        relayPriceMultiplier: 1.2,
      },
      observedMultiplier: 1,
      multiplierCalls: 100,
      revenueCents: 120,
    })
    expect(billed.multiplierMismatch).toBe(true)
  })

  it('未配置公开行判为待核对', () => {
    const verdict = evaluateMultiplierVerdict({ model: 'demo-unknown' })
    expect(verdict.status).toBe('unconfigured')
    expect(verdict.suggestionAction).toBe('review')
  })
})

describe('resolveLiveProfitRange 窗口与时间桶', () => {
  it('今日窗口按上海自然日切分,并生成连续小时桶与上一周期', () => {
    const until = new Date('2026-12-22T12:00:00.000Z')
    const range = resolveLiveProfitRange('today', until)
    expect(range.sinceIso).toBe('2026-12-21T16:00:00.000Z')
    expect(range.untilIso).toBe('2026-12-22T12:00:00.000Z')
    expect(range.bucketLabels[0]).toBe('00:00')
    expect(range.bucketLabels[range.bucketLabels.length - 1]).toBe('20:00')
    expect(range.bucketLabels).toHaveLength(21)
    expect(Date.parse(range.previousUntilIso)).toBe(Date.parse(range.sinceIso) - 1)
    expect(Date.parse(range.previousSinceIso)).toBeLessThan(Date.parse(range.previousUntilIso))
  })

  it('近 7 天固定返回 7 个按天桶', () => {
    const range = resolveLiveProfitRange('7d', new Date('2026-12-22T12:00:00.000Z'))
    expect(range.bucketTrunc).toBe('day')
    expect(range.bucketLabels).toHaveLength(7)
    expect(range.bucketLabels[0]).toBe('12-16')
    expect(range.bucketLabels[6]).toBe('12-22')
  })

  it('近 1 小时按分钟桶,近 30 天按 30 个按天桶', () => {
    const hour = resolveLiveProfitRange('1h', new Date('2026-12-22T12:00:30.000Z'))
    expect(hour.bucketTrunc).toBe('minute')
    expect(hour.bucketLabels).toHaveLength(60)
    expect(hour.bucketLabels[0]).toBe('19:01')
    expect(hour.bucketLabels[59]).toBe('20:00')

    const month = resolveLiveProfitRange('30d', new Date('2026-12-22T12:00:00.000Z'))
    expect(month.bucketTrunc).toBe('day')
    expect(month.bucketLabels).toHaveLength(30)
    expect(month.bucketLabels[0]).toBe('11-23')
    expect(month.bucketLabels[29]).toBe('12-22')
  })
})

describe('告警规则指标清单', () => {
  it('包含号池与经营口径指标且均不超过库字段 32 字符', () => {
    const metrics = alertRuleTest.METRICS
    expect(metrics).toHaveLength(12)
    for (const metric of metrics) expect(metric.length).toBeLessThanOrEqual(32)
    for (const business of [
      'unknown_cost_calls_24h',
      'negative_models_24h',
      'refunded_calls_24h',
      'unpriced_models_24h',
    ]) {
      expect(alertRuleTest.isBusinessMetric(business as never)).toBe(true)
      expect(
        validateAlertRuleInput({
          name: '经营异常',
          metric: business,
          comparison: 'gt',
          threshold: 0,
        }),
      ).toBeUndefined()
    }
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
