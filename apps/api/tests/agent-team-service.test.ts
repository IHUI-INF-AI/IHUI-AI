// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { createHash, randomUUID } from 'node:crypto'
import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import type {
  AgentTeam,
  AgentTeamInboxEntry,
  AgentTeamInboxPayload,
  AgentTeamMember,
} from '@ihui/database'
import type {
  AgentTeamPageCursor,
  AgentTeamRepository,
  InsertInboxInput,
  InsertMemberInput,
} from '../src/db/agent-team-queries.js'
import { createAgentTeamService } from '../src/services/agent-team-service.js'

/**
 * 服务层行为测试(内存仓库版)。
 *
 * 为什么用内存仓库而不是 mock drizzle 链式调用:本域要验的是**权限与幂等语义**,
 * 不是某条 SQL 的拼接形状。内存实现按真实约束建模:
 * - 同一 (memberKind, memberId) 在 leftAt IS NULL 时不可存在于两个团队;
 * - 同一 (teamId, idempotencyKey) 只保留一行。
 * 存储层的真实性(部分唯一索引 / ON CONFLICT)另有 *.real.test.ts 在真库上验。
 */

function uniqueViolation(constraint: string) {
  return Object.assign(
    new Error(`duplicate key value violates unique constraint "${constraint}"`),
    {
      code: '23505',
      constraint,
    },
  )
}

class MemoryAgentTeamRepository implements AgentTeamRepository {
  private teams = new Map<string, AgentTeam>()
  private members: AgentTeamMember[] = []
  private inbox: AgentTeamInboxEntry[] = []

  async createTeamWithLead(input: {
    id?: string
    ownerId: string
    name: string
    parentTeamId?: string | null
    depth?: number
    path?: string
  }) {
    const id = input.id ?? randomUUID()
    const team: AgentTeam = {
      id,
      ownerId: input.ownerId,
      name: input.name,
      status: 'active',
      parentTeamId: input.parentTeamId ?? null,
      depth: input.depth ?? 0,
      path: input.path ?? `/${id}`,
      createdAt: new Date(),
      dissolvedAt: null,
    }
    this.teams.set(team.id, team)
    const lead: AgentTeamMember = {
      id: randomUUID(),
      teamId: team.id,
      memberKind: 'human',
      memberId: input.ownerId,
      role: 'lead',
      joinedAt: new Date(),
      leftAt: null,
    }
    this.members.push(lead)
    return { team, lead }
  }

  async findTeamById(teamId: string) {
    return this.teams.get(teamId) ?? null
  }

  async findActiveTeamByMember(ref: {
    memberKind: AgentTeamMember['memberKind']
    memberId: string
  }) {
    const member = this.members.find(
      (m) =>
        m.memberKind === ref.memberKind &&
        m.memberId === ref.memberId &&
        m.leftAt === null &&
        this.teams.get(m.teamId)?.status === 'active',
    )
    if (!member) return null
    return { team: this.teams.get(member.teamId)!, member }
  }

  async listTeamsByMember(
    ref: { memberKind: AgentTeamMember['memberKind']; memberId: string },
    options?: { includeDissolved?: boolean; limit?: number },
  ): Promise<AgentTeam[]> {
    const ids = new Set(
      this.members
        .filter(
          (m) =>
            m.memberKind === ref.memberKind &&
            m.memberId === ref.memberId &&
            m.leftAt === null &&
            (options?.includeDissolved || this.teams.get(m.teamId)?.status === 'active'),
        )
        .map((m) => m.teamId),
    )
    return [...ids]
      .map((id) => this.teams.get(id))
      .filter((t): t is AgentTeam => Boolean(t))
      .slice(0, options?.limit)
  }

  async findMember(
    teamId: string,
    ref: { memberKind: AgentTeamMember['memberKind']; memberId: string },
    options?: { activeOnly?: boolean },
  ) {
    return (
      this.members.find(
        (m) =>
          m.teamId === teamId &&
          m.memberKind === ref.memberKind &&
          m.memberId === ref.memberId &&
          (!(options?.activeOnly ?? true) || m.leftAt === null),
      ) ?? null
    )
  }

  async findActiveMemberKeys(
    teamId: string,
    refs: Array<{ memberKind: AgentTeamMember['memberKind']; memberId: string }>,
  ) {
    const keys = new Set<string>()
    for (const m of this.members) {
      if (m.teamId !== teamId || m.leftAt !== null) continue
      for (const ref of refs) {
        if (m.memberKind === ref.memberKind && m.memberId === ref.memberId) {
          keys.add(`${m.memberKind}:${m.memberId}`)
        }
      }
    }
    return keys
  }

  async listMembers(
    teamId: string,
    options?: { activeOnly?: boolean; limit?: number; after?: AgentTeamPageCursor },
  ) {
    // 按加入顺序稳定排序（时间相同保持插入顺序，与真实查询 asc(joined_at), asc(id) 的常见场景一致）
    const rows = this.members
      .filter((m) => m.teamId === teamId && (!(options?.activeOnly ?? true) || m.leftAt === null))
      .sort((a, b) => a.joinedAt.getTime() - b.joinedAt.getTime())
    const after = options?.after
    const rest = after
      ? rows.filter(
          (m) =>
            m.joinedAt.getTime() > after.at.getTime() ||
            (m.joinedAt.getTime() === after.at.getTime() && m.id > after.id),
        )
      : rows
    return options?.limit !== undefined ? rest.slice(0, options.limit) : rest
  }

  async countActiveMembers(teamId: string) {
    return this.members.filter((m) => m.teamId === teamId && m.leftAt === null).length
  }

  async countActiveLeads(teamId: string) {
    return this.members.filter((m) => m.teamId === teamId && m.role === 'lead' && m.leftAt === null)
      .length
  }

