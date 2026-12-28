// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 总管智能体 · 协作团队内部操作面（2026-12-08 新增）。
 *
 * 给 ai-service 的 `agent_teams` 工具用：让总管对话能列出、建队、看详情、
 * 管成员、解散、收发收件箱消息、召集全队两轮研讨、标记已读、转交产物。判定与
 * `/api/agent-teams` 公共面共用同一份 `agentTeamService`，不另造一套
 * 归属/唯一性/校验语义。
 *
 * 解散两段式：不带 confirm 只回预检摘要，一条都不动；带 confirm 才真正解散。
 * 只认内部服务票（scope = agent-teams）。
 */
import { randomUUID } from 'node:crypto'

import type { AgentTeamInboxEntry } from '@ihui/database'
import type { FastifyInstance } from 'fastify'
import { z } from 'zod'

import { checkInternalServiceToken } from '../plugins/internal-service-token.js'
import { error, parseOrThrow, success } from '../utils/response.js'
import { AgentTeamError, agentTeamService, type TeamView } from '../services/agent-team-service.js'
import {
  DISCUSSION_ROUNDS,
  dispatchTeamDiscussion,
  dispatchTeamMessage,
} from '../services/agent-team-dispatch.js'

const opsSchema = z
  .object({
    action: z.enum([
      'list',
      'create',
      'get',
      'add_member',
      'remove_member',
      'dissolve',
      'list_inbox',
      'send_message',
      'discuss',
      'mark_inbox_read',
      'handoff',
    ]),
    teamId: z.uuid().optional(),
    name: z.string().min(1).max(128).optional(),
    memberKind: z.enum(['agent', 'human']).optional(),
    memberId: z.string().min(1).max(128).optional(),
    role: z.enum(['lead', 'member']).optional(),
    includeDissolved: z.boolean().optional(),
    limit: z.number().int().min(1).max(50).optional(),
    /** 收件箱的收/发双方；省略 to 时 list_inbox 返回全团队流水。 */
    toMemberKind: z.enum(['agent', 'human']).optional(),
    toMemberId: z.string().min(1).max(128).optional(),
    fromMemberKind: z.enum(['agent', 'human']).optional(),
    fromMemberId: z.string().min(1).max(128).optional(),
    text: z.string().min(1).max(4000).optional(),
    /** send_message 后是否让收件智能体立刻执行（2026-12-08）。缺省只投递。 */
    dispatch: z.boolean().optional(),
    /** discuss 的研讨轮数，缺省 2，夹在 1..2。 */
    rounds: z.number().int().min(1).max(2).optional(),
    entryId: z.uuid().optional(),
    artifactPath: z.string().min(1).max(1024).optional(),
    sha256: z
      .string()
      .regex(/^[a-fA-F0-9]{64}$/, 'sha256 必须是 64 位十六进制')
      .optional(),
    idempotencyKey: z.string().min(1).max(128).optional(),
    /** 解散两段式：不带 confirm 只回预检摘要。 */
    confirm: z.boolean().optional(),
  })
  .strict()

function requireField<T>(value: T | undefined | null, name: string): T {
  if (value === undefined || value === null || value === '') {
    throw new AgentTeamError(400, 'TEAM_ACTION_INVALID', `action 缺少字段 ${name}`)
  }
  return value
}

/** 对话面只暴露人能读懂的字段；内部字段（行 id、leftAt 等）不往模型上下文里塞。 */
function presentTeam(teamView: TeamView) {
  const activeMembers = teamView.members.filter((member) => !member.leftAt)
  return {
    team: {
      id: teamView.team.id,
      name: teamView.team.name,
      status: teamView.team.status,
      ownerId: teamView.team.ownerId,
      createdAt: teamView.team.createdAt,
      dissolvedAt: teamView.team.dissolvedAt,
    },
    memberCount: activeMembers.length,
    members: activeMembers.map((member) => ({
      memberKind: member.memberKind,
      memberId: member.memberId,
      role: member.role,
      joinedAt: member.joinedAt,
    })),
  }
}

function presentMember(member: {
  memberKind: string
  memberId: string
  role: string
  joinedAt: Date
}) {
  return {
    memberKind: member.memberKind,
    memberId: member.memberId,
    role: member.role,
    joinedAt: member.joinedAt,
  }
}

/**
 * 收件箱条目 → 对话面形状。只带模型判断需要的东西：
 * 谁给谁、什么类型、文本或产物路径、是否已读、什么时候发的。
 * 不把 payload 原样倒出来（handoff 的 sha256 对模型是噪声）。
 */
function presentInboxEntry(entry: AgentTeamInboxEntry) {
  const payload = (entry.payload ?? {}) as Record<string, unknown>
  return {
    id: entry.id,
    kind: entry.kind,
    fromMemberKind: entry.fromMemberKind,
    fromMemberId: entry.fromMemberId,
    toMemberKind: entry.toMemberKind,
    toMemberId: entry.toMemberId,
    ...(typeof payload.text === 'string' ? { text: payload.text } : {}),
    ...(typeof payload.artifactPath === 'string' ? { artifactPath: payload.artifactPath } : {}),
    ...(typeof payload.sizeBytes === 'number' ? { sizeBytes: payload.sizeBytes } : {}),
    read: entry.readAt !== null,
    createdAt: entry.createdAt,
    readAt: entry.readAt,
  }
}

