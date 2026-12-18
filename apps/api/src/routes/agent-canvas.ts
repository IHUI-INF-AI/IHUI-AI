// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * Agent Canvas 路由(整图 DAG 执行 + 多端无限画布持久化)。
 *
 * 执行面:
 *  - POST /run  提交画布 DAG,注册整图执行,返回 { runId }(即 langgraph threadId)
 *    SSE 事件流复用 GET /api/agent-langgraph/:runId/stream(agent-langgraph 路由)。
 *
 * 画布持久化面(2026-12-16 立,Web / RN 共用同一账号同一份数据):
 *  - GET    /projects        我的画布列表(按更新时间倒序)
 *  - POST   /projects        新建画布
 *  - GET    /projects/:id    读取画布(含 document 与 version)
 *  - PUT    /projects/:id    保存画布(乐观锁: baseVersion 落后返回 409)
 *  - DELETE /projects/:id    删除画布(非属主一律 404)
 */

import type { FastifyPluginAsync, FastifyReply, FastifyRequest } from 'fastify'
import { z } from 'zod'
import { and, desc, eq, sql } from 'drizzle-orm'
import { aiCanvases } from '@ihui/database'
import { normalizeCanvasDocument } from '@ihui/shared/canvas/document'
import { db } from '../db/index.js'
import { requireAuth } from '../plugins/require-permission.js'
import { success, error } from '../utils/response.js'
import { aiServiceFetch } from '../utils/ai-service-fetch.js'
import { toUserFriendlyMessage } from '@ihui/shared'

/** POST /run 请求体:对齐 web CanvasDag(宽松透传 position 等额外字段) */
const runSchema = z.object({
  dag: z.looseObject({
    version: z.number().optional(),
    nodes: z
      .array(
        z.looseObject({
          id: z.string().min(1),
          type: z.enum(['agent', 'tool', 'human-review']),
          name: z.string().optional(),
          params: z.record(z.string(), z.unknown()).optional(),
        }),
      )
      .min(1),
    edges: z
      .array(
        z.looseObject({
          id: z.string().optional(),
          source: z.string().min(1),
          target: z.string().min(1),
        }),
      )
      .optional(),
  }),
  input: z.string().optional(),
})

/** ai-service 统一响应 {code, message, data} */
interface CanvasRunResp {
  code?: number
  message?: string
  data?: { runId?: string }
}

const projectIdParamSchema = z.object({ id: z.string().uuid() })

const createProjectSchema = z.object({
  title: z.string().max(200).optional(),
  document: z.record(z.string(), z.unknown()),
})

const updateProjectSchema = z.object({
  title: z.string().max(200).optional(),
  document: z.record(z.string(), z.unknown()),
  baseVersion: z.number().int().min(1).optional(),
})

const MAX_CANVAS_DOCUMENT_BYTES = 2_000_000
const MAX_CANVASES_PER_USER = 100

interface CanvasProjectRow {
  id: string
  userId: string
  title: string
  document: unknown
  version: number
  createdAt: Date | string
  updatedAt: Date | string
}

function isoDate(value: Date | string): string {
  return value instanceof Date ? value.toISOString() : String(value)
}

function safeCanvasTitle(raw: unknown, fallback: string): string {
  const fromRaw = typeof raw === 'string' ? raw.trim().slice(0, 200) : ''
  if (fromRaw) return fromRaw
  const fromFallback = typeof fallback === 'string' ? fallback.trim().slice(0, 200) : ''
  return fromFallback || '未命名画布'
}

function toCanvasProjectRecord(row: CanvasProjectRow) {
  const document = normalizeCanvasDocument(row.document)
  return {
    ...document,
    id: row.id,
    title: row.title,
    version: row.version,
    createdAt: isoDate(row.createdAt),
    updatedAt: isoDate(row.updatedAt),
  }
}

function documentTooLarge(document: unknown): boolean {
  try {
    return Buffer.byteLength(JSON.stringify(document) ?? '', 'utf8') > MAX_CANVAS_DOCUMENT_BYTES
  } catch {
    return true
  }
}

async function requireCanvasUser(
  request: FastifyRequest,
  reply: FastifyReply,
): Promise<string | null> {
  await requireAuth(request, reply)
  if (reply.sent) return null
  const userId = request.userId
  if (!userId) {
    reply.status(401).send(error(401, '请先登录'))
    return null
  }
  return userId
}

