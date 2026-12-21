// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * Magpie Daily warm-up（每日预热，第 194 批）。
 *
 * 对标 Magpie 的每日保活预热：每天在设定 UTC 时刻对号池做一次完整巡检（临期换票、
 * 闲置保活、健康检查），把结果持久化到独立状态文件，供管理端查看。默认关闭，
 * 通过管理 API 或状态文件开启；同一天内不重复执行，时钟未到不执行，异常记为 failed 不冒称成功。
 * 状态文件默认与 Relay Library 配置同目录（`warmup.json`），可用 `RELAY_MAGPIE_WARMUP_FILE` 覆盖。
 */
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { logger } from '../utils/logger.js'
import { sweepAccountPool } from './relay-account-pool-scheduler.js'
import { libraryConfigPath } from './relay-library-paths.js'

export interface MagpieWarmupResult {
  day: string
  startedAt: string
  finishedAt: string
  status: 'ok' | 'failed'
  refreshed: number
  refreshFailed: number
  keepalive: number
  healthChecked: number
  healthFailed: number
  healthRecovered: number
  skipped: boolean
  error?: string
}

export interface MagpieWarmupSettings {
  enabled: boolean
  hourUtc: number
  minuteUtc: number
  lastRunDay: string | null
  lastResult: MagpieWarmupResult | null
}

export interface MagpieWarmupDecision {
  due: boolean
  day: string
  reason: 'disabled' | 'already_ran_today' | 'before_scheduled_time' | 'due'
}

export class MagpieWarmupError extends Error {
  statusCode: number
  code: string
  constructor(message: string, statusCode: number, code: string) {
    super(message)
    this.name = 'MagpieWarmupError'
    this.statusCode = statusCode
    this.code = code
  }
}

const DEFAULT_SETTINGS: MagpieWarmupSettings = {
  enabled: false,
  hourUtc: 3,
  minuteUtc: 0,
  lastRunDay: null,
  lastResult: null,
}

export function magpieWarmupFilePath(env: NodeJS.ProcessEnv = process.env): string {
  const override = String(env.RELAY_MAGPIE_WARMUP_FILE ?? '').trim()
  if (override) return override
  return join(dirname(libraryConfigPath()), 'warmup.json')
}

export function utcDayKey(now: Date): string {
  return now.toISOString().slice(0, 10)
}

function normalizeResult(raw: unknown): MagpieWarmupResult | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null
  const r = raw as Record<string, unknown>
  const num = (v: unknown): number => {
    const n = Number(v)
    return Number.isFinite(n) && n >= 0 ? Math.trunc(n) : 0
  }
  const status = r.status === 'ok' ? 'ok' : r.status === 'failed' ? 'failed' : null
  if (!status) return null
  const out: MagpieWarmupResult = {
    day: String(r.day ?? ''),
    startedAt: String(r.startedAt ?? ''),
    finishedAt: String(r.finishedAt ?? ''),
    status,
    refreshed: num(r.refreshed),
    refreshFailed: num(r.refreshFailed),
    keepalive: num(r.keepalive),
    healthChecked: num(r.healthChecked),
    healthFailed: num(r.healthFailed),
    healthRecovered: num(r.healthRecovered),
    skipped: r.skipped === true,
  }
  if (typeof r.error === 'string' && r.error) out.error = r.error.slice(0, 300)
  return out
}

/** 容错归一：状态文件损坏或字段越界时回落到安全默认，不抛异常阻断服务启动。 */
export function normalizeWarmupSettings(raw: unknown): MagpieWarmupSettings {
  const r =
    raw && typeof raw === 'object' && !Array.isArray(raw) ? (raw as Record<string, unknown>) : {}
  const hour = Number(r.hourUtc)
  const minute = Number(r.minuteUtc)
  const day =
    typeof r.lastRunDay === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(r.lastRunDay)
      ? r.lastRunDay
      : null
  return {
    enabled: r.enabled === true,
    hourUtc: Number.isFinite(hour)
      ? Math.min(23, Math.max(0, Math.trunc(hour)))
      : DEFAULT_SETTINGS.hourUtc,
    minuteUtc: Number.isFinite(minute)
      ? Math.min(59, Math.max(0, Math.trunc(minute)))
      : DEFAULT_SETTINGS.minuteUtc,
    lastRunDay: day,
    lastResult: normalizeResult(r.lastResult),
  }
}

export function readMagpieWarmupSettings(
  file: string = magpieWarmupFilePath(),
): MagpieWarmupSettings {
  try {
    if (!existsSync(file)) return { ...DEFAULT_SETTINGS }
    return normalizeWarmupSettings(JSON.parse(readFileSync(file, 'utf8')))
  } catch {
    return { ...DEFAULT_SETTINGS }
  }
}

export function saveMagpieWarmupSettings(
  settings: MagpieWarmupSettings,
  file: string = magpieWarmupFilePath(),
): MagpieWarmupSettings {
  const normalized = normalizeWarmupSettings(settings)
  mkdirSync(dirname(file), { recursive: true })
  const tmp = `${file}.${process.pid}.tmp`
  writeFileSync(tmp, `${JSON.stringify(normalized, null, 2)}\n`, { encoding: 'utf8', mode: 0o600 })
  renameSync(tmp, file)
  return normalized
}

