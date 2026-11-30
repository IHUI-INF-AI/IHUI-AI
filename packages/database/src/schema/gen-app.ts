// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 生成式应用平台数据模型（V1）。

import {
  pgTable,
  uuid,
  varchar,
  text,
  timestamp,
  integer,
  boolean,
  jsonb,
  unique,
  index,
} from 'drizzle-orm/pg-core'
import { users } from './users.js'
import { tenants } from './tenant.js'

/**
 * 应用项目。
 *
 * spec 是当前草稿；published_spec 是最近一次已发布快照。
 * 页数/集合数以 spec JSON 为准，列表页另存冗余计数便于广场排序。
 */
export const genApps = pgTable(
  'gen_apps',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    tenantId: uuid('tenant_id')
      .references(() => tenants.id, { onDelete: 'cascade' })
      .notNull(),
    ownerId: uuid('owner_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    slug: varchar('slug', { length: 128 }).notNull(),
    shortCode: varchar('short_code', { length: 16 }).notNull(),
    name: varchar('name', { length: 128 }).notNull(),
    description: text('description'),
    icon: varchar('icon', { length: 512 }),
    cover: varchar('cover', { length: 512 }),
    status: varchar('status', { length: 16 }).default('draft').notNull(),
    spec: jsonb('spec').$type<Record<string, unknown>>().notNull(),
    publishedSpec: jsonb('published_spec').$type<Record<string, unknown>>(),
    version: integer('version').default(0).notNull(),
    publishedVersion: integer('published_version').default(0).notNull(),
    pageCount: integer('page_count').default(0).notNull(),
    collectionCount: integer('collection_count').default(0).notNull(),
    listed: boolean('listed').default(false).notNull(),
    category: varchar('category', { length: 64 }),
    tags: jsonb('tags').$type<string[]>().default([]).notNull(),
    aiConfig: jsonb('ai_config').$type<Record<string, unknown>>().default({}).notNull(),
    settings: jsonb('settings').$type<Record<string, unknown>>().default({}).notNull(),
    publishedAt: timestamp('published_at', { withTimezone: true }),
    deletedAt: timestamp('deleted_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => ({
    tenantSlugUnique: unique().on(t.tenantId, t.slug),
    shortCodeUnique: unique().on(t.shortCode),
    tenantStatusIdx: index('gen_apps_tenant_status_idx').on(t.tenantId, t.status),
    ownerIdx: index('gen_apps_owner_idx').on(t.ownerId),
    listedIdx: index('gen_apps_listed_idx').on(t.listed, t.status),
  }),
)