/**
 * 画布表运行时自愈:生产库即使还没来得及跑 drizzle 迁移,首个画布请求也会幂等建表。
 * 与 drizzle/20261216230000_ai_canvases.sql 保持同一份 DDL;失败不缓存 rejected promise。
 */
let canvasSchemaPromise: Promise<void> | null = null
export async function ensureAgentCanvasSchema(): Promise<void> {
  if (!canvasSchemaPromise) {
    const created = (async () => {
      await db.execute(sql`
        CREATE TABLE IF NOT EXISTS "ai_canvases" (
          "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
          "user_id" uuid NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
          "title" varchar(200) DEFAULT '未命名画布' NOT NULL,
          "document" jsonb DEFAULT '{}'::jsonb NOT NULL,
          "version" integer DEFAULT 1 NOT NULL,
          "created_at" timestamp with time zone DEFAULT now() NOT NULL,
          "updated_at" timestamp with time zone DEFAULT now() NOT NULL
        )
      `)
      await db.execute(sql`
        CREATE INDEX IF NOT EXISTS "ai_canvases_user_updated_idx"
          ON "ai_canvases" ("user_id", "updated_at")
      `)
    })()
    canvasSchemaPromise = created.catch((err) => {
      canvasSchemaPromise = null
      throw err
    })
  }
  return canvasSchemaPromise
}

