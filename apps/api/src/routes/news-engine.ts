// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 自有信源雷达路由。
 *
 * GET  /api/news/engine          公开只读总览（信源、聚簇、最新条目、统计）
 * POST /api/news/engine/ingest   外部推送条目（Bearer Token，每次最多 50 条）
 * POST /api/news/engine/refresh  手动触发一次采集（Bearer Token）
 */
import type { FastifyPluginAsync, FastifyRequest } from 'fastify'
import {
  getNewsEngineOverview,
  ingestExternalNewsItems,
  runNewsEngineIngest,
  type ExternalNewsIngestItem,
} from '../services/news-engine.js'
import { error, success } from '../utils/response.js'

function configuredToken(): string {
  return (process.env.NEWS_ENGINE_INGEST_TOKEN || process.env.NEWS_INGEST_TOKEN || '').trim()
}

function hasValidToken(request: FastifyRequest): { ok: boolean; reason: string } {
  const expected = configuredToken()
  if (!expected) {
    return { ok: false, reason: '服务端未配置 NEWS_ENGINE_INGEST_TOKEN，外部推送保持关闭' }
  }
  const header = request.headers.authorization ?? ''
  const token = header.startsWith('Bearer ') ? header.slice(7).trim() : ''
  if (!token || token !== expected) return { ok: false, reason: 'Bearer Token 无效' }
  return { ok: true, reason: '' }
}

function parseLimit(value: unknown): number {
  if (value === undefined || value === null || value === '') return 40
  const n = Number(Array.isArray(value) ? value[0] : value)
  if (!Number.isFinite(n)) return 40
  return Math.max(1, Math.min(200, Math.floor(n)))
}

export const newsEngineRoutes: FastifyPluginAsync = async (server) => {
  server.get('/news/engine', async (request, reply) => {
    try {
      const query = (request.query ?? {}) as Record<string, unknown>
      const overview = await getNewsEngineOverview(parseLimit(query.limit))
      reply.header('Cache-Control', 'public, max-age=60, stale-while-revalidate=120')
      return success(overview)
    } catch (err) {
      request.log.error({ err }, 'news-engine overview failed')
      reply.code(500)
      return error(500, '信源雷达加载失败')
    }
  })

  server.post('/news/engine/ingest', async (request, reply) => {
    const auth = hasValidToken(request)
    if (!auth.ok) {
      reply.code(401)
      return error(401, auth.reason)
    }
    const body = (request.body ?? {}) as Record<string, unknown>
    const sourceName =
      typeof body.sourceName === 'string'
        ? body.sourceName
        : typeof body.sourceId === 'string'
          ? body.sourceId
          : ''
    if (!sourceName.trim()) {
      reply.code(400)
      return error(400, 'sourceName 不能为空')
    }
    if (!Array.isArray(body.items) || body.items.length === 0) {
      reply.code(400)
      return error(400, 'items 不能为空')
    }
    if (body.items.length > 50) {
      reply.code(413)
      return error(413, '每次最多推送 50 条')
    }
    const tier =
      body.tier === 'T1' || body.tier === 'T1_5' || body.tier === 'T2' ? body.tier : undefined
    const mode =
      body.participationMode === 'editorial' ||
      body.participationMode === 'hot_signal' ||
      body.participationMode === 'isolated'
        ? body.participationMode
        : undefined
    try {
      const result = await ingestExternalNewsItems({
        sourceName,
        items: body.items as ExternalNewsIngestItem[],
        tier,
        participationMode: mode,
      })
      return success(result)
    } catch (err) {
      const message = err instanceof Error ? err.message : '外部推送失败'
      reply.code(400)
      return error(400, message)
    }
  })

  server.post('/news/engine/refresh', async (request, reply) => {
    const auth = hasValidToken(request)
    if (!auth.ok) {
      reply.code(401)
      return error(401, auth.reason)
    }
    try {
      const summary = await runNewsEngineIngest()
      return success(summary)
    } catch (err) {
      request.log.error({ err }, 'news-engine refresh failed')
      reply.code(500)
      return error(500, '信源采集触发失败')
    }
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
