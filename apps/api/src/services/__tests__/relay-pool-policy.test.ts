// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * relay-pool-policy 的积分紧迫旋钮(`preferLowCredit`,2026-10-31 立)判据钉死。
 *
 * 纯函数直测 `__test__` 之外的公开导出(orderDeterministic / creditOfRow /
 * readRelayPoolPolicy / DEFAULT_RELAY_POOL_POLICY),零反弹、零时钟、零网络。
 * 这里不复制任何判据常量(§22c),全部取自被测算子本身。
 */
import { describe, expect, it } from 'vitest'

import {
  DEFAULT_RELAY_POOL_POLICY,
  creditOfRow,
  orderCheap,
  orderDeterministic,
  orderDrain,
  orderFast,
  orderFit,
  orderSmart,
  orderUsage,
  paceOf,
  readRelayPoolPolicy,
  selectPoolOrdered,
  type PoolCandidateRow,
  type RelayPoolPolicy,
} from '../relay-pool-policy.js'

/** 固定时钟:排序只依赖行字段,注入固定 nowMs 使 idleBonus 可复现。 */
const NOW = 1_700_000_000_000

function row(over: Partial<PoolCandidateRow> & { id: string }): PoolCandidateRow {
  return {
    providerCode: 'workbuddy',
    priority: 0,
    weight: 1,
    lastUsedAt: null,
    tokenExpiresAt: null,
    ...over,
  }
}

function lowCreditPolicy(): RelayPoolPolicy {
  return { ...DEFAULT_RELAY_POOL_POLICY, preferLowCredit: true }
}

describe('orderDeterministic + preferLowCredit', () => {
  it('同优先级内积分更低的号排前(低分号先消耗)', () => {
    const high = row({ id: 'high', extraMetadata: { creditRemaining: 100 } })
    const low = row({ id: 'low', extraMetadata: { creditRemaining: 3 } })
    const ordered = orderDeterministic([high, low], NOW, lowCreditPolicy()).map((r) => r.id)
    expect(ordered).toEqual(['low', 'high'])
  })

  it('读不到积分的号排在已知低积分之后(不偏爱也不饿死,§0.3)', () => {
    const known = row({ id: 'known', extraMetadata: { creditRemaining: 5 } })
    const unknown = row({ id: 'unknown' }) // 无 extraMetadata ⇒ creditOfRow 返回 null
    expect(creditOfRow(unknown)).toBeNull()
    const ordered = orderDeterministic([unknown, known], NOW, lowCreditPolicy()).map((r) => r.id)
    expect(ordered).toEqual(['known', 'unknown'])
  })

  it('关闭 preferLowCredit(默认)时积分不参与排序,还原既有序', () => {
    const a = row({ id: 'a', weight: 2, extraMetadata: { creditRemaining: 100 } })
    const b = row({ id: 'b', weight: 5, extraMetadata: { creditRemaining: 1 } })
    expect(DEFAULT_RELAY_POOL_POLICY.preferLowCredit).toBe(false)
    // 默认序 = 有效权重 desc ⇒ b(weight 5)先于 a(weight 2),与积分无关。
    const ordered = orderDeterministic([a, b], NOW, DEFAULT_RELAY_POOL_POLICY).map((r) => r.id)
    expect(ordered).toEqual(['b', 'a'])
  })

  it('priority 优先于积分:数字更大的优先级即便积分更低也排后', () => {
    const p0 = row({ id: 'p0', priority: 0, extraMetadata: { creditRemaining: 100 } })
    const p1 = row({ id: 'p1', priority: 1, extraMetadata: { creditRemaining: 1 } })
    const ordered = orderDeterministic([p1, p0], NOW, lowCreditPolicy()).map((r) => r.id)
    expect(ordered).toEqual(['p0', 'p1'])
  })
})

describe('readRelayPoolPolicy + preferLowCredit env', () => {
  it('env true 生效', () => {
    expect(readRelayPoolPolicy({ IHUI_RELAY_POOL_PREFER_LOW_CREDIT: 'true' }).preferLowCredit).toBe(
      true,
    )
    expect(readRelayPoolPolicy({ IHUI_RELAY_POOL_PREFER_LOW_CREDIT: '1' }).preferLowCredit).toBe(
      true,
    )
  })

  it('非法值回落默认 false', () => {
    expect(
      readRelayPoolPolicy({ IHUI_RELAY_POOL_PREFER_LOW_CREDIT: 'maybe' }).preferLowCredit,
    ).toBe(false)
  })

  it('缺省不设键时默认 false(零行为变化)', () => {
    expect(readRelayPoolPolicy({}).preferLowCredit).toBe(false)
  })
})

