// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 报税自动化服务(2026-12-24 从 fin-tax-automation-worker 抽出,守护与按需接口共用同一实现)。
 *
 * 只做确定性的事,把"人记得做"变成"系统按时备好":
 *   1) 给在服务客户补齐未来 3 个月的申报日历(依赖税种核定,没核定就不生成);
 *   2) 对窗口内到期、尚未编表的任务,先核零申报,再按账套/发票取数,生成草稿申报表;
 *   3) 对近 180 天内已算出正税额、已绑账套但缺计提/增值税结转草稿凭证的任务,幂等补制对应草稿凭证;
 *   4) 对近 180 天内已受理且已足额缴款、已绑账套但缺缴税凭证的任务,幂等补制缴税草稿凭证,
 *      已归档的完税凭证同步挂为凭证附件(只制草稿,不过账、不导入账)。
 *
 * 边界:不自动提交申报、不自动缴款。草稿仍需人工复核;提交必须实名/CA,这是法规边界。
 */
import {
  and,
  asc,
  eq,
  gte,
  inArray,
  isNotNull,
  isNull,
  lte,
  notExists,
  sql,
  type SQL,
} from 'drizzle-orm'
import type { FastifyBaseLogger } from 'fastify'

import { finClient, finFilingTask, finVoucher } from '@ihui/database'
import { db } from '../../db/index.js'
import { AppError } from '../../errors/AppError.js'
import { ymd } from '../../utils/ymd.js'
import {
  deriveFilingTask,
  markZeroFiling,
  supportsDeterministicFilingDerivation,
} from './filing-derive-service.js'
import { generateReturn, listReturns } from './filing-return-service.js'
import { getClient, listClients, listLedgers } from './ledger-service.js'
import { ensureFilingCalendar } from './tax-service.js'
import {
  TAX_ACCRUAL_SUPPORTED_TYPES,
  TAX_VAT_TRANSFER_SUPPORTED_TYPES,
  TAX_VOUCHER_ELIGIBLE_STATUSES,
  autoVoucherForFilingTaskAccrual,
  autoVoucherForFilingTaskPayment,
  autoVoucherForFilingTaskVatTransfer,
  canAutoAccrueTaxType,
  canAutoTransferVatTaxType,
  isTaxVoucherEligibleStatus,
  taxAccrualSourceRef,
  taxVatTransferSourceRef,
} from './tax-accrual-voucher.js'

export type FinTaxAutomationLog = Pick<FastifyBaseLogger, 'info' | 'warn'>

export interface FinTaxAutomationOptions {
  /** 只处理指定客户;不传则处理全部有权限的客户 */
  clientId?: string | undefined
  /** 归属过滤:普通用户传本人 ID,管理员不传即全量 */
  ownerUserId?: string | null | undefined
  /** 到期窗口天数(含今天),默认 7 天,限制 1-30 天 */
  withinDays?: number | undefined
}

export type FinTaxAutomationAction = 'zero_filed' | 'derived' | 'manual_drafted' | 'skipped'

export type FinTaxAutomationDerivationPath = 'auto' | 'manual_ready' | 'manual_required'

/** 纯函数:决定某申报任务走自动取数、按已录入金额直接编表,还是先等手工录入金额 */
export function resolveAutomationDerivationPath(task: {
  taxType: string
  taxableBase: string | null
  taxAmount: string | null
}): FinTaxAutomationDerivationPath {
  if (supportsDeterministicFilingDerivation(task.taxType)) return 'auto'
  const hasText = (value: string | null) => value !== null && value.trim() !== ''
  return hasText(task.taxableBase) && hasText(task.taxAmount) ? 'manual_ready' : 'manual_required'
}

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

export interface FinTaxAutomationPostFilingSummary {
  /** 本轮扫描到的候选任务数(已受理、已足额缴款、已绑账套、缺缴税凭证、近 180 天内) */
  candidates: number
  voucherCreated: number
  voucherReused: number
  certificateAttached: number
  skipped: number
}

