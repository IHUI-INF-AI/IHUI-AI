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
import type { FastifyPluginAsync, FastifyReply, FastifyRequest } from 'fastify'
import { z } from 'zod'

import { authenticate } from '../plugins/auth.js'
import { aiServiceSystemFetch } from '../utils/ai-service-fetch.js'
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

function asString(value: unknown): string {
  return typeof value === 'string' ? value : ''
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
      const upstream = await aiServiceSystemFetch(
        '/api/ai-marking/models',
        { method: 'GET' },
        20_000,
      )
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
      // 同上:系统令牌调用;拍照批改在 ai-service 侧有 150s 多档轮转预算,
      // 这里 deadline 抬到 170s,不能被默认 60s 拦腰截断(视觉模型单档就要 20-40s)。
      const upstream = await aiServiceSystemFetch(
        '/api/ai-marking/grade',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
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
        return reply
          .status(upstream.status)
          .send(success(toMarkingResult(payload, fallbackMaxScore)))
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
      request.log.error({ err: e }, 'ai-marking proxy failed')
      reply.status(502).send(error(502, 'ai-service unavailable'))
    }
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