/** 严格校验管理端写入：只允许 enabled/hourUtc/minuteUtc，类型或范围不对显式 400。 */
export function updateMagpieWarmupSettings(
  patch: unknown,
  file: string = magpieWarmupFilePath(),
): MagpieWarmupSettings {
  const raw =
    patch && typeof patch === 'object' && !Array.isArray(patch)
      ? (patch as Record<string, unknown>)
      : {}
  const next = readMagpieWarmupSettings(file)
  if (raw.enabled !== undefined) {
    if (typeof raw.enabled !== 'boolean') {
      throw new MagpieWarmupError('enabled 必须是布尔值', 400, 'warmup_invalid_enabled')
    }
    next.enabled = raw.enabled
  }
  if (raw.hourUtc !== undefined) {
    const hour = Number(raw.hourUtc)
    if (!Number.isInteger(hour) || hour < 0 || hour > 23) {
      throw new MagpieWarmupError('hourUtc 必须是 0–23 的整数', 400, 'warmup_invalid_hour')
    }
    next.hourUtc = hour
  }
  if (raw.minuteUtc !== undefined) {
    const minute = Number(raw.minuteUtc)
    if (!Number.isInteger(minute) || minute < 0 || minute > 59) {
      throw new MagpieWarmupError('minuteUtc 必须是 0–59 的整数', 400, 'warmup_invalid_minute')
    }
    next.minuteUtc = minute
  }
  return saveMagpieWarmupSettings(next, file)
}

/** 纯判据：今天是否到点且尚未执行。 */
export function warmupDecision(
  settings: MagpieWarmupSettings,
  now: Date = new Date(),
): MagpieWarmupDecision {
  const day = utcDayKey(now)
  if (!settings.enabled) return { due: false, day, reason: 'disabled' }
  if (settings.lastRunDay === day) return { due: false, day, reason: 'already_ran_today' }
  const currentMinutes = now.getUTCHours() * 60 + now.getUTCMinutes()
  const scheduledMinutes = settings.hourUtc * 60 + settings.minuteUtc
  if (currentMinutes < scheduledMinutes) return { due: false, day, reason: 'before_scheduled_time' }
  return { due: true, day, reason: 'due' }
}

type SweepOutcome = {
  refreshed?: number
  refreshFailed?: number
  keepalive?: number
  healthChecked?: number
  healthFailed?: number
  healthRecovered?: number
  skipped?: boolean
}

export interface RunMagpieWarmupOptions {
  force?: boolean
  now?: Date
  file?: string
  sweep?: () => Promise<SweepOutcome>
  write?: boolean
}

/** 执行（或按判据跳过）每日预热。异常写入 failed 结果并返回，绝不冒称 ok。 */
export async function runMagpieDailyWarmup(opts: RunMagpieWarmupOptions = {}): Promise<{
  ran: boolean
  reason: MagpieWarmupDecision['reason'] | 'ran'
  settings: MagpieWarmupSettings
  result?: MagpieWarmupResult
}> {
  const file = opts.file ?? magpieWarmupFilePath()
  const settings = readMagpieWarmupSettings(file)
  const now = opts.now ?? new Date()
  const day = utcDayKey(now)
  const decision = warmupDecision(settings, now)
  if (!opts.force && !decision.due) {
    return { ran: false, reason: decision.reason, settings }
  }
  const startedAt = now.toISOString()
  let result: MagpieWarmupResult
  try {
    const sweep = opts.sweep ?? (() => sweepAccountPool())
    const out = (await sweep()) ?? {}
    result = {
      day,
      startedAt,
      finishedAt: new Date().toISOString(),
      status: 'ok',
      refreshed: Number(out.refreshed ?? 0),
      refreshFailed: Number(out.refreshFailed ?? 0),
      keepalive: Number(out.keepalive ?? 0),
      healthChecked: Number(out.healthChecked ?? 0),
      healthFailed: Number(out.healthFailed ?? 0),
      healthRecovered: Number(out.healthRecovered ?? 0),
      skipped: out.skipped === true,
    }
  } catch (err) {
    result = {
      day,
      startedAt,
      finishedAt: new Date().toISOString(),
      status: 'failed',
      refreshed: 0,
      refreshFailed: 0,
      keepalive: 0,
      healthChecked: 0,
      healthFailed: 0,
      healthRecovered: 0,
      skipped: false,
      error: (err instanceof Error ? err.message : String(err)).slice(0, 300),
    }
  }
  const next: MagpieWarmupSettings = { ...settings, lastRunDay: day, lastResult: result }
  if (opts.write !== false) saveMagpieWarmupSettings(next, file)
  return { ran: true, reason: 'ran', settings: next, result }
}

let warmupTimer: NodeJS.Timeout | null = null
let warmupBootTimer: NodeJS.Timeout | null = null

/** 每 5 分钟检查一次是否到点；ENABLE_MAGPIE_DAILY_WARMUP=false 可关闭调度器。 */
export function startMagpieDailyWarmupScheduler(): void {
  if (warmupTimer || process.env.ENABLE_MAGPIE_DAILY_WARMUP === 'false') return
  const tick = () => {
    void runMagpieDailyWarmup()
      .then((r) => {
        if (r.ran) {
          logger.info('[magpie-warmup] 每日预热完成', {
            day: r.result?.day,
            status: r.result?.status,
            refreshed: r.result?.refreshed,
            failed: r.result?.status === 'failed',
          })
        }
      })
      .catch((err) => {
        logger.warn('[magpie-warmup] 每日预热调度异常', {
          reason: err instanceof Error ? err.message.slice(0, 200) : String(err).slice(0, 200),
        })
      })
  }
  warmupTimer = setInterval(tick, 5 * 60 * 1000)
  warmupTimer.unref?.()
  warmupBootTimer = setTimeout(tick, 60 * 1000)
  warmupBootTimer.unref?.()
}

export function stopMagpieDailyWarmupScheduler(): void {
  if (warmupTimer) clearInterval(warmupTimer)
  if (warmupBootTimer) clearTimeout(warmupBootTimer)
  warmupTimer = null
  warmupBootTimer = null
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