/** 发布版本快照。最多保留 5 个，由清理任务执行。 */
export const genAppVersions = pgTable(
  'gen_app_versions',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    tenantId: uuid('tenant_id')
      .references(() => tenants.id, { onDelete: 'cascade' })
      .notNull(),
    appId: uuid('app_id')
      .references(() => genApps.id, { onDelete: 'cascade' })
      .notNull(),
    version: integer('version').notNull(),
    spec: jsonb('spec').$type<Record<string, unknown>>().notNull(),
    createdBy: uuid('created_by').references(() => users.id, { onDelete: 'set null' }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => ({
    appVersionUnique: unique().on(t.appId, t.version),
    appCreatedIdx: index('gen_app_versions_app_created_idx').on(t.appId, t.createdAt),
  }),
)

/** 数据集合元数据；业务字段存 records.data JSONB。 */
export const genAppCollections = pgTable(
  'gen_app_collections',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    tenantId: uuid('tenant_id')
      .references(() => tenants.id, { onDelete: 'cascade' })
      .notNull(),
    appId: uuid('app_id')
      .references(() => genApps.id, { onDelete: 'cascade' })
      .notNull(),
    key: varchar('key', { length: 64 }).notNull(),
    name: varchar('name', { length: 100 }).notNull(),
    description: text('description'),
    schema: jsonb('schema').$type<Record<string, unknown>>().notNull(),
    indexes: jsonb('indexes').$type<string[]>().default([]).notNull(),
    version: integer('version').default(1).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => ({
    appKeyUnique: unique().on(t.appId, t.key),
    appIdx: index('gen_app_collections_app_idx').on(t.appId),
  }),
)

/** 数据记录：系统字段建列，业务字段放 JSONB。 */
export const genAppRecords = pgTable(
  'gen_app_records',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    tenantId: uuid('tenant_id')
      .references(() => tenants.id, { onDelete: 'cascade' })
      .notNull(),
    appId: uuid('app_id')
      .references(() => genApps.id, { onDelete: 'cascade' })
      .notNull(),
    collectionId: uuid('collection_id')
      .references(() => genAppCollections.id, { onDelete: 'cascade' })
      .notNull(),
    submitterId: uuid('submitter_id').references(() => users.id, { onDelete: 'set null' }),
    status: varchar('status', { length: 16 }).default('pending').notNull(),
    data: jsonb('data').$type<Record<string, unknown>>().default({}).notNull(),
    /** 规范化手机号，用于同项目同号码去重；非手机号字段为空。 */
    phoneNormalized: varchar('phone_normalized', { length: 32 }),
    reviewReason: text('review_reason'),
    reviewedBy: uuid('reviewed_by').references(() => users.id, { onDelete: 'set null' }),
    reviewedAt: timestamp('reviewed_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => ({
    appCollectionStatusIdx: index('gen_app_records_app_coll_status_idx').on(
      t.appId,
      t.collectionId,
      t.status,
    ),
    appCollectionSubmitterIdx: index('gen_app_records_app_coll_submitter_idx').on(
      t.appId,
      t.collectionId,
      t.submitterId,
    ),
    phoneIdx: index('gen_app_records_phone_idx').on(t.appId, t.phoneNormalized),
    phoneUnique: unique().on(t.appId, t.collectionId, t.phoneNormalized),
    createdIdx: index('gen_app_records_created_idx').on(t.appId, t.createdAt),
  }),
)

/** 记录变更/审核/状态流转事件。 */
export const genAppRecordEvents = pgTable(
  'gen_app_record_events',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    tenantId: uuid('tenant_id')
      .references(() => tenants.id, { onDelete: 'cascade' })
      .notNull(),
    appId: uuid('app_id')
      .references(() => genApps.id, { onDelete: 'cascade' })
      .notNull(),
    recordId: uuid('record_id')
      .references(() => genAppRecords.id, { onDelete: 'cascade' })
      .notNull(),
    actorId: uuid('actor_id').references(() => users.id, { onDelete: 'set null' }),
    type: varchar('type', { length: 64 }).notNull(),
    payload: jsonb('payload').$type<Record<string, unknown>>().default({}).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => ({
    recordCreatedIdx: index('gen_app_record_events_record_idx').on(t.recordId, t.createdAt),
    appCreatedIdx: index('gen_app_record_events_app_idx').on(t.appId, t.createdAt),
  }),
)

/** 项目成员：owner / data_manager。visitor 不落表，按登录用户动态判定。 */
export const genAppPermissions = pgTable(
  'gen_app_permissions',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    tenantId: uuid('tenant_id')
      .references(() => tenants.id, { onDelete: 'cascade' })
      .notNull(),
    appId: uuid('app_id')
      .references(() => genApps.id, { onDelete: 'cascade' })
      .notNull(),
    userId: uuid('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    role: varchar('role', { length: 16 }).default('visitor').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => ({
    appUserUnique: unique().on(t.appId, t.userId),
    userIdx: index('gen_app_permissions_user_idx').on(t.userId),
  }),
)

/** 生成/迁移/导入/编译任务。 */
export const genAppJobs = pgTable(
  'gen_app_jobs',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    tenantId: uuid('tenant_id')
      .references(() => tenants.id, { onDelete: 'cascade' })
      .notNull(),
    appId: uuid('app_id')
      .references(() => genApps.id, { onDelete: 'cascade' })
      .notNull(),
    type: varchar('type', { length: 32 }).notNull(),
    status: varchar('status', { length: 16 }).default('queued').notNull(),
    payload: jsonb('payload').$type<Record<string, unknown>>().default({}).notNull(),
    result: jsonb('result').$type<Record<string, unknown>>(),
    progress: integer('progress').default(0).notNull(),
    error: text('error'),
    createdBy: uuid('created_by').references(() => users.id, { onDelete: 'set null' }),
    startedAt: timestamp('started_at', { withTimezone: true }),
    finishedAt: timestamp('finished_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => ({
    appCreatedIdx: index('gen_app_jobs_app_created_idx').on(t.appId, t.createdAt),
    statusIdx: index('gen_app_jobs_status_idx').on(t.status),
  }),
)

