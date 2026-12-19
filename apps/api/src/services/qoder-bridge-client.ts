// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * Qoder chat 桥进程管理（2026-10-23 立）。
 *
 * 背景：Qoder chat 的真实端点 `/algo/api/v2/service/pro/sse/agent_chat_generation`
 * 要求 **umid 设备签名**（resources/umid/runtime-info.exe + sgsdk.dll 生成，外部不可复刻）；
 * 官方 Agent SDK 的 worker 自己会签名，且鉴权走 `jobToken`（worker 侧
 * applyExternalToken(token,"host-job-token")）——即 IDE 把 device token 交给 worker 的官方通道，
 * **不需要 PAT、不需要浏览器授权**。故 chat 必须经由本机桥进程转发，
 * 不能让 API 进程直连上游。
 *
 * 形态（对齐项目内其它 start/stop 型常驻件，不新增 nssm 服务）：
 * - API 进程启动时后台唤起桥（Electron-as-Node 加载 asar 内 SDK），失败按指数退避重试；
 * - 桥只监听 127.0.0.1 随机端口，启动后 stdout 打一行 `QODER_BRIDGE_READY {json}`；
 * - 每次请求带随机 key（X-Qoder-Bridge-Key），防本机其它进程蹭用；
 * - 桥异常退出 → 端点作废，下一次 ensure 重新拉起。
 *
 * 安全：桥的工作目录固定为**空目录**（.runtime/qoder-bridge-cwd）。
 * 实测 worker 会自动读取 cwd 下的 AGENTS.md 等上下文喂给上游
 * （在仓库根跑会触发 AGENTS_MD_SIZE_THRESHOLD_REACHED 96KB），必须隔离。
 */
import { errorMessage } from '@ihui/shared/utils/error-messages'
import { spawn, type ChildProcess } from 'node:child_process'
import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { redactCredentialText } from '../utils/redact-credential-text.js'
import { registerLoopbackSelfService } from '../utils/loopback-self-service-allowlist.js'

const HERE = path.dirname(fileURLToPath(import.meta.url))
/** apps/api/src/services → repo root */
const REPO_ROOT = path.resolve(HERE, '../../../..')

const BRIDGE_SCRIPT =
  process.env.QODER_BRIDGE_SCRIPT?.trim() || path.join(REPO_ROOT, 'scripts/qoder-chat-bridge.mjs')
const BRIDGE_CWD =
  process.env.QODER_BRIDGE_CWD?.trim() || path.join(REPO_ROOT, '.runtime/qoder-bridge-cwd')

/** 冷启动预算（Electron 实际约 7s，给足余量；首次可能因磁盘冷缓存更慢） */
const READY_TIMEOUT_MS = Number(process.env.QODER_BRIDGE_READY_TIMEOUT_MS || 90_000)
const MAX_START_ATTEMPTS = Number(process.env.QODER_BRIDGE_START_ATTEMPTS || 3)

const QODER_BRIDGE_UNAVAILABLE =
  'QODER_BRIDGE_UNAVAILABLE: Qoder chat 桥未就绪（需安装 Qoder CN 桌面端，或先跑 node scripts/qoder-sdk-portable.mjs 生成便携 SDK，或设 QODER_APP_DIR / QODER_SDK_DIR）'

export interface QoderBridgeEndpoint {
  baseUrl: string
  key: string
  pid: number
}

interface BridgeReadyLine {
  port: number
  pid: number
  runtime?: string
  cwd?: string
}

let endpoint: QoderBridgeEndpoint | null = null
let child: ChildProcess | null = null
let starting: Promise<QoderBridgeEndpoint | null> | null = null
let stopped = false
let lastError = ''

/** 启动段互斥锁：spawn 串行化；stop 可据此等待在途启动收敛 */
let startGate: Promise<void> = Promise.resolve()

const BRIDGE_STOPPED = 'QODER_BRIDGE_STOPPED: 桥已关停'

function isFile(p: string): boolean {
  try {
    return fs.statSync(p).isFile()
  } catch {
    return false
  }
}

function isDir(p: string): boolean {
  try {
    return fs.statSync(p).isDirectory()
  } catch {
    return false
  }
}

