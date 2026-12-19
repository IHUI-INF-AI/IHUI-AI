/**
 * AI 模拟盘策略与模拟行情纯函数（不依赖数据库/网络，便于单测与回放）。
 *
 * 策略从“纯随机游走 + 双均线”升级为多智能体判断所需的可解释规则：
 * 短期均线（5 根 1 分钟 K）与长期均线（20 根）判断趋势，强弱指标过滤追高，
 * 5 根动量确认买点；持仓后按固定止损、固定止盈、移动止盈和均线破位离场。
 * 行情由 paper-trading-market 拉取真实公共行情；本文件只保留离线兜底用的模拟价格。
 */
export const PAPER_INITIAL_CAPITAL_CENTS = 10_000_000
export const PAPER_FEE_BPS = 10
export const PAPER_SHORT_MA = 5
export const PAPER_LONG_MA = 20
export const PAPER_MIN_HISTORY = PAPER_LONG_MA
export const PAPER_POSITION_RATIO = 0.2
export const PAPER_STOP_LOSS_PCT = -0.02
export const PAPER_TAKE_PROFIT_PCT = 0.035
export const PAPER_TRAILING_STOP_PCT = -0.015
export const PAPER_TREND_THRESHOLD = 0.0002
export const PAPER_BASE_PRICE_CENTS = 6_500_000
export const PAPER_PRICE_SOURCE = 'binance_public'
export const PAPER_MAX_QTY_SATS = 2_000_000_000

export type PaperSignal = 'buy' | 'sell' | 'hold'
export type PaperPriceSource = 'binance_public' | 'gate_public' | 'simulated'

export interface PaperDecision {
  signal: PaperSignal
  reason: string
}

export interface PaperCandle {
  time: number
  closeCents: number
}

export interface PaperReplayOrder {
  side: 'buy' | 'sell'
  qtySats: number
  priceCents: number
  amountCents: number
  feeCents: number
  pnlCents: number
  signal: PaperSignal
  reason: string
  priceSource: PaperPriceSource
  createdAt: Date
}

export interface PaperReplayRun {
  priceCents: number
  signal: PaperSignal
  reason: string
  equityCents: number
  cashCents: number
  positionQtySats: number
  auto: boolean
  priceSource: PaperPriceSource
  createdAt: Date
}

export interface PaperReplayResult {
  initialCapitalCents: number
  cashCents: number
  positionQtySats: number
  avgCostCents: number
  realizedPnlCents: number
  feeCents: number
  runCount: number
  lastRunAt: Date
  lastPriceCents: number
  lastSignal: PaperSignal
  lastSignalReason: string
  priceHistory: number[]
  orders: PaperReplayOrder[]
  runs: PaperReplayRun[]
}

function hashSeed(input: string): number {
  let hash = 2166136261
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i)
    hash = Math.imul(hash, 16777619)
  }
  return hash >>> 0
}

/** 离线兜底模拟价：公共行情网络不可用时仍能展示走势，UI 会明确标注“离线模拟行情”。 */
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

/** 14 周期相对强弱指标；样本不足时返回中性值 50，不制造虚假的超买超卖。 */
export function paperRsi(history: readonly number[], period = 14): number {
  if (history.length < period + 1) return 50
  let gains = 0
  let losses = 0
  const start = history.length - period
  for (let i = start; i < history.length; i += 1) {
    const delta = history[i]! - history[i - 1]!
    if (delta >= 0) gains += delta
    else losses -= delta
  }
  if (losses === 0) return gains === 0 ? 50 : 100
  const rs = gains / losses
  return 100 - 100 / (1 + rs)
}

