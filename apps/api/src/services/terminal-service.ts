// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 终端 PTY 管理服务 — 本地 node-pty / 远程 SSH 双后端 + Redis scrollback 持久化。
 *
 * 维护 Map<sessionId, PTYEntry>,按 userId 隔离,单用户最多 MAX_SESSIONS_PER_USER(5) 个并发。
 * 进程退出时触发 terminal-cleanup 插件的 SIGINT/SIGTERM 钩子,kill 全部 PTY 防僵尸。
 *
 * 三大深化(2026-07-22 立):
 * 1. SSH 远程:opts.ssh 存在时,动态加载 ssh2(缺失抛 501 + errorCode='ssh2_not_installed'),
 *    用 ssh2.Client.shell() 拿到 stream,包装为 IPty 接口,WS plugin 无感知地复用 onData/writeInput。
 * 2. scrollback 持久化:PTY/SSH 每次 data 事件累积到缓冲,500ms flush 到 Redis list
 *    `terminal:scrollback:{sessionId}`(LPUSH + LTRIM 50000 + EXPIRE 7 天)。
 *    onData 注册监听器时异步回放历史 scrollback(WS 连接即可看到上下文)。
 * 3. 会话元数据持久化:Redis hash `terminal:session:{sessionId}` 存 { shell, cwd, kind, userId, createdAt, exitCode }。
 *    listHistorySessions 按用户索引 `terminal:user:{userId}:sessions`(ZSET)分页返回最近 7 天历史。
 *
 * 安全:
 * - cwd 从外部传入但仅允许已存在的目录(防止穿越到任意路径)
 * - 不暴露环境变量给前端,env 复用服务端 process.env
 * - SSH 私钥不写日志,不持久化到 Redis(仅在内存中持有 client 引用)
 */

import { createRequire } from 'node:module'
import { randomUUID } from 'node:crypto'
import { readFileSync } from 'node:fs'
import IORedis from 'ioredis'
import { config } from '../config/index.js'
// 工作区登记根判据(与文件桥同一把尺子):终端的 cwd 只认服务端登记的根
import { isWithinAnyRegisteredRoot } from '../utils/workspace-roots.js'
import type {
  TerminalSession,
  TerminalSessionStatus,
  TerminalConnectKind,
  TerminalSshParams,
  TerminalHistorySession,
} from '@ihui/types'

/**
 * 动态加载 node-pty(缺失时降级,不阻塞 server.ts 启动)。
 *
 * pnpm/npm 沙箱受限时可能未安装,此时 terminal 路由返回 501 提示用户手动安装。
 * 安装命令:pnpm --filter @ihui/api add node-pty
 */
const require = createRequire(import.meta.url)
// eslint-disable-next-line @typescript-eslint/consistent-type-imports -- 动态加载可选依赖,需用 import() 取类型
type NodePtyModule = typeof import('node-pty')
let ptyMod: NodePtyModule | null = null
try {
  ptyMod = require('node-pty') as NodePtyModule
} catch {
  ptyMod = null
}

/**
 * 动态加载 ssh2(缺失时降级 501,不阻塞 server.ts 启动)。
 *
 * 安装命令:pnpm --filter @ihui/api add ssh2
 * 类型补丁:pnpm --filter @ihui/api add -D @types/ssh2
 */
interface Ssh2Module {
  Client?: new () => Ssh2ClientLike
}
let ssh2Mod: Ssh2Module | null = null
try {
  ssh2Mod = require('ssh2') as Ssh2Module
} catch {
  ssh2Mod = null
}

// PTY 实例的最小接口(与 node-pty 的 IPty 兼容,SSH wrapper 也实现此接口)
interface IPty {
  write(data: string): void
  resize(cols: number, rows: number): void
  kill(signal?: string): void
  onData(cb: (data: string) => void): { dispose(): void }
  onExit(cb: (e: { exitCode: number; signal?: number }) => void): { dispose(): void }
}
// SSH wrapper 在 IPty 之上扩展的内部字段(attachSshStream 挂载,kill/write/resize 读取)
interface PtyWithSshStream extends IPty {
  _sshStream?: Ssh2StreamLike
}
type SpawnFn = (
  file: string,
  args: string[],
  options: {
    name?: string
    cols?: number
    rows?: number
    cwd?: string
    env?: Record<string, string>
  },
) => IPty
const spawn: SpawnFn | null = (ptyMod as { spawn?: SpawnFn } | null)?.spawn ?? null

// SSH2 Client/Stream 最小接口(避开静态 import 失败)
interface Ssh2ClientLike {
  connect(opts: Record<string, unknown>): void
  on(event: 'ready' | 'error' | 'close' | 'end', cb: (...args: unknown[]) => void): this
  shell(
    window:
      false | { term?: string; cols?: number; rows?: number; height?: number; width?: number },
    callback: (err: Error | undefined, stream: Ssh2StreamLike) => void,
  ): void
  end(): void
}
interface Ssh2StreamLike {
  write(data: string | Buffer): boolean
  end(): void
  setWindow(rows: number, cols: number, height: number, width: number): void
  on(event: 'data', cb: (data: Buffer) => void): this
  on(event: 'close', cb: () => void): this
  on(event: 'error', cb: (err: Error) => void): this
}

/** PTY 条目(内部管理,兼容本地 PTY 与 SSH stream) */
interface PTYEntry {
  /** PTY 或 SSH wrapper(实现 IPty 接口) */
  pty: IPty
  sessionId: string
  userId: string
  cwd: string
  createdAt: number
  lastActivityAt: number
  status: TerminalSessionStatus
  exitCode?: number
  /** onData/onExit 监听器引用(WS handler 注册,用于 kill 时移除) */
  dataListeners: Set<(data: string) => void>
  exitListeners: Set<(e: { exitCode: number; signal?: number }) => void>
  /** 连接类型 */
  kind: TerminalConnectKind
  /** SSH 远程主机(仅 kind='ssh',用于展示) */
  sshHost?: string
  /** SSH 远程用户名(仅 kind='ssh',用于展示) */
  sshUser?: string
  /** SSH2 client 实例(关闭时需 end,本地 PTY 为 null) */
  sshClient?: { end(): void }
  /** shell 或 ssh 别名(展示 + Redis 元数据) */
  shellName: string
  /**
   * 会话自定义名称(2026-12-08 补:PUT /terminal/sessions/:id/rename 写入)。
   * 只活在服务端内存,随会话回收消失 —— 与 packages/types 里 TerminalSession.name 的注释一致。
   */
  name?: string
  /** scrollback 累积缓冲(flush 周期内合并,减少 Redis 写入次数) */
  scrollbackBuffer: string
  /**
   * 进程内最近输出(内存,不是 Redis)。
   *
   * 病灶:WS 挂上来之前 shell 已经把横幅和提示符吐完了,而 Redis scrollback 是 500ms
   * 周期 flush,这个窗口里挂上来的连接读到空数组 ⇒ 首屏永远空白,用户以为没连上。
   * 内存这份是同步可读的,onData 时直接补发,彻底消掉竞态。
   */
  recentOutput: string
  /** scrollback flush 定时器(500ms 周期) */
  scrollbackTimer: ReturnType<typeof setInterval> | null
  /** 已 flush 总字节数(监控用) */
  scrollbackBytes: number
  /** P2 修复:1 小时硬超时定时器,防止 PTY 进程异常退出(not trigger exit 事件)导致 scrollbackTimer 永久运行 */
  sessionTimeout: ReturnType<typeof setTimeout> | null
  /**
   * G-998115(b76-08a):退出归因 —— 宿主主动回收(closeSession/killAllSessions)写
   * expected 且**首因锁定**;handlePtyExit 时没有归因记录 ⇒ unexpected
   * (signal crash 与 shell 自行 exit 0 都算非预期)。
   */
  terminationKind?: 'expected' | 'unexpected'
  /** 首因锁定:首次 cleanup 写入后,后续幂等回收不得改写。 */
  terminationKindLocked?: boolean
}

