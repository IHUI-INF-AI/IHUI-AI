// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
/**
 * 申报覆盖体检(2026-12-24 立):按已生效的税种核定逐期间核对「该报的是否有申报事实」。
 *
 * 与对账闭环(filing-history-reconcile-service)分工:
 *   · 对账闭环管「平台已有任务 vs 税局申报历史」——把已报事实回填到任务;
 *   · 本文件管「核定应报的每个期间到底报了没有」——即使平台从没生成过任务,
 *     也从税种核定展开期间,对照税局申报历史与平台已受理任务,揪出疑似漏报。
 *
 * 口径(保守,不冤枉):
 *   · 只在「已过顺延后截止日」的期间上判漏报(今天未到期的不算);
 *   · 税局历史有记录 或 平台任务 status=accepted ⇒ 视为已覆盖;
 *   · 平台有任务但未受理 ⇒ evidence=task_unfinished;两边都没有 ⇒ evidence=no_record;
 *   · 只回看 lookbackMonths(默认 24,上限 48),且不早于税局历史取数窗口(当年-4 年 1 月)——
 *     窗口外没有历史数据不是漏报证据,不猜;
 *   · 期间一致以「同一客户 + 平台税种 + 期间」为准,期间按 filingCycle 从核定生效月起展开;
 *   · 只读不改任何数据,漏报结论交人工核实后再处置。
 */

import { and, eq, inArray, isNull, type SQL } from 'drizzle-orm'

import { db } from '../../db/index.js'
import { finClient, finFilingTask, finTaxFilingHistory, finTaxProfile } from '@ihui/database'
import { AppError } from '../../errors/AppError.js'
import { ymd } from '../../utils/ymd.js'
import { taxTypeLabel } from './filing-prep-guide.js'
import { addMonths, dueDateOfPostponed, periodsBetween, type FilingCycle } from './tax-period.js'

const CYCLES: ReadonlySet<string> = new Set(['monthly', 'quarterly', 'annual'])
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/

export interface CoverageProfile {
  id: string
  clientId: string
  clientName: string
  taxType: string
  filingCycle: string
  dueDay: number
  dueMonthOffset: number
  effectiveFrom: string | null
  effectiveTo: string | null
}

export interface CoverageTask {
  clientId: string
  taxType: string
  period: string
  status: string
}

export interface CoverageHistory {
  clientId: string
  taxType: string
  period: string
}

export interface MissedFilingItem {
  clientId: string
  clientName: string
  taxProfileId: string
  taxType: string
  taxName: string
  period: string
  dueDate: string
  daysOverdue: number
  /** no_record=税局历史与平台任务都没有;task_unfinished=平台有任务但一直未受理 */
  evidence: 'no_record' | 'task_unfinished'
  taskStatus: string | null
}

export interface FilingCoverageResult {
  today: string
  checkedPeriods: number
  missed: MissedFilingItem[]
  summary: {
    missed: number
    noRecord: number
    taskUnfinished: number
    checkedPeriods: number
  }
}

function keyOf(clientId: string, taxType: string, period: string): string {
  return `${clientId}\u0000${taxType}\u0000${period}`
}

/** 期间覆盖到的最后一个月(月报=自身;季报=季末月;年报=12 月) */
export function periodLastMonth(period: string): string {
  if (/^\d{4}$/.test(period)) return `${period}-12`
  const qm = /^(\d{4})-Q([1-4])$/.exec(period)
  if (qm) return `${qm[1]}-${String(Number(qm[2]) * 3).padStart(2, '0')}`
  return period
}

function diffDays(fromIso: string, toIso: string): number {
  const a = Date.parse(`${fromIso}T00:00:00Z`)
  const b = Date.parse(`${toIso}T00:00:00Z`)
  return Math.round((b - a) / 86_400_000)
}

/**
 * 纯计算:核定档 × 平台任务 × 税局申报历史 → 疑似漏报清单。
 * 不读库、不写库,便于单测钉住边界。
 */
