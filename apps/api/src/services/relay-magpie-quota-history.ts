/**
 * Magpie 配额历史（2026-12-22 第 259 批，对标 Magpie `GET /v1/magpie/quotas/history`）。
 *
 * 每次读取账号窗口时把「还剩多少」按账号/窗口追加成时间点，落盘到
 * `IHUI_MAGPIE_ADMIN_DIR/quota-history.json`（默认 `~/.ihui-relay/magpie-admin`），
 * 与 Magpie 一样只存数字（at/left/start/resetsAt/limit），不存 Token、提示词或账号凭据。
 *
 * 采样规则对齐 Magpie：
 * - 同一窗口一个周期内至少间隔 5 分钟留一点，30 秒内的新读数覆盖旧点；
 * - 连续相同的读数只保留首个与最新点；
 * - 重置时间跨周期、滚动窗口重置移动、或固定窗口重置后回落超过 5 个百分点，视为新周期；
 * - 中退（前一点建立新周期、后一点又回到原周期）在读取时即丢弃；
 * - 保留 45 天，单窗口最多 6000 个点。
 */
import { promises as fs } from 'node:fs'
import path from 'node:path'
import { magpieAdminDir } from './relay-magpie-account-groups.js'
import {
  isoQuotaSeconds,
  normalizeQuotaWindows,
  parseQuotaTimeMs,
} from './relay-magpie-quota-windows.js'
import {
  noteMagpieQuotaMisses,
  readMagpieQuotaMisses,
  type QuotaMiss,
} from './relay-magpie-quota-misses.js'

export interface QuotaHistoryPoint {
  at: string
  left: number
  start?: string
  resetsAt?: string
  limit?: number
}

export interface QuotaHistoryLine {
  name: string
  points: QuotaHistoryPoint[]
}

export interface QuotaHistoryAccount {
  provider: string
  user: string
  lines: QuotaHistoryLine[]
  misses?: QuotaMiss[]
}

export interface QuotaHistoryProviderInput {
  id: string
  accounts?: Array<{
    id?: string
    name?: string
    user?: string
    windows?: unknown[]
    readError?: string
    error?: string
    readDeferred?: boolean
    asOf?: unknown
    readAt?: unknown
    healthStatus?: string
  }>
}

export interface QuotaHistoryQuery {
  sinceMs: number
  provider?: string
  user?: string
  allowedProviders?: Iterable<string>
}

type QuotaHistoryFile = Record<string, Record<string, QuotaHistoryPoint[]>>

export const QUOTA_HISTORY_KEPT_MS = 45 * 24 * 60 * 60 * 1000
export const QUOTA_HISTORY_MAX_POINTS = 6000
export const QUOTA_HISTORY_GAP_MS = 5 * 60 * 1000
export const QUOTA_HISTORY_SAME_MS = 30 * 1000
export const QUOTA_HISTORY_SLACK_MS = 5 * 60 * 1000

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {}
}

function finiteNumber(value: unknown): number | null {
  const n = typeof value === 'number' ? value : Number(value)
  return Number.isFinite(n) ? n : null
}

export function quotaHistoryFilePath(): string {
  return path.join(magpieAdminDir(), 'quota-history.json')
}

