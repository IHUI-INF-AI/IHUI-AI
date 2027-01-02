/**
 * WorkBuddy 国内版 Turing Shield 设备令牌(X-Device-Token)提供者。
 *
 * 2026-12-31 实证:腾讯自 2026-12-25 起对国内版 WorkBuddy 网关强制校验 X-Device-Token;
 * 不带该头刷新 refresh token 会被上游直接判 `12153: refresh token revoked`(HTTP 401),
 * 聊天/模型目录/权益接口也会被 403 `11140 request illegal` 限制。设备令牌有效期约 5 分钟,
 * 必须由官方 Turing SDK 生成,不能手写伪造。
 *
 * 本模块只做三件事:
 * 1. 定位运行时(优先 WORKBUDDY_TURING_DIR / 仓库 runtime/workbuddy-turing,其次本机官方安装目录);
 * 2. 以子进程方式运行官方 worker(`__TURING_RESULT__{ok,token}` 协议),不把 Tencent 二进制放进仓库;
 * 3. 进程内缓存 3.5 分钟 + single-flight 合并并发生成 + 失败短退避,避免每次请求都拉起 SDK。
 *
 * 安全:令牌只留在进程内存并回传给请求头,绝不写日志/文件/数据库,错误消息也不带令牌。
 */
import { existsSync, readdirSync } from 'node:fs'
import { spawn } from 'node:child_process'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

/** 设备令牌缓存复用时长(令牌约 5 分钟有效,留 1.5 分钟安全垫) */
const TOKEN_SOFT_TTL_MS = 3.5 * 60 * 1000
/** 生成失败时仍可兜底使用的硬上限(不能把过期令牌送到上游) */
const TOKEN_HARD_TTL_MS = 4.8 * 60 * 1000
/** 生成失败后的退避窗口,防止 SDK 持续故障时每个请求都拉子进程 */
const FAILURE_BACKOFF_MS = 10_000
const WORKER_TIMEOUT_MS = 45_000
const DEFAULT_CHANNEL_ID = 109144
const DEFAULT_PRODUCT_NAME = 'WorkBuddy'
const DEFAULT_PRODUCT_VERSION = '5.14.2'
const RESULT_PREFIX = '__TURING_RESULT__'
const REPO_ROOT_FROM_MODULE = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '../../../../..',
)

export class WorkbuddyDeviceTokenUnavailableError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'WorkbuddyDeviceTokenUnavailableError'
  }
}

export function isWorkbuddyDeviceTokenError(err: unknown): boolean {
  return (
    err instanceof WorkbuddyDeviceTokenUnavailableError ||
    (err instanceof Error && err.name === 'WorkbuddyDeviceTokenUnavailableError')
  )
}

interface TuringRuntime {
  workerPath: string
  addonPath: string
  productVersion: string
}

let cachedRuntime: TuringRuntime | null | undefined
let tokenCache: { token: string; at: number } | null = null
let inFlight: Promise<string> | null = null
let lastFailure: { at: number; error: WorkbuddyDeviceTokenUnavailableError } | null = null

function fileExists(p: string): boolean {
  try {
    return existsSync(p)
  } catch {
    return false
  }
}

function runtimeFromDir(dir: string, productVersion?: string): TuringRuntime | null {
  if (!dir) return null
  const workerCandidates = ['wb-turing-worker.js', 'turing-device-token-worker.js']
  const addonCandidates = [
    'turing_sdk.node',
    path.join('native', 'turing-sdk', 'build', 'Release', 'turing_sdk.node'),
    path.join('build', 'Release', 'turing_sdk.node'),
  ]
  let workerPath = ''
  for (const name of workerCandidates) {
    const p = path.join(dir, name)
    if (fileExists(p)) {
      workerPath = p
      break
    }
  }
  let addonPath = ''
  for (const name of addonCandidates) {
    const p = path.join(dir, name)
    if (fileExists(p)) {
      addonPath = p
      break
    }
  }
  if (!workerPath || !addonPath) return null
  return {
    workerPath,
    addonPath,
    productVersion:
      productVersion?.trim() ||
      process.env.WORKBUDDY_TURING_PRODUCT_VERSION?.trim() ||
      DEFAULT_PRODUCT_VERSION,
  }
}

/**
 * 查找官方安装目录兜底(本机开发/生产未配置 runtime 时;生产已复制到 runtime/workbuddy-turing)。
 * 只认 Windows 官方安装默认位置;找不到返回 null,绝不把缺失运行时伪装成成功。
 */
