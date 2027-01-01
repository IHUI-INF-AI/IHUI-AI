// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 总管统一待拍板队列共享类型（Y1-Q2-01，2027-01-01）。
 *
 * 字段与 `GET /api/master/pending-decisions` 一一对应；Web 首屏、审批页、
 * 通知区和 RN/小程序共享同一份类型与标签键，不在各端另抄一份枚举。
 */

export type MasterPendingKind =
  | 'registry_approval'
  | 'agent_delete'
  | 'team_dissolve'
  | 'role_delete'
  | 'memory_update'
  | 'memory_forget'
  | 'schedule_cancel'
  | 'tool_approval'
  | 'permissions'
  | 'elicitation'
  | 'confirm'

export type MasterPendingSource = 'registry' | 'master' | 'runtime'

export interface MasterPendingItem {
  id: string
  kind: MasterPendingKind
  source: MasterPendingSource
  title: string
  summary: string
  detail: string
  createdAt: string | null
  expiresAt: string | null
  confirmable: boolean
  confirmEndpoint?: string
  confirmBody?: Record<string, unknown>
  rejectEndpoint?: string
  rejectBody?: Record<string, unknown>
  sessionId?: string
  definitionName?: string
}

export interface MasterPendingCounts {
  registry: number
  master: number
  runtime: number
}

export interface MasterPendingQueue {
  total: number
  items: MasterPendingItem[]
  counts: MasterPendingCounts
}

const KNOWN_KINDS: readonly MasterPendingKind[] = [
  'registry_approval',
  'agent_delete',
  'team_dissolve',
  'role_delete',
  'memory_update',
  'memory_forget',
  'schedule_cancel',
  'tool_approval',
  'permissions',
  'elicitation',
  'confirm',
]

/** 词条键：`masterPending.kinds.<kind>`；未知类型回落到 confirm。 */
export function masterPendingKindKey(kind: string | null | undefined): string {
  const key = (kind ?? '') as MasterPendingKind
  return `kinds.${KNOWN_KINDS.includes(key) ? key : 'confirm'}`
}

/** 逐条规整后端返回值，缺省字段补空而不抛错（老后端/部分响应时不至于整列崩掉）。 */
export function normalizeMasterPendingItem(raw: unknown): MasterPendingItem | null {
  if (!raw || typeof raw !== 'object') return null
  const row = raw as Record<string, unknown>
  if (typeof row.id !== 'string' || !row.id) return null
  const kind = KNOWN_KINDS.includes(row.kind as MasterPendingKind)
    ? (row.kind as MasterPendingKind)
    : 'confirm'
  const source =
    row.source === 'registry' || row.source === 'runtime' || row.source === 'master'
      ? row.source
      : 'master'
  return {
    id: row.id,
    kind,
    source,
    title: typeof row.title === 'string' ? row.title : '',
    summary: typeof row.summary === 'string' ? row.summary : '',
    detail: typeof row.detail === 'string' ? row.detail : '',
    createdAt: typeof row.createdAt === 'string' ? row.createdAt : null,
    expiresAt: typeof row.expiresAt === 'string' ? row.expiresAt : null,
    confirmable: row.confirmable === true,
    confirmEndpoint: typeof row.confirmEndpoint === 'string' ? row.confirmEndpoint : undefined,
    confirmBody:
      row.confirmBody && typeof row.confirmBody === 'object'
        ? (row.confirmBody as Record<string, unknown>)
        : undefined,
    rejectEndpoint: typeof row.rejectEndpoint === 'string' ? row.rejectEndpoint : undefined,
    rejectBody:
      row.rejectBody && typeof row.rejectBody === 'object'
        ? (row.rejectBody as Record<string, unknown>)
        : undefined,
    sessionId: typeof row.sessionId === 'string' ? row.sessionId : undefined,
    definitionName: typeof row.definitionName === 'string' ? row.definitionName : undefined,
  }
}

/** 把队列响应规整为前端稳定结构；无有效 total 时返回 null（未取到 ≠ 0）。 */
export function normalizeMasterPendingQueue(raw: unknown): MasterPendingQueue | null {
  if (!raw || typeof raw !== 'object') return null
  const data = raw as Record<string, unknown>
  if (typeof data.total !== 'number') return null
  const items = Array.isArray(data.items)
    ? data.items
        .map((item) => normalizeMasterPendingItem(item))
        .filter((item): item is MasterPendingItem => item !== null)
    : []
  const countsRaw = (data.counts ?? {}) as Record<string, unknown>
  const counts: MasterPendingCounts = {
    registry: typeof countsRaw.registry === 'number' ? countsRaw.registry : 0,
    master: typeof countsRaw.master === 'number' ? countsRaw.master : 0,
    runtime: typeof countsRaw.runtime === 'number' ? countsRaw.runtime : 0,
  }
  return { total: data.total, items, counts }
}
