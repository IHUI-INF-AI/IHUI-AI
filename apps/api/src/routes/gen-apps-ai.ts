// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 生成式应用 AI 规划与生成：方案卡、草稿生成、任务记录。

import type { FastifyInstance } from 'fastify'
import { and, eq, sql } from 'drizzle-orm'
import { z } from 'zod'
import { genAppCollections, genAppJobs, genApps, tenantMembers, withTenant } from '@ihui/database'
import { db } from '../db/index.js'
import type { GenAppSpec } from '@ihui/shared/gen-app'
import { checkAuthOrInternalService } from '../plugins/auth.js'
import { error, parseOrThrow, success } from '../utils/response.js'
import { buildSchema } from '../utils/swagger.js'
import { planGenApp } from '../services/gen-app-planner.js'
import {
  currentUser,
  findOwnerApp,
  specOf,
  tenantOf,
  type Tx,
} from '../services/gen-app-helpers.js'
import { resolveVerifiedTenantIdForUser } from '../plugins/tenant.js'

const planBodySchema = z.object({
  prompt: z.string().trim().min(2).max(5000),
  appId: z.uuid().optional(),
})

const generateBodySchema = z.object({
  prompt: z.string().trim().min(2).max(5000),
  mode: z.enum(['replace', 'append']).default('append'),
})

const idParamSchema = z.object({ id: z.uuid({ error: '无效的应用 ID' }) })

async function syncCollections(tx: Tx, tenantId: string, appId: string, spec: GenAppSpec) {
  if (spec.collections.length === 0) return
  await tx
    .insert(genAppCollections)
    .values(
      spec.collections.map((collection) => ({
        tenantId,
        appId,
        key: collection.key,
        name: collection.name,
        description: collection.description,
        schema: collection as unknown as Record<string, unknown>,
        indexes: collection.indexes,
        version: 1,
      })),
    )
    .onConflictDoUpdate({
      target: [genAppCollections.appId, genAppCollections.key],
      set: {
        name: sql`excluded.name`,
        description: sql`excluded.description`,
        schema: sql`excluded.schema`,
        indexes: sql`excluded.indexes`,
        updatedAt: new Date(),
      },
    })
}

