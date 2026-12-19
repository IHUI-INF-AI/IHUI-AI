// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * AI 模拟盘策略与模拟行情纯函数（不依赖数据库/网络，便于单测与回放）。
 * 所有行情均为确定性模拟，不代表真实交易所报价。
 */
export const PAPER_INITIAL_CAPITAL_CENTS = 10_000_000
export const PAPER_FEE_BPS = 10
export const PAPER_MIN_HISTORY = 7
export const PAPER_POSITION_RATIO = 0.2
export const PAPER_STOP_LOSS_PCT = -0.05
export const PAPER_TAKE_PROFIT_PCT = 0.08
export const PAPER_BASE_PRICE_CENTS = 6_500_000
export const PAPER_PRICE_SOURCE = 'simulated'

export type PaperSignal = 'buy' | 'sell' | 'hold'

export interface PaperDecision {
  signal: PaperSignal
  reason: string
}

function hashSeed(input: string): number {
  let hash = 2166136261
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i)
    hash = Math.imul(hash, 16777619)
  }
  return hash >>> 0
}

export function nextSimulatedPriceCents(
  previousPriceCents: number,
  tickIndex: number,
  userId: string,
): number {
  const seed = hashSeed(`${userId}:${tickIndex}`)
  const unit = (seed % 100_000) / 100_000
  const wave = Math.sin((tickIndex + (seed % 17)) / 5) * 0.0025
  const delta = (unit - 0.5) * 0.016 + wave
  const previous = previousPriceCents > 0 ? previousPriceCents : PAPER_BASE_PRICE_CENTS
  return Math.max(100, Math.round(previous * (1 + delta)))
}

function movingAverage(history: readonly number[], length: number): number | null {
  if (history.length < length) return null
  const slice = history.slice(-length)
  return slice.reduce((sum, value) => sum + value, 0) / length
}

export function decidePaperTrade(input: {
  history: readonly number[]
  priceCents: number
  cashCents: number
  positionQtySats: number
  avgCostCents: number
}): PaperDecision {
  const { history, priceCents, cashCents, positionQtySats, avgCostCents } = input
  if (history.length < PAPER_MIN_HISTORY) {
    return { signal: 'hold', reason: '行情样本积累中，暂时观望' }
  }
  const shortMa = movingAverage(history, 3)
  const longMa = movingAverage(history, 7)
  if (shortMa === null || longMa === null || longMa <= 0) {
    return { signal: 'hold', reason: '均线数据不足，暂时观望' }
  }
  if (positionQtySats <= 0) {
    if (shortMa > longMa * 1.001 && cashCents >= 100) {
      return { signal: 'buy', reason: '短期均线上穿长期均线，AI 模拟买入 20% 仓位' }
    }
    return { signal: 'hold', reason: '均线未形成买入信号，继续观望' }
  }
  const pnlPct = avgCostCents > 0 ? (priceCents - avgCostCents) / avgCostCents : 0
  if (shortMa < longMa * 0.999) {
    return { signal: 'sell', reason: '短期均线下穿长期均线，AI 模拟清仓' }
  }
  if (pnlPct <= PAPER_STOP_LOSS_PCT) {
    return { signal: 'sell', reason: '触发模拟止损线（-5%），AI 模拟清仓' }
  }
  if (pnlPct >= PAPER_TAKE_PROFIT_PCT) {
    return { signal: 'sell', reason: '触发模拟止盈线（+8%），AI 模拟清仓' }
  }
  return { signal: 'hold', reason: '持仓中，均线与止盈止损均未触发' }
}

export function paperEquityCents(
  account: { cashCents: number; positionQtySats: number },
  priceCents: number,
): number {
  const positionValue = Math.round((account.positionQtySats / 1e8) * priceCents)
  return account.cashCents + positionValue
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
