import type { PaperCandle, PaperPriceSource } from './paper-trading-strategy.js'

/**
 * 模拟盘公共行情读取（只读、免密钥、零成本）。
 *
 * 优先读取币安公开行情镜像，失败再读 Gate 公共行情；两者都不可用时返回 null，
 * 由模拟盘回落到本机离线模拟行情，绝不伪造“已连上交易所”。
 */
export interface PaperMarketSnapshot {
  source: Exclude<PaperPriceSource, 'simulated'>
  candles: PaperCandle[]
  priceCents: number
}

const BINANCE_KLINE_URL =
  'https://data-api.binance.vision/api/v3/klines?symbol=BTCUSDT&interval=1m&limit=121'
const GATE_KLINE_URL =
  'https://api.gateio.ws/api/v4/spot/candlesticks?currency_pair=BTC_USDT&interval=1m&limit=121'
const FETCH_TIMEOUT_MS = 6_000
const CACHE_TTL_MS = 12_000
const MAX_CANDLES = 120

let cached: { at: number; snapshot: PaperMarketSnapshot } | null = null

async function fetchJson(url: string): Promise<unknown> {
  const res = await fetch(url, {
    signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
    headers: {
      accept: 'application/json',
      'user-agent': 'IHUI-PaperTrading/1.0',
    },
  })
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
  return res.json()
}

function trimmedClosedCandles(candles: PaperCandle[], nowMs: number): PaperCandle[] {
  const cutoff = nowMs + 2_000
  const closed = candles
    .filter((c) => Number.isFinite(c.closeCents) && c.closeCents > 0 && Number.isFinite(c.time))
    .map((c) => ({ time: c.time, closeCents: Math.round(c.closeCents) }))
    .filter((c) => c.time + 60_000 <= cutoff)
    .sort((a, b) => a.time - b.time)
  const deduped: PaperCandle[] = []
  for (const candle of closed) {
    if (deduped[deduped.length - 1]?.time === candle.time) deduped[deduped.length - 1] = candle
    else deduped.push(candle)
  }
  return deduped.slice(-MAX_CANDLES)
}

export function parseBinanceKlines(raw: unknown, nowMs: number): PaperCandle[] {
  if (!Array.isArray(raw)) return []
  const candles: PaperCandle[] = []
  for (const row of raw) {
    if (!Array.isArray(row) || row.length < 5) continue
    const time = Number(row[0])
    const close = Number(row[4])
    if (!Number.isFinite(time) || !Number.isFinite(close) || close <= 0) continue
    candles.push({ time, closeCents: Math.round(close * 100) })
  }
  return trimmedClosedCandles(candles, nowMs)
}

export function parseGateCandles(raw: unknown, nowMs: number): PaperCandle[] {
  if (!Array.isArray(raw)) return []
  const candles: PaperCandle[] = []
  for (const row of raw) {
    if (!Array.isArray(row) || row.length < 3) continue
    const timeSec = Number(row[0])
    const close = Number(row[2])
    if (!Number.isFinite(timeSec) || !Number.isFinite(close) || close <= 0) continue
    candles.push({ time: Math.round(timeSec * 1000), closeCents: Math.round(close * 100) })
  }
  return trimmedClosedCandles(candles, nowMs)
}

export async function fetchPaperMarketSnapshot(options?: {
  now?: Date
  bypassCache?: boolean
}): Promise<PaperMarketSnapshot | null> {
  const now = options?.now ?? new Date()
  const nowMs = now.getTime()
  if (!options?.bypassCache && cached && nowMs - cached.at < CACHE_TTL_MS) {
    return cached.snapshot
  }

  const parsers: Array<{
    source: PaperMarketSnapshot['source']
    url: string
    parse: (raw: unknown, nowMs: number) => PaperCandle[]
  }> = [
    { source: 'binance_public', url: BINANCE_KLINE_URL, parse: parseBinanceKlines },
    { source: 'gate_public', url: GATE_KLINE_URL, parse: parseGateCandles },
  ]

  for (const item of parsers) {
    try {
      const raw = await fetchJson(item.url)
      const candles = item.parse(raw, nowMs)
      if (candles.length < 25) continue
      const last = candles[candles.length - 1]!
      const snapshot: PaperMarketSnapshot = {
        source: item.source,
        candles,
        priceCents: last.closeCents,
      }
      cached = { at: nowMs, snapshot }
      return snapshot
    } catch {
      // 当前行情源失败或超时：尝试下一个公共源，全部失败由调用方回落离线模拟行情。
    }
  }
  return null
}

export function clearPaperMarketCacheForTest(): void {
  cached = null
}
