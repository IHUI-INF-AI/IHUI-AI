// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 资讯情报提醒路由（需登录）。
 *
 * - GET    /api/news/alerts                 规则列表 + 最近投递记录
 * - POST   /api/news/alerts/rules           新建规则
 * - PUT    /api/news/alerts/rules/:id       更新规则
 * - DELETE /api/news/alerts/rules/:id       删除规则
 * - POST   /api/news/alerts/run             立即扫描（可指定 ruleId）
 * - POST   /api/news/alerts/rules/:id/test  测试规则提醒渠道
 */
import type { FastifyPluginAsync, FastifyReply, FastifyRequest } from 'fastify'
import { z } from 'zod'
import { requireAuth } from '../plugins/require-permission.js'
import {
  NewsAlertError,
  createNewsAlertRule,
  deleteNewsAlertRule,
  getNewsAlertOverview,
  scanNewsAlertsForUser,
  startNewsAlertScheduler,
  stopNewsAlertScheduler,
  testNewsAlertRule,
  updateNewsAlertRule,
} from '../services/news-alerts.js'
import { error, success } from '../utils/response.js'

const ruleBodySchema = z.object({
  name: z.string().max(120).optional(),
  enabled: z.boolean().optional(),
  keywords: z.array(z.string().max(120)).max(32).optional(),
  topics: z.array(z.string().max(64)).max(32).optional(),
  minScore: z.number().min(0).max(100).optional(),
  onlySelected: z.boolean().optional(),
  channels: z
    .array(z.enum(['in_app', 'feishu', 'dingtalk']))
    .max(3)
    .optional(),
  feishuWebhookUrl: z.string().max(500).optional(),
  dingtalkWebhookUrl: z.string().max(500).optional(),
})

const runBodySchema = z.object({
  ruleId: z.string().max(80).optional(),
})

const ruleParamsSchema = z.object({
  id: z.string().min(1).max(80),
})

function firstIssueMessage(issues: Array<{ message?: string }>): string {
  return issues[0]?.message || '参数格式不正确'
}

function handleError(request: FastifyRequest, reply: FastifyReply, err: unknown) {
  if (err instanceof NewsAlertError) {
    reply.code(err.statusCode)
    return error(err.statusCode, err.message)
  }
  request.log.error({ err }, 'news-alerts failed')
  reply.code(500)
  return error(500, '情报提醒服务暂时不可用，请稍后重试')
}

export const newsAlertRoutes: FastifyPluginAsync = async (server) => {
  server.addHook('onReady', async () => {
    startNewsAlertScheduler()
  })
  server.addHook('onClose', async () => {
    stopNewsAlertScheduler()
  })

  server.get('/news/alerts', { preHandler: requireAuth }, async (request, reply) => {
    try {
      const userId = request.userId
      if (!userId) return error(401, '请先登录')
      const overview = await getNewsAlertOverview(userId)
      reply.header('Cache-Control', 'private, no-store')
      return success(overview)
    } catch (err) {
      return handleError(request, reply, err)
    }
  })

  server.post('/news/alerts/rules', { preHandler: requireAuth }, async (request, reply) => {
    try {
      const userId = request.userId
      if (!userId) return error(401, '请先登录')
      const parsed = ruleBodySchema.safeParse(request.body ?? {})
      if (!parsed.success) {
        reply.code(400)
        return error(400, firstIssueMessage(parsed.error.issues))
      }
      const overview = await createNewsAlertRule(userId, parsed.data)
      return success(overview)
    } catch (err) {
      return handleError(request, reply, err)
    }
  })

  server.put('/news/alerts/rules/:id', { preHandler: requireAuth }, async (request, reply) => {
    try {
      const userId = request.userId
      if (!userId) return error(401, '请先登录')
      const params = ruleParamsSchema.safeParse(request.params ?? {})
      if (!params.success) {
        reply.code(400)
        return error(400, firstIssueMessage(params.error.issues))
      }
      const parsed = ruleBodySchema.safeParse(request.body ?? {})
      if (!parsed.success) {
        reply.code(400)
        return error(400, firstIssueMessage(parsed.error.issues))
      }
      const overview = await updateNewsAlertRule(userId, params.data.id, parsed.data)
      return success(overview)
    } catch (err) {
      return handleError(request, reply, err)
    }
  })

  server.delete('/news/alerts/rules/:id', { preHandler: requireAuth }, async (request, reply) => {
    try {
      const userId = request.userId
      if (!userId) return error(401, '请先登录')
      const params = ruleParamsSchema.safeParse(request.params ?? {})
      if (!params.success) {
        reply.code(400)
        return error(400, firstIssueMessage(params.error.issues))
      }
      const overview = await deleteNewsAlertRule(userId, params.data.id)
      return success(overview)
    } catch (err) {
      return handleError(request, reply, err)
    }
  })

  server.post('/news/alerts/run', { preHandler: requireAuth }, async (request, reply) => {
    try {
      const userId = request.userId
      if (!userId) return error(401, '请先登录')
      const parsed = runBodySchema.safeParse(request.body ?? {})
      if (!parsed.success) {
        reply.code(400)
        return error(400, firstIssueMessage(parsed.error.issues))
      }
      const summary = await scanNewsAlertsForUser(userId, parsed.data.ruleId)
      const overview = await getNewsAlertOverview(userId)
      return success({ summary, overview })
    } catch (err) {
      return handleError(request, reply, err)
    }
  })

  server.post(
    '/news/alerts/rules/:id/test',
    { preHandler: requireAuth },
    async (request, reply) => {
      try {
        const userId = request.userId
        if (!userId) return error(401, '请先登录')
        const params = ruleParamsSchema.safeParse(request.params ?? {})
        if (!params.success) {
          reply.code(400)
          return error(400, firstIssueMessage(params.error.issues))
        }
        const result = await testNewsAlertRule(userId, params.data.id)
        const overview = await getNewsAlertOverview(userId)
        return success({ ...result, overview })
      } catch (err) {
        return handleError(request, reply, err)
      }
    },
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
