// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠


/**
 * 自有引擎自动成刊服务：日报规则编排、周报/月报从日报汇编、模型总述与栏目导读、定时出刊。
 */
import { and, desc, eq, gte, lt, lte, sql } from 'drizzle-orm'
import {
  newsCrawlerArticles,
  newsCrawlerSources,
  newsEngineClusterDecisions,
  newsEngineClusterOverrides,
  newsEngineIssues,
} from '@ihui/database'
import {
  NEWS_ENGINE_SOURCE_TYPES,
  NEWS_ISSUE_REPEAT_LOOKBACK_DAYS,
  applyNewsIssueNarrative,
  buildDailyNewsIssue,
  buildNewsEngineClusters,
  buildNewsEngineItems,
  buildPeriodNewsIssue,
  formatNewsIssueDate,
  newsIssueNarrativePrompt,
  newsIssuePeriodOf,
  newsIssueRangeMs,
  normalizeNewsEngineIssue,
  parseNewsIssueNarrative,
  previousNewsIssuePeriod,
  type NewsEngineIssue,
  type NewsEngineRawItem,
  type NewsEngineSourceKind,
  type NewsIssueCandidate,
  type NewsIssueKind,
} from '@ihui/shared/news'
import { db } from '../db/index.js'
import { callNewsPipelineModel } from './news-pipeline.js'
import { parseNewsEngineConfig } from './news-engine.js'

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {}
}

function asString(value: unknown, fallback = ''): string {
  return typeof value === 'string' ? value : fallback
}

function tierOf(value: string): 'T1' | 'T1_5' | 'T2' {
  return value === 'T1' || value === 'T1_5' ? value : 'T2'
}