export async function genAppAiRoutes(server: FastifyInstance) {
  server.addHook('preHandler', async (request, reply) => {
    const ok = await checkAuthOrInternalService(request, reply)
    if (!ok) return reply
  })

  server.get(
    '/tenant',
    { schema: buildSchema({ tags: ['生成式应用'], summary: '解析当前用户的租户（AI 工具专用）' }) },
    async (request, reply) => {
      const user = currentUser(request)
      // 首选:调用方明确带上租户(AI 会话上下文/工作区当前租户)。
      // 次选:request.tenantId 头/子域;最后按 tenant_members 最早加入的归属反查。
      // 明确租户必须做成员校验:内部票可由 ai-service 代发,不能只信头。
      const rawPreferred = (request.query as Record<string, unknown> | undefined)?.tenantId
      const preferred =
        typeof rawPreferred === 'string' && rawPreferred.trim() ? rawPreferred.trim() : null
      if (preferred) {
        const [member] = await db
          .select({ role: tenantMembers.role })
          .from(tenantMembers)
          .where(and(eq(tenantMembers.tenantId, preferred), eq(tenantMembers.userId, user.userId)))
          .limit(1)
        if (!member) {
          return reply.status(403).send(error(403, '当前用户不属于该租户', 'TENANT_FORBIDDEN'))
        }
        return success({ tenantId: preferred })
      }
      const tenantId = tenantOf(request) ?? (await resolveVerifiedTenantIdForUser(user.userId))
      if (!tenantId)
        return reply.status(409).send(error(409, '当前用户还没有加入任何租户', 'TENANT_NOT_FOUND'))
      return success({ tenantId })
    },
  )

  server.post(
    '/plan',
    {
      schema: buildSchema({
        tags: ['生成式应用'],
        summary: '把自然语言需求规划成 AppSpec 方案卡',
        body: planBodySchema,
      }),
    },
    async (request, reply) => {
      const user = currentUser(request)
      const tenantId = tenantOf(request)
      if (!tenantId) return reply.status(401).send(error(401, '缺少租户上下文', 'TENANT_REQUIRED'))
      const body = parseOrThrow(planBodySchema, request.body)

      if (!body.appId) {
        return success(planGenApp(body.prompt))
      }

      return withTenant(db, tenantId, async (tx) => {
        const app = await findOwnerApp(tx, body.appId!, tenantId, user.userId)
        if (!app) return reply.status(404).send(error(404, '应用不存在或无权规划'))
        return success({ ...planGenApp(body.prompt, specOf(app)), appId: app.id })
      })
    },
  )

  server.post(
    '/:id/generate',
    {
      schema: buildSchema({
        tags: ['生成式应用'],
        summary: '按一句话生成/追加应用草稿',
        body: generateBodySchema,
      }),
    },
    async (request, reply) => {
      const user = currentUser(request)
      const tenantId = tenantOf(request)
      if (!tenantId) return reply.status(401).send(error(401, '缺少租户上下文', 'TENANT_REQUIRED'))
      const { id } = parseOrThrow(idParamSchema, request.params)
      const body = parseOrThrow(generateBodySchema, request.body)

      return withTenant(db, tenantId, async (tx) => {
        const app = await findOwnerApp(tx, id, tenantId, user.userId)
        if (!app) return reply.status(404).send(error(404, '应用不存在或无权生成'))

        const current = body.mode === 'append' ? specOf(app) : undefined
        const plan = planGenApp(body.prompt, current)
        const spec = plan.spec

        const [job] = await tx
          .insert(genAppJobs)
          .values({
            tenantId,
            appId: id,
            type: body.mode === 'append' ? 'update' : 'generate',
            status: 'running',
            payload: { prompt: body.prompt, mode: body.mode },
            progress: 10,
            createdBy: user.userId,
            startedAt: new Date(),
          })
          .returning()

        try {
          await syncCollections(tx, tenantId, id, spec)
          const [updated] = await tx
            .update(genApps)
            .set({
              spec: spec as unknown as Record<string, unknown>,
              pageCount: spec.pages.length,
              collectionCount: spec.collections.length,
              aiConfig: spec.ai as unknown as Record<string, unknown>,
              version: Math.max(app.version, app.publishedVersion) + 1,
              updatedAt: new Date(),
            })
            .where(and(eq(genApps.id, id), eq(genApps.tenantId, tenantId)))
            .returning()

          await tx
            .update(genAppJobs)
            .set({
              status: 'succeeded',
              progress: 100,
              result: { summary: plan.summary, pages: plan.pages, collections: plan.collections },
              finishedAt: new Date(),
              updatedAt: new Date(),
            })
            .where(eq(genAppJobs.id, job!.id))

          return success({ app: updated, plan, jobId: job!.id })
        } catch (err) {
          await tx
            .update(genAppJobs)
            .set({
              status: 'failed',
              error: err instanceof Error ? err.message : '生成失败',
              finishedAt: new Date(),
              updatedAt: new Date(),
            })
            .where(eq(genAppJobs.id, job!.id))
          throw err
        }
      })
    },
  )

  server.get(
    '/:id/jobs',
    { schema: buildSchema({ tags: ['生成式应用'], summary: '列出生成任务' }) },
    async (request, reply) => {
      const user = currentUser(request)
      const tenantId = tenantOf(request)
      if (!tenantId) return reply.status(401).send(error(401, '缺少租户上下文', 'TENANT_REQUIRED'))
      const { id } = parseOrThrow(idParamSchema, request.params)
      return withTenant(db, tenantId, async (tx) => {
        const app = await findOwnerApp(tx, id, tenantId, user.userId)
        if (!app) return reply.status(404).send(error(404, '应用不存在'))
        const jobs = await tx
          .select()
          .from(genAppJobs)
          .where(and(eq(genAppJobs.appId, id), eq(genAppJobs.tenantId, tenantId)))
          .orderBy(sql`${genAppJobs.createdAt} desc`)
          .limit(20)
        return success(jobs)
      })
    },
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