/** 定位 Qoder CN 安装（与桥脚本内解析逻辑保持一致） */
function resolveQoderAppRoot(): { root: string; version: string } | null {
  const candidates = [
    process.env.QODER_APP_DIR,
    'D:/电脑软件/Qoder CN',
    // 2026-11-25 本机实证安装位(此前漏配 ⇒ 桥永远"未找到 Qoder CN",qoder 整平台 0 模型)
    'C:/Qoder CN',
    'D:/Qoder CN',
    'C:/Program Files/Qoder CN',
    'C:/Program Files (x86)/Qoder CN',
  ].filter((x): x is string => typeof x === 'string' && x.length > 0)

  for (const dir of candidates) {
    if (!isDir(dir)) continue
    const versionsDir = path.join(dir, '.qoder-versions')
    if (isDir(versionsDir)) {
      const vers = fs
        .readdirSync(versionsDir)
        .filter((v) => /^\d+\.\d+\.\d+$/.test(v))
        .sort((a, b) => {
          const pa = a.split('.').map(Number)
          const pb = b.split('.').map(Number)
          for (let i = 0; i < 3; i++) {
            const x = pa[i] ?? 0
            const y = pb[i] ?? 0
            if (x !== y) return y - x
          }
          return 0
        })
      for (const v of vers) {
        const root = path.join(versionsDir, v)
        if (isFile(path.join(root, 'Qoder CN.exe'))) return { root, version: v }
      }
    }
    if (isFile(path.join(dir, 'Qoder CN.exe'))) return { root: dir, version: 'unknown' }
  }
  return null
}

/**
 * 便携 SDK 目录（2026-12-05）：不装 Qoder 客户端也能跑桥。
 *
 * SDK 的 package.json 自述 engines.node>=18、依赖只有公开的 @modelcontextprotocol/sdk 与 zod，
 * 实测系统 node 可直接 import（导出 64 个符号），桥在无安装目录的空目录里 READY 报 runtime=portable，
 * 用账号池真实 token 打 /v1/chat/completions 得 http=200。
 * 目录由 `node scripts/qoder-sdk-portable.mjs` 从安装目录抽取，落到 .runtime/qoder-sdk（不入库）。
 */
function resolvePortableSdkDir(): string | null {
  const explicit = process.env.QODER_SDK_DIR?.trim()
  const candidates = [
    explicit,
    path.join(REPO_ROOT, '.runtime/qoder-sdk/node_modules/@qoder-ai/qoder-agent-sdk'),
  ].filter((x): x is string => typeof x === 'string' && x.length > 0)
  for (const dir of candidates) {
    if (isFile(path.join(dir, 'dist', 'index.js'))) return dir
  }
  return null
}

/** 当前可用端点；未就绪返回 null（调用方必须如实报错，不得伪造成功） */
export function getQoderBridgeEndpoint(): QoderBridgeEndpoint | null {
  return endpoint
}

export function describeQoderBridgeFailure(): string {
  return lastError ? `${QODER_BRIDGE_UNAVAILABLE} (${lastError})` : QODER_BRIDGE_UNAVAILABLE
}

