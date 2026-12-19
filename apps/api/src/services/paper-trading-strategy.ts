// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * AI 模拟盘量化策略与回放纯函数（不依赖数据库/网络，便于单测与回放）。
 *
 * 主策略参考开源社区常用的趋势动量结构：
 * 快慢指数趋势线（12 / 26 周期）金叉入场，强弱指标（14 周期）过滤追高，
 * 平均真实波幅（14 周期）负责动态止损、止盈和移动止盈。
 * 历史行情由 paper-trading-market 拉取只读公共 K 线；本文件只保留离线兜底模拟行情。
 */
export const PAPER_INITIAL_CAPITAL_CENTS = 10_000_000
export const PAPER_FEE_BPS = 10
export const PAPER_EMA_FAST = 12
export const PAPER_EMA_SLOW = 26
export const PAPER_RSI_PERIOD = 14
export const PAPER_ATR_PERIOD = 14
export const PAPER_RSI_BUY_MAX = 70
export const PAPER_RSI_SELL_MIN = 80
export const PAPER_ATR_STOP_MULT = 2.5
export const PAPER_ATR_TAKE_MULT = 4
export const PAPER_ATR_TRAIL_MULT = 1.5
export const PAPER_POSITION_RATIO = 0.5
export const PAPER_MIN_HISTORY = 30
export const PAPER_BASE_PRICE_CENTS = 6_500_000
export const PAPER_PRICE_SOURCE = 'binance_public'
export const PAPER_MAX_QTY_SATS = 2_000_000_000
export const PAPER_TIMEFRAME = '1h'
export const PAPER_TIMEFRAME_MS = 3_600_000

export type PaperSignal = 'buy' | 'sell' | 'hold'
export type PaperPriceSource = 'binance_public' | 'gate_public' | 'simulated'

export interface PaperDecision {
  signal: PaperSignal
  reason: string
}

