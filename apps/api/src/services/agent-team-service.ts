// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { createHash } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { isAbsolute, relative, resolve } from 'node:path'
import type {
  AgentTeam,
  AgentTeamInboxEntry,
  AgentTeamInboxKind,
  AgentTeamMember,
  AgentTeamMemberKind,
  AgentTeamRole,
} from '@ihui/database'
import {
  postgresAgentTeamRepository,
  type AgentTeamMemberRef,
  type AgentTeamRepository,
} from '../db/agent-team-queries.js'

/** 生产默认产物根:只允许转交该目录内的文件,避免 API 变成任意路径读取器 */
const DEFAULT_ARTIFACT_ROOT = resolve(process.cwd(), '.ihui-agent', 'team-artifacts')

export type AgentTeamErrorCode =
  | 'TEAM_NOT_FOUND'
  | 'NOT_TEAM_MEMBER'
  | 'NOT_TEAM_LEAD'
  | 'MEMBER_ALREADY_IN_ACTIVE_TEAM'
  | 'MEMBER_ALREADY_IN_TEAM'
  | 'LAST_LEAD_REQUIRED'
  | 'HANDOFF_REQUIRES_ENDPOINT'
  | 'ARTIFACT_NOT_FOUND'
  | 'ARTIFACT_PATH_OUT_OF_SCOPE'
  | 'ARTIFACT_SHA256_MISMATCH'
  | 'INBOX_ENTRY_NOT_FOUND'
  | 'INBOX_RECIPIENT_NOT_SELF'
  | 'TEAM_NAME_INVALID'
  /** 动作入参缺字段 / 非法组合(路由层老早就抛这个码,联合里一直没登记 ⇒ TS2345)。 */
  | 'TEAM_ACTION_INVALID'

export class AgentTeamError extends Error {
  constructor(
    readonly statusCode: number,
    readonly code: AgentTeamErrorCode,
    message: string,
    readonly details?: Record<string, unknown>,
  ) {
    super(message)
    this.name = 'AgentTeamError'
  }
}

export interface AgentTeamServiceOptions {
  repo?: AgentTeamRepository
  /** 产物根目录;缺省取 env IHUI_TEAM_ARTIFACT_ROOT,再退到 .ihui-agent/team-artifacts */
  artifactRoot?: string
}

export interface TeamView {
  team: AgentTeam
  members: AgentTeamMember[]
}

export interface SendInboxInput {
  fromMember: AgentTeamMemberRef
  toMember: AgentTeamMemberRef
  kind: AgentTeamInboxKind
  payload: Record<string, unknown>
  idempotencyKey: string
}

export interface HandoffInput {
  artifactPath: string
  sha256: string
  fromMember: AgentTeamMemberRef
  toMember: AgentTeamMemberRef
  idempotencyKey: string
}

export interface InboxSendResult {
  entry: AgentTeamInboxEntry
  duplicated: boolean
}

function memberLabel(ref: AgentTeamMemberRef): string {
  return `${ref.memberKind}:${ref.memberId}`
}

/** 登录用户在本团队的成员身份:loadActiveTeam 只认 human 成员,故 actor 恒为 human:userId */
function actorMemberRef(actorUserId: string): AgentTeamMemberRef {
  return { memberKind: 'human', memberId: actorUserId }
}

/** 条目是否落在 actor 本人的人类收件箱里 */
function isActorInboxEntry(entry: AgentTeamInboxEntry, actorUserId: string): boolean {
  return entry.toMemberKind === 'human' && entry.toMemberId === actorUserId
}

/** actor 是否本团队 lead(仅 lead 可代管 agent 收件箱) */
function isLeadOf(view: TeamView, actorUserId: string): boolean {
  return view.members.some(
    (m) => m.memberKind === 'human' && m.memberId === actorUserId && m.role === 'lead',
  )
}

function isUniqueViolation(error: unknown): error is { code: string; constraint?: string } {
  return (
    typeof error === 'object' && error !== null && (error as { code?: unknown }).code === '23505'
  )
}