export function decidePaperTrade(input: {
  history: readonly number[]
  priceCents: number
  cashCents: number
  positionQtySats: number
  avgCostCents: number
  peakPriceCents?: number
}): PaperDecision {
  const { history, priceCents, cashCents, positionQtySats, avgCostCents } = input
  if (history.length < PAPER_MIN_HISTORY) {
    return {
      signal: 'hold',
      reason: `行情样本不足（${history.length}/${PAPER_MIN_HISTORY}），暂时观望`,
    }
  }
  const shortMa = movingAverage(history, PAPER_SHORT_MA)
  const longMa = movingAverage(history, PAPER_LONG_MA)
  if (shortMa === null || longMa === null || longMa <= 0) {
    return { signal: 'hold', reason: '均线数据不足，暂时观望' }
  }

  if (positionQtySats <= 0) {
    const rsi = paperRsi(history)
    const momentum5 =
      history.length >= 6 && history[history.length - 6]! > 0
        ? priceCents / history[history.length - 6]! - 1
        : 0
    if (shortMa > longMa * (1 + PAPER_TREND_THRESHOLD)) {
      if (rsi >= 72) {
        return { signal: 'hold', reason: `短均线领先但强弱指标 ${Math.round(rsi)} 偏高，等待回调` }
      }
      if (momentum5 <= 0.0003) {
        return { signal: 'hold', reason: '短均线领先但 5 分钟动量不足，继续观察' }
      }
      if (cashCents >= 100) {
        return {
          signal: 'buy',
          reason: `短均线站上长均线，强弱指标 ${Math.round(rsi)}，动量转强，AI 模拟买入 20% 仓位`,
        }
      }
      return { signal: 'hold', reason: '买入信号已出现，但可用模拟资金不足' }
    }
    return { signal: 'hold', reason: '短均线尚未站稳长均线，继续观望' }
  }

  const pnlPct = avgCostCents > 0 ? (priceCents - avgCostCents) / avgCostCents : 0
  const peakPriceCents = Math.max(input.peakPriceCents ?? 0, avgCostCents)
  if (pnlPct <= PAPER_STOP_LOSS_PCT) {
    return {
      signal: 'sell',
      reason: `触发 ${(PAPER_STOP_LOSS_PCT * 100).toFixed(0)}% 止损线，AI 模拟清仓`,
    }
  }
  if (pnlPct >= PAPER_TAKE_PROFIT_PCT) {
    return {
      signal: 'sell',
      reason: `触发 +${(PAPER_TAKE_PROFIT_PCT * 100).toFixed(1)}% 止盈线，AI 模拟清仓`,
    }
  }
  if (
    peakPriceCents > avgCostCents &&
    peakPriceCents > 0 &&
    (priceCents - peakPriceCents) / peakPriceCents <= PAPER_TRAILING_STOP_PCT
  ) {
    return { signal: 'sell', reason: '盈利后回撤触发移动止盈，AI 模拟清仓' }
  }
  if (shortMa < longMa * (1 - PAPER_TREND_THRESHOLD)) {
    return { signal: 'sell', reason: '短均线下穿长均线，趋势转弱，AI 模拟清仓' }
  }
  return {
    signal: 'hold',
    reason: `持仓中，浮动盈亏 ${(pnlPct * 100).toFixed(2)}%，止盈止损均未触发`,
  }
}

export function paperEquityCents(
  account: { cashCents: number; positionQtySats: number },
  priceCents: number,
): number {
  const positionValue = Math.round((account.positionQtySats / 1e8) * priceCents)
  return account.cashCents + positionValue
}

/**
 * 用一段真实历史 K 线回放策略，生成开通/重置时的模拟持仓与成交记录。
 * 所有回放成交都带“回放｜”前缀，界面会明确标成历史回放，不冒充实时成交。
 */
