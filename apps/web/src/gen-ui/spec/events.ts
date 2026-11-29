// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
/**
 * 生成式 UI 发布事件客户端（第二十五轮，第二十九轮签名/锚点）。
 *
 * 注意：这里不提交 actor。actorId/actorName 由服务端从 requireAdmin 的登录会话与 users 表决定，
 * 前端提交的 actor 字段会被 zod 剥掉，避免“谁发布”被页面伪造。
 */
import { apiOrThrow } from '@/lib/api'

export type SpecEventAction = 'publish' | 'rollback' | 'reconcile'
export type SpecEventSource = 'manual' | 'ai-generate' | 'ai-revise' | 'rollback'

export interface SpecEventEntry {
  version: number
  at: string
  action: SpecEventAction
  source: SpecEventSource
  actorId: string
  actorName: string
  model: string | null
  instruction: string | null
  note: string | null
  baseVersion: number | null
  specHash: string
  specBytes: number
  prevHash?: string | null
  eventHash?: string
  /** 第二十九轮：eventHash 的 HMAC 签名；老事件没有 */
  signature?: string | null
}

export type SpecEventIntegrityStatus =
  | 'ok'
  | 'missing'
  | 'no_production'
  | 'chain_broken'
  | 'signature_invalid'
  | 'signature_missing'
  | 'signature_unverified'
  | 'anchor_missing'
  | 'anchor_mismatch'
  | 'stale'

export interface SpecEventIntegrity {
  status: SpecEventIntegrityStatus
  eventCount: number
  productionHash: string | null
  latestSpecHash: string | null
  latestEventHash: string | null
  windowStart: number | null
  legacyEvents: number
  signedEvents: number
  unsignedEvents: number
  chainBrokenAt: number | null
  signatureIssueAt: number | null
  anchorVersion: number | null
  message: string
}

export interface SpecEventAudit {
  list: SpecEventEntry[]
  total: number
  integrity: SpecEventIntegrity
}

export interface SpecEventInput {
  specId: string
  action: Exclude<SpecEventAction, 'reconcile'>
  source: SpecEventSource
  model?: string | null
  instruction?: string | null
  note?: string | null
  baseVersion?: number | null
}

export async function recordSpecEvent(input: SpecEventInput): Promise<SpecEventEntry> {
  const data = await apiOrThrow<{
    event: SpecEventEntry
    total: number
    anchorError?: string
  }>('/api/gen-ui/spec-events', {
    method: 'POST',
    body: JSON.stringify(input),
  })
  return data.event
}

export async function getSpecEventAudit(specId: string): Promise<SpecEventAudit> {
  return apiOrThrow<SpecEventAudit>(
    `/api/gen-ui/spec-events?specId=${encodeURIComponent(specId)}`,
  )
}

/** 只在 missing/stale 时可用：人工确认当前生产内容后补一条 reconcile 事件 */
export async function reconcileSpecEvent(specId: string): Promise<SpecEventEntry> {
  const data = await apiOrThrow<{ event: SpecEventEntry; total: number }>(
    '/api/gen-ui/spec-events/reconcile',
    {
      method: 'POST',
      body: JSON.stringify({ specId }),
    },
  )
  return data.event
}

export async function listSpecEvents(specId: string): Promise<SpecEventEntry[]> {
  return (await getSpecEventAudit(specId)).list
}

export interface SpecEventsExportPage {
  specId: string
  total: number
  events: SpecEventEntry[]
}

export interface SpecEventsExport {
  exportedAt: string
  totalEvents: number
  pages: SpecEventsExportPage[]
}

export async function exportAllSpecEvents(): Promise<SpecEventsExport> {
  return apiOrThrow<SpecEventsExport>('/api/gen-ui/spec-events/export')
}

export interface SpecEventExportVerifyResult {
  valid: boolean
  reason?: string
  computedHash?: string
}

async function sha256Hex(text: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))
  return Array.from(new Uint8Array(digest))
    .map((byte) => byte.toString(16).padStart(2, '0'))
    .join('')
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/**
 * 离线校验导出包的结构、总数与事件链。
 * 签名需要服务端密钥，前端只确认相邻事件的 prevHash/eventHash 连续。
 */
export async function verifySpecEventExportPackage(
  pkg: unknown,
): Promise<SpecEventExportVerifyResult> {
  if (!isRecord(pkg)) return { valid: false, reason: '导出包不是对象' }
  if (typeof pkg.exportedAt !== 'string' || Number.isNaN(Date.parse(pkg.exportedAt))) {
    return { valid: false, reason: 'exportedAt 不是合法时间' }
  }
  if (typeof pkg.totalEvents !== 'number' || !Array.isArray(pkg.pages)) {
    return { valid: false, reason: '缺少 totalEvents 或 pages' }
  }

  let counted = 0
  for (const page of pkg.pages) {
    if (!isRecord(page) || typeof page.specId !== 'string' || !Array.isArray(page.events)) {
      return { valid: false, reason: '页面结构不合法' }
    }
    if (typeof page.total !== 'number' || page.total !== page.events.length) {
      return { valid: false, reason: `页面 ${page.specId} 的 total 与事件数不一致` }
    }
    counted += page.events.length

    for (let i = 0; i < page.events.length; i += 1) {
      const event = page.events[i]
      if (
        !isRecord(event) ||
        typeof event.version !== 'number' ||
        typeof event.eventHash !== 'string'
      ) {
        return { valid: false, reason: `页面 ${page.specId} 第 ${i + 1} 条事件缺少 version/eventHash` }
      }
      if (i > 0) {
        const newer = page.events[i - 1]
        if (!isRecord(newer) || newer.prevHash !== event.eventHash) {
          return { valid: false, reason: `页面 ${page.specId} 事件链在版本 ${event.version} 断开` }
        }
      }
    }
  }

  if (counted !== pkg.totalEvents) {
    return { valid: false, reason: 'totalEvents 与各页面事件总数不一致' }
  }

  return { valid: true, computedHash: await sha256Hex(JSON.stringify(pkg)) }
}