describe('扩展策略 smart / usage / cheap / fast / fit / drain（2026-12-20 对标 Magpie）', () => {
  const HOUR = 3_600_000
  const policy = (strategy: RelayPoolPolicy['strategy']): RelayPoolPolicy => ({
    ...DEFAULT_RELAY_POOL_POLICY,
    strategy,
  })

  it('smart：有额度且最快续期优先；额度耗尽排最后；未知续期排已知之后', () => {
    const a = row({ id: 'a', extraMetadata: { quotaRemaining: 5, quotaResetAt: NOW + 10 * HOUR } })
    const b = row({ id: 'b', extraMetadata: { quotaRemaining: 5, quotaResetAt: NOW + 2 * HOUR } })
    const c = row({ id: 'c', extraMetadata: { quotaRemaining: 0, quotaResetAt: NOW + HOUR } })
    const d = row({ id: 'd', extraMetadata: { quotaRemaining: 5 } })
    const ordered = orderSmart([a, b, c, d], NOW, policy('smart')).map((r) => r.id)
    expect(ordered).toEqual(['b', 'a', 'd', 'c'])
  })

  it('usage：用量最少优先；未知视作未使用排前；同用量按最久未用', () => {
    const a = row({ id: 'a', extraMetadata: { tokensUsed: 100 } })
    const b = row({ id: 'b', extraMetadata: { tokensUsed: 20 } })
    const c = row({ id: 'c' })
    const ordered = orderUsage([a, b, c], NOW, policy('usage')).map((r) => r.id)
    expect(ordered).toEqual(['c', 'b', 'a'])
  })

  it('cheap：单价/成本最低优先；未知排最后', () => {
    const a = row({ id: 'a', extraMetadata: { costPerMillion: 10 } })
    const b = row({ id: 'b', extraMetadata: { cost_per_million: 2 } })
    const c = row({ id: 'c' })
    const ordered = orderCheap([a, b, c], NOW, policy('cheap')).map((r) => r.id)
    expect(ordered).toEqual(['b', 'a', 'c'])
  })

  it('fast：延迟最低优先；未知排最后', () => {
    const a = row({ id: 'a', extraMetadata: { latencyMs: 900 } })
    const b = row({ id: 'b', extraMetadata: { ttft_ms: 200 } })
    const c = row({ id: 'c' })
    const ordered = orderFast([a, b, c], NOW, policy('fast')).map((r) => r.id)
    expect(ordered).toEqual(['b', 'a', 'c'])
  })

  it('fit：能装下请求的窗口最小优先，未知其次，装不下的排最后', () => {
    const a = row({ id: 'a', extraMetadata: { contextWindow: 200000 } })
    const b = row({ id: 'b', extraMetadata: { contextWindow: 32000 } })
    const c = row({ id: 'c' })
    expect(orderFit([a, b, c], NOW, policy('fit'), 10000).map((r) => r.id)).toEqual(['b', 'a', 'c'])
    expect(orderFit([a, b, c], NOW, policy('fit'), 100000).map((r) => r.id)).toEqual(['a', 'c', 'b'])
    expect(orderFit([a, b, c], NOW, policy('fit')).map((r) => r.id)).toEqual(['b', 'a', 'c'])
  })

  it('drain：额度/重置小时（pace）最高优先，耗尽排最后', () => {
    const a = row({ id: 'a', extraMetadata: { quotaRemaining: 100, quotaLimit: 1000, quotaResetAt: NOW + 10 * HOUR } })
    const b = row({ id: 'b', extraMetadata: { quotaRemaining: 100, quotaLimit: 1000, quotaResetAt: NOW + 2 * HOUR } })
    const c = row({ id: 'c', extraMetadata: { quotaRemaining: 0, quotaLimit: 1000, quotaResetAt: NOW + HOUR } })
    expect(paceOf(a, NOW)).toBeCloseTo(0.01, 5)
    expect(paceOf(b, NOW)).toBeCloseTo(0.05, 5)
    expect(orderDrain([a, b, c], NOW, policy('drain')).map((r) => r.id)).toEqual(['b', 'a', 'c'])
  })

  it('strategy env 接受新档与别名（cheapest/speed/small_context/pace-drain），未知仍回落 deterministic', () => {
    expect(readRelayPoolPolicy({ IHUI_RELAY_POOL_STRATEGY: 'smart' }).strategy).toBe('smart')
    expect(readRelayPoolPolicy({ IHUI_RELAY_POOL_STRATEGY: 'usage' }).strategy).toBe('usage')
    expect(readRelayPoolPolicy({ IHUI_RELAY_POOL_STRATEGY: 'cheap' }).strategy).toBe('cheap')
    expect(readRelayPoolPolicy({ IHUI_RELAY_POOL_STRATEGY: 'cheapest' }).strategy).toBe('cheap')
    expect(readRelayPoolPolicy({ IHUI_RELAY_POOL_STRATEGY: 'fast' }).strategy).toBe('fast')
    expect(readRelayPoolPolicy({ IHUI_RELAY_POOL_STRATEGY: 'speed' }).strategy).toBe('fast')
    expect(readRelayPoolPolicy({ IHUI_RELAY_POOL_STRATEGY: 'fit' }).strategy).toBe('fit')
    expect(readRelayPoolPolicy({ IHUI_RELAY_POOL_STRATEGY: 'small_context' }).strategy).toBe('fit')
    expect(readRelayPoolPolicy({ IHUI_RELAY_POOL_STRATEGY: 'drain' }).strategy).toBe('drain')
    expect(readRelayPoolPolicy({ IHUI_RELAY_POOL_STRATEGY: 'pace-drain' }).strategy).toBe('drain')
    expect(readRelayPoolPolicy({ IHUI_RELAY_POOL_STRATEGY: 'bogus' }).strategy).toBe('deterministic')
  })

  it('selectPoolOrdered 按策略分发并保留全量候选', () => {
    const a = row({ id: 'a', extraMetadata: { costPerMillion: 9, latencyMs: 800 } })
    const b = row({ id: 'b', extraMetadata: { costPerMillion: 2, latencyMs: 100 } })
    const cheap = selectPoolOrdered([a, b], { policy: policy('cheap'), nowMs: NOW })
    expect(cheap.rows.map((r) => r.id)).toEqual(['b', 'a'])
    expect(cheap.strategy).toBe('cheap')
    const fast = selectPoolOrdered([a, b], { policy: policy('fast'), nowMs: NOW })
    expect(fast.rows.map((r) => r.id)).toEqual(['b', 'a'])
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
