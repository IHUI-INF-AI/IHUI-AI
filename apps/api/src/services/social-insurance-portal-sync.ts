// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​‌​​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​‌‌​​‌​‍‍​‌​​‌‌‌​‍‍​‌​​‌‌‌​‍‍‍​‌​​‌​‌​‍‍​​‌​‌​​‍‍​​‌​‌‌​​‍‍​​‌‌​‌​​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 个人社保医保官方缴费/欠费自动同步(2026-12-20)。
 *
 * 在用户已登录的人社/医保个人网厅里读取缴费记录与欠费信息,把实缴金额、缴费月份、
 * 缴费日期、凭证号回写个人月度台账;欠费月份自动标记并附清欠路径,不再靠人手工录。
 * 只读官方页面,不申报、不代缴。
 */
import { and, desc, eq, like } from 'drizzle-orm'

import { db } from '../db/index.js'
import {
  arrearsGuidance,
  parseOfficialPaymentRecords,
  type OfficialArrearsItem,
  type OfficialPaymentRecord,
} from './official-channel/official-portal-ledger.js'
import { PAYMENT_QUERY_MENUS, readOfficialQueryPages } from './official-channel/portal-reader.js'
import { socialInsurancePayment, socialInsuranceProfile } from './social-insurance-tables.js'

export interface OfficialPaymentSyncResult {
  loggedIn: boolean
  available: boolean
  sources: string[]
  records: OfficialPaymentRecord[]
  applied: string[]
  syncedCount: number
  arrears: OfficialArrearsItem[]
  hasArrears: boolean
  hasMedicalArrears: boolean
  message: string
}

function money(value: string | number | null | undefined): number {
  const parsed = Number(value ?? 0)
  return Number.isFinite(parsed) ? Math.round(parsed * 100) / 100 : 0
}

function mergePageRecords(pages: { text: string }[]): OfficialPaymentRecord[] {
  const byMonth = new Map<string, OfficialPaymentRecord>()
  for (const page of pages) {
    const parsed = parseOfficialPaymentRecords(page.text)
    for (const record of parsed.records) {
      const existing = byMonth.get(record.periodMonth)
      if (!existing) {
        byMonth.set(record.periodMonth, record)
        continue
      }
      // 同一月份在多页出现时,已缴优先于欠费(缴费记录页更新),金额取更完整的一侧
      const priority = { paid: 3, pending: 2, arrears: 1 } as const
      const status = priority[record.status] > priority[existing.status] ? record.status : existing.status
      byMonth.set(record.periodMonth, {
        ...existing,
        ...record,
        status,
        pensionAmount: record.pensionAmount ?? existing.pensionAmount,
        medicalAmount: record.medicalAmount ?? existing.medicalAmount,
        totalAmount: record.totalAmount ?? existing.totalAmount,
        paidAt: record.paidAt ?? existing.paidAt,
        voucherNo: record.voucherNo ?? existing.voucherNo,
      })
    }
  }
  return [...byMonth.values()].sort((a, b) => b.periodMonth.localeCompare(a.periodMonth))
}

function insuranceLabel(record: OfficialPaymentRecord): string {
  if (record.insurance === 'medical') return '医疗保险'
  if (record.insurance === 'pension') return '养老保险'
  return '社保医保'
}