/**
 * 多 Agent 协作服务:团队 / 成员 / 持久收件箱 / 产物转交。
 *
 * 权限判据只在服务层落地(不靠 UI):
 * - 建队:调用者已在任一 active team → 409,保证成员同一时刻只归一个团队;
 * - 增删成员 / 解散:调用者必须是该团队的 lead,member 一律 403;
 * - 团队读写:调用者必须是该团队的 active human 成员,否则 404(不泄露团队是否存在)。
 *
 * 收件箱幂等由存储层唯一键兜底,服务层只负责把"已存在"翻译成 duplicated=true。
 */
export function createAgentTeamService(options: AgentTeamServiceOptions = {}) {
  const repo = options.repo ?? postgresAgentTeamRepository
  const artifactRoot = resolve(
    options.artifactRoot ?? process.env.IHUI_TEAM_ARTIFACT_ROOT ?? DEFAULT_ARTIFACT_ROOT,
  )

  async function loadActiveTeam(actorUserId: string, teamId: string): Promise<TeamView> {
    const team = await repo.findTeamById(teamId)
    // 不存在与"不是本团队成员"统一回 404:跨租户不得通过状态码差异探测团队存在性。
    if (!team || team.status !== 'active') {
      throw new AgentTeamError(404, 'TEAM_NOT_FOUND', '团队不存在或已解散')
    }
    const actor = await repo.findMember(teamId, { memberKind: 'human', memberId: actorUserId })
    if (!actor) throw new AgentTeamError(404, 'TEAM_NOT_FOUND', '团队不存在或无权访问')
    const members = await repo.listMembers(teamId)
    return { team, members }
  }

  async function requireLead(actorUserId: string, teamId: string): Promise<TeamView> {
    const view = await loadActiveTeam(actorUserId, teamId)
    const actor = view.members.find((m) => m.memberKind === 'human' && m.memberId === actorUserId)
    if (!actor || actor.role !== 'lead') {
      throw new AgentTeamError(403, 'NOT_TEAM_LEAD', '只有 lead 可以管理团队与成员')
    }
    return view
  }

  async function requireActiveMember(
    teamId: string,
    ref: AgentTeamMemberRef,
  ): Promise<AgentTeamMember> {
    const member = await repo.findMember(teamId, ref)
    if (!member) {
      throw new AgentTeamError(403, 'NOT_TEAM_MEMBER', `成员 ${memberLabel(ref)} 不在该团队`)
    }
    return member
  }

  return {
    /**
     * 我参与的团队与成员数(2026-12-08 补)。
     *
     * 这是 `GET /api/agent-teams` 与总管工具 `agent_teams(action='list')` 共用的读面:
     * 只有 human 成员身份能列出团队,不要求 lead;成员数只算在队的人/智能体。
     */
    async listTeams(
      actorUserId: string,
      options: { includeDissolved?: boolean; limit?: number } = {},
    ): Promise<Array<{ team: AgentTeam; memberCount: number }>> {
      if (!actorUserId) throw new AgentTeamError(401, 'TEAM_NOT_FOUND', '需要登录账号')
      const teams = await repo.listTeamsForMember(actorUserId, options)
      const rows: Array<{ team: AgentTeam; memberCount: number }> = []
      for (const team of teams) {
        const members = await repo.listMembers(team.id, { activeOnly: true })
        rows.push({ team, memberCount: members.length })
      }
      return rows
    },

    /**
     * 创建团队并把 owner 落成 lead。
     * 2026-12-08：不再限制"一人只能有一个进行中团队" —— 库里 `agent_team_members_active_uq`
     * 已在 `20261208090000_agent_team_multi_membership` 删除，服务层若继续拦就与库相反，
     * 且总管要同时管多条生产线（内容组/研发组）本来就需要并存。
     */
    async createTeam(actorUserId: string, name: string): Promise<TeamView> {
      const trimmed = name.trim()
      if (trimmed.length === 0 || trimmed.length > 128) {
        throw new AgentTeamError(400, 'TEAM_NAME_INVALID', '团队名称长度必须在 1-128 之间')
      }
      try {
        const { team } = await repo.createTeamWithLead({ ownerId: actorUserId, name: trimmed })
        const members = await repo.listMembers(team.id)
        return { team, members }
      } catch (error) {
        if (isUniqueViolation(error)) {
          throw new AgentTeamError(409, 'MEMBER_ALREADY_IN_ACTIVE_TEAM', '同一团队内重复成员')
        }
        throw error
      }
    },

    async getTeam(actorUserId: string, teamId: string): Promise<TeamView> {
      return loadActiveTeam(actorUserId, teamId)
    },

    async addMember(
      actorUserId: string,
      teamId: string,
      input: { memberKind: AgentTeamMemberKind; memberId: string; role: AgentTeamRole },
    ): Promise<AgentTeamMember> {
      await requireLead(actorUserId, teamId)
      const ref: AgentTeamMemberRef = { memberKind: input.memberKind, memberId: input.memberId }
      // 2026-12-08：只拦"已在当前团队"。同一智能体可以同时服务多个团队（库里唯一索引已删），
      // 总管把同一个写手同时放进内容组和研发组是正常用法，不该被迫先退组。
      const existing = await repo.findActiveTeamByMember(ref)
      if (existing && existing.team.id === teamId) {
        throw new AgentTeamError(
          409,
          'MEMBER_ALREADY_IN_TEAM',
          `成员 ${memberLabel(ref)} 已在当前团队`,
          { teamId: existing.team.id },
        )
      }
      try {
        return await repo.insertMember({ teamId, ...input })
      } catch (error) {
        if (isUniqueViolation(error)) {
          throw new AgentTeamError(
            409,
            'MEMBER_ALREADY_IN_TEAM',
            `成员 ${memberLabel(ref)} 已在当前团队`,
          )
        }
        throw error
      }
    },

    async removeMember(
      actorUserId: string,
      teamId: string,
      ref: AgentTeamMemberRef,
    ): Promise<AgentTeamMember> {
      await requireLead(actorUserId, teamId)
      const target = await repo.findMember(teamId, ref)
      if (!target) {
        throw new AgentTeamError(404, 'NOT_TEAM_MEMBER', `成员 ${memberLabel(ref)} 不在该团队`)
      }
      if (target.role === 'lead' && (await repo.countActiveLeads(teamId)) <= 1) {
        throw new AgentTeamError(409, 'LAST_LEAD_REQUIRED', '团队至少需要保留一名 lead')
      }
      const row = await repo.markMemberLeft(teamId, ref)
      if (!row)
        throw new AgentTeamError(404, 'NOT_TEAM_MEMBER', `成员 ${memberLabel(ref)} 不在该团队`)
      return row
    },

    async dissolveTeam(actorUserId: string, teamId: string): Promise<AgentTeam> {
      await requireLead(actorUserId, teamId)
      const team = await repo.dissolveTeam(teamId)
      if (!team) throw new AgentTeamError(404, 'TEAM_NOT_FOUND', '团队不存在或已解散')
      return team
    },

    /**
     * 发送收件箱消息(幂等)。from/to 都必须是当前 active 成员。
     * handoff 不允许走本入口:产物转交必须带 sha256 校验,只能走 handoff()。
     */
    async sendInbox(
      actorUserId: string,
      teamId: string,
      input: SendInboxInput,
    ): Promise<InboxSendResult> {
      await loadActiveTeam(actorUserId, teamId)
      if (input.kind === 'handoff') {
        throw new AgentTeamError(400, 'HANDOFF_REQUIRES_ENDPOINT', '产物转交请走 handoff 端点')
      }
      // F-350:发送人只能是当前登录成员,忽略客户端传入的 fromMember,杜绝冒名。
      const fromMember = actorMemberRef(actorUserId)
      // 人类收件箱只允许投递给自己,防止向任意用户伪造/投递私信。
      if (input.toMember.memberKind === 'human' && input.toMember.memberId !== actorUserId) {
        throw new AgentTeamError(
          403,
          'INBOX_RECIPIENT_NOT_SELF',
          '人类收件箱只能发送给当前登录成员本人',
        )
      }
      await requireActiveMember(teamId, input.toMember)
      return repo.insertInbox({
        teamId,
        fromMemberKind: fromMember.memberKind,
        fromMemberId: fromMember.memberId,
        toMemberKind: input.toMember.memberKind,
        toMemberId: input.toMember.memberId,
        kind: input.kind,
        idempotencyKey: input.idempotencyKey,
        payload: input.payload,
      })
    },

    /** 拉取收件箱:固定按 teamId + toMember 过滤;越权在进入查询前已被 404 拦下 */
    async listInbox(
      actorUserId: string,
      teamId: string,
      to?: AgentTeamMemberRef,
    ): Promise<AgentTeamInboxEntry[]> {
      await loadActiveTeam(actorUserId, teamId)
      if (to) {
        // F-350:人类收件箱只对本人可见,查他人收件箱按"不存在"返回空。
        if (to.memberKind === 'human' && to.memberId !== actorUserId) return []
        await requireActiveMember(teamId, to)
      }
      return repo.listInbox(teamId, to)
    },

    async markInboxRead(
      actorUserId: string,
      teamId: string,
      entryId: string,
    ): Promise<AgentTeamInboxEntry> {
      const view = await loadActiveTeam(actorUserId, teamId)
      // F-350:本人人类收件箱可标记;agent 收件箱仅 lead 可代管;其余按不存在处理,不产生更新。
      const entry = await repo.findInboxById(teamId, entryId)
      const isOwnHumanInbox = entry ? isActorInboxEntry(entry, actorUserId) : false
      const isLeadOnAgentInbox = entry?.toMemberKind === 'agent' && isLeadOf(view, actorUserId)
      if (!entry || (!isOwnHumanInbox && !isLeadOnAgentInbox)) {
        throw new AgentTeamError(404, 'INBOX_ENTRY_NOT_FOUND', '收件箱条目不存在')
      }
      // F-591:更新条件绑定已校验的接收人,归属不符时返回 null(不写库)。
      const row = await repo.markInboxRead(teamId, entryId, new Date(), {
        memberKind: entry.toMemberKind,
        memberId: entry.toMemberId,
      })
      if (!row) throw new AgentTeamError(404, 'INBOX_ENTRY_NOT_FOUND', '收件箱条目不存在')
      return row
    },

    /**
     * 一次把自己在这个团队里的未读清空（2026-12-08）。团队一多，逐条点「标记已读」太费手；
     * 只动投给本人的条目，别人的收件箱不受影响。
     */
    async markAllInboxRead(actorUserId: string, teamId: string): Promise<{ marked: number }> {
      await loadActiveTeam(actorUserId, teamId)
      const marked = await repo.markAllInboxRead(teamId, new Date(), {
        memberKind: 'human',
        memberId: actorUserId,
      })
      return { marked }
    },

    /**
     * 服务端写一条全队研讨汇总（2026-12-17）。
     *
     * 汇总不是某个智能体的发言，也不是人类发的消息：以 kind='system' 落在当前用户收件箱，
     * 时间线里作为系统小结展示，便于总管用 list_inbox 一次看清全队结论。
     * 校验同 appendAgentReply：团队存活、收件人仍在队、幂等键去重。
     */
    async appendTeamSummary(
      teamId: string,
      input: {
        toUserId: string
        text: string
        idempotencyKey: string
        discussionOf: string
      },
    ): Promise<InboxSendResult> {
      const team = await repo.findTeamById(teamId)
      if (!team || team.status !== 'active') {
        throw new AgentTeamError(404, 'TEAM_NOT_FOUND', '团队不存在或已解散')
      }
      const to: AgentTeamMemberRef = { memberKind: 'human', memberId: input.toUserId }
      await requireActiveMember(teamId, to)
      return repo.insertInbox({
        teamId,
        fromMemberKind: 'human',
        fromMemberId: input.toUserId,
        toMemberKind: 'human',
        toMemberId: input.toUserId,
        kind: 'system',
        idempotencyKey: input.idempotencyKey,
        payload: {
          text: input.text,
          teamDiscussionSummary: true,
          discussionOf: input.discussionOf,
        },
      })
    },

    /**
     * 服务端代智能体写回一条消息(派单结果与失败告知)。
     *
     * 与 sendInbox 的差别只有一处且必须留在注释里:F-350 规定"发送人只能是当前登录成员",
     * 那条闸针对的是**外部调用方**,防止人类冒名;这里的调用方只能是服务端派单器
     * (`agent-team-dispatch.ts`),写回人恒为刚执行完的那个智能体。因此不复用 sendInbox,
     * 但仍逐项校验:团队存活、智能体在队、幂等键去重 —— 三者缺一即拒。
     */
    async appendAgentReply(
      teamId: string,
      input: {
        agentId: string
        toUserId: string
        text: string
        idempotencyKey: string
        dispatchOf?: string
        sessionId?: string
        failed?: boolean
      },
    ): Promise<InboxSendResult> {
      const team = await repo.findTeamById(teamId)
      if (!team || team.status !== 'active') {
        throw new AgentTeamError(404, 'TEAM_NOT_FOUND', '团队不存在或已解散')
      }
      const from: AgentTeamMemberRef = { memberKind: 'agent', memberId: input.agentId }
      await requireActiveMember(teamId, from)
      const to: AgentTeamMemberRef = { memberKind: 'human', memberId: input.toUserId }
      await requireActiveMember(teamId, to)
      return repo.insertInbox({
        teamId,
        fromMemberKind: from.memberKind,
        fromMemberId: from.memberId,
        toMemberKind: to.memberKind,
        toMemberId: to.memberId,
        kind: input.failed ? 'system' : 'message',
        idempotencyKey: input.idempotencyKey,
        payload: input.failed
          ? {
              text: input.text,
              dispatchFailed: true,
              dispatchOf: input.dispatchOf ?? null,
            }
          : {
              text: input.text,
              agentReply: true,
              dispatchOf: input.dispatchOf ?? null,
              sessionId: input.sessionId ?? null,
            },
      })
    },

    /**
     * 产物转交:先校验路径在允许根内,再重算文件 sha256;
     * 与请求声明不一致时拒绝,并把 expected/actual 两个值原样带回。
     */
    async handoff(
      actorUserId: string,
      teamId: string,
      input: HandoffInput,
    ): Promise<InboxSendResult> {
      await loadActiveTeam(actorUserId, teamId)
      await requireActiveMember(teamId, input.fromMember)
      await requireActiveMember(teamId, input.toMember)

      const fullPath = isAbsolute(input.artifactPath)
        ? resolve(input.artifactPath)
        : resolve(artifactRoot, input.artifactPath)
      const rel = relative(artifactRoot, fullPath)
      if (rel.startsWith('..') || isAbsolute(rel)) {
        throw new AgentTeamError(
          403,
          'ARTIFACT_PATH_OUT_OF_SCOPE',
          '产物路径不在允许的转交根目录内',
          { artifactRoot },
        )
      }

      let content: Buffer
      try {
        content = await readFile(fullPath)
      } catch {
        throw new AgentTeamError(404, 'ARTIFACT_NOT_FOUND', '产物文件不存在或不可读', {
          artifactPath: input.artifactPath,
        })
      }
      const actualSha256 = createHash('sha256').update(content).digest('hex')
      if (actualSha256 !== input.sha256.toLowerCase()) {
        throw new AgentTeamError(409, 'ARTIFACT_SHA256_MISMATCH', '产物完整性校验失败', {
          expectedSha256: input.sha256.toLowerCase(),
          actualSha256,
        })
      }

      const transferredAt = new Date().toISOString()
      return repo.insertInbox({
        teamId,
        fromMemberKind: input.fromMember.memberKind,
        fromMemberId: input.fromMember.memberId,
        toMemberKind: input.toMember.memberKind,
        toMemberId: input.toMember.memberId,
        kind: 'handoff',
        idempotencyKey: input.idempotencyKey,
        payload: {
          artifactPath: input.artifactPath,
          sha256: actualSha256,
          fromMember: memberLabel(input.fromMember),
          toMember: memberLabel(input.toMember),
          transferredAt,
          sizeBytes: content.byteLength,
        },
      })
    },
  }
}

export type AgentTeamService = ReturnType<typeof createAgentTeamService>

/** 路由层默认实例(真实 PostgreSQL 仓库 + 环境产物根) */
export const agentTeamService = createAgentTeamService()
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
