/**
 * Magpie Counting users 的本机匿名统计（第 295 批）。
 *
 * 上游 Magpie 默认把匿名事件发往官方统计服务；本仓遵守零付费与隐私边界，
 * 不接任何外部遥测，只在本机落一份匿名聚合计数，供设置页开关与后续本地洞察使用。
 * - 默认关闭（与源码构建一致），在设置 MCP 中通过 `privacy.countMe` 显式开启；
 * - `DO_NOT_TRACK=1` 或 `MAGPIE_NO_STATS=1` 时无条件关闭，且不覆盖已存设置；
 * - `privacy.shareUsage=false` 时只累计每日调用次数，不记录供应商/模型/路由名；
 * - 不记录 Base URL、账号、Key、提示词、用量；任何失败都不影响主链路；
 * - 计数在内存聚合、定时原子落盘，避免每次请求同步写文件。
 */
import { randomUUID } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { libraryConfigPath } from './relay-library-paths.js'

export interface MagpieStatsSettings {
  countMe: boolean
  shareUsage: boolean
  disabledByEnv: boolean
}

export interface MagpieStatsDay {
  calls: number
  providers?: Record<string, number>
  models?: Record<string, number>
  routes?: Record<string, number>
}

interface MagpieStatsState {
  countMe: boolean
  shareUsage: boolean
  installId: string
  days: Record<string, MagpieStatsDay>
}

export interface MagpieLocalUsageInput {
  providerCode?: string
  model?: string
  route?: string
}

interface StatsCache {
  file: string
  state: MagpieStatsState
  dirty: boolean
}

const MAX_DAYS = 90
const MAX_KEY_CHARS = 200
const FLUSH_DELAY_MS = 2500

let cache: StatsCache | null = null
let flushTimer: ReturnType<typeof setTimeout> | null = null

export function magpieStatsFilePath(env: NodeJS.ProcessEnv = process.env): string {
  const override = String(env.RELAY_MAGPIE_STATS_FILE ?? '').trim()
  if (override) return override
  return join(dirname(libraryConfigPath()), 'stats.json')
}

export function isMagpieStatsEnvDisabled(env: NodeJS.ProcessEnv = process.env): boolean {
  const truthy = (value: unknown): boolean => {
    const s = String(value ?? '')
      .trim()
      .toLowerCase()
    return s === '1' || s === 'true' || s === 'yes'
  }
  return truthy(env.DO_NOT_TRACK) || truthy(env.MAGPIE_NO_STATS)
}

function emptyState(): MagpieStatsState {
  return { countMe: false, shareUsage: true, installId: '', days: {} }
}

function sanitizeCounterMap(raw: unknown): Record<string, number> | undefined {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined
  const out: Record<string, number> = {}
  for (const [key, value] of Object.entries(raw as Record<string, unknown>)) {
    const name = key.trim().slice(0, MAX_KEY_CHARS)
    const count = Number(value)
    if (!name || !Number.isFinite(count) || count <= 0) continue
    out[name] = Math.floor(count)
  }
  return Object.keys(out).length > 0 ? out : undefined
}

function pruneDays(
  days: Record<string, MagpieStatsDay>,
  now: Date,
): Record<string, MagpieStatsDay> {
  const cutoff = new Date(now.getTime() - MAX_DAYS * 86_400_000).toISOString().slice(0, 10)
  const out: Record<string, MagpieStatsDay> = {}
  for (const [day, value] of Object.entries(days)) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || day < cutoff) continue
    const record =
      value && typeof value === 'object' && !Array.isArray(value) ? value : ({} as MagpieStatsDay)
    const calls = Number(record.calls)
    if (!Number.isFinite(calls) || calls <= 0) continue
    const dayEntry: MagpieStatsDay = { calls: Math.floor(calls) }
    const providers = sanitizeCounterMap(record.providers)
    const models = sanitizeCounterMap(record.models)
    const routes = sanitizeCounterMap(record.routes)
    if (providers) dayEntry.providers = providers
    if (models) dayEntry.models = models
    if (routes) dayEntry.routes = routes
    out[day] = dayEntry
  }
  return out
}

function normalizeState(raw: unknown, now: Date = new Date()): MagpieStatsState {
  const r =
    raw && typeof raw === 'object' && !Array.isArray(raw) ? (raw as Record<string, unknown>) : {}
  const installId =
    typeof r.installId === 'string' && /^[a-zA-Z0-9_-]{8,128}$/.test(r.installId.trim())
      ? r.installId.trim()
      : ''
  const days =
    r.days && typeof r.days === 'object' && !Array.isArray(r.days)
      ? pruneDays(r.days as Record<string, MagpieStatsDay>, now)
      : {}
  return {
    countMe: r.countMe === true,
    shareUsage: r.shareUsage !== false,
    installId,
    days,
  }
}

function readStateFromDisk(file: string): MagpieStatsState {
  try {
    if (!existsSync(file)) return emptyState()
    return normalizeState(JSON.parse(readFileSync(file, 'utf8')))
  } catch {
    return emptyState()
  }
}