function windowSpanMs(name: string): number {
  const lower = name.trim().toLowerCase()
  const unit = (raw: string): number => {
    if (raw.startsWith('h')) return 60 * 60 * 1000
    if (raw.startsWith('d')) return 24 * 60 * 60 * 1000
    if (raw.startsWith('w')) return 7 * 24 * 60 * 60 * 1000
    return 30 * 24 * 60 * 60 * 1000
  }
  const en = lower.match(/(\d+(?:\.\d+)?)\s*(hours?|hrs?|h|days?|d|weeks?|wks?|w|months?)\b/)
  if (en) {
    const n = Number(en[1])
    if (Number.isFinite(n) && n > 0) return Math.trunc(n * unit(en[2] ?? 'month'))
  }
  const cjk = lower.match(/(\d+(?:\.\d+)?)\s*(小时|天|日|周|星期|月)/)
  if (cjk) {
    const n = Number(cjk[1])
    if (Number.isFinite(n) && n > 0) {
      const raw = cjk[2]
      const ms =
        raw === '小时'
          ? 60 * 60 * 1000
          : raw === '天' || raw === '日'
            ? 24 * 60 * 60 * 1000
            : raw === '月'
              ? 30 * 24 * 60 * 60 * 1000
              : 7 * 24 * 60 * 60 * 1000
      return Math.trunc(n * ms)
    }
  }
  if (/\bdaily\b/.test(lower)) return 24 * 60 * 60 * 1000
  if (/\bweekly\b/.test(lower)) return 7 * 24 * 60 * 60 * 1000
  if (/\bmonthly\b/.test(lower) || /^month\b/.test(lower)) return 30 * 24 * 60 * 60 * 1000
  if (lower.includes('每日') || lower.includes('每天')) return 24 * 60 * 60 * 1000
  if (lower.includes('每周')) return 7 * 24 * 60 * 60 * 1000
  if (lower.includes('每月')) return 30 * 24 * 60 * 60 * 1000
  return 0
}

function cycleStartIso(resetsMs: number, name: string): string | undefined {
  const span = windowSpanMs(name)
  if (span <= 0) return undefined
  if (/month|月/i.test(name)) {
    const d = new Date(resetsMs)
    d.setUTCMonth(d.getUTCMonth() - 1)
    return isoQuotaSeconds(d.getTime())
  }
  return isoQuotaSeconds(resetsMs - span)
}

function rawLimitOf(windowsRaw: unknown[], name: string): number | null {
  for (const item of windowsRaw) {
    const w = asRecord(item)
    const label = String(w.name ?? w.label ?? w.window ?? '').trim() || 'window'
    if (label !== name) continue
    const limit = finiteNumber(w.limit)
    if (limit !== null && limit > 0) return limit
  }
  return null
}

function pointTimeMs(point: QuotaHistoryPoint): number {
  return Date.parse(point.at)
}

function pointResetMs(point: QuotaHistoryPoint): number | null {
  return point.resetsAt ? Date.parse(point.resetsAt) : null
}

function pointsHaveSameValue(a: QuotaHistoryPoint, b: QuotaHistoryPoint): boolean {
  return Math.abs(a.left - b.left) < 0.05 && (a.limit ?? 0) === (b.limit ?? 0)
}

function startsNewCycle(a: QuotaHistoryPoint, b: QuotaHistoryPoint): boolean {
  const slack = QUOTA_HISTORY_SLACK_MS
  const aAt = pointTimeMs(a)
  const bAt = pointTimeMs(b)
  const aReset = pointResetMs(a)
  const bReset = pointResetMs(b)
  if (aReset === null && bReset === null) return b.left > a.left + 5
  if (aReset === null || bReset === null) return true
  if (aReset <= bAt && !(bReset > bAt && Math.abs(bReset - aReset) <= slack)) return true
  const moved = bReset - aReset
  const dt = bAt - aAt
  const rolling = moved > 0 && Math.abs(moved - dt) <= slack
  if (!rolling && Math.abs(moved) <= slack && b.left > a.left + 5) return true
  return moved > dt + slack || moved < -slack
}

function isBlip(a: QuotaHistoryPoint, b: QuotaHistoryPoint, c: QuotaHistoryPoint): boolean {
  const aReset = pointResetMs(a)
  const bReset = pointResetMs(b)
  const cReset = pointResetMs(c)
  if (aReset === null || cReset === null) return false
  if (bReset !== null && Math.abs(bReset - aReset) > QUOTA_HISTORY_SLACK_MS) return false
  return startsNewCycle(a, b) && !startsNewCycle(a, c)
}