function launchOnce(): Promise<QoderBridgeEndpoint> {
  const portableSdk = resolvePortableSdkDir()
  const app = portableSdk ? null : resolveQoderAppRoot()
  if (!portableSdk && !app) {
    throw new Error(
      '既没有 Qoder CN 安装，也没有便携 SDK（先跑 node scripts/qoder-sdk-portable.mjs；或用 QODER_APP_DIR / QODER_SDK_DIR 指定）',
    )
  }
  if (!isFile(BRIDGE_SCRIPT)) {
    throw new Error(`桥脚本缺失: ${BRIDGE_SCRIPT}`)
  }
  fs.mkdirSync(BRIDGE_CWD, { recursive: true })

  // 便携模式用当前进程的 node 直接跑桥（SDK 自述只需 Node>=18）；安装模式仍用客户端内置的 Electron-as-Node
  const exe = portableSdk ? process.execPath : path.join(app!.root, 'Qoder CN.exe')
  const key = crypto.randomBytes(16).toString('hex')

  return new Promise<QoderBridgeEndpoint>((resolve, reject) => {
    // F-658:密钥不再放进子进程 argv(同机同用户可读进程命令行),改走环境变量
    // QODER_BRIDGE_KEY —— 桥脚本 arg('key', process.env.QODER_BRIDGE_KEY) 本就支持该
    // 回退,且其自重启分支继承 env,行为等价且不再泄漏到进程列表。
    const proc = spawn(exe, [BRIDGE_SCRIPT, '--port', '0', '--cwd', BRIDGE_CWD], {
      env: {
        ...process.env,
        // 便携模式跑的是纯 node，不需要 Electron 旗；但若宿主本身是 Electron（桌面端内嵌），
        // 仍要这个旗才会以 node 身份执行。安装模式固定要旗（那时 execPath 就是 Qoder CN.exe）。
        ELECTRON_RUN_AS_NODE: portableSdk ? (process.versions.electron ? '1' : undefined) : '1',
        QODER_BRIDGE_KEY: key,
        ...(portableSdk ? { QODER_SDK_DIR: portableSdk } : {}),
      },
      stdio: ['ignore', 'pipe', 'pipe'],
      windowsHide: true,
    })
    child = proc

    let settled = false
    let buffer = ''
    const errTail: string[] = []

    const finish = (fn: () => void) => {
      if (settled) return
      settled = true
      clearTimeout(timer)
      fn()
    }

    const timer = setTimeout(() => {
      finish(() => {
        try {
          proc.kill()
        } catch {
          /* ignore */
        }
        reject(new Error(`桥启动超时（${READY_TIMEOUT_MS}ms 内未就绪）`))
      })
    }, READY_TIMEOUT_MS)

    proc.stdout?.on('data', (buf: Buffer) => {
      buffer += buf.toString('utf8')
      let idx = buffer.indexOf('QODER_BRIDGE_READY ')
      while (idx >= 0) {
        const nl = buffer.indexOf('\n', idx)
        if (nl < 0) return // 等这一行收完
        const line = buffer.slice(idx + 'QODER_BRIDGE_READY '.length, nl).trim()
        buffer = buffer.slice(nl + 1)
        try {
          const info = JSON.parse(line) as BridgeReadyLine
          if (Number.isInteger(info.port) && info.port > 0) {
            const baseUrl = `http://127.0.0.1:${info.port}`
            // 桥是本进程自己 spawn、并刚刚完成 READY 握手的本机服务 → 登记到出口白名单，
            // 否则 relay 的 SSRF 守卫会把回环恒拦，网关永远打不到它（2026-12-05 实测 502）。
            registerLoopbackSelfService(baseUrl)
            finish(() =>
              resolve({
                baseUrl,
                key,
                pid: info.pid ?? proc.pid ?? 0,
              }),
            )
            return
          }
        } catch {
          /* 继续找下一行 */
        }
        idx = buffer.indexOf('QODER_BRIDGE_READY ')
      }
    })

    proc.stderr?.on('data', (buf: Buffer) => {
      const s = buf.toString('utf8').trim()
      if (!s) return
      errTail.push(s)
      if (errTail.length > 12) errTail.shift()
    })

    proc.on('error', (e) => {
      finish(() => reject(new Error(`桥进程启动失败: ${e.message}`)))
    })

    proc.on('exit', (code, signal) => {
      // 端点作废：下一次 ensure 会重新拉起
      endpoint = null
      if (child === proc) child = null
      const tail = redactCredentialText(errTail.join(' | ')).slice(-400)
      finish(() =>
        reject(
          new Error(`桥进程提前退出 code=${code} signal=${signal}${tail ? ` :: ${tail}` : ''}`),
        ),
      )
    })
  })
}

/** 杀进程：先 SIGTERM，3s 后补 SIGKILL（幂等，异常吞掉） */
function killProcess(proc: ChildProcess | null): void {
  if (!proc) return
  try {
    proc.kill('SIGTERM')
  } catch {
    /* ignore */
  }
  setTimeout(() => {
    try {
      proc.kill('SIGKILL')
    } catch {
      /* ignore */
    }
  }, 3000).unref?.()
}

/**
 * 抢启动锁执行一次 spawn。
 * 进入前与启动完成后各校验一次 stopped：关停后不再拉起，已拉起的立即杀掉。
 */
async function launchWithGate(): Promise<QoderBridgeEndpoint> {
  const prev = startGate
  let release!: () => void
  startGate = new Promise<void>((r) => {
    release = r
  })
  await prev
  try {
    if (stopped) throw new Error(BRIDGE_STOPPED)
    const ep = await launchOnce()
    if (stopped) {
      // 等 READY 期间被 stop：进程已起，必须就地杀掉
      const p = child
      child = null
      killProcess(p)
      throw new Error(BRIDGE_STOPPED)
    }
    return ep
  } finally {
    release()
  }
}

/**
 * 确保桥可用（幂等，可并发调用）。
 * 已就绪直接返回；启动中就复用同一个 Promise；失败按次数上限重试。
 * 关停后返回 null 且不再 spawn。
 */
export async function ensureQoderBridge(): Promise<QoderBridgeEndpoint | null> {
  if (stopped) return null
  if (endpoint) return endpoint
  if (starting) return starting

  const task = (async () => {
    for (let attempt = 1; attempt <= MAX_START_ATTEMPTS; attempt++) {
      if (stopped) return null
      try {
        const ep = await launchWithGate()
        endpoint = ep
        lastError = ''
        console.info(`[qoder-bridge] ready pid=${ep.pid} ${ep.baseUrl}`)
        return ep
      } catch (e) {
        // 关停导致的失败不算启动错误，也不再重试
        if (stopped) return null
        lastError = errorMessage(e)
        console.warn(`[qoder-bridge] 启动失败(${attempt}/${MAX_START_ATTEMPTS}): ${lastError}`)
        if (attempt < MAX_START_ATTEMPTS) {
          await new Promise((r) => setTimeout(r, Math.min(2000 * attempt, 6000)))
          if (stopped) return null
        }
      }
    }
    return null
  })()
  starting = task

  try {
    return await task
  } finally {
    // stop 后可能已被重启流程替换，避免旧 Promise 清掉新的
    if (starting === task) starting = null
  }
}

