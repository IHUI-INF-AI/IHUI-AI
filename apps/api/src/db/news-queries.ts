// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { eq, and, or, desc, asc, gt, sql, ilike, inArray } from 'drizzle-orm'
import { db } from './index.js'
import {
  newsCategories,
  newsArticles,
  newsArticleChangeLog,
  newsHotTopics,
  newsReports,
  type NewsCategory,
  type NewsArticle,
  type NewsArticleChangeLog,
  type NewsHotTopic,
  type NewsReport,
} from '@ihui/database'
import { NEWS_FIRST_PARTY_HOSTS, NEWS_FIRST_PARTY_NAME_PATTERNS } from '@ihui/shared/news'

// =============================================================================
// Categories
// =============================================================================

export async function findPublishedNewsCategories(): Promise<NewsCategory[]> {
  return db
    .select()
    .from(newsCategories)
    .where(eq(newsCategories.status, 1))
    .orderBy(asc(newsCategories.sort), asc(newsCategories.createdAt))
}

export async function findAllNewsCategories(): Promise<NewsCategory[]> {
  return db
    .select()
    .from(newsCategories)
    .orderBy(asc(newsCategories.sort), asc(newsCategories.createdAt))
}

export async function findNewsCategoryById(id: string): Promise<NewsCategory | undefined> {
  const rows = await db.select().from(newsCategories).where(eq(newsCategories.id, id)).limit(1)
  return rows[0]
}

interface CreateNewsCategoryInput {
  name: string
  sort?: number
  status?: number
}

export async function createNewsCategory(data: CreateNewsCategoryInput): Promise<NewsCategory> {
  const rows = await db
    .insert(newsCategories)
    .values({ name: data.name, sort: data.sort, status: data.status })
    .returning()
  const row = rows[0]
  if (!row) throw new Error('创建资讯分类失败')
  return row
}

interface UpdateNewsCategoryInput {
  name?: string
  sort?: number
  status?: number
}

export async function updateNewsCategory(
  id: string,
  data: UpdateNewsCategoryInput,
): Promise<NewsCategory | undefined> {
  const rows = await db
    .update(newsCategories)
    .set({
      ...(data.name !== undefined ? { name: data.name } : {}),
      ...(data.sort !== undefined ? { sort: data.sort } : {}),
      ...(data.status !== undefined ? { status: data.status } : {}),
    })
    .where(eq(newsCategories.id, id))
    .returning()
  return rows[0]
}

export async function deleteNewsCategory(id: string): Promise<void> {
  await db.delete(newsCategories).where(eq(newsCategories.id, id))
}

// =============================================================================
// Articles
// =============================================================================

export interface ArticleWithCategory extends NewsArticle {
  categoryName: string | null
}