async function loadIssueCandidates(kind: NewsIssueKind, period: string): Promise<NewsIssueCandidate[]> {
  const range = newsIssueRangeMs(kind, period)
  if (!range) return []
  const sinceIso = new Date(range.start).toISOString()
  const untilIso = new Date(range.end).toISOString()
  const rows = await db
    .select({
      id: newsCrawlerArticles.id,
      sourceId: newsCrawlerArticles.sourceId,
      title: newsCrawlerArticles.title,
      summary: newsCrawlerArticles.summary,
      url: newsCrawlerArticles.originalUrl,
      publishedAt: newsCrawlerArticles.publishedAt,
      fetchedAt: newsCrawlerArticles.fetchedAt,
      rawPayload: newsCrawlerArticles.rawPayload,
      sourceName: newsCrawlerSources.name,
      sourceKind: newsCrawlerSources.sourceType,
      selectorConfig: newsCrawlerSources.selectorConfig,
    })
    .from(newsCrawlerArticles)
    .leftJoin(newsCrawlerSources, eq(newsCrawlerArticles.sourceId, newsCrawlerSources.id))
    .where(
      and(
        sql`coalesce(${newsCrawlerArticles.publishedAt}, ${newsCrawlerArticles.fetchedAt}) >= ${sinceIso}::timestamptz`,
        sql`coalesce(${newsCrawlerArticles.publishedAt}, ${newsCrawlerArticles.fetchedAt}) < ${untilIso}::timestamptz`,
      ),
    )
    .orderBy(desc(sql`coalesce(${newsCrawlerArticles.publishedAt}, ${newsCrawlerArticles.fetchedAt})`))
    .limit(800)
  const editorialRows = rows
    .map((row) => {
      const config = parseNewsEngineConfig(row.selectorConfig)
      const sourceKind = (config.kind ??
        (NEWS_ENGINE_SOURCE_TYPES.some((type) => type.id === row.sourceKind)
          ? row.sourceKind
          : 'external')) as NewsEngineSourceKind
      const participationMode = config.participationMode ?? (sourceKind === 'x_search' ? 'hot_signal' : 'editorial')
      return { ...row, config, sourceKind, participationMode }
    })
    .filter((row) => row.participationMode === 'editorial')
  if (editorialRows.length === 0) return []

  const rawItems: NewsEngineRawItem[] = editorialRows.map((row) => {
    const payload = asRecord(row.rawPayload)
    const pipeline = asRecord(payload.pipeline)
    const writing = asRecord(pipeline.writing)
    const factCheck = asRecord(pipeline.factCheck)
    const usable = writing.title && factCheck.passed !== false
    const category = asString(writing.category)
    const tags = Array.isArray(writing.tags)
      ? writing.tags.filter((tag): tag is string => typeof tag === 'string')
      : []
    return {
      id: row.id,
      sourceId: row.sourceId,
      sourceName: row.sourceName ?? '未知信源',
      sourceKind: row.sourceKind,
      sourceTier: tierOf(row.config.tier ?? 'T2'),
      participationMode: 'editorial',
      title: usable ? asString(writing.title, row.title) : row.title,
      summary: usable ? asString(writing.summary, row.summary ?? '') : row.summary ?? '',
      url: row.url,
      author: null,
      publishedAt: row.publishedAt ? row.publishedAt.toISOString() : null,
      fetchedAt: row.fetchedAt.toISOString(),
      scoreOverride: typeof payload.score === 'number' ? payload.score : undefined,
      selectedOverride: typeof payload.selected === 'boolean' ? payload.selected : undefined,
      scoreReasonOverride: asString(payload.reason) || undefined,
      keywordsOverride: tags.length > 0 ? tags : category ? [category] : undefined,
    }
  })
  const items = buildNewsEngineItems(rawItems)

  const overrideRows = await db.select().from(newsEngineClusterOverrides)
  const overrides: Record<string, { action: 'force_join' | 'force_isolate'; anchorArticleId?: string }> = {}
  for (const row of overrideRows) {
    if (row.action !== 'force_join' && row.action !== 'force_isolate') continue
    overrides[row.articleId] = { action: row.action, anchorArticleId: row.anchorArticleId ?? undefined }
  }
  const decisionRows = await db
    .select()
    .from(newsEngineClusterDecisions)
    .orderBy(desc(newsEngineClusterDecisions.createdAt))
    .limit(3000)
  const pairDecisions: Record<string, 'same_event' | 'follow_up' | 'unrelated'> = {}
  for (const row of decisionRows) {
    if (row.relation === 'same_event' || row.relation === 'follow_up' || row.relation === 'unrelated') {
      pairDecisions[row.pairKey] = row.relation
    }
  }
  const clusters = buildNewsEngineClusters(items, {
    now: range.end,
    overrides,
    pairDecisions,
  })
  const clusterByItem = new Map<string, (typeof clusters)[number]>()
  for (const cluster of clusters) {
    for (const item of cluster.items) clusterByItem.set(item.id, cluster)
  }
  const categoryById = new Map<string, string>()
  for (const row of editorialRows) {
    const payload = asRecord(row.rawPayload)
    const writing = asRecord(asRecord(payload.pipeline).writing)
    if (writing.category) categoryById.set(row.id, asString(writing.category))
  }
  const progressIds = new Set<string>()
  for (const [key, relation] of Object.entries(pairDecisions)) {
    if (relation !== 'follow_up') continue
    const [a, b] = key.split('|')
    if (a) progressIds.add(a)
    if (b) progressIds.add(b)
  }
  return items.map((item) => {
    const cluster = clusterByItem.get(item.id)
    const clusterSourceCount = cluster
      ? new Set(cluster.items.map((entry) => entry.sourceId)).size
      : 1
    return {
      id: item.id,
      title: item.title,
      summary: item.summary,
      url: item.url,
      sourceName: item.sourceName,
      sourceTier: item.sourceTier,
      score: item.score,
      selected: item.selected,
      publishedAt: item.publishedAt,
      clusterId: cluster?.id ?? item.clusterId,
      clusterSize: cluster?.items.length ?? 1,
      clusterSourceCount,
      category: categoryById.get(item.id) ?? '',
      isProgress: progressIds.has(item.id),
    }
  })
}

