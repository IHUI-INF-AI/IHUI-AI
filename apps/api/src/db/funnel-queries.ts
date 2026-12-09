// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { and, gte, lte, sql } from 'drizzle-orm'
import { db } from './index.js'
import { funnelEvents, type FunnelEvent } from '@ihui/database'
import {
  FUNNEL_STAGES,
  resolveFunnelStage,
  type FunnelStage,
} from '@ihui/shared'

/** 写一条漏斗事件。stage 认不出时返回 null 且不入库——归错层会让漏斗数据说谎，宁可丢也不要错。 */
export interface RecordFunnelEventInput {
  userId?: string | null
  stage: string
  productId?: string | null
  channel?: string | null
  orderNo?: string | null
  amountCents?: number | null
}

export async function recordFunnelEvent(
  input: RecordFunnelEventInput
): Promise<FunnelStage | null> {
  const stage = resolveFunnelStage(input.stage)
  if (!stage) return null
  await db.insert(funnelEvents).values({
    userId: input.userId ?? null,
    stage,
    productId: input.productId ?? null,
    channel: input.channel ?? null,
    orderNo: input.orderNo ?? null,
    amountCents:
      typeof input.amountCents === 'number' && Number.isFinite(input.amountCents)
        ? Math.round(input.amountCents)
        : null,
  })
  return stage
}

/** 单层聚合结果：事件条数 + 实收金额合计（分）。 */
export interface FunnelStageStat {
  stage: FunnelStage
  events: number
  amountCents: number
}

/** 相邻两层转化：上一层事件数 → 下一层事件数，rate 为百分比（保留一位小数）。 */
export interface FunnelConversion {
  from: FunnelStage
  to: FunnelStage
  fromEvents: number
  toEvents: number
  rate: number
}

export interface FunnelSummary {
  from: string
  to: string
  stages: FunnelStageStat[]
  conversions: FunnelConversion[]
  totalAmountCents: number
}

/**
 * 按时间窗汇总漏斗。五个阶段无论有没有数据都会返回一行（events 0），
 * 否则前端画不出完整漏斗、也看不出断在哪一层。
 */
export async function getFunnelSummary(params: {
  from: Date
  to: Date
}): Promise<FunnelSummary> {
  const rows = await db
    .select({
      stage: funnelEvents.stage,
      events: sql<number>`count(*)::int`,
      amountCents: sql<number>`coalesce(sum(${funnelEvents.amountCents})::int, 0)`,
    })
    .from(funnelEvents)
    .where(
      and(
        gte(funnelEvents.createdAt, params.from),
        lte(funnelEvents.createdAt, params.to)
      )
    )
    .groupBy(funnelEvents.stage)

  const byStage = new Map<string, { events: number; amountCents: number }>()
  for (const r of rows) {
    byStage.set(String(r.stage), {
      events: Number(r.events ?? 0),
      amountCents: Number(r.amountCents ?? 0),
    })
  }

  const stages: FunnelStageStat[] = FUNNEL_STAGES.map((stage) => ({
    stage,
    events: byStage.get(stage)?.events ?? 0,
    amountCents: byStage.get(stage)?.amountCents ?? 0,
  }))

  const conversions: FunnelConversion[] = []
  for (let i = 1; i < stages.length; i += 1) {
    const prev = stages[i - 1]!
    const cur = stages[i]!
    const rate =
      prev.events > 0
        ? Math.round((cur.events / prev.events) * 1000) / 10
        : 0
    conversions.push({
      from: prev.stage,
      to: cur.stage,
      fromEvents: prev.events,
      toEvents: cur.events,
      rate,
    })
  }

  const totalAmountCents = stages.reduce((s, x) => s + x.amountCents, 0)

  return {
    from: params.from.toISOString(),
    to: params.to.toISOString(),
    stages,
    conversions,
    totalAmountCents,
  }
}

