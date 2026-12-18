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
 * - 只有真正拿到税局 200 且页面带登录标志，才算 `last_ok_at` 前进一次；
 * - 被前置 WAF 拦（412/403）时探针只按本地新鲜度近似判断，`confirmed=false`，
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
import { importFromBuiltinBrowser, importFromDesktopSnapshot } from '../services/tax-session-browser.js'

let task: ScheduledTask | null = null
let running = false

/** 扫一轮到期会话。导出供脚本/单测直接调。 */
export async function runTaxSessionKeepaliveOnce(): Promise<{
  probed: number
  healthy: number
  captured: boolean
}> {
  if (running) return { probed: 0, healthy: 0, captured: false }
  running = true
  try {
    const now = new Date()

    // 第一优先：读桌面端隐藏保活窗口回写的本地快照（含 Cookie + 页面 localStorage）。
    // 生产 API 与桌面端同机，服务进程无需等桌面主窗口登录智汇AI 拿 auth_token；
    // 桌面端每 8 分钟续期并写盘一次，这里只在新快照到来时更新号池。
    try {
      const imported = await importFromDesktopSnapshot()
      if (imported.ok) {
        logger.info('[tax-session] 已从桌面端本地会话快照同步号池', {
          cookieCount: imported.cookieCount,
          source: imported.source,
        })
        return { probed: 1, healthy: 1, captured: true }
      }
      if (imported.changed === false && imported.reason === '桌面端会话快照尚未更新') {
        // 快照没有新内容：不重复写库，落到下面的探针/补拉逻辑。
      } else if (imported.reason && imported.reason !== '桌面端本地税局会话快照不存在或不可读') {
        logger.warn('[tax-session] 桌面端本地会话快照同步跳过', { reason: imported.reason })
      }
    } catch (error) {
      logger.warn('[tax-session] 读取桌面端本地会话快照异常', { err: (error as Error).message })
    }

    // 第二优先：直接从桌面端内置浏览器搬会话。这条路不起任何浏览器、不弹任何窗口，
    // 只是读一次它的 Cookie 库，几秒钟的事 —— 李总日常就在那个浏览器里办税，
    // 会话本来就躺在那儿，没必要再让他登第二次。
    try {
      const imported = await importFromBuiltinBrowser()
      if (imported.ok) {
        logger.info('[tax-session] 已从桌面端内置浏览器同步会话', {
          cookieCount: imported.cookieCount,
          source: imported.source,
        })
        return { probed: 1, healthy: 1, captured: true }
      }
    } catch (error) {
      logger.warn('[tax-session] 读取内置浏览器会话异常', { err: (error as Error).message })
    }

    // 说明：这里不再有任何「自起浏览器」的分支。机主铁律禁止新开 Chrome/测试窗口、
    // 禁止自起 Chromium 跑自动化，所以保活只剩两条合法路径：读内置浏览器 Cookie 库
    // （上面那条）与 HTTP 探针（下面这条）。前者拿不到更新就退回后者，绝不另起浏览器。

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
