// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 税局申报历史 ↔ 平台申报任务 对账闭环(2026-12-24 立)。
 *
 * 现状缺口:etax-sync-worker 把税局「已申报信息」落进 fin_tax_filing_history 后,
 * 平台任务(fin_filing_task)仍停在 drafted / submitted,要人一张张点成 accepted;
 * 反过来平台标了 accepted 而税局申报历史查无此单,也一直没人发现。
 *
 * 本文件做两件事:
 *   1) 纯对账:按 (taxType, period) 把平台任务与税局历史比对,分出
 *      可自动闭环 / 金额不一致 / 口径不唯一 / 税局查无 / 正常待报;
 *   2) 自动闭环:仅在金额一致(容差 1 分)时,把任务回填为 accepted,
 *      回执落 receiptPayload.etaxHistoryAutoClose,留痕可追。
 *
 * 口径:
 *   · 金额一律转整数分比较,容差复用 filing-reconcile-service 的 RECONCILE_TOLERANCE_CENTS(1 分);
 *   · 同期同税种若有多条税局记录且应纳额不唯一(如附加税拆分三费),不猜,标 ambiguous 交人工;
 *   · 只在「税局历史有记录且金额对得上」时闭环 —— 依据的是税局已申报事实,不代提交、不代缴款,
 *     金额对不上或查无记录一律不自动改状态。
 */

import { and, eq, inArray, ne, type SQL } from 'drizzle-orm'

import { db } from '../../db/index.js'
import { finClient, finFilingTask, finTaxFilingHistory } from '@ihui/database'
import { RECONCILE_TOLERANCE_CENTS } from './filing-reconcile-service.js'
import { fromCents, toCents } from './money.js'

const ACCEPTED = 'accepted'
const SUBMITTED = 'submitted'

export interface ReconcileTaskLite {
  id: string
  clientId: string
  taxType: string
  period: string
  status: string
  taxAmount: string | null
}

export interface ReconcileHistoryLite {
  id: string
  clientId: string
  externalId: string
  taxType: string
  period: string
  declaredAt: string | null
  declaredTax: string | null
  formCode?: string | null
  formName?: string | null
}

export type ReconcileVerdict =
  /** 平台已受理且税局历史有记录(金额一致) */
  | 'synced'
  /** 税局有记录、金额一致、平台未受理 → 可自动闭环 */
  | 'closeable'
  /** 税局有记录但申报额与平台应纳不一致 → 人工核对,不自动闭环 */
  | 'amount_mismatch'
  /** 同期同税种多条税局记录且应纳额不唯一 → 人工核对 */
  | 'ambiguous'
  /** 平台已标记提交/受理,但税局申报历史查无记录 */
  | 'missing_in_tax'
  /** 平台未报、税局历史也无记录 → 正常待办 */
  | 'unfiled'

export interface HistoryRef {
  externalId: string
  declaredTax: string | null
  declaredAt: string | null
  formName: string | null
  formCode: string | null
}

export interface ReconcileItem {
  taskId: string
  clientId: string
  taxType: string
  period: string
  status: string
  platformTaxAmount: string | null
  historyTaxAmount: string | null
  historyCount: number
  verdict: ReconcileVerdict
  reason: string
  matchedHistory: HistoryRef[]
}

export interface HistoryOnlyItem {
  taxType: string
  period: string
  declaredTax: string | null
  declaredAt: string | null
  forms: string[]
}

export interface FilingHistoryReconcileResult {
  items: ReconcileItem[]
  historyOnly: HistoryOnlyItem[]
  summary: {
    total: number
    synced: number
    closeable: number
    amountMismatch: number
    ambiguous: number
    missingInTax: number
    unfiled: number
    historyOnly: number
  }
}

function keyOf(taxType: string, period: string): string {
  return `${taxType}\u0000${period}`
}

/** 金额字符串 → 整数分;空白返回 null;解析失败返回 'invalid'(不抛,交给对账判为需人工核对)。 */
function centsOf(raw: string | null | undefined): number | null | 'invalid' {
  if (raw === null || raw === undefined || raw.trim() === '') return null
  try {
    return toCents(raw, 'declaredTax')
  } catch {
    return 'invalid'
  }
}

