// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE).
/**
 * 远程控制会话在场守卫（2026-12-29）。
 *
 * 立因：生产蓝绿部署每个提交都会切 API 色（旧色 20~200s 后重启为待命），而 /ws/remote
 * 的房间、协助码都在 API 进程内存里；切色瞬间被控端 3 条 lane 与控制端 WS 全部断开，
 * 控制端要重新配对/等关键帧，实测每次卡 5~8 秒、伴随「等待被控端 / 0fps」。多个会话同时
 * 推送时生产每几分钟就部署一次，用户远控必然反复卡顿。
 *
 * 机制：边缘代理（ihui-local-edge.mjs）每个实例把本进程里的活跃 viewer WS 数写入
 * deploy/run/remote-sessions/<pid>.json（每秒刷新、带 expiresAt 防陈旧）；所有会断掉
 * /ws/remote 的部署动作（API 蓝绿切流、入口 router 重启、边缘因代码变更滚动重启）在动手前
 * 调 waitForRemoteSessionsIdle / isRemoteSessionActive 让路，等会话结束再继续。只读在场状态，
 * 不死等陈旧标记：边缘进程崩溃后最多 TTL 毫秒即自动视为空闲。
 */
import { mkdirSync, readdirSync, readFileSync, renameSync, statSync, unlinkSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const DEFAULT_DIR = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..', 'run', 'remote-sessions')
const DEFAULT_TTL_MS = 6000
let lastStalePruneAt = 0

/**
 * 清掉「过期 10 分钟以上的在场文件」与「超过 10 分钟没动的残写 tmp 文件」(2027-01-01 立)。
 * 判据刻意留 10 分钟余量:正常边缘实例每秒刷新一次,expiresAt 只有 6s 有效;过期 10 分钟还没被
 * 覆盖 = 那个实例早就不在了。读不出/正被写的文件一律跳过。返回删掉的条数。
 */
export function pruneStaleRemoteSessionFiles(now = Date.now()) {
  let removed = 0
  const staleBefore = now - 10 * 60 * 1000
  try {
    const dir = remoteSessionDir()
    for (const name of readdirSync(dir)) {
      const full = join(dir, name)
      try {
        if (name.includes('.tmp-')) {
          if (now - statSync(full).mtimeMs > 10 * 60 * 1000) {
            unlinkSync(full)
            removed += 1
          }
          continue
        }
        if (!name.endsWith('.json')) continue
        const rec = JSON.parse(readFileSync(full, 'utf8'))
        const expiresAt = Number(rec && rec.expiresAt)
        if (Number.isFinite(expiresAt) && expiresAt < staleBefore) {
          unlinkSync(full)
          removed += 1
        }
      } catch {
        /* 并发被清 / 读坏 / 正被写:跳过 */
      }
    }
  } catch {
    /* 目录不存在 / 不可读:不影响写入主链路 */
  }
  return removed
}

export function remoteSessionDir() {
  return process.env.IHUI_REMOTE_SESSION_DIR || DEFAULT_DIR
}

function remoteSessionTtlMs() {
  const n = Number(process.env.IHUI_REMOTE_SESSION_TTL_MS)
  return Number.isFinite(n) && n >= 1000 ? n : DEFAULT_TTL_MS
}

function safeKey(key) {
  return String(key || '').replace(/[^A-Za-z0-9_.-]/g, '_').slice(0, 80) || 'unknown'
}

/** 边缘每秒调用：原子写入本进程当前活跃 viewer 数（含 expiresAt，进程退出后自动过期）。 */
export function writeRemoteSessionPresence(key, count, now = Date.now()) {
  try {
    const dir = remoteSessionDir()
    mkdirSync(dir, { recursive: true })
    const file = join(dir, `${safeKey(key)}.json`)
    const tmp = `${file}.tmp-${process.pid}-${Math.random().toString(36).slice(2, 8)}`
    const record = {
      key: safeKey(key),
      pid: process.pid,
      count: Math.max(0, Math.floor(Number(count) || 0)),
      updatedAt: now,
      expiresAt: now + remoteSessionTtlMs(),
    }
    writeFileSync(tmp, JSON.stringify(record), 'utf8')
    renameSync(tmp, file)
    // 2027-01-01:过期的在场文件与残写 tmp 此前没人清(实测目录里 42 份:28 枚 .tmp-、12 份过期数小时的、
    // 仅 2 份仍在有效期)。边缘进程被强杀后 expiresAt 过期只让读侧当它不存在,文件本身留在盘上。
    // 每 60s 顺带清一遍「过期 10 分钟以上 / tmp 超过 10 分钟没动」的残留,失败绝不影响写入。
    if (now - lastStalePruneAt >= 60_000) {
      lastStalePruneAt = now
      pruneStaleRemoteSessionFiles(now)
    }
    return true
  } catch {
    return false
  }
}

/** 进程正常退出时清掉自己的在场文件；异常崩溃/被杀则由 expiresAt 过期兜底。 */
export function clearRemoteSessionPresence(key) {
  try {
    unlinkSync(join(remoteSessionDir(), `${safeKey(key)}.json`))
  } catch {
    /* 文件可能从未写出或被清理 */
  }
}

/** 列出此刻仍在有效期内的活跃 viewer 会话（按边缘实例汇总）。 */
export function listActiveRemoteSessions(now = Date.now()) {
  const dir = remoteSessionDir()
  let names = []
  try {
    names = readdirSync(dir).filter((name) => name.endsWith('.json') && !name.includes('.tmp-'))
  } catch {
    return []
  }
  const active = []
  for (const name of names) {
    try {
      const rec = JSON.parse(readFileSync(join(dir, name), 'utf8'))
      const count = Math.max(0, Math.floor(Number(rec && rec.count) || 0))
      const expiresAt = Number(rec && rec.expiresAt)
      if (count > 0 && Number.isFinite(expiresAt) && expiresAt > now) {
        active.push({ key: String(rec.key || name.replace(/\.json$/, '')), pid: Number(rec.pid) || 0, count, expiresAt })
      }
    } catch {
      /* 半写/损坏文件忽略，下一拍会原子覆盖 */
    }
  }
  return active
}

export function countActiveRemoteViewers(now = Date.now()) {
  return listActiveRemoteSessions(now).reduce((sum, s) => sum + s.count, 0)
}

export function isRemoteSessionActive(now = Date.now()) {
  return listActiveRemoteSessions(now).length > 0
}

const defaultSleep = (ms) => new Promise((r) => setTimeout(r, ms))

/**
 * 等到连续 quietMs 毫秒没有任何活跃 viewer 才返回（部署切流前调用）。
 * 只延后、不失败：拿不到目录按空闲处理；日志每 logEveryMs 打一次避免刷屏。
 */
export async function waitForRemoteSessionsIdle(opts = {}) {
  const { quietMs = 3000, pollMs = 500, log = () => {}, logEveryMs = 10000, now = () => Date.now(), sleep = defaultSleep, maxWaitMs = 0 } = opts
  const startedAt = now()
  let idleSince = 0
  let lastLogAt = 0
  for (;;) {
    const at = now()
    const active = listActiveRemoteSessions(at)
    if (active.length > 0) {
      idleSince = 0
      // 2027-01-02 加等待上限(默认 0 = 无限,旧行为不变):远控会话长时间不断(或在两个边缘实例间
      // 来回重连,永远凑不出连续 quietMs 空闲)时不能把整轮部署一直挂着 —— 外层墙钟预算 180 分钟
      // 到点会把整轮 taskkill 判挂死。到上限后不再等,按原计划继续(远控可能断线一次,客户端会自动重连)。
      if (maxWaitMs > 0 && at - startedAt >= maxWaitMs) {
        log(`远程控制会话已持续超过等待上限 ${Math.round(maxWaitMs / 60000)} 分钟，不再等待：按原计划继续，远控可能断线一次`)
        return false
      }
      if (at - lastLogAt >= logEveryMs) {
        lastLogAt = at
        const viewers = active.reduce((sum, s) => sum + s.count, 0)
        log(`远程控制会话进行中(viewer=${viewers}, 实例=${active.map((s) => s.key).join(',')})，暂缓会断开远控的部署动作，等待会话结束…`)
      }
      await sleep(pollMs)
      continue
    }
    if (!idleSince) idleSince = at
    if (at - idleSince >= quietMs) return true
    await sleep(pollMs)
  }
}
