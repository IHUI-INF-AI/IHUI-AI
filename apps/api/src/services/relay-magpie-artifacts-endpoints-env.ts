/**
 * Artifact endpoint 密钥环境（2026-12-23 第 377 批，对标 internal/artifact/endpoints_env.go）。
 *
 * 每个制品目录 env.json（0600）保存密钥，仅在服务端端点处理器与 run_script 沙箱中注入为
 * ctx.env / env，不进入页面 HTML 或客户端脚本。空值删除对应键；写盘在目录锁内原子替换。
 */
import { randomBytes } from 'node:crypto'
import { promises as fs } from 'node:fs'
import { join } from 'node:path'
import { acquireFileLock, FileLockError } from './relay-magpie-file-lock.js'
import {
  ArtifactError,
  artifactsDir,
  artifactFolder,
  readArtifactMeta,
} from './relay-magpie-artifacts.js'

export const ENDPOINT_ENV_FILE = 'env.json'
export const MAX_ENDPOINT_ENV_KEY = 64
export const MAX_ENDPOINT_ENV_VAL = 16 << 10
export const MAX_ENDPOINT_ENV_COUNT = 64
const ENDPOINT_ENV_KEY_RE = /^[A-Za-z_][A-Za-z0-9_]{0,63}$/

function envPath(id: string, env: NodeJS.ProcessEnv): string {
  return join(artifactFolder(id, env), ENDPOINT_ENV_FILE)
}

async function withEnvLock<T>(env: NodeJS.ProcessEnv, fn: () => Promise<T>): Promise<T> {
  const dir = artifactsDir(env)
  await fs.mkdir(dir, { recursive: true })
  let lock: Awaited<ReturnType<typeof acquireFileLock>>
  try {
    lock = await acquireFileLock(join(dir, '.endpoint-env-lock'), {
      timeoutMs: 15_000,
      staleMs: 30_000,
    })
  } catch (e) {
    if (e instanceof FileLockError) throw new ArtifactError('busy', e.message)
    throw e
  }
  try {
    return await fn()
  } finally {
    await lock.release()
  }
}

async function readEnvFile(id: string, env: NodeJS.ProcessEnv): Promise<Record<string, string>> {
  let raw: string
  try {
    raw = await fs.readFile(envPath(id, env), 'utf8')
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === 'ENOENT') return {}
    throw e
  }
  let parsed: unknown
  try {
    parsed = JSON.parse(raw)
  } catch {
    throw new ArtifactError('bad_env', `${ENDPOINT_ENV_FILE} does not read as JSON`)
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new ArtifactError('bad_env', `${ENDPOINT_ENV_FILE} must hold a JSON object`)
  }
  const out: Record<string, string> = {}
  for (const [k, v] of Object.entries(parsed as Record<string, unknown>)) {
    if (typeof v === 'string') out[k] = v
  }
  return out
}

async function writeEnvFile(
  id: string,
  map: Record<string, string>,
  env: NodeJS.ProcessEnv,
): Promise<void> {
  const path = envPath(id, env)
  const keys = Object.keys(map)
  if (keys.length === 0) {
    await fs.rm(path, { force: true })
    return
  }
  await fs.mkdir(artifactFolder(id, env), { recursive: true })
  const tmp = `${path}.${process.pid}.${randomBytes(4).toString('hex')}.tmp`
  await fs.writeFile(tmp, JSON.stringify(map, null, 2), { encoding: 'utf8', mode: 0o600 })
  await fs.rename(tmp, path)
  await fs.chmod(path, 0o600).catch(() => {})
}

function sortedKeys(map: Record<string, string>): string[] {
  return Object.keys(map).sort()
}

export async function getEndpointEnv(
  id: string,
  env: NodeJS.ProcessEnv = process.env,
): Promise<Record<string, string>> {
  return withEnvLock(env, () => readEnvFile(id, env))
}

export async function endpointEnvKeys(
  id: string,
  env: NodeJS.ProcessEnv = process.env,
): Promise<string[]> {
  return sortedKeys(await getEndpointEnv(id, env))
}

export async function setEndpointEnv(
  id: string,
  kv: Record<string, unknown>,
  env: NodeJS.ProcessEnv = process.env,
): Promise<string[]> {
  await readArtifactMeta(id, env)
  const entries = Object.entries(kv)
  if (entries.length === 0) {
    throw new ArtifactError('invalid_argument', 'set_env requires env object')
  }
  return withEnvLock(env, async () => {
    const cur = await readEnvFile(id, env)
    for (const [rawKey, rawVal] of entries) {
      const key = rawKey.trim()
      if (!ENDPOINT_ENV_KEY_RE.test(key)) {
        throw new ArtifactError(
          'invalid_argument',
          `env key ${JSON.stringify(key)} must match ^[A-Za-z_][A-Za-z0-9_]{0,${MAX_ENDPOINT_ENV_KEY - 1}}$`,
        )
      }
      if (typeof rawVal !== 'string') {
        throw new ArtifactError('invalid_argument', `env value for ${key} must be a string`)
      }
      if (Buffer.byteLength(rawVal, 'utf8') > MAX_ENDPOINT_ENV_VAL) {
        throw new ArtifactError(
          'invalid_argument',
          `env value for ${key} exceeds ${MAX_ENDPOINT_ENV_VAL} bytes`,
        )
      }
      if (rawVal === '') delete cur[key]
      else cur[key] = rawVal
    }
    if (Object.keys(cur).length > MAX_ENDPOINT_ENV_COUNT) {
      throw new ArtifactError(
        'invalid_argument',
        `at most ${MAX_ENDPOINT_ENV_COUNT} env keys per artifact`,
      )
    }
    await writeEnvFile(id, cur, env)
    return sortedKeys(cur)
  })
}

export async function deleteEndpointEnv(
  id: string,
  rawKey: string,
  env: NodeJS.ProcessEnv = process.env,
): Promise<boolean> {
  await readArtifactMeta(id, env)
  const key = rawKey.trim()
  if (!ENDPOINT_ENV_KEY_RE.test(key)) {
    throw new ArtifactError('invalid_argument', `invalid env key ${JSON.stringify(key)}`)
  }
  return withEnvLock(env, async () => {
    const cur = await readEnvFile(id, env)
    if (!(key in cur)) return false
    delete cur[key]
    await writeEnvFile(id, cur, env)
    return true
  })
}