export async function syncOfficialPaymentLedger(
  userId: string,
  profileId: string,
): Promise<OfficialPaymentSyncResult> {
  const [profile] = await db
    .select()
    .from(socialInsuranceProfile)
    .where(and(eq(socialInsuranceProfile.id, profileId), eq(socialInsuranceProfile.userId, userId)))
    .limit(1)
  if (!profile) {
    const err = new Error('个人参保档案不存在') as Error & { code?: string }
    err.code = 'PROFILE_NOT_FOUND'
    throw err
  }
  const reader = await readOfficialQueryPages({ queries: PAYMENT_QUERY_MENUS })
  if (!reader.loggedIn) {
    return {
      loggedIn: false,
      available: reader.available,
      sources: reader.sources,
      records: [],
      applied: [],
      syncedCount: 0,
      arrears: [],
      hasArrears: false,
      hasMedicalArrears: false,
      message: reader.message,
    }
  }
  const records = mergePageRecords(reader.pages)
  if (records.length === 0) {
    return {
      loggedIn: true,
      available: true,
      sources: reader.sources,
      records: [],
      applied: [],
      syncedCount: 0,
      arrears: [],
      hasArrears: false,
      hasMedicalArrears: false,
      message: `已读取${reader.sources.join('、') || '官方个人网厅'}页面，但暂未识别到按月缴费或欠费记录；请先在官方网厅打开“缴费记录/欠费查询”页面后再同步`,
    }
  }
  const existingRows = await db
    .select()
    .from(socialInsurancePayment)
    .where(eq(socialInsurancePayment.profileId, profile.id))
  const existingByMonth = new Map(existingRows.map((row) => [row.periodMonth, row]))
  const applied: string[] = []
  let syncedCount = 0
  for (const record of records) {
    const existing = existingByMonth.get(record.periodMonth)
    // 官方若只给出未缴/欠费,不覆盖人工已确认的已缴记录
    if (existing?.status === 'paid' && record.status !== 'paid') continue
    let pension = record.pensionAmount ?? money(existing?.pensionAmount)
    let medical = record.medicalAmount ?? money(existing?.medicalAmount)
    const total = record.totalAmount ?? Math.round((pension + medical) * 100) / 100
    if (!record.pensionAmount && !record.medicalAmount && record.totalAmount !== undefined) {
      if (record.insurance === 'medical' || profile.insuredType === 'resident') {
        pension = 0
        medical = record.totalAmount
      } else if (record.insurance === 'pension') {
        pension = record.totalAmount
        medical = 0
      }
    }
    const status = record.status === 'paid' ? 'paid' : 'pending'
    const label = insuranceLabel(record)
    const note =
      status === 'paid'
        ? `官方网厅同步（${label}）`
        : `官方欠费：${label}${total > 0 ? `，${total.toFixed(2)} 元` : ''}。${arrearsGuidance(record.insurance)}`
    const paidAt = status === 'paid' ? (record.paidAt ?? existing?.paidAt ?? null) : null
    const voucherNo = record.voucherNo ?? existing?.voucherNo ?? null
    const unchanged =
      existing &&
      existing.status === status &&
      money(existing.pensionAmount) === pension &&
      money(existing.medicalAmount) === medical &&
      money(existing.totalAmount) === total &&
      (existing.paidAt ?? null) === paidAt &&
      (existing.voucherNo ?? null) === voucherNo &&
      existing.source === 'portal'
    if (unchanged) continue
    await db
      .insert(socialInsurancePayment)
      .values({
        profileId: profile.id,
        periodMonth: record.periodMonth,
        pensionAmount: pension.toFixed(2),
        medicalAmount: medical.toFixed(2),
        totalAmount: total.toFixed(2),
        status,
        paidAt,
        voucherNo,
        source: 'portal',
        note: note.slice(0, 500),
      })
      .onConflictDoUpdate({
        target: [socialInsurancePayment.profileId, socialInsurancePayment.periodMonth],
        set: {
          pensionAmount: pension.toFixed(2),
          medicalAmount: medical.toFixed(2),
          totalAmount: total.toFixed(2),
          status,
          paidAt,
          voucherNo,
          source: 'portal',
          note: note.slice(0, 500),
          updatedAt: new Date(),
        },
      })
    syncedCount += 1
    applied.push(`${record.periodMonth} ${status === 'paid' ? '已缴' : '欠费'}`)
  }

  const latestPaid = records.find((record) => record.status === 'paid')
  const profilePatch: Partial<typeof socialInsuranceProfile.$inferInsert> = {}
  const earliest = [...records].sort((a, b) => a.periodMonth.localeCompare(b.periodMonth))[0]
  if (!profile.startMonth && earliest) {
    profilePatch.startMonth = earliest.periodMonth
    applied.push('起缴月份')
  }
  if (latestPaid?.pensionAmount && money(profile.monthlyPension) !== latestPaid.pensionAmount) {
    profilePatch.monthlyPension = latestPaid.pensionAmount.toFixed(2)
    applied.push('每月养老')
  }
  if (latestPaid?.medicalAmount && money(profile.monthlyMedical) !== latestPaid.medicalAmount) {
    profilePatch.monthlyMedical = latestPaid.medicalAmount.toFixed(2)
    applied.push('每月医疗')
  }
  if (Object.keys(profilePatch).length > 0) {
    await db
      .update(socialInsuranceProfile)
      .set({ ...profilePatch, updatedAt: new Date() })
      .where(eq(socialInsuranceProfile.id, profile.id))
  }

  const arrears = records
    .filter((record) => record.status !== 'paid')
    .map((record) => ({
      periodMonth: record.periodMonth,
      insurance: record.insurance,
      label: insuranceLabel(record),
      amount: record.totalAmount ?? null,
      guidance: arrearsGuidance(record.insurance),
    }))
  const hasMedicalArrears = arrears.some(
    (item) => item.insurance === 'medical' || item.insurance === 'both',
  )
  const message =
    syncedCount > 0
      ? `已从${reader.sources.join('、') || '官方个人网厅'}自动同步 ${syncedCount} 个月记录${arrears.length ? `，其中 ${arrears.length} 个月欠费` : ''}`
      : arrears.length
        ? `官方记录已是最新，当前有 ${arrears.length} 个月欠费`
        : '官方缴费记录已是最新，无需更新台账'
  return {
    loggedIn: true,
    available: true,
    sources: reader.sources,
    records,
    applied,
    syncedCount,
    arrears,
    hasArrears: arrears.length > 0,
    hasMedicalArrears,
    message,
  }
}

/** 汇总接口用:从已落账的官方欠费标记里读取当前欠费清单 */
export async function listOfficialArrearsForProfile(profileId: string): Promise<OfficialArrearsItem[]> {
  const rows = await db
    .select()
    .from(socialInsurancePayment)
    .where(
      and(
        eq(socialInsurancePayment.profileId, profileId),
        like(socialInsurancePayment.note, '官方欠费：%'),
      ),
    )
    .orderBy(desc(socialInsurancePayment.periodMonth))
    .limit(24)
  return rows.map((row) => {
    const note = row.note ?? ''
    const insurance = note.includes('医疗保险')
      ? ('medical' as const)
      : note.includes('养老保险')
        ? ('pension' as const)
        : ('both' as const)
    return {
      periodMonth: row.periodMonth,
      insurance,
      label: insurance === 'medical' ? '医疗保险' : insurance === 'pension' ? '养老保险' : '社保医保',
      amount: money(row.totalAmount),
      guidance: arrearsGuidance(insurance),
    }
  })
}