  /**
   * 我参与的团队。2026-12-08：对真实查询的建模口径与迁移同步 ——
   * `agent_team_members_active_uq` 已在 `20261208090000_agent_team_multi_membership` 里删除，
   * 同一主体可同时在多个 active 团队，所以这里也只按团队分组。
   */
  async listTeamsForMember(
    actorUserId: string,
    options?: { includeDissolved?: boolean; limit?: number },
  ) {
    const seen = new Set<string>()
    const rows: AgentTeam[] = []
    for (const m of this.members) {
      if (m.memberKind !== 'human' || m.memberId !== actorUserId) continue
      if (seen.has(m.teamId)) continue
      const team = this.teams.get(m.teamId)
      if (!team) continue
      if (!options?.includeDissolved && team.status !== 'active') continue
      seen.add(m.teamId)
      rows.push(team)
    }
    rows.sort((a, b) => {
      if (a.status !== b.status) return a.status === 'active' ? -1 : 1
      return b.createdAt.getTime() - a.createdAt.getTime()
    })
    return rows.slice(0, options?.limit ?? 50)
  }

  async insertMember(input: InsertMemberInput) {
    // 只拦"同一团队内重复在队"，跨团队允许（与真实约束同口径，见上方注释）。
    const existingActive = this.members.find(
      (m) =>
        m.teamId === input.teamId &&
        m.memberKind === input.memberKind &&
        m.memberId === input.memberId &&
        m.leftAt === null,
    )
    if (existingActive) throw uniqueViolation('agent_team_members_team_member_uq')
    const previous = this.members.find(
      (m) =>
        m.teamId === input.teamId &&
        m.memberKind === input.memberKind &&
        m.memberId === input.memberId,
    )
    if (previous) {
      previous.leftAt = null
      previous.role = input.role
      previous.joinedAt = new Date()
      return previous
    }
    const row: AgentTeamMember = {
      id: randomUUID(),
      teamId: input.teamId,
      memberKind: input.memberKind,
      memberId: input.memberId,
      role: input.role,
      joinedAt: new Date(),
      leftAt: null,
    }
    this.members.push(row)
    return row
  }

  async markMemberLeft(
    teamId: string,
    ref: { memberKind: AgentTeamMember['memberKind']; memberId: string },
  ) {
    const row = await this.findMember(teamId, ref)
    if (!row) return null
    row.leftAt = new Date()
    return row
  }

  async dissolveTeam(teamId: string) {
    const team = this.teams.get(teamId)
    if (!team || team.status !== 'active') return null
    team.status = 'dissolved'
    team.dissolvedAt = new Date()
    for (const m of this.members) {
      if (m.teamId === teamId && m.leftAt === null) m.leftAt = new Date()
    }
    return team
  }

  async findInboxByKey(teamId: string, idempotencyKey: string) {
    return (
      this.inbox.find((e) => e.teamId === teamId && e.idempotencyKey === idempotencyKey) ?? null
    )
  }

  async insertInbox(input: InsertInboxInput) {
    const existing = await this.findInboxByKey(input.teamId, input.idempotencyKey)
    if (existing) return { entry: existing, duplicated: true }
    const entry: AgentTeamInboxEntry = {
      id: randomUUID(),
      teamId: input.teamId,
      fromMemberKind: input.fromMemberKind,
      fromMemberId: input.fromMemberId,
      toMemberKind: input.toMemberKind,
      toMemberId: input.toMemberId,
      kind: input.kind,
      idempotencyKey: input.idempotencyKey,
      payload: input.payload as AgentTeamInboxPayload,
      readAt: null,
      createdAt: new Date(),
    }
    this.inbox.push(entry)
    return { entry, duplicated: false }
  }

  async insertInboxBatch(inputs: InsertInboxInput[]) {
    const results: Array<{ entry: AgentTeamInboxEntry; duplicated: boolean }> = []
    for (const input of inputs) {
      results.push(await this.insertInbox(input))
    }
    return results
  }

  /** AT6-P1-05 背压：按收件人统计未读条数（测试用内存版，与 PG 的 GROUP BY 同口径） */
  async countUnreadInboxByRecipient(
    teamId: string,
    refs: Array<{ memberKind: string; memberId: string }>,
  ) {
    const pending = new Map<string, number>()
    for (const ref of refs) {
      const label = `${ref.memberKind}:${ref.memberId}`
      if (pending.has(label)) continue
      const n = this.inbox.filter(
        (e) =>
          e.teamId === teamId &&
          e.toMemberKind === ref.memberKind &&
          e.toMemberId === ref.memberId &&
          e.readAt === null,
      ).length
      if (n > 0) pending.set(label, n)
    }
    return pending
  }

