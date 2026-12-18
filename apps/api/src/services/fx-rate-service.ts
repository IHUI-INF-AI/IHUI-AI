// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 参考汇率服务（2026-11-14 立，2026-12-12 重构）。
 *
 * 背景：模型价格同时存在 USD（模型市场 `$`）与 CNY（中转站 `¥`）两套口径，前端还硬编码
 * USD→CNY=7.2 做展示换算，与真实汇率偏差近 8%。机主要求：
 * 「美元 人民币 USDT 一键切换，按即时汇率比例计算」。
 *
 * 本模块是**展示换算的唯一汇率出口**：
 *  - USD→CNY：open.er-api.com 与 frankfurter.app **并行**取价，再降级 DB → env；
 *  - USDT→CNY：CoinGecko(tether/cny) → DB → 按 USDT≈USD 锚定；
 *  - 主要法币交叉汇率共用「1 USD = usdPer[币种]」一张表；
 *  - 内存 TTL 缓存（默认 300s）+ single-flight；缓存过期先返回 last-good，后台刷新；
 *  - `effectiveAt` 区分“上游汇率生效时间”与“我们抓取时间”，周末/节假日不再冒充实时；
 *  - 两个法币源偏离超过 2% 时标 `source_divergence`，不静默选一个。
 *
 * 纪律：本模块**只服务展示**。扣费/动态成本仍走 model-price-resolver.usdToCny()
 * （环境变量口径），不得让实时汇率波动影响账单。
 */
import { logger } from '../utils/logger.js'
import { usdToCny } from './model-price-resolver.js'
import {
  FX_FIAT_CURRENCIES,
  SUPPORTED_FX_CURRENCIES,
  normalizeFxCode,
} from './fx-currencies.js'

export { FX_FIAT_CURRENCIES, SUPPORTED_FX_CURRENCIES }

export type FxMarketStatus = 'open' | 'closed_weekend' | 'unknown'
export type FxStaleReason =
  | 'source_fallback'
  | 'source_divergence'
  | 'rate_aged'
  | 'refresh_failed'

export interface FxSnapshot {
  /** 基准币种：接口返回的是「1 外币 = 多少 CNY」 */
  base: 'CNY'
  /** 1 USD / 1 USDT 分别等于多少 CNY */
  cnyPer: { USD: number; USDT: number }
  /** 1 CNY 分别等于多少 USD / USDT */
  perCny: { USD: number; USDT: number }
  /** 1 USD 等于多少 usdPer[币种]；主要法币交叉汇率共用这一张表 */
  usdPer: Record<string, number>
  /** 每个货币对的取值来源（审计用） */
  sources: { usdCny: string; usdtCny: string }
  /** 上游汇率生效时间（不是抓取时间） */
  effectiveAt: string
  /** `upstream` = 上游明确给出；`fetch_time` = 上游没给，只能用抓取时刻近似 */
  effectiveAtSource: 'upstream' | 'fetch_time'
  /** 本轮快照生成时刻（ISO） */
  fetchedAt: string
  /** 距 effectiveAt 的秒数；前端可据此显示“几分钟前/几小时前” */
  ageSeconds: number
  /** 外汇市场状态：周末休市单独标，不与“上游故障”混为一谈 */
  marketStatus: FxMarketStatus
  /** true = 源降级 / 源间偏离 / 汇率过期；不等于行情闭市 */
  stale: boolean
  /** 可同时存在多个原因；前端可按原因给不同提示 */
  staleReasons: FxStaleReason[]
  /** 两个法币源 USD/CNY 偏离百分比；只有一个源可用时为 null */
  sourceDivergencePercent: number | null
  /** true = 本次返回的是旧快照，后台正在刷新 */
  refreshing: boolean
  /** 缓存时长（秒），前端可据此决定刷新频率 */
  ttlSeconds: number
}

export interface FxQuote {
  base: string
  quote: string
  /** 1 base = rate quote */
  rate: number
  /** 1 quote = inverse base */
  inverse: number
  source: string
  /** 上游汇率生效时间 */
  effectiveAt: string
  /** 我们抓取/生成快照的时间 */
  asOf: string
  ageSeconds: number
  marketStatus: FxMarketStatus
  stale: boolean
  staleReasons: FxStaleReason[]
  kind: 'reference'
}

interface FxDeps {
  fetchJson: (url: string) => Promise<unknown>
  findRate: (from: string, to: string) => Promise<{ rate: number } | null>
  envUsdCny: () => number
  now: () => number
}

