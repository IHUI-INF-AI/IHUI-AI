// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
import { createHash, randomBytes } from 'node:crypto'
import { constants } from 'node:fs'
import { access, chmod, open, rename, rm, stat } from 'node:fs/promises'
import { dirname, isAbsolute, join, resolve, sep } from 'node:path'
import { safeFetch } from '../utils/ssrf-guard.js'
import {
  getMagpieGatewayIdleState,
  type MagpieGatewayIdleState,
} from './relay-magpie-concurrency.js'
import {
  MagpieUpdateVerifyError,
  normalizeSha256Hex,
  verifySha256Digest,
  verifyUpdatePush,
} from './relay-magpie-update-verify.js'

/**
 * Magpie 签名更新推送执行器（2026-12-22 第 243 批，闭合 `update-push` 剩余边界）。
 *
 * 与 `relay-magpie-update-verify.ts` 的纯校验内核分工：
 * - 本服务负责真正的清单拉取、产物流式下载（HTTPS + SSRF 守卫 + 大小/超时上限）、
 *   SHA-256 核对、同目录临时文件暂存、目标文件原子替换、旧版本保留、落盘后复核；
 * - 安装完成后等待网关空闲（无在途/排队请求且距最近一次请求活动超过阈值）再触发重启，
 *   默认交给进程守护器（systemd / Docker restart policy）拉起；超时则放弃本次重启并记状态；
 * - 所有失败返回具名错误码；当前从源码运行仍由安装形态检测在路由层拒绝推送。
 */

export class MagpieUpdateInstallError extends Error {
  constructor(
    message: string,
    public code: string,
    public statusCode = 400,
  ) {
    super(message)
    this.name = 'MagpieUpdateInstallError'
  }
}

export type MagpieUpdateFetch = (url: string, init: { signal: AbortSignal }) => Promise<Response>

const defaultFetch: MagpieUpdateFetch = (url, init) => safeFetch(url, init)

const DEFAULT_MAX_ARTIFACT_BYTES = 512 * 1024 * 1024
const DEFAULT_DOWNLOAD_TIMEOUT_MS = 5 * 60 * 1000
const DEFAULT_MANIFEST_TIMEOUT_MS = 15 * 1000
const MAX_MANIFEST_BYTES = 256 * 1024
const MAX_SIGNATURE_BYTES = 8 * 1024
const DEFAULT_IDLE_AFTER_MS = 15 * 1000
const DEFAULT_IDLE_TIMEOUT_MS = 5 * 60 * 1000
const DEFAULT_IDLE_POLL_MS = 1000
const COPY_CHUNK_BYTES = 1024 * 1024

function requireHttpsUrl(rawUrl: string, code: string, missingMessage: string): string {
  const trimmed = String(rawUrl ?? '').trim()
  if (!trimmed) {
    throw new MagpieUpdateInstallError(missingMessage, code, 400)
  }
  let parsed: URL
  try {
    parsed = new URL(trimmed)
  } catch {
    throw new MagpieUpdateInstallError(`更新地址格式不合法：${trimmed.slice(0, 120)}`, code, 400)
  }
  if (parsed.protocol !== 'https:' || parsed.username || parsed.password) {
    throw new MagpieUpdateInstallError('更新地址必须是公开 HTTPS 地址且不得携带凭据', code, 400)
  }
  return parsed.toString()
}

function envNumber(env: NodeJS.ProcessEnv, key: string, fallback: number, min: number): number {
  const raw = String(env[key] ?? '').trim()
  if (!raw) return fallback
  const value = Number(raw)
  if (!Number.isFinite(value) || value < min) return fallback
  return Math.floor(value)
}

function isAbortError(err: unknown): boolean {
  const name = (err as { name?: string } | null)?.name
  return name === 'AbortError' || name === 'TimeoutError'
}