export function replayPaperStrategy(input: {
  candles: readonly PaperCandle[]
  priceSource: PaperPriceSource
  initialCapitalCents?: number
}): PaperReplayResult | null {
  const { candles, priceSource } = input
  if (candles.length < PAPER_LONG_MA + 1) return null
  const initialCapitalCents = input.initialCapitalCents ?? PAPER_INITIAL_CAPITAL_CENTS
  let cashCents = initialCapitalCents
  let positionQtySats = 0
  let avgCostCents = 0
  let peakPriceCents = 0
  let realizedPnlCents = 0
  let feeCents = 0
  const history: number[] = []
  const orders: PaperReplayOrder[] = []
  const runs: PaperReplayRun[] = []

  for (const candle of candles) {
    const priceCents = Math.round(candle.closeCents)
    if (!Number.isFinite(priceCents) || priceCents <= 0) continue
    history.push(priceCents)
    if (history.length > 60) history.shift()
    if (history.length < PAPER_MIN_HISTORY) continue

    const decision = decidePaperTrade({
      history,
      priceCents,
      cashCents,
      positionQtySats,
      avgCostCents,
      peakPriceCents,
    })
    let order: PaperReplayOrder | null = null

    if (decision.signal === 'buy' && positionQtySats === 0) {
      const spendTarget = Math.floor(cashCents * PAPER_POSITION_RATIO)
      const qtySats = Math.min(Math.floor((spendTarget / priceCents) * 1e8), PAPER_MAX_QTY_SATS)
      if (qtySats > 0) {
        const amountCents = Math.round((qtySats / 1e8) * priceCents)
        const tradeFee = Math.floor((amountCents * PAPER_FEE_BPS) / 10_000)
        const totalCost = amountCents + tradeFee
        if (totalCost <= cashCents) {
          positionQtySats = qtySats
          avgCostCents = priceCents
          peakPriceCents = priceCents
          cashCents -= totalCost
          feeCents += tradeFee
          order = {
            side: 'buy',
            qtySats,
            priceCents,
            amountCents,
            feeCents: tradeFee,
            pnlCents: 0,
            signal: 'buy',
            reason: `回放｜${decision.reason}`,
            priceSource,
            createdAt: new Date(candle.time),
          }
          orders.push(order)
        }
      }
    } else if (decision.signal === 'sell' && positionQtySats > 0) {
      const qtySats = positionQtySats
      const grossCents = Math.round((qtySats / 1e8) * priceCents)
      const tradeFee = Math.floor((grossCents * PAPER_FEE_BPS) / 10_000)
      const proceeds = grossCents - tradeFee
      const costBasis = Math.round((qtySats / 1e8) * avgCostCents)
      const pnlCents = proceeds - costBasis
      cashCents += proceeds
      realizedPnlCents += pnlCents
      feeCents += tradeFee
      positionQtySats = 0
      avgCostCents = 0
      peakPriceCents = 0
      order = {
        side: 'sell',
        qtySats,
        priceCents,
        amountCents: grossCents,
        feeCents: tradeFee,
        pnlCents,
        signal: 'sell',
        reason: `回放｜${decision.reason}`,
        priceSource,
        createdAt: new Date(candle.time),
      }
      orders.push(order)
    } else if (positionQtySats > 0) {
      peakPriceCents = Math.max(peakPriceCents, priceCents)
    }

    runs.push({
      priceCents,
      signal: order ? order.side : 'hold',
      reason: order ? order.reason : `回放｜${decision.reason}`,
      equityCents: paperEquityCents({ cashCents, positionQtySats }, priceCents),
      cashCents,
      positionQtySats,
      auto: false,
      priceSource,
      createdAt: new Date(candle.time),
    })
  }

  const lastRun = runs[runs.length - 1]
  if (!lastRun) return null
  return {
    initialCapitalCents,
    cashCents,
    positionQtySats,
    avgCostCents,
    realizedPnlCents,
    feeCents,
    runCount: runs.length,
    lastRunAt: lastRun.createdAt,
    lastPriceCents: lastRun.priceCents,
    lastSignal: lastRun.signal,
    lastSignalReason: lastRun.reason.replace(/^回放｜/, ''),
    priceHistory: candles
      .slice(-60)
      .map((c) => Math.round(c.closeCents))
      .filter((c) => c > 0),
    orders,
    runs,
  }
}

/** 公共行情不可用时的离线回放素材：生成 60 根确定性模拟 K 线，仍可完整演示策略流程。 */
export function buildFallbackPaperCandles(userId: string, now: Date, count = 60): PaperCandle[] {
  const candles: PaperCandle[] = []
  let price = PAPER_BASE_PRICE_CENTS
  for (let i = 1; i <= count; i += 1) {
    price = nextSimulatedPriceCents(price, i, userId)
    candles.push({
      time: now.getTime() - (count - i) * 60_000,
      closeCents: price,
    })
  }
  return candles
}
