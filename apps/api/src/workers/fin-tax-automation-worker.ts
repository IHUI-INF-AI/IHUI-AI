// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 报税自动化守护(2026-12-08 立)。
 *
 * 只做两件确定性的事,把"人记得做"变成"系统按时备好":
 *   1) 给所有在服务客户补齐未来 3 个月的申报日历(依赖税种核定,没核定就不生成);
 *   2) 对 7 天内到期、尚未编表的任务,先按账套取数,再生成一张草稿申报表。
 *
 * 边界:不自动提交、不自动缴款。草稿仍需人工复核;提交必须实名/CA,这是法规边界,
 * 不是代码缺口。
 */
import type { FastifyBaseLogger } from 'fastify'
import { and, asc, eq, gte, inArray, lte } from 'drizzle-orm'

import { db } from '../db/index.js'
import { finFilingTask } from '@ihui/database'
import { AppError } from '../errors/AppError.js'
import {
  deriveFilingTask,
  markZeroFiling,
} from '../services/fin-accounting/filing-derive-service.js'
import { generateReturn, listReturns } from '../services/fin-accounting/filing-return-service.js'
import { listClients, listLedgers } from '../services/fin-accounting/ledger-service.js'
import { ensureFilingCalendar } from '../services/fin-accounting/tax-service.js'

let timer: NodeJS.Timeout | null = null
let running = false

function ymd(date: Date): string {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

function monthOf(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`
}

function addMonths(date: Date, months: number): Date {
  const next = new Date(date.getFullYear(), date.getMonth() + months, 1)
  return next
}

/** 到期任务按税种依赖排序:附加税要用同期间增值税的税额,所以 VAT 必须先算。 */
const TAX_PRIORITY: Record<string, number> = { VAT: 0, IIT: 1, CIT: 2, STAMP: 3, SURTAX: 4 }

export async function runFinTaxAutomationOnce(log: FastifyBaseLogger): Promise<{
  calendars: number
  derived: number
  drafted: number
  skipped: number
}> {
  const now = new Date()
  const fromMonth = monthOf(now)
  const toMonth = monthOf(addMonths(now, 2))
  const today = ymd(now)
  const in7Days = ymd(new Date(now.getFullYear(), now.getMonth(), now.getDate() + 7))

  let calendars = 0
  let page = 1
  while (true) {
    const clients = await listClients({ status: 'active', page, limit: 100 })
    for (const client of clients.list) {
      const ledgers = await listLedgers(client.id)
      const ledgerId = ledgers.find((l) => l.status === 'active')?.id
      try {
        const result = await ensureFilingCalendar(
          client.id,
          { fromMonth, toMonth },
          ledgerId ? { ledgerId } : undefined,
        )
        if (result.created > 0 || result.updated > 0) calendars += 1
      } catch (err) {
        log.warn({ err, clientId: client.id }, 'fin tax: 申报日历补齐失败,跳过该客户')
      }
    }
    if (page * clients.limit >= clients.total || clients.list.length === 0) break
    page += 1
  }

  const tasks = await db
    .select()
    .from(finFilingTask)
    .where(
      and(
        gte(finFilingTask.dueDate, today),
        lte(finFilingTask.dueDate, in7Days),
        inArray(finFilingTask.status, ['pending', 'computed', 'drafted']),
      ),
    )
    .orderBy(asc(finFilingTask.dueDate))

  const ordered = [...tasks].sort(
    (a, b) => (TAX_PRIORITY[a.taxType] ?? 9) - (TAX_PRIORITY[b.taxType] ?? 9),
  )

  let derived = 0
  let drafted = 0
  let skipped = 0

  for (const task of ordered) {
    try {
      // 草稿每轮允许按最新账/票重算,避免申报窗口内又进来票据时表停在旧数;
      // 已提交复核/已通过/已报送的表一律不动,防止改掉已报出的数。
      const existing = await listReturns({ taskId: task.id, limit: 1 })
      const first = existing.list[0]
      if (first && first.status !== 'draft' && first.status !== 'rejected') {
        skipped += 1
        continue
      }
      // 账套/发票双零时先走零申报核验，避免空账套直接推出一张看似真实的 0 表。
      // 有发生额或发票时 markZeroFiling 会抛 FIN_ZERO_NOT_ELIGIBLE，再回落到正常取数。
      if (task.taxType !== 'IIT') {
        try {
          await markZeroFiling(task.id, null)
          await generateReturn({ taskId: task.id })
          drafted += 1
          continue
        } catch (err) {
          if (!(err instanceof AppError) || err.errorCode !== 'FIN_ZERO_NOT_ELIGIBLE') {
            skipped += 1
            log.warn(
              { err, taskId: task.id, taxType: task.taxType, period: task.period },
              'fin tax: 零申报核验不通过，任务跳过',
            )
            continue
          }
        }
      }
      await deriveFilingTask(task.id, null)
      derived += 1
      await generateReturn({ taskId: task.id })
      const taskRows = await db
        .select({ status: finFilingTask.status })
        .from(finFilingTask)
        .where(eq(finFilingTask.id, task.id))
        .limit(1)
      const taskNow = taskRows[0]
      if (taskNow && taskNow.status !== 'drafted') {
        // 只有状态确实还不是 drafted 才写回并推进 updatedAt。
        const changed = { status: 'drafted' }
        await db
          .update(finFilingTask)
          .set({ ...changed, updatedAt: new Date() })
          .where(eq(finFilingTask.id, task.id))
      }
      drafted += 1
    } catch (err) {
      skipped += 1
      log.warn(
        { err, taskId: task.id, taxType: task.taxType, period: task.period },
        'fin tax: 任务自动取数/编表跳过(需人工处理)',
      )
    }
  }

  log.info(
    { fromMonth, toMonth, calendars, tasks: ordered.length, derived, drafted, skipped },
    'fin tax: 报税自动化一轮完成',
  )
  return { calendars, derived, drafted, skipped }
}

/** 启动报税自动化守护;FIN_TAX_AUTOMATION=0 可关。 */
export function startFinTaxAutomationWorker(log: FastifyBaseLogger): boolean {
  if (process.env.FIN_TAX_AUTOMATION === '0') return false
  if (timer) return true
  const intervalMs = Math.max(
    60_000,
    Number(process.env.FIN_TAX_AUTOMATION_INTERVAL_MS ?? 6 * 3600_000),
  )
  const run = () => {
    if (running) return
    running = true
    void runFinTaxAutomationOnce(log)
      .catch((err: unknown) => log.error({ err }, 'fin tax: 自动化轮询异常'))
      .finally(() => {
        running = false
      })
  }
  run()
  timer = setInterval(run, intervalMs)
  timer.unref?.()
  log.info({ intervalMs }, 'fin tax: 报税自动化守护已启动')
  return true
}

export function stopFinTaxAutomationWorker(): void {
  if (timer) {
    clearInterval(timer)
    timer = null
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
