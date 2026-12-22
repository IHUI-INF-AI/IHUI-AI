// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * AI 批改 thin 代理 — 把 POST /api/ai-marking/grade 透传到 ai-service 的 POST /api/ai-marking/grade。
 *
 * 设计:
 * - 仅转发,不伪造落库。持久化说明:落库链路已由 POST /ai-grading/grade 承担
 *   (查题库 + LLM + 插 aiGradingRecord),本代理不重复落库,不做第二份写入。
 * - 所有端点要求登录(authenticate preHandler,与 ai-tutor-routes.ts 同形)。
 * - ai-service 不可用/超时返回 502 明示,绝不伪造分数。
 * - 前端通过 fetchApi 调用 /api/ai-marking/*,由 API 服务代理到 ai-service(避免 CORS / 直连)。
 */
import { asString } from '@ihui/shared/utils/trim-string'
import type { FastifyPluginAsync, FastifyReply, FastifyRequest } from 'fastify'
import { and, desc, eq, gte, sql } from 'drizzle-orm'
import { z } from 'zod'
import { aiMarkingRecord } from '@ihui/database'

import { authenticate } from '../plugins/auth.js'
import { db, dbRead } from '../db/index.js'
import { buildMarkingInsight, type MarkingRecordInput } from '../services/ai-marking-insight.js'
import { aiServiceSystemFetch } from '../utils/ai-service-fetch.js'
import { inlineLocalUploadImages, MarkingImageInputError } from '../utils/ai-marking-image-input.js'
import { error, parseOrThrow, success } from '../utils/response.js'
import { toUserFriendlyMessage } from '@ihui/shared'

/**
 * 入参契约(2026-12-10 拍照批改):
 * - images:图片链接(先经 /api/files/upload/form 上传)或 data URI,最多 6 张;
 *   纯文字调用方不传,老行为不变;question/studentAnswer 在拍照形态下可空。
 * - model:可选模型;空 = 后端自动挑多模态档。
 */
const gradeBodySchema = z.object({
  subject: z.string().max(64).optional(),
  question: z.string().max(20000).optional(),
  studentAnswer: z.string().max(40000).optional(),
  referenceAnswer: z.string().max(8000).optional(),
  maxScore: z.number().int().min(1).max(1000).optional(),
  images: z
    .array(
      z
        .string()
        .min(1)
        .max(28 * 1024 * 1024),
    )
    .max(6)
    .optional(),
  model: z.string().max(160).optional(),
  gradeLevel: z.string().max(32).optional(),
})

type GradeBody = z.infer<typeof gradeBodySchema>

/** 批改记录列表查询参数 */
const recordsQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(50).default(20),
  offset: z.coerce.number().int().min(0).default(0),
  subject: z.string().max(64).optional(),
})

const recordIdParamsSchema = z.object({ id: z.string().uuid() })

/** 学情分析 / 学业报告时间窗(天) */
const insightQuerySchema = z.object({
  days: z.coerce.number().int().min(1).max(3650).default(90),
})

/** 逐题明细(与 ai-service /api/ai-marking/grade 对齐,字段缺失按安全缺省) */
interface AiMarkingItem {
  question: string
  studentAnswer: string
  correctAnswer: string
  verdict: string
  score: number
  comment: string
  errorType: string
}

interface AiMarkingResult {
  score: number
  comment: string
  strengths: string[]
  weaknesses: string[]
  suggestions: string[]
  maxScore: number
  items: AiMarkingItem[]
  model: string
  modelFallback?: boolean
  error?: string
}

function asNumber(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback
}

function asStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return []
  const out: string[] = []
  for (const item of value) {
    if (typeof item === 'string') out.push(item)
  }
  return out
}

function toMarkingItems(value: unknown, maxScore: number): AiMarkingItem[] {
  if (!Array.isArray(value)) return []
  const out: AiMarkingItem[] = []
  for (const raw of value.slice(0, 50)) {
    if (raw === null || typeof raw !== 'object') continue
    const r = raw as Record<string, unknown>
    const score = asNumber(r['score'], 0)
    out.push({
      question: asString(r['question']),
      studentAnswer: asString(r['studentAnswer']),
      correctAnswer: asString(r['correctAnswer']),
      verdict: asString(r['verdict']),
      score: Math.max(0, Math.min(maxScore, score)),
      comment: asString(r['comment']),
      errorType: asString(r['errorType']),
    })
  }
  return out
}

