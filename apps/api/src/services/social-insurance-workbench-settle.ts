// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 单位社保业务台的缴款、银行凭证、证明归档、三方协议与总览(2026-12-14)。
 * 从 social-insurance-workbench.ts 拆出:单文件行数门要求新增文件小于 800 行。
 */
import { and, desc, eq, inArray } from 'drizzle-orm'

import { db } from '../db/index.js'

import {
  socialInsuranceAgreement,
  socialInsuranceBankVoucher,
  socialInsuranceCertificate,
  socialInsuranceDeclaration,
  socialInsuranceEmployee,
  socialInsurancePaymentOrder,
} from './social-insurance-tables.js'
import {
  AGREEMENT_STATUS_LABELS,
  CERTIFICATE_KIND_LABELS,
  PAYMENT_STATUS_LABELS,
  MAX_EMPLOYEES,
  clean,
  money,
  num,
} from './social-insurance-workbench-shared.js'
import { listDeclarations, listWageDeclarations } from './social-insurance-workbench.js'

/* ── 缴款 ───────────────────────────────────────────────────── */

export async function createPaymentOrder(input: {
  declarationId: string
  method?: string
  operatorId: string | null
}) {
  const [declaration] = await db
    .select()
    .from(socialInsuranceDeclaration)
    .where(eq(socialInsuranceDeclaration.id, input.declarationId))
    .limit(1)
  if (!declaration) throw new Error('申报单不存在')
  if (declaration.status !== 'declared') throw new Error('只有已申报的单据才能缴款')
  const method = input.method === 'bank' ? 'bank' : 'agreement'
  const [row] = await db
    .insert(socialInsurancePaymentOrder)
    .values({
      declarationId: declaration.id,
      periodMonth: declaration.periodMonth,
      method,
      status: 'pending',
      amount: declaration.totalAmount,
      createdBy: input.operatorId,
    })
    .returning()
  return row
}

export async function completePaymentOrder(
  id: string,
  input: { serialNo: string; amount?: string },
) {
  const serialNo = clean(input.serialNo)
  if (!serialNo) throw new Error('请填写缴款流水号')
  const [row] = await db
    .update(socialInsurancePaymentOrder)
    .set({
      status: 'succeeded',
      serialNo,
      amount: input.amount ? money(Math.max(0, num(input.amount))) : undefined,
      paidAt: new Date(),
      updatedAt: new Date(),
    })
    .where(eq(socialInsurancePaymentOrder.id, id))
    .returning()
  if (!row) throw new Error('缴款单不存在')
  if (row.declarationId) {
    const declRows = await db
      .select({ status: socialInsuranceDeclaration.status })
      .from(socialInsuranceDeclaration)
      .where(eq(socialInsuranceDeclaration.id, row.declarationId))
      .limit(1)
    const declaration = declRows[0]
    if (declaration && declaration.status !== 'paid') {
      const changed = { status: 'paid' as const }
      await db
        .update(socialInsuranceDeclaration)
        .set({ ...changed, updatedAt: new Date() })
        .where(eq(socialInsuranceDeclaration.id, row.declarationId))
    }
  }
  return row
}

export async function failPaymentOrder(id: string, message: string) {
  const messageText = clean(message) || '缴款失败'
  const rows = await db
    .select()
    .from(socialInsurancePaymentOrder)
    .where(eq(socialInsurancePaymentOrder.id, id))
    .limit(1)
  const existing = rows[0]
  if (!existing) throw new Error('缴款单不存在')
  // 已是同一失败态与同一条原因时不重复写、不推进 updatedAt。
  const changed: Partial<typeof socialInsurancePaymentOrder.$inferInsert> = {}
  if (existing.status !== 'failed') changed.status = 'failed'
  if (existing.message !== messageText) changed.message = messageText
  if (Object.keys(changed).length === 0) return existing
  const [row] = await db
    .update(socialInsurancePaymentOrder)
    .set({ ...changed, updatedAt: new Date() })
    .where(eq(socialInsurancePaymentOrder.id, id))
    .returning()
  if (!row) throw new Error('缴款单不存在')
  return row
}

export async function listPaymentOrders(period?: string) {
  const rows = period
    ? await db
        .select()
        .from(socialInsurancePaymentOrder)
        .where(eq(socialInsurancePaymentOrder.periodMonth, period))
        .orderBy(desc(socialInsurancePaymentOrder.createdAt))
        .limit(50)
    : await db
        .select()
        .from(socialInsurancePaymentOrder)
        .orderBy(desc(socialInsurancePaymentOrder.periodMonth))
        .limit(50)
  return rows.map((row) => ({
    ...row,
    statusLabel: PAYMENT_STATUS_LABELS[row.status] ?? row.status,
    methodLabel: row.method === 'bank' ? '银行端凭证缴款' : '三方协议缴款',
  }))
}

export async function recordBankVoucher(paymentOrderId: string) {
  const [order] = await db
    .select()
    .from(socialInsurancePaymentOrder)
    .where(eq(socialInsurancePaymentOrder.id, paymentOrderId))
    .limit(1)
  if (!order) throw new Error('缴款单不存在')
  const [row] = await db
    .insert(socialInsuranceBankVoucher)
    .values({ paymentOrderId, status: 'unpaid' })
    .returning()
  return row
}

export async function voidBankVoucher(id: string, reason: string) {
  const [row] = await db
    .update(socialInsuranceBankVoucher)
    .set({ status: 'void', voidReason: clean(reason) || '作废' })
    .where(eq(socialInsuranceBankVoucher.id, id))
    .returning()
  if (!row) throw new Error('凭证记录不存在')
  return row
}