function moneyText(cents: number | null): string {
  return cents === null ? '无' : `${fromCents(cents)} 元`
}

function refOf(h: ReconcileHistoryLite): HistoryRef {
  return {
    externalId: h.externalId,
    declaredTax: h.declaredTax,
    declaredAt: h.declaredAt,
    formName: h.formName ?? null,
    formCode: h.formCode ?? null,
  }
}

/**
 * 纯对账:平台任务 × 税局申报历史 → 每条任务的结论 + 仅税局有记录的清单。
 * 不读库、不写库,便于单测钉住口径。
 */
export function reconcileFilingHistory(input: {
  tasks: ReconcileTaskLite[]
  history: ReconcileHistoryLite[]
}): FilingHistoryReconcileResult {
  const historyByKey = new Map<string, ReconcileHistoryLite[]>()
  for (const h of input.history) {
    const k = keyOf(h.taxType, h.period)
    const arr = historyByKey.get(k) ?? []
    arr.push(h)
    historyByKey.set(k, arr)
  }

  const taskKeys = new Set<string>()
  const items: ReconcileItem[] = []

  for (const task of input.tasks) {
    const k = keyOf(task.taxType, task.period)
    taskKeys.add(k)
    const group = historyByKey.get(k) ?? []
    const platformRaw = centsOf(task.taxAmount)
    const platformCents: number | null = typeof platformRaw === 'number' ? platformRaw : null

    if (group.length === 0) {
      const submittedOrAccepted = task.status === SUBMITTED || task.status === ACCEPTED
      items.push({
        taskId: task.id,
        clientId: task.clientId,
        taxType: task.taxType,
        period: task.period,
        status: task.status,
        platformTaxAmount: task.taxAmount,
        historyTaxAmount: null,
        historyCount: 0,
        verdict: submittedOrAccepted ? 'missing_in_tax' : 'unfiled',
        reason: submittedOrAccepted
          ? '平台已标记提交/受理,但税局申报历史查无同期同税种记录'
          : '平台尚未申报,税局历史也无记录',
        matchedHistory: [],
      })
      continue
    }

    // 税局侧应纳额:同一 (税种, 期间) 可能有多张表(主表+附表);若金额不唯一则不猜。
    const declaredCents = new Set<number>()
    let hasBlank = false
    let invalid = platformRaw === 'invalid'
    for (const h of group) {
      const c = centsOf(h.declaredTax)
      if (c === 'invalid') {
        invalid = true
        continue
      }
      if (c === null) hasBlank = true
      else declaredCents.add(c)
    }
    if (hasBlank) declaredCents.add(0)

    const matchedHistory = group.map(refOf)

    if (invalid) {
      items.push({
        taskId: task.id,
        clientId: task.clientId,
        taxType: task.taxType,
        period: task.period,
        status: task.status,
        platformTaxAmount: task.taxAmount,
        historyTaxAmount: null,
        historyCount: group.length,
        verdict: 'ambiguous',
        reason: '金额字段解析失败(平台应纳或税局申报额不是合法金额),需人工核对',
        matchedHistory,
      })
      continue
    }

    if (declaredCents.size > 1) {
      items.push({
        taskId: task.id,
        clientId: task.clientId,
        taxType: task.taxType,
        period: task.period,
        status: task.status,
        platformTaxAmount: task.taxAmount,
        historyTaxAmount: null,
        historyCount: group.length,
        verdict: 'ambiguous',
        reason: `同期同税种有 ${group.length} 条税局记录且应纳额不唯一,需人工核对`,
        matchedHistory,
      })
      continue
    }

    const historyCents = declaredCents.size === 1 ? [...declaredCents][0]! : 0
    const platform = platformCents ?? 0

    if (Math.abs(platform - historyCents) > RECONCILE_TOLERANCE_CENTS) {
      items.push({
        taskId: task.id,
        clientId: task.clientId,
        taxType: task.taxType,
        period: task.period,
        status: task.status,
        platformTaxAmount: task.taxAmount,
        historyTaxAmount: fromCents(historyCents),
        historyCount: group.length,
        verdict: 'amount_mismatch',
        reason: `平台应纳 ${moneyText(platform)} / 税局申报 ${moneyText(historyCents)},差额超过容差`,
        matchedHistory,
      })
      continue
    }

    items.push({
      taskId: task.id,
      clientId: task.clientId,
      taxType: task.taxType,
      period: task.period,
      status: task.status,
      platformTaxAmount: task.taxAmount,
      historyTaxAmount: fromCents(historyCents),
      historyCount: group.length,
      verdict: task.status === ACCEPTED ? 'synced' : 'closeable',
      reason:
        task.status === ACCEPTED
          ? '平台已受理,税局申报历史一致'
          : '税局已申报且金额一致,可自动回填为已受理',
      matchedHistory,
    })
  }

  const historyOnly: HistoryOnlyItem[] = []
  for (const [k, group] of historyByKey) {
    if (taskKeys.has(k)) continue
    const first = group[0]!
    const declared = group.find((g) => g.declaredTax && g.declaredTax.trim() !== '')
    const declaredAt = group.map((g) => g.declaredAt).filter((d): d is string => Boolean(d)).sort()[0] ?? null
    historyOnly.push({
      taxType: first.taxType,
      period: first.period,
      declaredTax: declared?.declaredTax ?? null,
      declaredAt,
      forms: group.map((g) => g.formName || g.formCode || g.externalId),
    })
  }

  const summary = {
    total: items.length,
    synced: items.filter((i) => i.verdict === 'synced').length,
    closeable: items.filter((i) => i.verdict === 'closeable').length,
    amountMismatch: items.filter((i) => i.verdict === 'amount_mismatch').length,
    ambiguous: items.filter((i) => i.verdict === 'ambiguous').length,
    missingInTax: items.filter((i) => i.verdict === 'missing_in_tax').length,
    unfiled: items.filter((i) => i.verdict === 'unfiled').length,
    historyOnly: historyOnly.length,
  }

  return { items, historyOnly, summary }
}

