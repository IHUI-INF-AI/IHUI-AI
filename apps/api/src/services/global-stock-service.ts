// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 全球真实股票行情服务。
 * 数据来源：东方财富免费公开行情接口（push2 / searchapi），零密钥、零费用。
 * 覆盖：A股（沪深京）、港股主板与创业板、美股（纳斯达克/纽交所/美交所）、
 * 日股、韩股、台股、英股、德股、美国粉单，以及全球主要指数。
 */

export type GlobalStockMarketKey = 'cn' | 'hk' | 'us' | 'jp' | 'kr' | 'tw' | 'uk' | 'de' | 'otc'

export type GlobalStockSort =
  'change' | 'price' | 'volume' | 'amount' | 'turnover' | 'amplitude' | 'marketCap'

export interface GlobalStockMarketDef {
  key: GlobalStockMarketKey
  name: string
  exchange: string
  currency: string
  currencySymbol: string
  fs: string
}

export interface GlobalStockQuote {
  secid: string
  code: string
  name: string
  marketKey: GlobalStockMarketKey | 'index'
  marketName: string
  currency: string
  currencySymbol: string
  price: number
  change: number
  changePct: number
  high: number | null
  low: number | null
  open: number | null
  prevClose: number | null
  volume: number
  amount: number | null
  amplitudePct: number | null
  turnoverPct: number | null
  marketCap: number | null
}

export interface GlobalStockMarketSummary {
  key: GlobalStockMarketKey
  name: string
  exchange: string
  currency: string
  currencySymbol: string
  total: number
  top: GlobalStockQuote | null
}

export interface GlobalStockOverview {
  markets: GlobalStockMarketSummary[]
  indices: GlobalStockQuote[]
  totals: {
    marketCount: number
    securityCount: number
    indexCount: number
  }
  source: string
  sourceUrl: string
  updatedAt: string
  stale: boolean
}

export interface GlobalStockListResult {
  market: GlobalStockMarketDef
  total: number
  page: number
  pageSize: number
  sort: GlobalStockSort
  order: 'asc' | 'desc'
  quotes: GlobalStockQuote[]
  source: string
  updatedAt: string
  stale: boolean
}

export interface GlobalStockSearchResult {
  query: string
  quotes: GlobalStockQuote[]
  source: string
  updatedAt: string
}

export class GlobalStockDataError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'GlobalStockDataError'
  }
}

export const GLOBAL_STOCK_MARKETS: readonly GlobalStockMarketDef[] = [
  {
    key: 'cn',
    name: 'A股',
    exchange: '沪深京交易所',
    currency: 'CNY',
    currencySymbol: '¥',
    fs: 'm:0+t:6,m:0+t:80,m:1+t:2,m:1+t:23,m:0+t:81+s:2048',
  },
  {
    key: 'hk',
    name: '港股',
    exchange: '香港交易所',
    currency: 'HKD',
    currencySymbol: 'HK$',
    fs: 'm:116+t:3,m:116+t:4',
  },
  {
    key: 'us',
    name: '美股',
    exchange: '纳斯达克 / 纽交所 / 美交所',
    currency: 'USD',
    currencySymbol: '$',
    fs: 'm:105+t:1,m:106+t:1,m:107+t:1',
  },
  {
    key: 'jp',
    name: '日股',
    exchange: '东京证券交易所',
    currency: 'JPY',
    currencySymbol: '¥',
    fs: 'm:176',
  },
  {
    key: 'kr',
    name: '韩股',
    exchange: '韩国交易所',
    currency: 'KRW',
    currencySymbol: '₩',
    fs: 'm:177',
  },
  {
    key: 'tw',
    name: '台股',
    exchange: '台湾证券交易所',
    currency: 'TWD',
    currencySymbol: 'NT$',
    fs: 'm:178',
  },
  {
    key: 'uk',
    name: '英股',
    exchange: '伦敦证券交易所',
    currency: 'GBP',
    currencySymbol: '£',
    fs: 'm:155+t:1',
  },
  {
    key: 'de',
    name: '德股',
    exchange: '德国证券交易所',
    currency: 'EUR',
    currencySymbol: '€',
    fs: 'm:185',
  },
  {
    key: 'otc',
    name: '粉单',
    exchange: '美国场外粉单市场',
    currency: 'USD',
    currencySymbol: '$',
    fs: 'm:153+t:1,m:153+t:2',
  },
] as const

