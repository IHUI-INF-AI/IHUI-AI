// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// AIHOT v1 情报接入:精选/实时/热点/日报。旧 /api/public 已下线,本文件只使用 /api/v1。

import { normalizeSingleLineText } from '@ihui/shared/utils/trim-string'
import {
  aihotCooldownState,
  assertAihotNotCoolingDown,
  isAihotCoolingDown,
  noteAihotRateLimitStatus,
} from './aihot-rate-gate.js'
import { errorMessage } from '@ihui/shared/utils/error-messages'
import { sql } from 'drizzle-orm'
import { Agent, fetch as undiciFetch } from 'undici'
import { db } from '../db/index.js'
import { findNewsReportFetchedAt, newsStoryArchiveReportKey } from '../db/news-queries.js'
import { aiWorldItems } from '@ihui/database'
import { clampPercent } from '@ihui/shared/utils/clamp-percent'
import {
  classifyAihotCategory,
  fallbackAihotCover,
  fetchAihotCover,
  syncAihotArticles,
  type AihotArticleInput,
} from './aihot-news-articles.js'
import {
  existingReportPeriods,
  syncHotRankingToDb,
  syncHotTopicsToDb,
  syncReportToDb,
  syncStoryArchiveToDb,
  syncStoryToDb,
  type AihotHotRankingSnapshot,
  type AihotReportPayload,
  type AihotStoryPayload,
  type NewsReportKind,
} from './aihot-intelligence-sync.js'

const AIHOT_API_BASE = (process.env.AIHOT_API_BASE ?? 'https://aihot.news/api/v1').replace(
  /\/$/,
  '',
)
const AIHOT_SITE_API_BASE = (
  process.env.AIHOT_SITE_API_BASE ?? AIHOT_API_BASE.replace(/\/api\/v1$/, '/api/site')
).replace(/\/$/, '')
export const AIHOT_SITE_ORIGIN = (() => {
  try {
    return new URL(AIHOT_SITE_API_BASE).origin
  } catch {
    return 'https://aihot.news'
  }
})()
const AIHOT_UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36'

// AIHOT 是国内可直连的一手源。生产 API 默认把全局 fetch 挂在出站代理上,
// 代理一挂就会把日报/热点一起拖黑;这里用独立直连 dispatcher,不依赖进程级代理配置。
const aihotDispatcher = new Agent({
  connect: { timeout: 12_000 },
  keepAliveTimeout: 60_000,
})

export type AihotMode = 'all' | 'selected'
export type AihotWindow = '24h' | '7d' | '30d'

export interface AihotItem {
  id: string
  title: string
  originalTitle?: string | null
  summary?: string | null
  source?: { id?: string | null; name?: string | null } | null
  links?: { aihot?: string | null; original?: string | null; story?: string | null } | null
  publishedAt?: string | null
  discoveredAt?: string | null
  category?: string | null
  score?: number | null
  selected?: boolean | null
  reason?: string | null
  attribution?: { name?: string | null; url?: string | null } | null
}

interface AihotListResponse {
  items?: AihotItem[]
  count?: number
  page?: { hasMore?: boolean; nextCursor?: string | null } | null
}

interface AihotDailyReport {
  date: string
  generatedAt?: string | null
  windowStart?: string | null
  windowEnd?: string | null
  links?: { aihot?: string | null } | null
  attribution?: { name?: string | null; url?: string | null } | null
  lead?: { title?: string | null; leadParagraph?: string | null } | null
  highlights?: AihotDailyItem[]
  sections?: Array<{ label?: string | null; items?: AihotDailyItem[] }>
}

interface AihotDailyItem {
  id: string
  title: string
  summary?: string | null
  source?: { id?: string | null; name?: string | null } | null
  links?: { aihot?: string | null; original?: string | null } | null
  attribution?: { name?: string | null; url?: string | null } | null
}

export interface AihotHotTopic {
  rank: number
  id: string
  storyPublicId?: string | null
  title: string
  source?: { name?: string | null } | null
  links?: { aihot?: string | null; original?: string | null; story?: string | null } | null
  sourceCount?: number | null
  signalCount?: number | null
  participantCount?: number | null
  sourceNames?: string[]
  latestAt?: string | null
}

export interface AihotSiteHotParticipant {
  sourceId?: string | null
  name?: string | null
  kind?: string | null
  iconUrl?: string | null
}

export interface AihotSiteHotEntry {
  rank?: number | null
  story?: { publicId?: string | null; title?: string | null } | null
  heat?: number | null
  trend?: string | null
  trendPct?: number | null
  badges?: string[] | null
  participantCount?: number | null
  sourceCount?: number | null
  sourceNames?: string[] | null
  participants?: AihotSiteHotParticipant[] | null
  spark?: Array<number | null> | null
  summary?: string | null
  latest?: string | null
  cover?: { url?: string | null } | null
}

export interface AihotSiteHotResponse extends AihotHotRankingSnapshot {
  computedAt?: string | null
  windowHours?: number | null
  entries?: AihotSiteHotEntry[]
}

export interface AihotSiteStoryArchiveEntry {
  publicId: string
  title: string
  summary: string
  status: string
  sourceCount: number
  reportCount: number
  firstReportAt: string | null
  latestAt: string | null
  topics: Array<{ slug: string; name: string }>
}

export interface AihotSiteStoriesResponse {
  entries: AihotSiteStoryArchiveEntry[]
  page: number
  pageCount: number
  pageSize: number
  total: number
  latestAt: string | null
}