export async function findPublishedArticles(opts: {
  page: number
  pageSize: number
  categoryId?: string
  /** 按分类名称筛选（频道流复用频道目录里的 categoryName 口径） */
  categoryName?: string
  search?: string
  /** 只看 AI 精选条目（is_selected=true） */
  selected?: boolean
  /** 只看一手来源（官方域名 + 官方口径来源名，名单唯一源在 @ihui/shared/news channels） */
  firstParty?: boolean
  /** 排序：latest=时间优先，score=AI 评分优先（无评分回退时间），earliest=原文时间升序，latest-time=原文时间降序 */
  sort?: 'latest' | 'score' | 'earliest' | 'latest-time'
  /** 主题关键词（任一命中标题/摘要/推荐理由即算该主题） */
  topicKeywords?: readonly string[]
  /** 只取该时刻之后发布的资讯（按原文发布时间优先，避免限量后再过滤把新文章挤掉） */
  since?: Date
  /** 复合游标：(发布时间, ID) 严格大于该位置，用于增量拉取不漏同毫秒文章 */
  after?: { time: Date; id: string }
}): Promise<{ list: ArticleWithCategory[]; total: number; page: number; pageSize: number }> {
  const articleTime = sql`date_trunc('milliseconds', coalesce(${newsArticles.originalPublishedAt}, ${newsArticles.publishedAt}, ${newsArticles.createdAt}))`
  const conds = [eq(newsArticles.isPublished, true), eq(newsArticles.status, 1)]
  if (opts.categoryId) conds.push(eq(newsArticles.categoryId, opts.categoryId))
  if (opts.categoryName) {
    const matchedCategoryIds = db
      .select({ id: newsCategories.id })
      .from(newsCategories)
      .where(eq(newsCategories.name, opts.categoryName))
    conds.push(inArray(newsArticles.categoryId, matchedCategoryIds))
  }
  if (opts.since) {
    conds.push(sql`${articleTime} >= ${opts.since.toISOString()}::timestamptz`)
  }
  if (opts.after) {
    conds.push(
      sql`(${articleTime}, ${newsArticles.id}) > (${opts.after.time.toISOString()}::timestamptz, ${opts.after.id}::uuid)`,
    )
  }
  if (opts.search) {
    conds.push(
      or(
        ilike(newsArticles.title, `%${opts.search}%`),
        ilike(newsArticles.summary, `%${opts.search}%`),
      )!,
    )
  }
  if (opts.selected) conds.push(eq(newsArticles.isSelected, true))
  if (opts.firstParty) {
    const firstPartyConds = [
      ...NEWS_FIRST_PARTY_HOSTS.flatMap((host) => [
        ilike(newsArticles.sourceUrl, `%://${host}/%`),
        ilike(newsArticles.sourceUrl, `%://www.${host}/%`),
      ]),
      ...NEWS_FIRST_PARTY_NAME_PATTERNS.map((name) => ilike(newsArticles.authorName, `%${name}%`)),
    ]
    conds.push(or(...firstPartyConds)!)
  }
  if (opts.topicKeywords?.length) {
    const topicConds = opts.topicKeywords.flatMap((keyword) => [
      ilike(newsArticles.title, `%${keyword}%`),
      ilike(newsArticles.summary, `%${keyword}%`),
      ilike(newsArticles.recommendReason, `%${keyword}%`),
    ])
    conds.push(or(...topicConds)!)
  }
  const where = and(...conds)
  const orderBy =
    opts.sort === 'score'
      ? [
          desc(newsArticles.isPinned),
          desc(sql`coalesce(${newsArticles.aiScore}, 0)`),
          desc(newsArticles.publishedAt),
          desc(newsArticles.createdAt),
        ]
      : opts.sort === 'earliest'
        ? [asc(articleTime), asc(newsArticles.id)]
        : opts.sort === 'latest-time'
          ? [desc(articleTime), desc(newsArticles.id)]
          : [
              desc(newsArticles.isPinned),
              desc(newsArticles.publishedAt),
              desc(newsArticles.createdAt),
            ]
  const [rows, totalRows] = await Promise.all([
    db
      .select({ article: newsArticles, categoryName: newsCategories.name })
      .from(newsArticles)
      .leftJoin(newsCategories, eq(newsArticles.categoryId, newsCategories.id))
      .where(where)
      .orderBy(...orderBy)
      .limit(opts.pageSize)
      .offset((opts.page - 1) * opts.pageSize),
    db
      .select({ count: sql<number>`count(*)::int` })
      .from(newsArticles)
      .where(where),
  ])
  const list: ArticleWithCategory[] = rows.map((r) => ({
    ...r.article,
    categoryName: r.categoryName,
  }))
  return { list, total: totalRows[0]?.count ?? 0, page: opts.page, pageSize: opts.pageSize }
}

// =============================================================================
import { resolveTruncation } from '../services/agent-runtime/session-store.js'
// Agent 镜像同步（3.2）：snapshot 分页 + 变更账本
// =============================================================================

