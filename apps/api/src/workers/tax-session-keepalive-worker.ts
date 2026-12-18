// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
/**
 * 税局会话独立保活进程（2026-12-18 立）。
 *
 * 立因：此前保活定时器挂在 API 进程内，蓝绿部署、API 崩溃或重启都会让保活跟着停；
 * 用户要求的是在线服务端永久保活，不依赖本地电脑，也不能被一次发布打断。
 * 本进程由独立 Windows 服务托管，常驻在线服务器，每 30 秒扫一次号池到期会话：
 *   - 与 API 内的保活调度共用同一套 probeTaxSession 真实业务接口续期链路；
 *   - 跨进程用 next_probe_at 条件 UPDATE 原子抢占，不会重复请求税局；
 *   - 每轮写心跳文件；启动器看门狗发现进程卡死（心跳超过 3 分钟未更新）会杀掉重拉；
 *   - 数据库不可用时自动切到本机 AES-256-GCM 加密备份 Cookies 继续续期，数据库恢复后回写；
 *   - API 全部重启期间本进程仍持续续期，发布完成后两边并行兜底。
 *
 * 启动：node --require tsx/preflight.cjs --import tsx src/workers/tax-session-keepalive-worker.ts
 * 环境变量 TAX_KEEPALIVE_WORKER_INTERVAL_MS 可调扫描间隔（默认 30000，最低 10000）；
 * TAX_KEEPALIVE_HEARTBEAT_FILE 指定心跳文件（默认系统临时目录，生产由启动器指向日志目录）；
 * TAX_KEEPALIVE_BACKUP_FILE 指定加密会话备份文件（默认系统临时目录，生产由启动器指向日志目录）。
 */
