// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
/**
 * 个人中枢工作项表（2026-11-30 立，个人智能体批次 0）。
 *
 * 一张卡 = 一件用户看得懂的事。它是 super-agent 工单（**判定真相**）的单向投影：
 * 面板投影推动本表更新，本表不回写工单、不参与授权与派单判定、不另存第二份判据。
 *
 * 为什么单独落一张：会话是执行痕迹，工单是判定账，两者都不是用户视角。
 * 用户只问"我那件事到哪一步了"，所以需要一张只读的用户面读模型（read model）。
 */
import {
  pgTable,
  uuid,
  varchar,
  text,
  boolean,
  timestamp,
  jsonb,
  index,
  type AnyPgColumn,
} from 'drizzle-orm/pg-core'
import { users } from './users.js'

/** 用户可见阶段：与 `@ihui/shared/super-agent` 的 `ticketStage()` 折叠结果一一对应。 */
export const WORK_ITEM_STAGES = ['person', 'working', 'idle', 'ended'] as const
export type WorkItemStage = (typeof WORK_ITEM_STAGES)[number]

/** person 阶段的行动档：delivery 要交付 / answer 要回答 / review 要复核 / blocked 被卡住 / failed 已失败。 */
export const WORK_ITEM_ATTENTIONS = ['delivery', 'answer', 'review', 'blocked', 'failed'] as const
export type WorkItemAttention = (typeof WORK_ITEM_ATTENTIONS)[number]

/** 入口渠道。来源串 `hub:web` / `chat:<id>` / `github` / `cron:<job>` 折叠成这里的一档。 */
export const WORK_ITEM_CHANNELS = [
  'web',
  'mobile',
  'desktop',
  'im',
  'cron',
  'github',
  'api',
] as const
export type WorkItemChannel = (typeof WORK_ITEM_CHANNELS)[number]

/** 执行位置。批次 0 只落 local；批次 2 起 cloud 才有真实执行体（本列先占位）。 */
export const WORK_ITEM_EXECUTORS = ['local', 'cloud'] as const
export type WorkItemExecutor = (typeof WORK_ITEM_EXECUTORS)[number]

export const workItems = pgTable(
  'work_items',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    /** 归属主体。身份只从令牌主体来，请求体里没有这个键位（AGENTS §5）。 */
    ownerUserId: uuid('owner_user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    /** 指向 super-agent 工单。唯一键即投影幂等锚点：同一张单反复投影只更新、不新增。 */
    ticketId: varchar('ticket_id', { length: 100 }).notNull().unique(),
    /** 父工作项（拆单时回指）。批次 0 不写，留给中枢拆单用。 */
    parentId: uuid('parent_id').references((): AnyPgColumn => workItems.id, {
      onDelete: 'set null',
    }),
    /** 用户看得懂的一句话。批次 0 取原始请求首句，批次 1 起由中枢生成，仍不改授权范围。 */
    title: varchar('title', { length: 200 }).notNull(),
    /** 原始请求全文，是**范围唯一来源**；路由席笔记不进这里（对齐 roles.ts 的 scopeFromRequest）。 */
    goal: text('goal').notNull(),
    stage: varchar('stage', { length: 16 }).notNull(),
    attention: varchar('attention', { length: 16 }),
    channel: varchar('channel', { length: 16 }).notNull(),
    /** 对应 apps/api 的工作区项目（workspace 页面的 project）。批次 0 只留路径。 */
    workspaceId: uuid('workspace_id'),
    workspacePath: varchar('workspace_path', { length: 512 }),
    executor: varchar('executor', { length: 8 }).default('local').notNull(),
    /** executor=cloud 时的云机。批次 2 之前恒为 null。 */
    machineId: uuid('machine_id'),
    /** 痕迹会话：`worker-<ticketId>`。用户点开工作项才看到它，入口层不出现"新建会话"。 */
    conversationId: varchar('conversation_id', { length: 100 }),
    resultSummary: text('result_summary'),
    /** 产物引用（文件/链接/artifact id）。形状由产出侧决定，本表只存不解释。 */
    artifacts: jsonb('artifacts').$type<unknown[]>().default([]).notNull(),
    /** 已读态。只在首次插入时 true；重复投影**不得**回退（否则用户读过的又变未读）。 */
    unread: boolean('unread').default(true).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    startedAt: timestamp('started_at', { withTimezone: true }),
    endedAt: timestamp('ended_at', { withTimezone: true }),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => ({
    ownerStageIdx: index('work_items_owner_stage_idx').on(t.ownerUserId, t.stage),
    ownerCreatedIdx: index('work_items_owner_created_idx').on(t.ownerUserId, t.createdAt),
  }),
)

export type WorkItem = typeof workItems.$inferSelect
export type NewWorkItem = typeof workItems.$inferInsert
