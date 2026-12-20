// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import {
  pgTable,
  uuid,
  varchar,
  integer,
  boolean,
  timestamp,
  index,
  unique,
} from 'drizzle-orm/pg-core'

/**
 * 路由组（ai_relay_routing_groups / ai_relay_routing_group_members，2026-12-20 立）。
 *
 * 对标 Magpie 的 routing group：多个模型 / 多个供应商合成一个对外模型名 `group/<slug>`，
 * 由转发器按策略排出有序候选、逐个尝试（前一个失败/额度耗尽自动轮到下一个）。
 *
 * - strategy: order（按 priority 升序失败切换，默认）| rotate（轮转）| weight（按权重加权抽样）
 * - 成员 model 就是转发器本来认的模型名（渠道 key 池 / 账号池 / 别名解析照常生效）
 * - 组解析失败或无成员时按未知模型处理（返回 null → 调用方回退 ai-service）
 */
export const aiRelayRoutingGroups = pgTable(
  'ai_relay_routing_groups',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    /** 对外模型名 group/<slug> 的 slug（仅小写字母/数字/点/下划线/连字符） */
    slug: varchar('slug', { length: 64 }).notNull(),
    /** 展示名（管理面回显，可空） */
    displayName: varchar('display_name', { length: 128 }),
    /** 选路策略：order | rotate | weight */
    strategy: varchar('strategy', { length: 16 }).default('order').notNull(),
    /** 停用后 group/<slug> 不再解析（按未知模型处理） */
    enabled: boolean('enabled').default(true).notNull(),
    /** 备注 */
    remark: varchar('remark', { length: 500 }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => ({
    slugUniq: unique('ai_relay_routing_groups_slug_unique').on(t.slug),
  }),
)

export const aiRelayRoutingGroupMembers = pgTable(
  'ai_relay_routing_group_members',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    /** 所属路由组（删组级联删成员） */
    groupId: uuid('group_id')
      .notNull()
      .references(() => aiRelayRoutingGroups.id, { onDelete: 'cascade' }),
    /** 成员模型名（转发器可路由的 model，如 deepseek-v3 / claude-sonnet-4.5） */
    model: varchar('model', { length: 200 }).notNull(),
    /** weight 策略下的权重（1-1000） */
    weight: integer('weight').default(1).notNull(),
    /** order 策略 / 默认排序，越小越靠前 */
    priority: integer('priority').default(0).notNull(),
    enabled: boolean('enabled').default(true).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => ({
    groupIdx: index('ai_relay_routing_group_members_group_idx').on(t.groupId),
  }),
)

export type AiRelayRoutingGroup = typeof aiRelayRoutingGroups.$inferSelect
export type NewAiRelayRoutingGroup = typeof aiRelayRoutingGroups.$inferInsert
export type AiRelayRoutingGroupMember = typeof aiRelayRoutingGroupMembers.$inferSelect
export type NewAiRelayRoutingGroupMember = typeof aiRelayRoutingGroupMembers.$inferInsert