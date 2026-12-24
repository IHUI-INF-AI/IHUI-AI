/**
 * Artifacts 服务端脚本转译（对齐上游 internal/artifact/jsx.go）：
 * - 支持 `.jsx` / `.tsx` / `.ts` 文本文件按请求转译（esbuild，替代上游内嵌 Sucrase）；
 * - 经典 JSX 运行时（React.createElement / React.Fragment），配合离线 React 库使用；
 * - 源码上限 2 MiB；SHA-256 结果缓存上限 32 MiB；同一时刻最多两路并发编译，排队最多 15 秒；
 * - `?raw=1` 或二进制 `.ts`（视频分段）不经过本转译器。
 */
import { createHash } from 'node:crypto'
import { transform } from 'esbuild'
import { ArtifactError } from './relay-magpie-artifacts.js'

export const ARTIFACT_SCRIPT_MAX_SOURCE = 2 << 20
export const ARTIFACT_SCRIPT_CACHE_MAX = 32 << 20
export const ARTIFACT_SCRIPT_CONCURRENCY = 2
const QUEUE_TIMEOUT_MS = 15_000

interface CacheEntry {
  code: string
  bytes: number
}

const cache = new Map<string, CacheEntry>()
let cacheBytes = 0
let active = 0
const waiters: Array<() => void> = []

export function isCompilableArtifactScript(filePath: string): boolean {
  const lower = filePath.toLowerCase()
  if (lower.endsWith('.d.ts')) return false
  return lower.endsWith('.jsx') || lower.endsWith('.tsx') || lower.endsWith('.ts')
}

export function isTextScriptBuffer(filePath: string, bytes: Buffer): boolean {
  if (!isCompilableArtifactScript(filePath)) return false
  if (!filePath.toLowerCase().endsWith('.ts')) return true
  // .ts 也可能是 MPEG-TS 视频分段：含 NUL 字节按二进制原样服务。
  return !bytes.includes(0)
}

function loaderFor(filePath: string): 'jsx' | 'tsx' | 'ts' {
  const lower = filePath.toLowerCase()
  if (lower.endsWith('.jsx')) return 'jsx'
  if (lower.endsWith('.tsx')) return 'tsx'
  return 'ts'
}

function cacheKeyOf(filePath: string, source: string): string {
  return createHash('sha256').update(loaderFor(filePath)).update('\0').update(source).digest('hex')
}

function remember(key: string, code: string): void {
  const bytes = Buffer.byteLength(code, 'utf8')
  if (bytes > ARTIFACT_SCRIPT_CACHE_MAX) return
  const existing = cache.get(key)
  if (existing) {
    cacheBytes -= existing.bytes
    cache.delete(key)
  }
  cache.set(key, { code, bytes })
  cacheBytes += bytes
  while (cacheBytes > ARTIFACT_SCRIPT_CACHE_MAX && cache.size > 0) {
    const oldest = cache.keys().next().value
    if (oldest === undefined) break
    const entry = cache.get(oldest)
    if (entry) cacheBytes -= entry.bytes
    cache.delete(oldest)
  }
}

async function withCompileTurn<T>(task: () => Promise<T>): Promise<T> {
  if (active >= ARTIFACT_SCRIPT_CONCURRENCY) {
    await new Promise<void>((resolve, reject) => {
      let settled = false
      const waiter = () => {
        if (settled) return
        settled = true
        clearTimeout(timer)
        resolve()
      }
      const timer = setTimeout(() => {
        if (settled) return
        settled = true
        const index = waiters.indexOf(waiter)
        if (index >= 0) waiters.splice(index, 1)
        reject(new ArtifactError('busy', 'script compile queue is busy; try again soon'))
      }, QUEUE_TIMEOUT_MS)
      timer.unref?.()
      waiters.push(waiter)
    })
  }
  active += 1
  try {
    return await task()
  } finally {
    active -= 1
    const next = waiters.shift()
    if (next) next()
  }
}

export async function compileArtifactScript(source: string, filePath: string): Promise<string> {
  if (!isCompilableArtifactScript(filePath)) {
    throw new ArtifactError('bad_path', `${JSON.stringify(filePath)} is not a JSX/TSX/TS script`)
  }
  if (Buffer.byteLength(source, 'utf8') > ARTIFACT_SCRIPT_MAX_SOURCE) {
    throw new ArtifactError('too_large', 'script source is larger than 2 MiB')
  }
  const key = cacheKeyOf(filePath, source)
  const hit = cache.get(key)
  if (hit) {
    // 命中即刷新 LRU 次序
    cache.delete(key)
    cache.set(key, hit)
    return hit.code
  }
  const loader = loaderFor(filePath)
  const code = await withCompileTurn(async () => {
    try {
      const result = await transform(source, {
        loader,
        jsx: 'transform',
        jsxFactory: 'React.createElement',
        jsxFragment: 'React.Fragment',
        target: 'es2020',
        sourcefile: filePath,
        logLevel: 'silent',
      })
      return result.code
    } catch (e) {
      const first =
        e instanceof Error
          ? String((e as { errors?: Array<{ text?: string }> }).errors?.[0]?.text || e.message)
              .split('\n')[0]
              .slice(0, 300)
          : String(e)
      throw new ArtifactError('bad_request', `script compile failed: ${first}`)
    }
  })
  remember(key, code)
  return code
}

/** 编译结果缓存只用于运行期加速，不落盘；测试与诊断可现读。 */
export function artifactScriptCacheStats(): { entries: number; bytes: number; active: number } {
  return { entries: cache.size, bytes: cacheBytes, active }
}

export function clearArtifactScriptCache(): void {
  cache.clear()
  cacheBytes = 0
}
