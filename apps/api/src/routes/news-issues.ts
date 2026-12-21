// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠


/**
 * 自动刊物公开读取与 Token 保护生成入口。
 *
 * GET  /api/news/engine/issues                        最近刊物列表
 * GET  /api/news/engine/issues/:kind/:period          单期完整刊物（format=markdown 返回 Markdown）
 * POST /api/news/engine/issues/generate               Bearer Token 生成/更新一期
 */
import type { FastifyPluginAsync, FastifyRequest } from 'fastify'
import { z } from 'zod'
import {
  generateNewsIssue,
  getNewsEngineIssue,
  listNewsEngineIssues,
} from '../services/news-issues.js'
import { newsIssueToMarkdown } from '@ihui/shared/news'
import { error, success } from '../utils/response.js'

const kindSchema = z.enum(['daily', 'weekly', 'monthly'])

function configuredToken(): string {
  return (process.env.NEWS_ENGINE_INGEST_TOKEN || process.env.NEWS_INGEST_TOKEN || '').trim()
}

function hasValidToken(request: FastifyRequest): { ok: boolean; reason: string } {
  const expected = configuredToken()
  if (!expected) return { ok: false, reason: '服务端未配置 NEWS_ENGINE_INGEST_TOKEN' }
  const header = request.headers.authorization ?? ''
  const token = header.startsWith('Bearer ') ? header.slice(7).trim() : ''
  if (!token || token !== expected) return { ok: false, reason: 'Bearer Token 无效' }
  return { ok: true, reason: '' }
}

export const newsIssuesRoutes: FastifyPluginAsync = async (server) => {
  server.get('/news/engine/issues', async (request, reply) => {
    const parsed = z.object({
      kind: kindSchema.optional(),
      limit: z.coerce.number().int().min(1).max(60).optional(),
    }).safeParse(request.query ?? {})
    try {
      const issues = await listNewsEngineIssues(
        parsed.success ? parsed.data.kind : undefined,
        parsed.success ? parsed.data.limit ?? 20 : 20,
      )
      return success({ issues })
    } catch (err) {
      request.log.error({ err }, 'list public news issues failed')
      reply.code(500)
      return error(500, '读取自动刊物失败')
    }
  })

  server.get('/news/engine/issues/:kind/:period', async (request, reply) => {
    const parsed = z.object({ kind: kindSchema, period: z.string().min(4).max(32) }).safeParse(request.params ?? {})
    if (!parsed.success) {
      reply.code(400)
      return error(400, '刊物类型或期号无效')
    }
    const query = z.object({ format: z.enum(['json', 'markdown']).optional() }).safeParse(request.query ?? {})
    try {
      const issue = await getNewsEngineIssue(parsed.data.kind, parsed.data.period)
      if (!issue) {
        reply.code(404)
        return error(404, '该期尚未出刊')
      }
      if (query.success && query.data.format === 'markdown') {
        return reply
          .header('Content-Type', 'text/markdown; charset=utf-8')
          .header('Cache-Control', 'public, s-maxage=300, stale-while-revalidate=600')
          .send(newsIssueToMarkdown(issue))
      }
      return success({ issue })
    } catch (err) {
      request.log.error({ err }, 'get public news issue failed')
      reply.code(500)
      return error(500, '读取自动刊物失败')
    }
  })

  server.post('/news/engine/issues/generate', async (request, reply) => {
    const auth = hasValidToken(request)
    if (!auth.ok) {
      reply.code(401)
      return error(401, auth.reason)
    }
    const parsed = z.object({
      kind: kindSchema,
      period: z.string().min(4).max(32).optional(),
      useModel: z.boolean().optional(),
      model: z.string().max(120).optional(),
    }).safeParse(request.body ?? {})
    if (!parsed.success) {
      reply.code(400)
      return error(400, parsed.error.issues[0]?.message ?? '出刊参数无效')
    }
    try {
      const issue = await generateNewsIssue({ ...parsed.data, triggeredBy: 'ingest-token' })
      if (!issue) {
        reply.code(400)
        return error(400, '期号格式无效')
      }
      return success({ issue })
    } catch (err) {
      request.log.error({ err }, 'token generate news issue failed')
      reply.code(500)
      return error(500, '自动出刊失败')
    }
  })
}