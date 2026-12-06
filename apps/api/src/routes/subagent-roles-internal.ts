// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 总管智能体 · 子智能体自定义角色内部操作面（2026-12-06 新增）。
 *
 * 给 ai-service 的 `subagent_roles` 工具用：让总管对话能列出、新建、修改、删除
 * 当前账号的自定义子智能体角色。存储沿用 `subagents-extended-routes.ts` 的同一份
 * Map 与同一套归属/唯一性判定（那边导出的 `*CustomRoleByOwner` 函数），不另造一套。
 *
 * 边界如实：这些角色只存在**当前 API 进程**，多实例不共享、重启即失。工具描述与
 * 回执都要把这句话带给用户，不得说成持久化角色库。
 *
 * 只认内部服务票（scope = subagent-roles）。
 */
import type { FastifyInstance } from 'fastify'
import { z } from 'zod'

import { checkInternalServiceToken } from '../plugins/internal-service-token.js'
import { AppError } from '../errors/AppError.js'
import { error, parseOrThrow, success } from '../utils/response.js'
import {
  createCustomRoleByOwner,
  deleteCustomRoleByOwner,
  getCustomRoleByOwner,
  listCustomRolesByOwner,
  updateCustomRoleByOwner,
} from './subagents-extended-routes.js'

const roleInputSchema = z.object({
  role: z.string().min(1).max(64),
  displayName: z.string().min(1).max(128),
  systemPrompt: z.string().min(1).max(8000),
  skills: z.array(z.string()).max(50).default([]),
  recommendedTasks: z.array(z.string()).max(50).default([]),
})

const opsSchema = z
  .object({
    action: z.enum(['list', 'create', 'update', 'delete']),
    id: z.string().min(1).max(64).optional(),
    role: z.string().min(1).max(64).optional(),
    displayName: z.string().min(1).max(128).optional(),
    systemPrompt: z.string().min(1).max(8000).optional(),
    skills: z.array(z.string()).max(50).optional(),
    recommendedTasks: z.array(z.string()).max(50).optional(),
    /** 删除两段式：不带 confirm 只回预检摘要，一条都不删。 */
    confirm: z.boolean().optional(),
  })
  .strict()

function requireField<T>(value: T | undefined | null, name: string): T {
  if (value === undefined || value === null) {
    throw new AppError(`action 缺少字段 ${name}`, 400, 'AGENT_ACTION_INVALID')
  }
  return value
}

export async function subagentRolesInternalRoutes(server: FastifyInstance): Promise<void> {
  server.addHook('preHandler', async (request, reply) => {
    const ok = await checkInternalServiceToken(request, reply, { scope: 'subagent-roles' })
    if (!ok) return reply
  })

  server.post('/ops', async (request, reply) => {
    const body = parseOrThrow(opsSchema, request.body)
    const userId = request.userId
    if (!userId) {
      return reply.status(401).send(error(401, '请先登录'))
    }

    if (body.action === 'list') {
      const roles = listCustomRolesByOwner(userId).sort((a, b) =>
        a.createdAt.localeCompare(b.createdAt),
      )
      return reply.send(
        success({
          action: 'list',
          result: {
            total: roles.length,
            items: roles.map((role) => ({
              id: role.id,
              role: role.role,
              displayName: role.displayName,
              systemPrompt: role.systemPrompt,
              skills: role.skills,
              recommendedTasks: role.recommendedTasks,
              createdAt: role.createdAt,
              updatedAt: role.updatedAt,
            })),
          },
        }),
      )
    }

    if (body.action === 'create') {
      const parsed = roleInputSchema.safeParse({
        role: body.role,
        displayName: body.displayName,
        systemPrompt: body.systemPrompt,
        skills: body.skills ?? [],
        recommendedTasks: body.recommendedTasks ?? [],
      })
      if (!parsed.success) {
        return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
      }
      const created = createCustomRoleByOwner(userId, parsed.data)
      if (!created.ok) {
        return reply.status(409).send(error(409, created.message))
      }
      return reply.status(201).send(success({ action: 'create', result: created.role }))
    }

    if (body.action === 'update') {
      const id = requireField(body.id, 'id')
      if (!getCustomRoleByOwner(userId, id)) {
        return reply.status(404).send(error(404, '角色不存在'))
      }
      const parsed = roleInputSchema.safeParse({
        role: body.role,
        displayName: body.displayName,
        systemPrompt: body.systemPrompt,
        skills: body.skills ?? [],
        recommendedTasks: body.recommendedTasks ?? [],
      })
      if (!parsed.success) {
        return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
      }
      const updated = updateCustomRoleByOwner(userId, id, parsed.data)
      if (!updated.ok) {
        const status = updated.code === 'ROLE_TAKEN' ? 409 : 404
        return reply.status(status).send(error(status, updated.message))
      }
      return reply.send(success({ action: 'update', result: updated.role }))
    }

    const id = requireField(body.id, 'id')
    const existing = getCustomRoleByOwner(userId, id)
    if (!existing) {
      return reply.status(404).send(error(404, '角色不存在'))
    }
    if (!body.confirm) {
      return reply.send(
        success({
          action: 'delete',
          result: {
            needsConfirm: true,
            id: existing.id,
            role: existing.role,
            displayName: existing.displayName,
            message: `即将删除角色「${existing.displayName}」。它只存在当前服务进程里，删除后不可恢复；确认请再调一次并带 confirm=true。`,
          },
        }),
      )
    }
    const deleted = deleteCustomRoleByOwner(userId, id)
    if (!deleted) {
      return reply.status(404).send(error(404, '角色不存在'))
    }
    return reply.send(
      success({
        action: 'delete',
        result: { deleted: true, id, role: existing.role, displayName: existing.displayName },
      }),
    )
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