interface UsdResolution {
  rate: number
  source: string
  usdPer: Record<string, number>
  effectiveAt: string
  effectiveAtSource: 'upstream' | 'fetch_time'
  divergencePercent: number | null
  fallback: boolean
}

interface UsdtResolution {
  rate: number
  source: string
  effectiveAt: string
  effectiveAtSource: 'upstream' | 'fetch_time'
  fallback: boolean
}

const DEFAULT_TTL_SECONDS = 300
const SOURCE_DIVERGENCE_THRESHOLD = 2
const MARKET_OPEN_AGE_SECONDS = 48 * 3600
const MARKET_CLOSED_AGE_SECONDS = 96 * 3600

function ttlMs(): number {
  const raw = Number(process.env['FX_RATE_TTL_SECONDS'])
  return Number.isFinite(raw) && raw > 0 ? raw * 1000 : DEFAULT_TTL_SECONDS * 1000
}

/** 合法汇率区间：防止上游返回 0/负数/离谱值把整站价格带偏 */
function isValidRate(v: unknown): v is number {
  return typeof v === 'number' && Number.isFinite(v) && v >= 0.5 && v <= 20
}

/** 1 USD = 多少外币：允许日元/韩元/越南盾等大数字，但仍拦住 0、负数与离谱值 */
function isValidUnitRate(v: unknown): v is number {
  return typeof v === 'number' && Number.isFinite(v) && v >= 0.000001 && v <= 1e6
}

/** 从上游 rates 表里只挑我们声明支持的法币，USD 恒为 1 */
function pickUsdRates(raw: Record<string, unknown> | undefined): Record<string, number> {
  const out: Record<string, number> = { USD: 1 }
  if (!raw) return out
  for (const code of FX_FIAT_CURRENCIES) {
    if (code === 'USD') continue
    const value = Number(raw[code])
    if (isValidUnitRate(value)) out[code] = value
  }
  return out
}

function round6(v: number): number {
  return Math.round(v * 1e6) / 1e6
}

function round2(v: number): number {
  return Math.round(v * 1e2) / 1e2
}

function isoAt(ms: number): string {
  return new Date(ms).toISOString()
}

function unixToIso(value: unknown): string | null {
  const seconds = Number(value)
  if (!Number.isFinite(seconds) || seconds <= 0) return null
  const ms = seconds > 1e12 ? seconds : seconds * 1000
  return Number.isFinite(ms) ? isoAt(ms) : null
}

function dateToIso(value: unknown): string | null {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null
  const ms = Date.parse(`${value}T00:00:00Z`)
  return Number.isFinite(ms) ? isoAt(ms) : null
}

/**
 * 外汇市场状态（简化版，不接节假日日历）：
 * 周日 22:00 UTC 开盘，周五 22:00 UTC 收盘；周六与周日 22:00 前为周末休市。
 * 节假日没有覆盖，靠 `rate_aged` 在超过阈值时兜底。
 */
export function fxMarketStatusAt(ms: number): FxMarketStatus {
  if (!Number.isFinite(ms)) return 'unknown'
  const d = new Date(ms)
  const day = d.getUTCDay()
  const hour = d.getUTCHours()
  if (day === 6) return 'closed_weekend'
  if (day === 0 && hour < 22) return 'closed_weekend'
  if (day === 5 && hour >= 22) return 'closed_weekend'
  return 'open'
}

function ageSecondsOf(effectiveAt: string, now: number): number {
  const effective = Date.parse(effectiveAt)
  if (!Number.isFinite(effective)) return 0
  return Math.max(0, Math.round((now - effective) / 1000))
}

function staleReasonsOf(
  base: FxStaleReason[],
  marketStatus: FxMarketStatus,
  ageSeconds: number,
): FxStaleReason[] {
  const reasons = new Set<FxStaleReason>(base)
  const limit =
    marketStatus === 'closed_weekend' ? MARKET_CLOSED_AGE_SECONDS : MARKET_OPEN_AGE_SECONDS
  if (ageSeconds > limit) reasons.add('rate_aged')
  return [...reasons]
}

async function defaultFetchJson(url: string): Promise<unknown> {
  const res = await fetch(url, { signal: AbortSignal.timeout(5000) })
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
  return res.json()
}

const deps: FxDeps = {
  fetchJson: defaultFetchJson,
  findRate: async (from, to) => {
    const mod = await import('../db/exchange-rate-queries.js')
    return mod.findRate(from, to)
  },
  envUsdCny: usdToCny,
  now: Date.now,
}

