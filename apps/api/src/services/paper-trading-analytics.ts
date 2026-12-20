// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import {
  PAPER_ATR_PERIOD,
  PAPER_ATR_STOP_MULT,
  PAPER_FEE_BPS,
  PAPER_MAX_QTY_SATS,
  PAPER_POSITION_RATIO,
  paperAtrSeries,
  paperEquityCents,
  replayPaperStrategy,
  type PaperCandle,
  type PaperPriceSource,
} from './paper-trading-strategy.js'

export interface PaperPerformanceMetrics {
  finalEquityCents: number
  totalReturnPct: number
  maxDrawdownPct: number
  sharpe: number
  winRatePct: number
  profitFactor: number | null
  tradeCount: number
  winningTrades: number
  losingTrades: number
  avgTradePnlCents: number
  feesCents: number
  exposurePct: number
}

export interface PaperBenchmarkResult extends PaperPerformanceMetrics {
  key: string
  name: string
  description: string
  tag: string
  isPrimary: boolean
}

export interface PaperEquityPoint {
  t: string
  equityCents: number
  priceCents: number
  benchmarkCents: number
  returnPct: number
  benchmarkReturnPct: number
  drawdownPct: number
}

export interface PaperAnalyticsStrategy {
  key: string
  name: string
  badge: string
  timeframe: string
  lookbackLabel: string
  summary: string
  rules: string[]
  riskNote: string
  dataSource: string
}

export interface PaperDecisionRecord {
  time: string
  signal: 'buy' | 'sell'
  priceCents: number
  nextPriceCents: number
  changePct: number
  correct: boolean
}

export interface PaperDecisionAccuracy {
  evaluated: number
  correct: number
  wrong: number
  accuracyPct: number
  errorRatePct: number
  pending: number
  holdCount: number
  recent: PaperDecisionRecord[]
}

export interface PaperAnalytics {
  strategy: PaperAnalyticsStrategy
  period: {
    startAt: string | null
    endAt: string | null
    candleCount: number
    buyHoldReturnPct: number
  }
  metrics: PaperPerformanceMetrics
  benchmarks: PaperBenchmarkResult[]
  equityCurve: PaperEquityPoint[]
  decisionAccuracy: PaperDecisionAccuracy
}

export interface AnalyticsOrderInput {
  side: string
  pnlCents: number
}

export interface AnalyticsRunInput {
  priceCents: number
  equityCents: number
  positionQtySats: number
  signal?: string
  createdAt: Date | string
}

interface SimTrade {
  pnlCents: number
}

interface SimResult {
  equitySeries: number[]
  trades: SimTrade[]
  feeCents: number
  exposurePct: number
}

function round2(value: number): number {
  return Math.round(value * 100) / 100
}

function timeOf(value: Date | string): number {
  const time = value instanceof Date ? value.getTime() : new Date(value).getTime()
  return Number.isFinite(time) ? time : 0
}

function metricsFromSeries(
  equitySeries: readonly number[],
  trades: readonly SimTrade[],
  feeCents: number,
  exposurePct: number,
  initialCapitalCents: number,
): PaperPerformanceMetrics {
  const series = equitySeries.length > 0 ? equitySeries : [initialCapitalCents]
  const finalEquityCents = series[series.length - 1] ?? initialCapitalCents
  const totalReturnPct =
    initialCapitalCents > 0
      ? round2(((finalEquityCents - initialCapitalCents) / initialCapitalCents) * 100)
      : 0

  let peak = series[0] ?? initialCapitalCents
  let maxDrawdownPct = 0
  for (const equity of series) {
    peak = Math.max(peak, equity)
    if (peak > 0) {
      const drawdown = ((peak - equity) / peak) * 100
      if (drawdown > maxDrawdownPct) maxDrawdownPct = drawdown
    }
  }

  const returns: number[] = []
  for (let i = 1; i < series.length; i += 1) {
    const prev = series[i - 1]!
    const curr = series[i]!
    if (prev > 0) returns.push((curr - prev) / prev)
  }
  let sharpe = 0
  if (returns.length > 1) {
    const mean = returns.reduce((acc, value) => acc + value, 0) / returns.length
    const variance =
      returns.reduce((acc, value) => acc + (value - mean) ** 2, 0) / returns.length
    const std = Math.sqrt(variance)
    if (std > 1e-12) sharpe = round2((mean / std) * Math.sqrt(24 * 365))
  }

  const winningTrades = trades.filter((trade) => trade.pnlCents > 0).length
  const losingTrades = trades.filter((trade) => trade.pnlCents < 0).length
  const grossProfit = trades.filter((trade) => trade.pnlCents > 0).reduce((acc, t) => acc + t.pnlCents, 0)
  const grossLoss = trades.filter((trade) => trade.pnlCents < 0).reduce((acc, t) => acc - t.pnlCents, 0)
  const profitFactor = grossLoss > 0 ? round2(grossProfit / grossLoss) : grossProfit > 0 ? null : 0
  const totalPnl = trades.reduce((acc, trade) => acc + trade.pnlCents, 0)

  return {
    finalEquityCents,
    totalReturnPct,
    maxDrawdownPct: round2(maxDrawdownPct),
    sharpe,
    winRatePct: trades.length > 0 ? round2((winningTrades / trades.length) * 100) : 0,
    profitFactor,
    tradeCount: trades.length,
    winningTrades,
    losingTrades,
    avgTradePnlCents: trades.length > 0 ? Math.round(totalPnl / trades.length) : 0,
    feesCents: Math.max(0, Math.round(feeCents)),
    exposurePct: round2(Math.max(0, Math.min(100, exposurePct))),
  }
}

