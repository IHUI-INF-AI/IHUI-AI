// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { and, asc, desc, eq, isNotNull, sql } from 'drizzle-orm'
import { db } from './index.js'
import { asContainsTerm } from '../utils/like-escape.js'
import {
  aiWorldCategories,
  aiWorldItems,
  aiWorldRankings,
  aiWorldSyncLog,
  userFavorites,
  type AiWorldCategory,
  type AiWorldItem,
  type AiWorldRanking,
  type AiWorldSyncLog as SyncLogRow,
} from '@ihui/database'

export type ItemKind = 'news' | 'paper' | 'project' | 'tool' | 'app'

export async function findAiWorldCategories(): Promise<AiWorldCategory[]> {
  return db
    .select()
    .from(aiWorldCategories)
    .where(eq(aiWorldCategories.status, 1))
    .orderBy(asc(aiWorldCategories.sort), asc(aiWorldCategories.id))
}

export async function findAiWorldCategoryBySlug(
  slug: string,
): Promise<AiWorldCategory | undefined> {
  const rows = await db
    .select()
    .from(aiWorldCategories)
    // F-251:公开分类查询只允许启用分类,下线条目不再参与筛选/曝光。
    .where(and(eq(aiWorldCategories.slug, slug), eq(aiWorldCategories.status, 1)))
    .limit(1)
  return rows[0]
}

export async function findAiWorldItemById(id: string): Promise<AiWorldItem | undefined> {
  // F-251:公开详情直查必须带 status=1;此前下线条目仍可读且累加 view_count。
  const rows = await db
    .select()
    .from(aiWorldItems)
    .where(and(eq(aiWorldItems.id, id), eq(aiWorldItems.status, 1)))
    .limit(1)
  return rows[0]
}

export interface ListItemsOptions {
  kind?: ItemKind
  categorySlug?: string
  region?: 'cn' | 'global'
  limit?: number
  offset?: number
  search?: string
  orderBy?: 'latest' | 'hot' | 'published' | 'trending'
}

export async function listAiWorldItems(opts: ListItemsOptions = {}): Promise<AiWorldItem[]> {
  const limit = Math.min(opts.limit ?? 30, 100)
  const offset = Math.max(opts.offset ?? 0, 0)
  const conditions = [eq(aiWorldItems.status, 1)]

  if (opts.kind) conditions.push(eq(aiWorldItems.kind, opts.kind))

  if (opts.categorySlug) {
    const cat = await findAiWorldCategoryBySlug(opts.categorySlug)
    if (cat) conditions.push(eq(aiWorldItems.categoryId, cat.id))
  }

  if (opts.region === 'cn') {
    conditions.push(sql`${aiWorldItems.metadata}->>'region' = 'cn'`)
  } else if (opts.region === 'global') {
    conditions.push(sql`COALESCE(${aiWorldItems.metadata}->>'region', 'global') <> 'cn'`)
  }

  if (opts.search) {
    // 2026-07-24 安全加固:转义 ilike 通配符 % _ \ 防止 wildcard injection DoS
    const escapedSearch = asContainsTerm(opts.search)
    conditions.push(
      sql`(${aiWorldItems.title} ILIKE ${escapedSearch} OR ${aiWorldItems.summary} ILIKE ${escapedSearch})`,
    )
  }

  // 2026-08-06 修复:latest 按发布时间(COALESCE published_at, fetched_at)排序。
  // 此前按 fetched_at(入库时间)排序 → 每日同步刷新旧条目入库时间(如 venturebeat
  // 1 月旧闻 fetched_at=今天)把真实新新闻(8/5 techcrunch)挤下去 → 页面显示旧数据。
  const order =
    opts.orderBy === 'hot'
      ? desc(aiWorldItems.likeCount)
      : opts.orderBy === 'published'
        ? desc(aiWorldItems.publishedAt)
        : opts.orderBy === 'trending'
          ? opts.kind === 'tool'
            ? sql`COALESCE((${aiWorldItems.trendingMetrics}->>'githubStars')::numeric, 0) DESC`
            : desc(aiWorldItems.trendingScore)
          : opts.kind === 'app'
            ? sql`COALESCE((${aiWorldItems.metadata}->>'pinned')::int, 0) DESC, COALESCE((${aiWorldItems.metadata}->>'catalogOrder')::int, 9999) ASC, COALESCE(${aiWorldItems.publishedAt}, ${aiWorldItems.fetchedAt}) DESC`
            : sql`COALESCE(${aiWorldItems.publishedAt}, ${aiWorldItems.fetchedAt}) DESC`

  return db
    .select()
    .from(aiWorldItems)
    .where(and(...conditions))
    .orderBy(order)
    .limit(limit)
    .offset(offset)
}

