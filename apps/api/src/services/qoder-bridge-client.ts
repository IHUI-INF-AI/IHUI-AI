import { createOnceTimeoutSettler } from '../utils/once-timeout-settler.js';
import { errorMessage } from '@ihui/shared/utils/error-messages';
import { spawn, type ChildProcess } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { redactCredentialText } from '../utils/redact-credential-text.js';
import { registerLoopbackSelfService } from '../utils/loopback-self-service-allowlist.js';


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

interface QoderBridgeEndpoint {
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

    let buffer = ''
    const errTail: string[] = []

    const finish = createOnceTimeoutSettler(() => timer)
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