// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 健康板块（AI 健康）用户侧 API：健康档案、指标流水（手动 + 设备同步）、健康智能体对话。
// 路由前缀：/api/health（由 user 组合根挂载，统一走 userAuthPreHandler 鉴权）。
//
// 设计要点：
// - 指标词典 / 参考范围 / 摘要算法全部来自 @ihui/shared/health，前后端单一真相源；本文件只做持久化与 LLM 编排。
// - 设备同步（Health Connect / HealthKit）走 /health/records/batch，按 (user_id, source, external_id) 幂等 upsert。
// - /health/chat 与 ai-career-advice 同口径：平台配额闸 → 预检冻结积分 → aiServiceFetch('/api/llm/complete') → 记账结算。

import type { FastifyPluginAsync } from 'fastify'
import { z } from 'zod'
import { and, desc, eq, gte, ne, sql } from 'drizzle-orm'
import { healthProfiles, healthRecords } from '@ihui/database'
import {
  HEALTH_METRIC_BY_KEY,
  HEALTH_REPORT_METRIC,
  buildHealthFallbackReply,
  buildHealthChatSystemPrompt,
  buildLocalHealthDeepAnalysis,
  buildHealthReportContent,
  buildMetricsContext,
  isAutoRecordableHealthMessage,
  isHealthMetricKey,
  parseHealthChatResponse,
  parseHealthReportContent,
  resolveStructureBrief,
  serializeHealthReportContent,
  summarizeHealthRecords,
  type HealthMetricKey,
  type HealthProfile,
  type HealthRecord,
  type HealthRecordSource,
  type HealthReport,
  type HealthReportDeepAnalysis,
  type HealthSummary,
  type AnatomySelection,
} from '@ihui/shared/health'
import { success, error } from '../../utils/response.js'
import { db } from '../../db/index.js'
import { authenticate } from '../../plugins/auth.js'
import { aiServiceFetch, AiServiceTimeoutError } from '../../utils/ai-service-fetch.js'
import { resolveDefaultChatModel } from '../../utils/retired-providers.js'
import { recordAiCost } from '../../plugins/ai-cost.js'
import { estimateTokens } from '../../services/context-manager-service.js'
import {
  ensureLlmPointsBalance,
  settleLlmPointsUsage,
  DEFAULT_MAX_COMPLETION_TOKENS,
} from '../../services/ai-points-billing.js'
import { checkPlatformKeyQuota } from './ai-capabilities-routes.js'

const RECORD_SOURCES = [
  'manual',
  'ai_chat',
  'health_connect',
  'healthkit',
  'wearable',
  'import',
] as const

const selectionSchema = z.object({
  kind: z.enum(['anatomy', 'meridian', 'fascia']),
  id: z.string().min(1).max(160),
})

const recordInputSchema = z.object({
  metric: z.string().min(1).max(24),
  value: z.number().finite().optional().nullable(),
  valueText: z.string().max(2000).optional().nullable(),
  measuredAt: z.string().min(8),
  source: z.enum(RECORD_SOURCES).optional().default('manual'),
  externalId: z.string().max(160).optional().nullable(),
  note: z.string().max(1000).optional().nullable(),
})

const batchSchema = z.object({
  source: z.enum(RECORD_SOURCES).default('health_connect'),
  records: z.array(recordInputSchema).min(1).max(500),
})

const profileSchema = z.object({
  heightCm: z.number().min(50).max(260).nullable().optional(),
  birthYear: z.number().int().min(1900).max(2100).nullable().optional(),
  sex: z.enum(['male', 'female', 'other']).nullable().optional(),
  bloodType: z.string().max(8).nullable().optional(),
  allergies: z.string().max(1000).nullable().optional(),
  chronicConditions: z.string().max(1000).nullable().optional(),
  medications: z.string().max(1000).nullable().optional(),
  familyHistory: z.string().max(1000).nullable().optional(),
})

const chatSchema = z.object({
  message: z.string().trim().min(1).max(2000),
  selection: selectionSchema.nullable().optional(),
  history: z
    .array(
      z.object({
        role: z.enum(['user', 'assistant']),
        content: z.string().min(1).max(2000),
      }),
    )
    .max(8)
    .optional()
    .default([]),
})

interface NormalizedRecordInput {
  metric: HealthMetricKey
  value: number | null
  valueText: string | null
  unit: string
  measuredAt: Date
  source: HealthRecordSource
  externalId: string | null
  note: string | null
}

