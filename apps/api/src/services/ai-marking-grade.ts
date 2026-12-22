// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

/**
 * AI 批改服务端单一执行入口。
 *
 * 复用范围:
 * - HTTP 代理路由 POST /api/ai-marking/grade（页面/工具调用）；
 * - 主对话输入框确定性直执行（pool-chat-stream 在进入模型前直接调用本函数）。
 *
 * 两条入口都落到同一 ai-service /api/ai-marking/grade、同一 ai_marking_record 落库，
 * 算力仍由 ai-service 按登录用户个人号池选择（零付费、不扣智汇值）。
 */
import { aiMarkingRecord } from '@ihui/database'
import type { FastifyRequest } from 'fastify'

import { db } from '../db/index.js'
import { aiServiceSystemFetch } from '../utils/ai-service-fetch.js'
import { inlineLocalUploadImages } from '../utils/ai-marking-image-input.js'

export interface AiMarkingGradeInput {
  subject?: string
  question?: string
  studentAnswer?: string
  referenceAnswer?: string
  maxScore?: number
  images?: string[]
  model?: string
  gradeLevel?: string
}

export interface AiMarkingItem {
  question: string
  studentAnswer: string
  correctAnswer: string
  verdict: string
  score: number
  comment: string
  errorType: string
}

export interface AiMarkingResult {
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

export class AiMarkingUpstreamError extends Error {
  constructor(
    public readonly status: number,
    message: string,
  ) {
    super(message)
    this.name = 'AiMarkingUpstreamError'
  }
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
  if (typeof err === 'string' && err.length > 0) result.error = err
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
  body: AiMarkingGradeInput,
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

export async function runAiMarkingGrade(
  userId: string | undefined,
  body: AiMarkingGradeInput,
  log: FastifyRequest['log'],
): Promise<{ result: AiMarkingResult; recordId: string | null }> {
  const fallbackMaxScore = body.maxScore ?? 100
  const upstreamImages = await inlineLocalUploadImages(body.images)
  // 系统令牌调用;拍照批改在 ai-service 侧有 150s 多档轮转预算,
  // 这里 deadline 抬到 170s,不能被默认 60s 拦腰截断(视觉模型单档就要 20-40s)。
  const upstream = await aiServiceSystemFetch(
    '/api/ai-marking/grade',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(
        userId
          ? { ...body, images: upstreamImages, poolUserId: userId }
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
  if (!upstream.ok) {
    const record: Record<string, unknown> =
      payload !== null && typeof payload === 'object' ? (payload as Record<string, unknown>) : {}
    const detail = record['detail']
    throw new AiMarkingUpstreamError(
      upstream.status,
      typeof detail === 'string' && detail ? detail : 'AI 批改请求失败',
    )
  }
  const result = toMarkingResult(payload, fallbackMaxScore)
  const recordId =
    !result.error && userId ? await saveMarkingRecord(userId, body, result, log) : null
  return { result, recordId }
}
