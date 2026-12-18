// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 税局会话保活定时任务（2026-12-15）。
 *
 * 立因：`tax_session_vault` 里托管的会话不会自己续命 —— 没有调度，它只是一张静态表，
 * 用户下次要办税时才发现「早就过期了」。本任务按 `next_probe_at` 到期轮询，把
 * `session_state / last_probe_at / last_ok_at / consecutive_failures` 持续刷新，
 * 让「还能不能用」这件事在后台一直有答案，而不是等用户撞上去。
 *
 * 判定口径（重要，别把健康写成假的）：
 * - 保活完全在服务端完成：只用号池 `tax_session_vault` 里托管的凭据直连税局业务接口，
 *   不再读取任何本机桌面端快照 / 本机浏览器 Cookie 库 —— 在线服务不依赖某台电脑常驻；
 * - 每轮优先调已登录税种核定接口（initView）：成功返回真实核定列表 = 税局侧接受本次调用，
 *   并触发服务端滑动续期；税局响应若带 Set-Cookie 轮换新票，探针会合并写回号池；
 * - 被前置 WAF 拦（412/403）且业务接口也没确认时，按本地新鲜度近似判断，`confirmed=false`，
 *   这种结论不回写 `last_ok_at`（见 services/tax-session-vault.ts 的注释），
 *   因此「会话已超 6 小时未被真实确认」会如实翻成 `reauth_required`，而不是无限续命。
 *
 * 调度：每 10 分钟扫一次到期行。`ENABLE_TAX_SESSION_KEEPALIVE=false` 可禁用。
 * 多实例：蓝绿两色都会挂这个 cron，靠行级 `next_probe_at` 的写入天然错峰；
 * 单轮内用进程内 single-flight 防重入，避免一次扫描把自己叠起来。
 */

import cron, { type ScheduledTask } from 'node-cron'
import { isNull, lte, or } from 'drizzle-orm'

import { db } from '../db/index.js'
import { logger } from '../utils/logger.js'
import { taxSessionVault } from '../services/tax-session-tables.js'
import { probeTaxSession } from '../services/tax-session-vault.js'

let task: ScheduledTask | null = null
let running = false

/**
 * 扫一轮到期会话（纯服务端号池保活）。
 *
 * 刻意不再从本机桌面端快照或本机内置浏览器导入会话：在线API服务必须能独立于任何一台
 * 本地电脑完成税局会话探活与续期。桌面端只是向号池写入首次登录快照 / 使用会话的客户端，
 * 不是服务端保活的前置条件。
 */
export async function runTaxSessionKeepaliveOnce(): Promise<{
  probed: number
  healthy: number
  captured: boolean
}> {
  if (running) return { probed: 0, healthy: 0, captured: false }
  running = true
  try {
    const now = new Date()
    const due = await db
      .select({ accountKey: taxSessionVault.accountKey })
      .from(taxSessionVault)
      .where(
        or(isNull(taxSessionVault.nextProbeAt), lte(taxSessionVault.nextProbeAt, now)),
      )
      .limit(20)

    let healthy = 0
    for (const row of due) {
      try {
        const result = await probeTaxSession(row.accountKey)
        if (result.ok) healthy += 1
        if (!result.ok) {
          logger.warn('[tax-session] 保活探针判定会话不可用', {
            accountKey: row.accountKey,
            state: result.state,
            reason: result.reason,
          })
        }
      } catch (error) {
        logger.warn('[tax-session] 保活探针异常', {
          accountKey: row.accountKey,
          err: (error as Error).message,
        })
      }
    }
    return { probed: due.length, healthy, captured: false }
  } finally {
    running = false
  }
}

export function startTaxSessionKeepaliveScheduler(): void {
  if (String(process.env.ENABLE_TAX_SESSION_KEEPALIVE || '').toLowerCase() === 'false') {
    logger.info('[tax-session] 保活调度已按环境变量禁用')
    return
  }
  if (task) return
  // 每 10 分钟：会话有效期是小时级，扫太勤只会给税局添无谓请求。
  task = cron.schedule('*/10 * * * *', () => {
    void runTaxSessionKeepaliveOnce().catch((error: unknown) => {
      logger.warn('[tax-session] 保活调度轮次失败', { err: (error as Error).message })
    })
  })
  logger.info('[tax-session] 保活调度已启动（每 10 分钟）')
  // 启动后 90 秒先跑一轮，避免刚重启就进入「等下一个整 10 分钟」的空窗。
  // 这里也把异常打出来：吞掉的话，调度看着"已启动"、库却一直不动，等于假活。
  setTimeout(() => {
    void runTaxSessionKeepaliveOnce().catch((error: unknown) => {
      logger.warn('[tax-session] 保活首轮失败', { err: (error as Error).message })
    })
  }, 90_000).unref?.()
}

export function stopTaxSessionKeepaliveScheduler(): void {
  if (task) {
    task.stop()
    task = null
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
