// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
/**
 * 中枢订阅规则表（2026-11-30 立，个人智能体批次 0 建表 / 批次 3 接事件）。
 *
 * 一行 = 一条"外面发生了什么 → 我要不要开工"的规则。
 *
 * 与 `@ihui/shared/super-agent` 的 `SuperAgentRule{id, enabled, revision}` 一一对应：
 * 本表 `id` 即规则 id，`revision` 是模板指纹，规则一改就触发在跑工单重验（机制已在引擎里）。
 * 档位三值直接沿用 `observationTier`：off 暂停 / observe 只记不派 / auto 命中即开工。
 *
 * 批次 0 只落结构与词表，不接任何事件源；批次 3 才由 GitHub 适配器 +
 * `scheduler_service` 的 `agent_task` 回调喂进来。
 */
import { pgTable, uuid, varchar, boolean, timestamp, jsonb, index } from 'drizzle-orm/pg-core'
import { users } from './users.js'

/** 事件源。批次 3 先接 github 与 cron；im 走已有 super-agent 触发通道；page_watch 留后。 */
export const HUB_SUBSCRIPTION_SOURCES = ['github', 'im', 'cron', 'page_watch'] as const
export type HubSubscriptionSource = (typeof HUB_SUBSCRIPTION_SOURCES)[number]

/** 观察档位（与 observationTier 同义，不另造第四档）。 */
export const HUB_SUBSCRIPTION_TIERS = ['off', 'observe', 'auto'] as const
export type HubSubscriptionTier = (typeof HUB_SUBSCRIPTION_TIERS)[number]

/** 命中后做什么：建工作项，还是只提醒、不派工。 */
export const HUB_SUBSCRIPTION_ACTIONS = ['create_item', 'notify'] as const
export type HubSubscriptionAction = (typeof HUB_SUBSCRIPTION_ACTIONS)[number]

/**
 * 匹配条件。形状按事件源而异，统一存 jsonb，**不解释**：
 * 这里只做转交，真正的匹配判据在对应适配器里（避免本表变成第二个真相源）。
 */
export interface HubSubscriptionMatch {
  /** github：仓库全名（owner/repo）。 */
  repo?: string
  /** github：分支；缺省 = 默认分支。 */
  branch?: string
  /** github：push / pull_request / issues。 */
  event?: string
  /** cron：cron 表达式或 RRULE，与 scheduler_service 的 trigger_config 同义。 */
  schedule?: string
  /** im / page_watch：关键词。 */
  keyword?: string
}

/** 命中后要建的那件事。goal 是**范围唯一来源**，不允许适配器往里塞改写后的内容。 */
export interface HubSubscriptionTemplate {
  goal: string
  title?: string
  workspacePath?: string
  /** 缺省 local；批次 2 起可指定 cloud。 */
  executor?: 'local' | 'cloud'
}

export const hubSubscriptions = pgTable(
  'hub_subscriptions',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    ownerUserId: uuid('owner_user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    name: varchar('name', { length: 200 }).notNull(),
    source: varchar('source', { length: 16 }).notNull(),
    match: jsonb('match').$type<HubSubscriptionMatch>().default({}).notNull(),
    action: varchar('action', { length: 16 }).default('create_item').notNull(),
    tier: varchar('tier', { length: 8 }).default('observe').notNull(),
    template: jsonb('template').$type<HubSubscriptionTemplate>().notNull(),
    enabled: boolean('enabled').default(true).notNull(),
    /** 模板指纹。改了模板就换一次值，引擎据此重验在跑工单（SuperAgentRule.revision）。 */
    revision: varchar('revision', { length: 64 }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => ({
    ownerSourceIdx: index('hub_subscriptions_owner_source_idx').on(t.ownerUserId, t.source),
    enabledIdx: index('hub_subscriptions_enabled_idx').on(t.enabled),
  }),
)

export type HubSubscription = typeof hubSubscriptions.$inferSelect
export type NewHubSubscription = typeof hubSubscriptions.$inferInsert
