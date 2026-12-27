// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 总管智能体 · 工作台智能体内部操作面（2026-12-06 新增）。
 *
 * 给 ai-service 的 `workspace_agents` 工具用：让总管对话能列出现有工作台智能体、
 * 新建一个草稿、并把某个智能体**接进派单面**（建一条 agent_definitions，
 * scope=personal、marketAgentId 指向 agents 行 —— 这是总管 dispatch 解析的唯一种类）。
 *
 * 删除与上架仍不在这里暴露：涉及市场可见性和定价，回工作台页面由作者确认。
 * 只认内部服务票（scope = workspace-agents）。
 */
import type { FastifyInstance } from 'fastify'
import { z } from 'zod'
import { and, eq, inArray, ne } from 'drizzle-orm'
import { agentDefinitions, agentSettlements } from '@ihui/database'

import { checkInternalServiceToken } from '../plugins/internal-service-token.js'
import {
  createAgent,
  deleteAgent,
  disableLinkedDefinitions,
  findAgentById,
  findAgentsList,
  updateAgent,
} from '../db/agents-queries.js'
import { db } from '../db/index.js'
import { updateAgentDefinition } from '../services/agent-registry-service.js'
import {
  findLinkedDefinition,
  linkWorkspaceAgent,
  LinkError,
} from '../services/workspace-agent-link-service.js'
import { broadcastAgentRegistryChange } from '../services/agent-registry-invalidation.js'
import { AppError } from '../errors/AppError.js'
import { error, parseOrThrow, success } from '../utils/response.js'

const opsSchema = z.object({
  action: z.enum(['list', 'create', 'update', 'link', 'delete']),
  limit: z.number().int().min(1).max(100).default(20),
  page: z.number().int().min(1).default(1),
  keyword: z.string().max(80).optional(),
  status: z.string().max(32).optional(),
  name: z.string().min(1).max(100).optional(),
  description: z.string().max(2000).optional(),
  agentPrompt: z.string().max(8000).optional(),
  agentModel: z.string().max(100).optional(),
  id: z.string().uuid().optional(),
  /** 删除必须显式二次确认：不带 confirm 只回预检摘要，一行都不删。 */
  confirm: z.boolean().optional(),
})

interface RegistryActor {
  userId: string
  roleId: number
}

