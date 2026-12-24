// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, expect, it } from 'vitest'
import { evaluateMultiplierVerdict } from '../src/services/model-live-analysis.js'
import { resolveLiveProfitRange } from '../src/services/model-pricing-admin.js'
import {
  validateAlertRuleInput,
  __test__ as alertRuleTest,
} from '../src/services/relay-alert-rules-service.js'

describe('evaluateMultiplierVerdict 模型倍率与毛利判定', () => {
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

  it('个人号池用 0.25 分/积分的保守成本判定,旧输入价低于成本会判亏损', () => {
    const loss = evaluateMultiplierVerdict({
      model: 'Doubao-Seed-2.1-Pro',
      config: {
        inputPricePer1k: 3.702888,
        outputPricePer1k: 18.514224,
        costInputPricePer1k: 1.234296,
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
    expect(fixed.estimatedMargin).toBeCloseTo(1 - 4.63 / 13.89, 5)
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