export const agentCanvasRoutes: FastifyPluginAsync = async (server) => {
  // ── 无限画布持久化:多端共享同一账号的同一份画布文档 ──

  // GET /projects — 我的画布列表(只回摘要,不回整份文档)
  server.get('/projects', async (request, reply) => {
    const userId = await requireCanvasUser(request, reply)
    if (!userId) return
    await ensureAgentCanvasSchema()
    const rows = await db
      .select({
        id: aiCanvases.id,
        title: aiCanvases.title,
        version: aiCanvases.version,
        createdAt: aiCanvases.createdAt,
        updatedAt: aiCanvases.updatedAt,
        nodeCount: sql<number>`CASE WHEN jsonb_typeof(${aiCanvases.document}->'nodes') = 'array' THEN jsonb_array_length(${aiCanvases.document}->'nodes') ELSE 0 END`.mapWith(
          Number,
        ),
        edgeCount: sql<number>`CASE WHEN jsonb_typeof(${aiCanvases.document}->'edges') = 'array' THEN jsonb_array_length(${aiCanvases.document}->'edges') ELSE 0 END`.mapWith(
          Number,
        ),
      })
      .from(aiCanvases)
      .where(eq(aiCanvases.userId, userId))
      .orderBy(desc(aiCanvases.updatedAt), desc(aiCanvases.createdAt))
    return reply.send(
      success({
        projects: rows.map((row) => ({
          id: row.id,
          title: row.title,
          nodeCount: Number(row.nodeCount ?? 0),
          edgeCount: Number(row.edgeCount ?? 0),
          version: row.version,
          createdAt: isoDate(row.createdAt),
          updatedAt: isoDate(row.updatedAt),
        })),
      }),
    )
  })

  // POST /projects — 新建画布
  server.post('/projects', async (request, reply) => {
    const userId = await requireCanvasUser(request, reply)
    if (!userId) return
    await ensureAgentCanvasSchema()
    const parsed = createProjectSchema.safeParse(request.body)
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    const [{ total } = { total: 0 }] = await db
      .select({ total: sql<number>`count(*)::int` })
      .from(aiCanvases)
      .where(eq(aiCanvases.userId, userId))
    if (Number(total) >= MAX_CANVASES_PER_USER) {
      return reply.status(400).send(error(400, `画布数量已达上限(${MAX_CANVASES_PER_USER})`))
    }
    const normalized = normalizeCanvasDocument(parsed.data.document)
    const title = safeCanvasTitle(parsed.data.title, normalized.title)
    const document = { ...normalized, title }
    if (documentTooLarge(document)) {
      return reply.status(400).send(error(400, '画布内容过大,请精简节点或素材后再保存'))
    }
    const [row] = await db
      .insert(aiCanvases)
      .values({ userId, title, document, version: 1 })
      .returning()
    if (!row) return reply.status(500).send(error(500, '创建画布失败'))
    return reply.send(success({ project: toCanvasProjectRecord(row) }))
  })

  // GET /projects/:id — 读取单个画布(非属主一律 404)
  server.get('/projects/:id', async (request, reply) => {
    const userId = await requireCanvasUser(request, reply)
    if (!userId) return
    await ensureAgentCanvasSchema()
    const params = projectIdParamSchema.safeParse(request.params)
    if (!params.success) return reply.status(400).send(error(400, 'id 非法'))
    const [row] = await db
      .select()
      .from(aiCanvases)
      .where(and(eq(aiCanvases.id, params.data.id), eq(aiCanvases.userId, userId)))
      .limit(1)
    if (!row) return reply.status(404).send(error(404, '画布不存在'))
    return reply.send(success({ project: toCanvasProjectRecord(row) }))
  })

  // PUT /projects/:id — 保存画布(乐观锁)
  server.put('/projects/:id', async (request, reply) => {
    const userId = await requireCanvasUser(request, reply)
    if (!userId) return
    await ensureAgentCanvasSchema()
    const params = projectIdParamSchema.safeParse(request.params)
    if (!params.success) return reply.status(400).send(error(400, 'id 非法'))
    const parsed = updateProjectSchema.safeParse(request.body)
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    const [existing] = await db
      .select()
      .from(aiCanvases)
      .where(and(eq(aiCanvases.id, params.data.id), eq(aiCanvases.userId, userId)))
      .limit(1)
    if (!existing) return reply.status(404).send(error(404, '画布不存在'))
    if (parsed.data.baseVersion !== undefined && existing.version !== parsed.data.baseVersion) {
      return reply.status(409).send(error(409, '画布版本冲突,请刷新后再保存'))
    }
    const normalized = normalizeCanvasDocument(parsed.data.document)
    const title = safeCanvasTitle(parsed.data.title, existing.title)
    const document = { ...normalized, title }
    if (documentTooLarge(document)) {
      return reply.status(400).send(error(400, '画布内容过大,请精简节点或素材后再保存'))
    }
    const condition =
      parsed.data.baseVersion !== undefined
        ? and(
            eq(aiCanvases.id, params.data.id),
            eq(aiCanvases.userId, userId),
            eq(aiCanvases.version, parsed.data.baseVersion),
          )
        : and(eq(aiCanvases.id, params.data.id), eq(aiCanvases.userId, userId))
    const [updated] = await db
      .update(aiCanvases)
      .set({
        title,
        document,
        version: sql`${aiCanvases.version} + 1`,
        updatedAt: new Date(),
      })
      .where(condition)
      .returning()
    if (!updated) {
      return reply.status(409).send(error(409, '画布版本冲突,请刷新后再保存'))
    }
    return reply.send(success({ project: toCanvasProjectRecord(updated) }))
  })

  // DELETE /projects/:id — 删除画布
  server.delete('/projects/:id', async (request, reply) => {
    const userId = await requireCanvasUser(request, reply)
    if (!userId) return
    await ensureAgentCanvasSchema()
    const params = projectIdParamSchema.safeParse(request.params)
    if (!params.success) return reply.status(400).send(error(400, 'id 非法'))
    const [deleted] = await db
      .delete(aiCanvases)
      .where(and(eq(aiCanvases.id, params.data.id), eq(aiCanvases.userId, userId)))
      .returning({ id: aiCanvases.id })
    if (!deleted) return reply.status(404).send(error(404, '画布不存在'))
    return reply.send(success({ deleted: true, id: deleted.id }))
  })

  // POST /run — 提交整图 DAG,注册执行并返回 runId(后续走 SSE stream)
  server.post('/run', async (request, reply) => {
    await requireAuth(request, reply)
    if (reply.sent) return
    const parsed = runSchema.safeParse(request.body)
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    try {
      const resp = await aiServiceFetch(request, '/api/langgraph/canvas/run', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          dag: parsed.data.dag,
          input: parsed.data.input,
        }),
      })
      if (!resp.ok) {
        const text = await resp.text().catch(() => '')
        // ai-service 400(DAG 校验失败)原样透传给前端,便于提示环/重复 id 等问题
        const status = resp.status === 400 ? 400 : 502
        return reply
          .status(status)
          .send(error(status, `ai-service canvas run failed: ${resp.status} ${text.slice(0, 200)}`))
      }
      const payload = (await resp.json()) as CanvasRunResp
      if (payload.code !== 0 || !payload.data?.runId) {
        return reply.status(502).send(error(502, payload.message ?? 'ai-service 响应缺少 runId'))
      }
      return reply.send(success({ runId: payload.data.runId }))
    } catch (e) {
      request.log.error({ err: e }, 'agent-canvas run failed')
      return reply.status(502).send(error(502, toUserFriendlyMessage(e)))
    }
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
