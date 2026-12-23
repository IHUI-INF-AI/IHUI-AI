/**
 * Magpie Artifacts 页面运行时遥测缓冲区（2026-12-23 第 373 批；2026-12-24 第 403 批持久化）。
 *
 * 对标上游 internal/gateway/artifacts_telemetry.go：
 * - POST /a/<ref>/_api/telemetry 接收页面未捕获异常/未处理 Promise/能力错误；
 * - 单制品最多 50 条、最多 500 个制品，每分钟每制品最多 60 次；
 * - 事件写入 <artifact>/telemetry.json（原子替换），进程重启或多进程读取仍可见；
 * - 供 artifact_check(verify) 的 runtime_telemetry 字段读取。
 */
import { randomBytes } from 'node:crypto'
import { promises as fs, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { artifactFolder } from './relay-magpie-artifacts.js'
import { acquireFileLock } from './relay-magpie-file-lock.js'

export interface ArtifactTelemetryEvent {
  kind: 'error' | 'unhandledrejection' | 'capability'
  message: string
  source?: string
  line?: number
  col?: number
  version?: number
  at: string
}

export const ARTIFACT_TELEMETRY_BODY_MAX = 8 << 10
export const ARTIFACT_TELEMETRY_PER_ART = 50
export const ARTIFACT_TELEMETRY_MAX_ARTS = 500
export const ARTIFACT_TELEMETRY_RATE_PER_MIN = 60

const telemetryBuf = new Map<string, ArtifactTelemetryEvent[]>()

export function artifactTelemetryPath(id: string, env: NodeJS.ProcessEnv = process.env): string {
  return join(artifactFolder(id, env), 'telemetry.json')
}

function readPersistedTelemetry(id: string): ArtifactTelemetryEvent[] {
  try {
    const raw = readFileSync(artifactTelemetryPath(id), 'utf8')
    const parsed = JSON.parse(raw) as { events?: unknown }
    if (!Array.isArray(parsed.events)) return []
    return parsed.events
      .filter((ev): ev is ArtifactTelemetryEvent => {
        if (!ev || typeof ev !== 'object') return false
        const item = ev as Record<string, unknown>
        return typeof item.message === 'string' && typeof item.at === 'string'
      })
      .slice(-ARTIFACT_TELEMETRY_PER_ART)
  } catch {
    return []
  }
}

async function persistTelemetry(id: string, events: ArtifactTelemetryEvent[]): Promise<void> {
  const path = artifactTelemetryPath(id)
  const tmp = `${path}.${process.pid}.${randomBytes(4).toString('hex')}.tmp`
  try {
    await fs.writeFile(tmp, JSON.stringify({ version: 1, events }, null, 2), {
      encoding: 'utf8',
      mode: 0o600,
    })
    await fs.rename(tmp, path)
  } catch {
    await fs.rm(tmp, { force: true }).catch(() => undefined)
  }
}

export async function recordArtifactTelemetry(
  id: string,
  ev: ArtifactTelemetryEvent,
): Promise<void> {
  if (!telemetryBuf.has(id) && telemetryBuf.size >= ARTIFACT_TELEMETRY_MAX_ARTS) {
    const first = telemetryBuf.keys().next()
    if (!first.done) telemetryBuf.delete(first.value)
  }
  const existing = telemetryBuf.get(id) ?? readPersistedTelemetry(id)
  const list = [...existing, ev]
  const next =
    list.length > ARTIFACT_TELEMETRY_PER_ART
      ? list.slice(list.length - ARTIFACT_TELEMETRY_PER_ART)
      : list
  telemetryBuf.set(id, next)
  await persistTelemetry(id, next)
}

export function recentArtifactTelemetry(id: string, version: number): ArtifactTelemetryEvent[] {
  const byKey = new Map<string, ArtifactTelemetryEvent>()
  for (const ev of [...readPersistedTelemetry(id), ...(telemetryBuf.get(id) ?? [])]) {
    if (version > 0 && ev.version !== undefined && ev.version > 0 && ev.version !== version)
      continue
    const key = `${ev.at}\0${ev.kind}\0${ev.message}\0${ev.source ?? ''}`
    if (!byKey.has(key)) byKey.set(key, ev)
  }
  return [...byKey.values()]
    .sort((a, b) => Date.parse(a.at) - Date.parse(b.at))
    .slice(-ARTIFACT_TELEMETRY_PER_ART)
}

export function artifactTelemetryRatePath(
  id: string,
  env: NodeJS.ProcessEnv = process.env,
): string {
  return join(artifactFolder(id, env), 'telemetry-rate.json')
}

function readPersistedTelemetryRate(id: string): number[] {
  try {
    const raw = readFileSync(artifactTelemetryRatePath(id), 'utf8')
    const parsed = JSON.parse(raw) as { rate?: unknown }
    if (!Array.isArray(parsed.rate)) return []
    return parsed.rate.filter((n): n is number => typeof n === 'number' && Number.isFinite(n))
  } catch {
    return []
  }
}

async function persistTelemetryRate(id: string, rate: number[]): Promise<void> {
  const path = artifactTelemetryRatePath(id)
  const folder = artifactFolder(id)
  await fs.mkdir(folder, { recursive: true })
  const tmp = `${path}.${process.pid}.${randomBytes(4).toString('hex')}.tmp`
  try {
    await fs.writeFile(tmp, JSON.stringify({ version: 1, rate }, null, 2), {
      encoding: 'utf8',
      mode: 0o600,
    })
    await fs.rename(tmp, path)
  } catch (e) {
    await fs.rm(tmp, { force: true }).catch(() => undefined)
    throw e
  }
}

/** 每制品每分钟 60 次限流：锁内读盘计数并原子落盘，多进程与重启后仍生效。 */
export async function artifactTelemetryRateAllow(id: string, now = Date.now()): Promise<boolean> {
  const folder = artifactFolder(id)
  await fs.mkdir(folder, { recursive: true })
  const lock = await acquireFileLock(join(folder, '.telemetry-rate-lock'), {
    timeoutMs: 5_000,
    staleMs: 10_000,
  })
  try {
    const cutoff = now - 60_000
    const recent = readPersistedTelemetryRate(id).filter((t) => t > cutoff)
    if (recent.length >= ARTIFACT_TELEMETRY_RATE_PER_MIN) return false
    recent.push(now)
    await persistTelemetryRate(id, recent)
    return true
  } finally {
    await lock.release()
  }
}

/** 测试隔离：清空内存事件缓冲（磁盘事件与限流计数保留，用于模拟进程重启后的读取）。 */
export function resetArtifactTelemetryForTests(): void {
  telemetryBuf.clear()
}
