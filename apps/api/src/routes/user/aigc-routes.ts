// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * AIGC 任务管理 /ai/aigc/records + /ai/aigc/tasks/:taskId/cancel(5 个端点)。
 */
import type { FastifyPluginAsync, FastifyReply, FastifyRequest } from 'fastify'
import { z } from 'zod'
import { eq, sql } from 'drizzle-orm'
import { success, error } from '../../utils/response.js'
import { db } from '../../db/index.js'
import { aiAigcTasks } from '@ihui/database'
import { authenticate } from '../../plugins/auth.js'
import { updateAiAigcTaskStatus } from '../../db/ai-modules-queries.js'
import { parsePagination } from './_shared.js'

const aigcTaskCreateSchema = z.object({
  type: z.string().min(1).max(50),
  prompt: z.string().min(1).max(10000),
  model: z.string().max(100).optional(),
  params: z.record(z.string(), z.unknown()).optional(),
})

const aigcCoverSchema = z.object({
  coverUrl: z
    .string()
    .trim()
    .min(1)
    .max(2048)
    .refine((value) => /^https?:\/\//i.test(value), '封面地址必须是 http(s) URL'),
})

const aigcTaskStatusToInt: Record<'pending' | 'running' | 'succeeded' | 'failed', number> = {
  pending: 0,
  running: 1,
  succeeded: 2,
  failed: 3,
}

const aigcTaskStatusMap: Record<number, 'pending' | 'running' | 'succeeded' | 'failed'> = {
  0: 'pending',
  1: 'running',
  2: 'succeeded',
  3: 'failed',
}

function safeParseJsonSafe(text: string): unknown {
  try {
    return JSON.parse(text)
  } catch {
    return text
  }
}

/** 只允许在已经生成、且 result 为对象的任务上补封面；数组/标量结果不冒充作品。 */
function readOutputObject(text: string | null): Record<string, unknown> | null {
  if (!text) return null
  const parsed = safeParseJsonSafe(text)
  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) return null
  return parsed as Record<string, unknown>
}

function formatAigcTaskLocal(row: typeof aiAigcTasks.$inferSelect) {
  return {
    taskId: row.id,
    type: row.type,
    status: aigcTaskStatusMap[row.status] ?? 'pending',
    result: row.output ? safeParseJsonSafe(row.output) : null,
    input: row.input ? safeParseJsonSafe(row.input) : null,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.completedAt ? row.completedAt.toISOString() : row.createdAt.toISOString(),
  }
}

const taskIdParam = z.object({ taskId: z.string().uuid() })

function parseTaskIdParam(request: FastifyRequest, reply: FastifyReply) {
  const parsed = taskIdParam.safeParse(request.params)
  if (!parsed.success) {
    reply.status(400).send(error(400, '参数错误'))
    return null
  }
  return parsed.data.taskId
}

const aigcRoutes: FastifyPluginAsync = async (server) => {
  server.post('/ai/aigc/records', async (request, reply) => {
    await authenticate(request)
    const parsed = aigcTaskCreateSchema.safeParse(request.body)
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    const d = parsed.data
    const [row] = await db
      .insert(aiAigcTasks)
      .values({
        userId: request.userId!,
        type: d.type,
        status: aigcTaskStatusToInt.pending,
        input: JSON.stringify({ prompt: d.prompt, model: d.model, params: d.params ?? {} }),
      })
      .returning()
    if (!row) return reply.status(500).send(error(500, '创建 AIGC 任务失败'))
    return reply.send(success(formatAigcTaskLocal(row)))
  })

  server.get('/ai/aigc/records', async (request, reply) => {
    await authenticate(request)
    const q = parsePagination(request, reply)
    if (!q) return
    const offset = (q.page - 1) * q.pageSize
    const [rows, totalRows] = await Promise.all([
      db
        .select()
        .from(aiAigcTasks)
        .where(eq(aiAigcTasks.userId, request.userId!))
        .orderBy(sql`${aiAigcTasks.createdAt} DESC`)
        .limit(q.pageSize)
        .offset(offset),
      db
        .select({ count: sql<number>`count(*)::int` })
        .from(aiAigcTasks)
        .where(eq(aiAigcTasks.userId, request.userId!)),
    ])
    return reply.send(
      success({
        list: rows.map(formatAigcTaskLocal),
        total: Number(totalRows[0]?.count ?? 0),
        page: q.page,
        pageSize: q.pageSize,
      }),
    )
  })

  server.get('/ai/aigc/records/:taskId', async (request, reply) => {
    await authenticate(request)
    const taskId = parseTaskIdParam(request, reply)
    if (!taskId) return
    const [row] = await db.select().from(aiAigcTasks).where(eq(aiAigcTasks.id, taskId)).limit(1)
    if (!row) return reply.status(404).send(error(404, 'AIGC 任务不存在'))
    if (row.userId !== request.userId) return reply.status(403).send(error(403, '无权访问该任务'))
    return reply.send(success(formatAigcTaskLocal(row)))
  })

  // PATCH /ai/aigc/records/:taskId/cover — 给已生成的 AIGC 作品写回封面。
  // 只改 output JSON 里的 coverUrl，不伪造成功；结果不是对象或未生成时返回 409。
  server.patch('/ai/aigc/records/:taskId/cover', async (request, reply) => {
    await authenticate(request)
    const taskId = parseTaskIdParam(request, reply)
    if (!taskId) return
    const parsed = aigcCoverSchema.safeParse(request.body)
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    const [row] = await db.select().from(aiAigcTasks).where(eq(aiAigcTasks.id, taskId)).limit(1)
    if (!row) return reply.status(404).send(error(404, 'AIGC 任务不存在'))
    if (row.userId !== request.userId) return reply.status(403).send(error(403, '无权访问该任务'))
    if (row.status !== aigcTaskStatusToInt.succeeded) {
      return reply.status(409).send(error(409, '任务尚未成功生成，不能设置封面'))
    }
    const output = readOutputObject(row.output)
    if (!output) {
      return reply.status(409).send(error(409, '任务结果不是作品对象，不能设置封面'))
    }
    const [updated] = await db
      .update(aiAigcTasks)
      .set({ output: JSON.stringify({ ...output, coverUrl: parsed.data.coverUrl }) })
      .where(eq(aiAigcTasks.id, taskId))
      .returning()
    if (!updated) return reply.status(500).send(error(500, '封面保存失败'))
    return reply.send(success(formatAigcTaskLocal(updated)))
  })

  server.post('/ai/aigc/tasks/:taskId/cancel', async (request, reply) => {
    await authenticate(request)
    const taskId = parseTaskIdParam(request, reply)
    if (!taskId) return
    const task = await updateAiAigcTaskStatus(taskId, request.userId!, 3)
    if (!task) return reply.status(404).send(error(404, '任务不存在或不可取消'))
    return reply.send(success({ success: true, task }))
  })
}

export default aigcRoutes
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
