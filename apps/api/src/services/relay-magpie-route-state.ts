// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

/**
 * Magpie 会话路由状态（第 239 批，对标 `GET /v1/magpie/route?session=<id>`）。
 *
 * 进程内保存每个会话最近一次请求的路由状态：asked / group / rule / model / effort /
 * tries / done / status / served，以及单调 seq 供 `after=<seq>&wait=<seconds>` 长轮询。
 * 只含模型与路由标识，不含提示词、回复、Key 或凭据。
 */
import { normalizeServedServiceTier } from './relay-fast-mode.js'
export interface MagpieRouteTry {
  provider: string
  model: string
  fallback?: boolean
  fail?: string
  wire?: string
  tier?: string
  tier_served?: string
}

export interface MagpieRouteRule {
  ruleIndex: number
  use: string
  useEffort?: string
  intent?: string
}

interface MagpieSessionRoute {
  seq: number
  asked: string
  group: string | null
  rule: MagpieRouteRule | null
  model: string | null
  effort: string | null
  tries: MagpieRouteTry[]
  done: boolean
  status: string | null
  served: string | null
}

interface MagpieSessionRoutePatch {
  callerId?: string
  asked?: string
  group?: string | null
  rule?: MagpieRouteRule | null
  model?: string | null
  effort?: string | null
  tries?: MagpieRouteTry[]
  done?: boolean
  status?: string | null
  served?: string | null
}

interface InternalSessionRoute extends MagpieSessionRoute {
  callerId?: string
}

const MAX_SESSIONS = 500
const MAX_WAIT_SECONDS = 60
const sessions = new Map<string, InternalSessionRoute>()
const waiters = new Map<string, Set<() => void>>()
let sequence = 0

function clean(value: unknown, max = 200): string {
  return typeof value === 'string' ? value.trim().slice(0, max) : ''
}

function normalizeRule(value: MagpieRouteRule | null | undefined): MagpieRouteRule | null {
  if (!value || typeof value !== 'object') return null
  const use = clean(value.use, 200)
  const ruleIndex = Number(value.ruleIndex)
  if (!use || !Number.isInteger(ruleIndex) || ruleIndex < 0) return null
  const useEffort = clean(value.useEffort, 64)
  const intent = clean(value.intent, 100)
  return {
    ruleIndex,
    use,
    ...(useEffort ? { useEffort } : {}),
    ...(intent ? { intent } : {}),
  }
}

function snapshot(row: InternalSessionRoute): MagpieSessionRoute {
  return {
    seq: row.seq,
    asked: row.asked,
    group: row.group,
    rule: row.rule ? { ...row.rule } : null,
    model: row.model,
    effort: row.effort,
    tries: row.tries.map((t) => ({ ...t })),
    done: row.done,
    status: row.status,
    served: row.served,
  }
}

function notify(session: string): void {
  const set = waiters.get(session)
  if (!set) return
  waiters.delete(session)
  for (const fn of [...set]) {
    try {
      fn()
    } catch {}
  }
}

export function touchMagpieSessionRoute(
  sessionInput: string,
  patch: MagpieSessionRoutePatch,
): MagpieSessionRoute | null {
  const session = clean(sessionInput, 200)
  if (!session) return null
  sequence += 1
  const prev = sessions.get(session)
  const row: InternalSessionRoute = {
    seq: sequence,
    asked: patch.asked !== undefined ? clean(patch.asked, 200) : (prev?.asked ?? ''),
    group: patch.group !== undefined ? patch.group : (prev?.group ?? null),
    rule:
      patch.rule !== undefined ? normalizeRule(patch.rule) : prev?.rule ? { ...prev.rule } : null,
    model: patch.model !== undefined ? patch.model : (prev?.model ?? null),
    effort: patch.effort !== undefined ? patch.effort : (prev?.effort ?? null),
    tries: patch.tries !== undefined ? patch.tries.map((t) => ({ ...t })) : (prev?.tries ?? []),
    done: patch.done !== undefined ? patch.done : (prev?.done ?? false),
    status: patch.status !== undefined ? patch.status : (prev?.status ?? null),
    served: patch.served !== undefined ? patch.served : (prev?.served ?? null),
    ...(patch.callerId !== undefined
      ? { callerId: clean(patch.callerId, 120) }
      : prev?.callerId
        ? { callerId: prev.callerId }
        : {}),
  }
  sessions.delete(session)
  sessions.set(session, row)
  if (sessions.size > MAX_SESSIONS) {
    const oldest = sessions.keys().next().value
    if (oldest) sessions.delete(oldest)
  }
  notify(session)
  return snapshot(row)
}