export async function countAiWorldItems(
  opts: Pick<ListItemsOptions, 'kind' | 'categorySlug' | 'region' | 'search'> = {},
): Promise<number> {
  const conditions = [eq(aiWorldItems.status, 1)]
  if (opts.kind) conditions.push(eq(aiWorldItems.kind, opts.kind))
  if (opts.categorySlug) {
    const cat = await findAiWorldCategoryBySlug(opts.categorySlug)
    if (cat) conditions.push(eq(aiWorldItems.categoryId, cat.id))
  }
  if (opts.region === 'cn') {
    conditions.push(sql`${aiWorldItems.metadata}->>'region' = 'cn'`)
  } else if (opts.region === 'global') {
    conditions.push(sql`COALESCE(${aiWorldItems.metadata}->>'region', 'global') <> 'cn'`)
  }
  if (opts.search) {
    // 2026-07-24 安全加固:转义 ilike 通配符 % _ \ 防止 wildcard injection DoS
    const escapedSearch = asContainsTerm(opts.search)
    // F-250:count 必须与 list 用同一组搜索条件(标题 OR 摘要)。此前只按 title,
    // 搜索词命中 summary 时 total 偏小、分页器提前「没有更多」,甚至 total=0 但列表有数据。
    conditions.push(
      sql`(${aiWorldItems.title} ILIKE ${escapedSearch} OR ${aiWorldItems.summary} ILIKE ${escapedSearch})`,
    )
  }
  const rows = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(aiWorldItems)
    .where(and(...conditions))
  return rows[0]?.count ?? 0
}

export async function findAiWorldHotItems(kind: ItemKind, limit = 10): Promise<AiWorldItem[]> {
  return db
    .select()
    .from(aiWorldItems)
    .where(and(eq(aiWorldItems.kind, kind), eq(aiWorldItems.status, 1)))
    .orderBy(
      desc(aiWorldItems.likeCount),
      desc(aiWorldItems.viewCount),
      desc(aiWorldItems.fetchedAt),
    )
    .limit(limit)
}

export async function findRecentSyncLogs(limit = 20): Promise<SyncLogRow[]> {
  return db.select().from(aiWorldSyncLog).orderBy(desc(aiWorldSyncLog.startedAt)).limit(limit)
}

/** 增加浏览数(详情页调用) */
export async function incrementViewCount(id: string): Promise<void> {
  await db
    .update(aiWorldItems)
    .set({ viewCount: sql`${aiWorldItems.viewCount} + 1` })
    .where(eq(aiWorldItems.id, id))
}

// ===== 模型排行榜查询(2026-07-22 新增) =====

export interface ListRankingsOptions {
  leaderboard?: string
  category?: string
  limit?: number
  offset?: number
}

/** 查询排行榜列表(按 rank asc 排序) */
export async function listAiWorldRankings(
  opts: ListRankingsOptions = {},
): Promise<AiWorldRanking[]> {
  const limit = Math.min(opts.limit ?? 30, 100)
  const offset = Math.max(opts.offset ?? 0, 0)
  const conditions = []

  if (opts.leaderboard) conditions.push(eq(aiWorldRankings.leaderboard, opts.leaderboard))
  if (opts.category) conditions.push(eq(aiWorldRankings.category, opts.category))

  const query = db
    .select()
    .from(aiWorldRankings)
    .orderBy(
      asc(aiWorldRankings.leaderboard),
      asc(aiWorldRankings.category),
      asc(aiWorldRankings.rank),
    )
    .limit(limit)
    .offset(offset)

  return conditions.length > 0 ? query.where(and(...conditions)) : query
}

