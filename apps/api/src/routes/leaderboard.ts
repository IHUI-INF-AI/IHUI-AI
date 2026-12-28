// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { createHash } from 'node:crypto'
import type { FastifyPluginAsync, FastifyReply, FastifyRequest } from 'fastify'
import { z } from 'zod'
import {
  LEADERBOARD_RULES,
  LEADERBOARD_SLICES,
  buildLeaderboardCategoryMarkdown,
  buildLeaderboardMarkdown,
  buildLeaderboardPricesMarkdown,
  buildLeaderboardVendorIndex,
  summarizeLeaderboardInsights,
} from '@ihui/shared/news'
import { config } from '../config/index.js'
import { success, error, emptyToUndefined } from '../utils/response.js'
import { withPublicEdgeCache } from '../utils/public-edge-cache.js'
import { listLeaderboard, getLeaderboardEntry, listAllLeaderboardEntries } from '../services/leaderboard-service.js'

const LEADERBOARD_CACHE_CONTROL = 'public, max-age=120, stale-while-revalidate=600'

function etagMatches(ifNoneMatch: string | string[] | undefined, etag: string): boolean {
  if (!ifNoneMatch) return false
  const raw = Array.isArray(ifNoneMatch) ? ifNoneMatch.join(',') : ifNoneMatch
  const normalized = etag.replace(/^W\//, '')
  return raw
    .split(',')
    .map((tag) => tag.trim().replace(/^W\//, ''))
    .some((tag) => tag === '*' || tag === normalized)
}

function sendConditional(input: {
  request: FastifyRequest
  reply: FastifyReply
  body: string
  contentType: string
}) {
  const { request, reply, body, contentType } = input
  const etag = `"${createHash('sha1').update(body).digest('hex')}"`
  reply
    .header('ETag', etag)
    .header('Cache-Control', LEADERBOARD_CACHE_CONTROL)
    .header('X-News-Api-Version', '3.6.0')
  if (etagMatches(request.headers['if-none-match'], etag)) {
    return reply.status(304).send()
  }
  return reply.header('Content-Type', contentType).send(body)
}

function latestEntryUpdatedAt(entries: ReadonlyArray<{ updatedAt?: string | Date | null }>): string | undefined {
  const latest = entries.reduce<number>((max, entry) => {
    const ts = entry.updatedAt ? new Date(entry.updatedAt).getTime() : 0
    return Number.isFinite(ts) && ts > max ? ts : max
  }, 0)
  return latest > 0 ? new Date(latest).toISOString() : undefined
}

function publicWebOrigin(): string {
  return (config.PUBLIC_BASE_URL || 'https://www.aizhs.top').replace(/\/+$/, '')
}

// =============================================================================
// Zod schemas
// =============================================================================

const querySchema = z.object({
  category: z
    .transform(emptyToUndefined)
    .pipe(
      z
        .enum(['overall', 'llm', 'image', 'video', 'multimodal', 'audio', 'embedding', 'agent'])
        .optional()
        .default('overall'),
    ),
  subcategory: z.transform(emptyToUndefined).pipe(z.string().max(32).optional()),
  limit: z.coerce.number().int().min(1).max(100).default(20),
})

// =============================================================================
// 路由
// =============================================================================

const leaderboardRoutes: FastifyPluginAsync = async (server) => {
  // GET /model-leaderboard — 排行榜列表
  // 查询参数:category(可选,默认 overall)、subcategory(可选)、limit(可选,默认 20,最大 100)
  server.get('/model-leaderboard', async (request, reply) => {
    const parsed = querySchema.safeParse(request.query)
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    const result = await listLeaderboard({
      category: parsed.data.category,
      subcategory: parsed.data.subcategory,
      limit: parsed.data.limit,
    })
    return withPublicEdgeCache(reply).send(success(result))
  })

  // GET /model-leaderboard/insights — 切片统计、厂商索引与口径说明（JSON）
  server.get('/model-leaderboard/insights', async (_request, reply) => {
    const entries = await listAllLeaderboardEntries()
    const payload = {
      summary: summarizeLeaderboardInsights(entries),
      slices: LEADERBOARD_SLICES,
      rules: LEADERBOARD_RULES,
      vendors: buildLeaderboardVendorIndex(entries),
      markdownUrl: '/api/model-leaderboard/markdown',
    }
    return withPublicEdgeCache(reply).send(success(payload))
  })

  // GET /model-leaderboard/markdown — 模型榜情报版 Markdown（ETag + 304）
  server.get('/model-leaderboard/markdown', async (request, reply) => {
    const entries = await listAllLeaderboardEntries()
    const body = buildLeaderboardMarkdown(entries, {
      generatedAt: latestEntryUpdatedAt(entries),
      origin: publicWebOrigin(),
    })
    return sendConditional({
      request,
      reply,
      body,
      contentType: 'text/markdown; charset=utf-8',
    })
  })

  // GET /model-leaderboard/prices/markdown — 完整价格对比 Markdown（ETag + 304）
  server.get('/model-leaderboard/prices/markdown', async (request, reply) => {
    const entries = await listAllLeaderboardEntries()
    const body = buildLeaderboardPricesMarkdown(entries, {
      generatedAt: latestEntryUpdatedAt(entries),
      origin: publicWebOrigin(),
    })
    return sendConditional({
      request,
      reply,
      body,
      contentType: 'text/markdown; charset=utf-8',
    })
  })

  // GET /model-leaderboard/category/:category/markdown — 分类榜 Markdown（ETag + 304）
  server.get<{ Params: { category: string } }>(
    '/model-leaderboard/category/:category/markdown',
    async (request, reply) => {
      const entries = await listAllLeaderboardEntries()
      const body = buildLeaderboardCategoryMarkdown(entries, request.params.category, {
        generatedAt: latestEntryUpdatedAt(entries),
        origin: publicWebOrigin(),
      })
      if (body === null) return reply.status(404).send(error(404, '未知的分类榜'))
      return sendConditional({
        request,
        reply,
        body,
        contentType: 'text/markdown; charset=utf-8',
      })
    },
  )

  // GET /model-leaderboard/:modelId — 模型详情
  server.get<{ Params: { modelId: string } }>(
    '/model-leaderboard/:modelId',
    async (request, reply) => {
      const { modelId } = request.params
      const entry = await getLeaderboardEntry(modelId)
      if (!entry) return reply.status(404).send(error(404, '模型不存在'))
      return reply.send(success({ entry }))
    },
  )
}

export default leaderboardRoutes
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