async function readLimitedResponse(
  response: Response,
  maxBytes: number,
  code: string,
  label: string,
): Promise<Buffer> {
  const contentLength = Number(response.headers.get('content-length') ?? '')
  if (Number.isFinite(contentLength) && contentLength > maxBytes) {
    throw new MagpieUpdateInstallError(`${label}超过大小上限`, code, 413)
  }
  if (!response.body) {
    const buf = Buffer.from(await response.arrayBuffer())
    if (buf.length > maxBytes) {
      throw new MagpieUpdateInstallError(`${label}超过大小上限`, code, 413)
    }
    return buf
  }
  const reader = response.body.getReader()
  const chunks: Buffer[] = []
  let total = 0
  try {
    for (;;) {
      const { done, value } = await reader.read()
      if (done) break
      const chunk = Buffer.from(value)
      total += chunk.length
      if (total > maxBytes) {
        await reader.cancel().catch(() => {})
        throw new MagpieUpdateInstallError(`${label}超过大小上限`, code, 413)
      }
      chunks.push(chunk)
    }
  } finally {
    try {
      reader.releaseLock()
    } catch {
      // 已取消的流释放锁失败不影响错误归因
    }
  }
  return Buffer.concat(chunks, total)
}

export interface MagpieReleaseManifest {
  baseUrl: string
  checksums: string
  signature: string
}

/** 从发布基地址拉取 SHA256SUMS 与 SHA256SUMS.sig（只允许 HTTPS，响应有严格大小/超时上限）。 */
export async function fetchMagpieReleaseManifest(input: {
  baseUrl: string
  fetchImpl?: MagpieUpdateFetch
  timeoutMs?: number
}): Promise<MagpieReleaseManifest> {
  const baseUrl = requireHttpsUrl(
    input.baseUrl,
    'update_release_base_url_invalid',
    '缺少发布基地址',
  )
  const root = baseUrl.replace(/\/+$/, '')
  const fetchFn = input.fetchImpl ?? defaultFetch
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), input.timeoutMs ?? DEFAULT_MANIFEST_TIMEOUT_MS)
  timer.unref?.()
  try {
    const [sumsRes, sigRes] = await Promise.all([
      fetchFn(`${root}/SHA256SUMS`, { signal: controller.signal }),
      fetchFn(`${root}/SHA256SUMS.sig`, { signal: controller.signal }),
    ])
    if (!sumsRes.ok || !sigRes.ok) {
      throw new MagpieUpdateInstallError(
        `更新清单下载失败（HTTP ${sumsRes.status}/${sigRes.status}）`,
        'update_manifest_fetch_failed',
        502,
      )
    }
    const sumsBuf = await readLimitedResponse(
      sumsRes,
      MAX_MANIFEST_BYTES,
      'update_manifest_too_large',
      'SHA256SUMS ',
    )
    const sigBuf = await readLimitedResponse(
      sigRes,
      MAX_SIGNATURE_BYTES,
      'update_signature_too_large',
      'SHA256SUMS.sig ',
    )
    return {
      baseUrl: root,
      checksums: sumsBuf.toString('utf8'),
      signature: sigBuf.toString('utf8').trim(),
    }
  } catch (err) {
    if (err instanceof MagpieUpdateInstallError) throw err
    if (isAbortError(err)) {
      throw new MagpieUpdateInstallError('更新清单下载超时', 'update_manifest_fetch_timeout', 504)
    }
    throw new MagpieUpdateInstallError(
      `更新清单下载失败：${err instanceof Error ? err.message : '网络错误'}`,
      'update_manifest_fetch_failed',
      502,
    )
  } finally {
    clearTimeout(timer)
  }
}

async function writeAll(handle: Awaited<ReturnType<typeof open>>, chunk: Buffer, position: number) {
  let offset = 0
  while (offset < chunk.length) {
    const { bytesWritten } = await handle.write(
      chunk,
      offset,
      chunk.length - offset,
      position + offset,
    )
    if (bytesWritten <= 0) {
      throw new MagpieUpdateInstallError('写入更新临时文件失败', 'update_staging_failed', 500)
    }
    offset += bytesWritten
  }
  return position + chunk.length
}