export interface FinTaxAutomationAccrualBackfillSummary {
  /** 已算出正税额、已绑账套且缺失计提/结转凭证的候选任务数 */
  candidates: number
  accrualCandidates: number
  accrualCreated: number
  accrualReused: number
  accrualSkipped: number
  vatTransferCandidates: number
  vatTransferCreated: number
  vatTransferReused: number
  vatTransferSkipped: number
}

export type AccrualBackfillKind = 'accrual' | 'vat_transfer'

export interface AccrualBackfillTaskLike {
  id: string
  ledgerId?: string | null
  taxType: string
  status: string
  taxAmount?: string | number | null
}

export interface AccrualBackfillPlanItem {
  taskId: string
  ledgerId: string
  kind: AccrualBackfillKind
  sourceRef: string
  alreadyBooked: boolean
}

/** 纯函数:判断一条申报任务缺哪类自动凭证(计提 / 增值税结转);无需补制返回 null。 */
export function accrualBackfillKindOf(
  task: Pick<AccrualBackfillTaskLike, 'ledgerId' | 'taxType' | 'status' | 'taxAmount'>,
): AccrualBackfillKind | null {
  if (!task.ledgerId) return null
  if (!isTaxVoucherEligibleStatus(task.status)) return null
  const raw = typeof task.taxAmount === 'number' ? task.taxAmount : Number(task.taxAmount ?? '')
  if (!Number.isFinite(raw) || raw <= 0) return null
  if (canAutoAccrueTaxType(task.taxType)) return 'accrual'
  if (canAutoTransferVatTaxType(task.taxType)) return 'vat_transfer'
  return null
}

/** 纯函数:结合已有凭证 sourceRef 生成补制计划(已有同任务凭证标记 alreadyBooked,不重复制单)。 */
export function planAccrualBackfill(
  tasks: AccrualBackfillTaskLike[],
  existingSourceRefs: Iterable<string> = [],
): AccrualBackfillPlanItem[] {
  const booked = new Set(existingSourceRefs)
  const items: AccrualBackfillPlanItem[] = []
  for (const task of tasks) {
    const kind = accrualBackfillKindOf(task)
    if (!kind || !task.ledgerId) continue
    const sourceRef =
      kind === 'accrual' ? taxAccrualSourceRef(task.id) : taxVatTransferSourceRef(task.id)
    items.push({
      taskId: task.id,
      ledgerId: task.ledgerId,
      kind,
      sourceRef,
      alreadyBooked: booked.has(sourceRef),
    })
  }
  return items
}

export interface FinTaxAutomationSummary {
  fromMonth: string
  toMonth: string
  today: string
  horizonDate: string
  calendars: number
  tasks: number
  derived: number
  manualDrafted: number
  drafted: number
  skipped: number
  autoCheckFailed: number
  postFiling: FinTaxAutomationPostFilingSummary
  accrualBackfill: FinTaxAutomationAccrualBackfillSummary
  outcomes: FinTaxAutomationOutcome[]
}

/** 缴税凭证日期:优先官方缴款回执时间,其次任务最后更新时间,最后取当天。 */
export function resolvePaidDateOf(task: {
  receiptPayload?: unknown
  updatedAt?: Date | string | null
}): string {
  const payload = task.receiptPayload
  if (payload && typeof payload === 'object' && !Array.isArray(payload)) {
    const payment = (payload as Record<string, unknown>)['officialPayment']
    if (payment && typeof payment === 'object' && !Array.isArray(payment)) {
      const at = (payment as Record<string, unknown>)['at']
      if (typeof at === 'string' && at.length >= 10) {
        const date = new Date(at)
        if (!Number.isNaN(date.getTime())) return ymd(date)
      }
    }
  }
  if (task.updatedAt) {
    const date = task.updatedAt instanceof Date ? task.updatedAt : new Date(task.updatedAt)
    if (!Number.isNaN(date.getTime())) return ymd(date)
  }
  return ymd(new Date())
}

