// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import * as cheerio from 'cheerio';
import { desc, eq, sql } from 'drizzle-orm';
import { newsCrawlerArticles, newsCrawlerSources, newsEngineIngestRuns, type NewsCrawlerSource } from '@ihui/database';
import { db } from '../db/index.js';
import { ensureNewsEngineSeedSources, fetchNewsEngineSourceItems, ingestNewsEngineSource, isPublicHttpUrl, parseNewsEngineConfig, runNewsEngineIngest, type NewsEngineSourceConfig } from './news-engine.js';


interface NewsSourceOpsView {
  id: string
  name: string
  url: string
  sourceType: string
  status: string
  enabled: boolean
  scheduleCron: string
  config: NewsEngineSourceConfig
  adaptiveIntervalMinutes: number
  lastFetchAt: string | null
  lastFetchStatus: string | null
  lastFetchCount: number
  lastError: string | null
  articles7d: number
  activeDays7d: number
  articlesTotal: number
  staleHours: number | null
}

interface NewsSourceOpsAlert {
  level: 'error' | 'warn' | 'info'
  code: string
  sourceId?: string
  sourceName?: string
  message: string
}

function iso(value: Date | string | null | undefined): string | null {
  if (!value) return null
  const d = new Date(value)
  return Number.isNaN(d.getTime()) ? null : d.toISOString()
}

function round(value: number, digits = 2): number {
  const factor = 10 ** digits
  return Math.round(value * factor) / factor
}

async function loadSources(): Promise<NewsCrawlerSource[]> {
  await ensureNewsEngineSeedSources()
  return db.select().from(newsCrawlerSources).orderBy(desc(newsCrawlerSources.enabled), newsCrawlerSources.name)
}

export async function listNewsSourcesOps(): Promise<NewsSourceOpsView[]> {
  const cutoff7d = new Date(Date.now() - 7 * 86_400_000)
  const [sources, counts7d, countsTotal] = await Promise.all([
    loadSources(),
    db
      .select({
        sourceId: newsCrawlerArticles.sourceId,
        count: sql<number>`count(*)::int`,
        activeDays7d: sql<number>`count(distinct (timezone('Asia/Shanghai', coalesce(${newsCrawlerArticles.publishedAt}, ${newsCrawlerArticles.fetchedAt})))::date)::int`,
      })
      .from(newsCrawlerArticles)
      .where(
        sql`coalesce(${newsCrawlerArticles.publishedAt}, ${newsCrawlerArticles.fetchedAt}) >= ${cutoff7d.toISOString()}`,
      )
      .groupBy(newsCrawlerArticles.sourceId),
    db
      .select({ sourceId: newsCrawlerArticles.sourceId, count: sql<number>`count(*)::int` })
      .from(newsCrawlerArticles)
      .groupBy(newsCrawlerArticles.sourceId),
  ])
  const map7d = new Map(counts7d.map((row) => [row.sourceId, Number(row.count) || 0]))
  const mapActiveDays7d = new Map(
    counts7d.map((row) => [row.sourceId, Number(row.activeDays7d) || 0]),
  )
  const mapTotal = new Map(countsTotal.map((row) => [row.sourceId, Number(row.count) || 0]))
  const now = Date.now()
  return sources.map((source) => {
    const config = parseNewsEngineConfig(source.selectorConfig)
    const lastFetchAt = source.lastFetchAt ? new Date(source.lastFetchAt) : null
    return {
      id: source.id,
      name: source.name,
      url: source.url,
      sourceType: source.sourceType,
      status: source.status,
      enabled: source.enabled,
      scheduleCron: source.scheduleCron,
      config,
      adaptiveIntervalMinutes: config.adaptiveIntervalMinutes ?? 30,
      lastFetchAt: iso(lastFetchAt),
      lastFetchStatus: source.lastFetchStatus,
      lastFetchCount: source.lastFetchCount,
      lastError: source.lastError,
      articles7d: map7d.get(source.id) ?? 0,
      activeDays7d: mapActiveDays7d.get(source.id) ?? 0,
      articlesTotal: mapTotal.get(source.id) ?? 0,
      staleHours: lastFetchAt ? round((now - lastFetchAt.getTime()) / 3_600_000, 1) : null,
    }
  }) as unknown as NewsSourceOpsView[]
}

function normalizeSourceUrl(raw: string): string {
  const parsed = isPublicHttpUrl(raw.trim())
  if (!parsed) throw new Error('信源地址必须是公开可访问的 http(s) 地址，禁止内网或本机地址')
  return parsed.toString()
}

function sanitizeConfigInput(raw: unknown): NewsEngineSourceConfig {
  return parseNewsEngineConfig(raw ?? {})
}