async function loadDailyIssuesForRange(
  kind: 'weekly' | 'monthly',
  period: string,
  candidates: NewsIssueCandidate[],
): Promise<NewsEngineIssue[]> {
  const range = newsIssueRangeMs(kind, period)
  if (!range) return []
  const startPeriod = formatNewsIssueDate(new Date(range.start))
  const endDate = new Date(range.end - 1)
  const endPeriod = formatNewsIssueDate(endDate)
  const rows = await db
    .select({ payload: newsEngineIssues.payload })
    .from(newsEngineIssues)
    .where(
      and(
        eq(newsEngineIssues.kind, 'daily'),
        gte(newsEngineIssues.period, startPeriod),
        lte(newsEngineIssues.period, endPeriod),
      ),
    )
  const byPeriod = new Map<string, NewsEngineIssue>()
  for (const row of rows) {
    const issue = normalizeNewsEngineIssue(row.payload)
    if (issue && issue.kind === 'daily') byPeriod.set(issue.period, issue)
  }
  const grouped = new Map<string, NewsIssueCandidate[]>()
  for (const candidate of candidates) {
    const day = formatNewsIssueDate(candidate.publishedAt ?? '')
    if (!day) continue
    const bucket = grouped.get(day) ?? []
    bucket.push(candidate)
    grouped.set(day, bucket)
  }
  for (const [day, dayCandidates] of grouped) {
    if (byPeriod.has(day)) continue
    byPeriod.set(day, buildDailyNewsIssue(dayCandidates, { period: day }))
  }
  return [...byPeriod.values()].sort((a, b) => a.period.localeCompare(b.period))
}

async function loadPreviousDailyIssues(period: string): Promise<NewsEngineIssue[]> {
  const range = newsIssueRangeMs('daily', period)
  if (!range) return []
  const sincePeriod = formatNewsIssueDate(
    new Date(range.start - NEWS_ISSUE_REPEAT_LOOKBACK_DAYS * 86_400_000),
  )
  const rows = await db
    .select({ payload: newsEngineIssues.payload })
    .from(newsEngineIssues)
    .where(
      and(
        eq(newsEngineIssues.kind, 'daily'),
        gte(newsEngineIssues.period, sincePeriod),
        lt(newsEngineIssues.period, period),
      ),
    )
    .orderBy(desc(newsEngineIssues.period))
  const issues: NewsEngineIssue[] = []
  for (const row of rows) {
    const issue = normalizeNewsEngineIssue(row.payload)
    if (issue && issue.kind === 'daily') issues.push(issue)
  }
  return issues
}

export interface GenerateNewsIssueInput {
  kind: NewsIssueKind
  period?: string
  useModel?: boolean
  model?: string
  triggeredBy?: string
}

export async function generateNewsIssue(input: GenerateNewsIssueInput): Promise<NewsEngineIssue | null> {
  const kind = input.kind
  const period = input.period?.trim() || newsIssuePeriodOf(kind)
  if (!newsIssueRangeMs(kind, period)) return null
  const candidates = await loadIssueCandidates(kind, period)
  let issue: NewsEngineIssue
  if (kind === 'daily') {
    const previousIssues = await loadPreviousDailyIssues(period)
    issue = buildDailyNewsIssue(candidates, { period, previousIssues })
  } else {
    const dailies = await loadDailyIssuesForRange(kind, period, candidates)
    issue = buildPeriodNewsIssue(kind, period, dailies)
  }
  const modelName = (input.model ?? '').trim()
  if (input.useModel && modelName) {
    const prompt = newsIssueNarrativePrompt(issue)
    const result = await callNewsPipelineModel(modelName, prompt.system, prompt.user, 900)
    const narrative = result ? parseNewsIssueNarrative(result.text) : null
    if (narrative) issue = applyNewsIssueNarrative(issue, narrative, modelName)
  }
  const now = new Date()
  const payload = { ...issue }
  await db
    .insert(newsEngineIssues)
    .values({
      kind,
      period,
      title: issue.title,
      overview: issue.overview,
      itemCount: issue.itemCount,
      sourceCount: issue.sourceCount,
      model: issue.model,
      triggeredBy: input.triggeredBy ?? null,
      payload,
      generatedAt: new Date(issue.generatedAt),
      updatedAt: now,
    })
    .onConflictDoUpdate({
      target: [newsEngineIssues.kind, newsEngineIssues.period],
      set: {
        title: issue.title,
        overview: issue.overview,
        itemCount: issue.itemCount,
        sourceCount: issue.sourceCount,
        model: issue.model,
        triggeredBy: input.triggeredBy ?? null,
        payload,
        generatedAt: new Date(issue.generatedAt),
        updatedAt: now,
      },
    })
  return issue
}

