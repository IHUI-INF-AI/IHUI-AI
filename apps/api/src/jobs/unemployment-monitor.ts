// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

/**
 * 失业待遇后台定时巡检（2026-12-28）。
 *
 * 每 15 分钟复用“一键巡检”总控（只读）检查一次：
 *   - 个人登录态是否有效
 *   - 失业保险金官方资格是否变为可办理
 *   - 官方失业待遇发放笔数是否新增
 * 只记录内存快照与变更事件，绝不自动提交任何业务申请。
 * `ENABLE_UNEMPLOYMENT_MONITOR=false` 可禁用。
 */
import cron, { type ScheduledTask } from 'node-cron'

import {
  runHrssUnemploymentMonitorOnce,
} from '../services/official-channel/hrss-unemployment-automation.js'
import { logger } from '../utils/logger.js'
import { stopScheduledTask } from './scheduled-task-control'

let task: ScheduledTask | null = null
let running = false

async function runUnemploymentMonitorJob(): Promise<void> {
  if (running) return
  running = true
  try {
    const snapshot = await runHrssUnemploymentMonitorOnce()
    const status = snapshot.lastStatus
    if (!status) return
    const latestEvent = snapshot.events[0]
    if (latestEvent?.at === snapshot.lastRunAt) {
      logger.info('[unemployment-monitor] 失业待遇巡检发现变更', {
        type: latestEvent.type,
        message: latestEvent.message,
        nextAction: status.nextAction,
      })
    } else {
      logger.info('[unemployment-monitor] 失业待遇巡检完成', {
        nextAction: status.nextAction,
        sessionOk: status.sessionOk,
        totalPayments: status.records.totalPayments,
      })
    }
  } catch (error) {
    logger.warn('[unemployment-monitor] 失业待遇巡检失败', { err: (error as Error).message })
  } finally {
    running = false
  }
}

export function startUnemploymentMonitorScheduler(): void {
  if (String(process.env.ENABLE_UNEMPLOYMENT_MONITOR || '').toLowerCase() === 'false') {
    logger.info('[unemployment-monitor] 失业待遇后台巡检已按环境变量禁用')
    return
  }
  if (task) return
  task = cron.schedule('*/15 * * * *', () => {
    void runUnemploymentMonitorJob()
  })
  logger.info('[unemployment-monitor] 失业待遇后台巡检已启动（每 15 分钟只读巡检一次）')
  setTimeout(() => {
    void runUnemploymentMonitorJob()
  }, 45_000).unref?.()
}

export function stopUnemploymentMonitorScheduler(): void {
  task = stopScheduledTask(task)
}