function absoluteAihotUrl(value: string | null | undefined): string | null {
  if (!value) return null
  const trimmed = value.trim()
  if (!trimmed) return null
  if (/^https?:\/\//i.test(trimmed)) return trimmed
  if (trimmed.startsWith('/')) return `${AIHOT_SITE_ORIGIN}${trimmed}`
  return null
}

function numOrNull(value: unknown): number | null {
  if (value === null || value === undefined || value === '') return null
  const n = Number(value)
  return Number.isFinite(n) ? n : null
}

function normalizeSiteHotEntry(entry: AihotSiteHotEntry): AihotSiteHotEntry {
  return {
    rank: Number(entry.rank ?? 0) || 0,
    story: {
      publicId: typeof entry.story?.publicId === 'string' ? entry.story.publicId : null,
      title: typeof entry.story?.title === 'string' ? entry.story.title : null,
    },
    heat: numOrNull(entry.heat),
    trend: typeof entry.trend === 'string' ? entry.trend : null,
    trendPct: numOrNull(entry.trendPct),
    badges: Array.isArray(entry.badges)
      ? entry.badges.filter((b): b is string => typeof b === 'string')
      : [],
    participantCount: Number(entry.participantCount ?? 0) || 0,
    sourceCount: Number(entry.sourceCount ?? 0) || 0,
    sourceNames: Array.isArray(entry.sourceNames)
      ? entry.sourceNames.filter((n): n is string => typeof n === 'string' && !!n.trim())
      : [],
    participants: Array.isArray(entry.participants)
      ? entry.participants
          .map((p) => ({
            sourceId: typeof p?.sourceId === 'string' ? p.sourceId : null,
            name: typeof p?.name === 'string' ? p.name : null,
            kind: typeof p?.kind === 'string' ? p.kind : null,
            iconUrl: absoluteAihotUrl(p?.iconUrl),
          }))
          .filter((p) => Boolean(p.name))
      : [],
    spark: Array.isArray(entry.spark)
      ? entry.spark.map((v) =>
          v === null || v === undefined ? null : Number.isFinite(Number(v)) ? Number(v) : null,
        )
      : [],
    summary: typeof entry.summary === 'string' ? entry.summary : null,
    latest: typeof entry.latest === 'string' ? entry.latest : null,
    cover: entry.cover?.url ? { url: absoluteAihotUrl(entry.cover.url) } : null,
  }
}

function normalizeSiteStoryArchiveEntry(
  raw: AihotSiteStoryArchiveEntry | Record<string, unknown>,
): AihotSiteStoryArchiveEntry | null {
  const entry = raw as unknown as Record<string, unknown>
  const publicId = typeof entry.publicId === 'string' ? entry.publicId.trim() : ''
  const title = typeof entry.title === 'string' ? entry.title.trim() : ''
  if (!publicId || !title) return null
  const statusRaw = typeof entry.status === 'string' ? entry.status.trim().toLowerCase() : ''
  const status =
    statusRaw === 'active' || statusRaw === 'watching' || statusRaw === 'settled'
      ? statusRaw
      : 'unknown'
  const rawTopics = Array.isArray(entry.topics) ? entry.topics : []
  const topics = rawTopics
    .map((item) => {
      const t = (item ?? {}) as Record<string, unknown>
      const slug = typeof t.slug === 'string' ? t.slug.trim() : ''
      const name = typeof t.name === 'string' ? t.name.trim() : ''
      return slug && name ? { slug, name } : null
    })
    .filter((t): t is { slug: string; name: string } => Boolean(t))
  return {
    publicId,
    title,
    summary: typeof entry.summary === 'string' ? entry.summary.trim() : '',
    status,
    sourceCount: Math.max(0, Number(entry.sourceCount ?? 0) || 0),
    reportCount: Math.max(0, Number(entry.reportCount ?? 0) || 0),
    firstReportAt: typeof entry.firstReportAt === 'string' ? entry.firstReportAt : null,
    latestAt: typeof entry.latestAt === 'string' ? entry.latestAt : null,
    topics,
  }
}

function normalizeSiteStoriesResponse(
  raw: Partial<AihotSiteStoriesResponse> | null | undefined,
  fallbackPage: number,
): AihotSiteStoriesResponse {
  const entries = (Array.isArray(raw?.entries) ? raw.entries : [])
    .map(normalizeSiteStoryArchiveEntry)
    .filter((entry): entry is AihotSiteStoryArchiveEntry => Boolean(entry))
  const page = Math.max(1, Number(raw?.page ?? fallbackPage) || fallbackPage)
  const pageSize = Math.max(1, Number(raw?.pageSize ?? 0) || 30)
  const pageCount = Math.max(
    1,
    Number(raw?.pageCount ?? 0) ||
      Math.max(1, Math.ceil((Number(raw?.total ?? 0) || 0) / pageSize)),
  )
  return {
    entries,
    page,
    pageCount,
    pageSize,
    total: Math.max(entries.length, Number(raw?.total ?? 0) || 0),
    latestAt: typeof raw?.latestAt === 'string' ? raw.latestAt : (entries[0]?.latestAt ?? null),
  }
}

const siteStoriesPageCache = new Map<number, { data: AihotSiteStoriesResponse; at: number }>()
const SITE_STORIES_PAGE_CACHE_MAX = 24

/** 读取 AIHOT 事件库单页快照；60s 内存缓存，失败时回落到最近 15 分钟缓存。 */
export async function fetchAihotSiteStoriesPage(
  page: number,
  opts: { fresh?: boolean } = {},
): Promise<AihotSiteStoriesResponse | null> {
  const safePage = Math.max(1, Math.floor(Number(page) || 1))
  const cached = siteStoriesPageCache.get(safePage)
  if (!opts.fresh && cached && Date.now() - cached.at < 60_000) return cached.data
  try {
    const raw = await aihotSiteGet<Partial<AihotSiteStoriesResponse>>(
      `/stories?page=${encodeURIComponent(String(safePage))}`,
    )
    const data = normalizeSiteStoriesResponse(raw, safePage)
    if (data.entries.length === 0) throw new Error('AIHOT site stories returned 0 entries')
    if (
      siteStoriesPageCache.size >= SITE_STORIES_PAGE_CACHE_MAX &&
      !siteStoriesPageCache.has(safePage)
    ) {
      const oldestKey = siteStoriesPageCache.keys().next().value
      if (oldestKey !== undefined) siteStoriesPageCache.delete(oldestKey)
    }
    siteStoriesPageCache.set(safePage, { data, at: Date.now() })
    return data
  } catch {
    if (cached && Date.now() - cached.at < 15 * 60_000) return cached.data
    return null
  }
}

/** 拉取 AIHOT 事件库全部页面（当前 91 页/约 2718 个事件），并发 4 + 3 次重试，任缺一页返回 null。 */
export async function fetchAihotSiteStoriesArchive(): Promise<AihotSiteStoriesResponse | null> {
  const first = await fetchAihotSiteStoriesPage(1, { fresh: true })
  if (!first || first.entries.length === 0) return null
  const pageCount = Math.max(1, first.pageCount)
  if (pageCount <= 1) {
    return {
      ...first,
      entries: first.entries,
      page: 1,
      pageCount: 1,
      total: Math.max(first.total, first.entries.length),
    }
  }
  const byPage = new Map<number, AihotSiteStoryArchiveEntry[]>()
  byPage.set(1, first.entries)
  let failedCount = 0
  await mapWithConcurrency(
    Array.from({ length: pageCount - 1 }, (_, index) => index + 2),
    4,
    async (page) => {
      let pageData: AihotSiteStoriesResponse | null = null
      for (let attempt = 0; attempt < 3 && !pageData; attempt += 1) {
        pageData = await fetchAihotSiteStoriesPage(page, { fresh: true })
        if (!pageData && attempt < 2) {
          await new Promise((resolve) => setTimeout(resolve, 300 * (attempt + 1)))
        }
      }
      if (pageData) byPage.set(page, pageData.entries)
      else failedCount += 1
    },
  )
  if (failedCount > 0) return null
  const entries: AihotSiteStoryArchiveEntry[] = []
  for (let page = 1; page <= pageCount; page += 1) {
    entries.push(...(byPage.get(page) ?? []))
  }
  return {
    entries,
    page: 1,
    pageCount,
    pageSize: first.pageSize,
    total: entries.length,
    latestAt: first.latestAt ?? entries[0]?.latestAt ?? null,
  }
}

let storyArchiveSyncInFlight: Promise<number> | null = null

/** 立即同步事件库全量快照（并发去重）；成功返回归档事件数，失败返回 0。 */
export async function ensureAihotStoryArchiveSnapshot(): Promise<number> {
  if (!storyArchiveSyncInFlight) {
    storyArchiveSyncInFlight = (async () => {
      const archive = await fetchAihotSiteStoriesArchive()
      if (!archive || archive.entries.length === 0) return 0
      const ok = await syncStoryArchiveToDb(archive)
      return ok ? archive.entries.length : 0
    })().finally(() => {
      storyArchiveSyncInFlight = null
    })
  }
  return storyArchiveSyncInFlight
}

const CATEGORY_MAP: Record<string, string> = {
  'ai-models': 'model',
  'ai-products': 'product',
  industry: 'industry',
  paper: 'paper',
  tip: 'tip',
  opinion: 'opinion',
}

const CATEGORY_LABEL: Record<string, string> = {
  model: '模型',
  product: '产品',
  industry: '行业',
  paper: '论文',
  tip: '技巧',
  opinion: '观点',
}

function timeout(ms: number): AbortSignal {
  if (typeof AbortSignal !== 'undefined' && 'timeout' in AbortSignal) {
    return AbortSignal.timeout(ms)
  }
  const controller = new AbortController()
  setTimeout(() => controller.abort(), ms)
  return controller.signal
}

async function aihotGet<T>(path: string, params?: Record<string, string | number>): Promise<T> {
  assertAihotNotCoolingDown()
  const qs = new URLSearchParams()
  for (const [key, value] of Object.entries(params ?? {})) {
    if (value !== undefined && value !== null && value !== '') qs.set(key, String(value))
  }
  const url = `${AIHOT_API_BASE}${path}${qs.size ? `?${qs.toString()}` : ''}`
  const res = await undiciFetch(url, {
    headers: { 'User-Agent': AIHOT_UA, Accept: 'application/json' },
    signal: timeout(12_000),
    dispatcher: aihotDispatcher,
  })
  if (!res.ok) {
    noteAihotRateLimitStatus(res.status, res.headers.get('retry-after'), path)
    throw new Error(`AIHOT ${path} HTTP ${res.status}`)
  }
  return (await res.json()) as T
}

async function aihotSiteGet<T>(path: string): Promise<T> {
  assertAihotNotCoolingDown()
  const url = `${AIHOT_SITE_API_BASE}${path}`
  const res = await undiciFetch(url, {
    headers: { 'User-Agent': AIHOT_UA, Accept: 'application/json' },
    signal: timeout(12_000),
    dispatcher: aihotDispatcher,
  })
  if (!res.ok) {
    noteAihotRateLimitStatus(res.status, res.headers.get('retry-after'), path)
    throw new Error(`AIHOT site ${path} HTTP ${res.status}`)
  }
  return (await res.json()) as T
}

let siteHotCache: { data: AihotSiteHotResponse; at: number } | null = null

/** 读取 AIHOT site 热点接口的富字段；60s 缓存，失败时回落到最近 15 分钟缓存。 */
export async function fetchAihotSiteHot(
  opts: { fresh?: boolean } = {},
): Promise<AihotSiteHotResponse | null> {
  if (!opts.fresh && siteHotCache && Date.now() - siteHotCache.at < 60_000) {
    return siteHotCache.data
  }
  try {
    const raw = await aihotSiteGet<AihotSiteHotResponse>('/hot')
    const entries = (Array.isArray(raw.entries) ? raw.entries : [])
      .map(normalizeSiteHotEntry)
      .filter((e) => Boolean(e.story?.publicId && e.story?.title))
    if (entries.length === 0) throw new Error('AIHOT site hot returned 0 entries')
    const data: AihotSiteHotResponse = {
      computedAt: typeof raw.computedAt === 'string' ? raw.computedAt : new Date().toISOString(),
      windowHours: Number(raw.windowHours ?? 48) || 48,
      entries,
    }
    siteHotCache = { data, at: Date.now() }
    return data
  } catch {
    if (siteHotCache && Date.now() - siteHotCache.at < 15 * 60_000) return siteHotCache.data
    return null
  }
}

/** 读取 AIHOT site 事件详情富数据（heat 曲线 / developments / 一手信源 / topics）。 */
export async function fetchAihotSiteStory(
  storyPublicId: string,
): Promise<AihotStoryPayload | null> {
  try {
    const raw = await aihotSiteGet<AihotStoryPayload & { story?: AihotStoryPayload }>(
      `/stories/${encodeURIComponent(storyPublicId)}`,
    )
    const story = raw.story && typeof raw.story === 'object' ? raw.story : raw
    if (!story || typeof story !== 'object' || !story.publicId) return null
    return story
  } catch {
    return null
  }
}

export async function fetchAihotItemsPage(opts: {
  mode?: AihotMode
  window?: AihotWindow
  category?: string
  q?: string
  limit?: number
  cursor?: string | null
}): Promise<{ items: AihotItem[]; hasMore: boolean; nextCursor: string | null; count: number }> {
  const data = await aihotGet<AihotListResponse>('/items', {
    mode: opts.mode ?? 'all',
    window: opts.window ?? '24h',
    category: opts.category ?? '',
    q: opts.q ?? '',
    limit: Math.min(Math.max(opts.limit ?? 100, 1), 100),
    cursor: opts.cursor ?? '',
    lang: 'zh',
  })
  return {
    items: Array.isArray(data.items) ? data.items : [],
    hasMore: Boolean(data.page?.hasMore),
    nextCursor: data.page?.nextCursor ?? null,
    count: Number(data.count ?? data.items?.length ?? 0),
  }
}

const DAILY_CACHE_TTL = 6 * 60 * 60_000
const TOPICS_CACHE_TTL = 60 * 60_000

// 上游偶发抖动时,继续展示最近一次成功拿到的日报/热点,避免整块情报头版变空。
let lastDaily: { data: AihotDailyReport; at: number } | null = null
let lastTopics: { data: AihotHotTopic[]; at: number } | null = null

const REPORT_PATH: Record<NewsReportKind, string> = {
  daily: '/dailies/latest',
  weekly: '/weeklies/latest',
  monthly: '/monthlies/latest',
}

export async function fetchAihotReport(kind: NewsReportKind): Promise<AihotReportPayload | null> {
  try {
    const data = await aihotGet<{ report?: AihotReportPayload | null }>(REPORT_PATH[kind])
    return data.report ?? null
  } catch {
    return null
  }
}

const REPORT_INDEX_PATH: Record<NewsReportKind, string> = {
  daily: '/dailies',
  weekly: '/weeklies',
  monthly: '/monthlies',
}
const REPORT_INDEX_LIMIT: Record<NewsReportKind, number> = {
  daily: 180,
  weekly: 60,
  monthly: 60,
}
const REPORT_PERIOD_FIELD: Record<NewsReportKind, 'date' | 'week' | 'month'> = {
  daily: 'date',
  weekly: 'week',
  monthly: 'month',
}
/** 往期日报铺满 180 期后不再重复抓归档索引，日常只同步最新一期。 */
const REPORT_ARCHIVE_TARGET = 180

interface AihotReportIndexItem {
  date?: string | null
  week?: string | null
  month?: string | null
}

export interface AihotReportArchiveResult {
  synced: number
  skipped: number
  failed: number
  errors: string[]
}

/**
 * 断点续补日报/周报/月报往期归档：以站内已落库期号做差集，只抓缺的那几期。
 * 小并发 + 间隙节流，避免触发上游限流；被限流冷却时立即收手，下次同步从缺口继续。
 */
export async function backfillAihotReportArchive(opts: {
  kinds?: NewsReportKind[]
  concurrency?: number
  delayMs?: number
  /** 单轮最多发多少次详情请求：上游按小时限流 150 次，给日常同步留足余量。 */
  maxPerRun?: number
} = {}): Promise<AihotReportArchiveResult> {
  const kinds = opts.kinds ?? (['daily', 'weekly', 'monthly'] as const)
  const concurrency = Math.max(1, Math.min(opts.concurrency ?? 2, 4))
  const delayMs = Math.max(0, opts.delayMs ?? 80)
  const maxPerRun = Math.max(1, opts.maxPerRun ?? 12)
  let synced = 0
  let skipped = 0
  let failed = 0
  let requested = 0
  const errors: string[] = []
  for (const kind of kinds) {
    if (isAihotCoolingDown() || requested >= maxPerRun) break
    let existing = new Set<string>()
    try {
      existing = await existingReportPeriods(kind)
    } catch (err) {
      errors.push(`report-archive existing ${kind}: ${errorMessage(err)}`)
      continue
    }
    let items: AihotReportIndexItem[] = []
    try {
      const data = await aihotGet<{ items?: AihotReportIndexItem[] }>(REPORT_INDEX_PATH[kind], {
        limit: REPORT_INDEX_LIMIT[kind],
      })
      items = Array.isArray(data.items) ? data.items : []
    } catch (err) {
      errors.push(`report-archive index ${kind}: ${errorMessage(err)}`)
      continue
    }
    const periodField = REPORT_PERIOD_FIELD[kind]
    const targets = items
      .map((item) => normalizeSingleLineText(item?.[periodField] ?? ''))
      .filter((period, index, arr) => Boolean(period) && arr.indexOf(period) === index)
    let cursor = 0
    let stopped = false
    const worker = async () => {
      while (!stopped) {
        const period = targets[cursor]
        cursor += 1
        if (!period) return
        if (existing.has(period)) {
          skipped += 1
          continue
        }
        if (requested >= maxPerRun) {
          stopped = true
          return
        }
        if (isAihotCoolingDown()) {
          stopped = true
          errors.push(`report-archive ${kind}: ${aihotCooldownState().reason || '上游限流冷却中'}`)
          return
        }
        requested += 1
        try {
          const detail = await aihotGet<{ report?: AihotReportPayload | null }>(
            `${REPORT_INDEX_PATH[kind]}/${encodeURIComponent(period)}`,
          )
          if (detail.report && (await syncReportToDb(kind, detail.report))) {
            synced += 1
            existing.add(period)
          } else {
            failed += 1
          }
        } catch (err) {
          failed += 1
          errors.push(`report-archive ${kind}/${period}: ${errorMessage(err)}`)
          if (isAihotCoolingDown()) stopped = true
        }
        if (delayMs > 0 && !stopped) await new Promise((resolve) => setTimeout(resolve, delayMs))
      }
    }
    await Promise.all(Array.from({ length: Math.min(concurrency, Math.max(1, targets.length)) }, worker))
  }
  return { synced, skipped, failed, errors }
}

export async function fetchAihotStory(storyPublicId: string): Promise<AihotStoryPayload | null> {
  try {
    const data = await aihotGet<{ story?: AihotStoryPayload | null }>(
      `/stories/${encodeURIComponent(storyPublicId)}`,
    )
    return data.story ?? null
  } catch {
    return null
  }
}

/** 同步热点榜与日报/周报/月报快照到站内表；单块失败不拖垮资讯主同步。 */
export async function syncAihotIntelligence(): Promise<{
  hotTopics: number
  storiesEnriched: number
  storyArchive: number
  reportArchive: number
  reports: Record<NewsReportKind, boolean>
  errors: string[]
}> {
  const errors: string[] = []
  let hotTopics = 0
  let storiesEnriched = 0
  let storyArchive = 0
  let reportArchive = 0
  const reports: Record<NewsReportKind, boolean> = {
    daily: false,
    weekly: false,
    monthly: false,
  }
  // 上游限流冷却期内整轮跳过：一次都不再发请求，直接用库里的上一份快照兜底。
  if (isAihotCoolingDown()) {
    errors.push(`cooldown: ${aihotCooldownState().reason || 'AIHOT 限流冷却中'}`)
    return { hotTopics, storiesEnriched, storyArchive, reportArchive, reports, errors }
  }
  try {
    const [v1Topics, siteHot] = await Promise.all([
      fetchAihotHotTopics(10),
      fetchAihotSiteHot({ fresh: true }),
    ])
    let topics: AihotHotTopic[] = v1Topics
    const rankingEntries = siteHot?.entries ?? []
    if (rankingEntries.length > 0) {
      await syncHotRankingToDb(siteHot)
      const v1ByStory = new Map<string, AihotHotTopic>()
      for (const topic of v1Topics) {
        const id = String(topic.storyPublicId ?? '').trim()
        if (id) v1ByStory.set(id, topic)
      }
      const mergedTopics = rankingEntries
        .slice(0, 10)
        .map((entry, idx): AihotHotTopic | null => {
          const storyId = String(entry.story?.publicId ?? '').trim()
          const existing = v1ByStory.get(storyId)
          const title = String(entry.story?.title ?? existing?.title ?? '').trim()
          if (!storyId || !title) return null
          const sourceNames =
            entry.sourceNames && entry.sourceNames.length > 0
              ? entry.sourceNames
              : (existing?.sourceNames ?? [])
          return {
            rank: Number(entry.rank ?? idx + 1) || idx + 1,
            id: existing?.id || storyId,
            storyPublicId: storyId,
            title,
            source: existing?.source ?? (sourceNames[0] ? { name: sourceNames[0] } : null),
            links: existing?.links ?? {
              aihot: `${AIHOT_SITE_ORIGIN}/story/${storyId}`,
              story: `${AIHOT_SITE_ORIGIN}/story/${storyId}`,
            },
            sourceCount: Number(entry.sourceCount ?? existing?.sourceCount ?? 0) || 0,
            signalCount: Number(existing?.signalCount ?? 0) || 0,
            participantCount:
              Number(entry.participantCount ?? existing?.participantCount ?? 0) || 0,
            sourceNames,
            latestAt: existing?.latestAt ?? null,
          }
        })
        .filter((topic): topic is AihotHotTopic => Boolean(topic))
      if (mergedTopics.length > 0) topics = mergedTopics
    }
    if (topics.length > 0) {
      hotTopics = await syncHotTopicsToDb(topics)
      // 拉取事件详情：既拿综述/报道链接（v1），也拿热度曲线/核心进展/一手信源（site 富数据）。
      const storyIds = topics
        .map((t) => t.storyPublicId?.trim())
        .filter((id): id is string => Boolean(id))
      for (let i = 0; i < storyIds.length; i += 4) {
        if (isAihotCoolingDown()) {
          errors.push(`story-details skipped: ${aihotCooldownState().reason}`)
          break
        }
        const batch = storyIds.slice(i, i + 4)
        const settled = await Promise.allSettled(
          batch.map(async (id) => {
            const [site, v1] = await Promise.all([fetchAihotSiteStory(id), fetchAihotStory(id)])
            if (!site && !v1) return null
            return { ...(v1 ?? {}), ...(site ?? {}), publicId: id } as AihotStoryPayload
          }),
        )
        for (const item of settled) {
          if (item.status === 'fulfilled' && item.value) {
            try {
              await syncStoryToDb(item.value)
              storiesEnriched += 1
            } catch (err) {
              errors.push(`story: ${errorMessage(err)}`)
            }
          }
        }
      }
    }
  } catch (err) {
    errors.push(`hot-topics: ${errorMessage(err)}`)
  }
  for (const kind of ['daily', 'weekly', 'monthly'] as const) {
    if (isAihotCoolingDown()) {
      errors.push(`reports skipped: ${aihotCooldownState().reason}`)
      break
    }
    try {
      const report = await fetchAihotReport(kind)
      reports[kind] = await syncReportToDb(kind, report)
    } catch (err) {
      errors.push(`${kind}: ${errorMessage(err)}`)
    }
  }
  // 往期日报/周报/月报归档：站内不足 180 期时断点续补，补齐后日常同步零额外请求。
  try {
    const dailyExisting = await existingReportPeriods('daily')
    if (dailyExisting.size < REPORT_ARCHIVE_TARGET && !isAihotCoolingDown()) {
      const archive = await backfillAihotReportArchive()
      reportArchive = archive.synced
      errors.push(...archive.errors)
    }
  } catch (err) {
    errors.push(`report-archive: ${errorMessage(err)}`)
  }
  // 事件库全量档案（约 91 页 / 2700+ 事件）6 小时刷新一次；其余同步轮次只读时间戳，不重复拉全量。
  try {
    const fetchedAt = await findNewsReportFetchedAt(newsStoryArchiveReportKey())
    const stale = !fetchedAt || Date.now() - fetchedAt.getTime() > 6 * 60 * 60_000
    if (stale && !isAihotCoolingDown()) storyArchive = await ensureAihotStoryArchiveSnapshot()
  } catch (err) {
    errors.push(`story-archive: ${errorMessage(err)}`)
  }
  return { hotTopics, storiesEnriched, storyArchive, reportArchive, reports, errors }
}

export async function fetchAihotDaily(): Promise<AihotDailyReport | null> {
  try {
    const data = await aihotGet<{ report?: AihotDailyReport | null }>('/dailies/latest')
    if (data.report) lastDaily = { data: data.report, at: Date.now() }
    return data.report ?? null
  } catch {
    if (lastDaily && Date.now() - lastDaily.at < DAILY_CACHE_TTL) return lastDaily.data
    return null
  }
}

export async function fetchAihotHotTopics(limit = 10): Promise<AihotHotTopic[]> {
  try {
    const data = await aihotGet<{ items?: AihotHotTopic[] }>('/hot-topics')
    const items = (data.items ?? []).slice(0, Math.max(1, Math.min(limit, 20)))
    if (items.length > 0) lastTopics = { data: items, at: Date.now() }
    return items
  } catch {
    if (lastTopics && Date.now() - lastTopics.at < TOPICS_CACHE_TTL) return lastTopics.data
    return []
  }
}

export interface AihotBrief {
  updatedAt: string
  daily: {
    date: string
    generatedAt: string | null
    url: string
    lead: { title: string; summary: string }
    highlights: Array<{
      id: string
      title: string
      summary: string
      sourceName: string
      url: string
      originalUrl: string
    }>
  } | null
  hotTopics: Array<{
    rank: number
    id: string
    title: string
    sourceName: string
    sourceCount: number
    signalCount: number
    participantCount: number
    sourceNames: string[]
    latestAt: string | null
    url: string
    originalUrl: string
    storyUrl: string
  }>
  degraded: boolean
}

let briefCache: { data: AihotBrief; expires: number } | null = null

export async function getAihotBrief(): Promise<AihotBrief> {
  if (briefCache && briefCache.expires > Date.now()) return briefCache.data

  const [daily, topics] = await Promise.all([fetchAihotDaily(), fetchAihotHotTopics(8)])
  const updatedAt = new Date().toISOString()
  const brief: AihotBrief = {
    updatedAt,
    daily: daily
      ? {
          date: daily.date,
          generatedAt: daily.generatedAt ?? null,
          url: daily.links?.aihot ?? 'https://aihot.news',
          lead: {
            title: daily.lead?.title ?? 'AIHOT 今日情报',
            summary: daily.lead?.leadParagraph ?? '',
          },
          highlights: (daily.highlights ?? []).slice(0, 4).map((item) => ({
            id: item.id,
            title: item.title,
            summary: item.summary ?? '',
            sourceName: item.source?.name ?? 'AIHOT',
            url: item.links?.aihot ?? item.attribution?.url ?? 'https://aihot.news',
            originalUrl: item.links?.original ?? '',
          })),
        }
      : null,
    hotTopics: topics.map((topic) => ({
      rank: Number(topic.rank ?? 0),
      id: topic.id,
      title: topic.title,
      sourceName: topic.source?.name ?? 'AIHOT',
      sourceCount: Number(topic.sourceCount ?? 0),
      signalCount: Number(topic.signalCount ?? 0),
      participantCount: Number(topic.participantCount ?? 0),
      sourceNames: Array.isArray(topic.sourceNames)
        ? topic.sourceNames.filter((name): name is string => typeof name === 'string').slice(0, 8)
        : [],
      latestAt: topic.latestAt ?? null,
      url: topic.links?.aihot ?? 'https://aihot.news',
      originalUrl: topic.links?.original ?? '',
      storyUrl: topic.links?.story ?? '',
    })),
    degraded: !daily && topics.length === 0,
  }

  // 热点/日报变化慢,5 分钟缓存足够;失败也缓存 1 分钟,避免把上游打爆。
  briefCache = { data: brief, expires: Date.now() + (brief.degraded ? 60_000 : 300_000) }
  return brief
}

const cleanText = normalizeSingleLineText

function parseDate(value: string | null | undefined): Date | null {
  if (!value) return null
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? null : date
}

function toRow(
  item: AihotItem,
  coverImage: string | null = null,
): typeof aiWorldItems.$inferInsert | null {
  const originalUrl = item.links?.original?.trim() || ''
  const aihotUrl = item.links?.aihot?.trim() || ''
  const sourceUrl = originalUrl || aihotUrl
  if (!sourceUrl || !item.title) return null

  const category = item.category ? (CATEGORY_MAP[item.category] ?? item.category) : 'industry'
  const sourceName = cleanText(item.source?.name, 200) || 'AIHOT'
  const now = new Date()
  const summary = cleanText(item.summary, 1000) || cleanText(item.title, 1000)
  const reason = cleanText(item.reason, 1000)
  const content = [summary, reason && reason !== summary ? `入选理由：${reason}` : '']
    .filter(Boolean)
    .join('\n\n')

  return {
    kind: 'news',
    title: cleanText(item.title, 500),
    summary,
    content,
    slug: item.id,
    url: originalUrl || aihotUrl,
    coverImage,
    source: 'AIHOT',
    sourceUrl,
    publishedAt: parseDate(item.publishedAt),
    fetchedAt: now,
    metadata: {
      provider: 'AIHOT',
      aihotId: item.id,
      aihotUrl: aihotUrl || `https://aihot.news/items/${item.id}`,
      originalUrl,
      originalTitle: item.originalTitle ?? null,
      newsCategory: category,
      newsCategoryLabel: CATEGORY_LABEL[category] ?? '行业',
      selected: Boolean(item.selected),
      reason: reason || null,
      score: Number(item.score ?? 0),
      sourceName,
      sourceId: item.source?.id ?? null,
      attribution: item.attribution ?? { name: 'AIHOT', url: aihotUrl },
      storyUrl: item.links?.story ?? null,
      storyPublicId: item.links?.story
        ? item.links.story.replace(/\/+$/, '').split('/').pop() || null
        : null,
      language: 'zh',
    },
    trendingScore: Number.isFinite(Number(item.score)) ? clampPercent(Number(item.score)) : null,
    trendingMetrics: {
      aihotScore: Number(item.score ?? 0),
      selected: Boolean(item.selected),
    },
    trendingUpdatedAt: now,
    status: 1,
    updatedAt: now,
  }
}

export interface AihotSyncResult {
  fetched: number
  unique: number
  upserted: number
  selected: number
  latestAt: string | null
  articlesInserted: number
  articlesUpdated: number
  articlesSkipped: number
  articlesFailed: number
  coversResolved: number
  hotTopics: number
  reportsSynced: number
  reportArchiveSynced: number
  errors: string[]
}

async function mapWithConcurrency<T>(
  list: T[],
  concurrency: number,
  worker: (item: T) => Promise<void>,
): Promise<void> {
  let index = 0
  const runners = Array.from({ length: Math.min(concurrency, list.length) }, async () => {
    while (index < list.length) {
      const current = list[index]
      index += 1
      if (current !== undefined) await worker(current)
    }
  })
  await Promise.all(runners)
}

export async function syncAihotNews(opts: { full7d?: boolean } = {}): Promise<AihotSyncResult> {
  const items = new Map<string, AihotItem>()
  const errors: string[] = []

  async function collect(mode: AihotMode, window: AihotWindow, maxPages: number) {
    let cursor: string | null = null
    for (let page = 0; page < maxPages; page += 1) {
      try {
        const data = await fetchAihotItemsPage({ mode, window, limit: 100, cursor })
        for (const item of data.items) {
          const key = item.links?.original || item.links?.aihot || item.id
          items.set(key, item)
        }
        if (!data.hasMore || !data.nextCursor) break
        cursor = data.nextCursor
      } catch (err) {
        errors.push(`${mode}/${window}: ${errorMessage(err)}`)
        break
      }
    }
  }

  // 精选 7d 是一手骨架;24h 全量保证“最新”;首次/手动补齐 7d 全量保证“最全”。
  await collect('selected', '7d', 1)
  await collect('all', '24h', 1)
  if (opts.full7d) await collect('all', '7d', 6)

  const itemList = Array.from(items.values()).filter((item) => {
    const originalUrl = item.links?.original?.trim() || ''
    const aihotUrl = item.links?.aihot?.trim() || ''
    return Boolean(item.title && (originalUrl || aihotUrl))
  })

  // 只为最近 64 条抓远程 og:image(并发 8, 单站 3.5s 超时),与主资讯流按时间倒序的首屏一致;
  // 其余用分类默认封面,避免每十分钟一轮同步被慢站点拖住;封面始终存远程直链,不占本地磁盘。
  const coverTargets = [...itemList]
    .sort(
      (a, b) =>
        (parseDate(b.publishedAt)?.getTime() ?? 0) - (parseDate(a.publishedAt)?.getTime() ?? 0),
    )
    .slice(0, 64)
  const remoteCoverById = new Map<string, string>()
  await mapWithConcurrency(coverTargets, 8, async (item) => {
    const cover = await fetchAihotCover(item)
    if (cover) remoteCoverById.set(item.id, cover)
  })

  const rows: Array<typeof aiWorldItems.$inferInsert> = []
  const articleInputs: AihotArticleInput[] = []
  const seen = new Set<string>()
  let selected = 0
  for (const item of itemList) {
    if (item.selected) selected += 1
    const remoteCover = remoteCoverById.get(item.id) ?? null
    const cover = remoteCover ?? fallbackAihotCover(classifyAihotCategory(item))
    const row = toRow(item, cover)
    if (!row?.sourceUrl || seen.has(row.sourceUrl)) continue
    seen.add(row.sourceUrl)
    rows.push(row)
    articleInputs.push({ item, remoteCover })
  }

  let upserted = 0
  for (let i = 0; i < rows.length; i += 50) {
    const chunk = rows.slice(i, i + 50)
    await db
      .insert(aiWorldItems)
      .values(chunk)
      .onConflictDoUpdate({
        target: [aiWorldItems.kind, aiWorldItems.sourceUrl],
        set: {
          title: sql`excluded.title`,
          summary: sql`excluded.summary`,
          content: sql`excluded.content`,
          slug: sql`excluded.slug`,
          url: sql`excluded.url`,
          source: sql`excluded.source`,
          publishedAt: sql`excluded.published_at`,
          fetchedAt: sql`excluded.fetched_at`,
          metadata: sql`excluded.metadata`,
          trendingScore: sql`excluded.trending_score`,
          trendingMetrics: sql`excluded.trending_metrics`,
          trendingUpdatedAt: sql`excluded.trending_updated_at`,
          status: sql`excluded.status`,
          updatedAt: sql`excluded.updated_at`,
        },
      })
    upserted += chunk.length
  }

  let articlesInserted = 0
  let articlesUpdated = 0
  let articlesSkipped = 0
  let articlesFailed = 0
  try {
    const mirror = await syncAihotArticles(articleInputs)
    articlesInserted = mirror.inserted
    articlesUpdated = mirror.updated
    articlesSkipped = mirror.skipped
    articlesFailed = mirror.failed
    if (mirror.failed > 0) errors.push(`news_articles mirror failed: ${mirror.failed}`)
  } catch (err) {
    errors.push(`news_articles mirror: ${errorMessage(err)}`)
  }

  let hotTopics = 0
  let reportsSynced = 0
  let reportArchiveSynced = 0
  try {
    const intel = await syncAihotIntelligence()
    hotTopics = intel.hotTopics
    reportsSynced = Object.values(intel.reports).filter(Boolean).length
    reportArchiveSynced = intel.reportArchive
    errors.push(...intel.errors)
  } catch (err) {
    errors.push(`intelligence: ${errorMessage(err)}`)
  }

  const latestAt =
    rows
      .map((row) => (row.publishedAt instanceof Date ? row.publishedAt.toISOString() : null))
      .filter((value): value is string => Boolean(value))
      .sort()
      .at(-1) ?? null

  return {
    fetched: itemList.length,
    unique: rows.length,
    upserted,
    selected,
    latestAt,
    articlesInserted,
    articlesUpdated,
    articlesSkipped,
    articlesFailed,
    coversResolved: remoteCoverById.size,
    hotTopics,
    reportsSynced,
    reportArchiveSynced,
    errors,
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