  async listInbox(
    teamId: string,
    to?: { memberKind: AgentTeamMember['memberKind']; memberId: string },
    options?: { limit?: number; after?: AgentTeamPageCursor },
  ) {
    const rows = this.inbox
      .filter(
        (e) =>
          e.teamId === teamId &&
          (!to || (e.toMemberKind === to.memberKind && e.toMemberId === to.memberId)),
      )
      .sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime())
    const after = options?.after
    const rest = after
      ? rows.filter(
          (e) =>
            e.createdAt.getTime() > after.at.getTime() ||
            (e.createdAt.getTime() === after.at.getTime() && e.id > after.id),
        )
      : rows
    return options?.limit !== undefined ? rest.slice(0, options.limit) : rest
  }

  async findInboxById(teamId: string, id: string) {
    return this.inbox.find((e) => e.teamId === teamId && e.id === id) ?? null
  }

  async markInboxRead(teamId: string, id: string, readAt: Date) {
    const entry = await this.findInboxById(teamId, id)
    if (!entry) return null
    entry.readAt = readAt
    return entry
  }

  async markAllInboxRead(
    teamId: string,
    readAt: Date,
    to: { memberKind: string; memberId: string },
  ) {
    const targets = this.inbox.filter(
      (e) =>
        e.teamId === teamId &&
        e.toMemberKind === to.memberKind &&
        e.toMemberId === to.memberId &&
        e.readAt === null,
    )
    for (const entry of targets) entry.readAt = readAt
    return targets.length
  }

  async countInboxByKey(teamId: string, idempotencyKey: string) {
    return this.inbox.filter((e) => e.teamId === teamId && e.idempotencyKey === idempotencyKey)
      .length
  }

  /** AT6-P2-01：直接子团队 + 在队人数（与 PG 相关子查询同口径） */
  async listChildTeams(parentTeamId: string, options?: { includeDissolved?: boolean }) {
    const rows: Array<{ team: AgentTeam; memberCount: number }> = []
    for (const team of this.teams.values()) {
      if (team.parentTeamId !== parentTeamId) continue
      if (!(options?.includeDissolved ?? false) && team.status !== 'active') continue
      rows.push({
        team,
        memberCount: this.members.filter((m) => m.teamId === team.id && m.leftAt === null).length,
      })
    }
    return rows
  }

  /** 子树团队：自己 + path 前缀匹配的活跃团队（不含已解散） */
  private subtreeTeams(rootTeamId: string, rootPath: string): AgentTeam[] {
    return [...this.teams.values()].filter(
      (t) =>
        t.status === 'active' &&
        (t.id === rootTeamId || (t.path.startsWith(`${rootPath}/`) && t.path !== rootPath)),
    )
  }

  /** AT6-P2-01：子树里未读已满上限的 (团队,成员) 槽位数 */
  async countSubtreeRecipientsOverLimit(rootTeamId: string, rootPath: string, limit: number) {
    let saturated = 0
    for (const team of this.subtreeTeams(rootTeamId, rootPath)) {
      for (const m of this.members) {
        if (m.teamId !== team.id || m.leftAt !== null) continue
        const unread = this.inbox.filter(
          (e) =>
            e.teamId === team.id &&
            e.toMemberKind === m.memberKind &&
            e.toMemberId === m.memberId &&
            e.readAt === null,
        ).length
        if (unread >= limit) saturated += 1
      }
    }
    return saturated
  }

  /** AT6-P2-01：子树在队成员按 (kind,id) 去重，取层级最浅（同层取最早加入）的团队 */
  async listSubtreeMembers(rootTeamId: string, rootPath: string) {
    const picked = new Map<
      string,
      {
        teamId: string
        memberKind: AgentTeamMember['memberKind']
        memberId: string
        depth: number
        joinedAt: number
      }
    >()
    for (const team of this.subtreeTeams(rootTeamId, rootPath)) {
      for (const m of this.members) {
        if (m.teamId !== team.id || m.leftAt !== null) continue
        const label = `${m.memberKind}:${m.memberId}`
        const current = picked.get(label)
        if (
          !current ||
          team.depth < current.depth ||
          (team.depth === current.depth && m.joinedAt.getTime() < current.joinedAt)
        ) {
          picked.set(label, {
            teamId: team.id,
            memberKind: m.memberKind,
            memberId: m.memberId,
            depth: team.depth,
            joinedAt: m.joinedAt.getTime(),
          })
        }
      }
    }
    return [...picked.values()].map(({ teamId, memberKind, memberId }) => ({
      teamId,
      memberKind,
      memberId,
    }))
  }

  /** AT6-P2-01：跨团队多行写入，幂等键冲突跳过 */
  async insertTreeBroadcastRows(inputs: InsertInboxInput[]) {
    let inserted = 0
    let duplicated = 0
    for (const input of inputs) {
      const existing = await this.findInboxByKey(input.teamId, input.idempotencyKey)
      if (existing) {
        duplicated += 1
        continue
      }
      await this.insertInbox(input)
      inserted += 1
    }
    return { inserted, duplicated }
  }

  /** 测试专用:直接数行,给反向例 ② 的"库里只 1 条"提供读数 */
  countEntries(teamId: string, idempotencyKey: string) {
    return this.inbox.filter((e) => e.teamId === teamId && e.idempotencyKey === idempotencyKey)
      .length
  }
}

const owner = 'user-owner'
const memberUser = 'user-member'
const outsider = 'user-outsider'
const agentA = { memberKind: 'agent' as const, memberId: 'agent-a' }
const agentB = { memberKind: 'agent' as const, memberId: 'agent-b' }

let artifactRoot = ''

beforeAll(async () => {
  artifactRoot = await mkdtemp(join(tmpdir(), 'ihui-agent-team-test-'))
  await writeFile(join(artifactRoot, 'artifact.txt'), 'team artifact body\n', 'utf8')
})

afterAll(async () => {
  if (artifactRoot) await rm(artifactRoot, { recursive: true, force: true })
})

function setup() {
  const repo = new MemoryAgentTeamRepository()
  const service = createAgentTeamService({ repo, artifactRoot })
  return { repo, service }
}

async function createTeamWithAgents() {
  const { repo, service } = setup()
  const { team } = await service.createTeam(owner, 'Alpha Team')
  await service.addMember(owner, team.id, { ...agentA, role: 'member' })
  await service.addMember(owner, team.id, { ...agentB, role: 'member' })
  return { repo, service, team }
}

