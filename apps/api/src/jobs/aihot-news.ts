// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// AIHOT v1 情报接入:精选/实时/热点/日报。旧 /api/public 已下线,本文件只使用 /api/v1。

import { sql } from 'drizzle-orm'
import { Agent, fetch as undiciFetch } from 'undici'
import { db } from '../db/index.js'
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
  syncHotTopicsToDb,
  syncReportToDb,
  syncStoryToDb,
  type AihotReportPayload,
  type AihotStoryPayload,
  type NewsReportKind,
} from './aihot-intelligence-sync.js'

const AIHOT_API_BASE = (process.env.AIHOT_API_BASE ?? 'https://aihot.news/api/v1').replace(
  /\/$/,
  '',
)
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
  if (!res.ok) throw new Error(`AIHOT ${path} HTTP ${res.status}`)
  return (await res.json()) as T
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
  reports: Record<NewsReportKind, boolean>
  errors: string[]
}> {
  const errors: string[] = []
  let hotTopics = 0
  let storiesEnriched = 0
  const reports: Record<NewsReportKind, boolean> = {
    daily: false,
    weekly: false,
    monthly: false,
  }
  try {
    const topics = await fetchAihotHotTopics(10)
    hotTopics = await syncHotTopicsToDb(topics)
    // 拉取事件详情：拿到事件综述（digest）与全部报道 id，把站内文章挂到同一事件下。
    const storyIds = topics
      .map((t) => t.storyPublicId?.trim())
      .filter((id): id is string => Boolean(id))
    for (let i = 0; i < storyIds.length; i += 4) {
      const batch = storyIds.slice(i, i + 4)
      const settled = await Promise.allSettled(batch.map((id) => fetchAihotStory(id)))
      for (const item of settled) {
        if (item.status === 'fulfilled' && item.value) {
          try {
            await syncStoryToDb(item.value)
            storiesEnriched += 1
          } catch (err) {
            errors.push(`story: ${err instanceof Error ? err.message : String(err)}`)
          }
        }
      }
    }
  } catch (err) {
    errors.push(`hot-topics: ${err instanceof Error ? err.message : String(err)}`)
  }
  for (const kind of ['daily', 'weekly', 'monthly'] as const) {
    try {
      const report = await fetchAihotReport(kind)
      reports[kind] = await syncReportToDb(kind, report)
    } catch (err) {
      errors.push(`${kind}: ${err instanceof Error ? err.message : String(err)}`)
    }
  }
  return { hotTopics, storiesEnriched, reports, errors }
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

function cleanText(value: string | null | undefined, max: number): string {
  return (value ?? '').replace(/\s+/g, ' ').trim().slice(0, max)
}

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
  const content = [summary, reason && reason !== summary ? `AIHOT 入选理由：${reason}` : '']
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
        errors.push(`${mode}/${window}: ${err instanceof Error ? err.message : String(err)}`)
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
    errors.push(`news_articles mirror: ${err instanceof Error ? err.message : String(err)}`)
  }

  let hotTopics = 0
  let reportsSynced = 0
  try {
    const intel = await syncAihotIntelligence()
    hotTopics = intel.hotTopics
    reportsSynced = Object.values(intel.reports).filter(Boolean).length
    errors.push(...intel.errors)
  } catch (err) {
    errors.push(`intelligence: ${err instanceof Error ? err.message : String(err)}`)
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
    errors,
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