/** 单用户最大并发终端数 */
const MAX_SESSIONS_PER_USER = 5

/**
 * 名额已满时,可以回收那种「多久没有任何输出」的陈旧会话(连接成功即回收闸口)。
 * 关页面/断网只会断开 WS,会话本身留着以便重连回放,所以名额很容易被这种空闲会话占住。
 * 90 秒是「人已经离开」的经验线:正在看的会话 lastActivityAt 是秒级新鲜的。
 */
const RECLAIM_IDLE_MS = 90_000

/**
 * b76-12f 票3:服务级 disposed 旗标(恢复点复查的对照物)。
 * killAllSessions(进程退出清理)后置位;createSession 在每个 await/恢复点复查,
 * disposed 后一律拒绝再 spawn 新 PTY(否则退出清理后又冒出新进程 = 僵尸温床)。
 */
let terminalServiceDisposed = false

/** 默认终端尺寸 */
const DEFAULT_COLS = 80
const DEFAULT_ROWS = 24

/** scrollback Redis 配置 */
const SCROLLBACK_TTL_SECONDS = 7 * 24 * 3600
const SCROLLBACK_MAX_ENTRIES = 50000
/** 进程内最近输出上限(字符):只用来补首屏,不需要全量,超了砍一半防无限增长 */
const RECENT_OUTPUT_LIMIT = 200_000
/** onData 回放时最多发送的最近条目数(避免 WS 单消息过大) */
const SCROLLBACK_REPLAY_LIMIT = 2000
/** scrollback 缓冲 flush 周期(ms) */
const SCROLLBACK_FLUSH_INTERVAL_MS = 500

/** 全局 session → PTY 映射 */
const sessions = new Map<string, PTYEntry>()

/** userId → sessionId 集合(用于限额 + 列表) */
const userSessions = new Map<string, Set<string>>()

// ==================== Redis 客户端懒加载(降级友好) ====================

let redisClient: IORedis | null = null
let redisInitTried = false

/** 获取 Redis 客户端(单例,失败返回 null → 调用方降级为内存) */
function getRedis(): IORedis | null {
  if (redisInitTried) return redisClient
  redisInitTried = true
  try {
    redisClient = new IORedis(config.REDIS_URL, {
      retryStrategy: (times: number) => Math.min(times * 200, 1000),
      maxRetriesPerRequest: 1,
      enableReadyCheck: false,
      lazyConnect: false,
    })
    redisClient.on('error', () => {
      /* 静默,降级为内存(不影响 PTY 主流程) */
    })
  } catch {
    redisClient = null
  }
  return redisClient
}

/** 进程信号钩子:优雅关闭 Redis 连接(与 account-lockout/expiration-monitor 同模式)。
 *  不调用 process.exit(),让 index.ts shutdown() 统一管理进程退出。 */
function closeTerminalRedis(): void {
  if (redisClient) {
    redisClient.quit().catch(() => {
      /* ignore — 进程退出中 */
    })
    redisClient = null
  }
}
process.once('SIGTERM', closeTerminalRedis)
process.once('SIGINT', closeTerminalRedis)

function scrollbackKey(sessionId: string): string {
  return `terminal:scrollback:${sessionId}`
}
function sessionMetaKey(sessionId: string): string {
  return `terminal:session:${sessionId}`
}

/**
 * F-52:用户维度历史索引(ZSET,score=createdAt,member=sessionId)。
 * 读侧按 zrevrange 分页,不再对全库 `terminal:session:*` 做 SCAN + 逐条 hgetall。
 */
function historyIndexKey(userId: string): string {
  return `terminal:user:${userId}:sessions`
}

/** 历史列表分页:默认条数 / 单页上限(禁止无上限返回) */
const HISTORY_PAGE_DEFAULT = 20
export const TERMINAL_HISTORY_PAGE_MAX = 100
/** 无索引旧数据的退化扫描硬上限(最多扫这么多 key 就停,避免放大 Redis 压力) */
const HISTORY_LEGACY_SCAN_MAX_KEYS = 1000
const HISTORY_LEGACY_SCAN_COUNT = 100

/** 异步推送 scrollback 到 Redis list(失败静默,不阻塞 PTY) */
async function pushScrollback(sessionId: string, chunk: string): Promise<void> {
  if (!chunk) return
  const redis = getRedis()
  if (!redis) return
  try {
    const key = scrollbackKey(sessionId)
    // LPUSH 把新数据插入头部,LTRIM 保留 0..N-1 即最新 N 条
    await redis.lpush(key, chunk)
    await redis.ltrim(key, 0, SCROLLBACK_MAX_ENTRIES - 1)
    await redis.expire(key, SCROLLBACK_TTL_SECONDS)
  } catch {
    /* Redis 故障静默降级,数据继续在内存 PTY 流动 */
  }
}

/** 读取 scrollback(按时间顺序返回,oldest → newest;仅返回最近 REPLAY_LIMIT 条) */
async function readScrollback(sessionId: string): Promise<string[]> {
  const redis = getRedis()
  if (!redis) return []
  try {
    const key = scrollbackKey(sessionId)
    // LPUSH 后 list 头部是最新;LRANGE 0..L-1 取最近 L 条,reverse 后 oldest 在前
    const list = await redis.lrange(key, 0, SCROLLBACK_REPLAY_LIMIT - 1)
    return list.reverse()
  } catch {
    return []
  }
}