function runtimeFromOfficialInstall(): TuringRuntime | null {
  if (process.platform !== 'win32') return null
  const roots = [
    'C:\\workbuddy\\versions',
    'C:\\HRSoftstore\\Install\\WorkBuddy\\versions',
    path.join(process.env.LOCALAPPDATA ?? '', 'Programs', 'WorkBuddy', 'versions'),
  ].filter(Boolean)
  for (const root of roots) {
    if (!fileExists(root)) continue
    let versions: string[] = []
    try {
      versions = readdirSync(root, { withFileTypes: true })
        .filter((d) => d.isDirectory())
        .map((d) => d.name)
        .sort((a, b) => b.localeCompare(a, undefined, { numeric: true }))
    } catch {
      continue
    }
    for (const version of versions) {
      const unpacked = path.join(root, version, 'resources', 'app.asar.unpacked')
      const officialWorker = path.join(unpacked, 'cli', 'dist', 'turing-device-token-worker.js')
      // 2027-01-02：官方安装包 5.13.x 只在 app.asar.unpacked 放了原生 addon，未解包旧 worker；
      // 用仓库内受版本管理的同协议 worker 直接调用官方原生 SDK，不再因 host 包结构差异找不到运行时。
      const repoWorker = path.join(
        REPO_ROOT_FROM_MODULE,
        'scripts',
        'workbuddy-turing',
        'wb-turing-worker.js',
      )
      const workerPath = fileExists(officialWorker)
        ? officialWorker
        : fileExists(repoWorker)
          ? repoWorker
          : ''
      const addonPath = path.join(
        unpacked,
        'native',
        'turing-sdk',
        'build',
        'Release',
        'turing_sdk.node',
      )
      if (workerPath && fileExists(addonPath)) {
        return {
          workerPath,
          addonPath,
          productVersion:
            process.env.WORKBUDDY_TURING_PRODUCT_VERSION?.trim() ||
            version ||
            DEFAULT_PRODUCT_VERSION,
        }
      }
    }
  }
  return null
}

function resolveRuntime(): TuringRuntime {
  if (cachedRuntime !== undefined) {
    if (cachedRuntime) return cachedRuntime
    throw new WorkbuddyDeviceTokenUnavailableError(
      'WorkBuddy 设备令牌运行时缺失(Turing SDK worker 未找到)',
    )
  }
  const envDir = process.env.WORKBUDDY_TURING_DIR?.trim()
  const dirs = [
    envDir,
    path.join(REPO_ROOT_FROM_MODULE, 'runtime', 'workbuddy-turing'),
    // 2027-01-02：与仓库平级的持久运行时根（部署清理/工作树收敛不会扫掉这里）。
    path.join(REPO_ROOT_FROM_MODULE, '..', 'runtimes', 'workbuddy-turing'),
    path.resolve(process.cwd(), 'runtime', 'workbuddy-turing'),
    path.resolve(process.cwd(), '..', '..', 'runtime', 'workbuddy-turing'),
  ].filter((d): d is string => Boolean(d))
  let found: TuringRuntime | null = null
  for (const dir of dirs) {
    found = runtimeFromDir(dir)
    if (found) break
  }
  if (!found) found = runtimeFromOfficialInstall()
  cachedRuntime = found
  if (!found) {
    throw new WorkbuddyDeviceTokenUnavailableError(
      'WorkBuddy 设备令牌运行时缺失:未找到 turing_sdk.node 与官方 worker(检查 WORKBUDDY_TURING_DIR 或 runtime/workbuddy-turing)',
    )
  }
  return found
}

