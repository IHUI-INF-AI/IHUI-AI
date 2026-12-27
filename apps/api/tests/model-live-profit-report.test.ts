// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { beforeEach, describe, expect, it, vi } from 'vitest'

const executeMock = vi.fn()

vi.mock('../src/db/index.js', () => ({
  db: { execute: (...args: unknown[]) => executeMock(...args) },
}))

import { getLiveProfitReport } from '../src/services/model-pricing-admin.js'
import { usdToCny } from '../src/services/model-price-resolver.js'

describe('getLiveProfitReport 模型经营实时大屏口径', () => {
  beforeEach(() => {
    executeMock.mockReset()
  })

  it('中转与媒体合并为对外经营,平台网关成本单列且不混入毛利', async () => {
    executeMock
      .mockResolvedValueOnce([
        {
          relay_calls: 3,
          relay_costed_calls: 2,
          relay_revenue_calls: 2,
          relay_revenue_costed_calls: 1,
          relay_revenue_cents: '100',
          relay_costed_revenue_cents: '60',
          relay_cost_cents: '20',
          relay_real_costed_calls: 1,
          relay_real_costed_revenue_cents: '40',
          relay_real_cost_cents: '20',
          gateway_calls: 4,
          gateway_costed_calls: 3,
          gateway_cost_cents: '7',
          media_calls: 2,
          media_costed_calls: 1,
          media_revenue_calls: 1,
          media_revenue_costed_calls: 1,
          media_revenue_cents: '80',
          media_costed_revenue_cents: '50',
          media_cost_cents: '30',
          media_real_costed_calls: 0,
          media_real_costed_revenue_cents: '0',
          media_real_cost_cents: '0',
          consumer_rev_calls: 2,
          consumer_revenue_cents: '30',
          consumer_cost_calls: 2,
          consumer_costed_calls: 2,
          consumer_cost_cents: '10',
        },
      ])
      .mockResolvedValueOnce([
        {
          source: 'relay',
          model: 'relay-loss',
          calls: 1,
          costed_calls: 1,
          revenue_cents: '40',
          costed_revenue_cents: '40',
          cost_cents: '45',
          real_costed_calls: 1,
          real_costed_revenue_cents: '40',
          real_cost_cents: '45',
          avg_multiplier: '1.2',
          multiplier_calls: 1,
        },
        {
          source: 'media',
          model: 'media-ok',
          calls: 1,
          costed_calls: 1,
          revenue_cents: '50',
          costed_revenue_cents: '50',
          cost_cents: '30',
          real_costed_calls: 0,
          real_costed_revenue_cents: '0',
          real_cost_cents: '0',
        },
        {
          source: 'gateway',
          model: 'self-host',
          calls: 2,
          costed_calls: 2,
          revenue_cents: '0',
          costed_revenue_cents: '0',
          cost_cents: '7',
        },
      ])
      .mockResolvedValueOnce([
        {
          source: 'relay',
          bucket: '00:00',
          first_at: '2026-12-22T00:00:00.000Z',
          revenue_cents: '100',
          costed_revenue_cents: '60',
          cost_cents: '20',
        },
        {
          source: 'gateway',
          bucket: '00:00',
          first_at: '2026-12-22T00:00:00.000Z',
          revenue_cents: '0',
          costed_revenue_cents: '0',
          cost_cents: '7',
        },
      ])
      .mockResolvedValueOnce([
        {
          bucket: '12:00',
          calls: 2,
          revenue_cents: '50',
          costed_revenue_cents: '40',
          cost_cents: '10',
        },
      ])
      .mockResolvedValueOnce([
        {
          relay_calls: 2,
          relay_revenue_calls: 1,
          relay_revenue_cents: '50',
          relay_costed_revenue_cents: '40',
          relay_cost_cents: '10',
          relay_real_costed_calls: 1,
          relay_real_costed_revenue_cents: '40',
          relay_real_cost_cents: '20',
          gateway_calls: 0,
          gateway_costed_calls: 0,
          gateway_cost_cents: '0',
          media_calls: 1,
          media_revenue_calls: 1,
          media_revenue_cents: '10',
          media_costed_revenue_cents: '10',
          media_cost_cents: '5',
          media_real_costed_calls: 0,
          media_real_costed_revenue_cents: '0',
          media_real_cost_cents: '0',
          consumer_rev_calls: 0,
          consumer_revenue_cents: '0',
          consumer_cost_calls: 0,
          consumer_costed_calls: 0,
          consumer_cost_cents: '0',
        },
      ])
      .mockResolvedValueOnce([
        {
          llm_calls: 5,
          llm_costed_calls: 4,
          llm_cost_cents: '100',
          gateway_calls: 2,
          gateway_costed_calls: 2,
          gateway_cost_cents: '3',
          media_calls: 1,
          media_costed_calls: 1,
          media_cost_cents: '20',
        },
      ])

    const report = await getLiveProfitReport({ window: 'today' })
    const fx = usdToCny()
    const gatewayCny = Math.round(7 * fx * 1e6) / 1e6
    const internalGatewayCny = Math.round(3 * fx * 1e6) / 1e6

    expect(report.summary).toMatchObject({
      calls: 5,
      costedCalls: 3,
      revenueCalls: 3,
      revenueCostedCalls: 2,
      revenueCents: 180,
      costedRevenueCents: 110,
      costCents: 50,
      profitCents: 60,
      gapRevenueCents: 70,
      gatewayCalls: 4,
      gatewayCostedCalls: 3,
      gatewayUnknownCostCalls: 1,
      gatewayCostCents: gatewayCny,
      mediaCalls: 2,
      mediaRevenueCents: 80,
      mediaCostCents: 30,
      mediaProfitCents: 20,
      consumerCalls: 2,
      consumerRevenueCents: 30,
      consumerCostCents: 10,
      consumerProfitCents: 20,
      consumerUnknownCostCalls: 0,
      negativeModels: 1,
      realCostCalls: 1,
      realCostCents: 20,
      realCostedRevenueCents: 40,
      realProfitCents: 20,
      realCostCoverage: 1 / 5,
      realRevenueCostCoverage: 40 / 180,
      referenceCostCalls: 2,
      referenceCostCents: 30,
      referenceCostedRevenueCents: 70,
      referenceProfitCents: 40,
    })
    expect(report.summary.realMargin).toBeCloseTo(0.5, 6)
    expect(report.summary.costCoverage).toBeCloseTo(0.6, 6)
    expect(report.summary.revenueCostCoverage).toBeCloseTo(110 / 180, 6)
    expect(report.summary.margin).toBeCloseTo(60 / 110, 6)
    expect(report.internalCompute).toMatchObject({
      calls: 8,
      costedCalls: 7,
      unknownCostCalls: 1,
      zeroUsageCalls: 0,
      llmCalls: 5,
      llmCostCents: 100,
      gatewayCalls: 2,
      gatewayCostCents: internalGatewayCny,
      mediaCalls: 1,
      mediaCostCents: 20,
    })
    expect(report.internalCompute.costCents).toBeCloseTo(120 + internalGatewayCny, 6)

    const gatewayRow = report.rows.find((r) => r.source === 'gateway')
    expect(gatewayRow?.profitCents).toBeNull()
    expect(gatewayRow?.margin).toBeNull()
    expect(gatewayRow?.costCents).toBe(gatewayCny)
    const lossRow = report.rows.find((r) => r.model === 'relay-loss')
    expect(lossRow?.profitCents).toBe(-5)
    expect(lossRow?.margin).toBeCloseTo(-5 / 40, 6)
    expect(lossRow?.observedMultiplier).toBeCloseTo(1.2, 6)
    expect(lossRow?.multiplierCalls).toBe(1)
    expect(report.comparison).toMatchObject({
      revenueCents: 60,
      costCents: 15,
      profitCents: 35,
      revenueCalls: 2,
      revenueDeltaCents: 120,
      costDeltaCents: 35,
      profitDeltaCents: 25,
      callsDelta: 2,
    })
    expect(report.comparison.revenueDeltaPct).toBeCloseTo(2, 6)
    expect(report.comparison.profitDeltaPct).toBeCloseTo(25 / 35, 6)

    const trendZero = report.trend.find((p) => p.bucket === '00:00')
    expect(trendZero).toMatchObject({
      revenueCents: 100,
      costedRevenueCents: 60,
      costCents: 20,
      profitCents: 40,
      gatewayCostCents: gatewayCny,
    })
    expect(report.trend.length).toBeGreaterThan(0)

    const sqlText = executeMock.mock.calls.map(([arg]) => JSON.stringify(arg)).join('\n')
    expect(sqlText).toContain('ai-service.llm_gateway')
    expect(sqlText).toContain('zhihui_value_transactions')
    expect(sqlText).toContain("request_type not like 'media_%'")
    expect(sqlText).toContain('refunded = false')
    expect(sqlText).toContain('is_system_admin = true')
    expect(sqlText).toContain('role_id, 0) >= 1')
    expect(sqlText).toContain('^(e2e|test_e2e|zz-e2e|vshot|rt-local-bench)')
    expect(sqlText).toContain("not like '%revoke%'")
    expect(sqlText).toContain('llm_zero_usage_calls')
    expect(sqlText).toContain('gateway_zero_usage_calls')
    expect(sqlText).toContain('zero_usage_calls')
    expect(sqlText).toContain('total_tokens')
    expect(sqlText).toContain('coalesce(l.total_tokens, 0) = 0')
    // 内部算力只计上游 llm_call_logs 与媒体成本，不把同源消费端成本记录重复加一遍
    expect(sqlText).not.toContain('internal_consumer')
    // 未传 limit 时不再注入 limit 截断,全量返回所有模型行
    expect(sqlText).not.toContain('limit 40')
  })

  it('近 1 小时窗口按分钟出利润序列,并单列退款与部分缺成本', async () => {
    executeMock
      .mockResolvedValueOnce([
        {
          relay_calls: 3,
          relay_costed_calls: 2,
          relay_revenue_calls: 3,
          relay_revenue_costed_calls: 2,
          relay_revenue_cents: '100',
          relay_costed_revenue_cents: '80',
          relay_cost_cents: '20',
          gateway_calls: 1,
          gateway_costed_calls: 0,
          gateway_cost_cents: '0',
          media_calls: 0,
          media_costed_calls: 0,
          media_revenue_calls: 0,
          media_revenue_costed_calls: 0,
          media_revenue_cents: '0',
          media_costed_revenue_cents: '0',
          media_cost_cents: '0',
          consumer_rev_calls: 0,
          consumer_revenue_cents: '0',
          consumer_cost_calls: 0,
          consumer_costed_calls: 0,
          consumer_cost_cents: '0',
          refunded_calls: 1,
          refunded_revenue_cents: '35',
          refunded_cost_cents: '12',
        },
      ])
      .mockResolvedValueOnce([
        {
          source: 'relay',
          model: 'partial-model',
          calls: 3,
          costed_calls: 2,
          revenue_cents: '100',
          costed_revenue_cents: '80',
          cost_cents: '20',
          avg_multiplier: '1.1',
          multiplier_calls: 3,
        },
        {
          source: 'gateway',
          model: 'self-host',
          calls: 1,
          costed_calls: 0,
          revenue_cents: '0',
          costed_revenue_cents: '0',
          cost_cents: '0',
        },
      ])
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([
        {
          bucket: '20:00',
          calls: 2,
          revenue_cents: '60',
          costed_revenue_cents: '50',
          cost_cents: '15',
        },
      ])
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([])

    const report = await getLiveProfitReport({
      window: '1h',
      until: new Date('2026-12-22T12:00:30.000Z'),
    })
    expect(report.window).toBe('1h')
    expect(report.trend).toHaveLength(60)
    expect(report.trend[0]?.bucket).toMatch(/^\d{2}:\d{2}$/)
    expect(report.summary).toMatchObject({
      calls: 3,
      costedCalls: 2,
      unknownCostCalls: 1,
      refundedCalls: 1,
      refundedRevenueCents: 35,
      refundedCostCents: 12,
      revenueCostCoverage: 0.8,
      costCoverage: 2 / 3,
    })
    expect(report.rowsTotal).toBe(2)
    expect(report.realtimeTrend).toHaveLength(30)
    const last = report.realtimeTrend[report.realtimeTrend.length - 1]
    expect(last).toMatchObject({
      bucket: '20:00',
      calls: 2,
      revenueCents: 60,
      costCents: 15,
      profitCents: 35,
    })
    const sqlText = executeMock.mock.calls.map(([arg]) => JSON.stringify(arg)).join('\n')
    expect(sqlText).toContain('refunded = false')
    expect(sqlText).not.toContain('limit 40')
  })

  it('非法窗口回落到今日,空数据时汇总全为 0', async () => {
    executeMock
      .mockResolvedValueOnce([{}])
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([{}])
      .mockResolvedValueOnce([{}])
    const report = await getLiveProfitReport({
      window: 'bad' as never,
    })
    expect(report.window).toBe('today')
    expect(report.summary.calls).toBe(0)
    expect(report.summary.profitCents).toBe(0)
    expect(report.summary.revenueCostCoverage).toBe(0)
    expect(report.internalCompute).toEqual({
      calls: 0,
      costedCalls: 0,
      unknownCostCalls: 0,
      zeroUsageCalls: 0,
      costCents: 0,
      llmCalls: 0,
      llmCostCents: 0,
      gatewayCalls: 0,
      gatewayCostCents: 0,
      mediaCalls: 0,
      mediaCostCents: 0,
    })
    expect(report.rows).toEqual([])
    expect(report.trend.length).toBeGreaterThan(0)
    expect(report.comparison.revenueDeltaPct).toBeNull()
    expect(report.comparison.profitDeltaCents).toBe(0)
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