/** 持久化会话元数据(Redis hash) */
async function persistSessionMeta(
  sessionId: string,
  meta: {
    shell: string
    cwd: string
    kind: TerminalConnectKind
    userId: string
    createdAt: number
    sshHost?: string
    sshUser?: string
  },
): Promise<void> {
  const redis = getRedis()
  if (!redis) return
  try {
    const key = sessionMetaKey(sessionId)
    await redis.hset(key, {
      shell: meta.shell,
      cwd: meta.cwd,
      kind: meta.kind,
      userId: meta.userId,
      createdAt: String(meta.createdAt),
      lastActivityAt: String(meta.createdAt),
      ...(meta.sshHost ? { sshHost: meta.sshHost } : {}),
      ...(meta.sshUser ? { sshUser: meta.sshUser } : {}),
    })
    await redis.expire(key, SCROLLBACK_TTL_SECONDS)
    // F-52:同步维护用户索引(score=createdAt),读侧据此分页
    await redis.zadd(historyIndexKey(meta.userId), String(meta.createdAt), sessionId)
    await redis.expire(historyIndexKey(meta.userId), SCROLLBACK_TTL_SECONDS)
  } catch {
    /* 静默 */
  }
}

/** 更新会话元数据 exitCode + lastActivityAt(进程退出时调用) */
async function updateSessionMetaExit(
  sessionId: string,
  exitCode: number,
  lastActivityAt: number,
): Promise<void> {
  const redis = getRedis()
  if (!redis) return
  try {
    const key = sessionMetaKey(sessionId)
    await redis.hset(key, {
      exitCode: String(exitCode),
      lastActivityAt: String(lastActivityAt),
    })
    await redis.expire(key, SCROLLBACK_TTL_SECONDS)
  } catch {
    /* 静默 */
  }
}

// ==================== 工具函数 ====================

/**
 * 交给交互式 shell 的环境变量最小集(2026-10-27 加固)。
 *
 * 原实现是 `env: process.env` —— 子进程因此继承数据库口令、模型 API key、JWT 签名密钥、
 * SMTP 凭据等全部机密,而任何能在终端里敲一行 `set`(或 PowerShell 的 `dir env:`)的人都
 * 把它们读走了。shell 本身只需要定位系统与临时目录,所以默认只放行下面这些;部署方确需
 * 透传别的键,用 `IHUI_TERMINAL_ENV_EXTRA`(逗号分隔)显式加白,而不是整包放行。
 */
const SHELL_ENV_BASELINE = [
  'PATH',
  'PATHEXT',
  'SYSTEMROOT',
  'WINDIR',
  'COMSPEC',
  'TEMP',
  'TMP',
  'TMPDIR',
  'USERPROFILE',
  'HOMEDRIVE',
  'HOMEPATH',
  'APPDATA',
  'LOCALAPPDATA',
  'HOME',
  'SHELL',
  'LANG',
  'LC_ALL',
  'TERM',
  'PWD',
]

function buildTerminalEnv(): Record<string, string> {
  const allow = new Set(SHELL_ENV_BASELINE)
  for (const item of (process.env.IHUI_TERMINAL_ENV_EXTRA ?? '').split(',')) {
    const key = item.trim()
    if (key) allow.add(key)
  }
  const out: Record<string, string> = {}
  for (const key of allow) {
    const value = process.env[key]
    if (value !== undefined) out[key] = value
  }
  return out
}

/** 获取用户 shell(Windows: pwsh, Unix: /bin/bash 或 $SHELL) */
function getDefaultShell(): string {
  if (process.platform === 'win32') {
    return process.env.COMSPEC || 'pwsh.exe'
  }
  return process.env.SHELL || '/bin/bash'
}

/** 根据前端 shell 名称解析为路径(powershell/cmd/bash/wsl) */
function resolveShellByName(name: string): string {
  if (process.platform === 'win32') {
    switch (name) {
      case 'powershell':
        return 'pwsh.exe'
      case 'cmd':
        return process.env.COMSPEC || 'cmd.exe'
      case 'bash':
        return 'bash'
      case 'wsl':
        return 'wsl.exe'
      default:
        // 只认固定表。default 原本把入参原样当可执行文件返回;当前路由层的 createSchema
        // 不含 shell 字段(所以这条路还打不通),但任何一次「顺手把 shell 加进 schema」
        // 都会立刻把它变成任意二进制执行 —— 判据不该留着等人来踩。
        throw new Error(`不支持的 shell: ${name}`)
    }
  }
  switch (name) {
    case 'bash':
      return '/bin/bash'
    case 'zsh':
      return '/bin/zsh'
    case 'sh':
      return '/bin/sh'
    default:
      throw new Error(`不支持的 shell: ${name}`)
  }
}

/** 把 PTYEntry 转为 TerminalSession(剥离内部字段) */
function toSession(entry: PTYEntry): TerminalSession {
  return {
    id: entry.sessionId,
    cwd: entry.cwd,
    userId: entry.userId,
    createdAt: entry.createdAt,
    lastActivityAt: entry.lastActivityAt,
    status: entry.status,
    exitCode: entry.exitCode,
    kind: entry.kind,
    sshHost: entry.sshHost,
    sshUser: entry.sshUser,
    shell: entry.shellName,
    name: entry.name,
  }
}

/** 统计用户当前 session 数 */
function countUserSessions(userId: string): number {
  // F-236:只数仍挂在 sessions 里的 active 会话;退出后被回收的残留 id 不计入配额。
  const ids = userSessions.get(userId)
  if (!ids) return 0
  let active = 0
  for (const id of ids) {
    if (sessions.get(id)?.status === 'active') active++
  }
  return active
}

/** 注册 sessionId 到 userId 映射 */
function registerUserSession(userId: string, sessionId: string): void {
  if (!userSessions.has(userId)) userSessions.set(userId, new Set())
  userSessions.get(userId)!.add(sessionId)
}

/** 注销 sessionId */
function unregisterUserSession(userId: string, sessionId: string): void {
  const set = userSessions.get(userId)
  if (set) {
    set.delete(sessionId)
    if (set.size === 0) userSessions.delete(userId)
  }
}

// ==================== PTY 数据流统一处理 ====================

/** 统一处理 PTY/SSH 输出:转发监听器 + 累积 scrollback 缓冲 */
function handlePtyData(entry: PTYEntry, data: string): void {
  entry.lastActivityAt = Date.now()
  // 1. 转发到所有 WS 监听器
  for (const cb of entry.dataListeners) {
    try {
      cb(data)
    } catch {
      /* 监听器异常不影响 PTY */
    }
  }
  // 2. 累积到 scrollback 缓冲,启动定时 flush(避免每条 data 都打 Redis)
  entry.scrollbackBuffer += data
  entry.scrollbackBytes += data.length
  // 3. 进程内最近输出(同步可读,WS 晚挂上来时用它补首屏)
  entry.recentOutput += data
  if (entry.recentOutput.length > RECENT_OUTPUT_LIMIT) {
    entry.recentOutput = entry.recentOutput.slice(-RECENT_OUTPUT_LIMIT / 2)
  }
  if (!entry.scrollbackTimer && entry.scrollbackBuffer.length > 0) {
    entry.scrollbackTimer = setInterval(() => {
      flushScrollback(entry)
    }, SCROLLBACK_FLUSH_INTERVAL_MS)
  }
}

