// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import {
  pgTable,
  uuid,
  bigserial,
  varchar,
  text,
  integer,
  boolean,
  timestamp,
  index,
  jsonb,
} from 'drizzle-orm/pg-core'
import { users } from './users.js'

/**
 * 资讯分类表。
 */
export const newsCategories = pgTable(
  'news_categories',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    name: varchar('name', { length: 100 }).notNull(),
    sort: integer('sort').default(0).notNull(),
    status: integer('status').default(1).notNull(), // 1=启用 0=禁用
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => ({ sortIdx: index('news_categories_sort_idx').on(t.sort) }),
)

/**
 * 资讯文章表。
 * status: 0=草稿 1=已发布。
 */
export const newsArticles = pgTable(
  'news_articles',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    categoryId: uuid('category_id').references(() => newsCategories.id, { onDelete: 'set null' }),
    title: varchar('title', { length: 200 }).notNull(),
    summary: varchar('summary', { length: 500 }),
    content: text('content').notNull(),
    coverImage: varchar('cover_image', { length: 512 }),
    authorId: uuid('author_id').references(() => users.id, { onDelete: 'set null' }),
    authorName: varchar('author_name', { length: 100 }),
    isPublished: boolean('is_published').default(false).notNull(),
    isPinned: boolean('is_pinned').default(false).notNull(),
    viewCount: integer('view_count').default(0).notNull(),
    sort: integer('sort').default(0).notNull(),
    status: integer('status').default(0).notNull(),
    publishedAt: timestamp('published_at', { withTimezone: true }),
    /** 上游原始条目 ID(AIHOT items.id),用于增量回填与幂等更新 */
    externalId: varchar('external_id', { length: 64 }),
    /** 原文链接(独立存储,不再只藏在 content HTML 中) */
    sourceUrl: varchar('source_url', { length: 1024 }),
    /** 上游原始标题(翻译/改写前) */
    originalTitle: varchar('original_title', { length: 300 }),
    /** 原文真实发布时间(区别于入库批次时间) */
    originalPublishedAt: timestamp('original_published_at', { withTimezone: true }),
    /** AI 精选评分 0-100 */
    aiScore: integer('ai_score'),
    /** AI 推荐理由(可解释:为什么值得看) */
    recommendReason: varchar('recommend_reason', { length: 500 }),
    /** 是否进入「精选」信息流 */
    isSelected: boolean('is_selected').default(false).notNull(),
    /** 事件聚合 ID:同一事件的多家报道共享同一 storyPublicId */
    storyPublicId: varchar('story_public_id', { length: 64 }),
    /** 主题标签(公司/技术方向/内容类型),供主题筛选与跨端展示 */
    topicTags: jsonb('topic_tags').default('[]').notNull(),
    /** 采集来源标识(aihot / manual 等) */
    ingestSource: varchar('ingest_source', { length: 32 }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => ({
    catIdx: index('news_articles_category_idx').on(t.categoryId),
    pubIdx: index('news_articles_published_idx').on(t.isPublished),
    // 2026-09-06 P0:公开资讯列表 `is_published=true AND status=1 ORDER BY published_at DESC`,
    // 现有 isPublished 单列索引选择性差,补 (is_published, status, published_at DESC) 复合
    pubStatusDateIdx: index('news_articles_pub_status_date_idx').on(
      t.isPublished,
      t.status,
      t.publishedAt.desc(),
    ),
  }),
)

export const newsHotTopics = pgTable(
  'news_hot_topics',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    storyPublicId: varchar('story_public_id', { length: 64 }).notNull().unique(),
    externalItemId: varchar('external_item_id', { length: 64 }),
    rank: integer('rank').default(0).notNull(),
    title: varchar('title', { length: 300 }).notNull(),
    summary: text('summary'),
    sourceName: varchar('source_name', { length: 120 }),
    originalUrl: varchar('original_url', { length: 1024 }),
    sourceCount: integer('source_count').default(0).notNull(),
    signalCount: integer('signal_count').default(0).notNull(),
    participantCount: integer('participant_count').default(0).notNull(),
    sourceNames: jsonb('source_names').default('[]').notNull(),
    latestAt: timestamp('latest_at', { withTimezone: true }),
    fetchedAt: timestamp('fetched_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => ({ rankIdx: index('ix_news_hot_topics_rank').on(t.rank) }),
)

export const newsReports = pgTable(
  'news_reports',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    reportKey: varchar('report_key', { length: 64 }).notNull().unique(),
    kind: varchar('kind', { length: 16 }).notNull(),
    period: varchar('period', { length: 32 }).notNull(),
    title: varchar('title', { length: 300 }),
    summary: text('summary'),
    payload: jsonb('payload').default('{}').notNull(),
    generatedAt: timestamp('generated_at', { withTimezone: true }),
    fetchedAt: timestamp('fetched_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => ({ kindPeriodIdx: index('ix_news_reports_kind_period').on(t.kind, t.period) }),
)

/**
 * 资讯变更账本（2026-12-20）：由 news_articles 触发器写入，记录公开状态、精选状态与可见字段变化。
 * 供 /api/news/agent/ledger 做原子增删改同步（snapshot 一次，ledger 持续追平）；seq 是单调水位。
 */
export const newsArticleChangeLog = pgTable(
  'news_article_change_log',
  {
    seq: bigserial('seq', { mode: 'number' }).primaryKey(),
    articleId: uuid('article_id').notNull(),
    changedAt: timestamp('changed_at', { withTimezone: true }).defaultNow().notNull(),
    selectedBefore: boolean('selected_before').default(false).notNull(),
    selectedAfter: boolean('selected_after').default(false).notNull(),
    activeBefore: boolean('active_before').default(false).notNull(),
    activeAfter: boolean('active_after').default(false).notNull(),
    reason: varchar('reason', { length: 24 }).default('update').notNull(),
  },
  (t) => ({
    articleIdx: index('ix_news_article_change_log_article').on(t.articleId, t.seq),
  }),
)

/**
 * 额度重置监控快照（2026-12-21 立）：五家（codex / antigravity / claude / grok-bot / minimax）各一行。
 * payload 存归一化快照（events/activities/monitor）；上游限流或抖动时保留上次成功快照，
 * last_attempt_at / last_error 记录最近一次尝试，供页面展示「监控状态」。
 */
export const newsResetSnapshots = pgTable('news_reset_snapshots', {
  provider: varchar('provider', { length: 24 }).primaryKey(),
  payload: jsonb('payload').default('{}').notNull(),
  fullFetchedAt: timestamp('full_fetched_at', { withTimezone: true }),
  sourceCheckedAt: timestamp('source_checked_at', { withTimezone: true }),
  fetchedAt: timestamp('fetched_at', { withTimezone: true }).defaultNow().notNull(),
  lastAttemptAt: timestamp('last_attempt_at', { withTimezone: true }),
  lastError: varchar('last_error', { length: 300 }),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
})

export type NewsCategory = typeof newsCategories.$inferSelect
export type NewNewsCategory = typeof newsCategories.$inferInsert
export type NewsArticle = typeof newsArticles.$inferSelect
export type NewNewsArticle = typeof newsArticles.$inferInsert
export type NewsHotTopic = typeof newsHotTopics.$inferSelect
export type NewsReport = typeof newsReports.$inferSelect
export type NewsArticleChangeLog = typeof newsArticleChangeLog.$inferSelect
export type NewsResetSnapshotRow = typeof newsResetSnapshots.$inferSelect
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
