// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 总管智能体 · 工作台智能体内部操作面（2026-12-06 新增）。
 *
 * 给 ai-service 的 `workspace_agents` 工具用：让总管对话能列出现有工作台智能体、
 * 新建一个草稿。删除与上架涉及市场可见性和审核，不在本面暴露 —— 那些动作仍回
 * 工作台自己的页面做。只认内部服务票（scope = workspace-agents）。
 */
import type { FastifyInstance } from 'fastify'
import { z } from 'zod'

import { checkInternalServiceToken } from '../plugins/internal-service-token.js'
import { createAgent, findAgentsList } from '../db/agents-queries.js'
import { error, parseOrThrow, success } from '../utils/response.js'

const opsSchema = z.object({
  action: z.enum(['list', 'create']),
  limit: z.number().int().min(1).max(100).default(20),
  page: z.number().int().min(1).default(1),
  keyword: z.string().max(80).optional(),
  status: z.string().max(32).optional(),
  name: z.string().min(1).max(100).optional(),
  description: z.string().max(2000).optional(),
  agentPrompt: z.string().max(8000).optional(),
  agentModel: z.string().max(100).optional(),
})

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

    if (body.action === 'list') {
      const result = await findAgentsList({
        userId,
        page: body.page,
        pageSize: body.limit,
        keyword: body.keyword,
        status: body.status,
      })
      return reply.send(
        success({
          action: 'list',
          result: {
            total: result.total,
            page: result.page,
            pageSize: result.pageSize,
            items: result.list.map((agent) => ({
              id: agent.agentId,
              name: agent.name,
              description: agent.description,
              status: agent.status,
              updatedAt: agent.updatedAt,
            })),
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
    return reply.status(201).send(
      success({
        action: 'create',
        result: {
          id: created.agentId,
          name: created.name,
          description: created.description,
          status: created.status,
        },
      }),
    )
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