/**
 * 从桥读取上游模型清单(2026-11-24 立)。桥端 GET /v1/models 的客户端封装:
 * - 事实源是 SDK available_models_update 帧(上游唯一客户端同源声明),不是静态清单;
 * - 带代表号 token + exp,桥缓存过期时据此跑一次最小 query 刷新;
 * - 永不抛:取不到返回 null(调用方据此回落 CLI,「取不到 ≠ 没模型」)。
 */
export interface QoderBridgeModelEntry {
  id: string
  value?: string
  displayName?: string
  isNew?: boolean
}

export async function fetchQoderModelsFromBridge(
  token: string,
  expiresAt: number,
  fetchImpl: typeof fetch = fetch,
): Promise<
  | { ok: true; models: QoderBridgeModelEntry[]; scope: string; fetchedAt: string }
  | { ok: false; error: string }
> {
  const ep = getQoderBridgeEndpoint() ?? (await ensureQoderBridge())
  if (!ep) return { ok: false, error: describeQoderBridgeFailure() }
  if (!token) return { ok: false, error: 'missing device token for model catalog refresh' }
  try {
    const res = await fetchImpl(`${ep.baseUrl}/v1/models`, {
      method: 'GET',
      headers: {
        'x-qoder-bridge-key': ep.key,
        authorization: `Bearer ${token}`,
        'x-qoder-token-exp': String(expiresAt),
      },
      signal: AbortSignal.timeout(180_000), // 缓存过期时桥要跑一次最小 query,给足预算
    })
    if (!res.ok) {
      const text = await res.text().catch(() => '')
      return {
        ok: false,
        error: `bridge /v1/models HTTP ${res.status}${text ? `: ${redactCredentialText(text).slice(0, 200)}` : ''}`,
      }
    }
    const json = (await res.json()) as {
      data?: Array<Record<string, unknown>>
      scope?: string
      fetched_at?: string
    }
    const models: QoderBridgeModelEntry[] = []
    const seen = new Set<string>()
    for (const m of Array.isArray(json.data) ? json.data : []) {
      const id = typeof m.id === 'string' ? m.id.trim() : ''
      if (!id || seen.has(id)) continue
      seen.add(id)
      models.push({
        id,
        ...(typeof m.value === 'string' ? { value: m.value } : {}),
        ...(typeof m.displayName === 'string' ? { displayName: m.displayName } : {}),
        ...(typeof m.isNew === 'boolean' ? { isNew: m.isNew } : {}),
      })
    }
    if (models.length === 0) return { ok: false, error: 'bridge /v1/models returned empty list' }
    return {
      ok: true,
      models,
      scope: json.scope ?? 'qoder-sdk-available_models_update',
      fetchedAt: json.fetched_at ?? '',
    }
  } catch (e) {
    return {
      ok: false,
      error: redactCredentialText(errorMessage(e)),
    }
  }
}

/** API 启动时后台预热；不抛、不阻塞主流程 */
export function startQoderBridge(): void {
  stopped = false
  // 没装 Qoder CN 的机器如果也没便携 SDK,不必拉起 Electron(否则要白等 3 轮退避才报错);
  // 2026-12-07:生产只装了 .runtime/qoder-sdk 时必须照样预热,否则 API 重启后桥要等首个请求才起。
  if (!resolveQoderAppRoot() && !resolvePortableSdkDir()) {
    lastError = '未找到 Qoder CN 安装或便携 SDK（可用 QODER_APP_DIR / QODER_SDK_DIR 指定）'
    return
  }
  void ensureQoderBridge().then((ep) => {
    if (!ep) console.warn('[qoder-bridge] 未就绪，qoder chat 将如实报错（不影响签到/配额/refresh）')
  })
}

/** 关停桥进程（进程退出钩子调用；幂等，重复调用不报错） */
export function stopQoderBridge(): void {
  stopped = true
  endpoint = null
  const p = child
  child = null
  killProcess(p)
  // 在途启动收敛后补杀一次：防止 stop 与 spawn 交错留下存活进程
  void startGate.then(() => {
    if (!stopped) return
    const leftover = child
    child = null
    endpoint = null
    killProcess(leftover)
  })
}

// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