function simulateRule(
  candles: readonly PaperCandle[],
  signalAt: (index: number) => 'buy' | 'sell' | 'hold',
  options: { atrStopMult?: number; initialCapitalCents?: number } = {},
): SimResult {
  const initial = options.initialCapitalCents ?? 10_000_000
  let cashCents = initial
  let qtySats = 0
  let avgCostCents = 0
  let feeCents = 0
  let exposedBars = 0
  const trades: SimTrade[] = []
  const equitySeries: number[] = []
  const atrSeries = paperAtrSeries(candles, PAPER_ATR_PERIOD)

  for (let i = 0; i < candles.length; i += 1) {
    const priceCents = Math.round(candles[i]!.closeCents)
    if (!Number.isFinite(priceCents) || priceCents <= 0) continue
    const signal = signalAt(i)
    let shouldExit = signal === 'sell'
    if (!shouldExit && qtySats > 0 && options.atrStopMult && avgCostCents > 0) {
      const atr = Math.max(1, atrSeries[i] ?? priceCents * 0.01)
      if (priceCents <= avgCostCents - options.atrStopMult * atr) shouldExit = true
    }

    if (signal === 'buy' && qtySats === 0) {
      const spendTarget = Math.floor(cashCents * PAPER_POSITION_RATIO)
      const nextQty = Math.min(Math.floor((spendTarget / priceCents) * 1e8), PAPER_MAX_QTY_SATS)
      if (nextQty > 0) {
        const amountCents = Math.round((nextQty / 1e8) * priceCents)
        const fee = Math.floor((amountCents * PAPER_FEE_BPS) / 10_000)
        if (amountCents + fee <= cashCents) {
          qtySats = nextQty
          avgCostCents = priceCents
          cashCents -= amountCents + fee
          feeCents += fee
        }
      }
    } else if (shouldExit && qtySats > 0) {
      const grossCents = Math.round((qtySats / 1e8) * priceCents)
      const fee = Math.floor((grossCents * PAPER_FEE_BPS) / 10_000)
      const proceeds = grossCents - fee
      const costBasis = Math.round((qtySats / 1e8) * avgCostCents)
      cashCents += proceeds
      feeCents += fee
      trades.push({ pnlCents: proceeds - costBasis })
      qtySats = 0
      avgCostCents = 0
    }
    if (qtySats > 0) exposedBars += 1
    equitySeries.push(paperEquityCents({ cashCents, positionQtySats: qtySats }, priceCents))
  }

  return {
    equitySeries,
    trades,
    feeCents,
    exposurePct: candles.length > 0 ? (exposedBars / candles.length) * 100 : 0,
  }
}

