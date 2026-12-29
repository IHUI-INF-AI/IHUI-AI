// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 后台事件聚簇治理路由（仅管理员）。
 *
 * GET    /api/admin/news/clusters/overrides            人工归属锁定列表
 * POST   /api/admin/news/clusters/overrides            新增或更新强制合并/隔离
 * DELETE /api/admin/news/clusters/overrides/:articleId 解除归属锁定
 * GET    /api/admin/news/clusters/candidates           可疑同事件候选对
 * POST   /api/admin/news/clusters/triage               模型三分类与复核并落库
 */
import type { FastifyPluginAsync } from 'fastify'
import { z } from 'zod'
import { requireAdmin } from '../plugins/require-permission.js'
import {
  deleteNewsClusterOverride,
  listNewsClusterCandidates,
  listNewsClusterOverrides,
  runNewsClusterModelTriage,
  upsertNewsClusterOverride,
} from '../services/news-clusters.js'
import { error, success } from '../utils/response.js'

const overrideSchema = z.object({
  articleId: z.string().uuid(),
  action: z.enum(['force_join', 'force_isolate']),
  anchorArticleId: z.string().uuid().nullable().optional(),
  note: z.string().max(500).optional(),
})

const triageSchema = z.object({
  classifyModel: z.string().max(120).optional(),
  reviewModel: z.string().max(120).optional(),
  budgetLimit: z.coerce.number().int().min(1).max(120).optional(),
  limit: z.coerce.number().int().min(1).max(80).optional(),
})

const limitQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(300).optional(),
})

function currentAdminId(request: { user?: { id?: string; userId?: string } }): string {
  return request.user?.id ?? request.user?.userId ?? 'admin'
}

export const adminNewsClustersRoutes: FastifyPluginAsync = async (server) => {
  server.get('/news/clusters/overrides', { preHandler: [requireAdmin] }, async (request, reply) => {
    const parsed = limitQuerySchema.safeParse(request.query ?? {})
    try {
      const overrides = await listNewsClusterOverrides(parsed.success ? parsed.data.limit ?? 100 : 100)
      return success({ overrides })
    } catch (err) {
      server.log.error({ err }, 'list news cluster overrides failed')
      reply.code(500)
      return error(500, '读取事件归属锁定失败')
    }
  })

  server.post('/news/clusters/overrides', { preHandler: [requireAdmin] }, async (request, reply) => {
    const parsed = overrideSchema.safeParse(request.body ?? {})
    if (!parsed.success) {
      reply.code(400)
      return error(400, parsed.error.issues[0]?.message ?? '归属锁定参数无效')
    }
    try {
      const result = await upsertNewsClusterOverride({
        ...parsed.data,
        updatedBy: currentAdminId(request),
      })
      if (!result.ok) {
        reply.code(400)
        return error(400, result.error)
      }
      return success({ saved: true })
    } catch (err) {
      server.log.error({ err }, 'upsert news cluster override failed')
      reply.code(500)
      return error(500, '保存事件归属锁定失败')
    }
  })

  server.delete('/news/clusters/overrides/:articleId', { preHandler: [requireAdmin] }, async (request, reply) => {
    const parsed = z.object({ articleId: z.string().uuid() }).safeParse(request.params ?? {})
    if (!parsed.success) {
      reply.code(400)
      return error(400, '文章编号无效')
    }
    try {
      await deleteNewsClusterOverride(parsed.data.articleId)
      return success({ deleted: true })
    } catch (err) {
      server.log.error({ err }, 'delete news cluster override failed')
      reply.code(500)
      return error(500, '解除事件归属锁定失败')
    }
  })

  server.get('/news/clusters/candidates', { preHandler: [requireAdmin] }, async (request, reply) => {
    const parsed = limitQuerySchema.safeParse(request.query ?? {})
    try {
      const candidates = await listNewsClusterCandidates(parsed.success ? parsed.data.limit ?? 40 : 40)
      return success({ candidates })
    } catch (err) {
      server.log.error({ err }, 'list news cluster candidates failed')
      reply.code(500)
      return error(500, '读取事件候选对失败')
    }
  })

  server.post('/news/clusters/triage', { preHandler: [requireAdmin] }, async (request, reply) => {
    const parsed = triageSchema.safeParse(request.body ?? {})
    if (!parsed.success) {
      reply.code(400)
      return error(400, parsed.error.issues[0]?.message ?? '复核参数无效')
    }
    try {
      const summary = await runNewsClusterModelTriage(parsed.data)
      return success(summary)
    } catch (err) {
      server.log.error({ err }, 'news cluster triage failed')
      reply.code(500)
      return error(500, '事件聚簇模型复核失败')
    }
  })
}