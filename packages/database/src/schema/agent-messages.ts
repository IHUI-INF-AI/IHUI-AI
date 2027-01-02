import { sql } from 'drizzle-orm'
import {
  check,
  index,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  uuid,
  varchar,
} from 'drizzle-orm/pg-core'
import {
  agentTeams,
  type AgentTeamInboxPayload,
  type AgentTeamInboxKind,
  type AgentTeamMemberKind,
} from './agent-teams.js'

/**
 * AT6-P2-02 Agent Team 消息传输层分区表（按 UTC 自然日 RANGE 分区，迁移见
 * `packages/database/drizzle/20261231180000_agent_messages.sql`）。
 *
 * 定位：这是消息的「传输日志 / 真相源」，不是第二套收件箱。
 * - 生产者先把消息以 status='pending' 落进本表（PG 真相源），再把消息 id 唤醒到 Redis Streams；
 * - 消费组 worker 按 id 取回消息，写进现有 `agent_team_inbox`（唯一幂等键兜底）后标 delivered；
 * - 投递失败递增 attempts（failed），超过上限标 dead 并写入死信流；
 * - Redis 丢数据/重启时，回收扫描按本表 pending/failed 行重新入队，至少一次送达。
 *
 * 分区键是 created_at，所以主键是 (id, created_at)（PG 分区表唯一约束必须含分区键）；
 * 幂等键去重的最终闸门仍是 `agent_team_inbox(team_id, idempotency_key)` 唯一索引。
 */
export type AgentMessageStatus = 'pending' | 'delivered' | 'failed' | 'dead'

export const agentMessages = pgTable(
  'agent_messages',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    teamId: uuid('team_id')
      .notNull()
      .references(() => agentTeams.id, { onDelete: 'cascade' }),
    fromMemberKind: varchar('from_member_kind', { length: 16 })
      .$type<AgentTeamMemberKind>()
      .notNull(),
    fromMemberId: varchar('from_member_id', { length: 128 }).notNull(),
    toMemberKind: varchar('to_member_kind', { length: 16 }).$type<AgentTeamMemberKind>().notNull(),
    toMemberId: varchar('to_member_id', { length: 128 }).notNull(),
    /** 预留主题订阅（team:* / role:* / cap:*）；当前为空串表示点对点直投 */
    topic: varchar('topic', { length: 128 }).notNull().default(''),
    kind: varchar('kind', { length: 16 }).$type<AgentTeamInboxKind>().notNull().default('message'),
    payload: jsonb('payload').$type<AgentTeamInboxPayload>().notNull().default({}),
    status: varchar('status', { length: 16 })
      .$type<AgentMessageStatus>()
      .notNull()
      .default('pending'),
    idempotencyKey: varchar('idempotency_key', { length: 128 }).notNull(),
    attempts: integer('attempts').notNull().default(0),
    /** 消息转发跳数（≤3，防止智能体之间无限回环转发） */
    hopDepth: integer('hop_depth').notNull().default(0),
    lastError: text('last_error'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    deliveredAt: timestamp('delivered_at', { withTimezone: true }),
  },
  (t) => ({
    teamIdemIdx: index('agent_messages_team_idem_idx').on(t.teamId, t.idempotencyKey),
    statusIdx: index('agent_messages_status_idx').on(t.status, t.createdAt),
    createdAtIdx: index('agent_messages_created_at_idx').on(t.createdAt),
    teamToIdx: index('agent_messages_team_to_idx').on(
      t.teamId,
      t.toMemberKind,
      t.toMemberId,
      t.createdAt,
    ),
    statusCheck: check(
      'agent_messages_status_check',
      sql`${t.status} in ('pending', 'delivered', 'failed', 'dead')`,
    ),
    kindCheck: check(
      'agent_messages_kind_check',
      sql`${t.kind} in ('message', 'handoff', 'system')`,
    ),
    memberKindCheck: check(
      'agent_messages_member_kind_check',
      sql`${t.fromMemberKind} in ('agent', 'human') AND ${t.toMemberKind} in ('agent', 'human')`,
    ),
    attemptsCheck: check('agent_messages_attempts_check', sql`${t.attempts} >= 0`),
    hopDepthCheck: check(
      'agent_messages_hop_depth_check',
      sql`${t.hopDepth} >= 0 AND ${t.hopDepth} <= 3`,
    ),
  }),
)

export type AgentMessage = typeof agentMessages.$inferSelect