function withoutBlips(points: QuotaHistoryPoint[]): QuotaHistoryPoint[] {
  const out: QuotaHistoryPoint[] = []
  for (let i = 0; i < points.length; i += 1) {
    const p = points[i]!
    if (i > 0 && i + 1 < points.length) {
      const prev = out.length > 0 ? out[out.length - 1]! : points[i - 1]!
      if (isBlip(prev, p, points[i + 1]!)) continue
    }
    out.push(p)
  }
  return out
}

function addPoint(points: QuotaHistoryPoint[], next: QuotaHistoryPoint): QuotaHistoryPoint[] {
  const k = points.length
  if (k > 0 && pointTimeMs(next) <= pointTimeMs(points[k - 1]!)) return points
  const out = points.slice()
  if (out.length >= 2 && isBlip(out[out.length - 2]!, out[out.length - 1]!, next)) out.pop()
  const m = out.length
  if (m >= 2) {
    const prev = out[m - 2]!
    const last = out[m - 1]!
    if (!startsNewCycle(prev, last) && !startsNewCycle(last, next) && !startsNewCycle(prev, next)) {
      const flat = pointsHaveSameValue(next, last) && pointsHaveSameValue(last, prev)
      if (flat || pointTimeMs(next) - pointTimeMs(prev) < QUOTA_HISTORY_GAP_MS) {
        out[m - 1] = next
        return out
      }
    }
  }
  if (
    m >= 1 &&
    pointTimeMs(next) - pointTimeMs(out[m - 1]!) < QUOTA_HISTORY_SAME_MS &&
    !startsNewCycle(out[m - 1]!, next)
  ) {
    out[m - 1] = next
    return out
  }
  out.push(next)
  return out
}

function pruneHistory(history: QuotaHistoryFile, nowMs: number): boolean {
  const cut = nowMs - QUOTA_HISTORY_KEPT_MS
  let changed = false
  for (const [key, windows] of Object.entries(history)) {
    for (const [name, points] of Object.entries(windows)) {
      let kept = points.filter((p) => pointTimeMs(p) >= cut)
      if (kept.length > QUOTA_HISTORY_MAX_POINTS) {
        kept = kept.slice(kept.length - QUOTA_HISTORY_MAX_POINTS)
      }
      if (kept.length !== points.length) changed = true
      if (kept.length === 0) delete windows[name]
      else windows[name] = kept
    }
    if (Object.keys(windows).length === 0) {
      delete history[key]
      changed = true
    }
  }
  return changed
}

function sanitizePoint(raw: unknown): QuotaHistoryPoint | null {
  const r = asRecord(raw)
  const atMs = parseQuotaTimeMs(r.at)
  const leftRaw = finiteNumber(r.left)
  if (atMs === null || leftRaw === null) return null
  const point: QuotaHistoryPoint = {
    at: isoQuotaSeconds(atMs),
    left: Math.round(Math.max(0, Math.min(100, leftRaw)) * 100) / 100,
  }
  const startMs = parseQuotaTimeMs(r.start)
  if (startMs !== null) point.start = isoQuotaSeconds(startMs)
  const resetsMs = parseQuotaTimeMs(r.resetsAt)
  if (resetsMs !== null) point.resetsAt = isoQuotaSeconds(resetsMs)
  const limit = finiteNumber(r.limit)
  if (limit !== null && limit > 0) point.limit = limit
  return point
}

function sanitizeHistory(raw: unknown): QuotaHistoryFile {
  const out: QuotaHistoryFile = {}
  const root = asRecord(raw)
  for (const [key, windowsRaw] of Object.entries(root)) {
    const windows = asRecord(windowsRaw)
    const cleanWindows: Record<string, QuotaHistoryPoint[]> = {}
    for (const [name, pointsRaw] of Object.entries(windows)) {
      if (!Array.isArray(pointsRaw)) continue
      const points = pointsRaw
        .map(sanitizePoint)
        .filter((p): p is QuotaHistoryPoint => p !== null)
        .sort((a, b) => pointTimeMs(a) - pointTimeMs(b))
      if (points.length > 0) cleanWindows[name] = withoutBlips(points)
    }
    if (Object.keys(cleanWindows).length > 0) out[key] = cleanWindows
  }
  return out
}