export const GLOBAL_INDEX_MARKET: GlobalStockMarketDef = {
  key: 'cn',
  name: '全球指数',
  exchange: '全球主要指数',
  currency: '',
  currencySymbol: '',
  fs: 'm:100',
}

const MARKET_BY_KEY = new Map<string, GlobalStockMarketDef>(
  GLOBAL_STOCK_MARKETS.map((item) => [item.key, item]),
)

const MARKET_BY_PREFIX = new Map<string, GlobalStockMarketKey>([
  ['0', 'cn'],
  ['1', 'cn'],
  ['105', 'us'],
  ['106', 'us'],
  ['107', 'us'],
  ['116', 'hk'],
  ['153', 'otc'],
  ['155', 'uk'],
  ['176', 'jp'],
  ['177', 'kr'],
  ['178', 'tw'],
  ['185', 'de'],
])

const LIST_FIELDS = 'f12,f13,f14,f2,f3,f4,f5,f6,f7,f8,f15,f16,f17,f18,f20,f21'

const SORT_FIELDS: Record<GlobalStockSort, string> = {
  change: 'f3',
  price: 'f2',
  volume: 'f5',
  amount: 'f6',
  turnover: 'f8',
  amplitude: 'f7',
  marketCap: 'f20',
}

const PUSH2_BASE = 'https://push2.eastmoney.com/api/qt'
const SEARCH_BASE = 'https://searchapi.eastmoney.com/api/suggest/get'
const SEARCH_TOKEN = 'D43BF722C8E33BDC906FB84D85E326E8'
const SOURCE_NAME = '东方财富免费公开行情'
const SOURCE_URL = 'https://quote.eastmoney.com/'

const LIST_TTL_MS = 8_000
const OVERVIEW_TTL_MS = 15_000
const SEARCH_TTL_MS = 30_000
const MAX_CACHE_ENTRIES = 120

interface CacheEntry<T> {
  value: T
  fetchedAt: number
}

const listCache = new Map<string, CacheEntry<GlobalStockListResult>>()
const overviewCache = new Map<string, CacheEntry<GlobalStockOverview>>()
const searchCache = new Map<string, CacheEntry<GlobalStockSearchResult>>()
const inflight = new Map<string, Promise<unknown>>()

function writeCache<T>(
  cache: Map<string, CacheEntry<T>>,
  key: string,
  value: T,
  now: number,
): void {
  cache.set(key, { value, fetchedAt: now })
  while (cache.size > MAX_CACHE_ENTRIES) {
    const firstKey = cache.keys().next().value
    if (typeof firstKey !== 'string') break
    cache.delete(firstKey)
  }
}

function readCache<T>(
  cache: Map<string, CacheEntry<T>>,
  key: string,
  ttlMs: number,
  now: number,
): { value: T; stale: boolean } | null {
  const hit = cache.get(key)
  if (!hit) return null
  return { value: hit.value, stale: now - hit.fetchedAt >= ttlMs }
}

/** 测试专用：清空模块内缓存与并发请求表。 */
export function __resetGlobalStockCacheForTest(): void {
  listCache.clear()
  overviewCache.clear()
  searchCache.clear()
  inflight.clear()
}

function numOrNull(value: unknown): number | null {
  if (typeof value === 'number') return Number.isFinite(value) ? value : null
  if (typeof value === 'string') {
    const trimmed = value.trim()
    if (!trimmed || trimmed === '-' || trimmed === '--') return null
    const parsed = Number(trimmed)
    return Number.isFinite(parsed) ? parsed : null
  }
  return null
}