/** 拆分维度：按档位看哪一档最好卖，按渠道看哪个入口最能转化。 */
export type FunnelBreakdownDimension = 'productId' | 'channel'

export interface FunnelBreakdownRow {
  key: string
  stages: FunnelStageStat[]
  totalAmountCents: number
}

/**
 * 按档位或渠道拆分漏斗。每个被拆出的值内部五层齐全，
 * 便于对比「同一档位不同渠道」或「同一渠道不同档位」的层间流失。
 */
export async function getFunnelBreakdown(params: {
  dimension: FunnelBreakdownDimension
  from: Date
  to: Date
  limit?: number
}): Promise<FunnelBreakdownRow[]> {
  const column =
    params.dimension === 'productId' ? funnelEvents.productId : funnelEvents.channel
  const rows = await db
    .select({
      key: column,
      stage: funnelEvents.stage,
      events: sql<number>`count(*)::int`,
      amountCents: sql<number>`coalesce(sum(${funnelEvents.amountCents})::int, 0)`,
    })
    .from(funnelEvents)
    .where(
      and(
        gte(funnelEvents.createdAt, params.from),
        lte(funnelEvents.createdAt, params.to),
        sql`${column} is not null and ${column} <> ''`
      )
    )
    .groupBy(column, funnelEvents.stage)

  const byKey = new Map<string, Map<string, { events: number; amountCents: number }>>()
  for (const r of rows) {
    const key = String(r.key)
    const stage = String(r.stage)
    const inner = byKey.get(key) ?? new Map<string, { events: number; amountCents: number }>()
    inner.set(stage, {
      events: Number(r.events ?? 0),
      amountCents: Number(r.amountCents ?? 0),
    })
    byKey.set(key, inner)
  }

  const limit = Math.min(Math.max(params.limit ?? 8, 1), 30)
  return [...byKey.entries()]
    .map(([key, inner]) => {
      const stages: FunnelStageStat[] = FUNNEL_STAGES.map((stage) => ({
        stage,
        events: inner.get(stage)?.events ?? 0,
        amountCents: inner.get(stage)?.amountCents ?? 0,
      }))
      return {
        key,
        stages,
        totalAmountCents: stages.reduce((s, x) => s + x.amountCents, 0),
        totalEvents: stages.reduce((s, x) => s + x.events, 0),
      }
    })
    .sort((a, b) => b.totalEvents - a.totalEvents)
    .slice(0, limit)
    .map(({ key, stages, totalAmountCents }) => ({ key, stages, totalAmountCents }))
}

/** 按天汇总某一层的事件量，用来看趋势。 */
export interface FunnelDailyPoint {
  day: string
  events: number
  amountCents: number
}

export async function getFunnelDaily(params: {
  stage: FunnelStage
  from: Date
  to: Date
}): Promise<FunnelDailyPoint[]> {
  const rows = await db
    .select({
      day: sql<string>`to_char(${funnelEvents.createdAt} at time zone 'Asia/Shanghai', 'YYYY-MM-DD')`,
      events: sql<number>`count(*)::int`,
      amountCents: sql<number>`coalesce(sum(${funnelEvents.amountCents})::int, 0)`,
    })
    .from(funnelEvents)
    .where(
      and(
        sql`${funnelEvents.stage} = ${params.stage}`,
        gte(funnelEvents.createdAt, params.from),
        lte(funnelEvents.createdAt, params.to)
      )
    )
    .groupBy(
      sql`to_char(${funnelEvents.createdAt} at time zone 'Asia/Shanghai', 'YYYY-MM-DD')`
    )
    .orderBy(
      sql`to_char(${funnelEvents.createdAt} at time zone 'Asia/Shanghai', 'YYYY-MM-DD')`
    )

  return rows.map((r) => ({
    day: String(r.day),
    events: Number(r.events ?? 0),
    amountCents: Number(r.amountCents ?? 0),
  }))
}

export type { FunnelEvent }
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