export async function workspaceAgentsInternalRoutes(server: FastifyInstance): Promise<void> {
  server.addHook('preHandler', async (request, reply) => {
    const ok = await checkInternalServiceToken(request, reply, { scope: 'workspace-agents' })
    if (!ok) return
  })

  server.post('/ops', async (request, reply) => {
    const body = parseOrThrow(opsSchema, request.body)
    const userId = request.userId
    if (!userId) {
      return reply.status(401).send(error(401, '请先登录'))
    }
    const actor: RegistryActor = { userId, roleId: request.internalUserRoleId ?? 0 }

    if (body.action === 'list') {
      const result = await findAgentsList({
        userId,
        page: body.page,
        pageSize: body.limit,
        keyword: body.keyword,
        status: body.status,
        excludeDeleted: body.status !== 'deleted',
      })
      const ids = result.list.map((agent) => agent.agentId)
      const defs = ids.length
        ? await db
            .select({
              id: agentDefinitions.id,
              name: agentDefinitions.name,
              isDispatchable: agentDefinitions.isDispatchable,
              marketAgentId: agentDefinitions.marketAgentId,
            })
            .from(agentDefinitions)
            .where(
              and(
                inArray(agentDefinitions.marketAgentId, ids),
                eq(agentDefinitions.ownerUserId, userId),
                ne(agentDefinitions.status, 'deleted'),
              ),
            )
        : []
      const defByAgent = new Map(defs.map((row) => [String(row.marketAgentId), row]))
      return reply.send(
        success({
          action: 'list',
          result: {
            total: result.total,
            page: result.page,
            pageSize: result.pageSize,
            items: result.list.map((agent) => {
              const linked = defByAgent.get(agent.agentId)
              return {
                id: agent.agentId,
                name: agent.name,
                description: agent.description,
                status: agent.status,
                updatedAt: agent.updatedAt,
                dispatchable: Boolean(linked?.isDispatchable),
                definitionName: linked?.name ?? null,
                // 2026-12-27：把派单定义的 UUID 一并回给总管，模型想用
                // agent_registry.inspect 看详情时可直接传这个 id，不必先猜再报错。
                definitionId: linked?.id ?? null,
              }
            }),
          },
        }),
      )
    }

    if (body.action === 'link') {
      if (!body.id) return reply.status(400).send(error(400, 'link 需要 id'))
      try {
        const linked = await linkWorkspaceAgent(actor, body.id)
        return reply.send(success({ action: 'link', result: linked }))
      } catch (err) {
        if (err instanceof LinkError) {
          return reply.status(err.statusCode).send(error(err.statusCode, err.message))
        }
        if (err instanceof AppError) {
          return reply.status(err.statusCode).send(error(err.statusCode, err.message))
        }
        throw err
      }
    }

    // 改本体（2026-12-11）：名称/描述/提示词/模型。若它已接进派单面，
    // 同一笔把定义的 systemPrompt/model 同步过去 —— 否则对话里改完提示词，
    // 派活仍然按旧快照执行，用户会以为没生效。定义同步失败不影响本体已改的事实，
    // 回执里如实标 definition.ok=false，由总管转述。
    if (body.action === 'update') {
      if (!body.id) return reply.status(400).send(error(400, 'update 需要 id'))
      const agent = await findAgentById(body.id)
      if (!agent || agent.userId !== userId) {
        return reply.status(404).send(error(404, '智能体不存在或不属于你'))
      }
      const patch: {
        name?: string
        description?: string | null
        agentPrompt?: string | null
        agentModel?: string | null
      } = {}
      if (body.name !== undefined) patch.name = body.name
      if (body.description !== undefined) patch.description = body.description
      if (body.agentPrompt !== undefined) patch.agentPrompt = body.agentPrompt
      if (body.agentModel !== undefined) patch.agentModel = body.agentModel
      if (Object.keys(patch).length === 0) {
        return reply
          .status(400)
          .send(error(400, '没有要改的字段（name/description/agentPrompt/agentModel）'))
      }
      const updated = await updateAgent(body.id, patch, userId)
      if (!updated) return reply.status(404).send(error(404, '智能体不存在或不属于你'))

      let definition: { definitionName: string; ok: boolean; error?: string } | null = null
      const linked = await findLinkedDefinition(userId, body.id)
      if (linked) {
        try {
          const versionRows = await db
            .select({ version: agentDefinitions.version })
            .from(agentDefinitions)
            .where(eq(agentDefinitions.id, linked.id))
            .limit(1)
          const currentVersion = versionRows[0]?.version
          if (currentVersion === undefined) throw new Error('定义版本读不到')
          await updateAgentDefinition(actor, linked.id, {
            ifVersion: currentVersion,
            ...(body.agentPrompt !== undefined ? { systemPrompt: body.agentPrompt ?? '' } : {}),
            ...(body.agentModel !== undefined ? { model: body.agentModel } : {}),
            ...(body.name !== undefined ? { displayName: body.name } : {}),
            ...(body.description !== undefined ? { description: body.description ?? '' } : {}),
            changeSummary: '总管对话里更新工作台智能体',
          })
          definition = { definitionName: linked.name, ok: true }
        } catch (err) {
          definition = {
            definitionName: linked.name,
            ok: false,
            error: err instanceof AppError ? err.message : '派单定义同步失败',
          }
        }
        // 无论同步成败都广播一次：让 ai-service 立即重拉快照，不等 60s TTL。
        await broadcastAgentRegistryChange({
          version: Date.now(),
          ids: [linked.id],
          action: 'agent-definitions-updated',
        })
      }

      return reply.send(
        success({
          action: 'update',
          result: {
            id: updated.agentId,
            name: updated.name,
            description: updated.description,
            status: updated.status,
            updatedAt: updated.updatedAt,
            definition,
          },
        }),
      )
    }

    // 删除：两段式。不带 confirm 只回预检摘要（名字/状态/是否已接调度/有无结算），
    // 一行都不动；带 confirm=true 才物理删。结算记录在的一律拒删——钱的事不能靠对话。
    if (body.action === 'delete') {
      if (!body.id) return reply.status(400).send(error(400, 'delete 需要 id'))
      const agent = await findAgentById(body.id)
      if (!agent || agent.userId !== userId) {
        return reply.status(404).send(error(404, '智能体不存在或不属于你'))
      }
      const settlementRows = await db
        .select({ agentId: agentSettlements.agentId })
        .from(agentSettlements)
        .where(eq(agentSettlements.agentId, body.id))
        .limit(1)
      const linkedDef = await findLinkedDefinition(userId, body.id)
      const hasSettlements = settlementRows.length > 0

      if (!body.confirm) {
        return reply.send(
          success({
            action: 'delete',
            result: {
              needsConfirm: true,
              id: agent.agentId,
              name: agent.name,
              status: agent.status,
              linkedDefinitionName: linkedDef?.name ?? null,
              hasSettlements,
              message: hasSettlements
                ? `「${agent.name}」有结算记录，删除会被拒绝；请在工作台处理或联系管理员。`
                : `即将删除「${agent.name}」。分类归档与任务记录一并清理，已接的调度定义会一并停用（总管不会再找到它派活）。确认删除请再调一次并带 confirm=true。`,
            },
          }),
        )
      }

      if (hasSettlements) {
        return reply.status(409).send(error(409, '该智能体有结算记录，不能删除；请在工作台处理'))
      }

      // 先停用挂在它上面的定义（删完外键就解链找不到了），再删行。
      const disabledDefinitionIds = await disableLinkedDefinitions(body.id)
      if (disabledDefinitionIds.length > 0) {
        // 立即广播失效，别让 ai-service 的 60s TTL 决定"删完还能不能派活"。
        await broadcastAgentRegistryChange({
          version: Date.now(),
          ids: disabledDefinitionIds,
          action: 'agent-definitions-disabled',
        })
      }
      const deleted = await deleteAgent(body.id, userId)
      if (!deleted) {
        return reply.status(404).send(error(404, '智能体不存在或不属于你'))
      }
      return reply.send(
        success({
          action: 'delete',
          result: {
            deleted: true,
            id: deleted.agentId,
            name: deleted.name,
            unlinkedDefinition: linkedDef?.name ?? null,
            disabledDefinitions: disabledDefinitionIds.length,
          },
        }),
      )
    }

    if (!body.name) {
      return reply.status(400).send(error(400, 'name 必填'))
    }
    const created = await createAgent({
      name: body.name,
      description: body.description ?? null,
      userId,
      // 新建一律落草稿：上架要作者自己在工作台确认可见范围与定价。
      status: 'draft',
      agentPrompt: body.agentPrompt ?? null,
      agentModel: body.agentModel ?? null,
    })
    if (!created) {
      return reply.status(500).send(error(500, '创建失败'))
    }
    // 建完立刻接进派单面：总管对话里说“建个写作助手”之后马上就能派活；
    // 定义建不出来（名称撞车等）不让整笔创建失败，回 definition=null 由调用方提示。
    let linked: Awaited<ReturnType<typeof linkWorkspaceAgent>> | null = null
    try {
      linked = await linkWorkspaceAgent(actor, created.agentId)
    } catch {
      linked = null
    }
    return reply.status(201).send(
      success({
        action: 'create',
        result: {
          id: created.agentId,
          name: created.name,
          description: created.description,
          status: created.status,
          definition: linked,
        },
      }),
    )
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
