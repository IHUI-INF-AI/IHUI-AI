// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

import { randomUUID } from 'node:crypto'
import { describe, expect, it } from 'vitest'
import type { AgentTeam, AgentTeamInboxEntry, AgentTeamMember } from '@ihui/database'
import {
  AGENT_TEAM_DEFAULT_PAGE_SIZE,
  AGENT_TEAM_MAX_PAGE_SIZE,
  clampAgentTeamPageSize,
  decodeAgentTeamCursor,
  encodeAgentTeamCursor,
  type AgentTeamPageCursor,
  type AgentTeamRepository,
} from '../src/db/agent-team-queries.js'
import { createAgentTeamService } from '../src/services/agent-team-service.js'

/**
 * AT6-P1-01（6 万席位专项第一刀）回归测试：
 * - 游标编解码 / 页大小夹取；
 * - 收件箱、成员列表按 (时间, id) 游标翻页不重不漏；
 * - 权限判定不再依赖“全量成员列表里找人”：lead 不在当前页也照常能管成员；
 * - 成员数走 count，不随分页缩水。
 */

const OWNER = 'owner-user'
const CO_LEAD = 'co-lead-user'

function makeHarness() {
  const teams = new Map<string, AgentTeam>()
  const members: AgentTeamMember[] = []
  const inbox: AgentTeamInboxEntry[] = []
  let tick = 0
  const nextAt = () => new Date(Date.UTC(2026, 0, 1) + 1000 * tick++)

  const repo = {
    async createTeamWithLead(input: { ownerId: string; name: string }) {
      const team: AgentTeam = {
        id: randomUUID(),
        ownerId: input.ownerId,
        name: input.name,
        status: 'active',
        createdAt: nextAt(),
        dissolvedAt: null,
      }
      teams.set(team.id, team)
      const lead: AgentTeamMember = {
        id: randomUUID(),
        teamId: team.id,
        memberKind: 'human',
        memberId: input.ownerId,
        role: 'lead',
        joinedAt: nextAt(),
        leftAt: null,
      }
      members.push(lead)
      return { team, lead }
    },
    async findTeamById(teamId: string) {
      return teams.get(teamId) ?? null
    },
    async findMember(
      teamId: string,
      ref: { memberKind: string; memberId: string },
      options?: { activeOnly?: boolean },
    ) {
      return (
        members.find(
          (m) =>
            m.teamId === teamId &&
            m.memberKind === ref.memberKind &&
            m.memberId === ref.memberId &&
            (!(options?.activeOnly ?? true) || m.leftAt === null),
        ) ?? null
      )
    },
    async listMembers(
      teamId: string,
      options?: { activeOnly?: boolean; limit?: number; after?: AgentTeamPageCursor },
    ) {
      let rows = members
        .filter((m) => m.teamId === teamId && (!(options?.activeOnly ?? true) || m.leftAt === null))
        .sort((a, b) => a.joinedAt.getTime() - b.joinedAt.getTime() || a.id.localeCompare(b.id))
      const after = options?.after
      if (after) {
        rows = rows.filter(
          (m) =>
            m.joinedAt.getTime() > after.at.getTime() ||
            (m.joinedAt.getTime() === after.at.getTime() && m.id > after.id),
        )
      }
      return options?.limit !== undefined ? rows.slice(0, options.limit) : rows
    },
    async countActiveMembers(teamId: string) {
      return members.filter((m) => m.teamId === teamId && m.leftAt === null).length
    },
    async countActiveLeads(teamId: string) {
      return members.filter((m) => m.teamId === teamId && m.role === 'lead' && m.leftAt === null)
        .length
    },
    async insertMember(input: {
      teamId: string
      memberKind: 'agent' | 'human'
      memberId: string
      role: 'lead' | 'member'
    }) {
      const row: AgentTeamMember = {
        id: randomUUID(),
        teamId: input.teamId,
        memberKind: input.memberKind,
        memberId: input.memberId,
        role: input.role,
        joinedAt: nextAt(),
        leftAt: null,
      }
      members.push(row)
      return row
    },
    async markMemberLeft(teamId: string, ref: { memberKind: string; memberId: string }) {
      const row = members.find(
        (m) =>
          m.teamId === teamId &&
          m.memberKind === ref.memberKind &&
          m.memberId === ref.memberId &&
          m.leftAt === null,
      )
      if (!row) return null
      row.leftAt = nextAt()
      return row
    },
    async dissolveTeam(teamId: string) {
      const team = teams.get(teamId)
      if (!team) return null
      team.status = 'dissolved'
      team.dissolvedAt = nextAt()
      return team
    },
    async findActiveTeamByMember(ref: { memberKind: string; memberId: string }) {
      const member = members.find(
        (m) => m.memberKind === ref.memberKind && m.memberId === ref.memberId && m.leftAt === null,
      )
      if (!member) return null
      const team = teams.get(member.teamId)
      return team && team.status === 'active' ? { team, member } : null
    },
    async listTeamsForMember(actorUserId: string) {
      return [...teams.values()]
        .filter((t) =>
          members.some(
            (m) =>
              m.teamId === t.id &&
              m.memberKind === 'human' &&
              m.memberId === actorUserId &&
              m.leftAt === null,
          ),
        )
        .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
    },
    async insertInbox(input: {
      teamId: string
      fromMemberKind: 'agent' | 'human'
      fromMemberId: string
      toMemberKind: 'agent' | 'human'
      toMemberId: string
      kind: 'message' | 'handoff' | 'system'
      idempotencyKey: string
      payload: Record<string, unknown>
    }) {
      const existing = inbox.find(
        (e) => e.teamId === input.teamId && e.idempotencyKey === input.idempotencyKey,
      )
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
        payload: input.payload,
        readAt: null,
        createdAt: nextAt(),
      }
      inbox.push(entry)
      return { entry, duplicated: false }
    },
    /** AT6-P1-05 背压：按收件人统计未读条数 */
    async countUnreadInboxByRecipient(
      teamId: string,
      refs: Array<{ memberKind: string; memberId: string }>,
    ) {
      const pending = new Map<string, number>()
      for (const ref of refs) {
        const label = `${ref.memberKind}:${ref.memberId}`
        if (pending.has(label)) continue
        const n = inbox.filter(
          (e) =>
            e.teamId === teamId &&
            e.toMemberKind === ref.memberKind &&
            e.toMemberId === ref.memberId &&
            e.readAt === null,
        ).length
        if (n > 0) pending.set(label, n)
      }
      return pending
    },
    async listInbox(
      teamId: string,
      to?: { memberKind: string; memberId: string },
      options?: { limit?: number; after?: AgentTeamPageCursor },
    ) {
      let rows = inbox
        .filter(
          (e) =>
            e.teamId === teamId &&
            (!to || (e.toMemberKind === to.memberKind && e.toMemberId === to.memberId)),
        )
        .sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime() || a.id.localeCompare(b.id))
      const after = options?.after
      if (after) {
        rows = rows.filter(
          (e) =>
            e.createdAt.getTime() > after.at.getTime() ||
            (e.createdAt.getTime() === after.at.getTime() && e.id > after.id),
        )
      }
      return options?.limit !== undefined ? rows.slice(0, options.limit) : rows
    },
  }

  const service = createAgentTeamService({ repo: repo as unknown as AgentTeamRepository })
  return { service }
}