export async function createNewsSourceOps(input: {
  name: string
  url: string
  sourceType: string
  tier?: 'T1' | 'T1_5' | 'T2'
  participationMode?: 'editorial' | 'hot_signal' | 'isolated'
  enabled?: boolean
  config?: unknown
}): Promise<NewsSourceOpsView> {
  const name = input.name.trim().slice(0, 200)
  if (!name) throw new Error('信源名称不能为空')
  const url = normalizeSourceUrl(input.url)
  const config = sanitizeConfigInput({
    ...sanitizeConfigInput(input.config),
    tier: input.tier ?? sanitizeConfigInput(input.config).tier ?? 'T2',
    participationMode: input.participationMode ?? sanitizeConfigInput(input.config).participationMode ?? 'editorial',
  })
  const inserted = await db
    .insert(newsCrawlerSources)
    .values({
      name,
      url,
      sourceType: input.sourceType || 'rss',
      scheduleCron: '*/30 * * * *',
      selectorConfig: { ...config, kind: config.kind ?? (input.sourceType || 'rss') },
      status: 'active',
      enabled: input.enabled !== false,
    })
    .returning({ id: newsCrawlerSources.id })
  const id = inserted[0]?.id
  if (!id) throw new Error('信源创建失败')
  const all = await listNewsSourcesOps()
  return all.find((item) => item.id === id)!
}

export async function updateNewsSourceOps(
  sourceId: string,
  patch: {
    name?: string
    url?: string
    enabled?: boolean
    status?: string
    tier?: 'T1' | 'T1_5' | 'T2'
    participationMode?: 'editorial' | 'hot_signal' | 'isolated'
    config?: unknown
    adaptive?: boolean
    adaptiveIntervalMinutes?: number
    since?: string | null
    maxItemsPerFetch?: number
  },
): Promise<NewsSourceOpsView> {
  const rows = await db.select().from(newsCrawlerSources).where(eq(newsCrawlerSources.id, sourceId)).limit(1)
  const source = rows[0]
  if (!source) throw new Error('信源不存在')
  const currentRaw = (source.selectorConfig ?? {}) as Record<string, unknown>
  const parsedPatch = patch.config !== undefined ? parseNewsEngineConfig(patch.config) : {}
  const nextConfig: Record<string, unknown> = { ...currentRaw, ...parsedPatch }
  if (patch.tier) nextConfig.tier = patch.tier
  if (patch.participationMode) nextConfig.participationMode = patch.participationMode
  if (patch.adaptive !== undefined) {
    nextConfig.adaptive = patch.adaptive
    if (patch.adaptive === true && patch.adaptiveIntervalMinutes === undefined) {
      nextConfig.adaptivePinned = false
    }
  }
  if (patch.adaptiveIntervalMinutes !== undefined) {
    nextConfig.adaptiveIntervalMinutes = Math.max(5, Math.min(720, Math.floor(patch.adaptiveIntervalMinutes)))
    nextConfig.adaptivePinned = true
  }
  if (patch.maxItemsPerFetch !== undefined) {
    nextConfig.maxItemsPerFetch = Math.max(1, Math.min(200, Math.floor(patch.maxItemsPerFetch)))
  }
  if (patch.since !== undefined) {
    if (patch.since === null || patch.since === '') delete nextConfig.since
    else {
      const ts = Date.parse(patch.since)
      if (!Number.isFinite(ts)) throw new Error('固定起点时间格式无效，请用 ISO 日期')
      nextConfig.since = new Date(ts).toISOString()
    }
  }
  const normalizedConfig = parseNewsEngineConfig(nextConfig)
  await db
    .update(newsCrawlerSources)
    .set({
      ...(patch.name !== undefined ? { name: patch.name.trim().slice(0, 200) } : {}),
      ...(patch.url !== undefined ? { url: normalizeSourceUrl(patch.url) } : {}),
      ...(patch.enabled !== undefined ? { enabled: patch.enabled } : {}),
      ...(patch.status !== undefined ? { status: patch.status } : {}),
      selectorConfig: normalizedConfig,
      updatedAt: new Date(),
    })
    .where(eq(newsCrawlerSources.id, sourceId))
  const all = await listNewsSourcesOps()
  return all.find((item) => item.id === sourceId)!
}