/** flush scrollback 缓冲到 Redis(定时器触发或退出时调用) */
function flushScrollback(entry: PTYEntry): void {
  if (!entry.scrollbackBuffer) return
  const chunk = entry.scrollbackBuffer
  entry.scrollbackBuffer = ''
  void pushScrollback(entry.sessionId, chunk)
}

/** G-998115 归因唯一写入点:首因锁定 —— 首次 cleanup 的原因不可被后续幂等回收改写。 */
function markTerminationKind(entry: PTYEntry, kind: 'expected' | 'unexpected'): void {
  if (entry.terminationKindLocked) return
  entry.terminationKind = kind
  entry.terminationKindLocked = true
}

/** 统一处理 PTY/SSH 退出 */
function handlePtyExit(entry: PTYEntry, e: { exitCode: number; signal?: number }): void {
  // G-998115:退出时归因落定 —— 没有宿主回收记录 ⇒ unexpected(不可被改写)
  markTerminationKind(entry, entry.terminationKind ?? 'unexpected')
  // P2 修复:清理硬超时定时器(防止 PTY 异常退出导致 scrollbackTimer 永久运行)
  if (entry.sessionTimeout) {
    clearTimeout(entry.sessionTimeout)
    entry.sessionTimeout = null
  }
  // 先停止 flush 定时器并 flush 剩余数据
  if (entry.scrollbackTimer) {
    clearInterval(entry.scrollbackTimer)
    entry.scrollbackTimer = null
  }
  flushScrollback(entry)

  entry.status = 'exited'
  entry.exitCode = e.exitCode
  entry.lastActivityAt = Date.now()
  for (const cb of entry.exitListeners) {
    try {
      cb(e)
    } catch {
      /* ignore */
    }
  }
  // 更新 Redis 元数据 exitCode(7 天 TTL 内可查询历史)
  void updateSessionMetaExit(entry.sessionId, e.exitCode, entry.lastActivityAt)
  // F-236:自然退出(explicit `exit` / SSH 断连 / 硬超时)也必须从内存注销 ——
  // 否则 sessions 与 userSessions 只增不减,同一用户自然退出 5 次后永久撞
  // 「超过最大并发终端数(5)」;Redis 元数据仍留 7 天可查历史。
  reclaimSessionEntry(entry)
}

/** 从内存注销一个已终止的会话(幂等;closeSession 与 handlePtyExit 共用) */
function reclaimSessionEntry(entry: Pick<PTYEntry, 'sessionId' | 'userId'>): void {
  if (sessions.get(entry.sessionId)?.sessionId === entry.sessionId) {
    sessions.delete(entry.sessionId)
  }
  unregisterUserSession(entry.userId, entry.sessionId)
}

// ==================== 公共 API:createSession ====================

/**
 * 创建新的终端会话(本地 PTY 或 SSH 远程)。
 *
 * - 无 opts.ssh:走本地 node-pty spawn 路径(原逻辑)
 * - 有 opts.ssh:走 ssh2 动态加载路径,缺失时抛 501 + errorCode='ssh2_not_installed'
 *
 * @returns session 信息
 * @throws Error 如果超过限额 / spawn 失败 / ssh2 未安装
 */
export function createSession(
  userId: string,
  opts: {
    cwd?: string
    cols?: number
    rows?: number
    shell?: string
    ssh?: TerminalSshParams
  } = {},
): TerminalSession {
  if (countUserSessions(userId) >= MAX_SESSIONS_PER_USER) {
    // 满额先回收空闲最久的会话(手上有活的会话 lastActivityAt 很新,不会中招),
    // 回收后仍满才按原口径拒绝 —— 用户不用等 1 小时硬超时才连得上。
    const idleBefore = Date.now() - RECLAIM_IDLE_MS
    const idleEntries = [...(userSessions.get(userId) ?? [])]
      .map((id) => sessions.get(id))
      .filter(
        (e): e is PTYEntry => Boolean(e) && e.status === 'active' && e.lastActivityAt <= idleBefore,
      )
      .sort((a, b) => a.lastActivityAt - b.lastActivityAt)
    for (const idle of idleEntries) {
      closeSession(idle.sessionId, userId)
      if (countUserSessions(userId) < MAX_SESSIONS_PER_USER) break
    }
  }
  if (countUserSessions(userId) >= MAX_SESSIONS_PER_USER) {
    throw new Error(`超过最大并发终端数(${MAX_SESSIONS_PER_USER})`)
  }

  const sessionId = randomUUID()
  const cols = opts.cols ?? DEFAULT_COLS
  const rows = opts.rows ?? DEFAULT_ROWS

  // SSH 远程会话分支
  if (opts.ssh) {
    return createSshSession(userId, sessionId, opts.ssh, cols, rows)
  }

  // 本地 PTY 会话(原逻辑)
  // cwd 白名单(2026-10-27):客户端自报目录不再直接交给 spawn —— 未落在服务端登记的根内
  // 就回落进程工作目录,而不是让调用方在整台服务器的目录结构里任意挑一个起点。
  const requestedCwd = opts.cwd && opts.cwd.length > 0 ? opts.cwd : ''
  const cwd = requestedCwd && isWithinAnyRegisteredRoot(requestedCwd) ? requestedCwd : process.cwd()
  const shell =
    opts.shell && opts.shell.length > 0 ? resolveShellByName(opts.shell) : getDefaultShell()

  if (!spawn) {
    throw new Error(
      'node-pty 未安装,终端功能不可用。请在服务端执行:pnpm --filter @ihui/api add node-pty',
    )
  }

  // b76-12f 票3:恢复点复查 —— 全局清理(killAllSessions)之后不得再 spawn 新 PTY
  if (terminalServiceDisposed) {
    throw new Error('终端服务已进入退出清理(全局回收完成),拒绝再创建新会话')
  }

  let pty: IPty
  try {
    pty = spawn(shell, [], {
      name: 'xterm-256color',
      cols,
      rows,
      cwd,
      // 白名单环境,不再整包继承 process.env(机密外泄面见 buildTerminalEnv 头注)
      env: buildTerminalEnv(),
    })
  } catch (e) {
    throw new Error(`终端创建失败: ${(e as Error).message}`)
  }

  return registerLocalSession(userId, sessionId, pty, { cwd, shellName: shell })
}