function supertrendSeries(candles: readonly PaperCandle[], period = 10, multiplier = 3): number[] {
  const atrSeries = paperAtrSeries(candles, period)
  const upper: number[] = []
  const lower: number[] = []
  const trend: number[] = []
  for (let i = 0; i < candles.length; i += 1) {
    const candle = candles[i]!
    const high = Math.max(candle.highCents ?? candle.closeCents, candle.closeCents)
    const low = Math.min(candle.lowCents ?? candle.closeCents, candle.closeCents)
    const hl2 = (high + low) / 2
    const atr = Math.max(1, atrSeries[i] ?? candle.closeCents * 0.01)
    const basicUpper = hl2 + multiplier * atr
    const basicLower = hl2 - multiplier * atr
    if (i === 0) {
      upper.push(basicUpper)
      lower.push(basicLower)
      trend.push(1)
      continue
    }
    const prevClose = candles[i - 1]!.closeCents
    const prevUpper = upper[i - 1]!
    const prevLower = lower[i - 1]!
    const finalUpper = basicUpper < prevUpper || prevClose > prevUpper ? basicUpper : prevUpper
    const finalLower = basicLower > prevLower || prevClose < prevLower ? basicLower : prevLower
    upper.push(finalUpper)
    lower.push(finalLower)
    const prevTrend = trend[i - 1] ?? 1
    if (prevTrend === 1 && candle.closeCents < finalLower) trend.push(-1)
    else if (prevTrend === -1 && candle.closeCents > finalUpper) trend.push(1)
    else trend.push(prevTrend)
  }
  return trend
}

function buildBenchmarks(
  candles: readonly PaperCandle[],
  initialCapitalCents: number,
  priceSource: PaperPriceSource,
): PaperBenchmarkResult[] {
  if (candles.length < 2) return []
  const results: PaperBenchmarkResult[] = []

  const mainReplay = replayPaperStrategy({
    candles,
    priceSource,
    initialCapitalCents,
  })
  if (mainReplay) {
    const trades = mainReplay.orders
      .filter((order) => order.side === 'sell')
      .map((order) => ({ pnlCents: order.pnlCents }))
    const exposed = mainReplay.runs.filter((run) => run.positionQtySats > 0).length
    const exposurePct = mainReplay.runs.length > 0 ? (exposed / mainReplay.runs.length) * 100 : 0
    const mainMetrics = metricsFromSeries(
      [initialCapitalCents, ...mainReplay.runs.map((run) => run.equityCents)],
      trades,
      mainReplay.feeCents,
      exposurePct,
      initialCapitalCents,
    )
    results.push({
      ...mainMetrics,
      key: 'ema-trend',
      name: '双均线趋势动量',
      description: '快慢趋势线（12 / 26）金叉入场，强弱指标过滤追高，波动率动态止损、止盈与移动止盈',
      tag: '当前主策略',
      isPrimary: true,
    })
  }

  const closes = candles.map((candle) => Math.round(candle.closeCents))
  const firstClose = closes[0]!
  const entryFee = Math.floor((initialCapitalCents * PAPER_FEE_BPS) / 10_000)
  const investable = initialCapitalCents - entryFee
  const holdQty = firstClose > 0 ? investable / firstClose : 0
  const holdEquity = closes.map((close) => Math.round(holdQty * close))
  const holdFinal = holdEquity[holdEquity.length - 1] ?? initialCapitalCents
  const holdMetrics = metricsFromSeries(
    [initialCapitalCents, ...holdEquity],
    [{ pnlCents: holdFinal - initialCapitalCents }],
    entryFee,
    100,
    initialCapitalCents,
  )
  results.push({
    ...holdMetrics,
    key: 'buy-hold',
    name: '买入持有比特币',
    description: '首根 K 线全仓买入并持有到期末，扣除一次模拟买入手续费',
    tag: '市场基准',
    isPrimary: false,
  })

  const supertrend = supertrendSeries(candles, 10, 3)
  const superResult = simulateRule(
    candles,
    (i) => {
      if (i < 10) return 'hold'
      if (supertrend[i] === 1 && supertrend[i - 1] !== 1) return 'buy'
      if (supertrend[i] === -1) return 'sell'
      return 'hold'
    },
    { initialCapitalCents },
  )
  results.push({
    ...metricsFromSeries(
      [initialCapitalCents, ...superResult.equitySeries],
      superResult.trades,
      superResult.feeCents,
      superResult.exposurePct,
      initialCapitalCents,
    ),
    key: 'supertrend',
    name: '超级趋势（10 / 3）',
    description: '10 周期高低价通道叠加 3 倍波幅，趋势翻多入场、翻空离场',
    tag: '开源经典',
    isPrimary: false,
  })

  const ma20: number[] = []
  const sd20: number[] = []
  for (let i = 0; i < closes.length; i += 1) {
    if (i < 19) {
      ma20.push(0)
      sd20.push(0)
      continue
    }
    const window = closes.slice(i - 19, i + 1)
    const mean = window.reduce((acc, value) => acc + value, 0) / window.length
    const variance = window.reduce((acc, value) => acc + (value - mean) ** 2, 0) / window.length
    ma20.push(mean)
    sd20.push(Math.sqrt(variance))
  }
  const bollinger = simulateRule(
    candles,
    (i) => {
      if (i < 20) return 'hold'
      if (closes[i]! < ma20[i]! - 2 * sd20[i]!) return 'buy'
      if (closes[i]! >= ma20[i]!) return 'sell'
      return 'hold'
    },
    { atrStopMult: PAPER_ATR_STOP_MULT, initialCapitalCents },
  )
  results.push({
    ...metricsFromSeries(
      [initialCapitalCents, ...bollinger.equitySeries],
      bollinger.trades,
      bollinger.feeCents,
      bollinger.exposurePct,
      initialCapitalCents,
    ),
    key: 'bollinger',
    name: '布林带均值回归（20 / 2）',
    description: '跌破 20 周期 2 倍标准差下轨时买入，回到中轨或触发波动率止损时离场',
    tag: '开源经典',
    isPrimary: false,
  })

  return results.sort((a, b) => {
    if (a.isPrimary !== b.isPrimary) return a.isPrimary ? -1 : 1
    return b.totalReturnPct - a.totalReturnPct
  })
}

