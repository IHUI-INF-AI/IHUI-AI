/**
 * Magpie Artifacts 每制品「每分钟 N 次」持久限流（2026-12-24 第 426 批）。
 *
 * 从 sample-api 的落盘限流抽取为单一实现：锁内读取计数文件、过滤 60 秒窗口、
 * 未满则追加当前时间并原子落盘。sample 与 assets 上传共用，避免各自维护第二套。
 */
import { randomBytes } from 'node:crypto'
import { promises as fs, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { artifactFolder } from './relay-magpie-artifacts.js'
import { acquireFileLock } from './relay-magpie-file-lock.js'

export function artifactMinuteRatePath(
  artifactId: string,
  fileName: string,
  env: NodeJS.ProcessEnv = process.env,
): string {
  return join(artifactFolder(artifactId, env), fileName)
}

function readPersistedRate(path: string): number[] {
  try {
    const raw = readFileSync(path, 'utf8')
    const parsed = JSON.parse(raw) as { rate?: unknown }
    if (!Array.isArray(parsed.rate)) return []
    return parsed.rate.filter((n): n is number => typeof n === 'number' && Number.isFinite(n))
  } catch {
    return []
  }
}

async function persistRate(path: string, folder: string, rate: number[]): Promise<void> {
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

/** 每制品每 `windowMs` 窗口最多 `most` 次，多进程与重启后仍生效。 */
export async function allowArtifactWindowRate(
  artifactId: string,
  fileName: string,
  most: number,
  windowMs: number,
  now = Date.now(),
  env: NodeJS.ProcessEnv = process.env,
): Promise<boolean> {
  const folder = artifactFolder(artifactId, env)
  const path = artifactMinuteRatePath(artifactId, fileName, env)
  const lockName = `.${fileName.replace(/\.json$/, '')}-lock`
  await fs.mkdir(folder, { recursive: true })
  const lock = await acquireFileLock(join(folder, lockName), {
    timeoutMs: 5_000,
    staleMs: 10_000,
  })
  try {
    const cutoff = now - windowMs
    const recent = readPersistedRate(path).filter((t) => t > cutoff)
    if (recent.length >= most) return false
    recent.push(now)
    await persistRate(path, folder, recent)
    return true
  } finally {
    await lock.release()
  }
}

/** 每制品每 60 秒最多 `most` 次，多进程与重启后仍生效。 */
export async function allowArtifactMinuteRate(
  artifactId: string,
  fileName: string,
  most: number,
  now = Date.now(),
  env: NodeJS.ProcessEnv = process.env,
): Promise<boolean> {
  return allowArtifactWindowRate(artifactId, fileName, most, 60_000, now, env)
}