function toMarkingResult(payload: unknown, fallbackMaxScore: number): AiMarkingResult {
  const record: Record<string, unknown> =
    payload !== null && typeof payload === 'object' ? (payload as Record<string, unknown>) : {}
  const maxScore = asNumber(record['maxScore'], fallbackMaxScore)
  const result: AiMarkingResult = {
    score: asNumber(record['score'], 0),
    comment: asString(record['comment']),
    strengths: asStringArray(record['strengths']),
    weaknesses: asStringArray(record['weaknesses']),
    suggestions: asStringArray(record['suggestions']),
    maxScore,
    items: toMarkingItems(record['items'], maxScore),
    model: asString(record['model']),
  }
  if (record['modelFallback'] === true) result.modelFallback = true
  const err = record['error']
  if (typeof err === 'string' && err.length > 0) {
    result.error = err
  }
  return result
}

/** 只把站内图片地址入库;data URI(base64)体积大且会过期,不落库。 */
function persistableImageUrls(images: string[] | undefined): string[] {
  if (!images) return []
  return images.filter((url) => /^(https?:\/\/|\/uploads\/)/i.test(url)).slice(0, 6)
}

/**
 * 批改成功后落一条 ai_marking_record(2026-12-22 闭环:记录 → 学情分析 → 学业报告)。
 * 落库失败不影响本次批改结果(记日志、不伪造 recordId)。
 */
async function saveMarkingRecord(
  userId: string,
  body: GradeBody,
  result: AiMarkingResult,
  log: FastifyRequest['log'],
): Promise<string | null> {
  try {
    const subject = body.subject?.trim() || null
    const question = body.question?.trim() || null
    const title = (
      subject ? `${subject}作业批改` : question ? question.slice(0, 40) : 'AI 批改'
    ).slice(0, 200)
    const [row] = await db
      .insert(aiMarkingRecord)
      .values({
        userId,
        kind: (body.images?.length ?? 0) > 0 ? 'photo' : 'text',
        subject,
        gradeLevel: body.gradeLevel?.trim() || null,
        title,
        question,
        studentAnswer: body.studentAnswer?.trim() || null,
        referenceAnswer: body.referenceAnswer?.trim() || null,
        images: persistableImageUrls(body.images),
        maxScore: result.maxScore,
        score: result.score,
        comment: result.comment,
        strengths: result.strengths,
        weaknesses: result.weaknesses,
        suggestions: result.suggestions,
        items: result.items,
        model: result.model || null,
      })
      .returning({ id: aiMarkingRecord.id })
    return row?.id ?? null
  } catch (e) {
    log.error({ err: e }, 'ai-marking record persist failed')
    return null
  }
}