function downsample<T>(points: readonly T[], maxPoints: number): T[] {
  if (points.length <= maxPoints) return [...points]
  const result: T[] = []
  const step = (points.length - 1) / (maxPoints - 1)
  let lastIndex = -1
  for (let i = 0; i < maxPoints; i += 1) {
    const index = Math.round(i * step)
    if (index === lastIndex) continue
    result.push(points[index]!)
    lastIndex = index
  }
  return result
}

const STRATEGY_RULES = [
  '快慢趋势线（12 / 26 周期）出现金叉时入场，只做多、不追高。',
  '强弱指标（14 周期）高于 70 时不追涨，高于 80 时止盈离场。',
  '用 14 周期平均真实波幅计算动态止损 2.5 倍、止盈 4 倍、盈利后回撤 1.5 倍移动止盈。',
  '单次最多使用可用模拟资金的 50%，手续费按成交额 0.1% 模拟扣除。',
  '快慢趋势线死叉时无条件清仓，空仓等待下一次金叉机会。',
]

const STRATEGY_RISK_NOTE =
  '回测与模拟结果不代表未来收益；当前只使用公共只读行情和虚拟资金，不接入实盘、不触碰真钱或智汇值。'

export function buildPaperDecisionAccuracy(
  runs: readonly AnalyticsRunInput[],
): PaperDecisionAccuracy {
  const sorted = [...runs].sort((a, b) => timeOf(a.createdAt) - timeOf(b.createdAt))
  const evaluated: PaperDecisionRecord[] = []
  let pending = 0
  let holdCount = 0
  for (let index = 0; index < sorted.length; index += 1) {
    const run = sorted[index]!
    const signal = run.signal === 'buy' || run.signal === 'sell' ? run.signal : null
    if (!signal) {
      if (run.signal === 'hold') holdCount += 1
      continue
    }
    const next = sorted[index + 1]
    if (!next || run.priceCents <= 0 || next.priceCents <= 0) {
      pending += 1
      continue
    }
    const changePct = round2(((next.priceCents - run.priceCents) / run.priceCents) * 100)
    const correct = signal === 'buy' ? next.priceCents > run.priceCents : next.priceCents < run.priceCents
    evaluated.push({
      time: new Date(timeOf(run.createdAt)).toISOString(),
      signal,
      priceCents: run.priceCents,
      nextPriceCents: next.priceCents,
      changePct,
      correct,
    })
  }
  const total = evaluated.length
  const correct = evaluated.filter((item) => item.correct).length
  const wrong = total - correct
  return {
    evaluated: total,
    correct,
    wrong,
    accuracyPct: total > 0 ? round2((correct / total) * 100) : 0,
    errorRatePct: total > 0 ? round2((wrong / total) * 100) : 0,
    pending,
    holdCount,
    recent: evaluated.slice(-6).reverse(),
  }
}