/** 流式下载更新产物到暂存文件并核对签名清单中的 SHA-256；任何失败都会清理半成品。 */
export async function downloadMagpieUpdateArtifact(input: {
  url: string
  destPath: string
  expectedSha256: string
  maxBytes?: number
  timeoutMs?: number
  fetchImpl?: MagpieUpdateFetch
}): Promise<{ bytes: number; sha256: string }> {
  const url = requireHttpsUrl(input.url, 'update_artifact_url_invalid', '缺少更新产物下载地址')
  const expectedSha256 = normalizeSha256Hex(input.expectedSha256)
  if (!expectedSha256) {
    throw new MagpieUpdateVerifyError('签名清单中的 SHA-256 不合法', 'update_checksums_invalid')
  }
  const maxBytes = input.maxBytes ?? DEFAULT_MAX_ARTIFACT_BYTES
  const fetchFn = input.fetchImpl ?? defaultFetch
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), input.timeoutMs ?? DEFAULT_DOWNLOAD_TIMEOUT_MS)
  timer.unref?.()
  let handle: Awaited<ReturnType<typeof open>> | null = null
  let succeeded = false
  try {
    await access(dirname(input.destPath), constants.W_OK).catch(() => {
      throw new MagpieUpdateInstallError('更新暂存目录不可写', 'update_staging_failed', 409)
    })
    handle = await open(input.destPath, 'wx', 0o600).catch((err: unknown) => {
      throw new MagpieUpdateInstallError(
        `无法创建更新临时文件：${err instanceof Error ? err.message : '未知错误'}`,
        'update_staging_failed',
        500,
      )
    })
    const response = await fetchFn(url, { signal: controller.signal })
    if (!response.ok) {
      throw new MagpieUpdateInstallError(
        `更新产物下载失败（HTTP ${response.status}）`,
        'update_download_failed',
        502,
      )
    }
    const contentLength = Number(response.headers.get('content-length') ?? '')
    if (Number.isFinite(contentLength) && contentLength > maxBytes) {
      throw new MagpieUpdateInstallError('更新产物超过大小上限', 'update_download_too_large', 413)
    }
    const digest = createHash('sha256')
    let total = 0
    let position = 0
    const writeChunk = async (chunk: Buffer) => {
      total += chunk.length
      if (total > maxBytes) {
        throw new MagpieUpdateInstallError('更新产物超过大小上限', 'update_download_too_large', 413)
      }
      digest.update(chunk)
      position = await writeAll(handle!, chunk, position)
    }
    if (response.body) {
      const reader = response.body.getReader()
      try {
        for (;;) {
          const { done, value } = await reader.read()
          if (done) break
          await writeChunk(Buffer.from(value))
        }
      } finally {
        try {
          reader.releaseLock()
        } catch {
          // 流已取消时释放锁失败不覆盖上游错误
        }
      }
    } else {
      await writeChunk(Buffer.from(await response.arrayBuffer()))
    }
    if (total === 0) {
      throw new MagpieUpdateInstallError('更新产物为空', 'update_download_empty', 400)
    }
    await handle.sync()
    await handle.close()
    handle = null
    const actual = digest.digest('hex')
    if (!verifySha256Digest(actual, expectedSha256)) {
      throw new MagpieUpdateInstallError(
        '更新产物 SHA-256 与签名清单不一致',
        'update_download_hash_mismatch',
        400,
      )
    }
    succeeded = true
    return { bytes: total, sha256: actual }
  } catch (err) {
    if (handle) {
      await handle.close().catch(() => {})
      handle = null
    }
    if (err instanceof MagpieUpdateInstallError || err instanceof MagpieUpdateVerifyError) throw err
    if (isAbortError(err)) {
      throw new MagpieUpdateInstallError('更新产物下载超时', 'update_download_timeout', 504)
    }
    throw new MagpieUpdateInstallError(
      `更新产物下载失败：${err instanceof Error ? err.message : '网络错误'}`,
      'update_download_failed',
      502,
    )
  } finally {
    clearTimeout(timer)
    if (!succeeded) await rm(input.destPath, { force: true }).catch(() => {})
  }
}

