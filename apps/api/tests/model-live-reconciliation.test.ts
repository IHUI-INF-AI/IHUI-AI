import { describe, expect, it } from 'vitest'
import { buildLiveReconciliation } from '../src/services/model-live-reconciliation.js'

type ReconInput = Parameters<typeof buildLiveReconciliation>[0]

function baseInput(): ReconInput {
  const profit = {
    summary: {
      calls: 3,
      costedCalls: 2,
      unknownCostCalls: 1,
      costCents: 10,
      gatewayCostCents: 5,
    },
    internalCompute: {
      calls: 4,
      costedCalls: 3,
      unknownCostCalls: 1,
      costCents: 20,
      llmCostCents: 10,
      gatewayCostCents: 5,
      mediaCostCents: 5,
    },
  } as unknown as ReconInput['profit']
  const allTraffic = {
    summary: {
      calls: 7,
      successCalls: 5,
      errors: 2,
      externalCalls: 3,
      internalCalls: 4,
      ratedCalls: 6,
      testCalls: 1,
      ratedErrors: 1,
      testErrors: 1,
      tokens: 100,
      external: { calls: 3, tokens: 60 },
      internal: { calls: 4, tokens: 40 },
    },
  } as unknown as ReconInput['allTraffic']
  return {
    generatedAt: '2026-12-26T12:00:00.000Z',
    profit,
    allTraffic,
  }
}

describe('buildLiveReconciliation 实时监控数据对账', () => {
  it('口径恒等式全部一致时返回 ok=true 且无异常', () => {
    const result = buildLiveReconciliation(baseInput())
    expect(result.ok).toBe(true)
    expect(result.anomalies).toEqual([])
    expect(result.checks).toHaveLength(10)
    expect(result.checks.every((c) => c.ok)).toBe(true)
    expect(result.checkedAt).toBe('2026-12-26T12:00:00.000Z')
  })

  it('全量拆分、评级样本或成本恒等式不成立时点名异常', () => {
    const input = baseInput()
    const summary = (input.allTraffic as unknown as { summary: Record<string, unknown> }).summary
    summary.externalCalls = 2
    const internal = (
      input.profit as unknown as { internalCompute: Record<string, unknown> }
    ).internalCompute
    internal.costCents = 99

    const result = buildLiveReconciliation(input)
    expect(result.ok).toBe(false)
    expect(result.anomalies.map((a) => a.split('（')[0])).toEqual(
      expect.arrayContaining(['对外调用字段一致', '内部自用成本 = 模型 + 网关 + 媒体']),
    )
    expect(result.checks.find((c) => c.key === 'scope_external')?.ok).toBe(false)
    expect(result.checks.find((c) => c.key === 'internal_cost_parts')?.ok).toBe(false)
  })

  it('评级样本 + 测试探测必须等于全量调用（测试剔除口径仍可对账）', () => {
    const input = baseInput()
    const summary = (input.allTraffic as unknown as { summary: Record<string, unknown> }).summary
    summary.ratedCalls = 5
    const result = buildLiveReconciliation(input)
    expect(result.ok).toBe(false)
    expect(result.checks.find((c) => c.key === 'rated_split')?.ok).toBe(false)
    expect(result.anomalies.some((a) => a.includes('评级样本 + 测试探测 = 全量调用'))).toBe(true)
  })
})