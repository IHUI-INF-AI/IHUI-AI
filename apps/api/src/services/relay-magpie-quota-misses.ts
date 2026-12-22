/**
 * Magpie 配额缺口记录（2026-12-22 第 261 批，对标 Magpie `quota-misses.json`）。
 *
 * 配额历史只记录成功读到的点；某账号一段时间没有新读数时，这里记录这段区间：
 * 读取失败的原文原因（why），或沿用旧读数时那个旧读数的时刻（held）。
 * 平台快照没有厂商错误原文时，用账号健康状态 `down` 或历史中最后一次读数时刻兜底，
 * 不编造不存在的读数。落盘 `IHUI_MAGPIE_ADMIN_DIR/quota-misses.json`，45 天保留、单账号 400 段。
 */
import { promises as fs } from 'node:fs'
import path from 'node:path'
import { magpieAdminDir } from './relay-magpie-account-groups.js'
import { isoQuotaSeconds, parseQuotaTimeMs } from './relay-magpie-quota-windows.js'

export interface QuotaMiss {
  from: string
  to: string
  why?: string
  held?: string
}

export interface QuotaMissAccountInput {
  /** 与配额历史相同的账号键：`<providerId>|<user小写>`。 */
  key: string
  /** 平台账号快照原始对象，仅读取可选错误/时间/健康字段。 */
  raw: Record<string, unknown>
  /** 该账号在配额历史里最后一次成功读数的毫秒时间。 */
  lastReadingAtMs?: number | null
}

export const QUOTA_MISS_HELD_MS = 10 * 60 * 1000
export const QUOTA_MISS_JOIN_MS = 60 * 60 * 1000
export const QUOTA_MISS_SAVE_MS = 5 * 60 * 1000
export const QUOTA_MISS_MAX = 400
export const QUOTA_MISS_WHY_RUNES = 300

type QuotaMissFile = Record<string, QuotaMiss[]>

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {}
}

function textOf(value: unknown): string {
  return typeof value === 'string' ? value.trim() : ''
}

export function clipQuotaMissWhy(value: string): string {
  const text = value.trim()
  const runes = Array.from(text)
  if (runes.length <= QUOTA_MISS_WHY_RUNES) return text
  return `${runes.slice(0, QUOTA_MISS_WHY_RUNES).join('')}…`
}

export function quotaMissesFilePath(): string {
  return path.join(magpieAdminDir(), 'quota-misses.json')
}

function missOfAccount(
  input: QuotaMissAccountInput,
  nowMs: number,
): { why?: string; held?: string } | null {
  const raw = input.raw
  const failed = textOf(raw.readError) || textOf(raw.error)
  const deferred = raw.readDeferred === true
  if (failed && !deferred) return { why: clipQuotaMissWhy(failed) }
  const asOf = parseQuotaTimeMs(raw.asOf)
  if (asOf !== null) return { held: isoQuotaSeconds(asOf) }
  if (failed && deferred) return null
  const readAt = parseQuotaTimeMs(raw.readAt)
  if (readAt !== null && nowMs - readAt > QUOTA_MISS_HELD_MS) {
    return { held: isoQuotaSeconds(readAt) }
  }
  if (textOf(raw.healthStatus).toLowerCase() === 'down') {
    return { why: '账号健康状态：down' }
  }
  if (
    typeof input.lastReadingAtMs === 'number' &&
    Number.isFinite(input.lastReadingAtMs) &&
    nowMs - input.lastReadingAtMs > QUOTA_MISS_HELD_MS
  ) {
    return { held: isoQuotaSeconds(input.lastReadingAtMs) }
  }
  return null
}

function sanitizeMiss(raw: unknown): QuotaMiss | null {
  const r = asRecord(raw)
  const fromMs = parseQuotaTimeMs(r.from)
  const toMs = parseQuotaTimeMs(r.to)
  if (fromMs === null || toMs === null || toMs < fromMs) return null
  const why = textOf(r.why)
  const heldMs = parseQuotaTimeMs(r.held)
  return {
    from: isoQuotaSeconds(fromMs),
    to: isoQuotaSeconds(toMs),
    ...(why ? { why: clipQuotaMissWhy(why) } : {}),
    ...(heldMs !== null ? { held: isoQuotaSeconds(heldMs) } : {}),
  }
}

