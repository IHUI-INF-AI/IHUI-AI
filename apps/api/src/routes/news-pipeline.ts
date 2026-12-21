// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 资讯生产流水线的自动化入口（Bearer Token，与信源采集同一枚令牌）。
 *
 * POST /api/news/engine/pipeline/run  运行一批待处理条目
 * GET  /api/news/engine/pipeline/runs 最近运行记录
 */
import type { FastifyPluginAsync, FastifyRequest } from 'fastify'
import { listNewsPipelineRuns, runNewsPipeline } from '../services/news-pipeline.js'
import { error, success } from '../utils/response.js'

function configuredToken(): string {
  return (process.env.NEWS_ENGINE_INGEST_TOKEN || process.env.NEWS_INGEST_TOKEN || '').trim()
}

function hasValidToken(request: FastifyRequest): { ok: boolean; reason: string } {
  const expected = configuredToken()
  if (!expected) {
    return { ok: false, reason: '服务端未配置 NEWS_ENGINE_INGEST_TOKEN，流水线自动入口保持关闭' }
  }
  const header = request.headers.authorization ?? ''
  const token = header.startsWith('Bearer ') ? header.slice(7).trim() : ''
  if (!token || token !== expected) return { ok: false, reason: 'Bearer Token 无效' }
  return { ok: true, reason: '' }
}

export const newsPipelineRoutes: FastifyPluginAsync = async (server) => {
  server.post('/news/engine/pipeline/run', async (request, reply) => {
    const auth = hasValidToken(request)
    if (!auth.ok) {
      reply.code(401)
      return error(401, auth.reason)
    }
    const body = (request.body ?? {}) as Record<string, unknown>
    const limitRaw = Number(body.limit)
    const limit = Number.isFinite(limitRaw) ? Math.max(1, Math.min(30, Math.floor(limitRaw))) : undefined
    try {
      const summary = await runNewsPipeline({
        limit,
        force: body.force === true,
        triggeredBy: 'ingest-token',
      })
      return success(summary)
    } catch (err) {
      request.log.error({ err }, 'news pipeline token run failed')
      reply.code(500)
      return error(500, '流水线运行失败')
    }
  })

  server.get('/news/engine/pipeline/runs', async (request, reply) => {
    const auth = hasValidToken(request)
    if (!auth.ok) {
      reply.code(401)
      return error(401, auth.reason)
    }
    try {
      const runs = await listNewsPipelineRuns(20)
      return success({ runs })
    } catch (err) {
      request.log.error({ err }, 'news pipeline token runs failed')
      reply.code(500)
      return error(500, '读取运行记录失败')
    }
  })
}