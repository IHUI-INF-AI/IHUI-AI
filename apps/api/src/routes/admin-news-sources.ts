// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠


/**
 * 后台信源运营路由（仅管理员）：
 * GET    /api/admin/news/sources              信源列表（含配置、7 日产出与自适应间隔）
 * POST   /api/admin/news/sources              新增信源
 * PATCH  /api/admin/news/sources/:id          更新信源配置/启停/固定起点/单次上限/自适应
 * DELETE /api/admin/news/sources/:id          删除空信源；已有存档则自动停用保留
 * POST   /api/admin/news/sources/:id/probe    试抓预览（不写库）
 * POST   /api/admin/news/sources/:id/backfill 固定起点补抓
 * GET    /api/admin/news/sources/diagnostics  失败/停滞/低产/预算熔断告警与最近运行记录
 * GET    /api/admin/news/sources/weekly-report 信源周报（近 90 天自身节奏 + 7 天无新内容分类 + 失败清单，支持 format=markdown）
 * POST   /api/admin/news/ingest/run           手动触发一轮采集
 * POST   /api/admin/news/articles/:id/fulltext 抓取并归档文章全文
 */
import type { FastifyPluginAsync } from 'fastify'
import { z } from 'zod'
import { requireAdmin } from '../plugins/require-permission.js'
import {
  backfillNewsSourceOps,
  createNewsSourceOps,
  deleteNewsSourceOps,
  fetchArticleFullTextOps,
  getNewsSourceDiagnosticsOps,
  listNewsSourcesOps,
  probeNewsSourceOps,
  runNewsIngestFromAdminOps,
  updateNewsSourceOps,
} from '../services/news-source-ops.js'
import { getNewsSourceWeeklyReportOps } from '../services/news-source-weekly.js'
import { error, success } from '../utils/response.js'

const sourceTypeSchema = z.enum(['rss', 'web_list', 'json_list', 'external', 'x_search', 'mp_account'])
const tierSchema = z.enum(['T1', 'T1_5', 'T2'])
const participationSchema = z.enum(['editorial', 'hot_signal', 'isolated'])

const createSchema = z.object({
  name: z.string().min(1).max(200),
  url: z.string().min(4).max(1000),
  sourceType: sourceTypeSchema,
  tier: tierSchema.optional(),
  participationMode: participationSchema.optional(),
  enabled: z.boolean().optional(),
  config: z.record(z.string(), z.unknown()).optional(),
})

const updateSchema = z.object({
  name: z.string().min(1).max(200).optional(),
  url: z.string().min(4).max(1000).optional(),
  enabled: z.boolean().optional(),
  status: z.enum(['active', 'error', 'disabled', 'paused']).optional(),
  tier: tierSchema.optional(),
  participationMode: participationSchema.optional(),
  config: z.record(z.string(), z.unknown()).optional(),
  adaptive: z.boolean().optional(),
  adaptiveIntervalMinutes: z.number().int().min(5).max(720).optional(),
  since: z.string().max(64).nullable().optional(),
  maxItemsPerFetch: z.number().int().min(1).max(200).optional(),
})

const backfillSchema = z.object({
  since: z.string().min(4).max(64),
  maxItemsPerFetch: z.number().int().min(1).max(200).optional(),
})

const ingestRunSchema = z.object({
  force: z.boolean().optional(),
  budgetLimit: z.number().int().min(0).max(5000).optional(),
  sourceNames: z.array(z.string().min(1).max(200)).max(50).optional(),
})

const idParamsSchema = z.object({ id: z.string().uuid() })

