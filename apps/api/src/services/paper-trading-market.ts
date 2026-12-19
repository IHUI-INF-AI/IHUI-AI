// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import type { PaperCandle, PaperPriceSource } from './paper-trading-strategy.js'
import { PAPER_MIN_HISTORY, PAPER_TIMEFRAME_MS } from './paper-trading-strategy.js'

/**
 * 模拟盘公共行情读取（只读、免密钥、零成本）。
 *
 * 读取币安公开行情镜像的 1 小时 K 线（最多 1000 根，约 41 天），失败再读 Gate 公共行情；
 * 用于量化策略历史回放与盘中最新价更新。两者都不可用时返回 null，
 * 由模拟盘回落到本机离线模拟行情，绝不伪造“已连上交易所”。
 */
export interface PaperMarketSnapshot {
  source: Exclude<PaperPriceSource, 'simulated'>
  candles: PaperCandle[]
  priceCents: number
}

interface ParsedMarket {
  candles: PaperCandle[]
  latestCloseCents: number
}

const BINANCE_KLINE_URL =
  'https://data-api.binance.vision/api/v3/klines?symbol=BTCUSDT&interval=1h&limit=1000'
const GATE_KLINE_URL =
  'https://api.gateio.ws/api/v4/spot/candlesticks?currency_pair=BTC_USDT&interval=1h&limit=1000'
const FETCH_TIMEOUT_MS = 8_000
const CACHE_TTL_MS = 20_000
const MAX_CANDLES = 1000

let cached: { at: number; snapshot: PaperMarketSnapshot } | null = null

async function fetchJson(url: string): Promise<unknown> {
  const res = await fetch(url, {
    signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
    headers: {
      accept: 'application/json',
      'user-agent': 'IHUI-PaperTrading/2.0',
    },
  })
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
  return res.json()
}

function toCents(value: number, fallback: number): number {
  return Number.isFinite(value) && value > 0 ? Math.round(value * 100) : fallback
}

function trimmedClosedCandles(candles: PaperCandle[], latestCloseCents: number, nowMs: number): ParsedMarket {
  const cutoff = nowMs + 2_000
  const closed = candles
    .filter((c) => Number.isFinite(c.closeCents) && c.closeCents > 0 && Number.isFinite(c.time))
    .map((c) => {
      const closeCents = Math.round(c.closeCents)
      const openCents = c.openCents && c.openCents > 0 ? Math.round(c.openCents) : closeCents
      const highCents = Math.max(c.highCents ?? closeCents, openCents, closeCents)
      const lowCents = Math.max(1, Math.min(c.lowCents ?? closeCents, openCents, closeCents))
      return {
        time: c.time,
        openCents,
        highCents,
        lowCents,
        closeCents,
        volume: c.volume ?? 0,
      }
    })
    .filter((c) => c.time + PAPER_TIMEFRAME_MS <= cutoff)
    .sort((a, b) => a.time - b.time)
  const deduped: PaperCandle[] = []
  for (const candle of closed) {
    if (deduped[deduped.length - 1]?.time === candle.time) deduped[deduped.length - 1] = candle
    else deduped.push(candle)
  }
  const trimmed = deduped.slice(-MAX_CANDLES)
  const lastClosed = trimmed[trimmed.length - 1]?.closeCents ?? 0
  return {
    candles: trimmed,
    latestCloseCents: latestCloseCents > 0 ? latestCloseCents : lastClosed,
  }
}

function parseBinanceDetailed(raw: unknown, nowMs: number): ParsedMarket {
  if (!Array.isArray(raw)) return { candles: [], latestCloseCents: 0 }
  const candles: PaperCandle[] = []
  let latestCloseCents = 0
  for (const row of raw) {
    if (!Array.isArray(row) || row.length < 6) continue
    const time = Number(row[0])
    const open = Number(row[1])
    const high = Number(row[2])
    const low = Number(row[3])
    const close = Number(row[4])
    const volume = Number(row[5])
    if (!Number.isFinite(time) || !Number.isFinite(close) || close <= 0) continue
    const closeCents = toCents(close, 0)
    latestCloseCents = closeCents
    candles.push({
      time,
      openCents: toCents(open, closeCents),
      highCents: toCents(high, closeCents),
      lowCents: toCents(low, closeCents),
      closeCents,
      volume: Number.isFinite(volume) ? volume : 0,
    })
  }
  return trimmedClosedCandles(candles, latestCloseCents, nowMs)
}

function parseGateDetailed(raw: unknown, nowMs: number): ParsedMarket {
  if (!Array.isArray(raw)) return { candles: [], latestCloseCents: 0 }
  const candles: PaperCandle[] = []
  let latestCloseCents = 0
  for (const row of raw) {
    if (!Array.isArray(row) || row.length < 7) continue
    const timeSec = Number(row[0])
    const close = Number(row[2])
    const high = Number(row[3])
    const low = Number(row[4])
    const open = Number(row[5])
    const volume = Number(row[6])
    if (!Number.isFinite(timeSec) || !Number.isFinite(close) || close <= 0) continue
    const closeCents = toCents(close, 0)
    latestCloseCents = closeCents
    candles.push({
      time: Math.round(timeSec * 1000),
      openCents: toCents(open, closeCents),
      highCents: toCents(high, closeCents),
      lowCents: toCents(low, closeCents),
      closeCents,
      volume: Number.isFinite(volume) ? volume : 0,
    })
  }
  return trimmedClosedCandles(candles, latestCloseCents, nowMs)
}

export function parseBinanceKlines(raw: unknown, nowMs: number): PaperCandle[] {
  return parseBinanceDetailed(raw, nowMs).candles
}

export function parseGateCandles(raw: unknown, nowMs: number): PaperCandle[] {
  return parseGateDetailed(raw, nowMs).candles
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

  const sources: Array<{
    source: PaperMarketSnapshot['source']
    url: string
    parse: (raw: unknown, nowMs: number) => ParsedMarket
  }> = [
    { source: 'binance_public', url: BINANCE_KLINE_URL, parse: parseBinanceDetailed },
    { source: 'gate_public', url: GATE_KLINE_URL, parse: parseGateDetailed },
  ]

  for (const item of sources) {
    try {
      const raw = await fetchJson(item.url)
      const parsed = item.parse(raw, nowMs)
      if (parsed.candles.length < PAPER_MIN_HISTORY) continue
      const snapshot: PaperMarketSnapshot = {
        source: item.source,
        candles: parsed.candles,
        priceCents: parsed.latestCloseCents,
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