function getCachedState(file: string): MagpieStatsState {
  if (!cache || cache.file !== file) {
    cache = { file, state: readStateFromDisk(file), dirty: false }
  }
  return cache.state
}

function writeStateAtomic(file: string, state: MagpieStatsState): void {
  const normalized = normalizeState(state)
  mkdirSync(dirname(file), { recursive: true })
  const tmp = `${file}.${process.pid}.tmp`
  writeFileSync(tmp, `${JSON.stringify(normalized, null, 2)}\n`, { encoding: 'utf8', mode: 0o600 })
  renameSync(tmp, file)
}

export function readMagpieStatsSettings(
  file: string = magpieStatsFilePath(),
  env: NodeJS.ProcessEnv = process.env,
): MagpieStatsSettings {
  const state = getCachedState(file)
  return {
    countMe: state.countMe,
    shareUsage: state.shareUsage,
    disabledByEnv: isMagpieStatsEnvDisabled(env),
  }
}

/** 严格校验设置写入：只接受 countMe / shareUsage 布尔值。 */
export function updateMagpieStatsSettings(
  patch: unknown,
  file: string = magpieStatsFilePath(),
): MagpieStatsSettings {
  const raw =
    patch && typeof patch === 'object' && !Array.isArray(patch)
      ? (patch as Record<string, unknown>)
      : {}
  const next: MagpieStatsState = { ...getCachedState(file) }
  if (raw.countMe !== undefined) {
    if (typeof raw.countMe !== 'boolean') {
      throw new Error('countMe 必须是布尔值')
    }
    next.countMe = raw.countMe
  }
  if (raw.shareUsage !== undefined) {
    if (typeof raw.shareUsage !== 'boolean') {
      throw new Error('shareUsage 必须是布尔值')
    }
    next.shareUsage = raw.shareUsage
  }
  if (next.countMe && !next.installId) next.installId = randomUUID()
  writeStateAtomic(file, next)
  if (cache && cache.file === file) {
    cache.state = next
    cache.dirty = false
  }
  return readMagpieStatsSettings(file)
}

function bump(map: Record<string, number> | undefined, key: string): Record<string, number> {
  const next = { ...(map ?? {}) }
  next[key] = (next[key] ?? 0) + 1
  return next
}

function scheduleFlush(): void {
  if (flushTimer) return
  flushTimer = setTimeout(() => {
    flushTimer = null
    flushMagpieStats()
  }, FLUSH_DELAY_MS)
  flushTimer.unref?.()
}

/** 把一个匿名使用计数记入本机聚合（不入库、不外发）。返回是否被记录。 */
export function recordMagpieLocalUsage(
  input: MagpieLocalUsageInput,
  file: string = magpieStatsFilePath(),
  env: NodeJS.ProcessEnv = process.env,
  now: Date = new Date(),
): boolean {
  try {
    if (isMagpieStatsEnvDisabled(env)) return false
    const state = getCachedState(file)
    if (!state.countMe) return false
    const day = now.toISOString().slice(0, 10)
    state.days = pruneDays(state.days, now)
    const entry: MagpieStatsDay = state.days[day] ?? { calls: 0 }
    entry.calls += 1
    if (state.shareUsage) {
      const provider = String(input.providerCode ?? '')
        .trim()
        .slice(0, MAX_KEY_CHARS)
      const model = String(input.model ?? '')
        .trim()
        .slice(0, MAX_KEY_CHARS)
      const route = String(input.route ?? '')
        .trim()
        .slice(0, MAX_KEY_CHARS)
      if (provider) entry.providers = bump(entry.providers, provider)
      if (model) entry.models = bump(entry.models, model)
      if (route) entry.routes = bump(entry.routes, route)
    }
    state.days[day] = entry
    if (!cache) cache = { file, state, dirty: true }
    else {
      cache.state = state
      cache.dirty = true
    }
    scheduleFlush()
    return true
  } catch {
    return false
  }
}

export function flushMagpieStats(): void {
  try {
    if (!cache || !cache.dirty) return
    writeStateAtomic(cache.file, cache.state)
    cache.dirty = false
  } catch {
    /* 统计落盘失败不影响主链路 */
  }
}

export function readMagpieStatsSnapshot(
  file: string = magpieStatsFilePath(),
  env: NodeJS.ProcessEnv = process.env,
  now: Date = new Date(),
): {
  countMe: boolean
  shareUsage: boolean
  disabledByEnv: boolean
  installId: string
  days: Array<{ day: string } & MagpieStatsDay>
} {
  const state = getCachedState(file)
  const pruned = pruneDays(state.days, now)
  return {
    countMe: state.countMe,
    shareUsage: state.shareUsage,
    disabledByEnv: isMagpieStatsEnvDisabled(env),
    installId: state.installId,
    days: Object.entries(pruned)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([day, entry]) => ({ day, ...entry })),
  }
}

export function resetMagpieStatsCacheForTest(): void {
  if (flushTimer) clearTimeout(flushTimer)
  flushTimer = null
  cache = null
}