/** 按 (原文时间, ID) 升序翻页读取当前公开资讯；返回 limit+1 条用于判断 hasMore。 */
export async function findNewsMirrorSnapshot(opts: {
  scope: 'selected' | 'all'
  limit: number
  after?: { time: Date; id: string }
  maxLimit?: number
}): Promise<{ list: ArticleWithCategory[]; hasMore: boolean }> {
  const articleTime = sql`date_trunc('milliseconds', coalesce(${newsArticles.originalPublishedAt}, ${newsArticles.publishedAt}, ${newsArticles.createdAt}))`
  const conds = [eq(newsArticles.isPublished, true), eq(newsArticles.status, 1)]
  if (opts.scope === 'selected') conds.push(eq(newsArticles.isSelected, true))
  if (opts.after) {
    conds.push(
      sql`(${articleTime}, ${newsArticles.id}) > (${opts.after.time.toISOString()}::timestamptz, ${opts.after.id}::uuid)`,
    )
  }
  const safeLimit = Math.max(1, Math.min(opts.limit, opts.maxLimit ?? 100))
  const rows = await db
    .select({ article: newsArticles, categoryName: newsCategories.name })
    .from(newsArticles)
    .leftJoin(newsCategories, eq(newsArticles.categoryId, newsCategories.id))
    .where(and(...conds))
    .orderBy(asc(articleTime), asc(newsArticles.id))
    .limit(safeLimit + 1)
  const page = resolveTruncation(rows, safeLimit, 'probed')
  const hasMore = page.truncated
  const list: ArticleWithCategory[] = page.items.map((r) => ({
    ...r.article,
    categoryName: r.categoryName,
  }))
  return { list, hasMore }
}

/** 当前账本最高水位（seq 与最后变更时间）；空账本返回 seq=0。 */
export async function findNewsMirrorHead(): Promise<{ seq: number; changedAt: Date | null }> {
  const rows = await db
    .select({ seq: newsArticleChangeLog.seq, changedAt: newsArticleChangeLog.changedAt })
    .from(newsArticleChangeLog)
    .orderBy(desc(newsArticleChangeLog.seq))
    .limit(1)
  const row = rows[0]
  return row ? { seq: Number(row.seq), changedAt: row.changedAt } : { seq: 0, changedAt: null }
}

/** 按 seq 升序读取水位之后的变更事件；返回 limit+1 条用于判断 hasMore。 */
export async function findNewsLedgerEvents(
  afterSeq: number,
  limit: number,
): Promise<{ events: NewsArticleChangeLog[]; hasMore: boolean }> {
  const safeLimit = Math.max(1, Math.min(limit, 100))
  const rows = await db
    .select()
    .from(newsArticleChangeLog)
    .where(gt(newsArticleChangeLog.seq, afterSeq))
    .orderBy(asc(newsArticleChangeLog.seq))
    .limit(safeLimit + 1)
  const page = resolveTruncation(rows, safeLimit, 'probed')
  return { events: page.items, hasMore: page.truncated }
}

/** 账本事件对应的文章当前状态（含已下架/未精选行，用于判断 upsert 还是 remove）。 */
export async function findArticlesForMirrorLedger(
  ids: readonly string[],
): Promise<ArticleWithCategory[]> {
  const unique = Array.from(new Set(ids)).slice(0, 200)
  if (unique.length === 0) return []
  const rows = await db
    .select({ article: newsArticles, categoryName: newsCategories.name })
    .from(newsArticles)
    .leftJoin(newsCategories, eq(newsArticles.categoryId, newsCategories.id))
    .where(inArray(newsArticles.id, unique))
  return rows.map((r) => ({ ...r.article, categoryName: r.categoryName }))
}

/** 按 id 批量取回已发布资讯(用于本地收藏列表;按发布时间倒序,最多 100 条) */
export async function findPublishedArticlesByIds(
  ids: readonly string[],
): Promise<ArticleWithCategory[]> {
  const unique = Array.from(new Set(ids.map((id) => id.trim()).filter(Boolean))).slice(0, 100)
  if (unique.length === 0) return []
  const rows = await db
    .select({ article: newsArticles, categoryName: newsCategories.name })
    .from(newsArticles)
    .leftJoin(newsCategories, eq(newsArticles.categoryId, newsCategories.id))
    .where(
      and(
        inArray(newsArticles.id, unique),
        eq(newsArticles.isPublished, true),
        eq(newsArticles.status, 1),
      ),
    )
    .orderBy(desc(newsArticles.publishedAt), desc(newsArticles.createdAt))
    .limit(100)
  return rows.map((r) => ({ ...r.article, categoryName: r.categoryName }))
}