function numOrZero(value: unknown): number {
  return numOrNull(value) ?? 0
}

function strOf(value: unknown): string {
  return typeof value === 'string' ? value.trim() : ''
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return typeof value === 'object' && value !== null ? (value as Record<string, unknown>) : null
}

function marketDefForKey(key: GlobalStockMarketKey): GlobalStockMarketDef {
  const def = MARKET_BY_KEY.get(key)
  if (!def) throw new GlobalStockDataError(`未知股票市场：${key}`)
  return def
}

/** 把东方财富单条报价对象解析为统一结构。 */
export function parseEastmoneyQuote(raw: unknown): GlobalStockQuote | null {
  const row = asRecord(raw)
  if (!row) return null
  const code = strOf(row.f12)
  const name = strOf(row.f14)
  const prefix = String(numOrNull(row.f13) ?? '')
  if (!code || !name || !prefix) return null

  const marketKey = MARKET_BY_PREFIX.get(prefix)
  const def = marketKey ? MARKET_BY_KEY.get(marketKey) : undefined
  const isIndex = prefix === '100'
  if (!isIndex && !def) return null

  return {
    secid: `${prefix}.${code}`,
    code,
    name,
    marketKey: isIndex ? 'index' : (def?.key as GlobalStockMarketKey),
    marketName: isIndex ? '全球指数' : (def?.name ?? ''),
    currency: isIndex ? '' : (def?.currency ?? ''),
    currencySymbol: isIndex ? '' : (def?.currencySymbol ?? ''),
    price: numOrZero(row.f2),
    change: numOrZero(row.f4),
    changePct: numOrZero(row.f3),
    high: numOrNull(row.f15),
    low: numOrNull(row.f16),
    open: numOrNull(row.f17),
    prevClose: numOrNull(row.f18),
    volume: numOrZero(row.f5),
    amount: numOrNull(row.f6),
    amplitudePct: numOrNull(row.f7),
    turnoverPct: numOrNull(row.f8),
    marketCap: numOrNull(row.f20),
  }
}

/** 解析 clist 列表响应（含 total 与 diff）。 */
export function parseEastmoneyList(payload: unknown): {
  total: number
  quotes: GlobalStockQuote[]
} {
  const root = asRecord(payload)
  const data = asRecord(root?.data)
  if (!data) return { total: 0, quotes: [] }
  const total = numOrZero(data.total)
  const diff = Array.isArray(data.diff) ? data.diff : []
  const quotes: GlobalStockQuote[] = []
  for (const item of diff) {
    const quote = parseEastmoneyQuote(item)
    if (quote) quotes.push(quote)
  }
  return { total, quotes }
}

async function fetchJson(url: string, timeoutMs = 6_000): Promise<unknown> {
  let response: Response
  try {
    response = await fetch(url, {
      headers: {
        accept: 'application/json,text/plain,*/*',
        referer: SOURCE_URL,
        'user-agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36',
      },
      signal: AbortSignal.timeout(timeoutMs),
    })
  } catch (err) {
    throw new GlobalStockDataError(`全球股票行情连接失败：${(err as Error).message}`)
  }
  if (!response.ok) {
    throw new GlobalStockDataError(`全球股票行情返回异常状态 ${response.status}`)
  }
  try {
    return (await response.json()) as unknown
  } catch {
    throw new GlobalStockDataError('全球股票行情返回内容无法解析')
  }
}

function urlWith(base: string, params: Record<string, string | number>): string {
  const url = new URL(base)
  for (const [key, value] of Object.entries(params)) {
    url.searchParams.set(key, String(value))
  }
  return url.toString()
}

