// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 官方网厅(医保/人社)登录会话定时保活(2026-12-20)。
 *
 * 每 5 分钟跑一轮:医保在已登录页面调用官方 `login/refresh` 换新票,
 * 人社在已登录页面调用官方用户信息接口滑动续期;续期成功后立即加密写回号池。
 * `ENABLE_OFFICIAL_SESSION_KEEPALIVE=false` 可禁用。
 */
import cron, { type ScheduledTask } from 'node-cron'

import {
  officialSessionKeepaliveSnapshot,
  runOfficialSessionKeepaliveOnce,
} from '../services/official-channel/official-session-keepalive.js'
import { logger } from '../utils/logger.js'
import { stopScheduledTask } from './scheduled-task-control'

let task: ScheduledTask | null = null
let running = false
let retryTimer: NodeJS.Timeout | null = null
let retryCount = 0
let watchdogTimer: NodeJS.Timeout | null = null
let schedulerStartedAtMs = 0
const RETRY_DELAYS_MS = [45_000, 120_000] as const
const WATCHDOG_INTERVAL_MS = 60_000
const WATCHDOG_STALE_MS = 15 * 60_000
const WATCHDOG_STARTUP_GRACE_MS = 5 * 60_000

export function shouldRetryOfficialKeepalive(item: {
  channel: string
  action: string
  ok: boolean
  saved?: boolean
}): boolean {
  if (item.channel === 'medical') {
    if (item.action === 'refreshed' && item.saved === false) return true
    return (
      !item.ok &&
      (item.action === 'refresh-failed' || item.action === 'error' || item.action === 'idle')
    )
  }
  // 人社号池同样快速重试：短暂网络抖动或票据刚好过期时，45s/120s 后立即补探活并尝试静默续签，
  // 不等下一轮 5 分钟，降低窗口期内会话被官方判过期的概率。
  if (item.channel === 'hrss') {
    return !item.ok && item.action !== 'idle' && item.action !== 'skipped'
  }
  return false
}

export const shouldRetryMedicalKeepalive = shouldRetryOfficialKeepalive

export function shouldTriggerKeepaliveWatchdog(input: {
  nowMs: number
  lastRunAtMs: number | null
  startedAtMs: number
}): boolean {
  const { nowMs, lastRunAtMs, startedAtMs } = input
  if (lastRunAtMs !== null && Number.isFinite(lastRunAtMs)) {
    return nowMs - lastRunAtMs > WATCHDOG_STALE_MS
  }
  return nowMs - startedAtMs > WATCHDOG_STARTUP_GRACE_MS
}

function startKeepaliveWatchdog(): void {
  if (watchdogTimer) return
  schedulerStartedAtMs = Date.now()
  watchdogTimer = setInterval(() => {
    if (running) return
    const snapshot = officialSessionKeepaliveSnapshot()
    const parsedLastRunMs = snapshot ? Date.parse(snapshot.ranAt) : Number.NaN
    const lastRunAtMs = Number.isFinite(parsedLastRunMs) ? parsedLastRunMs : null
    const nowMs = Date.now()
    if (
      !shouldTriggerKeepaliveWatchdog({
        nowMs,
        lastRunAtMs,
        startedAtMs: schedulerStartedAtMs,
      })
    ) {
      return
    }
    logger.warn('[official-keepalive] 检测到保活轮次长时间未执行，立即补跑一轮', {
      lastRunAt: snapshot?.ranAt ?? null,
    })
    void runOfficialSessionKeepaliveJob()
  }, WATCHDOG_INTERVAL_MS)
  watchdogTimer.unref?.()
}

function stopKeepaliveWatchdog(): void {
  if (watchdogTimer) clearInterval(watchdogTimer)
  watchdogTimer = null
  schedulerStartedAtMs = 0
}

function clearRetryTimer(): void {
  if (!retryTimer) return
  clearTimeout(retryTimer)
  retryTimer = null
}

async function runOfficialSessionKeepaliveJob(isRetry = false): Promise<void> {
  if (running) return
  if (!isRetry) retryCount = 0
  running = true
  try {
    const result = await runOfficialSessionKeepaliveOnce()
    if (result.skippedByLock) return
    let retryNeeded = false
    for (const item of result.results) {
      if (item.ok) {
        if (item.channel === 'medical' && item.saved === false) {
          logger.warn('[official-keepalive] 会话已续期但号池写盘待重试', {
            channel: item.channel,
            action: item.action,
            durationMs: item.durationMs,
          })
        } else {
          logger.info('[official-keepalive] 会话已续期', {
            channel: item.channel,
            action: item.action,
            saved: item.saved,
            durationMs: item.durationMs,
          })
        }
      } else if (item.action !== 'idle' && item.action !== 'skipped') {
        logger.warn('[official-keepalive] 会话续期未完成', {
          channel: item.channel,
          action: item.action,
          code: item.code,
          message: item.message,
        })
      }
      if (shouldRetryOfficialKeepalive(item)) {
        retryNeeded = true
      }
    }
    if (!retryNeeded) {
      retryCount = 0
      clearRetryTimer()
      return
    }
    if (retryCount < RETRY_DELAYS_MS.length && !retryTimer) {
      const delayMs = RETRY_DELAYS_MS[retryCount]
      retryCount += 1
      logger.info('[official-keepalive] 官方会话续期未成功，安排快速重试', {
        attempt: retryCount,
        delayMs,
      })
      retryTimer = setTimeout(() => {
        retryTimer = null
        void runOfficialSessionKeepaliveJob(true)
      }, delayMs)
      retryTimer.unref?.()
    }
  } catch (error) {
    logger.warn('[official-keepalive] 保活轮次失败', { err: (error as Error).message })
  } finally {
    running = false
  }
}

export function startOfficialSessionKeepaliveScheduler(): void {
  if (String(process.env.ENABLE_OFFICIAL_SESSION_KEEPALIVE || '').toLowerCase() === 'false') {
    logger.info('[official-keepalive] 官方网厅会话保活已按环境变量禁用')
    return
  }
  if (task) return
  task = cron.schedule('*/5 * * * *', () => {
    void runOfficialSessionKeepaliveJob()
  })
  startKeepaliveWatchdog()
  logger.info('[official-keepalive] 官方网厅会话保活已启动（每 5 分钟续期一次，含漏跑补跑守护）')
  setTimeout(() => {
    void runOfficialSessionKeepaliveJob()
  }, 25_000).unref?.()
}

export function stopOfficialSessionKeepaliveScheduler(): void {
  task = stopScheduledTask(task)
  stopKeepaliveWatchdog()
  clearRetryTimer()
  retryCount = 0
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