function normalizeRecordInput(
  input: z.infer<typeof recordInputSchema>,
  forcedSource?: HealthRecordSource,
): { ok: true; value: NormalizedRecordInput } | { ok: false; message: string } {
  if (!isHealthMetricKey(input.metric)) {
    return { ok: false, message: `不支持的指标：${input.metric}` }
  }
  const def = HEALTH_METRIC_BY_KEY[input.metric]
  const measuredAt = new Date(input.measuredAt)
  if (Number.isNaN(measuredAt.getTime())) {
    return { ok: false, message: '测量时间格式不正确' }
  }
  const source = (forcedSource ?? input.source ?? 'manual') as HealthRecordSource
  const externalId = input.externalId?.trim() ? input.externalId.trim() : null
  if (source !== 'manual' && !externalId) {
    return { ok: false, message: '设备同步记录必须带 externalId 以便去重' }
  }
  if (def.text) {
    const text = input.valueText?.trim()
    if (!text) return { ok: false, message: `${def.zhName}需要填写文字描述` }
    return {
      ok: true,
      value: {
        metric: input.metric,
        value: null,
        valueText: text,
        unit: '',
        measuredAt,
        source,
        externalId,
        note: input.note?.trim() || null,
      },
    }
  }
  if (typeof input.value !== 'number' || !Number.isFinite(input.value)) {
    return { ok: false, message: `${def.zhName}需要填写数值` }
  }
  if ((def.min !== null && input.value < def.min) || (def.max !== null && input.value > def.max)) {
    return {
      ok: false,
      message: `${def.zhName}数值超出合理范围（${def.min}–${def.max}${def.unit}）`,
    }
  }
  return {
    ok: true,
    value: {
      metric: input.metric,
      value: input.value,
      valueText: null,
      unit: def.unit,
      measuredAt,
      source,
      externalId,
      note: input.note?.trim() || null,
    },
  }
}

type HealthRecordRowLike = {
  id: string
  metric: string
  value: number | null
  valueText: string | null
  unit: string
  measuredAt: Date
  source: string
  note: string | null
  createdAt?: Date
}

function toSharedRecord(row: HealthRecordRowLike): HealthRecord {
  return {
    id: row.id,
    metric: row.metric as HealthMetricKey,
    value: row.value,
    valueText: row.valueText,
    unit: row.unit,
    measuredAt: row.measuredAt.toISOString(),
    source: (row.source as HealthRecordSource) ?? 'manual',
    note: row.note,
    createdAt: row.createdAt?.toISOString(),
  }
}

function toSharedProfile(row: typeof healthProfiles.$inferSelect | undefined): HealthProfile {
  if (!row) {
    return {
      heightCm: null,
      birthYear: null,
      sex: null,
      bloodType: null,
      allergies: null,
      chronicConditions: null,
      medications: null,
      familyHistory: null,
    }
  }
  return {
    heightCm: row.heightCm,
    birthYear: row.birthYear,
    sex: (row.sex as HealthProfile['sex']) ?? null,
    bloodType: row.bloodType,
    allergies: row.allergies,
    chronicConditions: row.chronicConditions,
    medications: row.medications,
    familyHistory: row.familyHistory,
    updatedAt: row.updatedAt.toISOString(),
  }
}

function describeProfile(profile: HealthProfile): string {
  const bits: string[] = []
  if (profile.sex)
    bits.push(`性别：${profile.sex === 'male' ? '男' : profile.sex === 'female' ? '女' : '其他'}`)
  if (profile.heightCm) bits.push(`身高：${profile.heightCm} cm`)
  if (profile.birthYear) bits.push(`出生年：${profile.birthYear}`)
  if (profile.bloodType) bits.push(`血型：${profile.bloodType}`)
  if (profile.allergies) bits.push(`过敏史：${profile.allergies}`)
  if (profile.chronicConditions) bits.push(`慢性病/既往史：${profile.chronicConditions}`)
  if (profile.medications) bits.push(`正在用药：${profile.medications}`)
  if (profile.familyHistory) bits.push(`家族史：${profile.familyHistory}`)
  return bits.join('；') || '未填写'
}

