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
  readAllAccountBackups,
  readTaxSessionBackup,
  sanitizeCredentialsForBackup,
  writeAccountBackup,
  writeTaxSessionBackup,
  type TaxSessionBackupData,
} from '../services/tax-session-backup.js'
import {
  TAX_TPASS_HOST,
  hasTpassSsoToken,
  probeTpassSso,
} from '../services/tax-session-recovery.js'
import { mergeSetCookieHeaders } from '../services/tax-session-renewal.js'
import {
  listTaxSessionCredentials,
  mergeTaxSessionCookies,
  probeTaxCredentials,
  probeTaxSession,
  pushTaxSessionSnapshot,
  readTaxSession,
  syncTaxSessionBackupToDb,
  type ProbeResult,
  type TaxCredentials,
} from '../services/tax-session-vault.js'
import { tryDesktopDockReauth } from '../services/tax-session-desktop-bridge.js'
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
const accountBackupDir =
  process.env.TAX_KEEPALIVE_ACCOUNT_BACKUP_DIR ||
  join(dirname(backupFile), 'tax-session-keepalive.accounts')
const accountKey = process.env.TAX_KEEPALIVE_ACCOUNT_KEY || 'admin'
const OFFLINE_PROBE_MIN_INTERVAL_MS = 60_000
const ACCOUNT_BACKUP_SYNC_INTERVAL_MS = 60_000
const ACCOUNT_RESTORE_CHECK_INTERVAL_MS = 5 * 60_000

let stopped = false
let timer: NodeJS.Timeout | null = null
let rounds = 0
let heartbeatWarned = false
let backupWarned = false
let lastBackupLoadAt = 0
let lastMissingBackupWarnAt = 0
const lastOfflineProbeAt = new Map<string, number>()
const accountBackups = new Map<string, TaxSessionBackupData>()
let lastAccountBackupsLoadAt = 0
let lastAccountBackupSyncAt = 0
let lastAccountRestoreCheckAt = 0
let cachedBackup: TaxSessionBackupData | null = null
const pendingDbSyncs = new Map<
  string,
  {
    accountKey: string
    creds: TaxCredentials
    result: ProbeResult
    gatewayConfirmedOk: boolean
    probedAt: Date
  }
>()
const SSO_PROBE_MIN_INTERVAL_MS = 3 * 60_000
let lastSsoProbeAt = 0
let lastSsoAlive: boolean | null = null
let lastSsoReason: string | null = null
let lastSsoTokenSig = ''
let ssoCheckRunning = false
// 桌面端内置浏览器「静默重授权」：仅在号池已判 reauth_required 时触发，两次尝试间隔 ≥10 分钟，
// 避免把税局单会话顶来顶去，也给桌面端页面加载钩子留够时间写回新快照。
const DESKTOP_REAUTH_COOLDOWN_MS = 10 * 60_000
let lastDesktopReauthAt = 0
let desktopReauthRunning = false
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
    ssoAlive: lastSsoAlive,
    ssoReason: lastSsoReason,
    ssoCheckedAt: lastSsoProbeAt ? new Date(lastSsoProbeAt).toISOString() : null,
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