type HotTopicWithArticle = NewsHotTopic & {
  articleId: string | null
  articleSummary: string | null
}

interface NewsTrendCandidateRow {
  title: string
  summary: string | null
  recommendReason: string | null
  authorName: string | null
  publishedAt: Date | null
  originalPublishedAt: Date | null
  aiScore: number | null
  isSelected: boolean | null
  topicTags: unknown
}

/** 取指定时刻以来的已发布资讯，供 N 日趋势聚合（单次查询，按原文/发布时间倒序兜底）。 */
export async function findNewsTrendCandidates(
  since: Date,
  limit = 4000,
): Promise<NewsTrendCandidateRow[]> {
  return db
    .select({
      title: newsArticles.title,
      summary: newsArticles.summary,
      recommendReason: newsArticles.recommendReason,
      authorName: newsArticles.authorName,
      publishedAt: newsArticles.publishedAt,
      originalPublishedAt: newsArticles.originalPublishedAt,
      aiScore: newsArticles.aiScore,
      isSelected: newsArticles.isSelected,
      topicTags: newsArticles.topicTags,
    })
    .from(newsArticles)
    .where(
      and(
        eq(newsArticles.isPublished, true),
        eq(newsArticles.status, 1),
        sql`coalesce(${newsArticles.originalPublishedAt}, ${newsArticles.publishedAt}, ${newsArticles.createdAt}) >= ${since.toISOString()}::timestamptz`,
      ),
    )
    .orderBy(
      desc(
        sql`coalesce(${newsArticles.originalPublishedAt}, ${newsArticles.publishedAt}, ${newsArticles.createdAt})`,
      ),
    )
    .limit(Math.max(1, Math.min(limit, 20000)))
}

/** 当前热点事件 + 与站内文章按事件 ID/外部条目 ID 关联出的详情入口。 */
export async function findHotTopicsWithArticles(limit = 10): Promise<HotTopicWithArticle[]> {
  const topics = await db
    .select()
    .from(newsHotTopics)
    .orderBy(asc(newsHotTopics.rank), desc(newsHotTopics.latestAt))
    .limit(Math.max(1, Math.min(limit, 20)))
  if (topics.length === 0) return []
  const storyIds = topics.map((t) => t.storyPublicId).filter(Boolean)
  const itemIds = topics.map((t) => t.externalItemId).filter((id): id is string => Boolean(id))
  const related = await db
    .select({
      id: newsArticles.id,
      storyPublicId: newsArticles.storyPublicId,
      externalId: newsArticles.externalId,
      summary: newsArticles.summary,
      title: newsArticles.title,
    })
    .from(newsArticles)
    .where(
      and(
        eq(newsArticles.isPublished, true),
        eq(newsArticles.status, 1),
        or(
          storyIds.length ? inArray(newsArticles.storyPublicId, storyIds) : sql`false`,
          itemIds.length ? inArray(newsArticles.externalId, itemIds) : sql`false`,
        ),
      ),
    )
  const byStory = new Map<string, (typeof related)[number]>()
  const byExternal = new Map<string, (typeof related)[number]>()
  for (const row of related) {
    if (row.storyPublicId && !byStory.has(row.storyPublicId)) byStory.set(row.storyPublicId, row)
    if (row.externalId && !byExternal.has(row.externalId)) byExternal.set(row.externalId, row)
  }
  return topics.map((topic) => {
    const match =
      byStory.get(topic.storyPublicId) ??
      (topic.externalItemId ? byExternal.get(topic.externalItemId) : undefined)
    return {
      ...topic,
      articleId: match?.id ?? null,
      articleSummary: match?.summary ?? null,
    }
  })
}

