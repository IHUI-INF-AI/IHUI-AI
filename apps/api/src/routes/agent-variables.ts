// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import type { FastifyPluginAsync } from 'fastify'
import { z } from 'zod'
import { requireAdmin } from '../plugins/require-permission.js'
import { success, error } from '../utils/response.js'
import {
  findAgentVariableList,
  findAgentVariableByName,
  createAgentVariable,
  updateAgentVariable,
  deleteAgentVariable,
} from '../db/misc-queries.js'

// =============================================================================
// Zod schemas
// =============================================================================

const retrieveQuerySchema = z.object({
  variableName: z.string().min(1).max(100),
  botId: z.string().max(100).optional(),
})

const listQuerySchema = z.object({
  botId: z.string().max(100).optional(),
  search: z.string().max(200).optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
})

const createBodySchema = z.object({
  botId: z.string().min(1).max(100),
  variableName: z.string().min(1).max(100),
  variableValue: z.string().nullable().optional(),
  description: z.string().nullable().optional(),
  dataType: z.string().max(20).optional(),
})

const updateBodySchema = z.object({
  id: z.uuid({ error: '无效的 ID' }),
  variableName: z.string().min(1).max(100).optional(),
  variableValue: z.string().nullable().optional(),
  description: z.string().nullable().optional(),
  dataType: z.string().max(20).optional(),
})

const deleteBodySchema = z.object({
  id: z.uuid({ error: '无效的 ID' }),
})

// =============================================================================
// 智能体变量服务路由（挂载于 /api/agent/variables）
// =============================================================================

export const agentVariablesRoutes: FastifyPluginAsync = async (server) => {
  // F-137:变量表是平台级资产(无 user/tenant 列),整片变量管理面只允许系统管理员。
  // 此前仅 checkAuth,任意登录用户可读 variableValue / 按 uuid 覆盖或删除全局变量。
  server.addHook('preHandler', requireAdmin)

  // GET /retrieve - 查询单个变量
  server.get('/retrieve', async (request, reply) => {
    const parsed = retrieveQuerySchema.safeParse(request.query)
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    const variable = await findAgentVariableByName(parsed.data.variableName, parsed.data.botId)
    if (!variable) return reply.status(404).send(error(404, '变量不存在'))
    return reply.send(success(variable))
  })

  // GET /list - 变量列表
  server.get('/list', async (request, reply) => {
    const parsed = listQuerySchema.safeParse(request.query)
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    const { botId, search, page, pageSize } = parsed.data
    const result = await findAgentVariableList({ botId, search, page, pageSize })
    return reply.send(success(result))
  })

  // POST /update - 更新变量
  server.post('/update', async (request, reply) => {
    const parsed = updateBodySchema.safeParse(request.body)
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    const { id, variableName, variableValue, description, dataType } = parsed.data
    const variable = await updateAgentVariable(id, {
      ...(variableName !== undefined ? { variableName } : {}),
      ...(variableValue !== undefined ? { variableValue } : {}),
      ...(description !== undefined ? { description } : {}),
      ...(dataType !== undefined ? { dataType } : {}),
    })
    if (!variable) return reply.status(404).send(error(404, '变量不存在'))
    return reply.send(success(variable))
  })

  // POST /create - 创建变量
  server.post('/create', async (request, reply) => {
    const parsed = createBodySchema.safeParse(request.body)
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    const variable = await createAgentVariable(parsed.data)
    return reply.status(201).send(success(variable))
  })

  // POST /delete - 删除变量
  server.post('/delete', async (request, reply) => {
    const parsed = deleteBodySchema.safeParse(request.body)
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    await deleteAgentVariable(parsed.data.id)
    return reply.send(success({ id: parsed.data.id }))
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