import 'dotenv/config'
import { mkdirSync, renameSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { closeDbPools } from '../db/index.js'
import { runTaxSessionKeepaliveOnce } from '../jobs/tax-session-keepalive.js'
import {
  TAX_SESSION_BACKUP_VERSION,
  readTaxSessionBackup,
  sanitizeCredentialsForBackup,
  writeTaxSessionBackup,
  type TaxSessionBackupData,
} from '../services/tax-session-backup.js'
import {
  probeTaxCredentials,
  readTaxSession,
  syncTaxSessionBackupToDb,
  type ProbeResult,
  type TaxCredentials,
} from '../services/tax-session-vault.js'
import { logger } from '../utils/logger.js'

const DEFAULT_INTERVAL_MS = 30_000
const parsedInterval = Number(process.env.TAX_KEEPALIVE_WORKER_INTERVAL_MS)
const intervalMs =
  Number.isFinite(parsedInterval) && parsedInterval >= 10_000
    ? Math.floor(parsedInterval)
    : DEFAULT_INTERVAL_MS
const heartbeatFile =
  process.env.TAX_KEEPALIVE_HEARTBEAT_FILE ||
  join(tmpdir(), 'ihui-tax-session-keepalive.heartbeat.json')
const backupFile =
  process.env.TAX_KEEPALIVE_BACKUP_FILE ||
  join(tmpdir(), 'ihui-tax-session-keepalive.session.enc')
const accountKey = process.env.TAX_KEEPALIVE_ACCOUNT_KEY || 'admin'
const OFFLINE_PROBE_MIN_INTERVAL_MS = 60_000

let stopped = false
let timer: NodeJS.Timeout | null = null
let rounds = 0
let heartbeatWarned = false
let backupWarned = false
let lastBackupLoadAt = 0
let lastMissingBackupWarnAt = 0
let lastOfflineProbeAt = 0
let cachedBackup: TaxSessionBackupData | null = null
let pendingDbSync: {
  creds: TaxCredentials
  result: ProbeResult
  gatewayConfirmedOk: boolean
  probedAt: Date
} | null = null
const startedAt = new Date().toISOString()
let lastTick = {
  at: startedAt,
  ok: true,
  mode: 'db' as 'db' | 'backup',
  probed: 0,
  healthy: 0,
  error: null as string | null,
  dbError: null as string | null,
}

function writeHeartbeat(): void {
  const payload = {
    pid: process.pid,
    startedAt,
    epochMs: Date.now(),
    at: new Date().toISOString(),
    intervalMs,
    round: rounds,
    lastTick,
  }
  try {
    mkdirSync(dirname(heartbeatFile), { recursive: true })
    const tmp = `${heartbeatFile}.${process.pid}.tmp`
    try {
      writeFileSync(tmp, JSON.stringify(payload), 'utf8')
      renameSync(tmp, heartbeatFile)
    } catch {
      writeFileSync(heartbeatFile, JSON.stringify(payload), 'utf8')
    }
    heartbeatWarned = false
  } catch (error) {
    if (!heartbeatWarned) {
      heartbeatWarned = true
      logger.warn('[tax-keepalive-worker] 心跳文件写入失败', {
        file: heartbeatFile,
        err: (error as Error).message,
      })
    }
  }
}

function loadBackupIfNeeded(): TaxSessionBackupData | null {
  if (cachedBackup) return cachedBackup
  const now = Date.now()
  if (now - lastBackupLoadAt < 5_000) return null
  lastBackupLoadAt = now
  cachedBackup = readTaxSessionBackup(backupFile, accountKey)
  return cachedBackup
}

/** 数据库每次可读时，都用号池最新 Cookie 刷新本地加密备份。 */
async function refreshBackupFromDb(): Promise<boolean> {
  const { row, creds } = await readTaxSession(accountKey)
  if (!creds || !creds.cookies || !creds.cookies.length) return false
  const data: TaxSessionBackupData = {
    version: TAX_SESSION_BACKUP_VERSION,
    accountKey,
    updatedAt: new Date().toISOString(),
    lastOkAt: row?.lastOkAt ? new Date(row.lastOkAt).toISOString() : null,
    credentials: sanitizeCredentialsForBackup(creds),
  }
  try {
    writeTaxSessionBackup(backupFile, data)
    cachedBackup = data
    backupWarned = false
  } catch (error) {
    if (!backupWarned) {
      backupWarned = true
      logger.warn('[tax-keepalive-worker] 加密会话备份写入失败', {
        file: backupFile,
        err: (error as Error).message,
      })
    }
  }
  return true
}

/**
 * 数据库不可用时的兜底：用本机加密备份里的 Cookies 继续调用税局真实接口续期。
 * 成功后只更新本地备份并挂起回写，等数据库恢复后的下一轮再合并回号池。
 */
async function runOfflineFallback(dbError: string): Promise<typeof lastTick> {
  const now = new Date()
  const backup = loadBackupIfNeeded()
  if (!backup) {
    if (now.getTime() - lastMissingBackupWarnAt > 60_000) {
      lastMissingBackupWarnAt = now.getTime()
      logger.warn('[tax-keepalive-worker] 数据库不可用且没有本地加密会话备份', { err: dbError })
    }
    return {
      at: now.toISOString(),
      ok: false,
      mode: 'backup',
      probed: 0,
      healthy: 0,
      error: `数据库不可用且没有本地加密会话备份：${dbError}`,
      dbError,
    }
  }
  if (now.getTime() - lastOfflineProbeAt < OFFLINE_PROBE_MIN_INTERVAL_MS) {
    return {
      at: now.toISOString(),
      ok: true,
      mode: 'backup',
      probed: 0,
      healthy: 0,
      error: null,
      dbError,
    }
  }
  lastOfflineProbeAt = now.getTime()
  try {
    const outcome = await probeTaxCredentials(backup.credentials, {
      lastOkAt: backup.lastOkAt,
    })
    const probedAt = new Date()
    const reallyOk = Boolean(outcome.result.ok && outcome.gatewayConfirmedOk)
    const nextCreds = sanitizeCredentialsForBackup(outcome.updatedCreds ?? backup.credentials)
    const nextBackup: TaxSessionBackupData = {
      version: TAX_SESSION_BACKUP_VERSION,
      accountKey,
      updatedAt: probedAt.toISOString(),
      lastOkAt: reallyOk ? probedAt.toISOString() : backup.lastOkAt,
      credentials: nextCreds,
    }
    try {
      writeTaxSessionBackup(backupFile, nextBackup)
    } catch (error) {
      if (!backupWarned) {
        backupWarned = true
        logger.warn('[tax-keepalive-worker] 离线续期后备份写入失败', {
          file: backupFile,
          err: (error as Error).message,
        })
      }
    }
    cachedBackup = nextBackup
    pendingDbSync = {
      creds: nextCreds,
      result: outcome.result,
      gatewayConfirmedOk: outcome.gatewayConfirmedOk,
      probedAt,
    }
    logger.info('[tax-keepalive-worker] 数据库不可用，已用本地加密备份继续保活', {
      round: rounds,
      state: outcome.result.state,
      healthy: outcome.result.ok ? 1 : 0,
    })
    return {
      at: probedAt.toISOString(),
      ok: true,
      mode: 'backup',
      probed: 1,
      healthy: outcome.result.ok ? 1 : 0,
      error: null,
      dbError,
    }
  } catch (error) {
    return {
      at: new Date().toISOString(),
      ok: false,
      mode: 'backup',
      probed: 1,
      healthy: 0,
      error: (error as Error).message,
      dbError,
    }
  }
}

async function tick(): Promise<void> {
  if (stopped) return
  rounds += 1
  try {
    if (pendingDbSync) {
      const pending = pendingDbSync
      await syncTaxSessionBackupToDb(
        accountKey,
        pending.creds,
        pending.result,
        pending.gatewayConfirmedOk,
        pending.probedAt,
      )
      pendingDbSync = null
      lastOfflineProbeAt = 0
    }
    const result = await runTaxSessionKeepaliveOnce()
    await refreshBackupFromDb()
    lastTick = {
      at: new Date().toISOString(),
      ok: true,
      mode: 'db',
      probed: result.probed,
      healthy: result.healthy,
      error: null,
      dbError: null,
    }
    if (result.probed > 0) {
      logger.info('[tax-keepalive-worker] 本轮保活完成', {
        round: rounds,
        probed: result.probed,
        healthy: result.healthy,
      })
    } else if (rounds % 60 === 0) {
      logger.info('[tax-keepalive-worker] 进程存活，暂无到期会话', { round: rounds })
    }
  } catch (error) {
    const dbError = (error as Error).message
    lastTick = await runOfflineFallback(dbError)
    if (lastTick.mode === 'backup' && lastTick.probed === 0 && lastTick.error) {
      logger.warn('[tax-keepalive-worker] 本轮保活异常', { round: rounds, err: lastTick.error })
    }
  }
  writeHeartbeat()
  if (!stopped) {
    timer = setTimeout(() => {
      void tick()
    }, intervalMs)
  }
}

async function shutdown(signal: string): Promise<void> {
  if (stopped) return
  stopped = true
  if (timer) clearTimeout(timer)
  logger.info('[tax-keepalive-worker] 收到退出信号，正在关闭', { signal })
  try {
    await closeDbPools()
  } catch {
    // 退出阶段数据库连接收口失败不阻塞进程退出
  }
  process.exit(0)
}

process.on('SIGINT', () => {
  void shutdown('SIGINT')
})
process.on('SIGTERM', () => {
  void shutdown('SIGTERM')
})

cachedBackup = readTaxSessionBackup(backupFile, accountKey)
logger.info('[tax-keepalive-worker] 独立保活进程已启动', {
  intervalMs,
  heartbeatFile,
  backupFile,
  backupLoaded: Boolean(cachedBackup),
})
writeHeartbeat()
void tick()
