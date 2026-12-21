// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * Magpie 路由实时事件（第 203 批，对标 `GET /v1/magpie/route-events/snapshot` 与
 * `GET /v1/magpie/route-events?after=<cursor>`）。
 *
 * 每个经由网关的请求按变化产生一条 `route` 事件：`started`、`updated`、`done` 或
 * `dropped`。事件只含参考文档列出的字段：id、time、agent、provider、model、attempt、
 * fallback、phase、status、failed、ms、ttft_ms；绝不含提示词、回复、会话、账号、Key、
 * 目录或错误文本。进程内环形缓冲最多保留 1000 条变化，游标为单调递增整数；客户端拿
 * 旧/未来/非法游标重新订阅时返回 409 `snapshot_required`，要求重新取快照。
 */
export type RouteEventPhase = 'slot' | 'rpm' | 'upstream' | 'done' | 'dropped'

export interface MagpieRouteEvent {
  id: string
  time: string
  agent: string
  provider: string
  model: string
  attempt: number
  fallback: boolean
  phase: RouteEventPhase
  status: number | null
  failed: boolean
  ms: number
  ttft_ms: number | null
}

export type MagpieRouteEventKind = 'started' | 'updated' | 'done' | 'dropped'

export interface MagpieRouteChange {
  cursor: number
  kind: MagpieRouteEventKind
  route: MagpieRouteEvent
}

export interface MagpieRouteSnapshot {
  cursor: number
  active: MagpieRouteEvent[]
  routes: MagpieRouteEvent[]
}

interface InternalRoute {
  id: string
  startedMs: number
  agent: string
  provider: string
  model: string
  attempt: number
  fallback: boolean
  phase: RouteEventPhase
  status: number | null
  failed: boolean
  ttft_ms: number | null
}

export interface RouteEventPatch {
  agent?: string
  provider?: string
  model?: string
  attempt?: number
  fallback?: boolean
  phase?: RouteEventPhase
  status?: number | null
  failed?: boolean
  ttft_ms?: number | null
}

type RouteListener = (change: MagpieRouteChange) => void

const MAX_HISTORY = 1000
const routes = new Map<string, InternalRoute>()
const history: MagpieRouteChange[] = []
const listeners = new Set<RouteListener>()
let cursor = 0

function cleanText(v: unknown, max = 200): string {
  return typeof v === 'string' ? v.trim().slice(0, max) : ''
}

function toEvent(row: InternalRoute, now: number): MagpieRouteEvent {
  return {
    id: row.id,
    time: new Date(row.startedMs).toISOString(),
    agent: row.agent,
    provider: row.provider,
    model: row.model,
    attempt: row.attempt,
    fallback: row.fallback,
    phase: row.phase,
    status: row.status,
    failed: row.failed,
    ms: Math.max(0, now - row.startedMs),
    ttft_ms: row.ttft_ms,
  }
}

function emit(kind: MagpieRouteEventKind, row: InternalRoute, now = Date.now()): MagpieRouteChange {
  cursor += 1
  const change: MagpieRouteChange = { cursor, kind, route: toEvent(row, now) }
  history.push(change)
  if (history.length > MAX_HISTORY) history.splice(0, history.length - MAX_HISTORY)
  for (const listener of [...listeners]) {
    try {
      listener(change)
    } catch {}
  }
  return change
}

export function recordGatewayRouteStart(input: {
  id: string
  agent?: string
  model?: string
  provider?: string
  phase?: RouteEventPhase
}): MagpieRouteChange | null {
  const id = cleanText(input.id, 120)
  if (!id) return null
  const row: InternalRoute = {
    id,
    startedMs: Date.now(),
    agent: cleanText(input.agent),
    provider: cleanText(input.provider),
    model: cleanText(input.model),
    attempt: 1,
    fallback: false,
    phase: input.phase ?? 'upstream',
    status: null,
    failed: false,
    ttft_ms: null,
  }
  routes.set(id, row)
  return emit('started', row, row.startedMs)
}

