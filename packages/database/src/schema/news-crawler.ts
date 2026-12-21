// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import {
  pgTable,
  uuid,
  varchar,
  text,
  integer,
  boolean,
  timestamp,
  jsonb,
  real,
  index,
  unique,
} from 'drizzle-orm/pg-core'

/**
 * 新闻爬虫数据源表（news_crawler_sources）。
 * - source_type: rss / html / api / json。
 * - schedule_cron: 调度 cron 表达式（5 字段）。
 * - selector_config: CSS/XPath/JSON 提取规则（jsonb）。
 * - status: active / paused / error。
 */
export const newsCrawlerSources = pgTable(
  'news_crawler_sources',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    name: varchar('name', { length: 200 }).notNull().unique(),
    url: varchar('url', { length: 1000 }).notNull(),
    sourceType: varchar('source_type', { length: 32 }).default('rss').notNull(),
    scheduleCron: varchar('schedule_cron', { length: 64 }).default('0 * * * *').notNull(),
    selectorConfig: jsonb('selector_config').notNull().default({}),
    status: varchar('status', { length: 32 }).default('active').notNull(),
    lastFetchAt: timestamp('last_fetch_at', { withTimezone: true }),
    lastFetchStatus: varchar('last_fetch_status', { length: 32 }),
    lastFetchCount: integer('last_fetch_count'),
    lastError: text('last_error'),
    enabled: boolean('enabled').default(true).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => ({
    statusIdx: index('news_crawler_sources_status_idx').on(t.status),
    enabledIdx: index('news_crawler_sources_enabled_idx').on(t.enabled),
  }),
)

/**
 * 新闻爬虫抓取的文章表（news_crawler_articles）。
 * - (source_id + original_url) 唯一，避免重复入库。
 * - dedupe_hash: 内容指纹（用于跨源去重）。
 * - status: pending / stored / discarded。
 */
export const newsCrawlerArticles = pgTable(
  'news_crawler_articles',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    sourceId: uuid('source_id')
      .references(() => newsCrawlerSources.id, { onDelete: 'cascade' })
      .notNull(),
    title: varchar('title', { length: 500 }).notNull(),
    summary: text('summary'),
    content: text('content'),
    originalUrl: varchar('original_url', { length: 1000 }).notNull(),
    author: varchar('author', { length: 200 }),
    publishedAt: timestamp('published_at', { withTimezone: true }),
    coverImage: varchar('cover_image', { length: 1000 }),
    tags: jsonb('tags').notNull().default([]),
    dedupeHash: varchar('dedupe_hash', { length: 64 }),
    status: varchar('status', { length: 32 }).default('stored').notNull(),
    rawPayload: jsonb('raw_payload'),
    fetchedAt: timestamp('fetched_at', { withTimezone: true }).defaultNow().notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => ({
    sourceIdx: index('news_crawler_articles_source_idx').on(t.sourceId),
    statusIdx: index('news_crawler_articles_status_idx').on(t.status),
    dedupeIdx: index('news_crawler_articles_dedupe_idx').on(t.dedupeHash),
    sourceUrlUniq: unique('news_crawler_articles_source_url_uniq').on(t.sourceId, t.originalUrl),
  }),
)

export type NewsCrawlerSource = typeof newsCrawlerSources.$inferSelect
export type NewNewsCrawlerSource = typeof newsCrawlerSources.$inferInsert
export type NewsCrawlerArticle = typeof newsCrawlerArticles.$inferSelect
export type NewNewsCrawlerArticle = typeof newsCrawlerArticles.$inferInsert

/** 资讯生产流水线全局配置（单行 id=1）：分步模型、模型开关与调用预算。 */
export const newsEnginePipelineSettings = pgTable('news_engine_pipeline_settings', {
  id: integer('id').primaryKey().default(1),
  config: jsonb('config').notNull().default({}),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
})

/** 资讯生产流水线运行记录：每轮预筛、双评、写作、模型调用与错误摘要。 */
export const newsEnginePipelineRuns = pgTable(
  'news_engine_pipeline_runs',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    status: varchar('status', { length: 32 }).notNull().default('completed'),
    mode: varchar('mode', { length: 16 }).notNull().default('heuristic'),
    triggeredBy: varchar('triggered_by', { length: 100 }),
    startedAt: timestamp('started_at', { withTimezone: true }).defaultNow().notNull(),
    finishedAt: timestamp('finished_at', { withTimezone: true }),
    candidates: integer('candidates').default(0).notNull(),
    prefilterPassed: integer('prefilter_passed').default(0).notNull(),
    selectedCount: integer('selected_count').default(0).notNull(),
    processedCount: integer('processed_count').default(0).notNull(),
    modelCalls: integer('model_calls').default(0).notNull(),
    budgetLimit: integer('budget_limit').default(0).notNull(),
    durationMs: integer('duration_ms'),
    summary: jsonb('summary').notNull().default({}),
    errors: jsonb('errors').notNull().default([]),
  },
  (t) => ({
    startedIdx: index('news_engine_pipeline_runs_started_idx').on(t.startedAt),
    statusIdx: index('news_engine_pipeline_runs_status_idx').on(t.status),
  }),
)