describe('团队实体与成员权限', () => {
  it('建队后 owner 自动成为 lead 成员', async () => {
    const { service } = setup()
    const { team, members } = await service.createTeam(owner, 'Solo Team')
    expect(team.status).toBe('active')
    expect(members).toHaveLength(1)
    expect(members[0]).toMatchObject({ memberKind: 'human', memberId: owner, role: 'lead' })
  })

  it('同一 owner 可以同时建多个团队（多生产线并存）', async () => {
    const { service } = setup()
    const first = await service.createTeam(owner, 'First')
    const second = await service.createTeam(owner, 'Second')
    expect(first.team.status).toBe('active')
    expect(second.team.status).toBe('active')
    const mine = await service.listTeams(owner)
    expect(mine.map((row) => row.team.name).sort()).toEqual(['First', 'Second'])
  })

  it('成员也能自建团队：两边的团队互不吞并', async () => {
    const { service, team } = await createTeamWithAgents()
    await service.addMember(owner, team.id, {
      memberKind: 'human',
      memberId: memberUser,
      role: 'member',
    })
    const own = await service.createTeam(memberUser, 'Member Team')
    expect(own.team.ownerId).toBe(memberUser)
    // 原团队仍有他，成员身份不会被"建队"清掉。
    const original = await service.getTeam(owner, team.id)
    expect(original.members.some((m) => m.memberId === memberUser)).toBe(true)
  })

  it('反向例①:member 尝试加成员被 403 NOT_TEAM_LEAD', async () => {
    const { service, team } = await createTeamWithAgents()
    await service.addMember(owner, team.id, {
      memberKind: 'human',
      memberId: memberUser,
      role: 'member',
    })
    const error = await service
      .addMember(memberUser, team.id, { memberKind: 'agent', memberId: 'agent-c', role: 'member' })
      .catch((e) => e)
    expect(error).toMatchObject({ statusCode: 403, code: 'NOT_TEAM_LEAD' })
    expect(error.message).toContain('只有 lead')
  })

  it('member 尝试解散团队被 403 NOT_TEAM_LEAD', async () => {
    const { service, team } = await createTeamWithAgents()
    await service.addMember(owner, team.id, {
      memberKind: 'human',
      memberId: memberUser,
      role: 'member',
    })
    await expect(service.dissolveTeam(memberUser, team.id)).rejects.toMatchObject({
      statusCode: 403,
      code: 'NOT_TEAM_LEAD',
    })
  })

  it('lead 可以添加 agent 成员', async () => {
    const { service, team } = await createTeamWithAgents()
    const members = await service.getTeam(owner, team.id).then((v) => v.members)
    expect(members.map((m) => `${m.memberKind}:${m.memberId}`)).toEqual([
      `human:${owner}`,
      'agent:agent-a',
      'agent:agent-b',
    ])
  })

  it('重复添加同团队同成员被拒绝(MEMBER_ALREADY_IN_TEAM)', async () => {
    const { service, team } = await createTeamWithAgents()
    await expect(
      service.addMember(owner, team.id, { ...agentA, role: 'member' }),
    ).rejects.toMatchObject({ statusCode: 409, code: 'MEMBER_ALREADY_IN_TEAM' })
  })

  it('同一 agent 可以同时加入第二个 active 团队', async () => {
    const { service, team: firstTeam } = await createTeamWithAgents()
    const { team: otherTeam } = await service.createTeam(outsider, 'Other Team')
    const added = await service.addMember(outsider, otherTeam.id, {
      ...agentA,
      role: 'member',
    })
    expect(added.teamId).toBe(otherTeam.id)
    const first = await service.getTeam(owner, firstTeam.id)
    expect(first.members.some((m) => m.memberId === agentA.memberId)).toBe(true)
    expect(firstTeam.id).not.toBe(otherTeam.id)
  })

  it('移除最后一名 lead 被拒绝(LAST_LEAD_REQUIRED)', async () => {
    const { service, team } = await createTeamWithAgents()
    await expect(
      service.removeMember(owner, team.id, { memberKind: 'human', memberId: owner }),
    ).rejects.toMatchObject({ statusCode: 409, code: 'LAST_LEAD_REQUIRED' })
  })

  it('存在第二名 lead 时可以移除第一名 lead,成员唯一性随之释放', async () => {
    const { service, team } = await createTeamWithAgents()
    await service.addMember(owner, team.id, {
      memberKind: 'human',
      memberId: memberUser,
      role: 'lead',
    })
    const removed = await service.removeMember(owner, team.id, {
      memberKind: 'human',
      memberId: owner,
    })
    expect(removed.leftAt).toBeInstanceOf(Date)
    const { team: otherTeam } = await service.createTeam(owner, 'Rejoinable Team')
    expect(otherTeam.ownerId).toBe(owner)
    expect(team.id).not.toBe(otherTeam.id)
  })

  it('解散团队后成员全部释放,可重新建队', async () => {
    const { service, team } = await createTeamWithAgents()
    const dissolved = await service.dissolveTeam(owner, team.id)
    expect(dissolved.status).toBe('dissolved')
    expect(dissolved.dissolvedAt).toBeInstanceOf(Date)
    const view = await service.getTeam(owner, team.id).catch((e) => e)
    expect(view).toMatchObject({ statusCode: 404, code: 'TEAM_NOT_FOUND' })
    await expect(service.createTeam(owner, 'After Dissolve')).resolves.toMatchObject({
      team: { name: 'After Dissolve' },
    })
  })

  it('名称非法被拒绝(TEAM_NAME_INVALID)', async () => {
    const { service } = setup()
    await expect(service.createTeam(owner, '   ')).rejects.toMatchObject({
      statusCode: 400,
      code: 'TEAM_NAME_INVALID',
    })
  })
})

