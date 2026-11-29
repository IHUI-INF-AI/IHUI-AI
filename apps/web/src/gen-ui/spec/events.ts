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