interface HotTopicCoverageStat {
  storyPublicId: string
  articleCount: number
  sourceCount: number
  maxAiScore: number | null
  /** 事件快照 payload.developments 的条数（无快照或非数组时为 0） */
  developmentCount: number
}

/** 站内文章按事件聚合：交叉统计每个热点在站内已入库文章数 / 独立信源数 / 最高 AI 分 / 进展条数。 */
export async function findHotTopicCoverageStats(
  storyIds: readonly string[],
): Promise<Map<string, HotTopicCoverageStat>> {
  const ids = Array.from(new Set(storyIds.map((id) => id.trim()).filter(Boolean))).slice(0, 60)
  const out = new Map<string, HotTopicCoverageStat>()
  if (ids.length === 0) return out
  const idByReportKey = new Map(ids.map((id) => [newsStoryReportKey(id), id] as const))
  const [rows, developmentRows] = await Promise.all([
    db
      .select({
        storyPublicId: newsArticles.storyPublicId,
        articleCount: sql<number>`count(*)::int`,
        sourceCount: sql<number>`count(distinct coalesce(nullif(${newsArticles.authorName}, ''), '公开信源'))::int`,
        maxAiScore: sql<number | null>`max(${newsArticles.aiScore})::float8`,
      })
      .from(newsArticles)
      .where(
        and(
          eq(newsArticles.isPublished, true),
          eq(newsArticles.status, 1),
          inArray(newsArticles.storyPublicId, ids),
        ),
      )
      .groupBy(newsArticles.storyPublicId),
    db
      .select({
        reportKey: newsReports.reportKey,
        developmentCount: sql<number>`coalesce(jsonb_array_length(case when jsonb_typeof(${newsReports.payload} -> 'developments') = 'array' then ${newsReports.payload} -> 'developments' else '[]'::jsonb end), 0)::int`,
      })
      .from(newsReports)
      .where(inArray(newsReports.reportKey, Array.from(idByReportKey.keys()))),
  ])
  for (const row of rows) {
    if (!row.storyPublicId) continue
    const maxScore =
      row.maxAiScore === null || row.maxAiScore === undefined ? null : Number(row.maxAiScore)
    out.set(row.storyPublicId, {
      storyPublicId: row.storyPublicId,
      articleCount: Number(row.articleCount ?? 0) || 0,
      sourceCount: Number(row.sourceCount ?? 0) || 0,
      maxAiScore: maxScore !== null && Number.isFinite(maxScore) ? maxScore : null,
      developmentCount: 0,
    })
  }
  for (const row of developmentRows) {
    const storyId = idByReportKey.get(row.reportKey)
    if (!storyId) continue
    const count = Number(row.developmentCount ?? 0)
    if (!Number.isFinite(count) || count <= 0) continue
    const existing = out.get(storyId)
    if (existing) {
      existing.developmentCount = Math.floor(count)
    } else {
      out.set(storyId, {
        storyPublicId: storyId,
        articleCount: 0,
        sourceCount: 0,
        maxAiScore: null,
        developmentCount: Math.floor(count),
      })
    }
  }
  return out
}

/** 读取最近一次热点榜富快照（news_reports kind='hot_ranking' reportKey='hot_ranking:latest'）。 */
export async function findHotRankingSnapshot(): Promise<Record<string, unknown> | null> {
  const rows = await db
    .select({ payload: newsReports.payload })
    .from(newsReports)
    .where(eq(newsReports.reportKey, 'hot_ranking:latest'))
    .limit(1)
  const payload = rows[0]?.payload
  return payload && typeof payload === 'object' ? (payload as Record<string, unknown>) : null
}

function newsStoryReportKey(storyId: string): string {
  return `story:${storyId}`.slice(0, 64)
}

