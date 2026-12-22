import { pgTable, uuid, varchar, text, timestamp, index } from 'drizzle-orm/pg-core';


/** 记忆类型枚举 */
export const TEAM_MEMORY_KINDS = [
  'decision',
  'convention',
  'pitfall',
  'fingerprint',
  'fact',
] as const
export type TeamMemoryKind = (typeof TEAM_MEMORY_KINDS)[number]

export const teamMemories = pgTable(
  'team_memories',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    /** 隔离维度:teamId 或 workspaceKey(同一 scope 内成员共享) */
    scopeId: varchar('scope_id', { length: 128 }).notNull(),
    /** 记忆类型:decision | convention | pitfall | fingerprint */
    kind: varchar('kind', { length: 20 }).notNull(),
    title: varchar('title', { length: 300 }).notNull(),
    content: text('content').notNull(),
    /** 逗号分隔的标签(检索过滤用),默认空串 */
    tags: text('tags').notNull().default(''),
    /** 写下这条记忆的用户(溯源用,非隔离边界);可空以兼容系统写入 */
    sourceUserId: uuid('source_user_id'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),

    /**
     * 过期时间(2026-10-03 数据出域合规整改加列)。
     *
     * 本表此前**没有任何清理路径** —— 不是"有机制但没开",是机制根本不存在,
     * 而它存的是用户内容。对齐智谱 ZCode 事件里的"未经知情长期留存"。
     *
     * 档位 365 天:团队级资产(多人共用),过早清理会让团队知识断层
     * NULL = 永不过期,仅限显式选择长期保留;清理任务按本列分批回收。
     */
    expiresAt: timestamp('expires_at', { withTimezone: true }),
  },
  (t) => ({
    scopeIdx: index('ix_team_memories_scope').on(t.scopeId),
    scopeKindIdx: index('ix_team_memories_scope_kind').on(t.scopeId, t.kind),
  }),
)

export type TeamMemory = typeof teamMemories.$inferSelect
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
