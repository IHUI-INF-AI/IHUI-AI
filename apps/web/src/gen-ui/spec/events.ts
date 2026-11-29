// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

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
  return apiOrThrow<SpecEventAudit>(`/api/gen-ui/spec-events?specId=${encodeURIComponent(specId)}`)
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

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

/**
 * 校验导入的审计导出包:结构完整、页内事件数与 totalEvents 一致,并给出内容 sha256。
 * 纯客户端校验,不依赖服务端接口,避免导出包在离线交接场景无法验收。
 */
export async function verifySpecEventExportPackage(
  input: unknown,
): Promise<SpecEventExportVerifyResult> {
  if (!isRecord(input)) return { valid: false, reason: '导出包不是 JSON 对象' }
  if (typeof input.exportedAt !== 'string' || !input.exportedAt.trim()) {
    return { valid: false, reason: '缺少 exportedAt' }
  }
  if (!Number.isInteger(input.totalEvents) || (input.totalEvents as number) < 0) {
    return { valid: false, reason: 'totalEvents 不是非负整数' }
  }
  if (!Array.isArray(input.pages)) return { valid: false, reason: 'pages 不是数组' }

  let count = 0
  for (const page of input.pages) {
    if (!isRecord(page) || !Array.isArray(page.events)) {
      return { valid: false, reason: 'pages 中存在无效分页' }
    }
    for (const event of page.events) {
      if (!isRecord(event) || !Number.isInteger(event.version)) {
        return { valid: false, reason: '事件缺少整数 version' }
      }
      count += 1
    }
  }
  if (count !== input.totalEvents) {
    return {
      valid: false,
      reason: `事件数不一致:totalEvents=${String(input.totalEvents)},实际=${count}`,
    }
  }

  const bytes = new TextEncoder().encode(JSON.stringify(input))
  const digest = await crypto.subtle.digest('SHA-256', bytes)
  const computedHash = Array.from(new Uint8Array(digest), (b) =>
    b.toString(16).padStart(2, '0'),
  ).join('')
  return { valid: true, computedHash }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
