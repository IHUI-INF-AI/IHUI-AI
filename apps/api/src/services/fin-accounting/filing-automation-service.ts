// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 报税自动化服务(2026-12-24 从 fin-tax-automation-worker 抽出,守护与按需接口共用同一实现)。
 *
 * 只做确定性的事,把"人记得做"变成"系统按时备好":
 *   1) 给在服务客户补齐未来 3 个月的申报日历(依赖税种核定,没核定就不生成);
 *   2) 对窗口内到期、尚未编表的任务,先核零申报,再按账套/发票取数,生成草稿申报表。
 *
 * 边界:不自动提交、不自动缴款。草稿仍需人工复核;提交必须实名/CA,这是法规边界。
 */
import { and, asc, eq, gte, inArray, isNull, lte, type SQL } from 'drizzle-orm'
import type { FastifyBaseLogger } from 'fastify'

import { finClient, finFilingTask } from '@ihui/database'
import { db } from '../../db/index.js'
import { AppError } from '../../errors/AppError.js'
import { ymd } from '../../utils/ymd.js'
import { deriveFilingTask, markZeroFiling } from './filing-derive-service.js'
import { generateReturn, listReturns } from './filing-return-service.js'
import { getClient, listClients, listLedgers } from './ledger-service.js'
import { ensureFilingCalendar } from './tax-service.js'

export type FinTaxAutomationLog = Pick<FastifyBaseLogger, 'info' | 'warn'>

export interface FinTaxAutomationOptions {
  /** 只处理指定客户;不传则处理全部有权限的客户 */
  clientId?: string | undefined
  /** 归属过滤:普通用户传本人 ID,管理员不传即全量 */
  ownerUserId?: string | null | undefined
  /** 到期窗口天数(含今天),默认 7 天,限制 1-30 天 */
  withinDays?: number | undefined
}

export type FinTaxAutomationAction = 'zero_filed' | 'derived' | 'skipped'

export interface FinTaxAutoCheckBrief {
  ok: boolean
  errorCount: number
  warningCount: number
}

export interface FinTaxAutomationOutcome {
  taskId: string
  clientId: string
  taxType: string
  period: string
  dueDate: string
  action: FinTaxAutomationAction
  returnId?: string
  autoCheck?: FinTaxAutoCheckBrief
  errorCode?: string
  message?: string
}

export interface FinTaxAutomationSummary {
  fromMonth: string
  toMonth: string
  today: string
  horizonDate: string
  calendars: number
  tasks: number
  derived: number
  drafted: number
  skipped: number
  autoCheckFailed: number
  outcomes: FinTaxAutomationOutcome[]
}

export function autoCheckBriefOf(payload: Record<string, unknown> | null): FinTaxAutoCheckBrief | null {
  const raw = payload?.['autoCheck']
  if (!raw || typeof raw !== 'object') return null
  const r = raw as Record<string, unknown>
  if (typeof r['ok'] !== 'boolean') return null
  const errorCount = typeof r['errorCount'] === 'number' ? r['errorCount'] : 0
  const warningCount = typeof r['warningCount'] === 'number' ? r['warningCount'] : 0
  return { ok: r['ok'], errorCount, warningCount }
}

