import { sql } from 'drizzle-orm'
import { dbRead } from '../db/index.js'

export interface PrivacyAuditKindCount {
  kind: string
  calls: number
}

export interface PrivacyAuditRecentCall {
  id: string
  createdAt: string
  model: string
  providerCode: string | null
  status: string
  httpStatus: number | null
  protocol: string | null
  hits: number
  distinct: number
  kinds: string[]
  warned: boolean
  blocked: boolean
}

export interface PrivacyMaskAuditResult {
  generatedAt: string
  windowDays: number
  summary: {
    maskedCalls: number
    totalHits: number
    totalDistinct: number
    warnedCalls: number
    blockedCalls: number
  }
  kinds: PrivacyAuditKindCount[]
  recent: PrivacyAuditRecentCall[]
}

function rowsOf(result: unknown): Array<Record<string, unknown>> {
  // drizzle + postgres-js 的 execute 直接返回数组；部分测试替身/其他驱动返回 { rows }，两种都兼容
  const list = Array.isArray(result)
    ? result
    : ((result as { rows?: unknown[] } | null)?.rows ?? [])
  return list.filter(
    (row): row is Record<string, unknown> => typeof row === 'object' && row !== null,
  )
}

function isoOf(value: unknown): string {
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? '' : value.toISOString()
  if (typeof value === 'string' && value.length > 0) {
    const normalized = value.includes('T') ? value : value.replace(' ', 'T')
    const withZone = normalized.replace(/([+-]\d{2})$/, '$1:00')
    const parsed = new Date(withZone)
    return Number.isNaN(parsed.getTime()) ? value : parsed.toISOString()
  }
  return ''
}

function numOf(value: unknown): number {
  const n = Number(value ?? 0)
  return Number.isFinite(n) ? n : 0
}

function strOf(value: unknown): string {
  return typeof value === 'string' ? value : ''
}

function parsePrivacyMasked(raw: unknown): Record<string, unknown> | null {
  if (typeof raw === 'string') {
    try {
      const parsed = JSON.parse(raw) as unknown
      return typeof parsed === 'object' && parsed !== null && !Array.isArray(parsed)
        ? (parsed as Record<string, unknown>)
        : null
    } catch {
      return null
    }
  }
  return typeof raw === 'object' && raw !== null && !Array.isArray(raw)
    ? (raw as Record<string, unknown>)
    : null
}

/**
 * Insights › Masking 审计查询（只读，返回脱敏摘要，不返回任何原文或凭据）。
 * 时间窗按服务端 now() 计算，窗口天数与条数都限制上限，避免管理页拖垮流水表。
 */
export async function getPrivacyMaskAudit(
  options: {
    days?: number
    limit?: number
  } = {},
): Promise<PrivacyMaskAuditResult> {
  const days = Math.min(90, Math.max(1, Math.floor(options.days ?? 30)))
  const limit = Math.min(100, Math.max(1, Math.floor(options.limit ?? 20)))

  const [summaryRes, kindsRes, recentRes] = await Promise.all([
    dbRead.execute(sql`
      SELECT
        count(*)::int AS masked_calls,
        COALESCE(sum(COALESCE((metadata->'privacyMasked'->>'hits')::numeric, 0)), 0)::int AS total_hits,
        COALESCE(sum(COALESCE((metadata->'privacyMasked'->>'distinct')::numeric, 0)), 0)::int AS total_distinct,
        count(*) FILTER (WHERE metadata->'privacyMasked'->>'warned' IS NOT NULL)::int AS warned_calls,
        count(*) FILTER (WHERE metadata->'privacyMasked'->>'blocked' IS NOT NULL)::int AS blocked_calls
      FROM llm_call_logs
      WHERE metadata->'privacyMasked' IS NOT NULL
        AND created_at >= now() - (${days} * interval '1 day')
    `),
    dbRead.execute(sql`
      SELECT kind, count(*)::int AS calls
      FROM llm_call_logs,
           jsonb_array_elements_text(COALESCE(metadata->'privacyMasked'->'kinds', '[]'::jsonb)) AS kind
      WHERE metadata->'privacyMasked' IS NOT NULL
        AND created_at >= now() - (${days} * interval '1 day')
      GROUP BY kind
      ORDER BY calls DESC, kind ASC
    `),
    dbRead.execute(sql`
      SELECT
        id::text AS id,
        model,
        provider_code,
        status,
        http_status,
        created_at,
        metadata->>'protocol' AS protocol,
        metadata->'privacyMasked' AS privacy_masked
      FROM llm_call_logs
      WHERE metadata->'privacyMasked' IS NOT NULL
        AND created_at >= now() - (${days} * interval '1 day')
      ORDER BY created_at DESC
      LIMIT ${limit}
    `),
  ])

  const s = rowsOf(summaryRes)[0] ?? {}
  const kinds = rowsOf(kindsRes)
    .map((row) => ({ kind: strOf(row.kind), calls: numOf(row.calls) }))
    .filter((row) => row.kind.length > 0)

  const recent: PrivacyAuditRecentCall[] = rowsOf(recentRes).map((row) => {
    const pm = parsePrivacyMasked(row.privacy_masked) ?? {}
    const rawKinds = Array.isArray(pm.kinds) ? pm.kinds : []
    const httpStatus =
      row.http_status === null || row.http_status === undefined ? null : numOf(row.http_status)
    return {
      id: strOf(row.id),
      createdAt: isoOf(row.created_at),
      model: strOf(row.model),
      providerCode: typeof row.provider_code === 'string' ? row.provider_code : null,
      status: strOf(row.status),
      httpStatus,
      protocol: typeof row.protocol === 'string' ? row.protocol : null,
      hits: numOf(pm.hits),
      distinct: numOf(pm.distinct),
      kinds: rawKinds.filter((k): k is string => typeof k === 'string'),
      warned: numOf(pm.warned) > 0,
      blocked: numOf(pm.blocked) > 0,
    }
  })

  return {
    generatedAt: new Date().toISOString(),
    windowDays: days,
    summary: {
      maskedCalls: numOf(s.masked_calls),
      totalHits: numOf(s.total_hits),
      totalDistinct: numOf(s.total_distinct),
      warnedCalls: numOf(s.warned_calls),
      blockedCalls: numOf(s.blocked_calls),
    },
    kinds,
    recent,
  }
}
