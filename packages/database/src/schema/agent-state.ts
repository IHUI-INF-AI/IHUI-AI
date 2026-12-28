import { pgTable, uuid, varchar, text, integer, bigserial, boolean, real, doublePrecision, jsonb, timestamp, index, uniqueIndex } from 'drizzle-orm/pg-core';
import { sql } from 'drizzle-orm';
import { bytea } from './users.js';


// ============================================================================
// L4 元学习元知识持久化(agent_meta_lessons)
//   PK: id(bigint 序列);source_skills 为 jsonb(非 text[])
// ============================================================================
export const agentMetaLessons = pgTable(
  'agent_meta_lessons',
  {
    id: bigserial('id', { mode: 'number' }).primaryKey().notNull(),
    userId: text('user_id'),
    lessonType: varchar('lesson_type', { length: 64 }),
    title: text('title'),
    content: text('content'),
    anonymizedContent: text('anonymized_content'),
    confidence: doublePrecision('confidence').default(0),
    occurrenceCount: integer('occurrence_count').default(0),
    sourceUserIdsHash: text('source_user_ids_hash'),
    dpNoiseAdded: boolean('dp_noise_added').default(false),
    sourceSkills: jsonb('source_skills').default([]),
    systemPromptSnippet: text('system_prompt_snippet'),
    failurePatternId: varchar('failure_pattern_id', { length: 64 }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow(),

    /**
     * 过期时间(2026-10-03 数据出域合规整改加列)。
     *
     * 本表此前**没有任何清理路径** —— 不是"有机制但没开",是机制根本不存在,
     * 而它存的是用户内容。对齐智谱 ZCode 事件里的"未经知情长期留存"。
     *
     * 档位 180 天:元经验教训:与 relay_messages 同档(对话提炼物,信息已压缩)
     * NULL = 永不过期,仅限显式选择长期保留;清理任务按本列分批回收。
     */
    expiresAt: timestamp('expires_at', { withTimezone: true }),
  },
  (t) => ({
    typeIdx: index('agent_meta_lessons_type_idx').on(t.lessonType),
    confidenceIdx: index('agent_meta_lessons_confidence_idx').on(t.confidence.desc()),
    occurrenceIdx: index('agent_meta_lessons_occurrence_idx').on(t.occurrenceCount.desc()),
    updatedIdx: index('agent_meta_lessons_updated_idx').on(t.updatedAt.desc()),
    userTypeIdx: index('agent_meta_lessons_user_type_idx').on(t.userId, t.lessonType),
    typeTitleIdx: index('idx_agent_meta_lessons_type_title').on(t.lessonType, t.title),
    expiresIdx: index('ix_agent_meta_lessons_expires_at')
      .on(t.expiresAt)
      .where(sql`${t.expiresAt} IS NOT NULL`),
  }),
)

// ============================================================================
// L6 多模态记忆持久化(agent_multimodal_memory)
//   PK: id(uuid gen_random_uuid());content_hash 有唯一索引(去重依据)
// ============================================================================
export const agentMultimodalMemory = pgTable(
  'agent_multimodal_memory',
  {
    id: uuid('id').defaultRandom().primaryKey().notNull(),
    userId: text('user_id'),
    modality: varchar('modality', { length: 32 }),
    sourceUri: text('source_uri'),
    caption: text('caption'),
    contentHash: text('content_hash'),
    contentBytes: bytea('content_bytes'),
    embedding: jsonb('embedding'),
    importanceScore: doublePrecision('importance_score').default(0),
    accessCount: integer('access_count').default(0),
    lastAccessedAt: timestamp('last_accessed_at', { withTimezone: true }),
    metadata: jsonb('metadata').default({}),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow(),

    /**
     * 过期时间(2026-10-03 数据出域合规整改加列)。
     *
     * 本表此前**没有任何清理路径** —— 不是"有机制但没开",是机制根本不存在,
     * 而它存的是用户内容。对齐智谱 ZCode 事件里的"未经知情长期留存"。
     *
     * 档位 90 天:多模态记忆:本组最短档 —— caption/source_uri 可能带本地文件路径,最敏感
     * NULL = 永不过期,仅限显式选择长期保留;清理任务按本列分批回收。
     */
    expiresAt: timestamp('expires_at', { withTimezone: true }),
  },
  (t) => ({
    userIdx: index('agent_multimodal_memory_user_idx').on(t.userId),
    userModalityIdx: index('agent_multimodal_memory_user_modality_idx').on(t.userId, t.modality),
    contentHashIdx: index('agent_multimodal_memory_content_hash_idx').on(t.contentHash),
    contentHashUniq: uniqueIndex('agent_multimodal_memory_hash_uniq').on(t.contentHash),
    userCreatedIdx: index('agent_multimodal_memory_user_created_idx').on(
      t.userId,
      t.createdAt.desc(),
    ),
    expiresIdx: index('ix_agent_multimodal_memory_expires_at')
      .on(t.expiresAt)
      .where(sql`${t.expiresAt} IS NOT NULL`),
  }),
)

// ============================================================================
// L7 联邦学习元知识持久化(agent_federated_lessons)
//   PK: id(bigint 序列,代码不传 id 由 DB 生成);dp_noise_added 为 boolean(非 real)
// ============================================================================
export const agentFederatedLessons = pgTable(
  'agent_federated_lessons',
  {
    id: bigserial('id', { mode: 'number' }).primaryKey().notNull(),
    lessonType: varchar('lesson_type', { length: 64 }),
    title: text('title'),
    content: text('content'),
    confidence: doublePrecision('confidence').default(0),
    occurrenceCount: integer('occurrence_count').default(0),
    sourceUserCount: integer('source_user_count').default(0),
    sourceUserIdsHash: text('source_user_ids_hash'),
    anonymized: boolean('anonymized').default(true),
    dpNoiseAdded: boolean('dp_noise_added').default(false),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow(),

    /**
     * 过期时间(2026-10-03 数据出域合规整改加列)。
     *
     * 本表此前**没有任何清理路径** —— 不是"有机制但没开",是机制根本不存在,
     * 而它存的是用户内容。对齐智谱 ZCode 事件里的"未经知情长期留存"。
     *
     * 档位 365 天:跨用户聚合经验(已匿名化+DP 噪声),生命周期比个人记忆长
     * NULL = 永不过期,仅限显式选择长期保留;清理任务按本列分批回收。
     */
    expiresAt: timestamp('expires_at', { withTimezone: true }),
  },
  (t) => ({
    typeIdx: index('agent_federated_lessons_type_idx').on(t.lessonType),
    confidenceIdx: index('agent_federated_lessons_confidence_idx').on(t.confidence.desc()),
    typeTitleIdx: index('agent_federated_lessons_type_title_idx').on(t.lessonType, t.title),
    expiresIdx: index('ix_agent_federated_lessons_expires_at')
      .on(t.expiresAt)
      .where(sql`${t.expiresAt} IS NOT NULL`),
  }),
)

// ============================================================================
// L8 长程一致性:会话摘要 + 工作记忆压缩日志
//   session_summary.id 库里无 default(代码显式传 uuid4());key_facts/key_decisions 为 jsonb
// ============================================================================
export const agentSessionSummary = pgTable(
  'agent_session_summary',
  {
    id: uuid('id').primaryKey().notNull(),
    userId: text('user_id'),
    sessionId: text('session_id'),
    summary: text('summary'),
    keyFacts: jsonb('key_facts').default([]),
    keyDecisions: jsonb('key_decisions').default([]),
    embedding: jsonb('embedding'),
    importanceScore: doublePrecision('importance_score').default(0),
    messageCount: integer('message_count').default(0),
    tokenCount: integer('token_count').default(0),
    startTime: timestamp('start_time', { withTimezone: true }),
    endTime: timestamp('end_time', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow(),

    /**
     * 过期时间(2026-10-03 数据出域合规整改加列)。
     *
     * 本表此前**没有任何清理路径** —— 不是"有机制但没开",是机制根本不存在,
     * 而它存的是用户内容。对齐智谱 ZCode 事件里的"未经知情长期留存"。
     *
     * 档位 180 天:会话摘要:与 relay_messages 同档,单独留一份没有意义
     * NULL = 永不过期,仅限显式选择长期保留;清理任务按本列分批回收。
     */
    expiresAt: timestamp('expires_at', { withTimezone: true }),
  },
  (t) => ({
    userIdx: index('agent_session_summary_user_idx').on(t.userId),
    userEndIdx: index('agent_session_summary_user_end_idx').on(t.userId, t.endTime.desc()),
    sessionIdx: index('agent_session_summary_session_idx').on(t.sessionId),
    expiresIdx: index('ix_agent_session_summary_expires_at')
      .on(t.expiresAt)
      .where(sql`${t.expiresAt} IS NOT NULL`),
  }),
)

/**
 * 工作记忆压缩审计日志。
 * id 为 uuid(代码发 uuid4());original_messages/compressed_to 为 integer NOT NULL
 * (2026-10-18 收敛:库里原为 jsonb/text,与代码发的 int 不兼容,已 DROP+ADD 重建)。
 */
export const agentWorkingMemoryCompression = pgTable(
  'agent_working_memory_compression',
  {
    id: uuid('id').defaultRandom().primaryKey().notNull(),
    userId: text('user_id'),
    sessionId: text('session_id'),
    originalMessages: integer('original_messages').notNull(),
    compressedTo: integer('compressed_to').notNull(),
    compressionRatio: real('compression_ratio').default(0),
    strategy: text('strategy').default('summary'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow(),
  },
  (t) => ({
    userIdx: index('agent_working_memory_compression_user_idx').on(t.userId),
    userSessionIdx: index('agent_working_memory_compression_user_session_idx').on(
      t.userId,
      t.sessionId,
    ),
  }),
)

// ============================================================================
// L2-4 用户画像聚合持久化(agent_user_profile)
//   PK: user_id(uuid,代码发 UUID 对象);profile jsonb
// ============================================================================
export const agentUserProfile = pgTable(
  'agent_user_profile',
  {
    userId: uuid('user_id').primaryKey().notNull(),
    profile: jsonb('profile').default({}),
    completeness: doublePrecision('completeness').default(0),
    totalMemories: integer('total_memories').default(0),
    systemPromptSnippet: text('system_prompt_snippet'),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),

    /**
     * 过期时间(2026-10-03 数据出域合规整改加列)。
     *
     * 本表此前**没有任何清理路径** —— 不是"有机制但没开",是机制根本不存在,
     * 而它存的是用户内容。对齐智谱 ZCode 事件里的"未经知情长期留存"。
     *
     * 档位 180 天:用户画像:本表 created_at/updated_at 并存(2026-10-18 补 created_at),
     * 按 updated_at 判过期(它是"最近一次提炼结果"非流水)
     * NULL = 永不过期,仅限显式选择长期保留;清理任务按本列分批回收。
     */
    expiresAt: timestamp('expires_at', { withTimezone: true }),
  },
  (t) => ({
    completenessIdx: index('agent_user_profile_completeness_idx').on(t.completeness.desc()),
    updatedIdx: index('agent_user_profile_updated_idx').on(t.updatedAt.desc()),
    expiresIdx: index('ix_agent_user_profile_expires_at')
      .on(t.expiresAt)
      .where(sql`${t.expiresAt} IS NOT NULL`),
  }),
)
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