/** 人工评分更正与归属覆盖：既是内容诊断输入，也是 SelectBench 的真实标注来源。 */
export const newsEngineArticleFeedback = pgTable(
  'news_engine_article_feedback',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    articleId: uuid('article_id')
      .references(() => newsCrawlerArticles.id, { onDelete: 'cascade' })
      .notNull(),
    humanScore: integer('human_score'),
    overrideSelected: boolean('override_selected'),
    correctedFields: jsonb('corrected_fields').notNull().default({}),
    note: text('note'),
    judgedBy: varchar('judged_by', { length: 100 }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => ({
    articleIdx: index('news_engine_article_feedback_article_idx').on(t.articleId),
    createdIdx: index('news_engine_article_feedback_created_idx').on(t.createdAt),
  }),
)

/** 事件归属人工锁定：force_join 强制并入锚点文章，force_isolate 强制单独成簇。 */
export const newsEngineClusterOverrides = pgTable(
  'news_engine_cluster_overrides',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    articleId: uuid('article_id')
      .references(() => newsCrawlerArticles.id, { onDelete: 'cascade' })
      .notNull(),
    action: varchar('action', { length: 24 }).notNull(),
    anchorArticleId: uuid('anchor_article_id').references(() => newsCrawlerArticles.id, {
      onDelete: 'set null',
    }),
    note: text('note'),
    updatedBy: varchar('updated_by', { length: 100 }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => ({
    articleUniq: unique('news_engine_cluster_overrides_article_uniq').on(t.articleId),
    actionIdx: index('news_engine_cluster_overrides_action_idx').on(t.action),
  }),
)

/** 模型三分类与复核缓存：same_event / follow_up / unrelated。 */
export const newsEngineClusterDecisions = pgTable(
  'news_engine_cluster_decisions',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    pairKey: varchar('pair_key', { length: 120 }).notNull(),
    articleAId: uuid('article_a_id').notNull(),
    articleBId: uuid('article_b_id').notNull(),
    relation: varchar('relation', { length: 24 }).notNull(),
    confidence: real('confidence').default(0.5).notNull(),
    reason: text('reason'),
    model: varchar('model', { length: 160 }),
    reviewerModel: varchar('reviewer_model', { length: 160 }),
    reviewed: boolean('reviewed').default(false).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => ({
    pairUniq: unique('news_engine_cluster_decisions_pair_uniq').on(t.pairKey),
    createdIdx: index('news_engine_cluster_decisions_created_idx').on(t.createdAt),
  }),
)

/** 自有引擎自动成刊（日报/周报/月报）：规则编排或模型总述后的完整刊物。 */
export const newsEngineIssues = pgTable(
  'news_engine_issues',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    kind: varchar('kind', { length: 16 }).notNull(),
    period: varchar('period', { length: 32 }).notNull(),
    title: varchar('title', { length: 300 }).notNull(),
    overview: text('overview'),
    itemCount: integer('item_count').default(0).notNull(),
    sourceCount: integer('source_count').default(0).notNull(),
    model: varchar('model', { length: 160 }),
    triggeredBy: varchar('triggered_by', { length: 100 }),
    payload: jsonb('payload').notNull().default({}),
    generatedAt: timestamp('generated_at', { withTimezone: true }).defaultNow().notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => ({
    kindPeriodUniq: unique('news_engine_issues_kind_period_uniq').on(t.kind, t.period),
    generatedIdx: index('news_engine_issues_generated_idx').on(t.generatedAt),
  }),
)

/** 信源采集运行记录：预算熔断、失败源与耗时留痕，用于运营诊断与告警。 */
export const newsEngineIngestRuns = pgTable(
  'news_engine_ingest_runs',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    trigger: varchar('trigger', { length: 48 }).default('scheduler').notNull(),
    sources: integer('sources').default(0).notNull(),
    fetched: integer('fetched').default(0).notNull(),
    inserted: integer('inserted').default(0).notNull(),
    skipped: integer('skipped').default(0).notNull(),
    failed: integer('failed').default(0).notNull(),
    durationMs: integer('duration_ms').default(0).notNull(),
    budgetLimit: integer('budget_limit').default(0).notNull(),
    budgetExhausted: boolean('budget_exhausted').default(false).notNull(),
    summary: jsonb('summary').notNull().default({}),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => ({
    createdIdx: index('news_engine_ingest_runs_created_idx').on(t.createdAt),
  }),
)

export type NewsEnginePipelineSetting = typeof newsEnginePipelineSettings.$inferSelect
export type NewsEngineIssueRow = typeof newsEngineIssues.$inferSelect
export type NewsEnginePipelineRun = typeof newsEnginePipelineRuns.$inferSelect
export type NewsEngineArticleFeedback = typeof newsEngineArticleFeedback.$inferSelect
export type NewsEngineClusterOverride = typeof newsEngineClusterOverrides.$inferSelect
export type NewsEngineClusterDecision = typeof newsEngineClusterDecisions.$inferSelect
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