export const aiMarkingProxyRoutes: FastifyPluginAsync = async (server) => {
  server.addHook('preHandler', async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      await authenticate(request)
    } catch (e) {
      const statusCode =
        e !== null && typeof e === 'object' && 'statusCode' in e
          ? Number((e as { statusCode: unknown }).statusCode) || 401
          : 401
      // 必须 return reply,防止 handler 在未认证时继续执行(与 ai-tutor-routes.ts 同形)
      return reply
        .status(statusCode)
        .send(error(statusCode, toUserFriendlyMessage(e) || '需要登录'))
    }
  })

  /**
   * 视觉可用模型清单(GET /api/ai-marking/models)。
   *
   * 拍照批改的模型选择器只认这一条来源:ai-service 从 default_models.json 现读
   * `caps.supports_vision`,不在此处另抄一份模型表(单一真相源)。
   */
  server.get('/ai-marking/models', async (request, reply) => {
    try {
      // 浏览器用 auth_token cookie 登录时,request.headers.authorization 为空,
      // aiServiceFetch 不会注入任何凭证 ⇒ ai-service 恒 401(实测 cookie 会话下 401)。
      // 这里改用系统令牌版:ai-service 只认 JWT,system-worker 有权读模型清单。
      // 个人号池算力归属（2026-12-22 李总定规「批改必须用自己个人账户的算力」）：
      // poolUserId 只由这里按登录态注入，覆盖客户端自报值，ai-service 只认它来决定用谁的个人号池。
      const modelsPath = request.userId
        ? `/api/ai-marking/models?poolUserId=${encodeURIComponent(request.userId)}`
        : '/api/ai-marking/models'
      const upstream = await aiServiceSystemFetch(modelsPath, { method: 'GET' }, 20_000)
      const text = await upstream.text()
      let payload: unknown = text
      if ((upstream.headers.get('content-type') ?? '').includes('application/json')) {
        try {
          payload = JSON.parse(text) as unknown
        } catch {
          // 保留原始 text
        }
      }
      if (!upstream.ok) {
        return reply.status(upstream.status).send(error(upstream.status, '视觉模型清单获取失败'))
      }
      return reply.status(200).send(success(payload))
    } catch (e) {
      request.log.error({ err: e }, 'ai-marking models proxy failed')
      reply.status(502).send(error(502, 'ai-service unavailable'))
    }
  })

  server.post('/ai-marking/grade', async (request, reply) => {
    const body: GradeBody = parseOrThrow(gradeBodySchema, request.body)
    const fallbackMaxScore = body.maxScore ?? 100
    try {
      const upstreamImages = await inlineLocalUploadImages(body.images)
      // 同上:系统令牌调用;拍照批改在 ai-service 侧有 150s 多档轮转预算,
      // 这里 deadline 抬到 170s,不能被默认 60s 拦腰截断(视觉模型单档就要 20-40s)。
      const upstream = await aiServiceSystemFetch(
        '/api/ai-marking/grade',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(
            request.userId
              ? { ...body, images: upstreamImages, poolUserId: request.userId }
              : { ...body, images: upstreamImages },
          ),
        },
        170_000,
      )
      const text = await upstream.text()
      let payload: unknown = text
      const ct = upstream.headers.get('content-type') ?? ''
      if (ct.includes('application/json')) {
        try {
          payload = JSON.parse(text) as unknown
        } catch {
          // 保留原始 text
        }
      }
      if (upstream.ok) {
        const result = toMarkingResult(payload, fallbackMaxScore)
        const recordId =
          !result.error && request.userId
            ? await saveMarkingRecord(request.userId, body, result, request.log)
            : null
        return reply
          .status(upstream.status)
          .send(success(recordId ? { ...result, recordId } : result))
      }
      const record: Record<string, unknown> =
        payload !== null && typeof payload === 'object' ? (payload as Record<string, unknown>) : {}
      const detail = record['detail']
      reply
        .status(upstream.status)
        .send(
          error(upstream.status, typeof detail === 'string' && detail ? detail : 'AI 批改请求失败'),
        )
    } catch (e) {
      if (e instanceof MarkingImageInputError) {
        return reply.status(400).send(error(400, e.message))
      }
      request.log.error({ err: e }, 'ai-marking proxy failed')
      reply.status(502).send(error(502, 'ai-service unavailable'))
    }
  })

  // ===========================================================================
  // 批改记录 / 学情分析 / 学业报告(2026-12-22 闭环,全部只读本人数据)
  // ===========================================================================

  server.get('/ai-marking/records', async (request, reply) => {
    const parsed = recordsQuerySchema.safeParse(request.query)
    if (!parsed.success) {
      return reply.status(400).send(error(400, '查询参数不合法'))
    }
    const { limit, offset } = parsed.data
    const subject = parsed.data.subject?.trim()
    const filters = [eq(aiMarkingRecord.userId, request.userId!)]
    if (subject) filters.push(eq(aiMarkingRecord.subject, subject))
    try {
      const rows = await dbRead
        .select({
          id: aiMarkingRecord.id,
          kind: aiMarkingRecord.kind,
          subject: aiMarkingRecord.subject,
          gradeLevel: aiMarkingRecord.gradeLevel,
          title: aiMarkingRecord.title,
          score: aiMarkingRecord.score,
          maxScore: aiMarkingRecord.maxScore,
          comment: aiMarkingRecord.comment,
          items: aiMarkingRecord.items,
          images: aiMarkingRecord.images,
          model: aiMarkingRecord.model,
          createdAt: aiMarkingRecord.createdAt,
        })
        .from(aiMarkingRecord)
        .where(and(...filters))
        .orderBy(desc(aiMarkingRecord.createdAt))
        .limit(limit)
        .offset(offset)
      const [countRow] = await dbRead
        .select({ count: sql<number>`count(*)::int` })
        .from(aiMarkingRecord)
        .where(and(...filters))
      const items = rows.map((row) => {
        const rawItems = Array.isArray(row.items) ? row.items : []
        let wrongCount = 0
        for (const item of rawItems) {
          const verdict = asString((item as unknown as Record<string, unknown>)?.['verdict'])
          if (verdict.includes('错') || verdict.includes('部分')) wrongCount += 1
        }
        const maxScore = Number(row.maxScore) || 100
        return {
          id: row.id,
          kind: row.kind,
          subject: row.subject,
          gradeLevel: row.gradeLevel,
          title: row.title,
          score: Number(row.score) || 0,
          maxScore,
          rate: Math.round(((Number(row.score) || 0) / maxScore) * 1000) / 10,
          comment: row.comment,
          itemCount: rawItems.length,
          wrongCount,
          cover: Array.isArray(row.images) && row.images.length > 0 ? row.images[0] : null,
          model: row.model,
          createdAt: row.createdAt,
        }
      })
      return reply.send(success({ items, total: countRow?.count ?? 0, limit, offset }))
    } catch (e) {
      request.log.error({ err: e }, 'ai-marking records query failed')
      return reply.status(500).send(error(500, '批改记录读取失败'))
    }
  })

  server.get('/ai-marking/records/:id', async (request, reply) => {
    const parsed = recordIdParamsSchema.safeParse(request.params)
    if (!parsed.success) {
      return reply.status(400).send(error(400, '记录 ID 不合法'))
    }
    try {
      const [row] = await dbRead
        .select()
        .from(aiMarkingRecord)
        .where(
          and(eq(aiMarkingRecord.id, parsed.data.id), eq(aiMarkingRecord.userId, request.userId!)),
        )
        .limit(1)
      if (!row) return reply.status(404).send(error(404, '批改记录不存在'))
      return reply.send(success({ record: row }))
    } catch (e) {
      request.log.error({ err: e }, 'ai-marking record detail failed')
      return reply.status(500).send(error(500, '批改记录读取失败'))
    }
  })

  server.delete('/ai-marking/records/:id', async (request, reply) => {
    const parsed = recordIdParamsSchema.safeParse(request.params)
    if (!parsed.success) {
      return reply.status(400).send(error(400, '记录 ID 不合法'))
    }
    try {
      const [row] = await db
        .delete(aiMarkingRecord)
        .where(
          and(eq(aiMarkingRecord.id, parsed.data.id), eq(aiMarkingRecord.userId, request.userId!)),
        )
        .returning({ id: aiMarkingRecord.id })
      if (!row) return reply.status(404).send(error(404, '批改记录不存在'))
      return reply.send(success({ id: row.id, deleted: true }))
    } catch (e) {
      request.log.error({ err: e }, 'ai-marking record delete failed')
      return reply.status(500).send(error(500, '批改记录删除失败'))
    }
  })

  /** 取时间窗内的批改记录,喂给 buildMarkingInsight(学情分析与学业报告共用) */
  async function loadInsightRecords(userId: string, days: number): Promise<MarkingRecordInput[]> {
    const since = new Date(Date.now() - days * 24 * 60 * 60 * 1000)
    return dbRead
      .select({
        id: aiMarkingRecord.id,
        subject: aiMarkingRecord.subject,
        score: aiMarkingRecord.score,
        maxScore: aiMarkingRecord.maxScore,
        items: aiMarkingRecord.items,
        strengths: aiMarkingRecord.strengths,
        weaknesses: aiMarkingRecord.weaknesses,
        comment: aiMarkingRecord.comment,
        createdAt: aiMarkingRecord.createdAt,
      })
      .from(aiMarkingRecord)
      .where(and(eq(aiMarkingRecord.userId, userId), gte(aiMarkingRecord.createdAt, since)))
      .orderBy(aiMarkingRecord.createdAt)
  }

  server.get('/ai-marking/analysis', async (request, reply) => {
    const parsed = insightQuerySchema.safeParse(request.query)
    if (!parsed.success) {
      return reply.status(400).send(error(400, '查询参数不合法'))
    }
    const days = parsed.data.days
    try {
      const records = await loadInsightRecords(request.userId!, days)
      const insight = buildMarkingInsight(records)
      return reply.send(
        success({
          days,
          from: new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString(),
          generatedAt: new Date().toISOString(),
          ...insight,
        }),
      )
    } catch (e) {
      request.log.error({ err: e }, 'ai-marking analysis failed')
      return reply.status(500).send(error(500, '学情分析生成失败'))
    }
  })

  server.get('/ai-marking/report', async (request, reply) => {
    const parsed = insightQuerySchema.safeParse(request.query)
    if (!parsed.success) {
      return reply.status(400).send(error(400, '查询参数不合法'))
    }
    const days = parsed.data.days
    const now = new Date()
    try {
      const records = await loadInsightRecords(request.userId!, days)
      const insight = buildMarkingInsight(records)
      return reply.send(
        success({
          period: {
            days,
            from: new Date(now.getTime() - days * 24 * 60 * 60 * 1000).toISOString(),
            to: now.toISOString(),
          },
          generatedAt: now.toISOString(),
          ...insight,
        }),
      )
    } catch (e) {
      request.log.error({ err: e }, 'ai-marking report failed')
      return reply.status(500).send(error(500, '学业报告生成失败'))
    }
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