export const adminNewsSourcesRoutes: FastifyPluginAsync = async (server) => {
  server.get('/news/sources', { preHandler: [requireAdmin] }, async (_request, reply) => {
    try {
      return success({ sources: await listNewsSourcesOps() })
    } catch (err) {
      server.log.error({ err }, 'list news sources ops failed')
      reply.code(500)
      return error(500, '读取信源列表失败')
    }
  })

  server.get('/news/sources/weekly-report', { preHandler: [requireAdmin] }, async (request, reply) => {
    try {
      const report = await getNewsSourceWeeklyReportOps()
      const query = (request.query ?? {}) as { format?: string }
      if (query.format === 'markdown') {
        reply.type('text/markdown; charset=utf-8')
        return reply.send(report.markdown)
      }
      return success(report)
    } catch (err) {
      server.log.error({ err }, 'news source weekly report failed')
      reply.code(500)
      return error(500, '生成信源周报失败')
    }
  })

  server.get('/news/sources/diagnostics', { preHandler: [requireAdmin] }, async (_request, reply) => {
    try {
      return success(await getNewsSourceDiagnosticsOps())
    } catch (err) {
      server.log.error({ err }, 'news source diagnostics failed')
      reply.code(500)
      return error(500, '读取信源诊断失败')
    }
  })

  server.post('/news/sources', { preHandler: [requireAdmin] }, async (request, reply) => {
    const parsed = createSchema.safeParse(request.body ?? {})
    if (!parsed.success) {
      reply.code(400)
      return error(400, parsed.error.issues[0]?.message ?? '信源参数无效')
    }
    try {
      const source = await createNewsSourceOps(parsed.data)
      return success({ source })
    } catch (err) {
      const message = err instanceof Error ? err.message : '新增信源失败'
      reply.code(400)
      return error(400, message)
    }
  })

  server.patch('/news/sources/:id', { preHandler: [requireAdmin] }, async (request, reply) => {
    const idParsed = idParamsSchema.safeParse(request.params ?? {})
    const bodyParsed = updateSchema.safeParse(request.body ?? {})
    if (!idParsed.success || !bodyParsed.success) {
      reply.code(400)
      return error(400, bodyParsed.success ? '信源编号无效' : bodyParsed.error.issues[0]?.message ?? '更新参数无效')
    }
    try {
      const source = await updateNewsSourceOps(idParsed.data.id, bodyParsed.data)
      return success({ source })
    } catch (err) {
      const message = err instanceof Error ? err.message : '更新信源失败'
      reply.code(400)
      return error(400, message)
    }
  })

  server.delete('/news/sources/:id', { preHandler: [requireAdmin] }, async (request, reply) => {
    const idParsed = idParamsSchema.safeParse(request.params ?? {})
    if (!idParsed.success) {
      reply.code(400)
      return error(400, '信源编号无效')
    }
    try {
      return success(await deleteNewsSourceOps(idParsed.data.id))
    } catch (err) {
      const message = err instanceof Error ? err.message : '删除信源失败'
      reply.code(400)
      return error(400, message)
    }
  })

  server.post('/news/sources/:id/probe', { preHandler: [requireAdmin] }, async (request, reply) => {
    const idParsed = idParamsSchema.safeParse(request.params ?? {})
    if (!idParsed.success) {
      reply.code(400)
      return error(400, '信源编号无效')
    }
    try {
      return success(await probeNewsSourceOps(idParsed.data.id))
    } catch (err) {
      const message = err instanceof Error ? err.message : '试抓失败'
      reply.code(400)
      return error(400, message)
    }
  })

  server.post('/news/sources/:id/backfill', { preHandler: [requireAdmin] }, async (request, reply) => {
    const idParsed = idParamsSchema.safeParse(request.params ?? {})
    const bodyParsed = backfillSchema.safeParse(request.body ?? {})
    if (!idParsed.success || !bodyParsed.success) {
      reply.code(400)
      return error(400, bodyParsed.success ? '信源编号无效' : bodyParsed.error.issues[0]?.message ?? '补抓参数无效')
    }
    try {
      return success(await backfillNewsSourceOps(idParsed.data.id, bodyParsed.data))
    } catch (err) {
      const message = err instanceof Error ? err.message : '补抓失败'
      reply.code(400)
      return error(400, message)
    }
  })

  server.post('/news/ingest/run', { preHandler: [requireAdmin] }, async (request, reply) => {
    const parsed = ingestRunSchema.safeParse(request.body ?? {})
    if (!parsed.success) {
      reply.code(400)
      return error(400, parsed.error.issues[0]?.message ?? '采集参数无效')
    }
    try {
      return success(await runNewsIngestFromAdminOps(parsed.data))
    } catch (err) {
      server.log.error({ err }, 'admin news ingest run failed')
      reply.code(500)
      return error(500, '触发采集失败')
    }
  })

  server.post('/news/articles/:id/fulltext', { preHandler: [requireAdmin] }, async (request, reply) => {
    const idParsed = idParamsSchema.safeParse(request.params ?? {})
    if (!idParsed.success) {
      reply.code(400)
      return error(400, '文章编号无效')
    }
    try {
      return success(await fetchArticleFullTextOps(idParsed.data.id))
    } catch (err) {
      const message = err instanceof Error ? err.message : '全文抓取失败'
      reply.code(400)
      return error(400, message)
    }
  })
}