export interface PaperCandle {
  time: number
  openCents?: number
  highCents?: number
  lowCents?: number
  closeCents: number
  volume?: number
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

/** 指数移动平均线序列；首值用第一根收盘价播种，避免开头出现空洞。 */
export function paperEmaSeries(values: readonly number[], period: number): number[] {
  if (values.length === 0) return []
  const multiplier = 2 / (Math.max(1, period) + 1)
  const result: number[] = []
  let ema = values[0]!
  for (let i = 0; i < values.length; i += 1) {
    if (i === 0) {
      result.push(ema)
      continue
    }
    ema = values[i]! * multiplier + ema * (1 - multiplier)
    result.push(ema)
  }
  return result
}

/** 相对强弱指标序列（Wilder 平滑）；样本不足时维持中性值 50，不制造虚假超买超卖。 */
export function paperRsiSeries(values: readonly number[], period = PAPER_RSI_PERIOD): number[] {
  const result = new Array<number>(values.length).fill(50)
  if (values.length <= period) return result
  let avgGain = 0
  let avgLoss = 0
  for (let i = 1; i <= period; i += 1) {
    const delta = values[i]! - values[i - 1]!
    if (delta >= 0) avgGain += delta
    else avgLoss -= delta
  }
  avgGain /= period
  avgLoss /= period
  result[period] = avgLoss === 0 ? (avgGain === 0 ? 50 : 100) : 100 - 100 / (1 + avgGain / avgLoss)
  for (let i = period + 1; i < values.length; i += 1) {
    const delta = values[i]! - values[i - 1]!
    const gain = delta > 0 ? delta : 0
    const loss = delta < 0 ? -delta : 0
    avgGain = (avgGain * (period - 1) + gain) / period
    avgLoss = (avgLoss * (period - 1) + loss) / period
    result[i] = avgLoss === 0 ? (avgGain === 0 ? 50 : 100) : 100 - 100 / (1 + avgGain / avgLoss)
  }
  return result
}

/** 14 周期相对强弱指标；样本不足时返回中性值 50。 */
export function paperRsi(history: readonly number[], period = PAPER_RSI_PERIOD): number {
  if (history.length < period + 1) return 50
  return paperRsiSeries(history, period)[history.length - 1] ?? 50
}

function candleHighCents(candle: PaperCandle): number {
  return Math.max(
    candle.highCents ?? candle.closeCents,
    candle.openCents ?? candle.closeCents,
    candle.closeCents,
  )
}

function candleLowCents(candle: PaperCandle): number {
  return Math.min(
    candle.lowCents ?? candle.closeCents,
    candle.openCents ?? candle.closeCents,
    candle.closeCents,
  )
}

/** 平均真实波幅序列（高低价齐全时用真实波幅，缺省时退化为收盘价绝对波动）。 */
export function paperAtrSeries(
  candles: readonly PaperCandle[],
  period = PAPER_ATR_PERIOD,
): number[] {
  if (candles.length === 0) return []
  const trueRanges = candles.map((candle, index) => {
    const high = candleHighCents(candle)
    const low = candleLowCents(candle)
    if (index === 0) return Math.max(1, high - low)
    const prevClose = candles[index - 1]!.closeCents
    return Math.max(1, high - low, Math.abs(high - prevClose), Math.abs(low - prevClose))
  })
  const result = new Array<number>(candles.length).fill(0)
  let sum = 0
  for (let i = 0; i < trueRanges.length; i += 1) {
    sum += trueRanges[i]!
    if (i < period) {
      result[i] = sum / (i + 1)
      continue
    }
    if (i === period) {
      result[i] = trueRanges.slice(1, period + 1).reduce((acc, v) => acc + v, 0) / period
      continue
    }
    result[i] = (result[i - 1]! * (period - 1) + trueRanges[i]!) / period
  }
  return result
}

export function paperAtr(candles: readonly PaperCandle[], period = PAPER_ATR_PERIOD): number {
  return paperAtrSeries(candles, period)[candles.length - 1] ?? 0
}

function normalizeInputCandles(input: {
  candles?: readonly PaperCandle[]
  history?: readonly number[]
}): PaperCandle[] {
  if (input.candles && input.candles.length > 0) {
    return input.candles.map((candle, index) => ({
      ...candle,
      time: Number.isFinite(candle.time) ? candle.time : index,
      closeCents: Math.round(candle.closeCents),
    }))
  }
  return (input.history ?? []).map((closeCents, index) => ({
    time: index,
    closeCents: Math.round(closeCents),
  }))
}

function fmtCents(cents: number): string {
  return `$${(cents / 100).toLocaleString('zh-CN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`
}

export function decidePaperTrade(input: {
  candles?: readonly PaperCandle[]
  history?: readonly number[]
  priceCents: number
  cashCents: number
  positionQtySats: number
  avgCostCents: number
  peakPriceCents?: number
}): PaperDecision {
  const candles = normalizeInputCandles(input)
  const priceCents = Math.round(input.priceCents)
  if (candles.length < PAPER_MIN_HISTORY) {
    return {
      signal: 'hold',
      reason: `行情样本不足（${candles.length}/${PAPER_MIN_HISTORY} 根 1 小时 K 线），暂时观望`,
    }
  }

  const closes = candles.map((candle) => candle.closeCents)
  const fastSeries = paperEmaSeries(closes, PAPER_EMA_FAST)
  const slowSeries = paperEmaSeries(closes, PAPER_EMA_SLOW)
  const rsiSeries = paperRsiSeries(closes, PAPER_RSI_PERIOD)
  const atrSeries = paperAtrSeries(candles, PAPER_ATR_PERIOD)
  const lastIndex = closes.length - 1
  const fast = fastSeries[lastIndex] ?? 0
  const slow = slowSeries[lastIndex] ?? 0
  const prevFast = fastSeries[lastIndex - 1] ?? fast
  const prevSlow = slowSeries[lastIndex - 1] ?? slow
  const rsi = rsiSeries[lastIndex] ?? 50
  const atr = Math.max(1, Math.round(atrSeries[lastIndex] ?? priceCents * 0.01))
  const goldenCross = prevFast <= prevSlow && fast > slow
  const deathCross = prevFast >= prevSlow && fast < slow
  const stopPrice = Math.round(input.avgCostCents - PAPER_ATR_STOP_MULT * atr)
  const takePrice = Math.round(input.avgCostCents + PAPER_ATR_TAKE_MULT * atr)

  if (input.positionQtySats <= 0) {
    if (!goldenCross) {
      if (fast > slow) {
        return {
          signal: 'hold',
          reason: '快慢趋势线保持多头排列，但尚未出现新的金叉，等待入场信号',
        }
      }
      return { signal: 'hold', reason: '快慢趋势线尚未金叉，继续观望' }
    }
    if (rsi >= PAPER_RSI_BUY_MAX) {
      return {
        signal: 'hold',
        reason: `快慢趋势线金叉，但强弱指标 ${Math.round(rsi)} 偏高，不追高，等待回调`,
      }
    }
    if (input.cashCents < 100) {
      return { signal: 'hold', reason: '买入信号已出现，但可用模拟资金不足' }
    }
    return {
      signal: 'buy',
      reason: `快慢趋势线（12/26）金叉，强弱指标 ${Math.round(rsi)} 未超买，模拟买入 50% 仓位`,
    }
  }

  const avgCostCents = input.avgCostCents
  const peakPriceCents = Math.max(input.peakPriceCents ?? 0, avgCostCents, priceCents)
  const trailPrice = Math.round(peakPriceCents - PAPER_ATR_TRAIL_MULT * atr)
  const pnlPct = avgCostCents > 0 ? (priceCents - avgCostCents) / avgCostCents : 0

  if (deathCross) {
    return { signal: 'sell', reason: '快慢趋势线死叉，趋势转弱，AI 模拟清仓' }
  }
  if (rsi >= PAPER_RSI_SELL_MIN) {
    return {
      signal: 'sell',
      reason: `强弱指标 ${Math.round(rsi)} 进入超买区，AI 模拟止盈离场`,
    }
  }
  if (priceCents <= stopPrice) {
    return {
      signal: 'sell',
      reason: `触发 ${PAPER_ATR_STOP_MULT} 倍波动率动态止损（${fmtCents(stopPrice)}），AI 模拟清仓`,
    }
  }
  if (priceCents >= takePrice) {
    return {
      signal: 'sell',
      reason: `触发 ${PAPER_ATR_TAKE_MULT} 倍波动率动态止盈（${fmtCents(takePrice)}），AI 模拟清仓`,
    }
  }
  if (peakPriceCents > avgCostCents && priceCents <= trailPrice) {
    return {
      signal: 'sell',
      reason: `盈利后回撤触发 ${PAPER_ATR_TRAIL_MULT} 倍波动率移动止盈，AI 模拟清仓`,
    }
  }
  return {
    signal: 'hold',
    reason: `持仓中，浮动盈亏 ${(pnlPct * 100).toFixed(2)}%，动态止损 ${fmtCents(stopPrice)}、止盈 ${fmtCents(takePrice)} 均未触发`,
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
  if (candles.length < PAPER_MIN_HISTORY + 1) return null
  const initialCapitalCents = input.initialCapitalCents ?? PAPER_INITIAL_CAPITAL_CENTS
  let cashCents = initialCapitalCents
  let positionQtySats = 0
  let avgCostCents = 0
  let peakPriceCents = 0
  let realizedPnlCents = 0
  let feeCents = 0
  const prefix: PaperCandle[] = []
  const orders: PaperReplayOrder[] = []
  const runs: PaperReplayRun[] = []

  for (const candle of candles) {
    const priceCents = Math.round(candle.closeCents)
    if (!Number.isFinite(priceCents) || priceCents <= 0) continue
    prefix.push(candle)
    if (prefix.length < PAPER_MIN_HISTORY) continue
    if (positionQtySats > 0) peakPriceCents = Math.max(peakPriceCents, priceCents)

    const decision = decidePaperTrade({
      candles: prefix,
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

/** 公共行情不可用时的离线回放素材：生成 120 根确定性模拟 K 线，仍可完整演示策略流程。 */
export function buildFallbackPaperCandles(userId: string, now: Date, count = 120): PaperCandle[] {
  const candles: PaperCandle[] = []
  let price = PAPER_BASE_PRICE_CENTS
  for (let i = 1; i <= count; i += 1) {
    const open = price
    price = nextSimulatedPriceCents(price, i, userId)
    const high = Math.max(open, price) + Math.round(price * 0.003)
    const low = Math.max(1, Math.min(open, price) - Math.round(price * 0.003))
    candles.push({
      time: now.getTime() - (count - i) * PAPER_TIMEFRAME_MS,
      openCents: open,
      highCents: high,
      lowCents: low,
      closeCents: price,
      volume: 0,
    })
  }
  return candles
}