/**
 * 回填最后一次尝试的上游回报档位（Magpie `/v1/magpie/route` 的 tries[].tier_served）。
 * 上游未声明或只回报 auto/default 时不做任何修改。
 */
export function setMagpieSessionRouteTryTierServed(
  sessionInput: string | undefined,
  tierServedInput: unknown,
): MagpieSessionRoute | null {
  const session = clean(sessionInput, 200)
  const tierServed = normalizeServedServiceTier(tierServedInput)
  if (!session || !tierServed) return null
  const prev = sessions.get(session)
  if (!prev || prev.tries.length === 0) return null
  const tries = prev.tries.map((t) => ({ ...t }))
  const lastTry = tries[tries.length - 1]
  if (!lastTry) return null
  tries[tries.length - 1] = { ...lastTry, tier_served: tierServed }
  return touchMagpieSessionRoute(session, { tries })
}

/**
 * 回填最后一次尝试的失败原因（Magpie `/v1/magpie/route` 的 tries[].fail）。
 * 上游拒绝、网络异常或半途断流时写入，保留来源与错误摘要，不落请求正文。
 */
export function setMagpieSessionRouteTryFail(
  sessionInput: string | undefined,
  failInput: unknown,
): MagpieSessionRoute | null {
  const session = clean(sessionInput, 200)
  const fail = clean(failInput, 300)
  if (!session || !fail) return null
  const prev = sessions.get(session)
  if (!prev || prev.tries.length === 0) return null
  const tries = prev.tries.map((t) => ({ ...t }))
  const lastTry = tries[tries.length - 1]
  if (!lastTry) return null
  tries[tries.length - 1] = { ...lastTry, fail }
  return touchMagpieSessionRoute(session, { tries })
}

export function completeMagpieSessionRoute(
  sessionInput: string | undefined,
  patch: Pick<MagpieSessionRoutePatch, 'done' | 'status' | 'served'>,
): MagpieSessionRoute | null {
  const session = clean(sessionInput, 200)
  if (!session) return null
  const prev = sessions.get(session)
  if (!prev) return null
  return touchMagpieSessionRoute(session, patch)
}

export function getMagpieSessionRoute(
  sessionInput: string,
  access: { callerId?: string; full: boolean },
): MagpieSessionRoute | null {
  const session = clean(sessionInput, 200)
  if (!session) return null
  const row = sessions.get(session)
  if (!row) return null
  if (!access.full && access.callerId && row.callerId && row.callerId !== access.callerId) {
    return null
  }
  return snapshot(row)
}

export async function waitForMagpieSessionRoute(input: {
  session: string
  callerId?: string
  full: boolean
  after?: number
  waitSeconds?: number
}): Promise<MagpieSessionRoute | null> {
  const session = clean(input.session, 200)
  if (!session) return null
  const first = getMagpieSessionRoute(session, { callerId: input.callerId, full: input.full })
  if (!first) return null
  if (input.after === undefined) return first
  const waitSeconds = Math.max(0, Math.min(MAX_WAIT_SECONDS, input.waitSeconds ?? 0))
  if (first.seq > input.after || waitSeconds <= 0) return first
  await new Promise<void>((resolve) => {
    let settled = false
    const done = () => {
      if (settled) return
      settled = true
      clearTimeout(timer)
      resolve()
    }
    const timer = setTimeout(done, waitSeconds * 1000)
    let set = waiters.get(session)
    if (!set) {
      set = new Set()
      waiters.set(session, set)
    }
    set.add(done)
  })
  return getMagpieSessionRoute(session, { callerId: input.callerId, full: input.full })
}

export function resetMagpieSessionRoutesForTest(): void {
  sessions.clear()
  for (const set of waiters.values()) for (const fn of set) fn()
  waiters.clear()
  sequence = 0
}