export interface NewsIssueRowView {
  kind: NewsIssueKind
  period: string
  title: string
  overview: string
  itemCount: number
  sourceCount: number
  model: string
  generatedAt: string
  triggeredBy: string
  payload: NewsEngineIssue
}

function rowToIssueView(row: typeof newsEngineIssues.$inferSelect): NewsIssueRowView {
  const issue = normalizeNewsEngineIssue(row.payload)
  return {
    kind: row.kind as NewsIssueKind,
    period: row.period,
    title: row.title,
    overview: row.overview ?? '',
    itemCount: row.itemCount,
    sourceCount: row.sourceCount,
    model: row.model ?? 'rule',
    generatedAt: row.generatedAt.toISOString(),
    triggeredBy: row.triggeredBy ?? '',
    payload:
      issue ?? {
        kind: row.kind as NewsIssueKind,
        period: row.period,
        title: row.title,
        overview: row.overview ?? '',
        highlights: [],
        sections: [],
        flashes: [],
        itemCount: row.itemCount,
        sourceCount: row.sourceCount,
        model: row.model ?? 'rule',
        generatedAt: row.generatedAt.toISOString(),
      },
  }
}

export async function listNewsEngineIssues(
  kind?: NewsIssueKind,
  limit = 20,
): Promise<NewsIssueRowView[]> {
  const safeLimit = Math.max(1, Math.min(60, limit))
  const rows = kind
    ? await db
        .select()
        .from(newsEngineIssues)
        .where(eq(newsEngineIssues.kind, kind))
        .orderBy(desc(newsEngineIssues.period))
        .limit(safeLimit)
    : await db
        .select()
        .from(newsEngineIssues)
        .orderBy(desc(newsEngineIssues.generatedAt))
        .limit(safeLimit)
  return rows.map(rowToIssueView)
}

export async function getNewsEngineIssue(
  kind: NewsIssueKind,
  period: string,
): Promise<NewsIssueRowView | null> {
  const rows = await db
    .select()
    .from(newsEngineIssues)
    .where(and(eq(newsEngineIssues.kind, kind), eq(newsEngineIssues.period, period)))
    .limit(1)
  return rows[0] ? rowToIssueView(rows[0]) : null
}

export interface ScheduledIssueResult {
  generated: Array<{ kind: NewsIssueKind; period: string; itemCount: number }>
  skipped: Array<{ kind: NewsIssueKind; period: string; reason: string }>
}

/** 定时出刊：每天出上一日日报；周一补上一周周报；每月 1 日补上一月月报。 */
export async function runScheduledNewsIssues(now: Date = new Date()): Promise<ScheduledIssueResult> {
  const result: ScheduledIssueResult = { generated: [], skipped: [] }
  const shifted = new Date(now.getTime() + 8 * 3_600_000)
  const shanghaiWeekday = shifted.getUTCDay()
  const shanghaiDay = shifted.getUTCDate()
  const jobs: NewsIssueKind[] = ['daily']
  if (shanghaiWeekday === 1) jobs.push('weekly')
  if (shanghaiDay === 1) jobs.push('monthly')
  for (const kind of jobs) {
    const period = previousNewsIssuePeriod(kind, now)
    const existing = await getNewsEngineIssue(kind, period)
    if (existing && existing.itemCount > 0) {
      result.skipped.push({ kind, period, reason: '该期已出刊' })
      continue
    }
    const issue = await generateNewsIssue({ kind, period, triggeredBy: 'scheduler' })
    if (issue) {
      result.generated.push({ kind, period, itemCount: issue.itemCount })
    } else {
      result.skipped.push({ kind, period, reason: '期号无效' })
    }
  }
  return result
}