describe('AT6-P1-01 游标分页基础设施', () => {
  it('游标往返一致；损坏/缺字段的游标一律解成 null（不静默退回第一页）', () => {
    const at = new Date('2026-12-30T08:00:00.123Z')
    const cursor = encodeAgentTeamCursor(at, 'row-1')
    expect(decodeAgentTeamCursor(cursor)).toEqual({ at, id: 'row-1' })
    expect(decodeAgentTeamCursor('not-a-cursor')).toBeNull()
    expect(decodeAgentTeamCursor(Buffer.from('{}').toString('base64url'))).toBeNull()
    expect(
      decodeAgentTeamCursor(Buffer.from('{"t":"oops","i":"x"}').toString('base64url')),
    ).toBeNull()
  })

  it('页大小：缺省 50，下限 1，上限 200', () => {
    expect(AGENT_TEAM_DEFAULT_PAGE_SIZE).toBe(50)
    expect(AGENT_TEAM_MAX_PAGE_SIZE).toBe(200)
    expect(clampAgentTeamPageSize(undefined)).toBe(50)
    expect(clampAgentTeamPageSize(0)).toBe(1)
    expect(clampAgentTeamPageSize(999)).toBe(200)
    expect(clampAgentTeamPageSize(37)).toBe(37)
  })
})

