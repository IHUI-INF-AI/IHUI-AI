// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { randomUUID } from 'node:crypto'
import { and, asc, desc, eq, inArray, isNull, or, sql } from 'drizzle-orm'
import {
  agentTeamInbox,
  agentTeamMembers,
  agentTeams,
  type AgentTeam,
  type AgentTeamInboxEntry,
  type AgentTeamInboxKind,
  type AgentTeamInboxPayload,
  type AgentTeamMember,
  type AgentTeamMemberKind,
  type AgentTeamRole,
} from '@ihui/database'
import { db } from './index.js'

/** 成员引用:Agent 用 agentId,human 用 users.id 文本形态 */
export interface AgentTeamMemberRef {
  memberKind: AgentTeamMemberKind
  memberId: string
}

interface CreateAgentTeamInput {
  /** 服务层预生成的团队 id（团队树 path 必须与 id 一致）；缺省由本层生成 */
  id?: string
  ownerId: string
  name: string
  /** AT6-P2-01 团队树：上级团队 id（根为 null） */
  parentTeamId?: string | null
  depth?: number
  /** 物化路径 `/{rootId}/.../{selfId}`；缺省为 `/{id}` */
  path?: string
}

export interface InsertMemberInput extends AgentTeamMemberRef {
  teamId: string
  role: AgentTeamRole
}

export interface InsertInboxInput {
  /** AT6-P2-02：消息传输层预生成的收件箱行 id（让发布响应里的 entry.id 与最终落库行一致） */
  id?: string
  /** AT6-P2-02：消息在传输层的创建时间（保持与 agent_messages.created_at 一致） */
  createdAt?: Date
  teamId: string
  fromMemberKind: AgentTeamMemberKind
  fromMemberId: string
  toMemberKind: AgentTeamMemberKind
  toMemberId: string
  kind: AgentTeamInboxKind
  idempotencyKey: string
  payload: AgentTeamInboxPayload
}

/**
 * 团队协作读面分页（6 万席位专项 AT6-P1-01，2026-12-30）。
 *
 * 此前 `listMembers` / `listInbox` 没有 limit，团队一大就全量回表 —— 6 万席位下第一个爆点。
 * 统一走 keyset 游标：排序键 = (时间列, 行 id)，游标是不透明 base64url 字符串，
 * 不暴露行号，翻页途中有新行插入也不会重复或漏行。
 */
export const AGENT_TEAM_DEFAULT_PAGE_SIZE = 50
export const AGENT_TEAM_MAX_PAGE_SIZE = 200

/** 解码后的游标：上一页最后一行的 (排序时间, 行 id) */
export interface AgentTeamPageCursor {
  at: Date
  id: string
}

export function encodeAgentTeamCursor(at: Date, id: string): string {
  return Buffer.from(JSON.stringify({ t: at.toISOString(), i: id }), 'utf8').toString('base64url')
}

/** 解不开/字段不全一律返回 null，由调用方判 400，不静默退回第一页 */
export function decodeAgentTeamCursor(cursor: string): AgentTeamPageCursor | null {
  try {
    const raw = JSON.parse(Buffer.from(cursor, 'base64url').toString('utf8')) as {
      t?: unknown
      i?: unknown
    }
    if (typeof raw.t !== 'string' || typeof raw.i !== 'string' || raw.i.length === 0) return null
    const at = new Date(raw.t)
    if (Number.isNaN(at.getTime())) return null
    return { at, id: raw.i }
  } catch {
    return null
  }
}

/** 单页上限夹在 1..200；没传就用默认 50 */
export function clampAgentTeamPageSize(limit: number | undefined): number {
  if (limit === undefined || !Number.isFinite(limit)) return AGENT_TEAM_DEFAULT_PAGE_SIZE
  return Math.min(Math.max(Math.trunc(limit), 1), AGENT_TEAM_MAX_PAGE_SIZE)
}

export interface AgentTeamPage<T> {
  items: T[]
  /** 下一页游标；已到末页为 null */
  nextCursor: string | null
}