function runWorker(rt: TuringRuntime): Promise<string> {
  return new Promise((resolve, reject) => {
    const channelRaw = process.env.WORKBUDDY_TURING_CHANNEL_ID?.trim()
    const channelId = channelRaw ? Number(channelRaw) : DEFAULT_CHANNEL_ID
    const productName = process.env.WORKBUDDY_TURING_PRODUCT_NAME?.trim() || DEFAULT_PRODUCT_NAME
    const config = {
      addonPath: rt.addonPath,
      channelId: Number.isFinite(channelId) && channelId > 0 ? channelId : DEFAULT_CHANNEL_ID,
      productName,
      productVersion: rt.productVersion,
      keychainStorageEnabled: false,
      requestTimeoutMs: 30000,
      budgetMs: 40000,
    }
    let child
    try {
      // stdin 必须保持为管道:官方 worker 用「stdin 关闭 = 父进程已退出」做提前终止竞速,
      // 传 'ignore' 会让它立刻 exit 0 且不输出任何结果。
      child = spawn(process.execPath, [rt.workerPath], {
        env: {
          ...process.env,
          CODEBUDDY_TURING_WORKER: '1',
          CODEBUDDY_TURING_WORKER_CONFIG: JSON.stringify(config),
        },
        stdio: ['pipe', 'pipe', 'pipe'],
        windowsHide: true,
      })
    } catch (e) {
      reject(
        new WorkbuddyDeviceTokenUnavailableError(
          `WorkBuddy 设备令牌子进程启动失败:${e instanceof Error ? e.message.slice(0, 120) : '未知错误'}`,
        ),
      )
      return
    }
    let stdout = ''
    let stderr = ''
    let settled = false
    const finish = (fn: () => void): void => {
      if (settled) return
      settled = true
      clearTimeout(timer)
      fn()
    }
    const timer = setTimeout(() => {
      finish(() => {
        try {
          child.kill()
        } catch {
          /* ignore */
        }
        reject(new WorkbuddyDeviceTokenUnavailableError('WorkBuddy 设备令牌生成超时'))
      })
    }, WORKER_TIMEOUT_MS)
    timer.unref?.()
    child.stdout?.setEncoding('utf8')
    child.stderr?.setEncoding('utf8')
    child.stdout?.on('data', (d: string) => {
      stdout += d
    })
    child.stderr?.on('data', (d: string) => {
      stderr += d
      if (stderr.length > 8192) stderr = stderr.slice(-8192)
    })
    child.on('error', (e) => {
      finish(() => {
        reject(
          new WorkbuddyDeviceTokenUnavailableError(
            `WorkBuddy 设备令牌子进程异常:${e.message.slice(0, 120)}`,
          ),
        )
      })
    })
    child.on('close', (code) => {
      finish(() => {
        const line = stdout
          .split(/\r?\n/)
          .map((s) => s.trim())
          .reverse()
          .find((s) => s.startsWith(RESULT_PREFIX))
        if (!line) {
          reject(
            new WorkbuddyDeviceTokenUnavailableError(
              `WorkBuddy 设备令牌无结果(exit=${code ?? 'null'})`,
            ),
          )
          return
        }
        let result: { ok?: unknown; token?: unknown; code?: unknown } | null = null
        try {
          result = JSON.parse(line.slice(RESULT_PREFIX.length)) as {
            ok?: unknown
            token?: unknown
            code?: unknown
          }
        } catch {
          result = null
        }
        const token = typeof result?.token === 'string' ? result.token.trim() : ''
        if (!result?.ok || !token.startsWith('v3:')) {
          reject(
            new WorkbuddyDeviceTokenUnavailableError(
              `WorkBuddy 设备令牌生成失败(code=${String(result?.code ?? code ?? 'unknown')})`,
            ),
          )
          return
        }
        resolve(token)
      })
    })
  })
}

async function generateToken(): Promise<string> {
  const rt = resolveRuntime()
  const token = await runWorker(rt)
  tokenCache = { token, at: Date.now() }
  lastFailure = null
  return token
}

/**
 * 取当前可用的 WorkBuddy 设备令牌。
 * 缓存 3.5 分钟内直接复用;过期时 single-flight 生成;生成失败短退避,若旧令牌仍在
 * 4.8 分钟硬上限内则兜底复用一次,否则抛出 WorkbuddyDeviceTokenUnavailableError。
 */
export async function getWorkbuddyDeviceToken(): Promise<string> {
  const now = Date.now()
  if (tokenCache && now - tokenCache.at < TOKEN_SOFT_TTL_MS) return tokenCache.token
  if (lastFailure && now - lastFailure.at < FAILURE_BACKOFF_MS) {
    if (tokenCache && now - tokenCache.at < TOKEN_HARD_TTL_MS) return tokenCache.token
    throw lastFailure.error
  }
  if (!inFlight) {
    inFlight = generateToken().finally(() => {
      inFlight = null
    })
  }
  try {
    return await inFlight
  } catch (e) {
    const error =
      e instanceof WorkbuddyDeviceTokenUnavailableError
        ? e
        : new WorkbuddyDeviceTokenUnavailableError(
            `WorkBuddy 设备令牌生成异常:${e instanceof Error ? e.message.slice(0, 120) : '未知错误'}`,
          )
    lastFailure = { at: Date.now(), error }
    if (tokenCache && Date.now() - tokenCache.at < TOKEN_HARD_TTL_MS) return tokenCache.token
    throw error
  }
}

/** 仅测试用:清空运行时定位/令牌缓存/失败退避 */
export function resetWorkbuddyDeviceTokenCacheForTests(): void {
  cachedRuntime = undefined
  tokenCache = null
  inFlight = null
  lastFailure = null
}