let lastGood: FxSnapshot | null = null
let lastGoodAt = 0
let inflight: Promise<FxSnapshot> | null = null
let lastRefreshError: string | null = null

async function fetchOpenErApi(now: number): Promise<UsdResolution> {
  const body = (await deps.fetchJson('https://open.er-api.com/v6/latest/USD')) as {
    result?: string
    rates?: Record<string, unknown>
    time_last_update_unix?: unknown
  }
  const usdPer = pickUsdRates(body?.rates)
  const rate = Number(usdPer['CNY'])
  if (body?.result !== 'success' || !isValidRate(rate)) {
    throw new Error('open.er-api 返回非法汇率')
  }
  const effectiveAt = unixToIso(body.time_last_update_unix) ?? isoAt(now)
  return {
    rate,
    source: 'open.er-api.com',
    usdPer,
    effectiveAt,
    effectiveAtSource: unixToIso(body.time_last_update_unix) ? 'upstream' : 'fetch_time',
    divergencePercent: null,
    fallback: false,
  }
}

async function fetchFrankfurter(now: number): Promise<UsdResolution> {
  // 取全量 USD 基准表，不只取 CNY：欧元/英镑/日元等交叉汇率共用这一份。
  const body = (await deps.fetchJson('https://api.frankfurter.app/latest?from=USD')) as {
    rates?: Record<string, unknown>
    date?: unknown
  }
  const usdPer = pickUsdRates(body?.rates)
  const rate = Number(usdPer['CNY'])
  if (!isValidRate(rate)) throw new Error('frankfurter 返回非法汇率')
  const effectiveAt = dateToIso(body.date) ?? isoAt(now)
  return {
    rate,
    source: 'frankfurter.app',
    usdPer,
    effectiveAt,
    effectiveAtSource: dateToIso(body.date) ? 'upstream' : 'fetch_time',
    divergencePercent: null,
    fallback: false,
  }
}

/** USD→CNY：两个实时源并行，偏离校验后再逐级降级 DB → env */
async function resolveUsdCny(now: number): Promise<UsdResolution> {
  const [openResult, frankResult] = await Promise.allSettled([
    fetchOpenErApi(now),
    fetchFrankfurter(now),
  ])
  const open = openResult.status === 'fulfilled' ? openResult.value : null
  const frank = frankResult.status === 'fulfilled' ? frankResult.value : null

  if (open && frank) {
    const diff = round2((Math.abs(open.rate - frank.rate) / Math.min(open.rate, frank.rate)) * 100)
    if (diff > SOURCE_DIVERGENCE_THRESHOLD) {
      logger.warn(
        `[fx-rate] 法币源偏离 ${diff}%：open.er-api=${open.rate} frankfurter=${frank.rate}，以 open.er-api 为准并标 source_divergence`,
      )
    }
    return { ...open, divergencePercent: diff }
  }
  if (open) return open
  if (frank) return frank

  if (openResult.status === 'rejected') {
    logger.warn(
      `[fx-rate] open.er-api 不可用：${String(openResult.reason).slice(0, 120)}`,
    )
  }
  if (frankResult.status === 'rejected') {
    logger.warn(
      `[fx-rate] frankfurter 不可用：${String(frankResult.reason).slice(0, 120)}`,
    )
  }

  try {
    const row = await deps.findRate('USD', 'CNY')
    const rate = Number(row?.rate)
    if (isValidRate(rate)) {
      return {
        rate,
        source: 'db:zhs_exchange_rate',
        usdPer: { USD: 1, CNY: rate },
        effectiveAt: isoAt(now),
        effectiveAtSource: 'fetch_time',
        divergencePercent: null,
        fallback: true,
      }
    }
  } catch (e) {
    logger.warn(`[fx-rate] DB 汇率读取失败：${String(e).slice(0, 120)}`)
  }
  const rate = deps.envUsdCny()
  return {
    rate,
    source: 'env:AI_PRICE_USD_TO_CNY',
    usdPer: { USD: 1, CNY: rate },
    effectiveAt: isoAt(now),
    effectiveAtSource: 'fetch_time',
    divergencePercent: null,
    fallback: true,
  }
}

