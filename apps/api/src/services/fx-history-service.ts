// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
/**
 * 参考汇率历史服务（2026-12-12 立）。
 *
 * 定位：给「汇率参考与换算」页补一条日线走势，回答“最近一个月是涨还是跌”。
 * 只做展示，不是交易报价，也不提供任何兑换、下单或结算能力。
 *
 * 数据源：frankfurter.app 的 ECB 日线（免费、无需密钥、支持 CORS 服务端抓取）。
 * 局限：
 *  - 只有 ECB 覆盖的法币；AED/SAR 等币种没有历史，接口返回 null，页面提示暂无；
 *  - 周末与节假日没有报价，返回的是“有报价的交易日”；
 *  - 最新一天通常要到次日才发布，所以结束日期取 UTC 昨天，避免当天 404。
 */
import { logger } from '../utils/logger.js'
import { FX_FIAT_CURRENCIES, normalizeFxCode } from './fx-currencies.js'

export interface FxHistoryPoint {
  /** YYYY-MM-DD（UTC 交易日） */
  date: string
  rate: number
}

export interface FxHistoryResult {
  base: string
  quote: string
  /** 请求的天数（已夹到 7~365） */
  days: number
  points: FxHistoryPoint[]
  source: string
  fetchedAt: string
  disclaimer: string
}

interface FxHistoryDeps {
  fetchJson: (url: string) => Promise<unknown>
  now: () => number
}

const HISTORY_TTL_MS = 60 * 60 * 1000
const MIN_DAYS = 7
const MAX_DAYS = 365
const DAY_MS = 24 * 60 * 60 * 1000

async function defaultFetchJson(url: string): Promise<unknown> {
  const res = await fetch(url, { signal: AbortSignal.timeout(8000) })
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
  return res.json()
}

const deps: FxHistoryDeps = {
  fetchJson: defaultFetchJson,
  now: Date.now,
}

const cache = new Map<string, { at: number; data: FxHistoryResult }>()

function isValidHistoryRate(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 1e-6 && value <= 1e6
}

function round6(v: number): number {
  return Math.round(v * 1e6) / 1e6
}

function isoDay(ms: number): string {
  return new Date(ms).toISOString().slice(0, 10)
}

function clampDays(days: number): number {
  if (!Number.isFinite(days)) return 30
  return Math.min(MAX_DAYS, Math.max(MIN_DAYS, Math.trunc(days)))
}

/**
 * 取一对法币的日线参考汇率。
 *
 * 返回 null 的三种情况：代码非法、同一币种、数据源没有该币种；
 * 页面据此显示“暂无历史参考”，不阻塞当前换算。
 */
export async function getFxHistory(
  base: string,
  quote: string,
  days = 30,
): Promise<FxHistoryResult | null> {
  const from = normalizeFxCode(base)
  const to = normalizeFxCode(quote)
  if (!from || !to || from === to) return null
  if (!FX_FIAT_CURRENCIES.includes(from) || !FX_FIAT_CURRENCIES.includes(to)) return null

  const span = clampDays(days)
  const key = `${from}:${to}:${span}`
  const now = deps.now()
  const hit = cache.get(key)
  if (hit && now - hit.at < HISTORY_TTL_MS) return hit.data

  const end = isoDay(now - DAY_MS)
  const start = isoDay(now - (span + 1) * DAY_MS)
  const url = `https://api.frankfurter.app/${start}..${end}?from=${from}&to=${to}`

  try {
    const body = (await deps.fetchJson(url)) as {
      rates?: Record<string, Record<string, unknown>>
    }
    if (!body || typeof body !== 'object' || !body.rates || typeof body.rates !== 'object') {
      return null
    }

    const points: FxHistoryPoint[] = []
    for (const [date, row] of Object.entries(body.rates)) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !row || typeof row !== 'object') continue
      const value = Number((row as Record<string, unknown>)[to])
      if (isValidHistoryRate(value)) points.push({ date, rate: round6(value) })
    }
    points.sort((a, b) => a.date.localeCompare(b.date))
    if (points.length < 2) return null

    const data: FxHistoryResult = {
      base: from,
      quote: to,
      days: span,
      points,
      source: 'frankfurter.app',
      fetchedAt: new Date(now).toISOString(),
      disclaimer: '历史参考汇率，来自公开市场数据，非交易报价',
    }
    cache.set(key, { at: now, data })
    return data
  } catch (e) {
    const message = String(e)
    if (!message.includes('404')) {
      logger.warn(`[fx-history] 获取 ${from}/${to} 历史失败：${message.slice(0, 160)}`)
    }
    return null
  }
}

// =============================================================================
// 测试钩子（仅供单测替换依赖/清缓存；业务代码不得调用）
// =============================================================================

export function __setFxHistoryDepsForTest(next: Partial<FxHistoryDeps>): void {
  Object.assign(deps, next)
  cache.clear()
}

export function __resetFxHistoryCacheForTest(): void {
  cache.clear()
}