/** 计数排行榜条目 */
export async function countAiWorldRankings(opts: ListRankingsOptions = {}): Promise<number> {
  const conditions = []
  if (opts.leaderboard) conditions.push(eq(aiWorldRankings.leaderboard, opts.leaderboard))
  if (opts.category) conditions.push(eq(aiWorldRankings.category, opts.category))

  const query = db.select({ count: sql<number>`count(*)::int` }).from(aiWorldRankings)

  const rows = conditions.length > 0 ? await query.where(and(...conditions)) : await query
  return rows[0]?.count ?? 0
}

/** 可用榜单列表(去重 leaderboard 字段,聚合 categories) */
export async function listLeaderboards(): Promise<
  Array<{ leaderboard: string; categories: string[] }>
> {
  const rows = await db
    .select({
      leaderboard: aiWorldRankings.leaderboard,
      categories: sql<string[]>`array_agg(distinct ${aiWorldRankings.category})`,
    })
    .from(aiWorldRankings)
    .groupBy(aiWorldRankings.leaderboard)
    .orderBy(asc(aiWorldRankings.leaderboard))
  return rows.map((r) => ({
    leaderboard: r.leaderboard,
    categories: Array.isArray(r.categories) ? r.categories : [],
  }))
}

// ===== 热度排行查询(2026-07-22 新增) =====

export interface ListTrendingOptions {
  kind?: ItemKind
  limit?: number
  offset?: number
}

/** 热度排行(按 trendingScore desc,过滤 trendingScore IS NOT NULL) */
export async function listTrendingItems(opts: ListTrendingOptions = {}): Promise<AiWorldItem[]> {
  const limit = Math.min(opts.limit ?? 30, 100)
  const offset = Math.max(opts.offset ?? 0, 0)
  const conditions = [eq(aiWorldItems.status, 1), isNotNull(aiWorldItems.trendingScore)]

  if (opts.kind) conditions.push(eq(aiWorldItems.kind, opts.kind))

  return db
    .select()
    .from(aiWorldItems)
    .where(and(...conditions))
    .orderBy(desc(aiWorldItems.trendingScore), desc(aiWorldItems.fetchedAt))
    .limit(limit)
    .offset(offset)
}

/** 热度排行计数(过滤 trendingScore IS NOT NULL) */
export async function countTrendingItems(opts: ListTrendingOptions = {}): Promise<number> {
  const conditions = [eq(aiWorldItems.status, 1), isNotNull(aiWorldItems.trendingScore)]
  if (opts.kind) conditions.push(eq(aiWorldItems.kind, opts.kind))

  const rows = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(aiWorldItems)
    .where(and(...conditions))
  return rows[0]?.count ?? 0
}

/**
 * 查询用户收藏的 ai-world 条目(关联 aiWorldItems 取标题/封面,2026-08-06 立)。
 * 收藏记录存 userFavorites(resourceType='aiworld'),经 aiWorldItems 关联取展示字段。
 */
/** 收藏列表条目(精简展示字段) */
export interface AiWorldFavoriteItem {
  id: string
  slug: string | null
  title: string
  coverImage: string | null
  viewCount: number
  createdAt: Date
}

export async function findAiWorldFavorites(userId: string): Promise<AiWorldFavoriteItem[]> {
  try {
    const rows = await db
      .select({
        id: aiWorldItems.id,
        slug: aiWorldItems.slug,
        title: aiWorldItems.title,
        coverImage: aiWorldItems.coverImage,
        viewCount: aiWorldItems.viewCount,
        createdAt: aiWorldItems.createdAt,
      })
      .from(userFavorites)
      .innerJoin(aiWorldItems, eq(aiWorldItems.id, userFavorites.resourceId))
      .where(and(eq(userFavorites.userId, userId), eq(userFavorites.resourceType, 'aiworld')))
      .orderBy(desc(userFavorites.createdAt))
    return rows
  } catch {
    return []
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