export async function deleteNewsSourceOps(sourceId: string): Promise<{ deleted: boolean; disabled?: boolean; reason?: string }> {
  const rows = await db.select().from(newsCrawlerSources).where(eq(newsCrawlerSources.id, sourceId)).limit(1)
  if (!rows[0]) throw new Error('信源不存在')
  const countRows = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(newsCrawlerArticles)
    .where(eq(newsCrawlerArticles.sourceId, sourceId))
  const articleCount = Number(countRows[0]?.count ?? 0)
  if (articleCount > 0) {
    await db
      .update(newsCrawlerSources)
      .set({ enabled: false, status: 'disabled', updatedAt: new Date() })
      .where(eq(newsCrawlerSources.id, sourceId))
    return { deleted: false, disabled: true, reason: `该信源已有 ${articleCount} 篇文章存档，已停用而保留历史数据` }
  }
  await db.delete(newsCrawlerSources).where(eq(newsCrawlerSources.id, sourceId))
  return { deleted: true }
}

/** 试抓：只抓取并清洗预览，不写库、不更新信源抓取状态。 */
export async function probeNewsSourceOps(sourceId: string): Promise<{
  sourceId: string
  sourceName: string
  fetched: number
  items: Array<{ title: string; url: string; summary: string; publishedAt: string | null }>
  durationMs: number
}> {
  const startedAt = Date.now()
  const rows = await db.select().from(newsCrawlerSources).where(eq(newsCrawlerSources.id, sourceId)).limit(1)
  const source = rows[0]
  if (!source) throw new Error('信源不存在')
  const items = await fetchNewsEngineSourceItems(source)
  return {
    sourceId: source.id,
    sourceName: source.name,
    fetched: items.length,
    items: items.slice(0, 12).map((item) => ({
      title: item.title,
      url: item.url,
      summary: item.summary,
      publishedAt: iso(item.publishedAt),
    })),
    durationMs: Date.now() - startedAt,
  }
}

/** 固定起点补抓：写入 since 与单次上限后立即执行一次该信源采集。 */
export async function backfillNewsSourceOps(
  sourceId: string,
  input: { since: string; maxItemsPerFetch?: number },
): Promise<{
  sourceId: string
  sourceName: string
  since: string
  status: string
  fetched: number
  inserted: number
  skipped: number
  error?: string
}> {
  const ts = Date.parse(input.since)
  if (!Number.isFinite(ts)) throw new Error('固定起点时间格式无效')
  const since = new Date(ts).toISOString()
  await updateNewsSourceOps(sourceId, {
    since,
    ...(input.maxItemsPerFetch !== undefined ? { maxItemsPerFetch: input.maxItemsPerFetch } : {}),
  })
  const rows = await db.select().from(newsCrawlerSources).where(eq(newsCrawlerSources.id, sourceId)).limit(1)
  const source = rows[0]
  if (!source) throw new Error('信源不存在')
  const result = await ingestNewsEngineSource(source, { updateAdaptive: false })
  return { ...result, since }
}

function extractReadableText(html: string): { title: string; text: string } {
  const $ = cheerio.load(html)
  const title = ($('meta[property="og:title"]').attr('content') || $('title').first().text() || '').trim().slice(0, 300)
  $('script, style, noscript, svg, iframe, nav, header, footer, aside, form, button').remove()
  const root = $('article').first().length
    ? $('article').first()
    : $('main').first().length
      ? $('main').first()
      : $('body')
  root.find('br').replaceWith('\n')
  root.find('p, h1, h2, h3, h4, li, blockquote, pre').each((_index, element) => {
    $(element).append('\n')
  })
  const text = root
    .text()
    .replace(/\r/g, '')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{2,}/g, '\n')
    .trim()
  return { title, text }
}

/** 抓取单篇文章全文并归档进 rawPayload.fullText，供站内精读与后续模型处理。 */
export async function fetchArticleFullTextOps(articleId: string): Promise<{
  articleId: string
  title: string
  url: string
  length: number
  excerpt: string
  fetchedAt: string
}> {
  const rows = await db
    .select()
    .from(newsCrawlerArticles)
    .where(eq(newsCrawlerArticles.id, articleId))
    .limit(1)
  const article = rows[0]
  if (!article) throw new Error('文章不存在')
  const target = isPublicHttpUrl(article.originalUrl)
  if (!target) throw new Error('文章地址不是公开可访问地址，已拒绝抓取')
  const res = await fetch(target, {
    redirect: 'follow',
    signal: AbortSignal.timeout(15_000),
    headers: {
      'User-Agent': 'Mozilla/5.0 (compatible; IHUI-NewsEngine/1.0; +https://aizhs.top)',
      Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
    },
  })
  if (!res.ok) throw new Error(`全文抓取失败：来源返回 HTTP ${res.status}`)
  const contentType = res.headers.get('content-type') || ''
  if (!/html|xml|text\/plain/i.test(contentType)) throw new Error('目标不是可解析的网页正文')
  const html = (await res.text()).slice(0, 1_500_000)
  const extracted = extractReadableText(html)
  const fullText = extracted.text.slice(0, 60_000)
  if (fullText.length < 80) throw new Error('未提取到足够正文，可能需要登录或页面为脚本渲染')
  const fetchedAt = new Date().toISOString()
  const raw = (article.rawPayload ?? {}) as Record<string, unknown>
  await db
    .update(newsCrawlerArticles)
    .set({
      rawPayload: {
        ...raw,
        fullTextFetchedAt: fetchedAt,
        fullTextLength: fullText.length,
        fullText,
      },
    })
    .where(eq(newsCrawlerArticles.id, articleId))
  return {
    articleId,
    title: article.title,
    url: article.originalUrl,
    length: fullText.length,
    excerpt: fullText.slice(0, 200),
    fetchedAt,
  }
}