/** 注册本地 PTY 会话(绑定 onData/onExit + 持久化元数据) */
function registerLocalSession(
  userId: string,
  sessionId: string,
  pty: IPty,
  opts: { cwd: string; shellName: string },
): TerminalSession {
  const entry: PTYEntry = {
    pty,
    sessionId,
    userId,
    cwd: opts.cwd,
    createdAt: Date.now(),
    lastActivityAt: Date.now(),
    status: 'active',
    dataListeners: new Set(),
    exitListeners: new Set(),
    kind: 'local',
    shellName: opts.shellName,
    scrollbackBuffer: '',
    recentOutput: '',
    scrollbackTimer: null,
    scrollbackBytes: 0,
    sessionTimeout: null,
  }

  // 本地 PTY 输出 → 统一数据流处理(转发 + scrollback 累积)
  pty.onData((data: string) => {
    handlePtyData(entry, data)
  })

  // 本地 PTY 退出 → 统一退出处理
  pty.onExit((e: { exitCode: number; signal?: number }) => {
    handlePtyExit(entry, e)
  })

  // P2 修复:1 小时硬超时,防止 PTY 进程被 kill -9 或父进程崩溃未触发 exit 事件,导致 scrollbackTimer 永久运行
  entry.sessionTimeout = setTimeout(
    () => {
      console.warn(`Terminal session ${entry.sessionId} hard timeout (1h), force cleanup`)
      handlePtyExit(entry, { exitCode: -1, signal: 9 })
    },
    60 * 60 * 1000,
  )
  entry.sessionTimeout.unref() // 不阻止进程退出

  sessions.set(sessionId, entry)
  registerUserSession(userId, sessionId)
  void persistSessionMeta(sessionId, {
    shell: opts.shellName,
    cwd: opts.cwd,
    kind: 'local',
    userId,
    createdAt: entry.createdAt,
  })

  return toSession(entry)
}

/**
 * G-1059134:SSH 认证凭证"至少其一"的运行时校验(机主拍板@2026-10-07 收口语义)。
 *
 * TerminalSshParams.password?/privateKey? 在类型层保持平铺可选(REST 连接入参,
 * 机主拍板不改 wire、不引入 kind 字面量),"至少其一"由消费面运行时守卫补齐:
 * 两个凭证均缺时 ssh2 连接必然异步失败(All configured authentication methods
 * failed),不如在入口显式 400 拒绝。二者同给是合法组合(私钥+口令并存,ssh2 按
 * 认证方式依次尝试),不做互斥拦截 —— 86d8d9a3ad 那轮的互斥读法(同给 ⇒ 400)
 * 经机主拍板复核推翻。空串/缺席按"未提供"处理(与下方 connectOpts 的 truthy
 * 装配语义一致)。
 *
 * @throws Error statusCode=400 + errorCode='ssh_auth_missing'
 */
export function assertSshAuthPresent(ssh: TerminalSshParams): void {
  // privateKeyPath 也算"有凭证":私钥正文不进浏览器,服务端按路径读盘
  if (!ssh.password && !ssh.privateKey && !ssh.privateKeyPath) {
    const err = new Error('SSH 认证凭证缺失:password 与 privateKey 至少提供其一') as Error & {
      statusCode?: number
      errorCode?: string
    }
    err.statusCode = 400
    err.errorCode = 'ssh_auth_missing'
    throw err
  }
}

/**
 * 读私钥文件(服务端可读路径)。
 * 读不到就带路径与系统错误码抛出 —— 前端把它翻成人话("服务端读不到私钥文件")。
 */
function readPrivateKeyFile(path: string): Buffer {
  try {
    return readFileSync(path)
  } catch (e) {
    const code = (e as NodeJS.ErrnoException).code ?? 'UNKNOWN'
    throw new Error(`私钥文件读取失败(${path}):${code}`)
  }
}

/**
 * 创建 SSH 远程会话。
 *
 * 流程:ssh2.Client.connect → ready 事件 → client.shell({cols,rows}) → stream
 * stream.data → handlePtyData(转发 WS + scrollback 持久化)
 * stream.close → handlePtyExit
 * client.error → 输出错误到 WS + exit
 *
 * @throws Error ssh2 未安装时抛 statusCode=501 + errorCode='ssh2_not_installed'
 */