describe('持久收件箱', () => {
  it('lead 发送消息后被目标成员按 teamId + toMember 拉到', async () => {
    const { service, team } = await createTeamWithAgents()
    const { entry } = await service.sendInbox(owner, team.id, {
      fromMember: { memberKind: 'human', memberId: owner },
      toMember: agentA,
      kind: 'message',
      payload: { text: '请接手构建' },
      idempotencyKey: 'msg-1',
    })
    expect(entry.readAt).toBeNull()
    expect(entry.payload).toMatchObject({ text: '请接手构建' })
    const list = await service.listInbox(owner, team.id, agentA)
    expect(list.map((e) => e.id)).toEqual([entry.id])
    expect(list[0]!.toMemberId).toBe('agent-a')
  })

  it('反向例②:同一幂等键发两次,内存库计数仍为 1', async () => {
    const { service, repo, team } = await createTeamWithAgents()
    const input = {
      fromMember: { memberKind: 'human' as const, memberId: owner },
      toMember: agentA,
      kind: 'message' as const,
      payload: { text: '只应落一条' },
      idempotencyKey: 'idem-msg-1',
    }
    const first = await service.sendInbox(owner, team.id, input)
    const second = await service.sendInbox(owner, team.id, input)
    expect(first.duplicated).toBe(false)
    expect(second.duplicated).toBe(true)
    expect(second.entry.id).toBe(first.entry.id)
    expect(repo.countEntries(team.id, 'idem-msg-1')).toBe(1)
    expect(await repo.countInboxByKey(team.id, 'idem-msg-1')).toBe(1)
  })

  it('不同团队可用相同幂等键(唯一键按 team 分域)', async () => {
    const first = await createTeamWithAgents()
    const second = setup()
    const { team: otherTeam } = await second.service.createTeam(outsider, 'Other')
    const input = {
      fromMember: { memberKind: 'human' as const, memberId: outsider },
      toMember: { memberKind: 'agent' as const, memberId: 'agent-x' },
      kind: 'message' as const,
      payload: {},
      idempotencyKey: 'same-key',
    }
    await second.service.addMember(outsider, otherTeam.id, {
      memberKind: 'agent',
      memberId: 'agent-x',
      role: 'member',
    })
    const a = await first.service.sendInbox(owner, first.team.id, {
      ...input,
      fromMember: { memberKind: 'human', memberId: owner },
      toMember: agentA,
    })
    const b = await second.service.sendInbox(outsider, otherTeam.id, input)
    expect(a.entry.teamId).toBe(first.team.id)
    expect(b.entry.teamId).toBe(otherTeam.id)
  })

  it('伪造 fromMember 不生效:落库发送人为当前登录成员', async () => {
    const { service, team } = await createTeamWithAgents()
    const { entry } = await service.sendInbox(owner, team.id, {
      fromMember: { memberKind: 'agent', memberId: 'agent-ghost' },
      toMember: agentA,
      kind: 'message',
      payload: {},
      idempotencyKey: 'ghost-1',
    })
    expect(entry.fromMemberKind).toBe('human')
    expect(entry.fromMemberId).toBe(owner)
  })

  it('目标成员不是团队成员被 403 NOT_TEAM_MEMBER', async () => {
    const { service, team } = await createTeamWithAgents()
    await expect(
      service.sendInbox(owner, team.id, {
        fromMember: { memberKind: 'human', memberId: owner },
        toMember: { memberKind: 'agent', memberId: 'agent-ghost' },
        kind: 'message',
        payload: {},
        idempotencyKey: 'ghost-2',
      }),
    ).rejects.toMatchObject({ statusCode: 403, code: 'NOT_TEAM_MEMBER' })
  })

  it('handoff 不允许走 sendInbox 入口(HANDOFF_REQUIRES_ENDPOINT)', async () => {
    const { service, team } = await createTeamWithAgents()
    await expect(
      service.sendInbox(owner, team.id, {
        fromMember: { memberKind: 'human', memberId: owner },
        toMember: agentA,
        kind: 'handoff',
        payload: {},
        idempotencyKey: 'handoff-via-send',
      }),
    ).rejects.toMatchObject({ statusCode: 400, code: 'HANDOFF_REQUIRES_ENDPOINT' })
  })

  it('按 toMember 过滤只返回目标成员的消息', async () => {
    const { service, team } = await createTeamWithAgents()
    const base = {
      fromMember: { memberKind: 'human' as const, memberId: owner },
      kind: 'message' as const,
      payload: {},
    }
    await service.sendInbox(owner, team.id, { ...base, toMember: agentA, idempotencyKey: 'to-a' })
    await service.sendInbox(owner, team.id, { ...base, toMember: agentB, idempotencyKey: 'to-b' })
    const toA = await service.listInbox(owner, team.id, agentA)
    const toB = await service.listInbox(owner, team.id, agentB)
    const all = await service.listInbox(owner, team.id)
    expect(toA.map((e) => e.idempotencyKey)).toEqual(['to-a'])
    expect(toB.map((e) => e.idempotencyKey)).toEqual(['to-b'])
    expect(all).toHaveLength(2)
  })

  it('按不存在的成员过滤收件箱被 403 NOT_TEAM_MEMBER', async () => {
    const { service, team } = await createTeamWithAgents()
    await expect(
      service.listInbox(owner, team.id, { memberKind: 'agent', memberId: 'agent-ghost' }),
    ).rejects.toMatchObject({ statusCode: 403, code: 'NOT_TEAM_MEMBER' })
  })

  it('标记已读写入 readAt;不存在的条目 404', async () => {
    const { service, team } = await createTeamWithAgents()
    const { entry } = await service.sendInbox(owner, team.id, {
      fromMember: { memberKind: 'human', memberId: owner },
      toMember: agentA,
      kind: 'message',
      payload: {},
      idempotencyKey: 'read-1',
    })
    const updated = await service.markInboxRead(owner, team.id, entry.id)
    expect(updated.readAt).toBeInstanceOf(Date)
    await expect(service.markInboxRead(owner, team.id, randomUUID())).rejects.toMatchObject({
      statusCode: 404,
      code: 'INBOX_ENTRY_NOT_FOUND',
    })
  })

  it('批量已读:只清投给本人的未读,条数如实带回', async () => {
    const { service, team } = await createTeamWithAgents()
    const toMe = { memberKind: 'human' as const, memberId: owner }
    const fromMe = { memberKind: 'human' as const, memberId: owner }
    for (const key of ['allread-1', 'allread-2']) {
      await service.sendInbox(owner, team.id, {
        fromMember: fromMe,
        toMember: toMe,
        kind: 'message',
        payload: {},
        idempotencyKey: key,
      })
    }
    await service.sendInbox(owner, team.id, {
      fromMember: fromMe,
      toMember: agentA,
      kind: 'message',
      payload: {},
      idempotencyKey: 'allread-agent',
    })

    expect((await service.markAllInboxRead(owner, team.id)).marked).toBe(2)
    const mine = await service.listInbox(owner, team.id, toMe)
    expect(mine.every((entry) => entry.readAt !== null)).toBe(true)
    // 投给智能体的那条不归本人清，必须保持未读。
    const toAgent = await service.listInbox(owner, team.id, agentA)
    expect(toAgent[0]?.readAt).toBeNull()
    // 已经清空了，再点一次只回 0，不重复计数。
    expect((await service.markAllInboxRead(owner, team.id)).marked).toBe(0)
  })

  it('反向例④:跨租户读收件箱被 404(团队存在性不泄露)', async () => {
    const { service, team } = await createTeamWithAgents()
    const error = await service.listInbox(outsider, team.id, agentA).catch((e) => e)
    expect(error).toMatchObject({ statusCode: 404, code: 'TEAM_NOT_FOUND' })
    expect(error.message).toContain('团队不存在或无权访问')
    // 不存在的团队与无权访问同一口径
    await expect(service.listInbox(outsider, randomUUID())).rejects.toMatchObject({
      statusCode: 404,
      code: 'TEAM_NOT_FOUND',
    })
  })
})