/** 读取事件完整报道快照（由 aihot-intelligence-sync 写入 news_reports kind='story'）。 */
export async function findNewsStoryPayload(
  storyId: string,
): Promise<Record<string, unknown> | null> {
  const rows = await db
    .select({ payload: newsReports.payload })
    .from(newsReports)
    .where(eq(newsReports.reportKey, newsStoryReportKey(storyId)))
    .limit(1)
  return (rows[0]?.payload as Record<string, unknown> | undefined) ?? null
}

export function newsStoryArchiveReportKey(): string {
  return 'story_archive:latest'
}

/** 轻量读取报告快照抓取时间，供同步任务判断是否需要刷新事件库全量档案。 */
export async function findNewsReportFetchedAt(reportKey: string): Promise<Date | null> {
  const rows = await db
    .select({ fetchedAt: newsReports.fetchedAt })
    .from(newsReports)
    .where(eq(newsReports.reportKey, reportKey))
    .limit(1)
  return rows[0]?.fetchedAt ?? null
}

/** 读取全量 AI 事件档案快照（news_reports kind='story_archive'）。 */
export async function findNewsStoryArchiveSnapshot(): Promise<{
  payload: Record<string, unknown>
  fetchedAt: Date
} | null> {
  const rows = await db
    .select({ payload: newsReports.payload, fetchedAt: newsReports.fetchedAt })
    .from(newsReports)
    .where(eq(newsReports.reportKey, newsStoryArchiveReportKey()))
    .limit(1)
  const row = rows[0]
  if (!row || !row.payload || typeof row.payload !== 'object') return null
  return {
    payload: row.payload as Record<string, unknown>,
    fetchedAt: row.fetchedAt,
  }
}

/** 同一事件下已入库的站内文章（按原文发布时间倒序）。 */
export async function findPublishedArticlesByStoryId(
  storyId: string,
  limit = 20,
): Promise<ArticleWithCategory[]> {
  if (!storyId) return []
  const rows = await db
    .select({ article: newsArticles, categoryName: newsCategories.name })
    .from(newsArticles)
    .leftJoin(newsCategories, eq(newsArticles.categoryId, newsCategories.id))
    .where(
      and(
        eq(newsArticles.storyPublicId, storyId),
        eq(newsArticles.isPublished, true),
        eq(newsArticles.status, 1),
      ),
    )
    .orderBy(desc(newsArticles.originalPublishedAt), desc(newsArticles.publishedAt))
    .limit(Math.max(1, Math.min(limit, 50)))
  return rows.map((r) => ({ ...r.article, categoryName: r.categoryName }))
}

export async function findLatestNewsReport(
  kind: 'daily' | 'weekly' | 'monthly',
): Promise<NewsReport | undefined> {
  const rows = await db
    .select()
    .from(newsReports)
    .where(eq(newsReports.kind, kind))
    .orderBy(desc(newsReports.period))
    .limit(1)
  return rows[0]
}

export async function findNewsReportByPeriod(
  kind: 'daily' | 'weekly' | 'monthly',
  period: string,
): Promise<NewsReport | undefined> {
  const rows = await db
    .select()
    .from(newsReports)
    .where(and(eq(newsReports.kind, kind), eq(newsReports.period, period)))
    .limit(1)
  return rows[0]
}

export async function findNewsReports(
  kind: 'daily' | 'weekly' | 'monthly',
  limit = 30,
): Promise<Array<Pick<NewsReport, 'reportKey' | 'kind' | 'period' | 'title' | 'generatedAt'>>> {
  return db
    .select({
      reportKey: newsReports.reportKey,
      kind: newsReports.kind,
      period: newsReports.period,
      title: newsReports.title,
      generatedAt: newsReports.generatedAt,
    })
    .from(newsReports)
    .where(eq(newsReports.kind, kind))
    .orderBy(desc(newsReports.period))
    .limit(Math.max(1, Math.min(limit, 180)))
}