function clistUrl(params: {
  fs: string
  page: number
  pageSize: number
  sortField: string
  order: 'asc' | 'desc'
}): string {
  return urlWith(`${PUSH2_BASE}/clist/get`, {
    pn: params.page,
    pz: params.pageSize,
    po: params.order === 'desc' ? 1 : 0,
    np: 1,
    fltt: 2,
    invt: 2,
    fid: params.sortField,
    fs: params.fs,
    fields: LIST_FIELDS,
  })
}

async function loadList(input: {
  market: GlobalStockMarketKey
  sort: GlobalStockSort
  order: 'asc' | 'desc'
  page: number
  pageSize: number
}): Promise<GlobalStockListResult> {
  const def = marketDefForKey(input.market)
  const url = clistUrl({
    fs: def.fs,
    page: input.page,
    pageSize: input.pageSize,
    sortField: SORT_FIELDS[input.sort],
    order: input.order,
  })
  const payload = await fetchJson(url)
  const parsed = parseEastmoneyList(payload)
  return {
    market: def,
    total: parsed.total,
    page: input.page,
    pageSize: input.pageSize,
    sort: input.sort,
    order: input.order,
    quotes: parsed.quotes,
    source: SOURCE_NAME,
    updatedAt: new Date().toISOString(),
    stale: false,
  }
}

export async function listGlobalStocks(input: {
  market: GlobalStockMarketKey
  sort?: GlobalStockSort
  order?: 'asc' | 'desc'
  page?: number
  pageSize?: number
}): Promise<GlobalStockListResult> {
  const market = input.market
  marketDefForKey(market)
  const sort: GlobalStockSort = input.sort && input.sort in SORT_FIELDS ? input.sort : 'change'
  const order: 'asc' | 'desc' = input.order === 'asc' ? 'asc' : 'desc'
  const page = Math.max(1, Math.min(1000, Math.trunc(input.page ?? 1)))
  const pageSize = Math.max(1, Math.min(50, Math.trunc(input.pageSize ?? 20)))
  const key = `${market}:${sort}:${order}:${page}:${pageSize}`
  const now = Date.now()
  const cached = readCache(listCache, key, LIST_TTL_MS, now)
  if (cached && !cached.stale) return cached.value

  const pendingKey = `list:${key}`
  const existing = inflight.get(pendingKey) as Promise<GlobalStockListResult> | undefined
  if (existing) return existing

  const task = loadList({ market, sort, order, page, pageSize })
    .then((fresh) => {
      writeCache(listCache, key, fresh, Date.now())
      return fresh
    })
    .catch((err: unknown) => {
      if (cached) return { ...cached.value, stale: true }
      throw err instanceof GlobalStockDataError
        ? err
        : new GlobalStockDataError((err as Error).message)
    })
    .finally(() => {
      inflight.delete(pendingKey)
    })
  inflight.set(pendingKey, task)
  return task
}

async function loadOverview(): Promise<GlobalStockOverview> {
  const marketTasks = GLOBAL_STOCK_MARKETS.map(async (def): Promise<GlobalStockMarketSummary> => {
    try {
      const url = clistUrl({
        fs: def.fs,
        page: 1,
        pageSize: 1,
        sortField: SORT_FIELDS.change,
        order: 'desc',
      })
      const parsed = parseEastmoneyList(await fetchJson(url))
      return {
        key: def.key,
        name: def.name,
        exchange: def.exchange,
        currency: def.currency,
        currencySymbol: def.currencySymbol,
        total: parsed.total,
        top: parsed.quotes[0] ?? null,
      }
    } catch {
      return {
        key: def.key,
        name: def.name,
        exchange: def.exchange,
        currency: def.currency,
        currencySymbol: def.currencySymbol,
        total: 0,
        top: null,
      }
    }
  })

  const indicesTask = (async (): Promise<GlobalStockQuote[]> => {
    try {
      const url = clistUrl({
        fs: GLOBAL_INDEX_MARKET.fs,
        page: 1,
        pageSize: 80,
        sortField: SORT_FIELDS.change,
        order: 'desc',
      })
      const parsed = parseEastmoneyList(await fetchJson(url))
      return parsed.quotes
    } catch {
      return []
    }
  })()

  const [markets, indices] = await Promise.all([Promise.all(marketTasks), indicesTask])
  const securityCount = markets.reduce((sum, item) => sum + item.total, 0)
  return {
    markets,
    indices,
    totals: {
      marketCount: markets.length,
      securityCount,
      indexCount: indices.length,
    },
    source: SOURCE_NAME,
    sourceUrl: SOURCE_URL,
    updatedAt: new Date().toISOString(),
    stale: false,
  }
}