export function recordGatewayRouteUpdate(
  id: string,
  patch: RouteEventPatch,
): MagpieRouteChange | null {
  const row = routes.get(cleanText(id, 120))
  if (!row) return null
  if (patch.agent !== undefined) row.agent = cleanText(patch.agent)
  if (patch.provider !== undefined) row.provider = cleanText(patch.provider)
  if (patch.model !== undefined) row.model = cleanText(patch.model)
  if (patch.attempt !== undefined && Number.isFinite(patch.attempt)) {
    row.attempt = Math.max(1, Math.floor(patch.attempt))
  }
  if (patch.fallback !== undefined) row.fallback = Boolean(patch.fallback)
  if (patch.phase !== undefined) row.phase = patch.phase
  if (patch.status !== undefined) {
    row.status =
      typeof patch.status === 'number' && Number.isFinite(patch.status) ? patch.status : null
  }
  if (patch.failed !== undefined) row.failed = Boolean(patch.failed)
  if (patch.ttft_ms !== undefined) {
    row.ttft_ms =
      typeof patch.ttft_ms === 'number' && Number.isFinite(patch.ttft_ms) && patch.ttft_ms >= 0
        ? Math.floor(patch.ttft_ms)
        : null
  }
  return emit('updated', row)
}

export function recordGatewayRouteEnd(
  id: string,
  patch: RouteEventPatch & { dropped?: boolean } = {},
): MagpieRouteChange | null {
  const key = cleanText(id, 120)
  const row = routes.get(key)
  if (!row) return null
  if (patch.provider !== undefined) row.provider = cleanText(patch.provider)
  if (patch.model !== undefined) row.model = cleanText(patch.model)
  if (patch.attempt !== undefined && Number.isFinite(patch.attempt)) {
    row.attempt = Math.max(1, Math.floor(patch.attempt))
  }
  if (patch.fallback !== undefined) row.fallback = Boolean(patch.fallback)
  if (patch.status !== undefined) {
    row.status =
      typeof patch.status === 'number' && Number.isFinite(patch.status) ? patch.status : null
  }
  if (patch.failed !== undefined) row.failed = Boolean(patch.failed)
  if (patch.ttft_ms !== undefined) {
    row.ttft_ms =
      typeof patch.ttft_ms === 'number' && Number.isFinite(patch.ttft_ms) && patch.ttft_ms >= 0
        ? Math.floor(patch.ttft_ms)
        : null
  }
  const dropped = patch.dropped === true || patch.phase === 'dropped'
  row.phase = dropped ? 'dropped' : 'done'
  routes.delete(key)
  return emit(dropped ? 'dropped' : 'done', row)
}

function sortedActive(now: number): MagpieRouteEvent[] {
  return [...routes.values()]
    .sort((a, b) => a.startedMs - b.startedMs || a.id.localeCompare(b.id))
    .map((row) => toEvent(row, now))
}

export function snapshotMagpieRouteEvents(now = Date.now()): MagpieRouteSnapshot {
  const active = sortedActive(now)
  return { cursor, active, routes: active }
}

export interface RouteEventsAfterResult {
  ok: boolean
  cursor?: number
  events?: MagpieRouteChange[]
  reason?: 'snapshot_required'
}

export function getMagpieRouteEventsAfter(afterRaw: unknown): RouteEventsAfterResult {
  const s = typeof afterRaw === 'number' ? String(afterRaw) : cleanText(afterRaw, 40)
  if (!/^\d+$/.test(s)) return { ok: false, reason: 'snapshot_required' }
  const after = Number(s)
  if (!Number.isSafeInteger(after) || after < 0 || after > cursor) {
    return { ok: false, reason: 'snapshot_required' }
  }
  if (history.length > 0) {
    const oldest = history[0]!.cursor
    if (after < oldest - 1) return { ok: false, reason: 'snapshot_required' }
  } else if (after !== cursor) {
    return { ok: false, reason: 'snapshot_required' }
  }
  return { ok: true, cursor, events: history.filter((change) => change.cursor > after) }
}

export function subscribeMagpieRouteEvents(listener: RouteListener): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function resetMagpieRouteEventsForTest(): void {
  routes.clear()
  history.length = 0
  listeners.clear()
  cursor = 0
}

export const __test__ = { toEvent, MAX_HISTORY }
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