export async function agentTeamsInternalRoutes(server: FastifyInstance): Promise<void> {
  server.addHook('preHandler', async (request, reply) => {
    const ok = await checkInternalServiceToken(request, reply, { scope: 'agent-teams' })
    if (!ok) return reply
  })

  server.post('/ops', async (request, reply) => {
    const body = parseOrThrow(opsSchema, request.body)
    const userId = request.userId
    if (!userId) {
      return reply.status(401).send(error(401, '请先登录'))
    }

    try {
      if (body.action === 'list') {
        const items = await agentTeamService.listTeams(userId, {
          includeDissolved: body.includeDissolved === true,
          limit: body.limit,
        })
        return reply.send(
          success({
            action: 'list',
            result: {
              total: items.length,
              items: items.map((row) => ({
                id: row.team.id,
                name: row.team.name,
                status: row.team.status,
                ownerId: row.team.ownerId,
                memberCount: row.memberCount,
                createdAt: row.team.createdAt,
                dissolvedAt: row.team.dissolvedAt,
              })),
            },
          }),
        )
      }

      if (body.action === 'create') {
        const name = requireField(body.name, 'name')
        const created = await agentTeamService.createTeam(userId, name)
        return reply.send(success({ action: 'create', result: presentTeam(created) }))
      }

      if (body.action === 'get') {
        const teamId = requireField(body.teamId, 'teamId')
        const team = await agentTeamService.getTeam(userId, teamId)
        return reply.send(success({ action: 'get', result: presentTeam(team) }))
      }

      if (body.action === 'add_member' || body.action === 'remove_member') {
        const teamId = requireField(body.teamId, 'teamId')
        const memberKind = requireField(body.memberKind, 'memberKind')
        const memberId = requireField(body.memberId, 'memberId')
        if (body.action === 'add_member') {
          const member = await agentTeamService.addMember(userId, teamId, {
            memberKind,
            memberId,
            role: body.role ?? 'member',
          })
          return reply.send(success({ action: 'add_member', result: presentMember(member) }))
        }
        const member = await agentTeamService.removeMember(userId, teamId, {
          memberKind,
          memberId,
        })
        return reply.send(success({ action: 'remove_member', result: presentMember(member) }))
      }

      if (body.action === 'list_inbox') {
        const teamId = requireField(body.teamId, 'teamId')
        const to =
          body.toMemberKind && body.toMemberId
            ? { memberKind: body.toMemberKind, memberId: body.toMemberId }
            : undefined
        const entries = await agentTeamService.listInbox(userId, teamId, to)
        return reply.send(
          success({
            action: 'list_inbox',
            result: { total: entries.length, entries: entries.map(presentInboxEntry) },
          }),
        )
      }

      if (body.action === 'send_message') {
        const teamId = requireField(body.teamId, 'teamId')
        const toMemberKind = requireField(body.toMemberKind, 'toMemberKind')
        const toMemberId = requireField(body.toMemberId, 'toMemberId')
        const text = requireField(body.text, 'text')
        const sent = await agentTeamService.sendInbox(userId, teamId, {
          // sendInbox 只认当前登录成员为发件人，fromMember 传当前人不影响判定。
          fromMember: { memberKind: 'human', memberId: userId },
          toMember: { memberKind: toMemberKind, memberId: toMemberId },
          kind: 'message',
          payload: { text },
          idempotencyKey: body.idempotencyKey ?? `tool_${randomUUID()}`,
        })
        const entry = presentInboxEntry(sent.entry)

        // 派单三前置与公共路由同源:智能体收件人、非幂等重放、正文非空。跳过原因逐条明说。
        if (!body.dispatch) {
          return reply.send(
            success({ action: 'send_message', result: { duplicated: sent.duplicated, entry } }),
          )
        }
        const skipReason =
          toMemberKind !== 'agent'
            ? '收件人不是智能体，消息只投递'
            : sent.duplicated
              ? '同一条消息已派过，不重复执行'
              : !text.trim()
                ? '消息正文为空，没有可执行内容'
                : null
        if (skipReason) {
          return reply.send(
            success({
              action: 'send_message',
              result: {
                duplicated: sent.duplicated,
                entry,
                dispatch: { state: 'skipped', reason: skipReason },
              },
            }),
          )
        }
        const outcome = await dispatchTeamMessage({
          request,
          actorUserId: userId,
          teamId,
          agentId: toMemberId,
          text,
          sourceEntryId: sent.entry.id,
        })
        return reply.send(
          success({
            action: 'send_message',
            result: { duplicated: sent.duplicated, entry, dispatch: outcome },
          }),
        )
      }

      if (body.action === 'discuss') {
        const teamId = requireField(body.teamId, 'teamId')
        const text = requireField(body.text, 'text').trim()
        if (!text) {
          throw new AgentTeamError(400, 'TEAM_ACTION_INVALID', 'action 缺少字段 text')
        }
        const view = await agentTeamService.getTeam(userId, teamId)
        const agentIds = view.members
          .filter((member) => !member.leftAt && member.memberKind === 'agent')
          .map((member) => member.memberId)
        const rounds = body.rounds ?? DISCUSSION_ROUNDS
        if (agentIds.length < 2) {
          return reply.send(
            success({
              action: 'discuss',
              result: {
                discussion: {
                  state: 'skipped',
                  reason:
                    agentIds.length === 0
                      ? '团队里还没有智能体，先把员工拉进来再开全队研讨。'
                      : '团队里只有 1 个智能体，直接用 send_message 并带 dispatch=true 派单给它就行。',
                  agents: agentIds.length,
                  rounds: 0,
                },
              },
            }),
          )
        }
        const sourceKey = body.idempotencyKey
          ? `discuss:${body.idempotencyKey}`
          : `discuss_${randomUUID()}`
        const sent = await agentTeamService.sendInbox(userId, teamId, {
          fromMember: { memberKind: 'human', memberId: userId },
          toMember: { memberKind: 'human', memberId: userId },
          kind: 'message',
          payload: { text, scope: 'team-discussion' },
          idempotencyKey: sourceKey,
        })
        if (sent.duplicated) {
          return reply.send(
            success({
              action: 'discuss',
              result: {
                duplicated: true,
                entry: presentInboxEntry(sent.entry),
                discussion: {
                  state: 'skipped',
                  reason: '这次全队研讨已经开过，不重复执行。',
                  agents: agentIds.length,
                  rounds: 0,
                },
              },
            }),
          )
        }
        try {
          await agentTeamService.markInboxRead(userId, teamId, sent.entry.id)
        } catch {
          // 标已读只是卫生动作，失败不影响研讨启动。
        }
        void dispatchTeamDiscussion({
          request: null,
          authHeader: request.headers.authorization,
          actorUserId: userId,
          teamId,
          agentIds,
          text,
          sourceEntryId: sent.entry.id,
          rounds,
        }).catch((err: unknown) => {
          request.log.error({ err, teamId }, '总管发起的全队研讨后台执行异常')
        })
        return reply.send(
          success({
            action: 'discuss',
            result: {
              duplicated: false,
              entry: presentInboxEntry(sent.entry),
              discussion: { state: 'pending', agents: agentIds.length, rounds },
            },
          }),
        )
      }

      if (body.action === 'mark_inbox_read') {
        const teamId = requireField(body.teamId, 'teamId')
        const entryId = requireField(body.entryId, 'entryId')
        const entry = await agentTeamService.markInboxRead(userId, teamId, entryId)
        return reply.send(
          success({ action: 'mark_inbox_read', result: { entry: presentInboxEntry(entry) } }),
        )
      }

      if (body.action === 'handoff') {
        const teamId = requireField(body.teamId, 'teamId')
        const toMemberKind = requireField(body.toMemberKind, 'toMemberKind')
        const toMemberId = requireField(body.toMemberId, 'toMemberId')
        const artifactPath = requireField(body.artifactPath, 'artifactPath')
        const sha256 = requireField(body.sha256, 'sha256')
        const sent = await agentTeamService.handoff(userId, teamId, {
          artifactPath,
          sha256,
          fromMember: {
            memberKind: body.fromMemberKind ?? 'human',
            // 省略发件人时就是当前登录本人，不默认冒用某个 agent。
            memberId: body.fromMemberId ?? userId,
          },
          toMember: { memberKind: toMemberKind, memberId: toMemberId },
          idempotencyKey: body.idempotencyKey ?? `handoff_${randomUUID()}`,
        })
        return reply.send(
          success({
            action: 'handoff',
            result: { duplicated: sent.duplicated, entry: presentInboxEntry(sent.entry) },
          }),
        )
      }

      const teamId = requireField(body.teamId, 'teamId')
      const current = await agentTeamService.getTeam(userId, teamId)
      if (body.confirm !== true) {
        const preview = presentTeam(current)
        return reply.send(
          success({
            action: 'dissolve',
            result: {
              confirmRequired: true,
              team: preview.team,
              memberCount: preview.memberCount,
              summary: `将解散「${preview.team.name}」，${preview.memberCount} 名成员的协作关系会结束。把这段摘要给用户看并得到明确同意后，再带 confirm=true 调一次。`,
            },
          }),
        )
      }
      const dissolved = await agentTeamService.dissolveTeam(userId, teamId)
      return reply.send(
        success({
          action: 'dissolve',
          result: {
            dissolved: true,
            team: {
              id: dissolved.id,
              name: dissolved.name,
              status: dissolved.status,
              dissolvedAt: dissolved.dissolvedAt,
            },
          },
        }),
      )
    } catch (e) {
      if (e instanceof AgentTeamError) {
        return reply.status(e.statusCode).send(error(e.statusCode, e.message, e.code))
      }
      throw e
    }
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