async function hashFileSha256(path: string): Promise<string> {
  const handle = await open(path, 'r')
  try {
    const digest = createHash('sha256')
    const buffer = Buffer.alloc(COPY_CHUNK_BYTES)
    let position = 0
    for (;;) {
      const { bytesRead } = await handle.read(buffer, 0, buffer.length, position)
      if (bytesRead <= 0) break
      digest.update(buffer.subarray(0, bytesRead))
      position += bytesRead
    }
    return digest.digest('hex')
  } finally {
    await handle.close().catch(() => {})
  }
}

export interface MagpieUpdateRestartStatus {
  state: 'waiting' | 'restarting' | 'restarted' | 'failed' | 'timeout'
  version: string
  file: string
  startedAt: string
  deadlineAt: string
  idleAfterMs: number
  errorCode?: string
}

let activeRestartStatus: MagpieUpdateRestartStatus | null = null
let restartTimer: NodeJS.Timeout | null = null
let installInProgress = false

/** 纯判据：无在途/排队请求，且进程启动后尚无请求或距最近一次请求活动已超过空闲阈值。 */
export function shouldRestartWhenIdle(
  state: MagpieGatewayIdleState,
  nowMs: number,
  idleAfterMs: number,
): boolean {
  if (state.active > 0 || state.waiting > 0) return false
  if (!state.lastActivityAt) return true
  const last = Date.parse(state.lastActivityAt)
  if (!Number.isFinite(last)) return false
  return nowMs - last >= Math.max(0, idleAfterMs)
}

export interface ScheduleMagpieIdleRestartInput {
  version: string
  file: string
  restart: () => void | Promise<void>
  idleAfterMs?: number
  timeoutMs?: number
  pollMs?: number
  now?: () => number
  concurrencyState?: () => MagpieGatewayIdleState
}

/** 轮询网关空闲态，满足条件后才触发重启；超时放弃并留下可查询状态。 */
export function scheduleMagpieUpdateIdleRestart(
  input: ScheduleMagpieIdleRestartInput,
): MagpieUpdateRestartStatus {
  const nowFn = input.now ?? Date.now
  const stateFn = input.concurrencyState ?? getMagpieGatewayIdleState
  const idleAfterMs = Math.max(0, input.idleAfterMs ?? DEFAULT_IDLE_AFTER_MS)
  const timeoutMs = Math.max(0, input.timeoutMs ?? DEFAULT_IDLE_TIMEOUT_MS)
  const pollMs = Math.max(1, input.pollMs ?? DEFAULT_IDLE_POLL_MS)
  const started = nowFn()
  const status: MagpieUpdateRestartStatus = {
    state: 'waiting',
    version: input.version,
    file: input.file,
    startedAt: new Date(started).toISOString(),
    deadlineAt: new Date(started + timeoutMs).toISOString(),
    idleAfterMs,
  }
  activeRestartStatus = status
  const tick = () => {
    if (activeRestartStatus !== status || status.state !== 'waiting') return
    const nowMs = nowFn()
    if (shouldRestartWhenIdle(stateFn(), nowMs, idleAfterMs)) {
      restartTimer = null
      status.state = 'restarting'
      Promise.resolve()
        .then(() => input.restart())
        .then(() => {
          if (activeRestartStatus === status) status.state = 'restarted'
        })
        .catch(() => {
          if (activeRestartStatus !== status) return
          status.state = 'failed'
          status.errorCode = 'update_restart_failed'
        })
      return
    }
    const remaining = started + timeoutMs - nowMs
    if (remaining <= 0) {
      restartTimer = null
      status.state = 'timeout'
      status.errorCode = 'update_idle_timeout'
      return
    }
    restartTimer = setTimeout(tick, Math.min(pollMs, Math.max(1, remaining)))
    restartTimer.unref?.()
  }
  restartTimer = setTimeout(tick, 0)
  restartTimer.unref?.()
  return { ...status }
}

export function getMagpieUpdateRestartStatus(): MagpieUpdateRestartStatus | null {
  return activeRestartStatus ? { ...activeRestartStatus } : null
}

/** 默认重启方式：退出进程，由进程守护器（systemd / Docker restart policy）重新拉起。 */
export function requestMagpieProcessRestart(): void {
  process.exit(0)
}