/** 同一事件（storyPublicId）下的其他报道，供详情页事件脉络展示。 */
export async function findStoryRelatedArticles(
  article: Pick<NewsArticle, 'id' | 'storyPublicId'>,
  limit = 8,
): Promise<NewsArticle[]> {
  if (!article.storyPublicId) return []
  return db
    .select()
    .from(newsArticles)
    .where(
      and(
        eq(newsArticles.storyPublicId, article.storyPublicId),
        eq(newsArticles.isPublished, true),
        eq(newsArticles.status, 1),
        sql`${newsArticles.id} <> ${article.id}`,
      ),
    )
    .orderBy(desc(newsArticles.publishedAt))
    .limit(limit)
}

interface NewsDeskStats {
  totalArticles: number
  totalSources: number
  hotTopics: number
  latestReportPeriod: string | null
  maxAiScore: number | null
  selectedCount: number
}

export async function findNewsDeskStats(): Promise<NewsDeskStats> {
  const [articleStats] = await db
    .select({
      totalArticles: sql<number>`count(*)::int`,
      totalSources: sql<number>`count(distinct ${newsArticles.authorName})::int`,
      maxAiScore: sql<number | null>`max(${newsArticles.aiScore})`,
      selectedCount: sql<number>`count(*) filter (where ${newsArticles.isSelected})::int`,
    })
    .from(newsArticles)
    .where(and(eq(newsArticles.isPublished, true), eq(newsArticles.status, 1)))
  const [topicStats] = await db.select({ count: sql<number>`count(*)::int` }).from(newsHotTopics)
  const latest = await findLatestNewsReport('daily')
  return {
    totalArticles: articleStats?.totalArticles ?? 0,
    totalSources: articleStats?.totalSources ?? 0,
    hotTopics: topicStats?.count ?? 0,
    latestReportPeriod: latest?.period ?? null,
    maxAiScore: articleStats?.maxAiScore ?? null,
    selectedCount: articleStats?.selectedCount ?? 0,
  }
}

export async function findAllArticles(opts: {
  page: number
  pageSize: number
  categoryId?: string
  search?: string
  status?: number
}): Promise<{ list: ArticleWithCategory[]; total: number; page: number; pageSize: number }> {
  const conds = []
  if (opts.categoryId) conds.push(eq(newsArticles.categoryId, opts.categoryId))
  if (opts.search) conds.push(ilike(newsArticles.title, `%${opts.search}%`))
  if (opts.status !== undefined) conds.push(eq(newsArticles.status, opts.status))
  const where = conds.length ? and(...conds) : undefined
  const [rows, totalRows] = await Promise.all([
    db
      .select({ article: newsArticles, categoryName: newsCategories.name })
      .from(newsArticles)
      .leftJoin(newsCategories, eq(newsArticles.categoryId, newsCategories.id))
      .where(where)
      .orderBy(desc(newsArticles.createdAt))
      .limit(opts.pageSize)
      .offset((opts.page - 1) * opts.pageSize),
    db
      .select({ count: sql<number>`count(*)::int` })
      .from(newsArticles)
      .where(where),
  ])
  const list: ArticleWithCategory[] = rows.map((r) => ({
    ...r.article,
    categoryName: r.categoryName,
  }))
  return { list, total: totalRows[0]?.count ?? 0, page: opts.page, pageSize: opts.pageSize }
}

export async function findArticleById(id: string): Promise<ArticleWithCategory | undefined> {
  const rows = await db
    .select({ article: newsArticles, categoryName: newsCategories.name })
    .from(newsArticles)
    .leftJoin(newsCategories, eq(newsArticles.categoryId, newsCategories.id))
    .where(eq(newsArticles.id, id))
    .limit(1)
  const row = rows[0]
  if (!row) return undefined
  return { ...row.article, categoryName: row.categoryName }
}

interface CreateArticleInput {
  title: string
  categoryId?: string | null
  summary?: string | null
  content: string
  coverImage?: string | null
  authorId?: string | null
  authorName?: string | null
  isPublished?: boolean
  isPinned?: boolean
  sort?: number
  status?: number
}