export interface AgentTeamRepository {
  createTeamWithLead(
    input: CreateAgentTeamInput,
  ): Promise<{ team: AgentTeam; lead: AgentTeamMember }>
  findTeamById(teamId: string): Promise<AgentTeam | null>
  /**
   * 我参与的团队（按 human 成员身份，不要求是 lead）。2026-12-08 补：
   * 此前 `GET /agent-teams` 与总管 `agent_teams(action='list')` 都指向一个不存在的方法，
   * 运行期一个 404 一个 500 —— Web 面板"空团队"实为读失败被当成没有。
   */
  listTeamsForMember(
    actorUserId: string,
    options?: { includeDissolved?: boolean; limit?: number },
  ): Promise<AgentTeam[]>
  findActiveTeamByMember(
    ref: AgentTeamMemberRef,
  ): Promise<{ team: AgentTeam; member: AgentTeamMember } | null>
  /** 某人(未退出成员)所在团队列表;includeDissolved 缺省 false。 */
  listTeamsByMember(
    ref: AgentTeamMemberRef,
    options?: { includeDissolved?: boolean; limit?: number },
  ): Promise<AgentTeam[]>
  findMember(
    teamId: string,
    ref: AgentTeamMemberRef,
    options?: { activeOnly?: boolean },
  ): Promise<AgentTeamMember | null>
  listMembers(
    teamId: string,
    options?: { activeOnly?: boolean; limit?: number; after?: AgentTeamPageCursor },
  ): Promise<AgentTeamMember[]>
  /** 在队成员数（SQL count，不分页拉行 —— 6 万席位下算成员数不能再全量回表） */
  countActiveMembers(teamId: string): Promise<number>
  countActiveLeads(teamId: string): Promise<number>
  insertMember(input: InsertMemberInput): Promise<AgentTeamMember>
  markMemberLeft(teamId: string, ref: AgentTeamMemberRef): Promise<AgentTeamMember | null>
  dissolveTeam(teamId: string): Promise<AgentTeam | null>
  /** 团队树（AT6-P2-01）：直接子团队 + 各自在队成员数（一条相关子查询，不逐队回表） */
  listChildTeams(
    parentTeamId: string,
    options?: { includeDissolved?: boolean },
  ): Promise<Array<{ team: AgentTeam; memberCount: number }>>
  /**
   * 整棵子树里「未读已达上限」的成员数（AT6-P2-01 广播树背压检查）：
   * 返回按 (团队, 成员) 计满上限的槽位数；>0 时整次全树广播拒绝，不静默丢消息。
   */
  countSubtreeRecipientsOverLimit(
    rootTeamId: string,
    rootPath: string,
    limit: number,
  ): Promise<number>
  /**
   * 整棵子树的在队成员收件人（AT6-P2-01 广播树）：按 (memberKind, memberId) 去重，
   * 同一成员出现在多个子树团队时只取层级最浅的那个团队收件箱（一条 DISTINCT ON 查询）。
   */
  listSubtreeMembers(
    rootTeamId: string,
    rootPath: string,
  ): Promise<Array<{ teamId: string; memberKind: AgentTeamMemberKind; memberId: string }>>
  /**
   * 全树广播落库（AT6-P2-01）：跨团队多行 INSERT，幂等键冲突跳过；
   * 返回实际写入条数与重复跳过条数（分片由服务层按批循环调用）。
   */
  insertTreeBroadcastRows(
    inputs: InsertInboxInput[],
  ): Promise<{ inserted: number; duplicated: number }>
  findInboxByKey(teamId: string, idempotencyKey: string): Promise<AgentTeamInboxEntry | null>
  insertInbox(input: InsertInboxInput): Promise<{ entry: AgentTeamInboxEntry; duplicated: boolean }>
  /**
   * 批量投递（6 万席位专项 AT6-P1-04）：一条多行 INSERT + 一次回查冲突键，
   * 返回结果与入参顺序一一对应。同一批内幂等键必须互不相同（服务层先校验）。
   */
  insertInboxBatch(
    inputs: InsertInboxInput[],
  ): Promise<Array<{ entry: AgentTeamInboxEntry; duplicated: boolean }>>
  /**
   * 批量成员资格校验（AT6-P1-04）：一次查回这些成员里哪些仍在队，返回 `${kind}:${memberId}` 集合。
   * 批量投递不再逐条收件人回表。
   */
  findActiveMemberKeys(teamId: string, refs: AgentTeamMemberRef[]): Promise<Set<string>>
  /**
   * 未读积压计数（6 万席位专项 AT6-P1-05 背压）：一次 GROUP BY 查回这批收件人各自的未读条数，
   * 返回 `${kind}:${memberId}` → 未读数（只含大于 0 的收件人，没返回视为 0）。
   */
  countUnreadInboxByRecipient(
    teamId: string,
    refs: AgentTeamMemberRef[],
  ): Promise<Map<string, number>>
  listInbox(
    teamId: string,
    to?: AgentTeamMemberRef,
    options?: { limit?: number; after?: AgentTeamPageCursor },
  ): Promise<AgentTeamInboxEntry[]>
  findInboxById(teamId: string, id: string): Promise<AgentTeamInboxEntry | null>
  markInboxRead(
    teamId: string,
    id: string,
    readAt: Date,
    to?: AgentTeamMemberRef,
  ): Promise<AgentTeamInboxEntry | null>
  markAllInboxRead(teamId: string, readAt: Date, to: AgentTeamMemberRef): Promise<number>
  countInboxByKey(teamId: string, idempotencyKey: string): Promise<number>
}