/** USDT→CNY：CoinGecko 实时价 → DB → 按 USDT≈USD 锚定 */
async function resolveUsdtCny(usdCny: number, now: number): Promise<UsdtResolution> {
  try {
    const body = (await deps.fetchJson(
      'https://api.coingecko.com/api/v3/simple/price?ids=tether&vs_currencies=cny&include_last_updated_at=true',
    )) as { tether?: { cny?: unknown; last_updated_at?: unknown } }
    const rate = Number(body?.tether?.cny)
    if (isValidRate(rate)) {
      const effectiveAt = unixToIso(body.tether?.last_updated_at) ?? isoAt(now)
      return {
        rate,
        source: 'coingecko:tether/cny',
        effectiveAt,
        effectiveAtSource: unixToIso(body.tether?.last_updated_at) ? 'upstream' : 'fetch_time',
        fallback: false,
      }
    }
  } catch (e) {
    logger.warn(`[fx-rate] CoinGecko 不可用：${String(e).slice(0, 120)}`)
  }
  try {
    const row = await deps.findRate('USDT', 'CNY')
    const rate = Number(row?.rate)
    if (isValidRate(rate)) {
      return {
        rate,
        source: 'db:zhs_exchange_rate',
        effectiveAt: isoAt(now),
        effectiveAtSource: 'fetch_time',
        fallback: true,
      }
    }
  } catch (e) {
    logger.warn(`[fx-rate] USDT DB 汇率读取失败：${String(e).slice(0, 120)}`)
  }
  return {
    rate: usdCny,
    source: 'usdt-peg:USD',
    effectiveAt: isoAt(now),
    effectiveAtSource: 'fetch_time',
    fallback: true,
  }
}

function snapshotOf(
  usd: UsdResolution,
  usdt: UsdtResolution,
  now: number,
): FxSnapshot {
  const fetchedAt = isoAt(now)
  const effectiveMs = Math.min(
    Date.parse(usd.effectiveAt),
    Date.parse(usdt.effectiveAt),
  )
  const effectiveAt = Number.isFinite(effectiveMs) ? isoAt(effectiveMs) : fetchedAt
  const ageSeconds = ageSecondsOf(effectiveAt, now)
  const marketStatus = fxMarketStatusAt(now)
  const baseReasons: FxStaleReason[] = []
  if (usd.fallback || usdt.fallback) baseReasons.push('source_fallback')
  if (usd.divergencePercent !== null && usd.divergencePercent > SOURCE_DIVERGENCE_THRESHOLD) {
    baseReasons.push('source_divergence')
  }
  const staleReasons = staleReasonsOf(baseReasons, marketStatus, ageSeconds)

  // USDT 也放进同一张 USD 基准表：1 USD = cnyPer.USD / cnyPer.USDT 个 USDT。
  const usdPer = {
    ...usd.usdPer,
    USD: 1,
    CNY: round6(usd.rate),
    USDT: round6(usd.rate / usdt.rate),
  }
  return {
    base: 'CNY',
    cnyPer: { USD: round6(usd.rate), USDT: round6(usdt.rate) },
    perCny: { USD: round6(1 / usd.rate), USDT: round6(1 / usdt.rate) },
    usdPer,
    sources: { usdCny: usd.source, usdtCny: usdt.source },
    effectiveAt,
    effectiveAtSource:
      usd.effectiveAtSource === 'upstream' && usdt.effectiveAtSource === 'upstream'
        ? 'upstream'
        : 'fetch_time',
    fetchedAt,
    ageSeconds,
    marketStatus,
    stale: staleReasons.length > 0,
    staleReasons,
    sourceDivergencePercent: usd.divergencePercent,
    refreshing: false,
    ttlSeconds: Math.round(ttlMs() / 1000),
  }
}

function decorate(snap: FxSnapshot, now: number, refreshing: boolean): FxSnapshot {
  const ageSeconds = ageSecondsOf(snap.effectiveAt, now)
  const marketStatus = fxMarketStatusAt(now)
  const staleReasons = staleReasonsOf(snap.staleReasons, marketStatus, ageSeconds)
  return {
    ...snap,
    ageSeconds,
    marketStatus,
    stale: staleReasons.length > 0,
    staleReasons,
    refreshing,
  }
}