export async function createArticle(data: CreateArticleInput): Promise<NewsArticle> {
  const isPublished = data.isPublished ?? false
  const rows = await db
    .insert(newsArticles)
    .values({
      title: data.title,
      categoryId: data.categoryId,
      summary: data.summary,
      content: data.content,
      coverImage: data.coverImage,
      authorId: data.authorId,
      authorName: data.authorName,
      isPublished,
      isPinned: data.isPinned,
      sort: data.sort,
      status: data.status,
      publishedAt: isPublished ? new Date() : null,
    })
    .returning()
  const row = rows[0]
  if (!row) throw new Error('创建资讯失败')
  return row
}

interface UpdateArticleInput {
  title?: string
  categoryId?: string | null
  summary?: string | null
  content?: string
  coverImage?: string | null
  authorId?: string | null
  authorName?: string | null
  isPublished?: boolean
  isPinned?: boolean
  sort?: number
  status?: number
}

export async function updateArticle(
  id: string,
  data: UpdateArticleInput,
): Promise<NewsArticle | undefined> {
  const set: Record<string, unknown> = {}
  if (data.title !== undefined) set.title = data.title
  if (data.categoryId !== undefined) set.categoryId = data.categoryId
  if (data.summary !== undefined) set.summary = data.summary
  if (data.content !== undefined) set.content = data.content
  if (data.coverImage !== undefined) set.coverImage = data.coverImage
  if (data.authorId !== undefined) set.authorId = data.authorId
  if (data.authorName !== undefined) set.authorName = data.authorName
  if (data.isPublished !== undefined) {
    set.isPublished = data.isPublished
    if (data.isPublished) set.publishedAt = new Date()
  }
  if (data.isPinned !== undefined) set.isPinned = data.isPinned
  if (data.sort !== undefined) set.sort = data.sort
  if (data.status !== undefined) set.status = data.status
  set.updatedAt = new Date()
  const rows = await db.update(newsArticles).set(set).where(eq(newsArticles.id, id)).returning()
  return rows[0]
}

export async function deleteArticle(id: string): Promise<void> {
  await db.delete(newsArticles).where(eq(newsArticles.id, id))
}

export async function incrementArticleViewCount(id: string): Promise<void> {
  await db
    .update(newsArticles)
    .set({ viewCount: sql<number>`${newsArticles.viewCount} + 1` })
    .where(eq(newsArticles.id, id))
}

export async function findArticlesByIds(ids: string[]): Promise<NewsArticle[]> {
  if (ids.length === 0) return []
  return (
    db
      .select()
      .from(newsArticles)
      // F-177:推荐/排行批量取文章必须同时排除 status=0 的下架稿,
      // 否则已下架文章仍出现在推荐位且带正文(列表只按 isPublished 过滤会漏 status)。
      .where(
        and(
          inArray(newsArticles.id, ids),
          eq(newsArticles.isPublished, true),
          eq(newsArticles.status, 1),
        ),
      )
      .orderBy(desc(newsArticles.publishedAt))
  )
}

export async function findMyArticles(
  authorId: string,
  opts: { page: number; pageSize: number },
): Promise<{ list: ArticleWithCategory[]; total: number; page: number; pageSize: number }> {
  const where = eq(newsArticles.authorId, authorId)
  const [rows, totalRows] = await Promise.all([
    db
      .select({ article: newsArticles, categoryName: newsCategories.name })
      .from(newsArticles)
      .leftJoin(newsCategories, eq(newsArticles.categoryId, newsCategories.id))
      .where(where)
      .orderBy(desc(newsArticles.createdAt))
      .limit(opts.pageSize)
      .offset((opts.page - 1) * opts.pageSize),
    db
      .select({ count: sql<number>`count(*)::int` })
      .from(newsArticles)
      .where(where),
  ])
  const list: ArticleWithCategory[] = rows.map((r) => ({
    ...r.article,
    categoryName: r.categoryName,
  }))
  return { list, total: totalRows[0]?.count ?? 0, page: opts.page, pageSize: opts.pageSize }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