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

import { runOfficialSessionKeepaliveOnce } from '../services/official-channel/official-session-keepalive.js'
import { logger } from '../utils/logger.js'
import { stopScheduledTask } from './scheduled-task-control'

let task: ScheduledTask | null = null
let running = false
let retryTimer: NodeJS.Timeout | null = null
let retryCount = 0
const RETRY_DELAYS_MS = [45_000, 120_000] as const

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
    let medicalNeedsRetry = false
    for (const item of result.results) {
      if (item.ok) {
        logger.info('[official-keepalive] 会话已续期', {
          channel: item.channel,
          action: item.action,
          saved: item.saved,
          durationMs: item.durationMs,
        })
      } else if (item.action !== 'idle' && item.action !== 'skipped') {
        logger.warn('[official-keepalive] 会话续期未完成', {
          channel: item.channel,
          action: item.action,
          code: item.code,
          message: item.message,
        })
      }
      if (
        item.channel === 'medical' &&
        !item.ok &&
        (item.action === 'refresh-failed' || item.action === 'error' || item.action === 'idle')
      ) {
        medicalNeedsRetry = true
      }
    }
    if (!medicalNeedsRetry) {
      retryCount = 0
      clearRetryTimer()
      return
    }
    if (retryCount < RETRY_DELAYS_MS.length && !retryTimer) {
      const delayMs = RETRY_DELAYS_MS[retryCount]
      retryCount += 1
      logger.info('[official-keepalive] 医保续期未成功，安排快速重试', {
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
  logger.info('[official-keepalive] 官方网厅会话保活已启动（每 5 分钟续期一次）')
  setTimeout(() => {
    void runOfficialSessionKeepaliveJob()
  }, 25_000).unref?.()
}

export function stopOfficialSessionKeepaliveScheduler(): void {
  task = stopScheduledTask(task)
  clearRetryTimer()
  retryCount = 0
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