async function buildSnapshot(): Promise<FxSnapshot> {
  const now = deps.now()
  const usd = await resolveUsdCny(now)
  const usdt = await resolveUsdtCny(usd.rate, now)
  const snap = snapshotOf(usd, usdt, deps.now())
  lastGood = snap
  lastGoodAt = deps.now()
  lastRefreshError = null
  // 结构化留痕：即使没有 DB 快照表，也能从生产日志还原“当时展示了什么价、什么源、何时生效”。
  logger.info('[fx-rate] snapshot', {
    event: 'fx.snapshot',
    effectiveAt: snap.effectiveAt,
    fetchedAt: snap.fetchedAt,
    ageSeconds: snap.ageSeconds,
    marketStatus: snap.marketStatus,
    stale: snap.stale,
    staleReasons: snap.staleReasons,
    usdCny: snap.cnyPer.USD,
    usdtCny: snap.cnyPer.USDT,
    usdSource: snap.sources.usdCny,
    usdtSource: snap.sources.usdtCny,
    divergencePercent: snap.sourceDivergencePercent,
  })
  return snap
}

function startRefresh(): Promise<FxSnapshot> {
  if (inflight) return inflight
  const p = buildSnapshot().catch((e) => {
    lastRefreshError = String(e).slice(0, 200)
    logger.warn(`[fx-rate] 刷新失败：${lastRefreshError}`)
    if (lastGood) {
      return {
        ...lastGood,
        stale: true,
        staleReasons: [...new Set<FxStaleReason>([...lastGood.staleReasons, 'refresh_failed'])],
      }
    }
    throw e
  })
  inflight = p.finally(() => {
    inflight = null
  })
  return inflight
}

/**
 * 取当前汇率快照（带 TTL + single-flight + stale-while-revalidate）。
 *
 * 缓存过期时**不阻塞请求**：先返回上次快照并标 `refreshing=true`，后台刷新；
 * 只有冷启动（没有 last-good）才会等上游。这样页面首屏不会被 5s×3 的串行超时拖住。
 */
export async function getFxSnapshot(): Promise<FxSnapshot> {
  const now = deps.now()
  if (lastGood && now - lastGoodAt < ttlMs()) return decorate(lastGood, now, false)
  if (!lastGood) {
    const snap = await startRefresh()
    return decorate(snap, deps.now(), false)
  }
  void startRefresh()
  return decorate(lastGood, now, true)
}

/**
 * 取一个参考汇率报价。
 *
 * 交叉汇率统一走「1 USD = usdPer[币种]」：1 base = usdPer[quote] / usdPer[base] quote。
 * 口径：`kind` 恒为 `reference`，只服务展示与换算，不得用于扣费、下单或结算。
 */
export async function getFxQuote(base: string, quote: string): Promise<FxQuote | null> {
  const from = normalizeFxCode(base)
  const to = normalizeFxCode(quote)
  if (!from || !to) return null

  if (from === to) {
    const now = deps.now()
    return {
      base: from,
      quote: to,
      rate: 1,
      inverse: 1,
      source: 'identity',
      effectiveAt: isoAt(now),
      asOf: isoAt(now),
      ageSeconds: 0,
      marketStatus: fxMarketStatusAt(now),
      stale: false,
      staleReasons: [],
      kind: 'reference',
    }
  }

  const snap = await getFxSnapshot()
  const fromPerUsd = snap.usdPer[from]
  const toPerUsd = snap.usdPer[to]
  if (!isValidUnitRate(fromPerUsd) || !isValidUnitRate(toPerUsd)) return null
  const rate = round6(toPerUsd / fromPerUsd)
  return {
    base: from,
    quote: to,
    rate,
    inverse: round6(1 / rate),
    source:
      from === 'USDT' || to === 'USDT'
        ? `${snap.sources.usdCny} + ${snap.sources.usdtCny}`
        : snap.sources.usdCny,
    effectiveAt: snap.effectiveAt,
    asOf: snap.fetchedAt,
    ageSeconds: snap.ageSeconds,
    marketStatus: snap.marketStatus,
    stale: snap.stale,
    staleReasons: snap.staleReasons,
    kind: 'reference',
  }
}

// =============================================================================
// 测试钩子（仅供单测替换依赖/清缓存；业务代码不得调用）
// =============================================================================

/** 运维诊断用：最近一次后台刷新失败原因；成功后清空 */
export function getFxRefreshError(): string | null {
  return lastRefreshError
}

export function __setFxDepsForTest(next: Partial<FxDeps>): void {
  Object.assign(deps, next)
  lastGood = null
  lastGoodAt = 0
  inflight = null
  lastRefreshError = null
}

export function __resetFxCacheForTest(): void {
  lastGood = null
  lastGoodAt = 0
  inflight = null
  lastRefreshError = null
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
