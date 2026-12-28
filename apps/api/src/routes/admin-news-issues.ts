// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠


/**
 * 后台自动成刊路由（仅管理员）：
 * GET  /api/admin/news/issues                   最近刊物（可按 kind 过滤）
 * POST /api/admin/news/issues/generate          生成/更新指定期号日报、周报或月报
 * GET  /api/admin/news/issues/:kind/:period     读取单期完整刊物
 * POST /api/admin/news/issues/run-scheduled     立即执行一次定时出刊判定
 */
import type { FastifyPluginAsync } from 'fastify'
import { z } from 'zod'
import { requireAdmin } from '../plugins/require-permission.js'
import {
  generateNewsIssue,
  getNewsEngineIssue,
  listNewsEngineIssues,
  runScheduledNewsIssues,
} from '../services/news-issues.js'
import { error, success } from '../utils/response.js'

const kindSchema = z.enum(['daily', 'weekly', 'monthly'])

const listQuerySchema = z.object({
  kind: kindSchema.optional(),
  limit: z.coerce.number().int().min(1).max(60).optional(),
})

const generateSchema = z.object({
  kind: kindSchema,
  period: z.string().min(4).max(32).optional(),
  useModel: z.boolean().optional(),
  model: z.string().max(120).optional(),
})

const detailParamsSchema = z.object({
  kind: kindSchema,
  period: z.string().min(4).max(32),
})

function currentAdminId(request: { user?: { id?: string; userId?: string } }): string {
  return request.user?.id ?? request.user?.userId ?? 'admin'
}

export const adminNewsIssuesRoutes: FastifyPluginAsync = async (server) => {
  server.get('/news/issues', { preHandler: [requireAdmin] }, async (request, reply) => {
    const parsed = listQuerySchema.safeParse(request.query ?? {})
    try {
      const issues = await listNewsEngineIssues(
        parsed.success ? parsed.data.kind : undefined,
        parsed.success ? parsed.data.limit ?? 20 : 20,
      )
      return success({ issues })
    } catch (err) {
      server.log.error({ err }, 'list news issues failed')
      reply.code(500)
      return error(500, '读取自动刊物列表失败')
    }
  })

  server.post('/news/issues/generate', { preHandler: [requireAdmin] }, async (request, reply) => {
    const parsed = generateSchema.safeParse(request.body ?? {})
    if (!parsed.success) {
      reply.code(400)
      return error(400, parsed.error.issues[0]?.message ?? '出刊参数无效')
    }
    try {
      const issue = await generateNewsIssue({
        ...parsed.data,
        triggeredBy: currentAdminId(request),
      })
      if (!issue) {
        reply.code(400)
        return error(400, '期号格式无效，日报用 YYYY-MM-DD，周报用 YYYY-Www，月报用 YYYY-MM')
      }
      return success({ issue })
    } catch (err) {
      server.log.error({ err }, 'generate news issue failed')
      reply.code(500)
      return error(500, '自动出刊失败')
    }
  })

  server.get('/news/issues/:kind/:period', { preHandler: [requireAdmin] }, async (request, reply) => {
    const parsed = detailParamsSchema.safeParse(request.params ?? {})
    if (!parsed.success) {
      reply.code(400)
      return error(400, '刊物类型或期号无效')
    }
    try {
      const issue = await getNewsEngineIssue(parsed.data.kind, parsed.data.period)
      if (!issue) {
        reply.code(404)
        return error(404, '该期尚未出刊')
      }
      return success({ issue })
    } catch (err) {
      server.log.error({ err }, 'get news issue failed')
      reply.code(500)
      return error(500, '读取自动刊物失败')
    }
  })

  server.post('/news/issues/run-scheduled', { preHandler: [requireAdmin] }, async (_request, reply) => {
    try {
      const result = await runScheduledNewsIssues()
      return success(result)
    } catch (err) {
      server.log.error({ err }, 'run scheduled news issues failed')
      reply.code(500)
      return error(500, '执行定时出刊失败')
    }
  })
}