async function readHistory(): Promise<QuotaHistoryFile> {
  const file = quotaHistoryFilePath()
  let raw: string
  try {
    raw = await fs.readFile(file, 'utf8')
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === 'ENOENT') return {}
    throw err
  }
  if (!raw.trim()) return {}
  try {
    return sanitizeHistory(JSON.parse(raw))
  } catch {
    // 保留损坏原文件以便排查，不把坏 JSON 当历史继续写回去。
    try {
      await fs.rename(file, `${file}.corrupt-${Date.now()}`)
    } catch {
      // 改名失败也不阻塞后续读取，按空历史返回。
    }
    return {}
  }
}

async function writeHistory(history: QuotaHistoryFile): Promise<void> {
  const file = quotaHistoryFilePath()
  await fs.mkdir(path.dirname(file), { recursive: true, mode: 0o700 })
  const tmp = `${file}.${process.pid}.${Date.now()}.${Math.random().toString(36).slice(2)}.tmp`
  try {
    await fs.writeFile(tmp, JSON.stringify(history), { encoding: 'utf8', mode: 0o600 })
    await fs.rename(tmp, file)
  } catch (err) {
    try {
      await fs.rm(tmp, { force: true })
    } catch {
      // 清理临时文件失败不覆盖原始写入错误。
    }
    throw err
  }
}

function buildHistoryEntries(
  providers: QuotaHistoryProviderInput[],
  nowMs: number,
): Array<{ key: string; name: string; point: QuotaHistoryPoint }> {
  const at = isoQuotaSeconds(nowMs)
  const entries: Array<{ key: string; name: string; point: QuotaHistoryPoint }> = []
  for (const provider of providers) {
    const providerId = String(provider.id ?? '').trim()
    if (!providerId) continue
    for (const account of provider.accounts ?? []) {
      const user = String(account.user ?? account.name ?? account.id ?? '').trim()
      if (!user) continue
      const windowsRaw = Array.isArray(account.windows) ? account.windows : []
      if (windowsRaw.length === 0) continue
      for (const normalized of normalizeQuotaWindows(windowsRaw)) {
        const name = String(normalized.name ?? '').trim()
        if (!name) continue
        const used = finiteNumber(normalized.used)
        if (used === null) continue
        const left = Math.round(Math.max(0, Math.min(100, 100 - used)) * 100) / 100
        const point: QuotaHistoryPoint = { at, left }
        const resetsMs = parseQuotaTimeMs(normalized.resetsAt)
        if (resetsMs !== null) {
          point.resetsAt = isoQuotaSeconds(resetsMs)
          const start = cycleStartIso(resetsMs, name)
          if (start) point.start = start
        } else {
          const limit = rawLimitOf(windowsRaw, name)
          if (limit !== null) point.limit = limit
        }
        entries.push({ key: `${providerId}|${user.toLowerCase()}`, name, point })
      }
    }
  }
  return entries
}