describe('产物转交 handoff', () => {
  const sha256Of = (content: string | Buffer) => createHash('sha256').update(content).digest('hex')

  it('sha256 一致时落库并记录完整来源', async () => {
    const { service, team } = await createTeamWithAgents()
    const expected = sha256Of('team artifact body\n')
    const result = await service.handoff(owner, team.id, {
      artifactPath: 'artifact.txt',
      sha256: expected,
      fromMember: agentA,
      toMember: agentB,
      idempotencyKey: 'handoff-1',
    })
    expect(result.duplicated).toBe(false)
    expect(result.entry.kind).toBe('handoff')
    expect(result.entry.payload).toMatchObject({
      artifactPath: 'artifact.txt',
      sha256: expected,
      fromMember: 'agent:agent-a',
      toMember: 'agent:agent-b',
      sizeBytes: 19,
    })
    expect((result.entry.payload as { transferredAt: string }).transferredAt).toMatch(
      /^\d{4}-\d{2}-\d{2}T/,
    )
  })

  it('反向例③:篡改 sha256 被 409 拒绝,并原样返回 expected/actual', async () => {
    const { service, team } = await createTeamWithAgents()
    const actual = sha256Of('team artifact body\n')
    const tampered = '0'.repeat(64)
    const error = await service
      .handoff(owner, team.id, {
        artifactPath: 'artifact.txt',
        sha256: tampered,
        fromMember: agentA,
        toMember: agentB,
        idempotencyKey: 'handoff-tampered',
      })
      .catch((e) => e)
    expect(error).toMatchObject({ statusCode: 409, code: 'ARTIFACT_SHA256_MISMATCH' })
    expect(error.details).toEqual({ expectedSha256: tampered, actualSha256: actual })
    expect(error.details.actualSha256).not.toBe(tampered)
  })

  it('目标成员未加入团队时转交被 403 拒绝', async () => {
    const { service, team } = await createTeamWithAgents()
    await expect(
      service.handoff(owner, team.id, {
        artifactPath: 'artifact.txt',
        sha256: sha256Of('team artifact body\n'),
        fromMember: agentA,
        toMember: { memberKind: 'agent', memberId: 'agent-ghost' },
        idempotencyKey: 'handoff-ghost',
      }),
    ).rejects.toMatchObject({ statusCode: 403, code: 'NOT_TEAM_MEMBER' })
  })

  it('产物不在允许根目录内被 403 ARTIFACT_PATH_OUT_OF_SCOPE', async () => {
    const { service, team } = await createTeamWithAgents()
    await expect(
      service.handoff(owner, team.id, {
        artifactPath: join(tmpdir(), 'ihui-agent-team-escape.txt'),
        sha256: sha256Of('x'),
        fromMember: agentA,
        toMember: agentB,
        idempotencyKey: 'handoff-escape',
      }),
    ).rejects.toMatchObject({ statusCode: 403, code: 'ARTIFACT_PATH_OUT_OF_SCOPE' })
  })

  it('产物文件不存在被 404 ARTIFACT_NOT_FOUND', async () => {
    const { service, team } = await createTeamWithAgents()
    await expect(
      service.handoff(owner, team.id, {
        artifactPath: 'missing.txt',
        sha256: '0'.repeat(64),
        fromMember: agentA,
        toMember: agentB,
        idempotencyKey: 'handoff-missing',
      }),
    ).rejects.toMatchObject({ statusCode: 404, code: 'ARTIFACT_NOT_FOUND' })
  })

  it('同一 handoff 幂等键重放仍只有一条记录', async () => {
    const { service, repo, team } = await createTeamWithAgents()
    const input = {
      artifactPath: 'artifact.txt',
      sha256: sha256Of('team artifact body\n'),
      fromMember: agentA,
      toMember: agentB,
      idempotencyKey: 'handoff-idem',
    }
    const first = await service.handoff(owner, team.id, input)
    const second = await service.handoff(owner, team.id, input)
    expect(second.duplicated).toBe(true)
    expect(second.entry.id).toBe(first.entry.id)
    expect(repo.countEntries(team.id, 'handoff-idem')).toBe(1)
  })

  /**
   * 派单回写(2026-12-08):这条通路绕过了 sendInbox 的"发送人只能是登录本人"闸,
   * 因此它自己的三道校验必须逐条钉住 —— 团队存活、智能体在队、幂等键去重。
   */
  it('智能体的回复以它的名义写回触发者的人类收件箱', async () => {
    const { service, team } = await createTeamWithAgents()
    const written = await service.appendAgentReply(team.id, {
      agentId: agentA.memberId,
      toUserId: owner,
      text: '框架搭好了，产物在 .ihui-agent/team-artifacts/weekly.md',
      idempotencyKey: 'dispatch:entry-1',
      dispatchOf: 'entry-1',
      sessionId: 'team-session-1',
    })
    expect(written.duplicated).toBe(false)
    expect(written.entry).toMatchObject({
      fromMemberKind: 'agent',
      fromMemberId: agentA.memberId,
      toMemberKind: 'human',
      toMemberId: owner,
      kind: 'message',
    })
    expect(written.entry.payload).toMatchObject({
      agentReply: true,
      dispatchOf: 'entry-1',
      sessionId: 'team-session-1',
    })
  })

  it('派单失败说明走 kind=system，不冒充成功回复', async () => {
    const { service, team } = await createTeamWithAgents()
    const written = await service.appendAgentReply(team.id, {
      agentId: agentA.memberId,
      toUserId: owner,
      text: '派单没有跑完：执行入口不可达',
      idempotencyKey: 'dispatch:entry-2',
      dispatchOf: 'entry-2',
      failed: true,
    })
    expect(written.entry.kind).toBe('system')
    expect(written.entry.payload).toMatchObject({ dispatchFailed: true, dispatchOf: 'entry-2' })
  })

  it('同一派单键重放仍只有一条回写', async () => {
    const { service, repo, team } = await createTeamWithAgents()
    const input = {
      agentId: agentA.memberId,
      toUserId: owner,
      text: '第一版',
      idempotencyKey: 'dispatch:entry-3',
    }
    const first = await service.appendAgentReply(team.id, input)
    const second = await service.appendAgentReply(team.id, input)
    expect(second.duplicated).toBe(true)
    expect(second.entry.id).toBe(first.entry.id)
    expect(repo.countEntries(team.id, 'dispatch:entry-3')).toBe(1)
  })

  it('智能体已不在团队时拒绝代写回复', async () => {
    const { service, team } = await createTeamWithAgents()
    await expect(
      service.appendAgentReply(team.id, {
        agentId: 'agent-ghost',
        toUserId: owner,
        text: '我是幽灵',
        idempotencyKey: 'dispatch:ghost',
      }),
    ).rejects.toMatchObject({ statusCode: 403, code: 'NOT_TEAM_MEMBER' })
  })
})