export async function getGlobalStockOverview(): Promise<GlobalStockOverview> {
  const key = 'overview'
  const now = Date.now()
  const cached = readCache(overviewCache, key, OVERVIEW_TTL_MS, now)
  if (cached && !cached.stale) return cached.value
  const existing = inflight.get('overview') as Promise<GlobalStockOverview> | undefined
  if (existing) return existing

  const task = loadOverview()
    .then((fresh) => {
      const scored = fresh.markets.reduce((sum, item) => sum + item.total, 0)
      if (scored === 0 && fresh.indices.length === 0) {
        if (cached) return { ...cached.value, stale: true }
        throw new GlobalStockDataError('全球股票行情暂时不可用，请稍后重试')
      }
      writeCache(overviewCache, key, fresh, Date.now())
      return fresh
    })
    .catch((err: unknown) => {
      if (cached) return { ...cached.value, stale: true }
      throw err instanceof GlobalStockDataError
        ? err
        : new GlobalStockDataError((err as Error).message)
    })
    .finally(() => {
      inflight.delete('overview')
    })
  inflight.set('overview', task)
  return task
}

const SEARCH_EXCLUDE_WORDS = [
  '债券',
  '基金',
  'ETF',
  '权证',
  '窝轮',
  '牛熊证',
  '票据',
  '优先股',
  '信托',
  '期货',
  '期权',
]

interface SearchCandidate {
  quoteId: string
  code: string
  name: string
  currency?: string
  market?: string
}

function parseSearchCandidates(payload: unknown): SearchCandidate[] {
  const root = asRecord(payload)
  const table = asRecord(root?.QuotationCodeTable)
  const rows = Array.isArray(table?.Data) ? table.Data : []
  const seen = new Set<string>()
  const out: SearchCandidate[] = []
  for (const raw of rows) {
    const row = asRecord(raw)
    if (!row) continue
    const quoteId = strOf(row.QuoteID)
    const code = strOf(row.Code)
    const name = strOf(row.Name)
    const typeName = strOf(row.SecurityTypeName)
    if (!quoteId || !code || !name) continue
    if (SEARCH_EXCLUDE_WORDS.some((word) => typeName.includes(word))) continue
    const prefix = quoteId.split('.')[0] ?? ''
    if (prefix !== '100' && !MARKET_BY_PREFIX.has(prefix)) continue
    if (seen.has(quoteId)) continue
    seen.add(quoteId)
    out.push({ quoteId, code, name })
  }
  return out
}

async function loadQuotesBySecids(secids: string[]): Promise<GlobalStockQuote[]> {
  if (secids.length === 0) return []
  const url = urlWith(`${PUSH2_BASE}/ulist.np/get`, {
    secids: secids.join(','),
    fltt: 2,
    invt: 2,
    fields: LIST_FIELDS,
  })
  const payload = await fetchJson(url)
  const parsed = parseEastmoneyList(payload)
  return parsed.quotes
}