export async function getNewsSourceDiagnosticsOps(): Promise<{
  total: number
  enabled: number
  failing: number
  stale: number
  lowYield: number
  alerts: NewsSourceOpsAlert[]
  runs: Array<{
    id: string
    trigger: string
    sources: number
    fetched: number
    inserted: number
    skipped: number
    failed: number
    durationMs: number
    budgetLimit: number
    budgetExhausted: boolean
    createdAt: string
    errors: Array<{ source: string; error: string }>
  }>
}> {
  const [sources, runs] = await Promise.all([
    listNewsSourcesOps(),
    db.select().from(newsEngineIngestRuns).orderBy(desc(newsEngineIngestRuns.createdAt)).limit(12),
  ])
  const alerts: NewsSourceOpsAlert[] = []
  let failing = 0
  let stale = 0
  let lowYield = 0
  const fetchable = new Set(['rss', 'web_list', 'json_list'])
  for (const source of sources) {
    const kind = source.config.kind ?? source.sourceType
    if (!source.enabled || !fetchable.has(kind)) continue
    if (source.status === 'error' || source.lastFetchStatus === 'error') {
      failing += 1
      alerts.push({
        level: 'error',
        code: 'source_fetch_failed',
        sourceId: source.id,
        sourceName: source.name,
        message: `${source.name} 最近抓取失败：${source.lastError ?? '未知错误'}`,
      })
    }
    if (!source.lastFetchAt || (source.staleHours ?? 0) > 24) {
      stale += 1
      alerts.push({
        level: 'warn',
        code: 'source_stale',
        sourceId: source.id,
        sourceName: source.name,
        message: `${source.name} 已超过 24 小时没有成功抓取记录`,
      })
    } else if (source.articles7d === 0) {
      lowYield += 1
      alerts.push({
        level: 'info',
        code: 'source_low_yield',
        sourceId: source.id,
        sourceName: source.name,
        message: `${source.name} 近 7 天没有新增文章，建议试抓确认选择器或降低抓取频率`,
      })
    }
  }
  const budgetRun = runs.find((run) => run.budgetExhausted)
  if (budgetRun) {
    alerts.push({
      level: 'warn',
      code: 'ingest_budget_exhausted',
      message: `最近一次采集触发单轮入库预算熔断（上限 ${budgetRun.budgetLimit} 条），剩余信源已顺延到下一轮`,
    })
  }
  return {
    total: sources.length,
    enabled: sources.filter((source) => source.enabled).length,
    failing,
    stale,
    lowYield,
    alerts: alerts.slice(0, 30),
    runs: runs.map((run) => {
      const summary = (run.summary ?? {}) as Record<string, unknown>
      const errors = Array.isArray(summary.errors)
        ? summary.errors
            .map((entry) => {
              const item = (entry ?? {}) as Record<string, unknown>
              return { source: String(item.source ?? '未知信源'), error: String(item.error ?? '') }
            })
            .filter((item) => item.error)
        : []
      return {
        id: run.id,
        trigger: run.trigger,
        sources: run.sources,
        fetched: run.fetched,
        inserted: run.inserted,
        skipped: run.skipped,
        failed: run.failed,
        durationMs: run.durationMs,
        budgetLimit: run.budgetLimit,
        budgetExhausted: run.budgetExhausted,
        createdAt: run.createdAt.toISOString(),
        errors,
      }
    }),
  }
}

/** 后台手动触发一轮采集（支持强制忽略自适应间隔与预算上限）。 */
export async function runNewsIngestFromAdminOps(input: {
  force?: boolean
  budgetLimit?: number
  sourceNames?: string[]
} = {}) {
  return runNewsEngineIngest({
    force: input.force === true,
    budgetLimit: input.budgetLimit,
    sourceNames: input.sourceNames,
    trigger: 'admin',
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
