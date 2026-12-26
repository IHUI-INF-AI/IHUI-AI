// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​‌​​​​‌‍‍‌‌​‌‌​‌‍‍​‌​​​​​‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌‌​‌‌​​​‌​‌‌‌​‌‍‍‌​‌​‌​​‌‍‍​‌​‌​‌‌​​‍‍​‌​‌‌​​‌‍‍‌​‌‌‌​‌‌‌‍‌‌‌​‌‌​‌‌‍‌​‌‌​‌‌‌‍‍​‌​‌‌​​‌‌‍‍​‌​‌‌​‌​​‍‍​‌‌‌​‌‌​‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​‌​‌‌​‍‍​‌‌​​​‌‌‍‍​‌​‌‌​‌‌​‍‍​‌‌​​‌‌​​‍‍​‌‌​​​​‌‍‍​‌‌​‌‌‌​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​‌​‌‌​‍‍​‌‌​​​‌‌‍‍​‌​‌‌​‌‌​‍‍​‌‌​​‌‌​​‍‍​‌‌​​​​‌‍‍​‌‌​‌‌‌​‍‍‌​‌‌​‌‌‌‍⁠

/**
 * 店铺会话云端保活调度（2026-12-26 立）。
 *
 * 复用现有 API 常驻进程，每 1 分钟扫一次到期行；真正是否发请求由每行的
 * `healthCheckedAt` 决定（默认间隔 10 分钟，`STORE_SESSION_KEEPALIVE_INTERVAL_MS` 可调）。
 * `ENABLE_STORE_SESSION_KEEPALIVE=false` 可整体禁用。
 */
import cron, { type ScheduledTask } from 'node-cron'

import { logger } from '../utils/logger.js'
import { runStoreSessionKeepaliveOnce } from '../services/store-session-vault.js'
import { stopScheduledTask } from './scheduled-task-control'

let task: ScheduledTask | null = null
let running = false
let startedAt = 0

export async function runStoreSessionKeepaliveTick(): Promise<void> {
  if (running) return
  running = true
  try {
    const result = await runStoreSessionKeepaliveOnce()
    if (result.checked > 0) {
      logger.info('[store-session] 云端保活巡检完成', result)
    }
  } finally {
    running = false
  }
}

export function startStoreSessionKeepaliveScheduler(): void {
  if (String(process.env.ENABLE_STORE_SESSION_KEEPALIVE || '').toLowerCase() === 'false') {
    logger.info('[store-session] 云端保活调度已按环境变量禁用')
    return
  }
  if (task) return
  startedAt = Date.now()
  task = cron.schedule('* * * * *', () => {
    void runStoreSessionKeepaliveTick().catch((error: unknown) => {
      logger.warn('[store-session] 云端保活巡检失败', {
        err: (error as Error).message,
      })
    })
  })
  logger.info('[store-session] 云端保活调度已启动（每 1 分钟扫描到期会话）')
  const timer = setTimeout(() => {
    void runStoreSessionKeepaliveTick().catch((error: unknown) => {
      logger.warn('[store-session] 云端保活首轮失败', {
        err: (error as Error).message,
      })
    })
  }, 8_000)
  timer.unref?.()
}

export function stopStoreSessionKeepaliveScheduler(): void {
  task = stopScheduledTask(task)
}

export function storeSessionKeepaliveSchedulerStartedAt(): number {
  return startedAt
}