export function autoCheckBriefOf(
  payload: Record<string, unknown> | null,
): FinTaxAutoCheckBrief | null {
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
  let manualDrafted = 0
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
      const derivationPath = resolveAutomationDerivationPath(task)
      if (derivationPath === 'manual_required') {
        skipped += 1
        outcomes.push({
          ...base,
          action: 'skipped',
          errorCode: 'FIN_MANUAL_AMOUNT_REQUIRED',
          message: '该税种无确定性取数器，需先在申报任务中手工录入计税依据与应纳税额',
        })
        continue
      }
      if (derivationPath === 'manual_ready') {
        const ret = await generateReturn({ taskId: task.id })
        const autoCheck = autoCheckBriefOf(ret.payload)
        if (autoCheck && !autoCheck.ok) autoCheckFailed += 1
        manualDrafted += 1
        drafted += 1
        outcomes.push({
          ...base,
          action: 'manual_drafted',
          returnId: ret.id,
          ...(autoCheck ? { autoCheck } : {}),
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

  // 已受理并足额缴款、已绑账套但缺缴税凭证的任务:幂等补制缴税草稿凭证(不过账),
  // 若完税凭证已归档,由 autoVoucherForFilingTaskPayment 同步挂到缴税凭证附件。
  const postFilingFloor = ymd(new Date(now.getFullYear(), now.getMonth(), now.getDate() - 180))

  // 已算出正税额、已绑账套但缺计提/增值税结转草稿凭证的任务:幂等补制(只制草稿,不过账)。
  const accrualWhere: SQL[] = [
    inArray(finFilingTask.status, [...TAX_VOUCHER_ELIGIBLE_STATUSES]),
    isNotNull(finFilingTask.ledgerId),
    gte(finFilingTask.dueDate, postFilingFloor),
    lte(finFilingTask.dueDate, horizonDate),
    sql`coalesce(${finFilingTask.taxAmount}, 0) > 0`,
    inArray(finFilingTask.taxType, [
      ...TAX_ACCRUAL_SUPPORTED_TYPES,
      ...TAX_VAT_TRANSFER_SUPPORTED_TYPES,
    ]),
  ]
  if (scopedClientId) {
    accrualWhere.push(eq(finFilingTask.clientId, scopedClientId))
  } else if (ownerUserId) {
    accrualWhere.push(
      inArray(
        finFilingTask.clientId,
        db
          .select({ id: finClient.id })
          .from(finClient)
          .where(and(eq(finClient.createdBy, ownerUserId), isNull(finClient.deletedAt))),
      ),
    )
  }
  const accrualTasks = await db
    .select({
      id: finFilingTask.id,
      ledgerId: finFilingTask.ledgerId,
      taxType: finFilingTask.taxType,
      status: finFilingTask.status,
      taxAmount: finFilingTask.taxAmount,
    })
    .from(finFilingTask)
    .where(and(...accrualWhere))
    .orderBy(asc(finFilingTask.dueDate), asc(finFilingTask.createdAt))
    .limit(50)
  const accrualSourceRefs = accrualTasks.flatMap((task) => {
    const kind = accrualBackfillKindOf(task)
    if (!kind) return []
    return [kind === 'accrual' ? taxAccrualSourceRef(task.id) : taxVatTransferSourceRef(task.id)]
  })
  const bookedRows = accrualSourceRefs.length
    ? await db
        .select({ sourceRef: finVoucher.sourceRef })
        .from(finVoucher)
        .where(
          and(
            inArray(finVoucher.sourceRef, accrualSourceRefs),
            isNull(finVoucher.deletedAt),
          ),
        )
    : []
  const accrualPlan = planAccrualBackfill(
    accrualTasks,
    bookedRows.map((row) => row.sourceRef).filter((ref): ref is string => Boolean(ref)),
  )
  const accrualBackfill: FinTaxAutomationAccrualBackfillSummary = {
    candidates: accrualPlan.length,
    accrualCandidates: 0,
    accrualCreated: 0,
    accrualReused: 0,
    accrualSkipped: 0,
    vatTransferCandidates: 0,
    vatTransferCreated: 0,
    vatTransferReused: 0,
    vatTransferSkipped: 0,
  }
  for (const item of accrualPlan) {
    const isAccrual = item.kind === 'accrual'
    if (isAccrual) accrualBackfill.accrualCandidates += 1
    else accrualBackfill.vatTransferCandidates += 1
    if (item.alreadyBooked) {
      if (isAccrual) accrualBackfill.accrualReused += 1
      else accrualBackfill.vatTransferReused += 1
      continue
    }
    try {
      const result = isAccrual
        ? await autoVoucherForFilingTaskAccrual(item.ledgerId, item.taskId, ownerUserId ?? null)
        : await autoVoucherForFilingTaskVatTransfer(
            item.ledgerId,
            item.taskId,
            ownerUserId ?? null,
          )
      if (result.created) {
        if (isAccrual) accrualBackfill.accrualCreated += 1
        else accrualBackfill.vatTransferCreated += 1
      } else if (isAccrual) {
        accrualBackfill.accrualReused += 1
      } else {
        accrualBackfill.vatTransferReused += 1
      }
    } catch (err) {
      if (isAccrual) accrualBackfill.accrualSkipped += 1
      else accrualBackfill.vatTransferSkipped += 1
      log?.warn(
        { err, taskId: item.taskId, kind: item.kind },
        'fin tax: 申报任务自动补制计提/结转凭证跳过(可能账套期间已结账或任务尚不满足条件)',
      )
    }
  }

  const postFilingWhere: SQL[] = [
    eq(finFilingTask.status, 'accepted'),
    isNotNull(finFilingTask.ledgerId),
    gte(finFilingTask.dueDate, postFilingFloor),
    lte(finFilingTask.dueDate, horizonDate),
    sql`coalesce(${finFilingTask.taxAmount}, 0) > 0`,
    sql`coalesce(${finFilingTask.paidAmount}, 0) = coalesce(${finFilingTask.taxAmount}, 0)`,
    notExists(
      db
        .select({ id: finVoucher.id })
        .from(finVoucher)
        .where(
          and(
            sql`${finVoucher.sourceRef} = 'tax-payment:' || ${finFilingTask.id}`,
            isNull(finVoucher.deletedAt),
          ),
        ),
    ),
  ]
  if (scopedClientId) {
    postFilingWhere.push(eq(finFilingTask.clientId, scopedClientId))
  } else if (ownerUserId) {
    postFilingWhere.push(
      inArray(
        finFilingTask.clientId,
        db
          .select({ id: finClient.id })
          .from(finClient)
          .where(and(eq(finClient.createdBy, ownerUserId), isNull(finClient.deletedAt))),
      ),
    )
  }
  const postFilingTasks = await db
    .select({
      id: finFilingTask.id,
      ledgerId: finFilingTask.ledgerId,
      receiptPayload: finFilingTask.receiptPayload,
      updatedAt: finFilingTask.updatedAt,
    })
    .from(finFilingTask)
    .where(and(...postFilingWhere))
    .orderBy(asc(finFilingTask.dueDate), asc(finFilingTask.createdAt))
    .limit(50)
  const postFiling: FinTaxAutomationPostFilingSummary = {
    candidates: postFilingTasks.length,
    voucherCreated: 0,
    voucherReused: 0,
    certificateAttached: 0,
    skipped: 0,
  }
  for (const task of postFilingTasks) {
    if (!task.ledgerId) continue
    try {
      const result = await autoVoucherForFilingTaskPayment(
        task.ledgerId,
        task.id,
        ownerUserId ?? null,
        resolvePaidDateOf(task),
      )
      if (result.created) postFiling.voucherCreated += 1
      else postFiling.voucherReused += 1
      if (result.certificateAttachment && !result.certificateAttachment.alreadyAttached) {
        postFiling.certificateAttached += 1
      }
      if (result.certificateAttachmentWarning) {
        log?.warn(
          { taskId: task.id, warning: result.certificateAttachmentWarning },
          'fin tax: 缴税凭证补制成功但完税凭证附件挂接失败',
        )
      }
    } catch (err) {
      postFiling.skipped += 1
      log?.warn(
        { err, taskId: task.id },
        'fin tax: 已缴款任务补制缴税凭证跳过(可能账套期间已结账或任务不支持)',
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
    manualDrafted,
    drafted,
    skipped,
    autoCheckFailed,
    postFiling,
    accrualBackfill,
    outcomes,
  }
  log?.info({ ...summary, outcomes: undefined }, 'fin tax: 报税自动化一轮完成')
  return summary
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
