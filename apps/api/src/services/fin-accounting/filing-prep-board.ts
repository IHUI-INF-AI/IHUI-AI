// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 申报准备看板(2026-12-17 立):把「什么时候该报、现在该准备什么材料」摆到台面上。
 *
 * 取未来 horizonDays 天内(含已逾期 30 天)未完成(非 accepted)的申报任务,
 * 按截止日排序,每条带上建议开始准备日、紧急度与对应税种的备料清单。
 */

import { and, asc, eq, gte, inArray, lte, type SQL } from 'drizzle-orm'

import { db } from '../../db/index.js'
import { finClient, finFilingTask } from '@ihui/database'
import { AppError } from '../../errors/AppError.js'
import {
  cycleOfPeriod,
  prepareLeadDays,
  prepareStartDate,
  prepGuideFor,
  taxTypeLabel,
} from './filing-prep-guide.js'

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/

function ymd(date: Date): string {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

function addDays(iso: string, days: number): string {
  const t = Date.parse(`${iso}T00:00:00Z`)
  return new Date(t + days * 86_400_000).toISOString().slice(0, 10)
}

function diffDays(fromIso: string, toIso: string): number {
  return Math.round((Date.parse(`${toIso}T00:00:00Z`) - Date.parse(`${fromIso}T00:00:00Z`)) / 86_400_000)
}

export type PrepUrgency = 'overdue' | 'urgent' | 'soon' | 'normal'

export interface FilingPrepItem {
  taskId: string
  clientId: string
  clientName: string
  taxType: string
  taxName: string
  period: string
  dueDate: string
  status: string
  /** 距截止日天数(负数=已逾期) */
  daysLeft: number
  urgency: PrepUrgency
  /** 建议开始准备日 */
  prepareStartDate: string
  /** 今天是否已进入准备期(该开始备料了) */
  inPrepareWindow: boolean
  prepareLeadDays: number
  materials: string[]
}

export interface FilingPrepBoard {
  today: string
  horizon: string
  items: FilingPrepItem[]
}

export async function filingPrepBoard(params?: {
  today?: string
  horizonDays?: number
  clientId?: string
  ownerUserId?: string | null | undefined
}): Promise<FilingPrepBoard> {
  const today = params?.today ?? ymd(new Date())
  if (!DATE_RE.test(today)) throw new AppError('today 必须是 YYYY-MM-DD', 400, 'FIN_DATE_INVALID')
  const horizonDays = Math.min(120, Math.max(1, params?.horizonDays ?? 30))
  const horizon = addDays(today, horizonDays)
  const floor = addDays(today, -30)

  const where: SQL[] = [
    inArray(finFilingTask.status, ['pending', 'computed', 'drafted']),
    gte(finFilingTask.dueDate, floor),
    lte(finFilingTask.dueDate, horizon),
  ]
  if (params?.clientId) where.push(eq(finFilingTask.clientId, params.clientId))
  if (params?.ownerUserId) where.push(eq(finClient.createdBy, params.ownerUserId))

  const rows = await db
    .select({
      taskId: finFilingTask.id,
      clientId: finFilingTask.clientId,
      clientName: finClient.name,
      taxType: finFilingTask.taxType,
      period: finFilingTask.period,
      dueDate: finFilingTask.dueDate,
      status: finFilingTask.status,
    })
    .from(finFilingTask)
    .innerJoin(finClient, eq(finFilingTask.clientId, finClient.id))
    .where(and(...where))
    .orderBy(asc(finFilingTask.dueDate))

  const items: FilingPrepItem[] = rows.map((r) => {
    const dueDate = r.dueDate.slice(0, 10)
    const daysLeft = diffDays(today, dueDate)
    const cycle = cycleOfPeriod(r.period)
    const taxType = r.taxType as Parameters<typeof prepGuideFor>[0]
    const guide = prepGuideFor(taxType, cycle)
    const lead = prepareLeadDays(taxType, cycle)
    const urgency: PrepUrgency =
      daysLeft < 0 ? 'overdue' : daysLeft <= 3 ? 'urgent' : daysLeft <= lead ? 'soon' : 'normal'
    return {
      taskId: r.taskId,
      clientId: r.clientId,
      clientName: r.clientName,
      taxType: r.taxType,
      taxName: taxTypeLabel(r.taxType),
      period: r.period,
      dueDate,
      status: r.status,
      daysLeft,
      urgency,
      prepareStartDate: prepareStartDate(dueDate, lead),
      inPrepareWindow: daysLeft <= lead,
      prepareLeadDays: lead,
      materials: guide.materials,
    }
  })

  return { today, horizon, items }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