function createSshSession(
  userId: string,
  sessionId: string,
  ssh: TerminalSshParams,
  cols: number,
  rows: number,
): TerminalSession {
  // G-1059134:入参合法性先于能力检查 —— 凭证全缺在任何客户端/连接建立之前 400 拒绝
  assertSshAuthPresent(ssh)
  if (!ssh2Mod) {
    const err = new Error('SSH 远程需要安装 ssh2: pnpm --filter @ihui/api add ssh2') as Error & {
      statusCode?: number
      errorCode?: string
    }
    err.statusCode = 501
    err.errorCode = 'ssh2_not_installed'
    throw err
  }
  if (!ssh.host || !ssh.username) {
    throw new Error('SSH 连接参数缺失:host 和 username 必填')
  }

  const port = ssh.port ?? 22
  const ClientCtor = (ssh2Mod as { Client?: new () => Ssh2ClientLike }).Client
  if (!ClientCtor) {
    throw new Error('ssh2 模块加载异常:Client 未导出')
  }
  const client = new ClientCtor()

  const entry: PTYEntry = {
    // wrapper 占位,stream ready 后在 _sshStream 字段上挂载真实 stream
    pty: createSshPtyWrapper(client),
    sessionId,
    userId,
    cwd: ssh.host,
    createdAt: Date.now(),
    lastActivityAt: Date.now(),
    status: 'active',
    dataListeners: new Set(),
    exitListeners: new Set(),
    kind: 'ssh',
    sshHost: ssh.host,
    sshUser: ssh.username,
    sshClient: client,
    shellName: `ssh ${ssh.username}@${ssh.host}${port === 22 ? '' : `:${port}`}`,
    scrollbackBuffer: '',
    recentOutput: '',
    scrollbackTimer: null,
    scrollbackBytes: 0,
    sessionTimeout: null,
  }

  // 启动 SSH 连接(异步,ready 后才有 stream)
  const connectOpts: Record<string, unknown> = {
    host: ssh.host,
    port,
    username: ssh.username,
    // 60s(2026-12-08):经 Cloudflare Access 隧道(cloudflared access tcp 本地端口)时,
    // 建链 + Access 鉴权 + 到源站 sshd 的 TCP 握手最慢实测 ~16s,
    // 原 15s 会把隧道冷启动时的正常连接判成 handshake 超时。
    readyTimeout: 60000,
    keepaliveInterval: 10000,
  }
  if (ssh.password) connectOpts.password = ssh.password
  if (ssh.privateKey) connectOpts.privateKey = ssh.privateKey
  // 私钥路径优先:正文不进浏览器、不过网络,由服务端读盘(跨设备一键连靠的就是这条路径)
  if (ssh.privateKeyPath) connectOpts.privateKey = readPrivateKeyFile(ssh.privateKeyPath)
  if (ssh.passphrase) connectOpts.passphrase = ssh.passphrase

  client.on('ready', () => {
    client.shell(
      { term: 'xterm-256color', cols, rows, height: rows * 16, width: cols * 8 },
      (err: Error | undefined, stream: Ssh2StreamLike) => {
        if (err) {
          // shell 创建失败 → 输出错误 + exit
          handlePtyData(entry, `\r\n\x1b[31mSSH shell 创建失败: ${err.message}\x1b[0m\r\n`)
          handlePtyExit(entry, { exitCode: 1 })
          return
        }
        // 把 stream 挂到 wrapper 上(后续 write/resize 直接转发)
        attachSshStream(entry, stream)
        // 远端 sshd(Windows OpenSSH)按 UTF-8 传数据,数据块可能把多字节中文切成两半。
        // 用有状态的流式解码器:跨 chunk 拼接后再输出,不出现替换字符,也不做编码猜测
        // (此前按「有替换字符就回退 GBK」会在一块被切断的 UTF-8 上误判,把整块中文二次破坏)。
        const decoder = new TextDecoder('utf-8')
        stream.on('data', (buf: Buffer) => {
          handlePtyData(entry, decoder.decode(buf, { stream: true }))
        })
        stream.on('close', () => {
          handlePtyExit(entry, { exitCode: 0 })
        })
        stream.on('error', (streamErr: Error) => {
          handlePtyData(entry, `\r\n\x1b[31mSSH stream 错误: ${streamErr.message}\x1b[0m\r\n`)
          handlePtyExit(entry, { exitCode: 1 })
        })
      },
    )
  })

  client.on('error', (err: unknown) => {
    const e = err as Error
    handlePtyData(entry, `\r\n\x1b[31mSSH 连接错误: ${e.message}\x1b[0m\r\n`)
    handlePtyExit(entry, { exitCode: 1 })
  })

  // 触发连接
  client.connect(connectOpts)

  // P2 修复:1 小时硬超时,防止 SSH stream 异常断开未触发 close 事件,导致 scrollbackTimer 永久运行
  entry.sessionTimeout = setTimeout(
    () => {
      console.warn(`Terminal session ${entry.sessionId} hard timeout (1h), force cleanup`)
      handlePtyExit(entry, { exitCode: -1, signal: 9 })
    },
    60 * 60 * 1000,
  )
  entry.sessionTimeout.unref() // 不阻止进程退出

  sessions.set(sessionId, entry)
  registerUserSession(userId, sessionId)
  void persistSessionMeta(sessionId, {
    shell: entry.shellName,
    cwd: ssh.host,
    kind: 'ssh',
    userId,
    createdAt: entry.createdAt,
    sshHost: ssh.host,
    sshUser: ssh.username,
  })

  return toSession(entry)
}

/**
 * 创建 SSH PTY wrapper(实现 IPty 接口,stream 通过 attachSshStream 挂载)。
 *
 * 设计:wrapper 持有 client 引用,stream ready 前所有 write/resize 都是 no-op,
 * ready 后由 attachSshStream 把 stream 挂到内部字段,write/resize 才真正生效。
 */
function createSshPtyWrapper(client: Ssh2ClientLike): IPty {
  const wrapper: IPty & { _sshStream?: Ssh2StreamLike } = {
    write: (data: string) => {
      try {
        wrapper._sshStream?.write(data)
      } catch {
        /* stream 未就绪或已关闭,忽略 */
      }
    },
    resize: (c: number, r: number) => {
      try {
        // ssh2 setWindow(rows, cols, height, width)
        wrapper._sshStream?.setWindow(r, c, r * 16, c * 8)
      } catch {
        /* ignore */
      }
    },
    kill: () => {
      try {
        wrapper._sshStream?.end()
      } catch {
        /* ignore */
      }
      try {
        client.end()
      } catch {
        /* ignore */
      }
    },
    onData: () => {
      // SSH stream 数据通过 attachSshStream 内的 stream.on('data') 直接转发到 handlePtyData,
      // 不走 wrapper.onData(避免回调注册在 stream ready 前丢失)。
      return { dispose: () => {} }
    },
    onExit: () => {
      // 同上,exit 由 stream.on('close') 直接调用 handlePtyExit。
      return { dispose: () => {} }
    },
  }
  return wrapper
}

/** 把 SSH stream 挂载到 wrapper 上(ready 后调用) */
function attachSshStream(entry: PTYEntry, stream: Ssh2StreamLike): void {
  ;(entry.pty as PtyWithSshStream)._sshStream = stream
}

// ==================== 公共 API:CRUD ====================

/** 列出用户的所有 session */
export function listSessions(userId: string): TerminalSession[] {
  const sessionIds = userSessions.get(userId)
  if (!sessionIds) return []
  const result: TerminalSession[] = []
  for (const id of sessionIds) {
    const entry = sessions.get(id)
    if (entry) result.push(toSession(entry))
  }
  return result
}

/** 获取单个 session(校验 userId 归属) */
export function getSession(sessionId: string, userId: string): PTYEntry | null {
  const entry = sessions.get(sessionId)
  if (!entry || entry.userId !== userId) return null
  return entry
}

/** 获取 PTY 条目(供 WS handler 使用,不校验 userId — WS handler 自行校验) */
export function getPTYEntry(sessionId: string): PTYEntry | null {
  return sessions.get(sessionId) ?? null
}

/** 调整 PTY/SSH 大小 */
export function resizeSession(
  sessionId: string,
  userId: string,
  cols: number,
  rows: number,
): boolean {
  const entry = getSession(sessionId, userId)
  if (!entry || entry.status !== 'active') return false
  try {
    entry.pty.resize(Math.max(1, cols), Math.max(1, rows))
    entry.lastActivityAt = Date.now()
    return true
  } catch {
    return false
  }
}

/**
 * 重命名会话(2026-12-08 补齐 PUT /terminal/sessions/:id/rename 的落地实现)。
 *
 * 名称只写服务端内存:不落 Redis、不进 scrollback 元数据 —— 会话被回收即消失,
 * 前端 "Terminal N" 兜底逻辑照旧生效。校验归属与 active 态,失败返 null 由路由翻 404。
 */
export function renameSession(
  sessionId: string,
  userId: string,
  name: string,
): TerminalSession | null {
  const trimmed = name.trim()
  if (!trimmed) return null
  const entry = getSession(sessionId, userId)
  if (!entry || entry.status !== 'active') return null
  entry.name = trimmed
  entry.lastActivityAt = Date.now()
  return toSession(entry)
}