async function recordNow(providers: QuotaHistoryProviderInput[], nowMs: number): Promise<void> {
  const entries = buildHistoryEntries(providers, nowMs)
  const history = await readHistory()
  let changed = false
  for (const entry of entries) {
    const windows = history[entry.key] ?? (history[entry.key] = {})
    const points = windows[entry.name] ?? []
    const next = addPoint(points, entry.point)
    if (next !== points) {
      windows[entry.name] = next
      changed = true
    }
  }
  changed = pruneHistory(history, nowMs) || changed
  if (changed) await writeHistory(history)
  const latestAt = new Map<string, number>()
  for (const [key, windows] of Object.entries(history)) {
    let latest = -Infinity
    for (const points of Object.values(windows)) {
      const last = points[points.length - 1]
      if (last) {
        const atMs = pointTimeMs(last)
        if (Number.isFinite(atMs) && atMs > latest) latest = atMs
      }
    }
    if (Number.isFinite(latest)) latestAt.set(key, latest)
  }
  const freshKeys = new Set(entries.map((entry) => entry.key))
  const missAccounts: Array<{
    key: string
    raw: Record<string, unknown>
    lastReadingAtMs: number | null
  }> = []
  for (const provider of providers) {
    const providerId = String(provider.id ?? '').trim()
    if (!providerId) continue
    for (const account of provider.accounts ?? []) {
      const user = String(account.user ?? account.name ?? account.id ?? '').trim()
      if (!user) continue
      const key = `${providerId}|${user.toLowerCase()}`
      if (freshKeys.has(key)) continue
      missAccounts.push({
        key,
        raw: {
          readError: account.readError,
          error: account.error,
          readDeferred: account.readDeferred,
          asOf: account.asOf,
          readAt: account.readAt,
          healthStatus: account.healthStatus,
        },
        lastReadingAtMs: latestAt.get(key) ?? null,
      })
    }
  }
  if (missAccounts.length > 0) {
    await noteMagpieQuotaMisses(missAccounts, nowMs).catch(() => {})
  }
}

let recordQueue: Promise<void> = Promise.resolve()

/** 把当前 provider 账号窗口快照追加进配额历史；同进程写操作串行，避免覆盖并发读取。 */
export function recordMagpieQuotaHistory(
  providers: QuotaHistoryProviderInput[],
  nowMs: number = Date.now(),
): Promise<void> {
  const task = recordQueue.then(() => recordNow(providers, nowMs))
  recordQueue = task.catch(() => {})
  return task
}

export function quotaHistorySince(days: unknown, nowMs: number = Date.now()): number {
  const raw = typeof days === 'string' || typeof days === 'number' ? String(days).trim() : ''
  if (raw) {
    const n = Number(raw)
    if (Number.isFinite(n) && n > 0 && n * 24 * 60 * 60 * 1000 <= QUOTA_HISTORY_KEPT_MS) {
      return nowMs - Math.trunc(n * 24 * 60 * 60 * 1000)
    }
  }
  return nowMs - QUOTA_HISTORY_KEPT_MS
}

export async function queryMagpieQuotaHistory(
  query: QuotaHistoryQuery,
): Promise<QuotaHistoryAccount[]> {
  const [history, misses] = await Promise.all([readHistory(), readMagpieQuotaMisses(query.sinceMs)])
  const allowed =
    query.allowedProviders !== undefined ? new Set(Array.from(query.allowedProviders)) : null
  const providerFilter = query.provider?.trim() || ''
  const userFilter = query.user?.trim().toLowerCase() || ''
  const out: QuotaHistoryAccount[] = []
  for (const key of Object.keys(history).sort()) {
    const cutAt = key.indexOf('|')
    if (cutAt < 0) continue
    const provider = key.slice(0, cutAt)
    const user = key.slice(cutAt + 1)
    if (allowed && !allowed.has(provider)) continue
    if (providerFilter && provider !== providerFilter) continue
    if (userFilter && user !== userFilter) continue
    const lines: QuotaHistoryLine[] = []
    const windows = history[key] ?? {}
    for (const name of Object.keys(windows).sort()) {
      const points = windows[name] ?? []
      if (points.length === 0) continue
      let idx = points.findIndex((p) => pointTimeMs(p) >= query.sinceMs)
      if (idx < 0) idx = points.length - 1
      else if (idx > 0) idx -= 1
      lines.push({ name, points: points.slice(idx) })
    }
    if (lines.length > 0) {
      const accountMisses = misses.get(key)
      out.push({
        provider,
        user,
        lines,
        ...(accountMisses && accountMisses.length > 0 ? { misses: accountMisses } : {}),
      })
    }
  }
  return out
}