async function loadRecords(userId: string, since: Date, limit = 500): Promise<HealthRecord[]> {
  const rows = await db
    .select()
    .from(healthRecords)
    .where(
      and(
        eq(healthRecords.userId, userId),
        gte(healthRecords.measuredAt, since),
        ne(healthRecords.metric, HEALTH_REPORT_METRIC),
      ),
    )
    .orderBy(desc(healthRecords.measuredAt))
    .limit(limit)
  return rows.map((r) => toSharedRecord(r as HealthRecordRowLike))
}

async function loadHealthReports(userId: string, limit = 20): Promise<HealthReport[]> {
  const rows = await db
    .select()
    .from(healthRecords)
    .where(and(eq(healthRecords.userId, userId), eq(healthRecords.metric, HEALTH_REPORT_METRIC)))
    .orderBy(desc(healthRecords.measuredAt))
    .limit(limit)
  const reports: HealthReport[] = []
  for (const row of rows) {
    const content = parseHealthReportContent(row.valueText)
    if (!content) continue
    reports.push({ ...content, id: row.id, createdAt: row.measuredAt.toISOString() })
  }
  return reports
}

// 健康对话自动落库：把用户发出的有效症状/问题写成一条 symptom 流水（source=ai_chat），
// 这样用户不用再手动录入，健康跟踪与后续对话上下文都能直接读到。
async function autoRecordChatMessage(
  userId: string,
  message: string,
  brief: { zhName: string } | null,
  requestId: string,
): Promise<{ id: string; measuredAt: Date } | null> {
  if (!isAutoRecordableHealthMessage(message)) return null
  try {
    const measuredAt = new Date()
    const [row] = await db
      .insert(healthRecords)
      .values({
        userId,
        metric: 'symptom',
        value: null,
        valueText: message.trim(),
        unit: '',
        measuredAt,
        source: 'ai_chat',
        externalId: `chat:${requestId}`,
        note: brief ? `AI 问诊 · ${brief.zhName}` : 'AI 问诊',
      })
      .returning({ id: healthRecords.id })
    return row?.id ? { id: row.id, measuredAt } : null
  } catch {
    // 自动记录失败不阻断问答，响应里 autoRecorded=false 让客户端如实呈现。
    return null
  }
}

// 每次有效健康问答后自动生成一份结构化报告，复用 health_records（metric=ai_report）持久化，
// 不新增表/迁移；同一次请求按 report:<requestId> 幂等，不影响普通指标与趋势口径。
async function autoCreateHealthReport(input: {
  userId: string
  requestId: string
  question: string
  answer: string
  model: string | null
  fallback: boolean
  structureName: string | null
  profile: HealthProfile
  summary: HealthSummary
  records: HealthRecord[]
  currentSymptom: { text: string; measuredAt: string } | null
  deep?: HealthReportDeepAnalysis | null
}): Promise<HealthReport | null> {
  if (!isAutoRecordableHealthMessage(input.question)) return null
  try {
    const content = buildHealthReportContent({
      question: input.question,
      answer: input.answer,
      model: input.model,
      fallback: input.fallback,
      structureName: input.structureName,
      profile: input.profile,
      summary: input.summary,
      records: input.records,
      currentSymptom: input.currentSymptom,
      deep: input.deep ?? null,
    })
    const measuredAt = new Date()
    const [row] = await db
      .insert(healthRecords)
      .values({
        userId: input.userId,
        metric: HEALTH_REPORT_METRIC,
        value: null,
        valueText: serializeHealthReportContent(content),
        unit: '',
        measuredAt,
        source: 'ai_chat',
        externalId: `report:${input.requestId}`,
        note: input.structureName ? `AI 健康报告 · ${input.structureName}` : 'AI 健康报告',
      })
      .returning({ id: healthRecords.id, measuredAt: healthRecords.measuredAt })
    return row ? { ...content, id: row.id, createdAt: row.measuredAt.toISOString() } : null
  } catch {
    return null
  }
}