/** 关闭/杀死 PTY/SSH 会话(清理 SSH client + flush scrollback) */
export function closeSession(sessionId: string, userId: string): boolean {
  const entry = getSession(sessionId, userId)
  if (!entry) return false
  // G-998115:宿主主动回收 ⇒ 写归因 expected(首因锁定)
  markTerminationKind(entry, 'expected')
  // P2 修复:清理硬超时定时器
  if (entry.sessionTimeout) {
    clearTimeout(entry.sessionTimeout)
    entry.sessionTimeout = null
  }
  // flush 剩余 scrollback
  if (entry.scrollbackTimer) {
    clearInterval(entry.scrollbackTimer)
    entry.scrollbackTimer = null
  }
  flushScrollback(entry)
  // 关闭 SSH client(若有)
  if (entry.sshClient) {
    try {
      entry.sshClient.end()
    } catch {
      /* ignore */
    }
  }
  try {
    entry.status = 'closed'
    entry.pty.kill()
  } catch {
    /* PTY 可能已退出 */
  }
  sessions.delete(sessionId)
  unregisterUserSession(userId, sessionId)
  return true
}

// ==================== 公共 API:WS 数据流接入 ====================

/**
 * 注册 PTY/SSH 数据监听器(WebSocket handler 使用)。
 *
 * 深化(2026-07-22):注册后异步回放历史 scrollback(Redis 不可用时静默跳过),
 * 让 WS 客户端连接即可看到历史输出上下文。
 */
export function onData(sessionId: string, cb: (data: string) => void): (() => void) | null {
  const entry = sessions.get(sessionId)
  // G-998166:按 key 取句柄后必须先过「是否已 disposed/退出」复核 ——
  // 已退出/已清理的会话不得复用(不得再挂监听、不得回放),也不得误当成功
  if (!entry || entry.status !== 'active') return null
  entry.dataListeners.add(cb)
  // 进程内已有输出同步补发:Redis scrollback 是 500ms 周期 flush,WS 在 flush 前挂上来
  // 会读到空数组 ⇒ 首屏空白(实测连接后 7 秒屏幕还是空的)。内存这份没有这个窗口。
  if (entry.recentOutput) {
    try {
      cb(entry.recentOutput)
    } catch {
      /* 监听器异常不影响会话 */
    }
  } else {
    // 异步回放历史 scrollback(不阻塞 onData 返回)
    void replayScrollbackToListener(sessionId, cb)
  }
  // G-998166:dispose 带**对象身份复核** —— 只有表里仍是本 entry 才动它的监听集合;
  // 旧句柄的迟到 dispose 绝不能触碰同 sessionId(理论上不复用)/同槽位的新表项
  return () => {
    if (sessions.get(sessionId) === entry) {
      entry.dataListeners.delete(cb)
    }
  }
}

/** 异步回放历史 scrollback 到新注册的监听器 */
async function replayScrollbackToListener(
  sessionId: string,
  cb: (data: string) => void,
): Promise<void> {
  const lines = await readScrollback(sessionId)
  if (lines.length === 0) return
  // 拼接成单个字符串一次性回放(减少 WS 消息数)
  const combined = lines.join('')
  if (combined) {
    try {
      cb(combined)
    } catch {
      /* 监听器已注销,忽略 */
    }
  }
}

/** 注册 PTY 退出监听器(WebSocket handler 使用) */
export function onExit(
  sessionId: string,
  cb: (e: { exitCode: number; signal?: number }) => void,
): (() => void) | null {
  const entry = sessions.get(sessionId)
  if (!entry) return null
  entry.exitListeners.add(cb)
  return () => entry.exitListeners.delete(cb)
}

/** 向 PTY/SSH 写入输入 */
export function writeInput(sessionId: string, data: string): boolean {
  const entry = sessions.get(sessionId)
  if (!entry || entry.status !== 'active') return false
  try {
    entry.pty.write(data)
    entry.lastActivityAt = Date.now()
    return true
  } catch {
    return false
  }
}

// ==================== 公共 API:历史会话查询(REST 用) ====================

/** 历史会话分页结果(nextCursor 为不透明偏移串,null 表示已到末页) */
export interface TerminalHistoryPage {
  sessions: TerminalHistorySession[]
  nextCursor: string | null
}

interface HistoryRow {
  id: string
  meta: Record<string, string>
  scrollbackLines: number
}

function historyPaginationError(message: string): Error {
  const err = new Error(message) as Error & { statusCode?: number; errorCode?: string }
  err.statusCode = 400
  err.errorCode = 'invalid_history_pagination'
  return err
}

/** limit 校验:缺省 20,超过上限直接拒绝(不静默截断,便于调用方发现越界) */
function parseHistoryLimit(limit: number | undefined): number {
  if (limit === undefined) return HISTORY_PAGE_DEFAULT
  if (!Number.isInteger(limit) || limit < 1) {
    throw historyPaginationError('limit 必须是正整数')
  }
  if (limit > TERMINAL_HISTORY_PAGE_MAX) {
    throw historyPaginationError(`limit 不能超过 ${TERMINAL_HISTORY_PAGE_MAX}`)
  }
  return limit
}

/** cursor 校验:当前实现为偏移量字符串(只接受非负整数) */
function parseHistoryCursor(cursor: string | undefined): number {
  if (cursor === undefined || cursor === '') return 0
  if (!/^\d+$/.test(cursor)) throw historyPaginationError('cursor 非法')
  const offset = Number(cursor)
  if (!Number.isSafeInteger(offset)) throw historyPaginationError('cursor 非法')
  return offset
}

/**
 * 批量读取会话元数据 + scrollback 行数:一次 pipeline 往返,
 * 替代原实现对每个 key 串行 hgetall/llen(2N 次 RTT)。
 */
async function readHistoryRows(redis: IORedis, sessionIds: string[]): Promise<HistoryRow[]> {
  if (sessionIds.length === 0) return []
  const pipe = redis.pipeline()
  for (const id of sessionIds) {
    pipe.hgetall(sessionMetaKey(id))
    pipe.llen(scrollbackKey(id))
  }
  const replies = (await pipe.exec()) ?? []
  const rows: HistoryRow[] = []
  for (let i = 0; i < sessionIds.length; i++) {
    const id = sessionIds[i]!
    const metaReply = replies[i * 2]
    const linesReply = replies[i * 2 + 1]
    const meta = (metaReply?.[1] ?? null) as Record<string, string> | null
    if (!meta || typeof meta !== 'object' || Object.keys(meta).length === 0) continue
    rows.push({
      id,
      meta,
      scrollbackLines: Number(linesReply?.[1] ?? 0) || 0,
    })
  }
  return rows
}