function missToMs(m: QuotaMiss): number {
  return parseQuotaTimeMs(m.to) ?? 0
}

function sanitizeMissFile(raw: unknown): QuotaMissFile {
  const out: QuotaMissFile = {}
  const root = asRecord(raw)
  for (const [key, listRaw] of Object.entries(root)) {
    if (!Array.isArray(listRaw)) continue
    const list = listRaw
      .map(sanitizeMiss)
      .filter((m): m is QuotaMiss => m !== null)
      .sort((a, b) => missToMs(a) - missToMs(b))
    if (list.length > 0) out[key] = list
  }
  return out
}

async function readMisses(): Promise<QuotaMissFile> {
  const file = quotaMissesFilePath()
  let raw: string
  try {
    raw = await fs.readFile(file, 'utf8')
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === 'ENOENT') return {}
    throw err
  }
  if (!raw.trim()) return {}
  try {
    return sanitizeMissFile(JSON.parse(raw))
  } catch {
    try {
      await fs.rename(file, `${file}.corrupt-${Date.now()}`)
    } catch {
      // 改名失败也不阻塞后续读取，按空文件返回。
    }
    return {}
  }
}

async function writeMisses(fileData: QuotaMissFile): Promise<void> {
  const file = quotaMissesFilePath()
  await fs.mkdir(path.dirname(file), { recursive: true, mode: 0o700 })
  const tmp = `${file}.${process.pid}.${Date.now()}.${Math.random().toString(36).slice(2)}.tmp`
  try {
    await fs.writeFile(tmp, JSON.stringify(fileData), { encoding: 'utf8', mode: 0o600 })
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

function pruneMisses(fileData: QuotaMissFile, nowMs: number): void {
  const cut = nowMs - 45 * 24 * 60 * 60 * 1000
  for (const key of Object.keys(fileData)) {
    let list = fileData[key] ?? []
    list = list.filter((m) => missToMs(m) >= cut)
    if (list.length > QUOTA_MISS_MAX) list = list.slice(list.length - QUOTA_MISS_MAX)
    if (list.length === 0) delete fileData[key]
    else fileData[key] = list
  }
}

/** 记录每个「没有新读数」账号的缺口区间；同因同旧读数 1 小时内续写，结束时刻推进满 5 分钟才落盘。 */
export async function noteMagpieQuotaMisses(
  accounts: QuotaMissAccountInput[],
  nowMs: number = Date.now(),
): Promise<void> {
  const now = Math.floor(nowMs / 1000) * 1000
  const pending: Array<{ key: string; why?: string; held?: string }> = []
  for (const account of accounts) {
    if (!account.key) continue
    const miss = missOfAccount(account, now)
    if (miss) pending.push({ key: account.key, ...miss })
  }
  if (pending.length === 0) return
  const fileData = await readMisses()
  let save = false
  for (const item of pending) {
    const list = fileData[item.key] ?? (fileData[item.key] = [])
    const last = list[list.length - 1]
    const lastToMs = last ? missToMs(last) : null
    if (
      last &&
      lastToMs !== null &&
      last.why === item.why &&
      last.held === item.held &&
      now >= lastToMs &&
      now - lastToMs <= QUOTA_MISS_JOIN_MS
    ) {
      if (now > lastToMs) {
        last.to = isoQuotaSeconds(now)
        if (now - lastToMs >= QUOTA_MISS_SAVE_MS) save = true
      }
      continue
    }
    if (last && lastToMs !== null && now < lastToMs) continue
    list.push({
      from: isoQuotaSeconds(now),
      to: isoQuotaSeconds(now),
      ...(item.why ? { why: item.why } : {}),
      ...(item.held ? { held: item.held } : {}),
    })
    save = true
  }
  if (!save) return
  pruneMisses(fileData, now)
  await writeMisses(fileData)
}

/** 读取结束时刻不早于 sinceMs 的缺口区间，按账号键索引。 */
export async function readMagpieQuotaMisses(sinceMs: number): Promise<Map<string, QuotaMiss[]>> {
  const fileData = await readMisses()
  const out = new Map<string, QuotaMiss[]>()
  for (const key of Object.keys(fileData).sort()) {
    const list = (fileData[key] ?? []).filter((m) => missToMs(m) >= sinceMs)
    if (list.length > 0) out.set(key, list)
  }
  return out
}
