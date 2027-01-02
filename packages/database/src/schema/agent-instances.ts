// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍‌​​‌​​​‌‍‍​‌​‌‌‌‌​‍‍‌​‌​‌‌​‍‍​​‌‌​‌‌​⁠
import { sql } from 'drizzle-orm'
import {
  bigint,
  check,
  index,
  jsonb,
  pgTable,
  timestamp,
  uniqueIndex,
  uuid,
  varchar,
} from 'drizzle-orm/pg-core'

/**
 * 6 万席位专项 AT6-P1-02（2026-12-31）：agent_instances 席位心跳表。
 *
 * 「席位」口径（李总 2026-12-30 确认）：6 万 = 可寻址、可在线、可互通、可领任务的席位，
 * 不是 6 万模型并发推理。分层联邦：hq(总部 1) → dept(部门 60) → group(小组 1000) → seat(席位 6 万)，
 * 用 parentKey 串成一棵树，心跳批量 upsert 落在本表。
 *
 * 设计要点：
 * - instanceKey 全局唯一，是心跳 ON CONFLICT (instance_key) 的冲突目标，也是游标分页的排序键（稳定不动）；
 * - lastHeartbeatAt 只进不退：ON CONFLICT 用 now()（库时间）覆盖，比上一次旧心跳晚到也不会把时间拨回去；
 * - heartbeatSeq 只进不退（GREATEST），防止乱序到达的旧心跳把序号冲小；
 * - 在线判定 = status='online' 且 lastHeartbeatAt ≥ now() - 90s（30s 心跳 ×3 容忍），走 heartbeat_idx。
 * - 不加 team_id 外键：席位先于团队存在（部门/小组/席位注册时可能还没建协作团队），解绑团队不清席位。
 */

/** 席位层级：总部 / 部门 / 小组 / 席位 */
export type AgentSeatTier = 'hq' | 'dept' | 'group' | 'seat'
/** 席位在线状态：在线 / 离线 / 排空中（不再领新任务） */
export type AgentInstanceStatus = 'online' | 'offline' | 'draining'

export const agentInstances = pgTable(
  'agent_instances',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    /** 席位全局唯一键，如 hq:root / dept:01 / group:01-007 / seat:01-007-0003 */
    instanceKey: varchar('instance_key', { length: 160 }).notNull(),
    /** 绑定的智能体注册表 id（同一智能体可占多个席位） */
    agentId: varchar('agent_id', { length: 128 }).notNull(),
    /** 可选归属的协作团队（agent_teams.id）；不设外键，席位先于团队存在 */
    teamId: uuid('team_id'),
    /** 分层联邦父节点 instance_key：部门指向总部，小组指向部门，席位指向小组 */
    parentKey: varchar('parent_key', { length: 160 }),
    tier: varchar('tier', { length: 16 }).$type<AgentSeatTier>().notNull().default('seat'),
    status: varchar('status', { length: 16 }).$type<AgentInstanceStatus>().notNull().default('online'),
    /** 能力标签（如 code / review / design），后续做 GIN 检索 */
    capabilities: jsonb('capabilities').$type<string[]>().notNull().default([]),
    metadata: jsonb('metadata').$type<Record<string, unknown>>().notNull().default({}),
    /** 席位自增心跳序号：只进不退，用于识别乱序旧心跳 */
    heartbeatSeq: bigint('heartbeat_seq', { mode: 'number' }).notNull().default(0),
    lastHeartbeatAt: timestamp('last_heartbeat_at', { withTimezone: true }).notNull().defaultNow(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => ({
    keyUq: uniqueIndex('agent_instances_key_uq').on(t.instanceKey),
    heartbeatIdx: index('agent_instances_heartbeat_idx').on(t.lastHeartbeatAt),
    parentIdx: index('agent_instances_parent_idx').on(t.parentKey),
    teamIdx: index('agent_instances_team_idx').on(t.teamId),
    agentIdx: index('agent_instances_agent_idx').on(t.agentId),
    tierCheck: check('agent_instances_tier_check', sql`${t.tier} in ('hq', 'dept', 'group', 'seat')`),
    statusCheck: check(
      'agent_instances_status_check',
      sql`${t.status} in ('online', 'offline', 'draining')`,
    ),
  }),
)

export type AgentInstance = typeof agentInstances.$inferSelect
export type NewAgentInstance = typeof agentInstances.$inferInsert
