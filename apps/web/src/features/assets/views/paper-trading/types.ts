// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

export interface PaperAccount {
  id?: string
  baseAsset?: string
  quoteCurrency?: string
  tradingPair?: string
  initialCapitalCents: number
  cashCents: number
  positionQtySats: number
  avgCostCents: number
  realizedPnlCents: number
  unrealizedPnlCents: number
  feeCents: number
  equityCents: number
  returnPct: number
  autoEnabled: boolean
  runCount: number
  lastRunAt: string | null
  lastPriceCents: number
  lastSignal: string | null
  lastSignalReason: string | null
  priceHistory: number[]
  priceSource: string
}

export interface PaperOrder {
  id: string
  side: string
  qtySats: number
  priceCents: number
  amountCents: number
  feeCents: number
  pnlCents: number
  reason: string | null
  createdAt: string
}

export interface PaperRun {
  id: string
  priceCents: number
  signal: string
  reason: string | null
  equityCents: number
  auto: boolean
  createdAt: string
}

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

export interface PaperSchedulerRuntime {
  startedAt: string | null
  lastTickAt: string | null
  lastTickDurationMs: number
  tickCount: number
  lastRan: number
  intervalMs: number
  online: boolean
}

export interface PaperUsdCnyRate {
  rate: number
  base: string
  quote: string
  source: string
  sourceUrl: string
  fetchedAt: string
  stale: boolean
}

export interface PaperAnalytics {
  strategy: {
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
  period: {
    startAt: string | null
    endAt: string | null
    candleCount: number
    buyHoldReturnPct: number
  }
  metrics: PaperPerformanceMetrics
  benchmarks: PaperBenchmarkResult[]
  equityCurve: PaperEquityPoint[]
  decisionAccuracy?: PaperDecisionAccuracy
}

export interface PaperLiveTicker {
  symbol: string
  name: string
  priceCents: number
  change24hPct: number
  high24hCents: number
  low24hCents: number
  volume24hCents: number
}

export interface PaperLiveCandle {
  time: number
  openCents: number
  highCents: number
  lowCents: number
  closeCents: number
  volume: number
}

export interface PaperLiveMarket {
  source: string
  updatedAt: string
  tickers: PaperLiveTicker[]
  btcCandles: PaperLiveCandle[]
}

export interface PaperState {
  opened: boolean
  account: PaperAccount | null
  orders: PaperOrder[]
  runs: PaperRun[]
  analytics: PaperAnalytics | null
  scheduler?: PaperSchedulerRuntime | null
  fx?: PaperUsdCnyRate | null
}

export const SOURCE_LABELS: Record<string, string> = {
  binance_public: '币安公共行情 · 只读',
  gate_public: 'Gate 公共行情 · 只读',
  simulated: '离线模拟行情',
}

export const SIGNAL_LABELS: Record<string, string> = {
  buy: '模拟买入',
  sell: '模拟卖出',
  hold: '观望',
}

export const fmtUsdt = (cents: number) =>
  (cents / 100).toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

export const fmtMoney = (cents: number) => `${fmtUsdt(cents)} 模拟 USDT`

export const fmtCny = (usdtCents: number, usdCnyRate: number | null | undefined) => {
  if (!usdCnyRate || usdCnyRate <= 0) return '—'
  const value = Math.abs((usdtCents / 100) * usdCnyRate).toLocaleString('zh-CN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })
  return `${usdtCents < 0 ? '-' : ''}¥${value}`
}

export const fmtPrice = (cents: number) =>
  `$${(cents / 100).toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`

export const fmtQty = (sats: number) => `${(sats / 1e8).toFixed(4)} BTC`

export const fmtPct = (n: number) => `${n >= 0 ? '+' : ''}${n.toFixed(2)}%`

export const fmtSignedUsdt = (cents: number) =>
  `${cents >= 0 ? '+' : ''}${fmtUsdt(cents)}`

export const fmtProfitFactor = (value: number | null, winningTrades = 0) => {
  if (value === null) return winningTrades > 0 ? '∞' : '—'
  return value.toFixed(2)
}

export const fmtTime = (iso: string | null | undefined) => {
  if (!iso) return '—'
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return iso.slice(0, 16).replace('T', ' ')
  return new Intl.DateTimeFormat('zh-CN', {
    timeZone: 'Asia/Shanghai',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(date)
}

export const fmtDateRange = (startAt: string | null, endAt: string | null) => {
  if (!startAt || !endAt) return '等待行情数据'
  const formatter = new Intl.DateTimeFormat('zh-CN', {
    timeZone: 'Asia/Shanghai',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  })
  const start = new Date(startAt)
  const end = new Date(endAt)
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return '等待行情数据'
  return `${formatter.format(start)} — ${formatter.format(end)}`
}

export const cleanReason = (reason: string | null | undefined) =>
  (reason || '').replace(/^回放｜/, '')