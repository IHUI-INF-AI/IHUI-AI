// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 移动推送补发巡检（2026-11-30 立）。
 *
 * 为什么需要独立巡检：业务调用点大量 `void deliverNotificationPush(...)`，
 * 失败后没有 BullMQ 的 attempts 兜底；只把错误释放回 claim 等于"下次没人再发"。
 * 本巡检按 push_next_retry_at 从库里捡候选，指数退避补发，成功写 push_delivered_at。
 * 蓝绿双实例同时跑也安全：deliver 的 DB 条件更新抢占保证同一条只有一条腿在发。
 */

import type { FastifyInstance } from 'fastify'
import { findNotificationPushRetryCandidates } from '../db/notification-queries.js'
import type { Notification } from '@ihui/database'
import { deliverNotificationPush } from './business-notify.js'

const SWEEP_INTERVAL_MS = 5 * 60_000
const SWEEP_BATCH = 20

let sweepRunning = false

async function sweepOnce(server: FastifyInstance): Promise<number> {
  if (sweepRunning) return 0
  sweepRunning = true
  let processed = 0
  try {
    const candidates = (await findNotificationPushRetryCandidates(SWEEP_BATCH)) as Notification[]
    for (const notification of candidates) {
      try {
        const result = await deliverNotificationPush(notification)
        if (result.attempted) {
          processed += 1
          server.log.info(
            {
              notificationId: notification.id,
              userId: notification.userId,
              sent: result.sent,
              reason: result.reason,
              transient: result.transient,
            },
            'push retry sweep delivered notification',
          )
        }
      } catch (err) {
        server.log.warn({ err, notificationId: notification.id }, 'push retry sweep item failed')
      }
    }
  } catch (err) {
    // 迁移尚未执行/库短暂不可用：本轮跳过，下一轮继续；不能把巡检异常抛成进程崩溃。
    server.log.warn({ err }, 'push retry sweep skipped')
  } finally {
    sweepRunning = false
  }
  return processed
}

export interface PushRetrySweeper {
  stop: () => void
}

export function startNotificationPushRetrySweeper(server: FastifyInstance): PushRetrySweeper {
  const timer = setInterval(() => {
    void sweepOnce(server)
  }, SWEEP_INTERVAL_MS)
  timer.unref?.()
  // 启动 20 秒后先跑一轮，避免等到 5 分钟才补上一次重启前的失败。
  const kickoff = setTimeout(() => {
    void sweepOnce(server)
  }, 20_000)
  kickoff.unref?.()

  return {
    stop: () => {
      clearInterval(timer)
      clearTimeout(kickoff)
    },
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