export function buildPaperAnalytics(input: {
  initialCapitalCents: number
  feeCents: number
  orders: readonly AnalyticsOrderInput[]
  runs: readonly AnalyticsRunInput[]
  candles: readonly PaperCandle[]
  priceSource: PaperPriceSource
}): PaperAnalytics {
  const sortedRuns = [...input.runs].sort((a, b) => timeOf(a.createdAt) - timeOf(b.createdAt))
  const decisionAccuracy = buildPaperDecisionAccuracy(sortedRuns)
  const initial = input.initialCapitalCents
  const trades = input.orders
    .filter((order) => order.side === 'sell')
    .map((order) => ({ pnlCents: order.pnlCents }))
  const exposedRuns = sortedRuns.filter((run) => run.positionQtySats > 0).length
  const exposurePct = sortedRuns.length > 0 ? (exposedRuns / sortedRuns.length) * 100 : 0
  const metrics = metricsFromSeries(
    [initial, ...sortedRuns.map((run) => run.equityCents)],
    trades,
    input.feeCents,
    exposurePct,
    initial,
  )

  const candles = input.candles
  const sortedCandles = [...candles].sort((a, b) => a.time - b.time)
  const firstCandle = sortedCandles[0]
  const lastCandle = sortedCandles[sortedCandles.length - 1]
  const buyHoldReturnPct =
    firstCandle && lastCandle && firstCandle.closeCents > 0
      ? round2(((lastCandle.closeCents - firstCandle.closeCents) / firstCandle.closeCents) * 100)
      : 0

  const startPrice =
    sortedRuns[0]?.priceCents && sortedRuns[0]!.priceCents > 0
      ? sortedRuns[0]!.priceCents
      : (firstCandle?.closeCents ?? 0)
  let peakEquity = initial
  const rawCurve: PaperEquityPoint[] = sortedRuns.map((run) => {
    peakEquity = Math.max(peakEquity, run.equityCents)
    const drawdownPct = peakEquity > 0 ? round2(((peakEquity - run.equityCents) / peakEquity) * 100) : 0
    const benchmarkCents =
      startPrice > 0 ? Math.round(initial * (run.priceCents / startPrice)) : initial
    return {
      t: new Date(timeOf(run.createdAt)).toISOString(),
      equityCents: run.equityCents,
      priceCents: run.priceCents,
      benchmarkCents,
      returnPct: initial > 0 ? round2(((run.equityCents - initial) / initial) * 100) : 0,
      benchmarkReturnPct: initial > 0 ? round2(((benchmarkCents - initial) / initial) * 100) : 0,
      drawdownPct,
    }
  })

  const benchmarks = buildBenchmarks(sortedCandles, initial, input.priceSource)
  const candleCount = sortedCandles.length
  const dayCount = candleCount >= 24 ? Math.round(candleCount / 24) : 0

  return {
    strategy: {
      key: 'ema-trend',
      name: '双均线趋势动量',
      badge: '开源经典结构 · 当前主策略',
      timeframe: '1 小时 K 线',
      lookbackLabel: candleCount > 0 ? `${candleCount} 根（约 ${dayCount || 1} 天）` : '等待行情',
      summary:
        '参考开源加密交易社区常用的趋势动量结构：快慢趋势线判断方向，强弱指标过滤追高，平均真实波幅管理止损、止盈和移动止盈。',
      rules: STRATEGY_RULES,
      riskNote: STRATEGY_RISK_NOTE,
      dataSource: input.priceSource,
    },
    period: {
      startAt: firstCandle ? new Date(firstCandle.time).toISOString() : null,
      endAt: lastCandle ? new Date(lastCandle.time).toISOString() : null,
      candleCount,
      buyHoldReturnPct,
    },
    metrics,
    benchmarks,
    equityCurve: downsample(rawCurve, 240),
    decisionAccuracy,
  }
}

export function buildRunsAsFallbackCandles(
  runs: readonly AnalyticsRunInput[],
): PaperCandle[] {
  return [...runs]
    .sort((a, b) => timeOf(a.createdAt) - timeOf(b.createdAt))
    .map((run) => {
      const closeCents = Math.round(run.priceCents)
      return {
        time: timeOf(run.createdAt),
        openCents: closeCents,
        highCents: closeCents,
        lowCents: closeCents,
        closeCents,
        volume: 0,
      }
    })
    .filter((candle) => Number.isFinite(candle.closeCents) && candle.closeCents > 0)
}

export { paperEmaSeries, paperRsiSeries, paperAtrSeries } from './paper-trading-strategy.js'