interface ReconcileScope {
  clientId?: string | undefined
  ownerUserId?: string | null | undefined
}

function scopeFilters(scope: ReconcileScope): { task: SQL[]; history: SQL[] } {
  const task: SQL[] = []
  const history: SQL[] = []
  if (scope.clientId) {
    task.push(eq(finFilingTask.clientId, scope.clientId))
    history.push(eq(finTaxFilingHistory.clientId, scope.clientId))
  }
  if (scope.ownerUserId) {
    const owned = db
      .select({ id: finClient.id })
      .from(finClient)
      .where(eq(finClient.createdBy, scope.ownerUserId))
    task.push(inArray(finFilingTask.clientId, owned))
    history.push(inArray(finTaxFilingHistory.clientId, owned))
  }
  return { task, history }
}

/** 读库对账:按客户(或归属人可见范围)把平台任务与税局申报历史比对。 */
export async function reconcileClientFilingHistory(
  scope: ReconcileScope = {},
): Promise<FilingHistoryReconcileResult> {
  const filters = scopeFilters(scope)
  const taskWhere = filters.task.length > 0 ? and(...filters.task) : undefined
  const histWhere = filters.history.length > 0 ? and(...filters.history) : undefined

  const [tasks, history] = await Promise.all([
    db
      .select({
        id: finFilingTask.id,
        clientId: finFilingTask.clientId,
        taxType: finFilingTask.taxType,
        period: finFilingTask.period,
        status: finFilingTask.status,
        taxAmount: finFilingTask.taxAmount,
      })
      .from(finFilingTask)
      .where(taskWhere),
    db
      .select({
        id: finTaxFilingHistory.id,
        clientId: finTaxFilingHistory.clientId,
        externalId: finTaxFilingHistory.externalId,
        taxType: finTaxFilingHistory.taxType,
        period: finTaxFilingHistory.period,
        declaredAt: finTaxFilingHistory.declaredAt,
        declaredTax: finTaxFilingHistory.declaredTax,
        formCode: finTaxFilingHistory.formCode,
        formName: finTaxFilingHistory.formName,
      })
      .from(finTaxFilingHistory)
      .where(histWhere),
  ])

  return reconcileFilingHistory({ tasks, history })
}

