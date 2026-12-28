import { pgTable, uuid, varchar, timestamp, jsonb, index } from 'drizzle-orm/pg-core';


/** action jsonb 结构:创建 agent 运行所需的参数(从 webhook 事件上下文构造) */
export interface EventTriggerAction {
  /** 注入 agent 的提示词(可使用 {{sender}} / {{repo}} 等占位符,服务层渲染) */
  prompt: string
  /** agent-runtime 执行模式,默认 'auto' */
  mode?: string
  /** 指定 agent 标识(可选,缺省用触发规则 id 作为 botId) */
  agentId?: string
}

/** lastResult jsonb 结构:最近一次命中执行的摘要(执行失败不重试) */
interface EventTriggerLastResult {
  finishedAt: string
  summary: string
}

export const agentEventTriggers = pgTable(
  'agent_event_triggers',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: uuid('user_id').notNull(),
    /** GitHub 仓库全名(owner/repo),用于匹配 webhook payload 的 repository.full_name */
    repoFullName: varchar('repo_full_name', { length: 255 }).notNull(),
    /** GitHub 事件名:pull_request | issues | push */
    event: varchar('event', { length: 40 }).notNull(),
    /** 创建 agent 运行的参数(prompt / mode / agentId),jsonb */
    action: jsonb('action').$type<EventTriggerAction>().notNull(),
    /** 规则开关:disabled 时 webhook 收到事件直接跳过 */
    enabled: varchar('enabled', { length: 8 }).default('true').notNull(),
    lastFiredAt: timestamp('last_fired_at', { withTimezone: true }),
    lastResult: jsonb('last_result').$type<EventTriggerLastResult>(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => ({
    userIdx: index('agent_event_triggers_user_idx').on(t.userId),
    repoEventIdx: index('agent_event_triggers_repo_event_idx').on(t.repoFullName, t.event),
  }),
)

export type AgentEventTrigger = typeof agentEventTriggers.$inferSelect
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