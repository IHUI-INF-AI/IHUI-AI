// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 情报 Agent 镜像同步（3.2）的纯逻辑：
 * - snapshot 分页游标：锁定 asOfSeq 与 (原文时间, 文章 ID)，保证翻页不重不漏；
 * - ledger 同步游标：保存变更账本水位 seq，并锁定 fields/scope，避免半程换列；
 * - 账本事件折叠：同页同一文章只保留最后一条事件，页内先增后删等变化以终态为准。
 */

export type NewsMirrorFields = 'default' | 'minimal'
export type NewsMirrorScope = 'selected' | 'all'

export interface NewsMirrorSyncCursor {
  seq: number
  fields: NewsMirrorFields
  scope: NewsMirrorScope
}

export interface NewsMirrorSnapshotPageCursor {
  asOfSeq: number
  time: Date
  id: string
  fields: NewsMirrorFields
  scope: NewsMirrorScope
}

export interface NewsLedgerEvent {
  seq: number
  articleId: string
  changedAt: Date
  selectedBefore: boolean
  selectedAfter: boolean
  activeBefore: boolean
  activeAfter: boolean
  reason: string
}

export interface NewsMirrorLookupEntry {
  active: boolean
  selected: boolean
  article: Record<string, unknown>
}

export interface NewsLedgerChange {
  seq: number
  action: 'upsert' | 'remove'
  id: string
  changedAt: string
  reason?: string
  article?: Record<string, unknown>
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const FIELDS: readonly string[] = ['default', 'minimal']
const SCOPES: readonly string[] = ['selected', 'all']

function isFields(value: unknown): value is NewsMirrorFields {
  return typeof value === 'string' && FIELDS.includes(value)
}

function isScope(value: unknown): value is NewsMirrorScope {
  return typeof value === 'string' && SCOPES.includes(value)
}

function isNonNegativeInt(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0
}

function decodeBase64Json(raw: string): Record<string, unknown> | null {
  if (!raw || raw.length > 600) return null
  try {
    const text = Buffer.from(raw, 'base64url').toString('utf8')
    const parsed = JSON.parse(text) as unknown
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null
    return parsed as Record<string, unknown>
  } catch {
    return null
  }
}

export function encodeNewsMirrorSyncCursor(cursor: NewsMirrorSyncCursor): string {
  return Buffer.from(
    JSON.stringify({ v: 1, s: cursor.seq, f: cursor.fields, c: cursor.scope }),
    'utf8',
  ).toString('base64url')
}

export function decodeNewsMirrorSyncCursor(raw: string): NewsMirrorSyncCursor | null {
  const parsed = decodeBase64Json(raw)
  if (!parsed || parsed.v !== 1) return null
  if (!isNonNegativeInt(parsed.s) || !isFields(parsed.f) || !isScope(parsed.c)) return null
  return { seq: parsed.s, fields: parsed.f, scope: parsed.c }
}

export function encodeNewsSnapshotPageCursor(cursor: NewsMirrorSnapshotPageCursor): string {
  return Buffer.from(
    JSON.stringify({
      v: 1,
      w: cursor.asOfSeq,
      t: cursor.time.getTime(),
      id: cursor.id,
      f: cursor.fields,
      c: cursor.scope,
    }),
    'utf8',
  ).toString('base64url')
}

export function decodeNewsSnapshotPageCursor(raw: string): NewsMirrorSnapshotPageCursor | null {
  const parsed = decodeBase64Json(raw)
  if (!parsed || parsed.v !== 1) return null
  if (!isNonNegativeInt(parsed.w)) return null
  if (!isNonNegativeInt(parsed.t) || typeof parsed.id !== 'string' || !UUID_RE.test(parsed.id)) {
    return null
  }
  if (!isFields(parsed.f) || !isScope(parsed.c)) return null
  const time = new Date(parsed.t)
  if (!Number.isFinite(time.getTime())) return null
  return {
    seq: parsed.w,
    asOfSeq: parsed.w,
    time,
    id: parsed.id,
    fields: parsed.f,
    scope: parsed.c,
  }
}

export function resolveNewsLedgerChanges(
  events: readonly NewsLedgerEvent[],
  lookup: ReadonlyMap<string, NewsMirrorLookupEntry>,
  opts: { scope: NewsMirrorScope },
): { changes: NewsLedgerChange[]; nextSeq: number | null } {
  if (events.length === 0) return { changes: [], nextSeq: null }
  const latestByArticle = new Map<string, NewsLedgerEvent>()
  for (const event of events) latestByArticle.set(event.articleId, event)
  const ordered = [...latestByArticle.values()].sort((a, b) => a.seq - b.seq)
  const changes: NewsLedgerChange[] = ordered.map((event) => {
    const entry = lookup.get(event.articleId)
    const desiredAfter =
      opts.scope === 'selected' ? event.activeAfter && event.selectedAfter : event.activeAfter
    const currentInScope =
      Boolean(entry?.active) && (opts.scope === 'all' || Boolean(entry?.selected))
    if (desiredAfter && entry && currentInScope) {
      return {
        seq: event.seq,
        action: 'upsert',
        id: event.articleId,
        changedAt: event.changedAt.toISOString(),
        article: entry.article,
      }
    }
    return {
      seq: event.seq,
      action: 'remove',
      id: event.articleId,
      changedAt: event.changedAt.toISOString(),
      reason: event.reason,
    }
  })
  return { changes, nextSeq: events[events.length - 1]?.seq ?? null }
}