export interface AutoCloseSummary {
  /** 本次回填为 accepted 的任务数(只统计真正写成功的) */
  closed: number
  /** 闭环前判定为可闭环的任务数(dryRun 时等于应闭环数) */
  closeable: number
  /** 金额不一致、未改状态的任务数 */
  mismatched: number
  /** 口径不唯一、未改状态的任务数 */
  ambiguous: number
  /** 平台已提交/受理但税局查无记录的任务数 */
  missingInTax: number
  /** 本次处理的总任务数 */
  total: number
  closedTaskIds: string[]
}

function declaredAtToDate(declaredAt: string | null, fallback: Date): Date {
  if (!declaredAt || !/^\d{4}-\d{2}-\d{2}$/.test(declaredAt)) return fallback
  const d = new Date(`${declaredAt}T00:00:00+08:00`)
  return Number.isNaN(d.getTime()) ? fallback : d
}

/**
 * 自动闭环:把「税局已申报且金额一致」的平台任务回填为 accepted。
 * 直接落库(而非反复走 updateFilingTask 的状态机),因为这是税局已受理事实的回填,
 * 不是人工状态流转;submittedAt 优先取税局申报日期,已存在的不覆盖。
 * 已 accepted 的任务不重复改;金额不一致 / 口径不唯一 / 查无记录一律不动。
 */
export async function autoCloseFilingTasksFromHistory(
  scope: ReconcileScope & { dryRun?: boolean | undefined; now?: Date | undefined } = {},
): Promise<AutoCloseSummary> {
  const result = await reconcileClientFilingHistory(scope)
  const now = scope.now ?? new Date()
  const closeable = result.items.filter((i) => i.verdict === 'closeable')
  const summary: AutoCloseSummary = {
    closed: 0,
    closeable: closeable.length,
    mismatched: result.summary.amountMismatch,
    ambiguous: result.summary.ambiguous,
    missingInTax: result.summary.missingInTax,
    total: result.summary.total,
    closedTaskIds: [],
  }
  if (closeable.length === 0 || scope.dryRun) return summary

  const ids = closeable.map((i) => i.taskId)
  const rows = await db
    .select()
    .from(finFilingTask)
    .where(inArray(finFilingTask.id, ids))
  const byId = new Map(rows.map((r) => [r.id, r]))

  for (const item of closeable) {
    const task = byId.get(item.taskId)
    if (!task || task.status === ACCEPTED) continue
    const firstHistory = item.matchedHistory[0]
    const prevPayload =
      task.receiptPayload && typeof task.receiptPayload === 'object' ? task.receiptPayload : {}
    const receiptPayload: Record<string, unknown> = {
      ...prevPayload,
      etaxHistoryAutoClose: {
        source: 'etax-filing-history',
        externalId: firstHistory?.externalId ?? null,
        formCode: firstHistory?.formCode ?? null,
        formName: firstHistory?.formName ?? null,
        declaredAt: firstHistory?.declaredAt ?? null,
        declaredTax: item.historyTaxAmount,
        historyCount: item.historyCount,
        closedAt: now.toISOString(),
      },
    }
    const [updated] = await db
      .update(finFilingTask)
      .set({
        status: ACCEPTED,
        submittedAt: task.submittedAt ?? declaredAtToDate(firstHistory?.declaredAt ?? null, now),
        acceptedAt: now,
        receiptPayload,
        updatedAt: now,
      })
      .where(and(eq(finFilingTask.id, task.id), ne(finFilingTask.status, ACCEPTED)))
      .returning({ id: finFilingTask.id })
    if (updated) {
      summary.closed += 1
      summary.closedTaskIds.push(updated.id)
    }
  }

  return summary
}