export async function listBankVouchers() {
  const rows = await db
    .select()
    .from(socialInsuranceBankVoucher)
    .orderBy(desc(socialInsuranceBankVoucher.printedAt))
    .limit(100)
  return rows.map((row) => ({
    ...row,
    statusLabel: row.status === 'paid' ? '已缴费' : row.status === 'void' ? '已作废' : '未缴费',
  }))
}

/* ── 证明与记录归档 ─────────────────────────────────────────── */

export async function listCertificates(period?: string) {
  const rows = period
    ? await db
        .select()
        .from(socialInsuranceCertificate)
        .where(eq(socialInsuranceCertificate.periodMonth, period))
        .orderBy(desc(socialInsuranceCertificate.createdAt))
        .limit(100)
    : await db
        .select()
        .from(socialInsuranceCertificate)
        .orderBy(desc(socialInsuranceCertificate.createdAt))
        .limit(100)
  return rows.map((row) => ({
    ...row,
    kindLabel: CERTIFICATE_KIND_LABELS[row.kind] ?? row.kind,
    sourceLabel: row.source === 'official' ? '官方原件' : '台账记录',
  }))
}

export async function registerCertificate(input: {
  periodMonth?: string | null
  kind?: string
  source?: string
  employeeId?: string | null
  employeeName?: string | null
  filePath?: string | null
  sha256?: string | null
  sourceUrl?: string | null
  note?: string | null
  operatorId: string | null
}) {
  const [row] = await db
    .insert(socialInsuranceCertificate)
    .values({
      periodMonth: input.periodMonth ? clean(input.periodMonth) : null,
      kind: input.kind ?? 'tax_proof',
      source: input.source === 'ledger' ? 'ledger' : 'official',
      employeeId: input.employeeId ?? null,
      employeeName: input.employeeName ?? null,
      filePath: input.filePath ?? null,
      sha256: input.sha256 ?? null,
      sourceUrl: input.sourceUrl ?? null,
      issuedAt: new Date(),
      note: input.note ?? null,
      createdBy: input.operatorId,
    })
    .returning()
  return row
}

/* ── 三方协议 ───────────────────────────────────────────────── */

export async function listAgreements() {
  const rows = await db
    .select()
    .from(socialInsuranceAgreement)
    .orderBy(desc(socialInsuranceAgreement.createdAt))
    .limit(50)
  return rows.map((row) => ({
    ...row,
    statusLabel: AGREEMENT_STATUS_LABELS[row.status] ?? row.status,
  }))
}

export async function createAgreement(
  input: {
    unitNo?: string
    bankName: string
    accountName?: string
    accountNo?: string
    taxOrg?: string
    signedAt?: string | null
    note?: string | null
  },
  operatorId: string | null,
) {
  const bankName = clean(input.bankName)
  if (!bankName) throw new Error('开户银行不能为空')
  const [row] = await db
    .insert(socialInsuranceAgreement)
    .values({
      unitNo: clean(input.unitNo),
      bankName,
      accountName: clean(input.accountName),
      accountNo: clean(input.accountNo),
      taxOrg: clean(input.taxOrg),
      status: 'pending',
      signedAt: input.signedAt || null,
      note: input.note ?? null,
      createdBy: operatorId,
    })
    .returning()
  return row
}

export async function setAgreementStatus(id: string, status: string) {
  const next = ['pending', 'active', 'invalid'].includes(status) ? status : 'pending'
  const rows = await db
    .select()
    .from(socialInsuranceAgreement)
    .where(eq(socialInsuranceAgreement.id, id))
    .limit(1)
  const existing = rows[0]
  if (!existing) throw new Error('三方协议不存在')
  if (existing.status === next) return existing
  const changed = { status: next }
  const [row] = await db
    .update(socialInsuranceAgreement)
    .set({ ...changed, updatedAt: new Date() })
    .where(eq(socialInsuranceAgreement.id, id))
    .returning()
  if (!row) throw new Error('三方协议不存在')
  return row
}

/* ── 概览 ───────────────────────────────────────────────────── */

export async function workbenchOverview(period: string) {
  const [activeRows, stoppedRows, declarations, payments, certs, wages, agreements] =
    await Promise.all([
      db
        .select({ id: socialInsuranceEmployee.id })
        .from(socialInsuranceEmployee)
        .where(
          and(
            eq(socialInsuranceEmployee.enabled, true),
            eq(socialInsuranceEmployee.status, 'active'),
          ),
        )
        .limit(MAX_EMPLOYEES),
      db
        .select({ id: socialInsuranceEmployee.id })
        .from(socialInsuranceEmployee)
        .where(eq(socialInsuranceEmployee.status, 'stopped'))
        .limit(MAX_EMPLOYEES),
      listDeclarations(period),
      listPaymentOrders(period),
      listCertificates(period),
      listWageDeclarations(period),
      listAgreements(),
    ])
  return {
    period,
    activeCount: activeRows.length,
    stoppedCount: stoppedRows.length,
    declarations,
    payments,
    certificates: certs,
    wageDeclarations: wages,
    agreements: agreements.slice(0, 5),
    activeAgreementCount: agreements.filter((row) => row.status === 'active').length,
  }
}

/** 批量删除仅用于清理导错的整批数据,平时用停缴 */
export async function removeEmployees(ids: string[]) {
  const list = ids.filter((id) => typeof id === 'string' && id.length > 0)
  if (list.length === 0) return { removed: 0 }
  await db.delete(socialInsuranceEmployee).where(inArray(socialInsuranceEmployee.id, list))
  return { removed: list.length }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