async function loadSearch(query: string, limit: number): Promise<GlobalStockSearchResult> {
  const url = urlWith(SEARCH_BASE, {
    input: query,
    type: 14,
    token: SEARCH_TOKEN,
    count: Math.max(24, limit * 3),
  })
  let payload: unknown
  try {
    payload = await fetchJson(url, 5_000)
  } catch (err) {
    throw err instanceof GlobalStockDataError
      ? err
      : new GlobalStockDataError((err as Error).message)
  }
  const candidates = parseSearchCandidates(payload).slice(0, Math.min(20, Math.max(limit, 1)))
  if (candidates.length === 0) {
    return { query, quotes: [], source: SOURCE_NAME, updatedAt: new Date().toISOString() }
  }
  let quotes: GlobalStockQuote[] = []
  try {
    quotes = await loadQuotesBySecids(candidates.map((item) => item.quoteId))
  } catch {
    quotes = []
  }
  if (quotes.length === 0) {
    // 批量报价失败时，用搜索结果的基础信息兜底，保证搜索框还能定位到股票。
    const nowIso = new Date().toISOString()
    const fallback: GlobalStockQuote[] = candidates.map((item) => {
      const [prefix = ''] = item.quoteId.split('.')
      const isIndex = prefix === '100'
      const def = MARKET_BY_PREFIX.get(prefix)
      const market = def ? MARKET_BY_KEY.get(def) : undefined
      return {
        secid: item.quoteId,
        code: item.code,
        name: item.name,
        marketKey: isIndex ? 'index' : (market?.key ?? 'us'),
        marketName: isIndex ? '全球指数' : (market?.name ?? ''),
        currency: isIndex ? '' : (market?.currency ?? ''),
        currencySymbol: isIndex ? '' : (market?.currencySymbol ?? ''),
        price: 0,
        change: 0,
        changePct: 0,
        high: null,
        low: null,
        open: null,
        prevClose: null,
        volume: 0,
        amount: null,
        amplitudePct: null,
        turnoverPct: null,
        marketCap: null,
      }
    })
    return { query, quotes: fallback.slice(0, limit), source: SOURCE_NAME, updatedAt: nowIso }
  }
  const wanted = new Set(candidates.map((item) => item.quoteId))
  const ordered = candidates
    .map((candidate) => quotes.find((quote) => quote.secid === candidate.quoteId))
    .filter((quote): quote is GlobalStockQuote => Boolean(quote))
  // 保底：批量接口若返回了额外/顺序不同的条目，仍按候选集合过滤后补齐。
  const extras = quotes.filter(
    (quote) => wanted.has(quote.secid) && !ordered.some((q) => q.secid === quote.secid),
  )
  return {
    query,
    quotes: [...ordered, ...extras].slice(0, limit),
    source: SOURCE_NAME,
    updatedAt: new Date().toISOString(),
  }
}

export async function searchGlobalStocks(
  rawQuery: string,
  limit = 12,
): Promise<GlobalStockSearchResult> {
  const query = rawQuery.trim().slice(0, 40)
  const safeLimit = Math.max(1, Math.min(20, Math.trunc(limit)))
  if (!query)
    return { query: '', quotes: [], source: SOURCE_NAME, updatedAt: new Date().toISOString() }
  const key = `${query.toLowerCase()}:${safeLimit}`
  const now = Date.now()
  const cached = readCache(searchCache, key, SEARCH_TTL_MS, now)
  if (cached && !cached.stale) return cached.value
  const pendingKey = `search:${key}`
  const existing = inflight.get(pendingKey) as Promise<GlobalStockSearchResult> | undefined
  if (existing) return existing
  const task = loadSearch(query, safeLimit)
    .then((fresh) => {
      writeCache(searchCache, key, fresh, Date.now())
      return fresh
    })
    .catch((err: unknown) => {
      if (cached) return cached.value
      throw err instanceof GlobalStockDataError
        ? err
        : new GlobalStockDataError((err as Error).message)
    })
    .finally(() => {
      inflight.delete(pendingKey)
    })
  inflight.set(pendingKey, task)
  return task
}

export function isGlobalStockMarketKey(value: string): value is GlobalStockMarketKey {
  return MARKET_BY_KEY.has(value)
}

export function isGlobalStockSort(value: string): value is GlobalStockSort {
  return value in SORT_FIELDS
}

export { GLOBAL_STOCK_MARKETS as globalStockMarkets }