/** 历史元数据 → 对外响应项(保持既有字段不变) */
function toHistorySession(row: HistoryRow): TerminalHistorySession {
  const { meta } = row
  return {
    id: row.id,
    shell: meta.shell ?? '',
    kind: (meta.kind === 'ssh' ? 'ssh' : 'local') as TerminalConnectKind,
    cwd: meta.cwd ?? '',
    sshHost: meta.sshHost || undefined,
    sshUser: meta.sshUser || undefined,
    createdAt: Number(meta.createdAt ?? 0),
    lastActivityAt: Number(meta.lastActivityAt ?? 0),
    exitCode: meta.exitCode !== undefined ? Number(meta.exitCode) : undefined,
    scrollbackLines: row.scrollbackLines,
  }
}

/** 索引路径:zrevrange 分页取 id,再 pipeline 批量读元数据 */
async function listIndexedHistory(
  redis: IORedis,
  userId: string,
  indexKey: string,
  offset: number,
  limit: number,
): Promise<TerminalHistoryPage> {
  // 多取 1 条用于判断是否还有下一页
  const ids = await redis.zrevrange(indexKey, offset, offset + limit)
  const pageIds = ids.slice(0, limit)
  const rows = await readHistoryRows(redis, pageIds)
  // 元数据可能已过 TTL 或索引残留,仍以 hash 内的 userId 为准过滤
  const sessions = rows.filter((row) => row.meta.userId === userId).map(toHistorySession)
  return {
    sessions,
    nextCursor: ids.length > limit ? String(offset + limit) : null,
  }
}

/**
 * 退化路径:老数据未建索引时按 SCAN 找,但**硬上限**:最多扫
 * HISTORY_LEGACY_SCAN_MAX_KEYS 个 key,且命中 offset+limit+1 条即停;
 * 元数据用 pipeline 批量读取。上线后需执行一次索引回填(见报告/迁移说明)。
 */
async function listLegacyHistory(
  redis: IORedis,
  userId: string,
  offset: number,
  limit: number,
): Promise<TerminalHistoryPage> {
  const want = offset + limit + 1
  const matched: TerminalHistorySession[] = []
  let cursor = '0'
  let scanned = 0
  do {
    const [next, keys] = await redis.scan(
      cursor,
      'MATCH',
      'terminal:session:*',
      'COUNT',
      HISTORY_LEGACY_SCAN_COUNT,
    )
    cursor = next
    scanned += keys.length
    const rows = await readHistoryRows(
      redis,
      keys.map((key) => key.replace('terminal:session:', '')),
    )
    for (const row of rows) {
      if (row.meta.userId !== userId) continue
      matched.push(toHistorySession(row))
      if (matched.length >= want) break
    }
  } while (matched.length < want && cursor !== '0' && scanned < HISTORY_LEGACY_SCAN_MAX_KEYS)

  // 旧数据 key 顺序无保证,按创建时间降序保持原响应语义
  matched.sort((a, b) => b.createdAt - a.createdAt)
  return {
    sessions: matched.slice(offset, offset + limit),
    nextCursor: matched.length > offset + limit ? String(offset + limit) : null,
  }
}

/**
 * 列出用户最近 7 天的历史会话(分页)。
 *
 * 优先走 `terminal:user:{userId}:sessions` ZSET 索引(score=createdAt,member=sessionId);
 * 索引为空时退化到有硬上限的 SCAN。返回历史元数据(已退出的会话),不含实时数据流。
 */
export async function listHistorySessions(
  userId: string,
  opts: { limit?: number; cursor?: string } = {},
): Promise<TerminalHistoryPage> {
  const limit = parseHistoryLimit(opts.limit)
  const offset = parseHistoryCursor(opts.cursor)
  const redis = getRedis()
  if (!redis) return { sessions: [], nextCursor: null }
  try {
    const indexKey = historyIndexKey(userId)
    const indexed = await redis.zcard(indexKey)
    if (indexed > 0) {
      return await listIndexedHistory(redis, userId, indexKey, offset, limit)
    }
    return await listLegacyHistory(redis, userId, offset, limit)
  } catch {
    return { sessions: [], nextCursor: null }
  }
}

/**
 * 获取会话 scrollback(REST 路由用,校验 userId 归属)。
 *
 * 返回 { lines, source }:
 * - lines: scrollback 字符串数组(已按时间顺序排列)
 * - source: 'redis'(Redis 可用) | 'memory'(降级,返回空)
 */
export async function getScrollback(
  sessionId: string,
  userId: string,
): Promise<{ lines: string[]; source: 'redis' | 'memory' }> {
  // 先校验 session 归属(若 session 仍在内存)
  const entry = sessions.get(sessionId)
  if (entry && entry.userId !== userId) {
    return { lines: [], source: 'memory' }
  }
  // 会话已收尾(不在内存)时同样要验归属:回显里可能有口令、密钥与私钥粘贴,而 sessionId
  // 只是 UUID —— "猜不到"不是授权。Redis 里读不到 meta 时按空返回(fail-closed),
  // 宁可历史读不到,也不能把别人的终端历史发给第三方。
  if (!entry) {
    const redis = getRedis()
    if (redis) {
      try {
        const meta = await redis.hgetall(sessionMetaKey(sessionId))
        if (!meta || !meta.userId || meta.userId !== userId) {
          return { lines: [], source: 'memory' }
        }
      } catch {
        return { lines: [], source: 'memory' }
      }
    }
  }
  const lines = await readScrollback(sessionId)
  return { lines, source: 'redis' }
}

// ==================== 公共 API:全局清理 ====================

/** 杀死所有 PTY/SSH(进程退出时调用,防僵尸) */
export function killAllSessions(): void {
  for (const [, entry] of sessions) {
    // G-998115:进程退出时的全局回收 ⇒ 写归因 expected(首因锁定)
    markTerminationKind(entry, 'expected')
    // P2 修复:清理硬超时定时器
    if (entry.sessionTimeout) {
      clearTimeout(entry.sessionTimeout)
      entry.sessionTimeout = null
    }
    // flush 剩余 scrollback
    if (entry.scrollbackTimer) {
      clearInterval(entry.scrollbackTimer)
      entry.scrollbackTimer = null
    }
    flushScrollback(entry)
    // 关闭 SSH client
    if (entry.sshClient) {
      try {
        entry.sshClient.end()
      } catch {
        /* ignore */
      }
    }
    try {
      entry.status = 'closed'
      entry.pty.kill()
    } catch {
      /* ignore */
    }
  }
  sessions.clear()
  userSessions.clear()
  // b76-12f 票3:disposed 旗标置位 ⇒ 后续 createSession 在恢复点被拒
  terminalServiceDisposed = true
}

/** 获取活跃 session 总数(监控用) */
export function getActiveSessionCount(): number {
  return sessions.size
}

/**
 * F-236 回归夹具入口:直接驱动退出路径与配额计数,不依赖 node-pty。
 * 只暴露测试需要的两个句柄,不改变运行时契约。
 */
export const __test__ = {
  handlePtyExit,
  countUserSessions,
  reclaimSessionEntry,
  registerUserSession,
  sessions,
  userSessions,
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