/** 文件资产元数据；实际文件在对象存储。 */
export const genAppAssets = pgTable(
  'gen_app_assets',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    tenantId: uuid('tenant_id')
      .references(() => tenants.id, { onDelete: 'cascade' })
      .notNull(),
    appId: uuid('app_id')
      .references(() => genApps.id, { onDelete: 'cascade' })
      .notNull(),
    uploaderId: uuid('uploader_id').references(() => users.id, { onDelete: 'set null' }),
    storageKey: varchar('storage_key', { length: 512 }).notNull(),
    mime: varchar('mime', { length: 128 }).notNull(),
    sizeBytes: integer('size_bytes').default(0).notNull(),
    sha256: varchar('sha256', { length: 64 }),
    scanStatus: varchar('scan_status', { length: 16 }).default('pending').notNull(),
    metadata: jsonb('metadata').$type<Record<string, unknown>>().default({}).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => ({
    appCreatedIdx: index('gen_app_assets_app_created_idx').on(t.appId, t.createdAt),
    scanIdx: index('gen_app_assets_scan_idx').on(t.scanStatus),
  }),
)

/** 通知配置：按应用 + 角色 + 渠道。 */
export const genAppNotifyConfigs = pgTable(
  'gen_app_notify_configs',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    tenantId: uuid('tenant_id')
      .references(() => tenants.id, { onDelete: 'cascade' })
      .notNull(),
    appId: uuid('app_id')
      .references(() => genApps.id, { onDelete: 'cascade' })
      .notNull(),
    role: varchar('role', { length: 16 }).notNull(),
    channel: varchar('channel', { length: 16 }).notNull(),
    enabled: boolean('enabled').default(true).notNull(),
    config: jsonb('config').$type<Record<string, unknown>>().default({}).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => ({
    appRoleChannelUnique: unique().on(t.appId, t.role, t.channel),
    appIdx: index('gen_app_notify_configs_app_idx').on(t.appId),
  }),
)

/** 应用广场元数据；与 gen_apps 一对一。 */
export const genAppSquareMeta = pgTable(
  'gen_app_square_meta',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    tenantId: uuid('tenant_id')
      .references(() => tenants.id, { onDelete: 'cascade' })
      .notNull(),
    appId: uuid('app_id')
      .references(() => genApps.id, { onDelete: 'cascade' })
      .notNull(),
    category: varchar('category', { length: 64 }),
    summary: text('summary'),
    cover: varchar('cover', { length: 512 }),
    tags: jsonb('tags').$type<string[]>().default([]).notNull(),
    listed: boolean('listed').default(false).notNull(),
    rankScore: integer('rank_score').default(0).notNull(),
    viewsCount: integer('views_count').default(0).notNull(),
    favoritesCount: integer('favorites_count').default(0).notNull(),
    submissionsCount: integer('submissions_count').default(0).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => ({
    appUnique: unique().on(t.appId),
    listedRankIdx: index('gen_app_square_listed_rank_idx').on(t.listed, t.rankScore),
    categoryIdx: index('gen_app_square_category_idx').on(t.category),
  }),
)

