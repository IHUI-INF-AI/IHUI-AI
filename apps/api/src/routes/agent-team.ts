// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { requireRouteAuth as requireAuth } from '../plugins/require-route-auth.js'
import type { FastifyPluginAsync, FastifyReply } from 'fastify'
import { z } from 'zod'
import { success } from '../utils/response.js'
import {
  AGENT_TEAM_INBOX_BATCH_MAX,
  AgentTeamError,
  agentTeamService,
  type AgentTeamService,
} from '../services/agent-team-service.js'
import {
  DISCUSSION_ROUNDS,
  dispatchTeamDiscussion,
  dispatchTeamMessage,
} from '../services/agent-team-dispatch.js'
import { getAgentMessageProducerRuntime } from '../services/agent-message-fabric-runtime.js'
import {
  agentTeamObservabilityService,
  AGENT_TEAM_OBSERVABILITY_WINDOW_SEC_MAX,
  AGENT_TEAM_OBSERVABILITY_WINDOW_SEC_DEFAULT,
} from '../services/agent-team-observability-service.js'

const memberRefSchema = z.object({
  memberKind: z.enum(['agent', 'human']),
  memberId: z.string().min(1).max(128),
})

const createTeamBody = z.object({
  name: z.string().min(1).max(128),
  /** AT6-P2-01 团队树：给了就建成该团队的子团队（调用者须是父团队 lead） */
  parentTeamId: z.uuid().optional(),
})

const addMemberBody = memberRefSchema.extend({
  role: z.enum(['lead', 'member']).default('member'),
})

const sendInboxBody = z.object({
  fromMember: memberRefSchema,
  toMember: memberRefSchema,
  kind: z.enum(['message', 'system']),
  payload: z.record(z.string(), z.unknown()).default({}),
  idempotencyKey: z.string().min(1).max(128),
  /**
   * 让收件智能体立刻执行这条消息（2026-12-08）。缺省 false = 只投递不执行。
   * 收件人不是智能体时不执行，响应里明说原因，不假装派过。
   */
  dispatch: z.boolean().default(false),
})

const handoffBody = z.object({
  artifactPath: z.string().trim().min(1).max(1024),
  /** UI 看不到服务器本机文件时省略，由服务端对同一文件现算摘要并写回回执。 */
  sha256: z
    .string()
    .regex(/^[a-fA-F0-9]{64}$/, 'sha256 必须是 64 位十六进制')
    .optional(),
  /** 省略时默认当前登录人；显式指定时才允许代交，且必须是团队在册成员。 */
  fromMember: memberRefSchema.optional(),
  toMember: memberRefSchema,
  idempotencyKey: z.string().min(1).max(128),
})

/**
 * 收件箱批量投递（AT6-P1-04）：一次 1..500 条，每条自带幂等键。
 * 发送人恒为当前登录成员（不收 fromMember，杜绝冒名）；不触发智能体执行（派单走单条接口）。
 */
const inboxBatchItemSchema = z.object({
  toMember: memberRefSchema,
  kind: z.enum(['message', 'system']).default('message'),
  payload: z.record(z.string(), z.unknown()).default({}),
  idempotencyKey: z.string().min(1).max(128),
})
const sendInboxBatchBody = z.object({
  items: z.array(inboxBatchItemSchema).min(1).max(AGENT_TEAM_INBOX_BATCH_MAX),
})

/** 全队两轮研讨：任务原文给全队，第 1 轮各自产出、汇总后第 2 轮接力。 */
const discussBody = z.object({
  text: z.string().trim().min(1).max(4000),
  idempotencyKey: z.string().min(1).max(128),
})

/** AT6-P2-01 全树广播：仅本团队 lead 可发，正文与幂等键口径同服务层。 */
const broadcastTreeBody = z.object({
  text: z.string().trim().min(1).max(4000),
  idempotencyKey: z.string().trim().min(1).max(128),
})