export function monthOf(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`
}

export function addMonths(date: Date, months: number): Date {
  return new Date(date.getFullYear(), date.getMonth() + months, 1)
}

/** 到期任务按税种依赖排序:附加税要用同期间增值税的税额,所以 VAT 必须先算。 */
export const TAX_PRIORITY: Record<string, number> = {
  VAT: 0,
  IIT: 1,
  CIT: 2,
  STAMP: 3,
  SURTAX: 4,
}

export function clampWithinDays(withinDays: number | undefined): number {
  const raw = withinDays === undefined || !Number.isFinite(withinDays) ? 7 : Math.trunc(withinDays)
  return Math.min(30, Math.max(1, raw))
}

export function automationWindow(now: Date, withinDays: number | undefined = 7) {
  const days = clampWithinDays(withinDays)
  return {
    fromMonth: monthOf(now),
    toMonth: monthOf(addMonths(now, 2)),
    today: ymd(now),
    horizonDate: ymd(new Date(now.getFullYear(), now.getMonth(), now.getDate() + days)),
    withinDays: days,
  }
}

export function sortFilingTasksForAutomation<T extends { taxType: string }>(tasks: T[]): T[] {
  return [...tasks].sort((a, b) => (TAX_PRIORITY[a.taxType] ?? 9) - (TAX_PRIORITY[b.taxType] ?? 9))
}

/**
 * 跑一轮报税自动化。
 * 守护每 6 小时无参调用(全量客户);按需接口可传 clientId/ownerUserId/withinDays。
 */
export async function runFinTaxAutomationOnce(
  log?: FinTaxAutomationLog,
  options: FinTaxAutomationOptions = {},
): Promise<FinTaxAutomationSummary> {
  const now = new Date()
  const { fromMonth, toMonth, today, horizonDate } = automationWindow(now, options.withinDays)
  const ownerUserId = options.ownerUserId ?? undefined
  const scopedClientId = options.clientId

  const clients: Array<{ id: string }> = []
  if (scopedClientId) {
    const client = await getClient(scopedClientId)
    if (ownerUserId && client.createdBy !== ownerUserId) {
      throw new AppError('无权访问该数据', 403, 'FIN_SCOPE_FORBIDDEN')
    }
    if (client.status === 'active') clients.push(client)
  } else {
    let page = 1
    while (true) {
      const pageResult = await listClients({ status: 'active', page, limit: 100, ownerUserId })
      clients.push(...pageResult.list)
      if (page * pageResult.limit >= pageResult.total || pageResult.list.length === 0) break
      page += 1
    }
  }

  let calendars = 0
  for (const client of clients) {
    const ledgers = await listLedgers(client.id, ownerUserId)
    const ledgerId = ledgers.find((l) => l.status === 'active')?.id
    try {
      const result = await ensureFilingCalendar(
        client.id,
        { fromMonth, toMonth },
        ledgerId ? { ledgerId } : undefined,
      )
      if (result.created > 0 || result.updated > 0) calendars += 1
    } catch (err) {
      log?.warn({ err, clientId: client.id }, 'fin tax: 申报日历补齐失败,跳过该客户')
    }
  }

  const where: SQL[] = [
    gte(finFilingTask.dueDate, today),
    lte(finFilingTask.dueDate, horizonDate),
    inArray(finFilingTask.status, ['pending', 'computed', 'drafted']),
  ]
  if (scopedClientId) {
    where.push(eq(finFilingTask.clientId, scopedClientId))
  } else if (ownerUserId) {
    where.push(
      inArray(
        finFilingTask.clientId,
        db
          .select({ id: finClient.id })
          .from(finClient)
          .where(and(eq(finClient.createdBy, ownerUserId), isNull(finClient.deletedAt))),
      ),
    )
  }

  const tasks = await db
    .select()
    .from(finFilingTask)
    .where(and(...where))
    .orderBy(asc(finFilingTask.dueDate))
  const ordered = sortFilingTasksForAutomation(tasks)

  let derived = 0
  let drafted = 0
  let skipped = 0
  let autoCheckFailed = 0
  const outcomes: FinTaxAutomationOutcome[] = []

  for (const task of ordered) {
    const base = {
      taskId: task.id,
      clientId: task.clientId,
      taxType: task.taxType,
      period: task.period,
      dueDate: task.dueDate,
    }
    try {
      // 草稿每轮允许按最新账/票重算,避免申报窗口内又进来票据时表停在旧数;
      // 已提交复核/已通过/已报送的表一律不动,防止改掉已报出的数。
      const existing = await listReturns({ taskId: task.id, limit: 1 })
      const first = existing.list[0]
      if (first && first.status !== 'draft' && first.status !== 'rejected') {
        skipped += 1
        outcomes.push({
          ...base,
          action: 'skipped',
          returnId: first.id,
          message: '申报表已提交复核或已报送,不覆盖',
        })
        continue
      }
      // 账套/发票双零时先走零申报核验，避免空账套直接推出一张看似真实的 0 表。
      // 有发生额或发票时 markZeroFiling 会抛 FIN_ZERO_NOT_ELIGIBLE，再回落到正常取数。
      if (task.taxType !== 'IIT') {
        try {
          await markZeroFiling(task.id, null)
          const ret = await generateReturn({ taskId: task.id })
          const autoCheck = autoCheckBriefOf(ret.payload)
          if (autoCheck && !autoCheck.ok) autoCheckFailed += 1
          drafted += 1
          outcomes.push({
            ...base,
            action: 'zero_filed',
            returnId: ret.id,
            ...(autoCheck ? { autoCheck } : {}),
          })
          continue
        } catch (err) {
          if (!(err instanceof AppError) || err.errorCode !== 'FIN_ZERO_NOT_ELIGIBLE') {
            skipped += 1
            outcomes.push({
              ...base,
              action: 'skipped',
              ...(err instanceof AppError ? { errorCode: err.errorCode } : {}),
              message: err instanceof Error ? err.message : '零申报核验失败',
            })
            log?.warn(
              { err, taskId: task.id, taxType: task.taxType, period: task.period },
              'fin tax: 零申报核验不通过，任务跳过',
            )
            continue
          }
        }
      }
      await deriveFilingTask(task.id, null)
      derived += 1
      const ret = await generateReturn({ taskId: task.id })
      const autoCheck = autoCheckBriefOf(ret.payload)
      if (autoCheck && !autoCheck.ok) autoCheckFailed += 1
      const taskRows = await db
        .select({ status: finFilingTask.status })
        .from(finFilingTask)
        .where(eq(finFilingTask.id, task.id))
        .limit(1)
      const taskNow = taskRows[0]
      if (taskNow && taskNow.status !== 'drafted') {
        // 只有状态确实还不是 drafted 才写回并推进 updatedAt。
        await db
          .update(finFilingTask)
          .set({ status: 'drafted', updatedAt: new Date() })
          .where(eq(finFilingTask.id, task.id))
      }
      drafted += 1
      outcomes.push({
        ...base,
        action: 'derived',
        returnId: ret.id,
        ...(autoCheck ? { autoCheck } : {}),
      })
    } catch (err) {
      skipped += 1
      outcomes.push({
        ...base,
        action: 'skipped',
        ...(err instanceof AppError ? { errorCode: err.errorCode } : {}),
        message: err instanceof Error ? err.message : '自动取数/编表失败',
      })
      log?.warn(
        { err, taskId: task.id, taxType: task.taxType, period: task.period },
        'fin tax: 任务自动取数/编表跳过(需人工处理)',
      )
    }
  }

  const summary: FinTaxAutomationSummary = {
    fromMonth,
    toMonth,
    today,
    horizonDate,
    calendars,
    tasks: ordered.length,
    derived,
    drafted,
    skipped,
    autoCheckFailed,
    outcomes,
  }
  log?.info({ ...summary, outcomes: undefined }, 'fin tax: 报税自动化一轮完成')
  return summary
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
