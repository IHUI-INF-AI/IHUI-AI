// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * Magpie 在途请求跟踪（2026-12-22 第 191 批，对标 `GET /v1/magpie/concurrency`）。
 *
 * 进程内轻量登记：转发入口开始时登记一条、结束时移除，快照只输出请求标识、agent、模型、
 * Provider、会话、开始时间、耗时与阶段；绝不含提示词、回复、Key、账号凭据或错误文本。
 */
import {
  recordGatewayRouteEnd,
  recordGatewayRouteStart,
  recordGatewayRouteUpdate,
} from './relay-magpie-route-events.js'

export interface GatewayActiveRequest {
  id: string
  agent: string
  model: string
  provider: string
  session: string
  started: number
  phase?: 'slot' | 'rpm' | 'upstream'
}

export interface GatewayRouteEndPatch {
  status?: number | null
  failed?: boolean
  ttft_ms?: number | null
  dropped?: boolean
  attempt?: number
  fallback?: boolean
}

export interface GatewayActiveView {
  id: string
  agent: string
  model: string
  provider?: string
  session?: string
  started: string
  ms: number
  phase?: 'slot' | 'rpm' | 'upstream'
}

export interface MagpieConcurrencySnapshot {
  requests: number
  waiting: number
  tools: number
  data: Record<string, number>
  active: GatewayActiveView[]
}

const activeRequests = new Map<string, GatewayActiveRequest>()
let sequence = 0

function nextRequestId(): string {
  sequence = (sequence + 1) % 1_000_000
  return `req_${Date.now().toString(36)}_${sequence.toString(36)}`
}

export function beginGatewayRequest(input: {
  id?: string
  agent?: string
  model?: string
  provider?: string
  session?: string
  phase?: 'slot' | 'rpm' | 'upstream'
}): string {
  const id = input.id?.trim() || nextRequestId()
  const row: GatewayActiveRequest = {
    id,
    agent: (input.agent ?? '').trim(),
    model: (input.model ?? '').trim(),
    provider: (input.provider ?? '').trim(),
    session: (input.session ?? '').trim(),
    started: Date.now(),
    ...(input.phase ? { phase: input.phase } : {}),
  }
  activeRequests.set(id, row)
  recordGatewayRouteStart({
    id,
    agent: row.agent,
    model: row.model,
    provider: row.provider,
    ...(row.phase ? { phase: row.phase } : {}),
  })
  return id
}

export function updateGatewayRequest(
  id: string,
  patch: Partial<Pick<GatewayActiveRequest, 'provider' | 'model' | 'session' | 'phase'>>,
): void {
  const row = activeRequests.get(id)
  if (!row) return
  if (patch.provider !== undefined) row.provider = patch.provider.trim()
  if (patch.model !== undefined) row.model = patch.model.trim()
  if (patch.session !== undefined) row.session = patch.session.trim()
  if (patch.phase !== undefined) row.phase = patch.phase
  recordGatewayRouteUpdate(id, {
    ...(patch.provider !== undefined ? { provider: row.provider } : {}),
    ...(patch.model !== undefined ? { model: row.model } : {}),
    ...(patch.phase !== undefined ? { phase: patch.phase } : {}),
  })
}

export function endGatewayRequest(id: string, patch: GatewayRouteEndPatch = {}): void {
  activeRequests.delete(id)
  recordGatewayRouteEnd(id, {
    ...(patch.status !== undefined ? { status: patch.status } : {}),
    ...(patch.failed !== undefined ? { failed: patch.failed } : {}),
    ...(patch.ttft_ms !== undefined ? { ttft_ms: patch.ttft_ms } : {}),
    ...(patch.dropped !== undefined ? { dropped: patch.dropped } : {}),
    ...(patch.attempt !== undefined ? { attempt: patch.attempt } : {}),
    ...(patch.fallback !== undefined ? { fallback: patch.fallback } : {}),
  })
}

/** 纯快照构造（给定当前时刻）：按开始时间从旧到新排序，字段缺省时不输出空串。 */
export function buildMagpieConcurrencySnapshot(
  entries: Iterable<GatewayActiveRequest>,
  now = Date.now(),
  waiting = 0,
  tools = 0,
  data: Record<string, number> = {},
): MagpieConcurrencySnapshot {
  const active: GatewayActiveView[] = []
  for (const row of entries) {
    active.push({
      id: row.id,
      agent: row.agent,
      model: row.model,
      ...(row.provider ? { provider: row.provider } : {}),
      ...(row.session ? { session: row.session } : {}),
      started: new Date(row.started).toISOString(),
      ms: Math.max(0, now - row.started),
      ...(row.phase ? { phase: row.phase } : {}),
    })
  }
  active.sort((a, b) => a.started.localeCompare(b.started) || a.id.localeCompare(b.id))
  return {
    requests: active.length,
    waiting: Math.max(0, waiting),
    tools: Math.max(0, tools),
    data: { ...data },
    active,
  }
}

export function snapshotMagpieConcurrency(now = Date.now()): MagpieConcurrencySnapshot {
  return buildMagpieConcurrencySnapshot(activeRequests.values(), now)
}

export function resetGatewayConcurrencyForTest(): void {
  activeRequests.clear()
  sequence = 0
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
