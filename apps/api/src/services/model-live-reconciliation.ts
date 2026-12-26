// © 2026 IHUI AI (智汇AI) · 版权所有: 李春川 (Li Chunchuan) · https://aizhs.top
// [IHUI-AI-PROVENANCE]

/**
 * 模型成本利润实时监控·数据对账（随每次实时接口计算，页面轮询即持续对账）。
 * 只校验口径内的恒等关系，不额外扫表；任一恒等式不成立即记为异常并由接口记录日志。
 */
import type { LiveConnectivityReport } from './ai-model-telemetry-v2.js'
import type { LiveProfitReport } from './model-pricing-admin.js'

export interface LiveReconciliationCheck {
  key: string
  label: string
  ok: boolean
  expected: number
  actual: number
  diff: number
}

export interface LiveReconciliation {
  ok: boolean
  checkedAt: string
  checks: LiveReconciliationCheck[]
  anomalies: string[]
}

function sameNumber(a: number, b: number, tolerance = 0.01): boolean {
  return Math.abs(a - b) <= tolerance
}

export function buildLiveReconciliation(input: {
  generatedAt: string
  profit: Pick<LiveProfitReport, 'summary' | 'internalCompute'>
  allTraffic: Pick<LiveConnectivityReport, 'summary'>
}): LiveReconciliation {
  const { profit, allTraffic } = input
  const s = profit.summary
  const internal = profit.internalCompute
  const all = allTraffic.summary
  const checks: LiveReconciliationCheck[] = []
  const push = (
    key: string,
    label: string,
    expected: number,
    actual: number,
    tolerance = 0.01,
  ) => {
    const ok = sameNumber(expected, actual, tolerance)
    checks.push({
      key,
      label,
      ok,
      expected: Number(expected.toFixed(6)),
      actual: Number(actual.toFixed(6)),
      diff: Number((actual - expected).toFixed(6)),
    })
  }

  push('calls_split', '全量调用 = 对外 + 内部', all.calls, all.external.calls + all.internal.calls, 0)
  push(
    'calls_outcome',
    '全量调用 = 成功 + 失败',
    all.calls,
    all.successCalls + all.errors,
    0,
  )
  push(
    'tokens_split',
    '全量 Token = 对外 + 内部',
    all.tokens,
    all.external.tokens + all.internal.tokens,
    0,
  )
  push('scope_external', '对外调用字段一致', all.externalCalls, all.external.calls, 0)
  push('scope_internal', '内部调用字段一致', all.internalCalls, all.internal.calls, 0)
  push(
    'rated_split',
    '评级样本 + 测试探测 = 全量调用',
    all.calls,
    all.ratedCalls + all.testCalls,
    0,
  )
  push(
    'rated_error_split',
    '评级失败 + 测试失败 = 全量失败',
    all.errors,
    all.ratedErrors + all.testErrors,
    0,
  )
  push(
    'internal_cost_parts',
    '内部自用成本 = 模型 + 网关 + 媒体',
    internal.costCents,
    internal.llmCostCents + internal.gatewayCostCents + internal.mediaCostCents,
  )
  push(
    'internal_cost_coverage',
    '内部成功调用 = 已核价 + 未核价',
    internal.calls,
    internal.costedCalls + internal.unknownCostCalls,
    0,
  )
  push(
    'external_cost_coverage',
    '对外调用 = 已核价 + 未核价',
    s.calls,
    s.costedCalls + s.unknownCostCalls,
    0,
  )

  const anomalies = checks
    .filter((c) => !c.ok)
    .map((c) => `${c.label}（期望 ${c.expected}，实际 ${c.actual}，差异 ${c.diff}）`)
  return {
    ok: anomalies.length === 0,
    checkedAt: input.generatedAt,
    checks,
    anomalies,
  }
}