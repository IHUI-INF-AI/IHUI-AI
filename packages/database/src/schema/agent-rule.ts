import { pgTable, uuid, varchar, text, integer, timestamp, index } from 'drizzle-orm/pg-core';



/**
 * 智能体规则表 (agent_rule)。
 * 等价自旧架构 zhs_agent_rule 表，绑定到具体 Agent 的执行规则。
 * ruleType: text(文本) / regex(正则) / llm(大模型判断)。
 * priority: 优先级，越大越先执行。
 * status: 0=禁用, 1=启用。
 */
export const agentRule = pgTable(
  'agent_rule',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    agentId: varchar('agent_id', { length: 64 }).notNull(),
    ruleName: varchar('rule_name', { length: 128 }).notNull(),
    ruleCode: text('rule_code').notNull(),
    ruleType: varchar('rule_type', { length: 32 }).default('text'),
    priority: integer('priority').default(0),
    status: integer('status').default(1),
    description: varchar('description', { length: 255 }).default(''),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => ({
    agentIdIdx: index('idx_rule_agent_id').on(t.agentId),
    statusIdx: index('ix_agent_rule_status').on(t.status),
  }),
)

export type AgentRule = typeof agentRule.$inferSelect

/**
 * 智能体规则关联表 (agent_rule_link)。
 * 将规则关联到具体目标(agent/category)。
 * targetType: 'agent' | 'category'。
 */
export const agentRuleLink = pgTable(
  'agent_rule_link',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    ruleId: uuid('rule_id').references(() => agentRule.id, { onDelete: 'cascade' }),
    targetType: varchar('target_type', { length: 32 }).notNull(),
    targetId: uuid('target_id').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => ({
    ruleIdIdx: index('idx_rule_link_rule_id').on(t.ruleId),
    targetIdx: index('idx_rule_link_target').on(t.targetType, t.targetId),
  }),
)

/**
 * 智能体规则参数表 (agent_rule_param)。
 * 存储规则的可配置参数键值对。
 * paramType: string/number/boolean/json。
 */
export const agentRuleParam = pgTable(
  'agent_rule_param',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    ruleId: uuid('rule_id').references(() => agentRule.id, { onDelete: 'cascade' }),
    paramName: varchar('param_name', { length: 100 }).notNull(),
    paramValue: text('param_value'),
    paramType: varchar('param_type', { length: 32 }).default('string'),
    sort: integer('sort').default(0),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => ({
    ruleIdIdx: index('idx_rule_param_rule_id').on(t.ruleId),
  }),
)
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