/** 自定义代码区块：源码、编译产物、权限清单与检查状态。 */
export const genAppCodeBlocks = pgTable(
  'gen_app_code_blocks',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    tenantId: uuid('tenant_id')
      .references(() => tenants.id, { onDelete: 'cascade' })
      .notNull(),
    appId: uuid('app_id')
      .references(() => genApps.id, { onDelete: 'cascade' })
      .notNull(),
    blockId: varchar('block_id', { length: 64 }).notNull(),
    kind: varchar('kind', { length: 16 }).notNull(),
    source: text('source').notNull(),
    sourceHash: varchar('source_hash', { length: 64 }).notNull(),
    compiledKey: varchar('compiled_key', { length: 512 }),
    /** 发布时服务端编译产物（React IIFE bundle 或 HTML），随 sandbox 下发。 */
    compiledCode: text('compiled_code'),
    manifest: jsonb('manifest').$type<Record<string, unknown>>().default({}).notNull(),
    checkStatus: varchar('check_status', { length: 16 }).default('pending').notNull(),
    checkResult: jsonb('check_result').$type<Record<string, unknown>>().default({}).notNull(),
    signature: varchar('signature', { length: 128 }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => ({
    appBlockUnique: unique().on(t.appId, t.blockId),
    appIdx: index('gen_app_code_blocks_app_idx').on(t.appId),
  }),
)

/** 外网请求确认队列：管理方逐次确认，超时拒绝。 */
export const genAppExternalRequests = pgTable(
  'gen_app_external_requests',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    tenantId: uuid('tenant_id')
      .references(() => tenants.id, { onDelete: 'cascade' })
      .notNull(),
    appId: uuid('app_id')
      .references(() => genApps.id, { onDelete: 'cascade' })
      .notNull(),
    blockId: varchar('block_id', { length: 64 }).notNull(),
    requesterId: uuid('requester_id').references(() => users.id, { onDelete: 'set null' }),
    url: text('url').notNull(),
    method: varchar('method', { length: 8 }).default('GET').notNull(),
    status: varchar('status', { length: 16 }).default('pending').notNull(),
    decidedBy: uuid('decided_by').references(() => users.id, { onDelete: 'set null' }),
    decidedAt: timestamp('decided_at', { withTimezone: true }),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    responseMeta: jsonb('response_meta').$type<Record<string, unknown>>().default({}).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => ({
    appStatusIdx: index('gen_app_external_requests_app_status_idx').on(t.appId, t.status),
    expiresIdx: index('gen_app_external_requests_expires_idx').on(t.expiresAt),
  }),
)

/** 应用收藏：广场按用户记录，取消收藏只删自己的行。 */
export const genAppFavorites = pgTable(
  'gen_app_favorites',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    tenantId: uuid('tenant_id')
      .references(() => tenants.id, { onDelete: 'cascade' })
      .notNull(),
    appId: uuid('app_id')
      .references(() => genApps.id, { onDelete: 'cascade' })
      .notNull(),
    userId: uuid('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => ({
    appUserUnique: unique().on(t.appId, t.userId),
    userCreatedIdx: index('gen_app_favorites_user_created_idx').on(t.userId, t.createdAt),
  }),
)

/** 站内通知；邮件/短信/IM 为外发通道，配置启用后由通知服务投递。 */
export const genAppNotifications = pgTable(
  'gen_app_notifications',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    tenantId: uuid('tenant_id')
      .references(() => tenants.id, { onDelete: 'cascade' })
      .notNull(),
    appId: uuid('app_id')
      .references(() => genApps.id, { onDelete: 'cascade' })
      .notNull(),
    userId: uuid('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    type: varchar('type', { length: 32 }).notNull(),
    title: varchar('title', { length: 200 }).notNull(),
    body: text('body').notNull(),
    resourceId: varchar('resource_id', { length: 128 }),
    readAt: timestamp('read_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => ({
    userReadCreatedIdx: index('gen_app_notifications_user_read_idx').on(
      t.userId,
      t.readAt,
      t.createdAt,
    ),
    appCreatedIdx: index('gen_app_notifications_app_idx').on(t.appId, t.createdAt),
  }),
)

export type GenApp = typeof genApps.$inferSelect
export type NewGenApp = typeof genApps.$inferInsert
export type GenAppVersion = typeof genAppVersions.$inferSelect
export type GenAppCollection = typeof genAppCollections.$inferSelect
export type GenAppRecord = typeof genAppRecords.$inferSelect
export type GenAppPermission = typeof genAppPermissions.$inferSelect
export type GenAppJob = typeof genAppJobs.$inferSelect
export type GenAppAsset = typeof genAppAssets.$inferSelect
export type GenAppNotifyConfig = typeof genAppNotifyConfigs.$inferSelect
export type GenAppSquareMeta = typeof genAppSquareMeta.$inferSelect
export type GenAppCodeBlock = typeof genAppCodeBlocks.$inferSelect
export type GenAppExternalRequest = typeof genAppExternalRequests.$inferSelect
export type GenAppFavorite = typeof genAppFavorites.$inferSelect
export type GenAppNotification = typeof genAppNotifications.$inferSelect
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
