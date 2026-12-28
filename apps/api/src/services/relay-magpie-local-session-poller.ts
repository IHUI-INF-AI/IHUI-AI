// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * Magpie 本地会话用量常驻轮询（第 205 批）。
 *
 * 参考文档说明 Magpie 每 2 秒从本机会话存储读取新事件；本模块把
 * `collectLocalSessionUsage` 以 2 秒间隔常驻执行，复用 mtime/size 文件头缓存跳过
 * 未变化文件，并把运行状态暴露给管理接口。只读会话元数据、只追加脱敏用量行；
 * 开启 OTLP 会话导出时，仅把同口径用量元数据转成 generation span（不读/传提示词、
 * 回复正文、目录、凭据与账号名）。
 */
import {
  collectLocalSessionUsage,
  type CollectLocalSessionsOptions,
  type CollectLocalSessionsResult,
} from './relay-magpie-local-sessions.js'
import { offerLocalSessionOtel } from './relay-magpie-session-trace.js'

const MAGPIE_LOCAL_SESSION_POLL_DEFAULT_MS = 2000
const MAGPIE_LOCAL_SESSION_POLL_MIN_MS = 500

interface MagpieLocalSessionPollerStatus {
  enabled: boolean
  running: boolean
  intervalMs: number
  runs: number
  failures: number
  lastRunAt: string | null
  lastAdded: number
  lastScannedFiles: number
  lastUnchanged: number
  lastError: string | null
  totalAdded: number
}

interface StartMagpieLocalSessionPollerOptions {
  intervalMs?: number
  collect?: Omit<CollectLocalSessionsOptions, 'skipUnchanged'>
  onResult?: (result: CollectLocalSessionsResult) => void
  onError?: (error: Error) => void
}

let pollerTimer: NodeJS.Timeout | null = null
let pollerTicking = false
let pollerOptions: StartMagpieLocalSessionPollerOptions = {}
let pollerStatus: MagpieLocalSessionPollerStatus = emptyStatus()

function emptyStatus(): MagpieLocalSessionPollerStatus {
  return {
    enabled: false,
    running: false,
    intervalMs: MAGPIE_LOCAL_SESSION_POLL_DEFAULT_MS,
    runs: 0,
    failures: 0,
    lastRunAt: null,
    lastAdded: 0,
    lastScannedFiles: 0,
    lastUnchanged: 0,
    lastError: null,
    totalAdded: 0,
  }
}

export function resetMagpieLocalSessionPollerForTest(): void {
  stopMagpieLocalSessionPoller()
  pollerStatus = emptyStatus()
}

export function getMagpieLocalSessionPollerStatus(): MagpieLocalSessionPollerStatus {
  return { ...pollerStatus }
}

/** 执行一轮采集并更新运行状态；异常向上抛出，由调度器记录并继续下一轮。 */
function runMagpieLocalSessionPollOnce(
  options: Omit<CollectLocalSessionsOptions, 'skipUnchanged'> = {},
): CollectLocalSessionsResult {
  try {
    const result = collectLocalSessionUsage({
      ...options,
      skipUnchanged: true,
      onNewEntry: (entry) => {
        offerLocalSessionOtel(entry)
        options.onNewEntry?.(entry)
      },
    })
    pollerStatus = {
      ...pollerStatus,
      runs: pollerStatus.runs + 1,
      lastRunAt: new Date().toISOString(),
      lastAdded: result.added,
      lastScannedFiles: result.scannedFiles,
      lastUnchanged: result.unchanged,
      lastError: null,
      totalAdded: pollerStatus.totalAdded + result.added,
    }
    return result
  } catch (err) {
    const message = (err instanceof Error ? err.message : String(err)).slice(0, 300)
    pollerStatus = {
      ...pollerStatus,
      runs: pollerStatus.runs + 1,
      failures: pollerStatus.failures + 1,
      lastRunAt: new Date().toISOString(),
      lastAdded: 0,
      lastError: message,
    }
    throw err
  }
}

function resolvePollInterval(options: StartMagpieLocalSessionPollerOptions): number {
  if (options.intervalMs !== undefined) {
    return Math.max(10, Math.floor(options.intervalMs))
  }
  const env = options.collect?.env ?? process.env
  const raw = Number(env.MAGPIE_LOCAL_SESSION_POLL_MS)
  const requested = Number.isFinite(raw) && raw > 0 ? raw : MAGPIE_LOCAL_SESSION_POLL_DEFAULT_MS
  return Math.max(MAGPIE_LOCAL_SESSION_POLL_MIN_MS, Math.floor(requested))
}

export function startMagpieLocalSessionPoller(
  options: StartMagpieLocalSessionPollerOptions = {},
): MagpieLocalSessionPollerStatus {
  if (pollerTimer) return getMagpieLocalSessionPollerStatus()
  const env = options.collect?.env ?? process.env
  if (env.ENABLE_MAGPIE_LOCAL_SESSION_POLLER === 'false') {
    pollerStatus = { ...pollerStatus, enabled: false }
    return getMagpieLocalSessionPollerStatus()
  }
  pollerOptions = options
  const intervalMs = resolvePollInterval(options)
  pollerStatus = {
    ...pollerStatus,
    enabled: true,
    intervalMs,
  }
  const schedule = () => {
    pollerTimer = setTimeout(() => {
      if (!pollerTicking) {
        pollerTicking = true
        pollerStatus = { ...pollerStatus, running: true }
        try {
          const result = runMagpieLocalSessionPollOnce(pollerOptions.collect ?? {})
          pollerOptions.onResult?.(result)
        } catch (err) {
          pollerOptions.onError?.(err instanceof Error ? err : new Error(String(err)))
        } finally {
          pollerTicking = false
          pollerStatus = { ...pollerStatus, running: false }
        }
      }
      if (pollerTimer) schedule()
    }, intervalMs)
    pollerTimer.unref?.()
  }
  schedule()
  return getMagpieLocalSessionPollerStatus()
}

export function stopMagpieLocalSessionPoller(): void {
  if (pollerTimer) clearTimeout(pollerTimer)
  pollerTimer = null
  pollerStatus = { ...pollerStatus, enabled: false, running: false }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