function memberWhere(teamId: string, ref: AgentTeamMemberRef) {
  return and(
    eq(agentTeamMembers.teamId, teamId),
    eq(agentTeamMembers.memberKind, ref.memberKind),
    eq(agentTeamMembers.memberId, ref.memberId),
  )
}

/**
 * PostgreSQL 实现:所有多行操作走同一个 drizzle 实例,不另开连接。
 * 团队创建与解散用事务包住"团队行 + 成员行"两次写入,避免中途崩溃留下半状态。
 */
export const postgresAgentTeamRepository: AgentTeamRepository = {
  async createTeamWithLead(input) {
    return db.transaction(async (tx) => {
      const id = input.id ?? randomUUID()
      const [team] = await tx
        .insert(agentTeams)
        .values({
          id,
          ownerId: input.ownerId,
          name: input.name,
          parentTeamId: input.parentTeamId ?? null,
          depth: input.depth ?? 0,
          path: input.path ?? `/${id}`,
        })
        .returning()
      if (!team) throw new Error('agent_teams insert returned no row')
      const [lead] = await tx
        .insert(agentTeamMembers)
        .values({
          teamId: team.id,
          memberKind: 'human',
          memberId: input.ownerId,
          role: 'lead',
        })
        .returning()
      if (!lead) throw new Error('agent_team_members insert returned no row')
      return { team, lead }
    })
  },

  async findTeamById(teamId) {
    const rows = await db.select().from(agentTeams).where(eq(agentTeams.id, teamId)).limit(1)
    return rows[0] ?? null
  },

  /** 我参与的团队(按 human 身份;与 `GET /agent-teams` 同口径)。 */
  async listTeamsForMember(actorUserId, options) {
    const conditions = [
      eq(agentTeamMembers.memberKind, 'human'),
      eq(agentTeamMembers.memberId, actorUserId),
      isNull(agentTeamMembers.leftAt),
    ]
    if (!options?.includeDissolved) conditions.push(eq(agentTeams.status, 'active'))
    const rows = await db
      .select({ team: agentTeams })
      .from(agentTeamMembers)
      .innerJoin(agentTeams, eq(agentTeamMembers.teamId, agentTeams.id))
      .where(and(...conditions))
      // 进行中的排在已解散前面，同档按新建时间倒序：用户第一眼看到的是还在用的。
      .orderBy(
        sql`case when ${agentTeams.status} = 'active' then 0 else 1 end`,
        desc(agentTeams.createdAt),
      )
      .limit(options?.limit ?? 50)
    return rows.map((row) => row.team)
  },

  /**
   * 某人作为成员所在的团队列表(2026-12-08 补:路由 list 动作要它,仓储侧此前没有)。
   * 只认**未退出**的成员行;includeDissolved 缺省 false ⇒ 只回 status='active' 的团队。
   */
  async listTeamsByMember(ref, options) {
    const conditions = [
      eq(agentTeamMembers.memberKind, ref.memberKind),
      eq(agentTeamMembers.memberId, ref.memberId),
      isNull(agentTeamMembers.leftAt),
    ]
    if (!(options?.includeDissolved ?? false)) conditions.push(eq(agentTeams.status, 'active'))
    const rows = await db
      .select({ team: agentTeams })
      .from(agentTeamMembers)
      .innerJoin(agentTeams, eq(agentTeamMembers.teamId, agentTeams.id))
      .where(and(...conditions))
      .orderBy(
        sql`case when ${agentTeams.status} = 'active' then 0 else 1 end`,
        desc(agentTeams.createdAt),
      )
      .limit(options?.limit ?? 50)
    return rows.map((row) => row.team)
  },

  async findActiveTeamByMember(ref) {
    const rows = await db
      .select({ team: agentTeams, member: agentTeamMembers })
      .from(agentTeamMembers)
      .innerJoin(agentTeams, eq(agentTeamMembers.teamId, agentTeams.id))
      .where(
        and(
          eq(agentTeamMembers.memberKind, ref.memberKind),
          eq(agentTeamMembers.memberId, ref.memberId),
          isNull(agentTeamMembers.leftAt),
          eq(agentTeams.status, 'active'),
        ),
      )
      .limit(1)
    return rows[0] ?? null
  },

  async findMember(teamId, ref, options) {
    const conditions = [memberWhere(teamId, ref)]
    if (options?.activeOnly ?? true) conditions.push(isNull(agentTeamMembers.leftAt))
    const rows = await db
      .select()
      .from(agentTeamMembers)
      .where(and(...conditions))
      .limit(1)
    return rows[0] ?? null
  },

  async listMembers(teamId, options) {
    const conditions = [eq(agentTeamMembers.teamId, teamId)]
    if (options?.activeOnly ?? true) conditions.push(isNull(agentTeamMembers.leftAt))
    if (options?.after) {
      // AT6-P0-02 实测：游标里的 at 经 JS Date 序列化后只到毫秒，而 joined_at 是数据库
      // now() 的微秒精度。若直接拿 at 比较，同一毫秒内的边界行会在下一页被重复翻出。
      // 这里按游标行 id 在库里取回它自己的 joined_at 原值（微秒不丢）再做行值比较；
      // 游标行已被删时退回 at（毫秒），不静默退回第一页。
      const exactAt = sql`(select c.joined_at from ${agentTeamMembers} c where c.id = ${options.after.id}::uuid)`
      conditions.push(
        sql`(${agentTeamMembers.joinedAt}, ${agentTeamMembers.id}) > (coalesce(${exactAt}, ${options.after.at.toISOString()}::timestamptz), ${options.after.id}::uuid)`,
      )
    }
    const query = db
      .select()
      .from(agentTeamMembers)
      .where(and(...conditions))
      .orderBy(asc(agentTeamMembers.joinedAt), asc(agentTeamMembers.id))
    return options?.limit !== undefined ? query.limit(options.limit) : query
  },

  async countActiveMembers(teamId) {
    const rows = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(agentTeamMembers)
      .where(and(eq(agentTeamMembers.teamId, teamId), isNull(agentTeamMembers.leftAt)))
    return rows[0]?.count ?? 0
  },

  async countActiveLeads(teamId) {
    const rows = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(agentTeamMembers)
      .where(
        and(
          eq(agentTeamMembers.teamId, teamId),
          eq(agentTeamMembers.role, 'lead'),
          isNull(agentTeamMembers.leftAt),
        ),
      )
    return rows[0]?.count ?? 0
  },

  async insertMember(input) {
    // 成员行是"加入历史"的唯一一行:同一主体重新加入时复活旧行而不是再插一行,
    // 否则 (team_id, member_kind, member_id) 唯一索引会把合法回归拒掉。
    const [row] = await db
      .insert(agentTeamMembers)
      .values({
        teamId: input.teamId,
        memberKind: input.memberKind,
        memberId: input.memberId,
        role: input.role,
      })
      .onConflictDoUpdate({
        target: [agentTeamMembers.teamId, agentTeamMembers.memberKind, agentTeamMembers.memberId],
        set: { leftAt: null, role: input.role, joinedAt: new Date() },
      })
      .returning()
    if (!row) throw new Error('agent_team_members upsert returned no row')
    return row
  },

  async markMemberLeft(teamId, ref) {
    const [row] = await db
      .update(agentTeamMembers)
      .set({ leftAt: new Date() })
      .where(and(memberWhere(teamId, ref), isNull(agentTeamMembers.leftAt)))
      .returning()
    return row ?? null
  },

  async dissolveTeam(teamId) {
    return db.transaction(async (tx) => {
      const [team] = await tx
        .update(agentTeams)
        .set({ status: 'dissolved', dissolvedAt: new Date() })
        .where(and(eq(agentTeams.id, teamId), eq(agentTeams.status, 'active')))
        .returning()
      if (!team) return null
      await tx
        .update(agentTeamMembers)
        .set({ leftAt: new Date() })
        .where(and(eq(agentTeamMembers.teamId, teamId), isNull(agentTeamMembers.leftAt)))
      return team
    })
  },

  /** AT6-P2-01 团队树：直接子团队 + 各自在队成员数（成员数用相关子查询一次带回） */
  async listChildTeams(parentTeamId, options) {
    const conditions = [eq(agentTeams.parentTeamId, parentTeamId)]
    if (!(options?.includeDissolved ?? false)) conditions.push(eq(agentTeams.status, 'active'))
    const rows = await db
      .select({
        team: agentTeams,
        memberCount: sql<number>`count(${agentTeamMembers.id})::int`,
      })
      .from(agentTeams)
      .leftJoin(
        agentTeamMembers,
        and(eq(agentTeamMembers.teamId, agentTeams.id), isNull(agentTeamMembers.leftAt)),
      )
      .where(and(...conditions))
      .groupBy(agentTeams.id)
      .orderBy(asc(agentTeams.createdAt), asc(agentTeams.id))
    return rows.map((row) => ({ team: row.team, memberCount: Number(row.memberCount) }))
  },

  /** AT6-P2-01 广播树背压：整棵子树里未读已满上限的 (团队,成员) 槽位数 */
  async countSubtreeRecipientsOverLimit(rootTeamId, rootPath, limit) {
    const rows = (await db.execute(sql`
      SELECT count(*)::int AS c
      FROM (
        SELECT 1
        FROM agent_team_members m
        JOIN agent_teams t ON t.id = m.team_id
        LEFT JOIN agent_team_inbox i
          ON i.team_id = m.team_id
         AND i.to_member_kind = m.member_kind
         AND i.to_member_id = m.member_id
         AND i.read_at IS NULL
        WHERE m.left_at IS NULL
          AND t.status = 'active'
          AND (
            t.id = ${rootTeamId}::uuid
            OR (t.path LIKE ${`${rootPath}/%`} AND t.path <> ${rootPath})
          )
        GROUP BY m.team_id, m.member_kind, m.member_id
        HAVING count(i.id) >= ${limit}
      ) saturated
    `)) as unknown as Array<{ c: number }>
    return Number(rows[0]?.c ?? 0)
  },

  /** AT6-P2-01 广播树：整棵子树的在队收件人（按成员去重，取层级最浅的团队收件箱） */
  async listSubtreeMembers(rootTeamId, rootPath) {
    const rows = (await db.execute(sql`
      SELECT DISTINCT ON (m.member_kind, m.member_id)
        m.team_id AS "teamId",
        m.member_kind AS "memberKind",
        m.member_id AS "memberId"
      FROM agent_team_members m
      JOIN agent_teams t ON t.id = m.team_id
      WHERE m.left_at IS NULL
        AND t.status = 'active'
        AND (
          t.id = ${rootTeamId}::uuid
          OR (t.path LIKE ${`${rootPath}/%`} AND t.path <> ${rootPath})
        )
      ORDER BY m.member_kind, m.member_id, t.depth ASC, m.joined_at ASC
    `)) as unknown as Array<{
      teamId: string
      memberKind: AgentTeamMemberKind
      memberId: string
    }>
    return rows
  },

  /** AT6-P2-01 全树广播落库：跨团队多行 INSERT，幂等冲突跳过 */
  async insertTreeBroadcastRows(inputs) {
    if (inputs.length === 0) return { inserted: 0, duplicated: 0 }
    const rows = await db
      .insert(agentTeamInbox)
      .values(inputs)
      .onConflictDoNothing({ target: [agentTeamInbox.teamId, agentTeamInbox.idempotencyKey] })
      .returning({ id: agentTeamInbox.id })
    const inserted = rows.length
    return { inserted, duplicated: inputs.length - inserted }
  },

  async findInboxByKey(teamId, idempotencyKey) {
    const rows = await db
      .select()
      .from(agentTeamInbox)
      .where(
        and(eq(agentTeamInbox.teamId, teamId), eq(agentTeamInbox.idempotencyKey, idempotencyKey)),
      )
      .limit(1)
    return rows[0] ?? null
  },

  async insertInbox(input) {
    const rows = await db
      .insert(agentTeamInbox)
      .values(input)
      .onConflictDoNothing({ target: [agentTeamInbox.teamId, agentTeamInbox.idempotencyKey] })
      .returning()
    if (rows[0]) return { entry: rows[0], duplicated: false }
    const existing = await this.findInboxByKey(input.teamId, input.idempotencyKey)
    if (!existing) throw new Error('agent_team_inbox idempotency conflict without existing row')
    return { entry: existing, duplicated: true }
  },

  async insertInboxBatch(inputs) {
    const teamId = inputs[0]?.teamId
    if (!teamId || inputs.length === 0) return []
    // 一条多行 INSERT：已存在的幂等键由唯一索引 ON CONFLICT DO NOTHING 跳过，只返回新插入的行
    const inserted = await db
      .insert(agentTeamInbox)
      .values(inputs)
      .onConflictDoNothing({ target: [agentTeamInbox.teamId, agentTeamInbox.idempotencyKey] })
      .returning()
    const insertedKeys = new Set(inserted.map((entry) => entry.idempotencyKey))
    const byKey = new Map(inserted.map((entry) => [entry.idempotencyKey, entry]))
    const missingKeys = [...new Set(inputs.map((input) => input.idempotencyKey))].filter(
      (key) => !insertedKeys.has(key),
    )
    if (missingKeys.length > 0) {
      // 一次回查所有被跳过的幂等键对应的已有条目（重放时把它们原样带回去）
      const existing = await db
        .select()
        .from(agentTeamInbox)
        .where(
          and(
            eq(agentTeamInbox.teamId, teamId),
            inArray(agentTeamInbox.idempotencyKey, missingKeys),
          ),
        )
      for (const entry of existing) byKey.set(entry.idempotencyKey, entry)
    }
    return inputs.map((input) => {
      const entry = byKey.get(input.idempotencyKey)
      if (!entry) throw new Error('agent_team_inbox batch conflict without existing row')
      return { entry, duplicated: !insertedKeys.has(input.idempotencyKey) }
    })
  },

  async findActiveMemberKeys(teamId, refs) {
    const keys = new Set<string>()
    if (refs.length === 0) return keys
    const agentIds = [
      ...new Set(refs.filter((r) => r.memberKind === 'agent').map((r) => r.memberId)),
    ]
    const humanIds = [
      ...new Set(refs.filter((r) => r.memberKind === 'human').map((r) => r.memberId)),
    ]
    const kindCondition = or(
      agentIds.length > 0
        ? and(
            eq(agentTeamMembers.memberKind, 'agent'),
            inArray(agentTeamMembers.memberId, agentIds),
          )
        : undefined,
      humanIds.length > 0
        ? and(
            eq(agentTeamMembers.memberKind, 'human'),
            inArray(agentTeamMembers.memberId, humanIds),
          )
        : undefined,
    )
    const rows = await db
      .select({
        memberKind: agentTeamMembers.memberKind,
        memberId: agentTeamMembers.memberId,
      })
      .from(agentTeamMembers)
      .where(
        and(eq(agentTeamMembers.teamId, teamId), isNull(agentTeamMembers.leftAt), kindCondition),
      )
    for (const row of rows) keys.add(`${row.memberKind}:${row.memberId}`)
    return keys
  },

  async countUnreadInboxByRecipient(teamId, refs) {
    const pending = new Map<string, number>()
    if (refs.length === 0) return pending
    // 同一种收件人只留一个 id，避免重复传同一个成员时 IN 列表膨胀
    const agentIds = [
      ...new Set(refs.filter((r) => r.memberKind === 'agent').map((r) => r.memberId)),
    ]
    const humanIds = [
      ...new Set(refs.filter((r) => r.memberKind === 'human').map((r) => r.memberId)),
    ]
    const kindCondition = or(
      agentIds.length > 0
        ? and(
            eq(agentTeamInbox.toMemberKind, 'agent'),
            inArray(agentTeamInbox.toMemberId, agentIds),
          )
        : undefined,
      humanIds.length > 0
        ? and(
            eq(agentTeamInbox.toMemberKind, 'human'),
            inArray(agentTeamInbox.toMemberId, humanIds),
          )
        : undefined,
    )
    const rows = await db
      .select({
        memberKind: agentTeamInbox.toMemberKind,
        memberId: agentTeamInbox.toMemberId,
        pending: sql<number>`count(*)::int`,
      })
      .from(agentTeamInbox)
      .where(and(eq(agentTeamInbox.teamId, teamId), isNull(agentTeamInbox.readAt), kindCondition))
      .groupBy(agentTeamInbox.toMemberKind, agentTeamInbox.toMemberId)
    for (const row of rows) pending.set(`${row.memberKind}:${row.memberId}`, Number(row.pending))
    return pending
  },

  async listInbox(teamId, to, options) {
    const conditions = [eq(agentTeamInbox.teamId, teamId)]
    if (to) {
      conditions.push(
        eq(agentTeamInbox.toMemberKind, to.memberKind),
        eq(agentTeamInbox.toMemberId, to.memberId),
      )
    }
    if (options?.after) {
      // 同 listMembers：按游标行 id 取数据库里的 created_at 微秒原值，避免同毫秒边界重复。
      const exactAt = sql`(select c.created_at from ${agentTeamInbox} c where c.id = ${options.after.id}::uuid)`
      conditions.push(
        sql`(${agentTeamInbox.createdAt}, ${agentTeamInbox.id}) > (coalesce(${exactAt}, ${options.after.at.toISOString()}::timestamptz), ${options.after.id}::uuid)`,
      )
    }
    const query = db
      .select()
      .from(agentTeamInbox)
      .where(and(...conditions))
      .orderBy(asc(agentTeamInbox.createdAt), asc(agentTeamInbox.id))
    return options?.limit !== undefined ? query.limit(options.limit) : query
  },

  async findInboxById(teamId, id) {
    const rows = await db
      .select()
      .from(agentTeamInbox)
      .where(and(eq(agentTeamInbox.teamId, teamId), eq(agentTeamInbox.id, id)))
      .limit(1)
    return rows[0] ?? null
  },

  async markInboxRead(teamId, id, readAt, to) {
    const conditions = [eq(agentTeamInbox.teamId, teamId), eq(agentTeamInbox.id, id)]
    // F-591:写条件同时绑定接收人,避免"已校验归属"与更新之间被换成本人不拥有的条目。
    if (to) {
      conditions.push(
        eq(agentTeamInbox.toMemberKind, to.memberKind),
        eq(agentTeamInbox.toMemberId, to.memberId),
      )
    }
    const [row] = await db
      .update(agentTeamInbox)
      .set({ readAt })
      .where(and(...conditions))
      .returning()
    return row ?? null
  },

  /** 把某人在这一个团队里的未读一次清空（只动投给自己的那些条目）。 */
  async markAllInboxRead(teamId, readAt, to) {
    const rows = await db
      .update(agentTeamInbox)
      .set({ readAt })
      .where(
        and(
          eq(agentTeamInbox.teamId, teamId),
          eq(agentTeamInbox.toMemberKind, to.memberKind),
          eq(agentTeamInbox.toMemberId, to.memberId),
          isNull(agentTeamInbox.readAt),
        ),
      )
      .returning({ id: agentTeamInbox.id })
    return rows.length
  },

  async countInboxByKey(teamId, idempotencyKey) {
    const rows = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(agentTeamInbox)
      .where(
        and(eq(agentTeamInbox.teamId, teamId), eq(agentTeamInbox.idempotencyKey, idempotencyKey)),
      )
    return rows[0]?.count ?? 0
  },
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