const idParam = z.object({ id: z.uuid() })
const memberParam = z.object({
  id: z.uuid(),
  memberKind: z.enum(['agent', 'human']),
  memberId: z.string().min(1).max(128),
})
const inboxEntryParam = z.object({ id: z.uuid(), entryId: z.uuid() })

/**
 * 多 Agent 协作 API(2026-11-04 立)。最终路径 = /api/agent-teams/*。
 *
 * 错误码语义:
 * - 400:参数非法 / handoff 走错端点
 * - 403:非 lead 管理团队(NOT_TEAM_LEAD)、转交对象非本团队成员(NOT_TEAM_MEMBER)、产物越界
 * - 404:团队不存在或跨租户不可见(统一 404,不泄露存在性)
 * - 409:成员已属其他 active 团队、最后一名 lead、sha256 不一致、幂等键已存在(返回 duplicate)
 */
export const agentTeamRoutes: FastifyPluginAsync = async (server) => {
  const service: AgentTeamService = agentTeamService

  /** AgentTeamError 的唯一下行口径:details 原样带回,拒绝原因可被调用方逐字段读取 */
  const fail = (reply: FastifyReply, e: unknown): FastifyReply => {
    if (e instanceof AgentTeamError) {
      // AT6-P1-05:限流/背压 429 同时写标准 Retry-After 头(秒,向上取整),调用方可直接照做
      const retryAfterMs = e.details?.retryAfterMs
      if (e.statusCode === 429 && typeof retryAfterMs === 'number' && retryAfterMs > 0) {
        reply.header('Retry-After', String(Math.max(1, Math.ceil(retryAfterMs / 1000))))
      }
      return reply.status(e.statusCode).send({
        code: e.statusCode,
        message: e.message,
        errorCode: e.code,
        details: e.details,
      })
    }
    throw e
  }

  /**
   * 我参与的团队列表（2026-12-08 补）。
   *
   * 此前这条读路由根本不存在：Web 面板的 `listAgentTeams()` 打 `GET /api/agent-teams` 得 404，
   * 空列表实为"读失败"，而总管工具 `agent_teams(action='list')` 指向的 service 方法也不存在（500）。
   * 现在两处读面共用 `service.listTeams`：只列本人以人类成员身份参与的团队。
   */
  server.get('/agent-teams', async (request, reply) => {
    await requireAuth(request, reply)
    if (!request.userId) return
    try {
      const query = z
        .object({
          includeDissolved: z.enum(['0', '1', 'true', 'false']).optional(),
          limit: z.coerce.number().int().min(1).max(50).optional(),
        })
        .parse(request.query)
      const items = await service.listTeams(request.userId, {
        includeDissolved: query.includeDissolved === '1' || query.includeDissolved === 'true',
        ...(query.limit ? { limit: query.limit } : {}),
      })
      return reply.send(success({ items }))
    } catch (e) {
      return fail(reply, e)
    }
  })

  /**
   * AT6-P2-04 观测看板：在线席位 / 消息吞吐 / p50-p95-p99 延迟 / 积压 / 死信。
   * 登录后可读的平台级聚合快照；数据口径统一在 agentTeamObservabilityService。
   * 静态路径必须放在 `/agent-teams/:id` 之前，避免被参数路由吞掉。
   */
  server.get('/agent-teams/observability', async (request, reply) => {
    await requireAuth(request, reply)
    if (!request.userId) return
    try {
      const query = z
        .object({
          windowSec: z.coerce
            .number()
            .int()
            .min(1)
            .max(AGENT_TEAM_OBSERVABILITY_WINDOW_SEC_MAX)
            .optional(),
        })
        .parse(request.query)
      const runtime = await getAgentMessageProducerRuntime(server)
      const streamStats = await runtime.stream.stats()
      const snapshot = await agentTeamObservabilityService.snapshot({
        ...(query.windowSec !== undefined
          ? { windowSec: query.windowSec }
          : { windowSec: AGENT_TEAM_OBSERVABILITY_WINDOW_SEC_DEFAULT }),
        streamStats,
      })
      return reply.send(success(snapshot))
    } catch (e) {
      return fail(reply, e)
    }
  })

  server.post('/agent-teams', async (request, reply) => {
    await requireAuth(request, reply)
    if (!request.userId) return
    try {
      const body = createTeamBody.parse(request.body)
      return reply.send(
        success(
          await service.createTeam(
            request.userId,
            body.name,
            body.parentTeamId ? { parentTeamId: body.parentTeamId } : {},
          ),
        ),
      )
    } catch (e) {
      return fail(reply, e)
    }
  })

  /** 分页查询参数(AT6-P1-01):limit 1..200,缺省 50;cursor 取上一页返回的 nextCursor */
  const pageQuerySchema = z.object({
    limit: z.coerce.number().int().min(1).max(200).optional(),
    cursor: z.string().min(1).max(512).optional(),
  })

  server.get('/agent-teams/:id', async (request, reply) => {
    await requireAuth(request, reply)
    if (!request.userId) return
    try {
      const { id } = idParam.parse(request.params)
      const query = pageQuerySchema.parse(request.query)
      const view = await service.getTeam(request.userId, id, {
        ...(query.limit !== undefined ? { limit: query.limit } : {}),
        ...(query.cursor !== undefined ? { cursor: query.cursor } : {}),
      })
      return reply.send(success(view))
    } catch (e) {
      return fail(reply, e)
    }
  })

  /** AT6-P2-01 团队树视图：本团队 + 直接子团队（各自在队人数）；需本团队 human 成员。 */
  server.get('/agent-teams/:id/tree', async (request, reply) => {
    await requireAuth(request, reply)
    if (!request.userId) return
    try {
      const { id } = idParam.parse(request.params)
      return reply.send(success(await service.getTeamTree(request.userId, id)))
    } catch (e) {
      return fail(reply, e)
    }
  })

  /** AT6-P2-01 全树广播：沿团队树把一条消息投到整棵子树所有在队成员收件箱；仅本团队 lead 可发。 */
  server.post('/agent-teams/:id/broadcast-tree', async (request, reply) => {
    await requireAuth(request, reply)
    if (!request.userId) return
    try {
      const { id } = idParam.parse(request.params)
      const body = broadcastTreeBody.parse(request.body)
      return reply.send(success(await service.broadcastTree(request.userId, id, body)))
    } catch (e) {
      return fail(reply, e)
    }
  })

  server.delete('/agent-teams/:id', async (request, reply) => {
    await requireAuth(request, reply)
    if (!request.userId) return
    try {
      const { id } = idParam.parse(request.params)
      return reply.send(success(await service.dissolveTeam(request.userId, id)))
    } catch (e) {
      return fail(reply, e)
    }
  })

  server.post('/agent-teams/:id/members', async (request, reply) => {
    await requireAuth(request, reply)
    if (!request.userId) return
    try {
      const { id } = idParam.parse(request.params)
      const body = addMemberBody.parse(request.body)
      return reply.send(success(await service.addMember(request.userId, id, body)))
    } catch (e) {
      return fail(reply, e)
    }
  })

  server.delete('/agent-teams/:id/members/:memberKind/:memberId', async (request, reply) => {
    await requireAuth(request, reply)
    if (!request.userId) return
    try {
      const { id, memberKind, memberId } = memberParam.parse(request.params)
      return reply.send(
        success(await service.removeMember(request.userId, id, { memberKind, memberId })),
      )
    } catch (e) {
      return fail(reply, e)
    }
  })

  server.post('/agent-teams/:id/inbox', async (request, reply) => {
    await requireAuth(request, reply)
    if (!request.userId) return
    try {
      const { id } = idParam.parse(request.params)
      const body = sendInboxBody.parse(request.body)
      const sent = await service.sendInbox(request.userId, id, body)
      if (!body.dispatch) return reply.send(success(sent))

      // 派单的三个前置:收件人是智能体、这次不是幂等重放、正文非空。任一不成立都明说,不假装执行过。
      const text = typeof body.payload.text === 'string' ? body.payload.text.trim() : ''
      if (body.toMember.memberKind !== 'agent') {
        return reply.send(
          success({
            ...sent,
            dispatch: { state: 'skipped', reason: '收件人不是智能体，消息只投递' },
          }),
        )
      }
      if (sent.duplicated) {
        return reply.send(
          success({
            ...sent,
            dispatch: { state: 'skipped', reason: '同一条消息已派过，不重复执行' },
          }),
        )
      }
      if (!text) {
        return reply.send(
          success({
            ...sent,
            dispatch: { state: 'skipped', reason: '消息正文为空，没有可执行内容' },
          }),
        )
      }

      // 派单改成后台跑（2026-12-08 真实浏览器验收后改）：一次派单要等智能体跑几十秒，
      // 压在一个 HTTP 请求里会让界面从头到尾停在"发送中"，长任务还会撞前端超时。
      // 现在立刻回 pending 让按钮复原，回复由 dispatchTeamMessage 自己写进时间线，
      // 前端按 pending 轮询取回；失败那条 system 说明同样由它写，不静默。
      // 凭据必须在这一刻抓成字符串：请求一结束、request 上的 auth 头就读不到了（实测 401）。
      const authHeader = request.headers.authorization
      void dispatchTeamMessage({
        request: null,
        authHeader,
        actorUserId: request.userId,
        teamId: id,
        agentId: body.toMember.memberId,
        text,
        sourceEntryId: sent.entry.id,
      }).catch((err: unknown) => {
        request.log.error({ err, teamId: id }, '团队派单后台执行异常')
      })
      return reply.send(success({ ...sent, dispatch: { state: 'pending' } }))
    } catch (e) {
      return fail(reply, e)
    }
  })

  /** 收件箱批量投递（AT6-P1-04）：1..500 条，每条自带幂等键，整批校验后一条多行 INSERT 落库 */
  server.post('/agent-teams/:id/inbox/batch', async (request, reply) => {
    await requireAuth(request, reply)
    if (!request.userId) return
    try {
      const { id } = idParam.parse(request.params)
      const body = sendInboxBatchBody.parse(request.body)
      return reply.send(success(await service.sendInboxBatch(request.userId, id, body.items)))
    } catch (e) {
      return fail(reply, e)
    }
  })

  server.get('/agent-teams/:id/inbox', async (request, reply) => {
    await requireAuth(request, reply)
    if (!request.userId) return
    try {
      const { id } = idParam.parse(request.params)
      const query = z
        .object({
          toMemberKind: z.enum(['agent', 'human']).optional(),
          toMemberId: z.string().min(1).max(128).optional(),
          limit: z.coerce.number().int().min(1).max(200).optional(),
          cursor: z.string().min(1).max(512).optional(),
        })
        .refine((q) => (q.toMemberKind === undefined) === (q.toMemberId === undefined), {
          message: 'toMemberKind 与 toMemberId 必须同时提供',
        })
        .parse(request.query)
      const to =
        query.toMemberKind && query.toMemberId
          ? { memberKind: query.toMemberKind, memberId: query.toMemberId }
          : undefined
      // AT6-P1-01:收件箱改为游标分页(默认 50、上限 200),返回 nextCursor 供翻页
      const page = await service.listInboxPage(request.userId, id, to, {
        ...(query.limit !== undefined ? { limit: query.limit } : {}),
        ...(query.cursor !== undefined ? { cursor: query.cursor } : {}),
      })
      return reply.send(success({ entries: page.items, nextCursor: page.nextCursor }))
    } catch (e) {
      return fail(reply, e)
    }
  })

  server.post('/agent-teams/:id/inbox/:entryId/read', async (request, reply) => {
    await requireAuth(request, reply)
    if (!request.userId) return
    try {
      const { id, entryId } = inboxEntryParam.parse(request.params)
      return reply.send(success(await service.markInboxRead(request.userId, id, entryId)))
    } catch (e) {
      return fail(reply, e)
    }
  })

  server.post('/agent-teams/:id/inbox/read-all', async (request, reply) => {
    await requireAuth(request, reply)
    if (!request.userId) return
    try {
      const { id } = idParam.parse(request.params)
      return reply.send(success(await service.markAllInboxRead(request.userId, id)))
    } catch (e) {
      return fail(reply, e)
    }
  })

  server.post('/agent-teams/:id/discuss', async (request, reply) => {
    await requireAuth(request, reply)
    if (!request.userId) return
    try {
      const { id } = idParam.parse(request.params)
      const body = discussBody.parse(request.body)
      // AT6-P1-01:成员列表分页后,全队研讨要顺着游标翻完所有页,不能只看第一页的智能体
      const agentIds: string[] = []
      let cursor: string | undefined
      for (;;) {
        const view = await service.getTeam(request.userId, id, {
          limit: 200,
          ...(cursor ? { cursor } : {}),
        })
        for (const member of view.members) {
          if (member.memberKind === 'agent') agentIds.push(member.memberId)
        }
        const next = view.membersNextCursor
        if (!next || next === cursor) break
        cursor = next
      }
      if (agentIds.length === 0) {
        return reply.send(
          success({
            discussion: {
              state: 'skipped',
              reason: '团队里还没有智能体，先把员工拉进来再开全队研讨。',
              agents: 0,
              rounds: 0,
            },
          }),
        )
      }
      if (agentIds.length === 1) {
        return reply.send(
          success({
            discussion: {
              state: 'skipped',
              reason: '团队里只有 1 个智能体，直接在下面留言派单给它就行。',
              agents: 1,
              rounds: 0,
            },
          }),
        )
      }

      // 任务原文记在人类自己收件箱里当同一条时间线的起点：不冒充任何智能体，
      // 也不给每个智能体各发一份重复提示；马上标已读，避免自己发的任务算成自己的未读。
      const sent = await service.sendInbox(request.userId, id, {
        fromMember: { memberKind: 'human', memberId: 'self' },
        toMember: { memberKind: 'human', memberId: request.userId },
        kind: 'message',
        payload: { text: body.text, scope: 'team-discussion' },
        idempotencyKey: `discuss:${body.idempotencyKey}`,
      })
      if (sent.duplicated) {
        return reply.send(
          success({
            discussion: {
              state: 'skipped',
              reason: '这次全队研讨已经开过，不重复执行。',
              agents: agentIds.length,
              rounds: 0,
            },
          }),
        )
      }
      try {
        await service.markInboxRead(request.userId, id, sent.entry.id)
      } catch {
        // 标已读只是卫生动作，失败不影响研讨启动。
      }

      const authHeader = request.headers.authorization
      void dispatchTeamDiscussion({
        request: null,
        authHeader,
        actorUserId: request.userId,
        teamId: id,
        agentIds,
        text: body.text,
        sourceEntryId: sent.entry.id,
        rounds: DISCUSSION_ROUNDS,
      }).catch((err: unknown) => {
        request.log.error({ err, teamId: id }, '全队研讨后台执行异常')
      })
      return reply.send(
        success({
          ...sent,
          discussion: {
            state: 'pending',
            agents: agentIds.length,
            rounds: DISCUSSION_ROUNDS,
          },
        }),
      )
    } catch (e) {
      return fail(reply, e)
    }
  })

  server.post('/agent-teams/:id/handoffs', async (request, reply) => {
    await requireAuth(request, reply)
    if (!request.userId) return
    try {
      const { id } = idParam.parse(request.params)
      const body = handoffBody.parse(request.body)
      return reply.send(
        success(
          await service.handoff(request.userId, id, {
            ...body,
            fromMember: body.fromMember ?? { memberKind: 'human', memberId: request.userId },
          }),
        ),
      )
    } catch (e) {
      return fail(reply, e)
    }
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