export function computeFilingCoverage(input: {
  profiles: CoverageProfile[]
  tasks: CoverageTask[]
  history: CoverageHistory[]
  today: string
  lookbackMonths?: number | undefined
}): FilingCoverageResult {
  const today = input.today
  const currentMonth = today.slice(0, 7)
  const rawLookback = Number(input.lookbackMonths ?? 24)
  const lookback = Number.isFinite(rawLookback)
    ? Math.min(48, Math.max(1, Math.floor(rawLookback)))
    : 24
  const windowFloor = addMonths(currentMonth, -(lookback - 1))
  const fetchFloor = `${Number(today.slice(0, 4)) - 4}-01`
  const floorMonth = windowFloor > fetchFloor ? windowFloor : fetchFloor

  const taskByKey = new Map<string, string>()
  for (const t of input.tasks) {
    const k = keyOf(t.clientId, t.taxType, t.period)
    // 同一 (客户, 税种, 期间) 多行时 accepted 优先,避免被未受理任务盖掉已报事实
    if (!taskByKey.has(k) || t.status === 'accepted') taskByKey.set(k, t.status)
  }
  const historyKeys = new Set(input.history.map((h) => keyOf(h.clientId, h.taxType, h.period)))

  const missed: MissedFilingItem[] = []
  const seenMissed = new Set<string>()
  let checkedPeriods = 0

  for (const p of input.profiles) {
    if (!CYCLES.has(p.filingCycle)) continue
    const cycle = p.filingCycle as FilingCycle
    const profileStart = p.effectiveFrom ? p.effectiveFrom.slice(0, 7) : floorMonth
    const startMonth = profileStart > floorMonth ? profileStart : floorMonth
    const effectiveToMonth = p.effectiveTo ? p.effectiveTo.slice(0, 7) : null
    const dueDay = p.dueDay > 0 ? p.dueDay : 15
    const offset = p.dueMonthOffset > 0 ? p.dueMonthOffset : 1

    for (const period of periodsBetween(cycle, startMonth, currentMonth)) {
      const endMonth = periodLastMonth(period)
      if (effectiveToMonth && endMonth > effectiveToMonth) continue
      const dueDate = dueDateOfPostponed(period, dueDay, offset).date
      if (dueDate >= today) continue
      checkedPeriods += 1
      const key = keyOf(p.clientId, p.taxType, period)
      if (historyKeys.has(key)) continue
      const taskStatus = taskByKey.get(key) ?? null
      if (taskStatus === 'accepted') continue
      if (seenMissed.has(`${p.clientId}\u0000${p.taxType}\u0000${period}`)) continue
      seenMissed.add(`${p.clientId}\u0000${p.taxType}\u0000${period}`)
      missed.push({
        clientId: p.clientId,
        clientName: p.clientName,
        taxProfileId: p.id,
        taxType: p.taxType,
        taxName: taxTypeLabel(p.taxType),
        period,
        dueDate,
        daysOverdue: diffDays(dueDate, today),
        evidence: taskStatus ? 'task_unfinished' : 'no_record',
        taskStatus,
      })
    }
  }

  missed.sort((a, b) =>
    a.dueDate < b.dueDate ? -1 : a.dueDate > b.dueDate ? 1 : a.taxType < b.taxType ? -1 : 1,
  )

  return {
    today,
    checkedPeriods,
    missed,
    summary: {
      missed: missed.length,
      noRecord: missed.filter((m) => m.evidence === 'no_record').length,
      taskUnfinished: missed.filter((m) => m.evidence === 'task_unfinished').length,
      checkedPeriods,
    },
  }
}

export interface CoverageScope {
  clientId?: string | undefined
  ownerUserId?: string | null | undefined
  today?: string | undefined
  lookbackMonths?: number | undefined
}

/** 读库体检:按客户(或归属人可见范围)展开应报期间并核对申报事实。 */
export async function checkFilingCoverage(scope: CoverageScope = {}): Promise<FilingCoverageResult> {
  const today = scope.today ?? ymd(new Date())
  if (!DATE_RE.test(today)) throw new AppError('today 必须是 YYYY-MM-DD', 400, 'FIN_DATE_INVALID')

  const where: SQL[] = [
    eq(finTaxProfile.status, 'active'),
    isNull(finTaxProfile.deletedAt),
    isNull(finClient.deletedAt),
  ]
  if (scope.clientId) where.push(eq(finTaxProfile.clientId, scope.clientId))
  if (scope.ownerUserId) where.push(eq(finClient.createdBy, scope.ownerUserId))

  const profiles = await db
    .select({
      id: finTaxProfile.id,
      clientId: finTaxProfile.clientId,
      clientName: finClient.name,
      taxType: finTaxProfile.taxType,
      filingCycle: finTaxProfile.filingCycle,
      dueDay: finTaxProfile.dueDay,
      dueMonthOffset: finTaxProfile.dueMonthOffset,
      effectiveFrom: finTaxProfile.effectiveFrom,
      effectiveTo: finTaxProfile.effectiveTo,
    })
    .from(finTaxProfile)
    .innerJoin(finClient, eq(finTaxProfile.clientId, finClient.id))
    .where(and(...where))

  const clientIds = Array.from(new Set(profiles.map((p) => p.clientId)))
  if (clientIds.length === 0) {
    return computeFilingCoverage({ profiles: [], tasks: [], history: [], today, lookbackMonths: scope.lookbackMonths })
  }

  const [tasks, history] = await Promise.all([
    db
      .select({
        clientId: finFilingTask.clientId,
        taxType: finFilingTask.taxType,
        period: finFilingTask.period,
        status: finFilingTask.status,
      })
      .from(finFilingTask)
      .where(inArray(finFilingTask.clientId, clientIds)),
    db
      .select({
        clientId: finTaxFilingHistory.clientId,
        taxType: finTaxFilingHistory.taxType,
        period: finTaxFilingHistory.period,
      })
      .from(finTaxFilingHistory)
      .where(inArray(finTaxFilingHistory.clientId, clientIds)),
  ])

  return computeFilingCoverage({
    profiles,
    tasks,
    history,
    today,
    lookbackMonths: scope.lookbackMonths,
  })
}