/** 数据库每次可读时，都用号池最新 Cookie 刷新本地加密备份；但绝不用更旧的库状态覆盖更新鲜的备份。 */
async function refreshBackupFromDb(): Promise<boolean> {
  const { row, creds } = await readTaxSession(accountKey)
  if (!creds || !creds.cookies || !creds.cookies.length) return false
  const dbLastOkMs = row?.lastOkAt ? new Date(row.lastOkAt).getTime() : 0
  const backupLastOkMs = cachedBackup?.lastOkAt ? Date.parse(cachedBackup.lastOkAt) : 0
  if (cachedBackup && Number.isFinite(backupLastOkMs) && backupLastOkMs > dbLastOkMs + 1000) {
    return true
  }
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
    accountBackups.set(accountKey, data)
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

/** 把磁盘上的多账号加密备份读入内存；只接受更新且可完整解密的文件。 */
function loadAccountBackupCache(force = false): void {
  const now = Date.now()
  if (!force && now - lastAccountBackupsLoadAt < 5_000) return
  lastAccountBackupsLoadAt = now
  for (const item of readAllAccountBackups(accountBackupDir)) {
    const prev = accountBackups.get(item.accountKey)
    const prevMs = prev ? Date.parse(prev.updatedAt) || 0 : 0
    const itemMs = Date.parse(item.updatedAt) || 0
    if (!prev || itemMs >= prevMs) {
      accountBackups.set(item.accountKey, item)
    }
  }
  if (cachedBackup) {
    const prev = accountBackups.get(accountKey)
    const prevMs = prev ? Date.parse(prev.updatedAt) || 0 : 0
    const curMs = Date.parse(cachedBackup.updatedAt) || 0
    if (!prev || curMs >= prevMs) accountBackups.set(accountKey, cachedBackup)
  }
}

/**
 * 每个账号都落一份本机加密备份（每 60 秒对齐一次号池）：
 * 数据库维护/崩溃期间，不只管理员，平台其它用户的税局会话也能继续按各自 Cookie 续期。
 */
async function refreshAllAccountBackupsFromDb(): Promise<void> {
  const nowMs = Date.now()
  if (nowMs - lastAccountBackupSyncAt < ACCOUNT_BACKUP_SYNC_INTERVAL_MS) return
  lastAccountBackupSyncAt = nowMs
  try {
    const records = await listTaxSessionCredentials()
    for (const rec of records) {
      if (!rec.creds || !rec.creds.cookies || rec.creds.cookies.length === 0) continue
      const next: TaxSessionBackupData = {
        version: TAX_SESSION_BACKUP_VERSION,
        accountKey: rec.accountKey,
        updatedAt: new Date().toISOString(),
        lastOkAt: rec.row.lastOkAt ? new Date(rec.row.lastOkAt).toISOString() : null,
        credentials: sanitizeCredentialsForBackup(rec.creds),
      }
      try {
        writeAccountBackup(accountBackupDir, next)
        accountBackups.set(rec.accountKey, next)
        if (rec.accountKey === accountKey) cachedBackup = next
      } catch (error) {
        logger.warn('[tax-keepalive-worker] 账号加密备份写入失败', {
          accountKey: rec.accountKey,
          err: (error as Error).message,
        })
      }
    }
  } catch {
    // 数据库不可用时由离线兜底接管，不需要每轮刷告警。
  }
}

/** 数据库恢复到比某些账号备份更旧时（例如断库期间进程重启过），自动反向恢复号池。 */
async function restoreNewerAccountBackupsToDb(): Promise<void> {
  const nowMs = Date.now()
  if (nowMs - lastAccountRestoreCheckAt < ACCOUNT_RESTORE_CHECK_INTERVAL_MS) return
  lastAccountRestoreCheckAt = nowMs
  loadAccountBackupCache(true)
  for (const [key, backup] of accountBackups) {
    if (key === accountKey) continue // 管理员由既有每轮新鲜度检查负责
    if (!backup.lastOkAt) continue
    const backupMs = Date.parse(backup.lastOkAt)
    if (!Number.isFinite(backupMs)) continue
    try {
      const { row } = await readTaxSession(key)
      const dbMs = row?.lastOkAt ? new Date(row.lastOkAt).getTime() : 0
      if (backupMs > dbMs + 1000) {
        const restored = await syncTaxSessionBackupToDb(
          key,
          backup.credentials,
          {
            ok: true,
            state: 'healthy',
            reason: '号池状态早于本地加密备份，已自动从备份恢复最新会话',
          },
          true,
          new Date(backupMs),
        )
        if (restored.applied) {
          logger.info('[tax-keepalive-worker] 账号号池落后于本地加密备份，已自动恢复最新会话', {
            round: rounds,
            accountKey: key,
          })
        }
      }
    } catch {
      // 数据库连接异常时提醒轮到下一轮再检查。
      break
    }
  }
}

/**
 * 数据库不可用时的兜底：用本机加密备份里的 Cookies 继续调用税局真实接口续期。
 * 成功后只更新本地备份并挂起回写，等数据库恢复后的下一轮再合并回号池。
 */
async function runOfflineFallback(dbError: string): Promise<typeof lastTick> {
  const now = new Date()
  loadAccountBackupCache()
  const primary = loadBackupIfNeeded()
  if (primary) accountBackups.set(accountKey, primary)
  const backups = [...accountBackups.values()].filter(
    (item) => item.credentials?.cookies && item.credentials.cookies.length > 0,
  )
  if (backups.length === 0) {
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

  let probed = 0
  let healthy = 0
  let failures = 0
  let lastAt = now.toISOString()
  for (const backup of backups) {
    const key = backup.accountKey
    const last = lastOfflineProbeAt.get(key) ?? 0
    if (now.getTime() - last < OFFLINE_PROBE_MIN_INTERVAL_MS) continue
    lastOfflineProbeAt.set(key, now.getTime())
    probed += 1
    try {
      const outcome = await probeTaxCredentials(backup.credentials, {
        lastOkAt: backup.lastOkAt,
      })
      const probedAt = new Date()
      lastAt = probedAt.toISOString()
      let nextCredsRaw = outcome.updatedCreds ?? backup.credentials
      // 离线兜底也顺带维持统一认证主票；税局若轮换 SSO Cookie 一并收回本地备份。
      // 与在线探针一致：业务会话即使处于待重授权，也继续给 SSO 主票续期，
      // 下一次自动重授权才有可用主票。
      if (hasTpassSsoToken(nextCredsRaw)) {
        try {
          const sso = await probeTpassSso(nextCredsRaw)
          if (sso.alive && sso.setCookies.length > 0) {
            const merged = mergeSetCookieHeaders(nextCredsRaw.cookies ?? [], sso.setCookies, {
              host: TAX_TPASS_HOST,
              defaultPath: '/',
            })
            if (merged.changed) {
              nextCredsRaw = { ...nextCredsRaw, cookies: merged.cookies }
            }
          }
        } catch {
          // 统一认证巡检异常不影响业务会话离线续期。
        }
      }
      const reallyOk = Boolean(outcome.result.ok && outcome.gatewayConfirmedOk)
      const nextCreds = sanitizeCredentialsForBackup(nextCredsRaw)
      const nextBackup: TaxSessionBackupData = {
        version: TAX_SESSION_BACKUP_VERSION,
        accountKey: key,
        updatedAt: probedAt.toISOString(),
        lastOkAt: reallyOk ? probedAt.toISOString() : backup.lastOkAt,
        credentials: nextCreds,
      }
      try {
        if (key === accountKey) writeTaxSessionBackup(backupFile, nextBackup)
        writeAccountBackup(accountBackupDir, nextBackup)
      } catch (error) {
        if (!backupWarned) {
          backupWarned = true
          logger.warn('[tax-keepalive-worker] 离线续期后备份写入失败', {
            accountKey: key,
            err: (error as Error).message,
          })
        }
      }
      accountBackups.set(key, nextBackup)
      if (key === accountKey) cachedBackup = nextBackup
      pendingDbSyncs.set(key, {
        accountKey: key,
        creds: nextCreds,
        result: outcome.result,
        gatewayConfirmedOk: outcome.gatewayConfirmedOk,
        probedAt,
      })
      if (outcome.result.ok) healthy += 1
      logger.info('[tax-keepalive-worker] 数据库不可用，已用本地加密备份继续保活', {
        round: rounds,
        accountKey: key,
        state: outcome.result.state,
        healthy: outcome.result.ok ? 1 : 0,
      })
    } catch (error) {
      failures += 1
      logger.warn('[tax-keepalive-worker] 账号离线保活异常', {
        round: rounds,
        accountKey: key,
        err: (error as Error).message,
      })
    }
  }
  return {
    at: lastAt,
    ok: failures === 0,
    mode: 'backup',
    probed,
    healthy,
    error: failures > 0 ? `${failures} 个账号离线保活异常` : null,
    dbError,
  }
}

/**
 * 统一身份认证 SSO 保活：每 3 分钟用当前 SSO 主票调一次授权端点（不消费授权码）。
 * 这样 SSO 会话与服务端业务会话两层都保持活跃；一旦业务票失效，自动重授权链路才
 * 有可用 SSO 兜底。SSO 主票更新（重新登录后快照推送）时立即重新探测。
 */
async function maybeProbeSso(): Promise<void> {
  if (ssoCheckRunning) return
  const tokenCookie = (cachedBackup?.credentials.cookies ?? []).find(
    (c) => c.name === 'token' && typeof c.value === 'string' && c.value,
  )
  if (!cachedBackup || !tokenCookie) {
    return
  }
  const now = Date.now()
  const sig = `${tokenCookie.domain || ''}|${tokenCookie.value.slice(-24)}`
  if (
    lastSsoProbeAt > 0 &&
    now - lastSsoProbeAt < SSO_PROBE_MIN_INTERVAL_MS &&
    sig === lastSsoTokenSig
  ) {
    return
  }
  lastSsoProbeAt = now
  lastSsoTokenSig = sig
  ssoCheckRunning = true
  try {
    const probe = await probeTpassSso(cachedBackup.credentials)
    lastSsoReason = probe.reason
    if (probe.alive && probe.setCookies.length > 0) {
      const base = cachedBackup.credentials
      const mergedLocal = mergeSetCookieHeaders(base.cookies ?? [], probe.setCookies, {
        host: TAX_TPASS_HOST,
        defaultPath: '/',
      })
      if (mergedLocal.changed) {
        const nextBackup: TaxSessionBackupData = {
          ...cachedBackup,
          updatedAt: new Date().toISOString(),
          credentials: sanitizeCredentialsForBackup({ ...base, cookies: mergedLocal.cookies }),
        }
        try {
          writeTaxSessionBackup(backupFile, nextBackup)
          writeAccountBackup(accountBackupDir, nextBackup)
          cachedBackup = nextBackup
          accountBackups.set(accountKey, nextBackup)
        } catch (error) {
          logger.warn('[tax-keepalive-worker] SSO 主票轮换后写入本地备份失败', {
            err: (error as Error).message,
          })
        }
        try {
          await mergeTaxSessionCookies(accountKey, probe.setCookies)
        } catch (error) {
          logger.warn('[tax-keepalive-worker] SSO 主票轮换后回写号池失败', {
            err: (error as Error).message,
          })
        }
      }
    }
    if (probe.alive !== lastSsoAlive) {
      logger.info('[tax-keepalive-worker] 统一身份认证 SSO 状态变化', {
        round: rounds,
        alive: probe.alive,
        reason: probe.reason,
      })
    }
    lastSsoAlive = probe.alive
  } catch (error) {
    lastSsoAlive = false
    lastSsoReason = (error as Error).message
    logger.warn('[tax-keepalive-worker] 统一身份认证 SSO 探活异常', {
      err: (error as Error).message,
    })
  } finally {
    ssoCheckRunning = false
  }
}

/**
 * 税局业务会话被判失效后的最后一道自动复活：
 * 让本机正在运行的项目桌面端（智汇AI）内置浏览器停靠标签静默走一遍统一认证授权——
 * 税局单会话只认浏览器上下文里的 SSO 主票，Node 直连 authorize 恒被跳回登录页。
 * 桌面端页面加载钩子会把换发的新业务票写回 etax-session.json；这里读到更新的快照后
 * 合并写回号池，并立刻用业务接口复核。找不到桌面端/SSO 已过期时只记日志等下一轮。
 */
async function maybeTryDesktopDockReauth(): Promise<void> {
  if (desktopReauthRunning) return
  if (Date.now() - lastDesktopReauthAt < DESKTOP_REAUTH_COOLDOWN_MS) return
  desktopReauthRunning = true
  try {
    const { row, creds } = await readTaxSession(accountKey)
    if (!row || !creds) return
    if (row.sessionState !== 'reauth_required') return
    lastDesktopReauthAt = Date.now()
    if (!hasTpassSsoToken(creds)) {
      logger.info('[tax-keepalive-worker] 号池缺少统一认证 SSO 主票，跳过桌面端静默重授权', {
        round: rounds,
      })
      return
    }
    const savedMs = creds.savedAt ? Date.parse(creds.savedAt) : Number.NaN
    const beforeSavedAtEpoch = Number.isFinite(savedMs) && savedMs > 0 ? Math.floor(savedMs / 1000) : 0
    const tokenCookieName = String(creds.localStorage?.xwcj_tpass_token ?? '').trim()
    const beforeBizToken =
      (creds.cookies ?? []).find((c) => c.name === tokenCookieName)?.value ??
      (creds.cookies ?? []).find((c) => c.name.startsWith('tpass_'))?.value
    logger.info('[tax-keepalive-worker] 账号已被税局判失效，尝试驱动桌面端内置浏览器静默重授权', {
      round: rounds,
      accountKey,
      beforeSavedAtEpoch,
    })
    const result = await tryDesktopDockReauth({
      beforeSavedAtEpoch: beforeSavedAtEpoch || undefined,
      beforeBizToken,
      bizCookieName: tokenCookieName || undefined,
    })
    if (!result.ok || !result.snapshot) {
      logger.info('[tax-keepalive-worker] 桌面端静默重授权未成功', {
        round: rounds,
        reason: result.reason,
      })
      return
    }
    const pushed = await pushTaxSessionSnapshot(
      {
        cookies: result.snapshot.cookies,
        localStorage: result.snapshot.localStorage,
        savedAtEpoch: result.snapshot.savedAtEpoch,
      },
      accountKey,
    )
    if (!pushed.ok) {
      logger.warn('[tax-keepalive-worker] 桌面端静默重授权得到的新快照被号池拒绝', {
        round: rounds,
        reason: pushed.reason,
      })
      return
    }
    logger.info('[tax-keepalive-worker] 桌面端内置浏览器已静默换发新税局会话，已写回号池', {
      round: rounds,
      cookieCount: pushed.cookieCount,
      localStorageCount: pushed.localStorageCount,
    })
    try {
      const verified = await probeTaxSession(accountKey)
      logger.info('[tax-keepalive-worker] 桌面端换发新会话后复核结果', {
        round: rounds,
        ok: verified.ok,
        state: verified.state,
        reason: verified.reason,
      })
      await refreshBackupFromDb()
      await refreshAllAccountBackupsFromDb()
    } catch (error) {
      logger.warn('[tax-keepalive-worker] 桌面端换发新会话后复核异常', {
        round: rounds,
        err: (error as Error).message,
      })
    }
  } catch (error) {
    logger.warn('[tax-keepalive-worker] 桌面端静默重授权检查异常', {
      round: rounds,
      err: (error as Error).message,
    })
  } finally {
    desktopReauthRunning = false
  }
}

async function tick(): Promise<void> {
  if (stopped) return
  rounds += 1
  try {
    if (pendingDbSyncs.size > 0) {
      for (const [key, pending] of [...pendingDbSyncs.entries()]) {
        try {
          await syncTaxSessionBackupToDb(
            key,
            pending.creds,
            pending.result,
            pending.gatewayConfirmedOk,
            pending.probedAt,
          )
          pendingDbSyncs.delete(key)
          lastOfflineProbeAt.delete(key)
        } catch (error) {
          logger.warn('[tax-keepalive-worker] 待回写账号备份回写失败', {
            accountKey: key,
            err: (error as Error).message,
          })
        }
      }
    } else if (cachedBackup?.lastOkAt) {
      // 数据库若被回滚/旧快照覆盖，出现「本地加密备份比号池更新鲜」时自动反向恢复号池，
      // 不用等下一次探针，也绝不让旧 Cookie 把已验证的新会话顶掉。
      try {
        const backupLastOkMs = Date.parse(cachedBackup.lastOkAt)
        if (Number.isFinite(backupLastOkMs)) {
          const { row: dbRow } = await readTaxSession(accountKey)
          const dbLastOkMs = dbRow?.lastOkAt ? new Date(dbRow.lastOkAt).getTime() : 0
          if (backupLastOkMs > dbLastOkMs + 1000) {
            const restored = await syncTaxSessionBackupToDb(
              accountKey,
              cachedBackup.credentials,
              {
                ok: true,
                state: 'healthy',
                reason: '号池状态早于本地加密备份，已自动从备份恢复最新会话',
              },
              true,
              new Date(backupLastOkMs),
            )
            if (restored.applied) {
              logger.info('[tax-keepalive-worker] 号池落后于本地加密备份，已自动恢复最新会话', {
                round: rounds,
                backupLastOkAt: cachedBackup.lastOkAt,
              })
            }
          }
        }
      } catch (error) {
        logger.warn('[tax-keepalive-worker] 检查本地加密备份新鲜度失败', {
          err: (error as Error).message,
        })
      }
    }
    const result = await runTaxSessionKeepaliveOnce()
    await refreshBackupFromDb()
    await refreshAllAccountBackupsFromDb()
    await restoreNewerAccountBackupsToDb()
    if (result.probed > 0 && result.healthy < result.probed) {
      await maybeTryDesktopDockReauth()
    }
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
  await maybeProbeSso()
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
if (cachedBackup) accountBackups.set(accountKey, cachedBackup)
loadAccountBackupCache(true)
logger.info('[tax-keepalive-worker] 独立保活进程已启动', {
  intervalMs,
  heartbeatFile,
  backupFile,
  accountBackupDir,
  backupLoaded: Boolean(cachedBackup),
  accountBackupCount: accountBackups.size,
})
writeHeartbeat()
void tick()