const healthRoutes: FastifyPluginAsync = async (server) => {
  // ───────────────────────── 健康档案 ─────────────────────────
  server.get('/health/profile', async (request, reply) => {
    try {
      await authenticate(request)
    } catch (e) {
      const statusCode = (e as Error & { statusCode?: number }).statusCode ?? 401
      return reply.status(statusCode).send(error(statusCode, (e as Error).message || '请先登录'))
    }
    const userId = request.userId
    if (!userId) return reply.status(401).send(error(401, '请先登录'))
    const [row] = await db
      .select()
      .from(healthProfiles)
      .where(eq(healthProfiles.userId, userId))
      .limit(1)
    return reply.send(success({ profile: toSharedProfile(row) }))
  })

  server.put('/health/profile', async (request, reply) => {
    try {
      await authenticate(request)
    } catch (e) {
      const statusCode = (e as Error & { statusCode?: number }).statusCode ?? 401
      return reply.status(statusCode).send(error(statusCode, (e as Error).message || '请先登录'))
    }
    const userId = request.userId
    if (!userId) return reply.status(401).send(error(401, '请先登录'))
    const parsed = profileSchema.safeParse(request.body ?? {})
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    const input = parsed.data
    const now = new Date()
    const patch = {
      heightCm: input.heightCm ?? null,
      birthYear: input.birthYear ?? null,
      sex: input.sex ?? null,
      bloodType: input.bloodType ?? null,
      allergies: input.allergies ?? null,
      chronicConditions: input.chronicConditions ?? null,
      medications: input.medications ?? null,
      familyHistory: input.familyHistory ?? null,
      updatedAt: now,
    }
    const [row] = await db
      .insert(healthProfiles)
      .values({ userId, ...patch })
      .onConflictDoUpdate({ target: healthProfiles.userId, set: patch })
      .returning()
    return reply.send(success({ profile: toSharedProfile(row) }))
  })

  // ───────────────────────── 指标流水 ─────────────────────────
  server.get('/health/overview', async (request, reply) => {
    try {
      await authenticate(request)
    } catch (e) {
      const statusCode = (e as Error & { statusCode?: number }).statusCode ?? 401
      return reply.status(statusCode).send(error(statusCode, (e as Error).message || '请先登录'))
    }
    const userId = request.userId
    if (!userId) return reply.status(401).send(error(401, '请先登录'))
    const daysRaw = Number((request.query as { days?: string } | undefined)?.days ?? 30)
    const days = Number.isFinite(daysRaw) ? Math.min(365, Math.max(1, Math.floor(daysRaw))) : 30
    const since = new Date(Date.now() - days * 24 * 60 * 60 * 1000)

    const [[profileRow], records, trendRecords, reports] = await Promise.all([
      db.select().from(healthProfiles).where(eq(healthProfiles.userId, userId)).limit(1),
      loadRecords(userId, since, 500),
      loadRecords(userId, new Date(Date.now() - 90 * 24 * 60 * 60 * 1000), 500),
      loadHealthReports(userId, 10),
    ])
    const summary = summarizeHealthRecords(records)
    const longSummary = summarizeHealthRecords(trendRecords)
    // 30 天均值用近 90 天里最近 30 天的数据并不等价；趋势统一用 30 天窗口的 summary，
    // 这里额外给出「近 90 天记录条数」供档案页展示历史厚度。
    return reply.send(
      success({
        profile: toSharedProfile(profileRow),
        records,
        summary,
        reports,
        historyRecordCount: longSummary.recordCount,
        days,
      }),
    )
  })

  server.get('/health/reports', async (request, reply) => {
    try {
      await authenticate(request)
    } catch (e) {
      const statusCode = (e as Error & { statusCode?: number }).statusCode ?? 401
      return reply.status(statusCode).send(error(statusCode, (e as Error).message || '请先登录'))
    }
    const userId = request.userId
    if (!userId) return reply.status(401).send(error(401, '请先登录'))
    const limitRaw = Number((request.query as { limit?: string } | undefined)?.limit ?? 20)
    const limit = Number.isFinite(limitRaw) ? Math.min(50, Math.max(1, Math.floor(limitRaw))) : 20
    const list = await loadHealthReports(userId, limit)
    return reply.send(success({ list }))
  })

  server.delete('/health/reports/:id', async (request, reply) => {
    try {
      await authenticate(request)
    } catch (e) {
      const statusCode = (e as Error & { statusCode?: number }).statusCode ?? 401
      return reply.status(statusCode).send(error(statusCode, (e as Error).message || '请先登录'))
    }
    const userId = request.userId
    if (!userId) return reply.status(401).send(error(401, '请先登录'))
    const id = (request.params as { id?: string }).id
    const uuidRe = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
    if (!id || !uuidRe.test(id)) return reply.status(400).send(error(400, '报告 ID 不合法'))
    const deleted = await db
      .delete(healthRecords)
      .where(
        and(
          eq(healthRecords.id, id),
          eq(healthRecords.userId, userId),
          eq(healthRecords.metric, HEALTH_REPORT_METRIC),
        ),
      )
      .returning({ id: healthRecords.id })
    if (!deleted.length) return reply.status(404).send(error(404, '报告不存在'))
    return reply.send(success({ deleted: true }))
  })

  server.get('/health/records', async (request, reply) => {
    try {
      await authenticate(request)
    } catch (e) {
      const statusCode = (e as Error & { statusCode?: number }).statusCode ?? 401
      return reply.status(statusCode).send(error(statusCode, (e as Error).message || '请先登录'))
    }
    const userId = request.userId
    if (!userId) return reply.status(401).send(error(401, '请先登录'))
    const q =
      (request.query as
        { metric?: string; from?: string; to?: string; limit?: string } | undefined) ?? {}
    const limitRaw = Number(q.limit ?? 100)
    const limit = Number.isFinite(limitRaw) ? Math.min(200, Math.max(1, Math.floor(limitRaw))) : 100
    const conds = [eq(healthRecords.userId, userId), ne(healthRecords.metric, HEALTH_REPORT_METRIC)]
    if (q.metric && isHealthMetricKey(q.metric)) conds.push(eq(healthRecords.metric, q.metric))
    if (q.from) {
      const from = new Date(q.from)
      if (!Number.isNaN(from.getTime())) conds.push(gte(healthRecords.measuredAt, from))
    }
    const rows = await db
      .select()
      .from(healthRecords)
      .where(and(...conds))
      .orderBy(desc(healthRecords.measuredAt))
      .limit(limit)
    let list = rows.map((r) => toSharedRecord(r as HealthRecordRowLike))
    if (q.to) {
      const to = new Date(q.to)
      if (!Number.isNaN(to.getTime())) list = list.filter((r) => new Date(r.measuredAt) <= to)
    }
    return reply.send(success({ list }))
  })

  server.post('/health/records', async (request, reply) => {
    try {
      await authenticate(request)
    } catch (e) {
      const statusCode = (e as Error & { statusCode?: number }).statusCode ?? 401
      return reply.status(statusCode).send(error(statusCode, (e as Error).message || '请先登录'))
    }
    const userId = request.userId
    if (!userId) return reply.status(401).send(error(401, '请先登录'))
    const parsed = recordInputSchema.safeParse(request.body ?? {})
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    const normalized = normalizeRecordInput(parsed.data)
    if (!normalized.ok) return reply.status(400).send(error(400, normalized.message))
    const n = normalized.value
    if (n.externalId) {
      const [row] = await db
        .insert(healthRecords)
        .values({
          userId,
          metric: n.metric,
          value: n.value,
          valueText: n.valueText,
          unit: n.unit,
          measuredAt: n.measuredAt,
          source: n.source,
          externalId: n.externalId,
          note: n.note,
        })
        .onConflictDoUpdate({
          target: [healthRecords.userId, healthRecords.source, healthRecords.externalId],
          set: {
            value: n.value,
            valueText: n.valueText,
            unit: n.unit,
            measuredAt: n.measuredAt,
            note: n.note,
            updatedAt: new Date(),
          },
        })
        .returning()
      return reply.status(201).send(success({ record: toSharedRecord(row as HealthRecordRowLike) }))
    }
    const [row] = await db
      .insert(healthRecords)
      .values({
        userId,
        metric: n.metric,
        value: n.value,
        valueText: n.valueText,
        unit: n.unit,
        measuredAt: n.measuredAt,
        source: n.source,
        externalId: null,
        note: n.note,
      })
      .returning()
    return reply.status(201).send(success({ record: toSharedRecord(row as HealthRecordRowLike) }))
  })

  // 设备批量同步（RN 端从 Health Connect / HealthKit 读取后回传）：幂等 upsert，重复推送不会产生重复记录。
  server.post('/health/records/batch', async (request, reply) => {
    try {
      await authenticate(request)
    } catch (e) {
      const statusCode = (e as Error & { statusCode?: number }).statusCode ?? 401
      return reply.status(statusCode).send(error(statusCode, (e as Error).message || '请先登录'))
    }
    const userId = request.userId
    if (!userId) return reply.status(401).send(error(401, '请先登录'))
    const parsed = batchSchema.safeParse(request.body ?? {})
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    const source = parsed.data.source
    const accepted: NormalizedRecordInput[] = []
    const rejected: Array<{ index: number; message: string }> = []
    parsed.data.records.forEach((item, index) => {
      const r = normalizeRecordInput({ ...item, source }, source)
      if (r.ok) accepted.push(r.value)
      else rejected.push({ index, message: r.message })
    })
    let synced = 0
    if (accepted.length) {
      const values = accepted.map((n) => ({
        userId,
        metric: n.metric,
        value: n.value,
        valueText: n.valueText,
        unit: n.unit,
        measuredAt: n.measuredAt,
        source: n.source,
        externalId: n.externalId as string,
        note: n.note,
      }))
      // 去重后 upsert：Postgres 唯一索引 ux_health_records_user_source_external 保障幂等。
      const rows = await db
        .insert(healthRecords)
        .values(values)
        .onConflictDoUpdate({
          target: [healthRecords.userId, healthRecords.source, healthRecords.externalId],
          set: {
            value: sql`excluded.value`,
            valueText: sql`excluded.value_text`,
            unit: sql`excluded.unit`,
            measuredAt: sql`excluded.measured_at`,
            note: sql`excluded.note`,
            updatedAt: new Date(),
          },
        })
        .returning({ id: healthRecords.id })
      synced = rows.length
    }
    return reply.send(success({ synced, received: parsed.data.records.length, rejected }))
  })

  server.delete('/health/records/:id', async (request, reply) => {
    try {
      await authenticate(request)
    } catch (e) {
      const statusCode = (e as Error & { statusCode?: number }).statusCode ?? 401
      return reply.status(statusCode).send(error(statusCode, (e as Error).message || '请先登录'))
    }
    const userId = request.userId
    if (!userId) return reply.status(401).send(error(401, '请先登录'))
    const id = (request.params as { id?: string }).id
    const uuidRe = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
    if (!id || !uuidRe.test(id)) return reply.status(400).send(error(400, '记录 ID 不合法'))
    const deleted = await db
      .delete(healthRecords)
      .where(and(eq(healthRecords.id, id), eq(healthRecords.userId, userId)))
      .returning({ id: healthRecords.id })
    if (!deleted.length) return reply.status(404).send(error(404, '记录不存在'))
    return reply.send(success({ deleted: true }))
  })

  // ───────────────────────── 健康智能体对话 ─────────────────────────
  server.post('/health/chat', async (request, reply) => {
    try {
      await authenticate(request)
    } catch (e) {
      const statusCode = (e as Error & { statusCode?: number }).statusCode ?? 401
      return reply.status(statusCode).send(error(statusCode, (e as Error).message || '请先登录'))
    }
    const parsed = chatSchema.safeParse(request.body ?? {})
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    const { message, selection, history } = parsed.data
    const userId = request.userId
    if (!userId) return reply.status(401).send(error(401, '请先登录'))

    let brief = null
    if (selection) {
      const sel: AnatomySelection = { kind: selection.kind, id: selection.id }
      brief = resolveStructureBrief(sel)
      if (!brief) return reply.status(400).send(error(400, '所选结构不存在'))
    }

    // 拉取最近 60 天记录与档案，拼成上下文（失败不阻断对话）
    let metricsContext = ''
    let profileContext = ''
    let reportProfile: HealthProfile = toSharedProfile(undefined)
    let reportRecords: HealthRecord[] = []
    let reportSummary: HealthSummary = summarizeHealthRecords([])
    try {
      const [[profileRow], records] = await Promise.all([
        db.select().from(healthProfiles).where(eq(healthProfiles.userId, userId)).limit(1),
        loadRecords(userId, new Date(Date.now() - 60 * 24 * 60 * 60 * 1000), 300),
      ])
      reportProfile = toSharedProfile(profileRow)
      reportRecords = records
      reportSummary = summarizeHealthRecords(records)
      profileContext = describeProfile(reportProfile)
      metricsContext = buildMetricsContext(reportSummary, {
        maxLines: 16,
        recentRecords: records,
      })
    } catch (e) {
      request.log.warn({ err: e }, 'health chat context load failed (continuing)')
    }

    const systemPrompt = buildHealthChatSystemPrompt(brief, metricsContext, profileContext)
    // 先自动记入症状流水，再走配额/模型调用；即使后续模型失败或配额不足，用户描述的健康信息也不会丢。
    const autoRecord = await autoRecordChatMessage(userId, message, brief, request.id)
    const autoRecordId = autoRecord?.id ?? null
    const autoRecorded = Boolean(autoRecordId)
    const createReport = (
      answer: string,
      modelName: string | null,
      isFallback: boolean,
      deep?: HealthReportDeepAnalysis | null,
    ) =>
      autoCreateHealthReport({
        userId,
        requestId: request.id,
        question: message,
        answer,
        model: modelName,
        fallback: isFallback,
        structureName: brief?.zhName ?? null,
        profile: reportProfile,
        summary: reportSummary,
        records: reportRecords,
        currentSymptom: autoRecord
          ? { text: message, measuredAt: autoRecord.measuredAt.toISOString() }
          : null,
        deep: deep ?? null,
      })
    const quota = await checkPlatformKeyQuota(server, request, userId)
    if (!quota.allowed) {
      const quotaStatus = quota.statusCode ?? 402
      return reply
        .status(quotaStatus)
        .send(error(quotaStatus, quota.message ?? 'AI 配额不足', quota.errorCode))
    }

    // 2026-12-21: 深度报告要求模型一次返回合法 JSON，推理型免费档会把 token 预算
    // 全部耗在思考过程里导致正文为空；改为账号池直答模型（实测可完整返回全部字段），
    // 需要换模型时用 HEALTH_CHAT_MODEL 覆盖。
    const model = resolveDefaultChatModel(
      process.env.HEALTH_CHAT_MODEL?.trim() || 'mimo-v2.6-flash',
    )
    const promptForEstimate = [systemPrompt, ...history.map((h) => h.content), message].join('\n')
    if (
      !(await ensureLlmPointsBalance(
        request,
        reply,
        model,
        estimateTokens(promptForEstimate),
        DEFAULT_MAX_COMPLETION_TOKENS,
        { source: 'health_chat', referenceId: `health-chat:${request.id}` },
      ))
    )
      return

    // 非流式健康问答可能耗时超过网关的响应头超时（边缘路由器默认 8s 收不到响应头即 504）。
    // 鉴权、配额与积分预检通过后立刻回响应头并接管 raw 流，再把最终 JSON 作为响应体写回：
    // 客户端协议仍是普通 JSON，但网关计时器在收到响应头时即解除，避免长回答被拦腰截断。
    const raw = reply.raw
    const referenceId = `health-chat:${request.id}`
    reply.hijack()
    raw.writeHead(200, {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'no-store',
    })
    // writeHead 只写入内存缓冲,真正的响应头要等首次 write/end 才发出;不 flush 的话
    // 上游网关仍按 8s 收不到响应头判 504(实测 2026-12-21 生产复现),必须显式刷新。
    raw.flushHeaders()
    const finish = (payload: unknown) => {
      if (!raw.writableEnded) raw.end(JSON.stringify(payload))
    }
    const fallback = async (reason: string, detail?: Record<string, unknown>) => {
      request.log.warn(detail ?? {}, `health-chat fallback: ${reason}`)
      try {
        await settleLlmPointsUsage({
          userId,
          modelId: model,
          promptTokens: 0,
          completionTokens: 0,
          source: 'health_chat',
          description: '健康智能体对话（结构知识兜底）',
          referenceId,
          holdReferenceId: referenceId,
        })
      } catch (e) {
        request.log.warn({ err: e, userId }, 'health-chat 兜底释放积分冻结失败')
      }
      const fallbackDeep = buildLocalHealthDeepAnalysis({
        question: message,
        brief,
        profileContext: profileContext || undefined,
        alerts: reportSummary.alerts.map((a) => a.text),
      })
      const fallbackAnswer = buildHealthFallbackReply(brief, fallbackDeep.summary)
      const report = await createReport(fallbackAnswer, 'health-knowledge', true, fallbackDeep)
      if (isAutoRecordableHealthMessage(message) && !report) {
        request.log.warn({ userId }, 'health fallback report auto-create failed')
      }
      finish(
        success({
          content: fallbackAnswer,
          model: 'health-knowledge',
          fallback: true,
          autoRecorded,
          autoRecordId: autoRecordId ?? undefined,
          autoReported: Boolean(report),
          reportId: report?.id,
        }),
      )
    }

    try {
      const resp = await aiServiceFetch(request, '/api/llm/complete', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        // 深度报告版七分区 JSON 实测约 3000+ tokens（仅正文），给足 3600 防止尾部被截断。
        // 响应头已通过 reply.hijack()+flushHeaders 提前发出；模型调用仍留 110s 上限，
        // 确保在边缘 120s 空闲超时前进入本地兜底并写回，避免长尾被网关截断。
        timeoutMs: 110_000,
        body: JSON.stringify({
          messages: [
            { role: 'system', content: systemPrompt },
            ...history.map((h) => ({ role: h.role, content: h.content })),
            { role: 'user', content: message },
          ],
          model,
          max_tokens: 3600,
          temperature: 0.4,
        }),
      })
      if (!resp.ok) {
        const errBody = await resp.text().catch(() => '')
        await fallback('upstream_http', { status: resp.status, errBody: errBody.slice(0, 500) })
        return
      }
      const data = (await resp.json()) as {
        text?: string
        content?: string
        output?: string
        reasoning?: string
        model?: string
        usage?: { prompt_tokens?: number; completion_tokens?: number; total_tokens?: number }
      }
      // 不回落 reasoning，也不接受“无 JSON 的纯文本回答”：推理型模型会把思考过程
      // 写进 content，parseHealthChatResponse 会把无法识别的文本当 answer，必须有
      // 结构化 deep 才算有效深度报告；否则走本地深度整理，保证响应和报告都有内容。
      const rawText = data.content?.trim() || data.text?.trim() || data.output?.trim() || ''
      const parsed = parseHealthChatResponse(rawText)
      let content = parsed?.answer.trim() || ''
      let deep = parsed?.deep ?? null
      // 免费号池偶发切到纯文本模型（实测 agnes-3.0-flash 直接回健康建议、不包 JSON）：
      // 保留模型回答本身，不把用户打发到“服务繁忙”；七分区深度结构用同一份本地知识补齐，
      // 至少保证回答可用、报告仍完整可读（仍按正常模型调用记账）。
      if (parsed && content && !deep && content.length >= 20) {
        deep = buildLocalHealthDeepAnalysis({
          question: message,
          brief,
          profileContext: profileContext || undefined,
          alerts: reportSummary.alerts.map((a) => a.text),
        })
        request.log.warn(
          { model: data.model ?? model, answerLen: content.length },
          'health-chat deep_localized: plain_text_or_missing_deep',
        )
      }
      if (!parsed || !content || !deep) {
        await fallback('unparsable_or_missing_deep', { data })
        return
      }
      // 先记账结算再返回，与 ai-career-advice 同口径（失败不阻断响应）。
      const promptTokens = data.usage?.prompt_tokens ?? estimateTokens(promptForEstimate)
      const completionTokens = data.usage?.completion_tokens ?? estimateTokens(content)
      try {
        await recordAiCost({
          userId,
          model: data.model ?? model,
          provider: (data.model ?? model).includes('/')
            ? (data.model ?? model).split('/')[0]!
            : 'unknown',
          promptTokens,
          completionTokens,
          totalTokens: promptTokens + completionTokens,
          requestType: 'health-chat',
        })
      } catch (e) {
        request.log.warn({ err: e, userId }, 'health-chat 成本记账失败(不影响响应)')
      }
      try {
        const settlement = await settleLlmPointsUsage({
          userId,
          modelId: data.model ?? model,
          promptTokens,
          completionTokens,
          source: 'health_chat',
          description: '健康智能体对话',
          referenceId,
          holdReferenceId: referenceId,
        })
        if (settlement.shortfall > 0) {
          request.log.warn(
            { userId, points: settlement.quote.points, deducted: settlement.deducted },
            'health-chat 积分不足，已部分扣费并留审计',
          )
        }
      } catch (e) {
        request.log.warn({ err: e, userId }, 'health-chat 积分结算失败(不影响响应)')
      }
      const report = await createReport(content, data.model ?? model, false, deep)
      if (isAutoRecordableHealthMessage(message) && !report) {
        request.log.warn({ userId }, 'health report auto-create failed')
      }
      finish(
        success({
          content,
          model: data.model ?? model,
          autoRecorded,
          autoRecordId: autoRecordId ?? undefined,
          autoReported: Boolean(report),
          reportId: report?.id,
        }),
      )
    } catch (e) {
      if (e instanceof AiServiceTimeoutError) {
        request.log.error({ err: e }, 'health-chat upstream timed out')
        await fallback('upstream_timeout')
        return
      }
      request.log.error({ err: e }, 'health-chat upstream call failed')
      await fallback('upstream_error', { err: String(e) })
    }
  })
}

export default healthRoutes
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