describe('AT6-P2-01 团队树与广播树', () => {
  it('根团队 depth=0、parentTeamId=null、path=/${id}；子团队继承父路径且创建者成为子团队 lead', async () => {
    const { service } = setup()
    const root = (await service.createTeam(owner, '总部')).team
    expect(root.parentTeamId).toBeNull()
    expect(root.depth).toBe(0)
    expect(root.path).toBe(`/${root.id}`)

    const dept = (await service.createTeam(owner, '研发部', { parentTeamId: root.id })).team
    expect(dept.parentTeamId).toBe(root.id)
    expect(dept.depth).toBe(1)
    expect(dept.path).toBe(`/${root.id}/${dept.id}`)

    const group = (await service.createTeam(owner, '研发一组', { parentTeamId: dept.id })).team
    expect(group.parentTeamId).toBe(dept.id)
    expect(group.depth).toBe(2)
    expect(group.path).toBe(`/${root.id}/${dept.id}/${group.id}`)

    const detail = await service.getTeam(owner, dept.id)
    expect(
      detail.members.some(
        (m) => m.memberKind === 'human' && m.memberId === owner && m.role === 'lead',
      ),
    ).toBe(true)
  })

  it('只有父团队 lead 能建子团队：普通成员 403 NOT_TEAM_LEAD，队外与不存在 404 TEAM_NOT_FOUND', async () => {
    const { service } = setup()
    const root = (await service.createTeam(owner, '总部')).team
    await expect(
      service.createTeam(memberUser, 'x', { parentTeamId: root.id }),
    ).rejects.toMatchObject({ statusCode: 404, code: 'TEAM_NOT_FOUND' })
    await expect(
      service.createTeam(owner, 'x', { parentTeamId: 'no-such-team' }),
    ).rejects.toMatchObject({ statusCode: 404, code: 'TEAM_NOT_FOUND' })
    await service.addMember(owner, root.id, {
      memberKind: 'human',
      memberId: memberUser,
      role: 'member',
    })
    await expect(
      service.createTeam(memberUser, 'x', { parentTeamId: root.id }),
    ).rejects.toMatchObject({ statusCode: 403, code: 'NOT_TEAM_LEAD' })
  })

  it('层级超过上限 409 TEAM_TREE_DEPTH_EXCEEDED', async () => {
    const { service } = setup()
    let parent = (await service.createTeam(owner, 'L0')).team
    for (let depth = 1; depth <= 8; depth += 1) {
      parent = (await service.createTeam(owner, `L${depth}`, { parentTeamId: parent.id })).team
    }
    expect(parent.depth).toBe(8)
    await expect(
      service.createTeam(owner, 'L9', { parentTeamId: parent.id }),
    ).rejects.toMatchObject({ statusCode: 409, code: 'TEAM_TREE_DEPTH_EXCEEDED' })
  })

  it('单个团队直连成员上限 500：第 501 个 409 TEAM_MEMBER_LIMIT_EXCEEDED', async () => {
    const { repo, service } = setup()
    const root = (await service.createTeam(owner, '大部门')).team
    for (let i = 0; i < 499; i += 1) {
      await repo.insertMember({
        teamId: root.id,
        memberKind: 'agent',
        memberId: `seat-${i}`,
        role: 'member',
      })
    }
    expect(await repo.countActiveMembers(root.id)).toBe(500)
    await expect(
      service.addMember(owner, root.id, { ...agentB, role: 'member' }),
    ).rejects.toMatchObject({ statusCode: 409, code: 'TEAM_MEMBER_LIMIT_EXCEEDED' })
    expect(await repo.countActiveMembers(root.id)).toBe(500)
  })

  it('getTeamTree 返回本团队 parent/depth/path + 直接子团队与各自在队人数', async () => {
    const { service } = setup()
    const root = (await service.createTeam(owner, '总部')).team
    const deptA = (await service.createTeam(owner, '内容部', { parentTeamId: root.id })).team
    const deptB = (await service.createTeam(owner, '研发部', { parentTeamId: root.id })).team
    await service.addMember(owner, deptA.id, { ...agentA, role: 'member' })
    const tree = await service.getTeamTree(owner, root.id)
    expect(tree.team.id).toBe(root.id)
    expect(tree.memberCount).toBe(1)
    expect(tree.childCount).toBe(2)
    expect(tree.children.map((c) => c.team.id).sort()).toEqual([deptA.id, deptB.id].sort())
    const a = tree.children.find((c) => c.team.id === deptA.id)
    expect(a?.team.depth).toBe(1)
    expect(a?.team.path).toBe(`/${root.id}/${deptA.id}`)
    expect(a?.memberCount).toBe(2)
    await expect(service.getTeamTree(outsider, root.id)).rejects.toMatchObject({
      statusCode: 404,
      code: 'TEAM_NOT_FOUND',
    })
  })

  it('broadcastTree 投到整棵子树所有在队成员（发送者自己不收），同幂等键重放不重复写', async () => {
    const { repo, service } = setup()
    const root = (await service.createTeam(owner, '总部')).team
    const dept = (await service.createTeam(owner, '研发部', { parentTeamId: root.id })).team
    const group = (await service.createTeam(owner, '研发一组', { parentTeamId: dept.id })).team
    await service.addMember(owner, dept.id, { ...agentA, role: 'member' })
    await service.addMember(owner, dept.id, { ...agentB, role: 'member' })
    await service.addMember(owner, group.id, { ...agentB, role: 'member' })

    const first = await service.broadcastTree(owner, root.id, {
      text: '  全员注意：明早九点开会  ',
      idempotencyKey: 'bc-1',
    })
    // 收件人：dept 的 agentA、agentB（group 的 agentB 去重落最浅的 dept）；root 的 owner 是发送者不收
    expect(first).toMatchObject({
      rootTeamId: root.id,
      teamCount: 1,
      total: 2,
      inserted: 2,
      duplicated: 0,
    })
    const inboxA = await service.listInboxPage(owner, dept.id, agentA)
    expect(inboxA.items).toHaveLength(1)
    expect(inboxA.items[0]?.payload).toEqual({ text: '全员注意：明早九点开会' })
    expect(inboxA.items[0]?.kind).toBe('message')
    const inboxB = await service.listInboxPage(owner, dept.id, agentB)
    expect(inboxB.items).toHaveLength(1)
    expect(await service.listInboxPage(owner, group.id, agentB)).toMatchObject({ items: [] })

    const replay = await service.broadcastTree(owner, root.id, {
      text: '全员注意：明早九点开会',
      idempotencyKey: 'bc-1',
    })
    expect(replay).toMatchObject({ total: 2, inserted: 0, duplicated: 2 })
    expect(await repo.countEntries(dept.id, inboxA.items[0]!.idempotencyKey)).toBe(1)
  })

  it('broadcastTree 仅本团队 lead 可发：普通成员 403 NOT_TEAM_LEAD，空正文 400', async () => {
    const { service } = setup()
    const root = (await service.createTeam(owner, '总部')).team
    await service.addMember(owner, root.id, {
      memberKind: 'human',
      memberId: memberUser,
      role: 'member',
    })
    await expect(
      service.broadcastTree(memberUser, root.id, { text: 'x', idempotencyKey: 'k' }),
    ).rejects.toMatchObject({ statusCode: 403, code: 'NOT_TEAM_LEAD' })
    await expect(
      service.broadcastTree(owner, root.id, { text: '   ', idempotencyKey: 'k' }),
    ).rejects.toMatchObject({ statusCode: 400, code: 'TEAM_ACTION_INVALID' })
    await expect(
      service.broadcastTree(outsider, root.id, { text: 'x', idempotencyKey: 'k' }),
    ).rejects.toMatchObject({ statusCode: 404, code: 'TEAM_NOT_FOUND' })
  })

  it('broadcastTree 任一收件人未读已满（100 条）整次 429，不静默漏投', async () => {
    const { service } = setup()
    const root = (await service.createTeam(owner, '总部')).team
    await service.addMember(owner, root.id, { ...agentA, role: 'member' })
    const batch = Array.from({ length: 100 }, (_, i) => ({
      toMember: agentA,
      kind: 'message' as const,
      payload: { text: `m${i}` },
      idempotencyKey: `seed-${i}`,
    }))
    await service.sendInboxBatch(owner, root.id, batch)
    await expect(
      service.broadcastTree(owner, root.id, { text: '广播', idempotencyKey: 'bc-full' }),
    ).rejects.toMatchObject({ statusCode: 429, code: 'INBOX_RECIPIENT_BACKPRESSURED' })
    const inbox = await service.listInboxPage(owner, root.id, agentA, { limit: 200 })
    expect(inbox.items).toHaveLength(100)
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
