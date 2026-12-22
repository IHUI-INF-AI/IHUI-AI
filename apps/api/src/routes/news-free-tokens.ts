// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​‌‍‍‌​‌​​‌‍‌​‌‍‌​​‌‍‍‌‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​‌​​‌‌‍​‌​‍​‌‌‍‌‌​​‌‍​‌‌​‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌​‌‌‌‍‍​‌‌‌‌​‌​‍‍‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​​‌‌‌‌‍‍​‌​​​‌​‌‍‍​​‌​‍‌‌‌​‍‍‌‌‌‌​‌‌​⁠

/**
 * Token 羊毛（免费额度雷达）公开读取：
 * GET /api/news/free-tokens        JSON（网页端与第三方脚本共用）
 * GET /api/news/agent/free-tokens  Agent 专用（默认 Markdown，format=json 取结构化）
 *
 * 全部匿名只读，与 /api/free-tokens/offers 的公开在架集合同源；登录态领取记录不进入公开结果。
 */
import { createHash } from 'node:crypto'
import type { FastifyPluginAsync, FastifyReply, FastifyRequest } from 'fastify'
import { asc, desc, eq } from 'drizzle-orm'
import { freeTokenOffers } from '@ihui/database'
import { config } from '../config/index.js'
import { db } from '../db/index.js'
import { success } from '../utils/response.js'
import {
  buildFreeTokensMarkdown,
  buildPublicFreeTokensPayload,
  normalizeFreeTokenCadence,
  toIsoOrNull,
  type PublicFreeTokenOffer,
} from '../utils/news-free-tokens.js'

const FREE_TOKENS_CACHE_CONTROL = 'public, s-maxage=60, stale-while-revalidate=120'
const FREE_TOKENS_API_VERSION = '3.6.0'

function webBaseUrl(): string {
  return (config.PUBLIC_BASE_URL || 'https://www.aizhs.top').replace(/\/+$/, '')
}

function etagMatches(ifNoneMatch: string | string[] | undefined, etag: string): boolean {
  if (!ifNoneMatch) return false
  const raw = Array.isArray(ifNoneMatch) ? ifNoneMatch.join(',') : ifNoneMatch
  const normalized = etag.replace(/^W\//, '')
  return raw
    .split(',')
    .map((tag) => tag.trim().replace(/^W\//, ''))
    .some((tag) => tag === '*' || tag === normalized)
}

function firstQueryValue(value: unknown): string {
  if (Array.isArray(value)) return typeof value[0] === 'string' ? value[0] : ''
  return typeof value === 'string' ? value : ''
}

async function loadPublicFreeTokenPayload() {
  const rows = await db
    .select()
    .from(freeTokenOffers)
    .where(eq(freeTokenOffers.status, 'active'))
    .orderBy(desc(freeTokenOffers.sortWeight), desc(freeTokenOffers.amountCents), asc(freeTokenOffers.title))
    .limit(300)
  const offers: PublicFreeTokenOffer[] = rows.map((row) => ({
    id: row.id,
    slug: row.slug,
    provider: row.provider,
    title: row.title,
    cadence: normalizeFreeTokenCadence(row.cadence),
    category: row.category,
    amountText: row.amountText ?? null,
    amountCents: row.amountCents ?? 0,
    amountBasis: row.amountBasis ?? null,
    howToClaim: row.howToClaim,
    whereUsable: row.whereUsable ?? null,
    threshold: row.threshold ?? null,
    validUntil: row.validUntil ?? null,
    deadline: toIsoOrNull(row.deadline),
    claimUrl: row.claimUrl ?? null,
    claimMode: row.claimMode ?? null,
    deepLink: row.deepLink ?? null,
    downloadUrl: row.downloadUrl ?? null,
    verifyStatus: row.verifyStatus ?? 'unverified',
    verifyUrl: row.verifyUrl ?? null,
    verifiedAt: toIsoOrNull(row.lastCheckedAt),
  }))
  const latestMs = rows.reduce((max, row) => {
    const candidates = [row.updatedAt, row.lastCheckedAt, row.firstSeenAt]
    for (const value of candidates) {
      const ts = value instanceof Date ? value.getTime() : value ? new Date(value).getTime() : 0
      if (Number.isFinite(ts) && ts > max) max = ts
    }
    return max
  }, 0)
  const origin = webBaseUrl()
  const payload = buildPublicFreeTokensPayload(offers, {
    generatedAt: new Date(latestMs > 0 ? latestMs : Date.now()).toISOString(),
    webUrl: `${origin}/news/free-tokens`,
  })
  return { payload, origin }
}

function sendConditional(
  request: FastifyRequest,
  reply: FastifyReply,
  input: {
    etag: string
    body: string
    contentType: string
  },
) {
  reply
    .header('X-News-Api-Version', FREE_TOKENS_API_VERSION)
    .header('ETag', input.etag)
    .header('Cache-Control', FREE_TOKENS_CACHE_CONTROL)
    .header('Vary', 'Accept')
  if (etagMatches(request.headers['if-none-match'], input.etag)) {
    return reply.status(304).send()
  }
  return reply.header('Content-Type', input.contentType).send(input.body)
}

export const newsFreeTokensRoutes: FastifyPluginAsync = async (server) => {
  server.get('/news/free-tokens', async (request, reply) => {
    try {
      const { payload } = await loadPublicFreeTokenPayload()
      const etag = `"${createHash('sha1')
        .update(JSON.stringify({ ...payload, generatedAt: '' }))
        .digest('hex')}"`
      return sendConditional(request, reply, {
        etag,
        body: JSON.stringify(success(payload)),
        contentType: 'application/json; charset=utf-8',
      })
    } catch (err) {
      request.log.error({ err }, 'public free-tokens failed')
      reply.status(500)
      return reply.send({ code: 500, message: '免费额度数据暂时不可用，请稍后重试', data: null })
    }
  })

  server.get('/news/agent/free-tokens', async (request, reply) => {
    try {
      const { payload, origin } = await loadPublicFreeTokenPayload()
      const format = firstQueryValue(
        ((request.query ?? {}) as Record<string, unknown>).format,
      )
        .trim()
        .toLowerCase()
      const fingerprint = JSON.stringify({ ...payload, generatedAt: '' })
      const etag = `"${createHash('sha1').update(fingerprint).digest('hex')}"`
      if (format === 'json') {
        return sendConditional(request, reply, {
          etag,
          body: JSON.stringify(success(payload)),
          contentType: 'application/json; charset=utf-8',
        })
      }
      return sendConditional(request, reply, {
        etag,
        body: buildFreeTokensMarkdown(payload, { origin }),
        contentType: 'text/markdown; charset=utf-8',
      })
    } catch (err) {
      request.log.error({ err }, 'agent free-tokens failed')
      reply.status(500)
      return reply.send({ code: 500, message: '免费额度数据暂时不可用，请稍后重试', data: null })
    }
  })
}