export interface ApplyMagpieUpdatePushInput {
  appDir: string
  currentVersion: string
  version: string
  checksums: string
  signature: string
  publicKey: string
  file: string
  artifactUrl: string
  maxBytes?: number
  downloadTimeoutMs?: number
  fetchImpl?: MagpieUpdateFetch
  env?: NodeJS.ProcessEnv
  targetPath?: string
  waitForIdle?: boolean
  idleAfterMs?: number
  idleTimeoutMs?: number
  idlePollMs?: number
  restart?: () => void | Promise<void>
  now?: () => number
  concurrencyState?: () => MagpieGatewayIdleState
}

export interface ApplyMagpieUpdatePushResult {
  ok: true
  code: 'updated'
  version: string
  file: string
  sha256: string
  bytes: number
  replaced: boolean
  backupPath: string | null
  restart: 'pending_idle' | 'requested'
  restartStatus?: MagpieUpdateRestartStatus
}

/** 真实执行一次 update-push：版本/签名校验 → 下载并核对哈希 → 原子替换 → 空闲重启。 */
export async function applyMagpieUpdatePush(
  input: ApplyMagpieUpdatePushInput,
): Promise<ApplyMagpieUpdatePushResult> {
  if (installInProgress) {
    throw new MagpieUpdateInstallError('已有更新正在执行', 'update_in_progress', 409)
  }
  if (
    activeRestartStatus &&
    (activeRestartStatus.state === 'waiting' || activeRestartStatus.state === 'restarting')
  ) {
    throw new MagpieUpdateInstallError('上一版更新正在等待空闲重启', 'update_restart_pending', 409)
  }
  if (!String(input.publicKey ?? '').trim()) {
    throw new MagpieUpdateVerifyError('缺少更新验签公钥', 'update_public_key_required')
  }
  installInProgress = true
  const env = input.env ?? process.env
  const appDir = resolve(input.appDir || process.cwd())
  let stagingPath: string | null = null
  try {
    const verified = verifyUpdatePush({
      version: input.version,
      checksums: input.checksums,
      signature: input.signature,
      publicKey: input.publicKey,
      file: input.file,
      currentVersion: input.currentVersion,
    })
    await access(appDir, constants.W_OK).catch(() => {
      throw new MagpieUpdateInstallError(
        '安装目录不可写，拒绝推送更新',
        'update_install_not_writable',
        409,
      )
    })
    const configuredTarget = String(input.targetPath ?? env.MAGPIE_UPDATE_TARGET_PATH ?? '').trim()
    const targetPath = resolve(configuredTarget || join(appDir, verified.file))
    if (configuredTarget && !isAbsolute(configuredTarget)) {
      throw new MagpieUpdateInstallError('更新目标路径必须是绝对路径', 'update_target_invalid', 400)
    }
    if (!configuredTarget) {
      const rootPrefix = appDir.endsWith(sep) ? appDir : `${appDir}${sep}`
      if (!targetPath.startsWith(rootPrefix)) {
        throw new MagpieUpdateInstallError('更新目标文件越出安装目录', 'update_target_invalid', 400)
      }
    }
    const targetDir = dirname(targetPath)
    await access(targetDir, constants.W_OK).catch(() => {
      throw new MagpieUpdateInstallError('更新目标目录不可写', 'update_install_not_writable', 409)
    })
    let targetMode = 0o755
    let existed = false
    try {
      const info = await stat(targetPath)
      if (!info.isFile()) {
        throw new MagpieUpdateInstallError('更新目标不是普通文件', 'update_target_invalid', 400)
      }
      existed = true
      targetMode = info.mode & 0o777 || 0o755
    } catch (err) {
      if (err instanceof MagpieUpdateInstallError) throw err
      if ((err as NodeJS.ErrnoException).code !== 'ENOENT') {
        throw new MagpieUpdateInstallError('无法读取更新目标文件状态', 'update_target_invalid', 409)
      }
    }
    stagingPath = join(
      targetDir,
      `.magpie-update-${process.pid}-${Date.now().toString(36)}-${randomBytes(4).toString('hex')}.tmp`,
    )
    const downloaded = await downloadMagpieUpdateArtifact({
      url: input.artifactUrl,
      destPath: stagingPath,
      expectedSha256: verified.sha256,
      maxBytes:
        input.maxBytes ?? envNumber(env, 'MAGPIE_UPDATE_MAX_BYTES', DEFAULT_MAX_ARTIFACT_BYTES, 1),
      timeoutMs:
        input.downloadTimeoutMs ??
        envNumber(env, 'MAGPIE_UPDATE_DOWNLOAD_TIMEOUT_MS', DEFAULT_DOWNLOAD_TIMEOUT_MS, 1),
      fetchImpl: input.fetchImpl,
    })
    if (process.platform !== 'win32') await chmod(stagingPath, targetMode)
    const backupPath = `${targetPath}.previous`
    if (existed) {
      await rm(backupPath, { force: true }).catch(() => {})
      try {
        await rename(targetPath, backupPath)
      } catch (err) {
        throw new MagpieUpdateInstallError(
          `备份旧版本失败：${err instanceof Error ? err.message : '未知错误'}`,
          'update_backup_failed',
          500,
        )
      }
    }
    try {
      await rename(stagingPath, targetPath)
    } catch (err) {
      if (existed) await rename(backupPath, targetPath).catch(() => {})
      throw new MagpieUpdateInstallError(
        `替换安装文件失败：${err instanceof Error ? err.message : '未知错误'}`,
        'update_replace_failed',
        500,
      )
    }
    stagingPath = null
    const installedHash = await hashFileSha256(targetPath).catch(() => '')
    if (!verifySha256Digest(installedHash, verified.sha256)) {
      await rm(targetPath, { force: true }).catch(() => {})
      if (existed) await rename(backupPath, targetPath).catch(() => {})
      throw new MagpieUpdateInstallError(
        '安装文件落盘后 SHA-256 复核失败，已回滚旧版本',
        'update_install_verify_failed',
        500,
      )
    }
    const restart = input.restart ?? requestMagpieProcessRestart
    const result: ApplyMagpieUpdatePushResult = {
      ok: true,
      code: 'updated',
      version: verified.version,
      file: verified.file,
      sha256: verified.sha256,
      bytes: downloaded.bytes,
      replaced: existed,
      backupPath: existed ? backupPath : null,
      restart: 'pending_idle',
    }
    if (input.waitForIdle === false) {
      try {
        await restart()
      } catch (err) {
        throw new MagpieUpdateInstallError(
          `更新已安装但重启失败：${err instanceof Error ? err.message : '未知错误'}`,
          'update_restart_failed',
          500,
        )
      }
      return { ...result, restart: 'requested' }
    }
    result.restartStatus = scheduleMagpieUpdateIdleRestart({
      version: verified.version,
      file: verified.file,
      restart,
      idleAfterMs:
        input.idleAfterMs ?? envNumber(env, 'MAGPIE_UPDATE_IDLE_MS', DEFAULT_IDLE_AFTER_MS, 0),
      timeoutMs:
        input.idleTimeoutMs ??
        envNumber(env, 'MAGPIE_UPDATE_IDLE_TIMEOUT_MS', DEFAULT_IDLE_TIMEOUT_MS, 0),
      pollMs:
        input.idlePollMs ?? envNumber(env, 'MAGPIE_UPDATE_IDLE_POLL_MS', DEFAULT_IDLE_POLL_MS, 1),
      now: input.now,
      concurrencyState: input.concurrencyState,
    })
    return result
  } finally {
    if (stagingPath) await rm(stagingPath, { force: true }).catch(() => {})
    installInProgress = false
  }
}

export function resetMagpieUpdateInstallForTest(): void {
  if (restartTimer) clearTimeout(restartTimer)
  restartTimer = null
  activeRestartStatus = null
  installInProgress = false
}

export const __test__ = {
  shouldRestartWhenIdle,
  scheduleMagpieUpdateIdleRestart,
}