describe('AT6-P1-01 收件箱游标分页', () => {
  it('5 条消息按 limit=2 翻 3 页，不重不漏且顺序稳定', async () => {
    const { service } = makeHarness()
    const { team } = await service.createTeam(OWNER, '六万编排组')
    for (let i = 0; i < 5; i++) {
      await service.sendInbox(OWNER, team.id, {
        fromMember: { memberKind: 'human', memberId: OWNER },
        toMember: { memberKind: 'human', memberId: OWNER },
        kind: 'message',
        payload: { text: `m${i}` },
        idempotencyKey: `k${i}`,
      })
    }

    const seen: string[] = []
    let cursor: string | undefined
    let pages = 0
    for (;;) {
      const page = await service.listInboxPage(OWNER, team.id, undefined, {
        limit: 2,
        ...(cursor ? { cursor } : {}),
      })
      expect(page.items.length).toBeLessThanOrEqual(2)
      seen.push(...page.items.map((e) => e.id))
      pages++
      if (!page.nextCursor) break
      cursor = page.nextCursor
      if (pages > 10) throw new Error('分页没有收敛（疑似游标原地打转）')
    }

    expect(pages).toBe(3)
    expect(seen).toHaveLength(5)
    expect(new Set(seen).size).toBe(5)
  })

  it('非法游标直接 400 PAGE_CURSOR_INVALID', async () => {
    const { service } = makeHarness()
    const { team } = await service.createTeam(OWNER, '游标校验组')
    await expect(
      service.listInboxPage(OWNER, team.id, undefined, { cursor: 'bad-cursor' }),
    ).rejects.toMatchObject({ statusCode: 400, code: 'PAGE_CURSOR_INVALID' })
    await expect(service.getTeam(OWNER, team.id, { cursor: 'bad-cursor' })).rejects.toMatchObject({
      statusCode: 400,
      code: 'PAGE_CURSOR_INVALID',
    })
  })
})

describe('AT6-P1-01 成员列表游标分页与权限解耦', () => {
  it('成员按 limit=2 翻页不重不漏；memberCount 是总数不随分页缩水', async () => {
    const { service } = makeHarness()
    const { team } = await service.createTeam(OWNER, '大团队')
    for (let i = 0; i < 4; i++) {
      await service.addMember(OWNER, team.id, {
        memberKind: 'agent',
        memberId: `agent-${i}`,
        role: 'member',
      })
    }

    const collected: string[] = []
    let cursor: string | undefined
    let pages = 0
    for (;;) {
      const page = await service.getTeam(OWNER, team.id, {
        limit: 2,
        ...(cursor ? { cursor } : {}),
      })
      expect(page.members.length).toBeLessThanOrEqual(2)
      expect(page.memberCount).toBe(5)
      collected.push(...page.members.map((m) => m.memberId))
      pages++
      if (!page.membersNextCursor) break
      cursor = page.membersNextCursor
      if (pages > 10) throw new Error('成员分页没有收敛')
    }

    expect(pages).toBe(3)
    expect(collected).toEqual([OWNER, 'agent-0', 'agent-1', 'agent-2', 'agent-3'])
  })

  it('lead 不在当前返回页里也能照常管成员（鉴权只查本人那一行，不扫全量列表）', async () => {
    const { service } = makeHarness()
    const { team } = await service.createTeam(OWNER, '双 lead 团队')
    await service.addMember(OWNER, team.id, {
      memberKind: 'human',
      memberId: CO_LEAD,
      role: 'lead',
    })

    // limit=1 的第一页只有 owner，CO_LEAD（后加入）不在返回页里
    const firstPage = await service.getTeam(CO_LEAD, team.id, { limit: 1 })
    expect(firstPage.members.map((m) => m.memberId)).toEqual([OWNER])

    await expect(
      service.addMember(CO_LEAD, team.id, {
        memberKind: 'agent',
        memberId: 'agent-after-page',
        role: 'member',
      }),
    ).resolves.toMatchObject({ memberId: 'agent-after-page' })
  })

  it('listTeams 的 memberCount 走 count，与全量成员数一致', async () => {
    const { service } = makeHarness()
    const { team } = await service.createTeam(OWNER, '成员计数组')
    await service.addMember(OWNER, team.id, { memberKind: 'agent', memberId: 'a1', role: 'member' })
    await service.addMember(OWNER, team.id, { memberKind: 'agent', memberId: 'a2', role: 'member' })
    const rows = await service.listTeams(OWNER)
    expect(rows.find((r) => r.team.id === team.id)?.memberCount).toBe(3)
  })
})
