/**
 * AI 财税工作流 · 缴款与完税凭证就绪检查（只读）。
 *
 * 复用 filing-payment-service 的 planPaymentBatch 与 filing-certificate-service 的
 * planCertificateBatch 同一套硬闸门，不重复判定规则；本服务只检查并返回逐项原因，
 * 不发起缴款、不下载凭证。真正的缴款/取回仍走既有 batch-run 接口。
 */

import { and, asc, eq } from 'drizzle-orm'

import { db } from '../../db/index.js'
import { finFilingTask } from '@ihui/database'
import {
  loadCertificateOfficialScript,
  planCertificateBatch,
} from './filing-certificate-service.js'
import { loadPaymentOfficialScript, planPaymentBatch } from './filing-payment-service.js'
import { getClient } from './ledger-service.js'
import { summarizeClosurePending, type ClosurePendingResult } from './ai-closure-plan.js'

export async function listFilingClosurePending(clientId: string): Promise<ClosurePendingResult> {
  await getClient(clientId)
  const rows = await db
    .select()
    .from(finFilingTask)
    .where(and(eq(finFilingTask.clientId, clientId), eq(finFilingTask.status, 'accepted')))
    .orderBy(asc(finFilingTask.period), asc(finFilingTask.taxType), asc(finFilingTask.dueDate))
    .limit(100)

  const taxTypes = [...new Set(rows.map((row) => row.taxType))]
  const paymentScripts = new Map<string, Awaited<ReturnType<typeof loadPaymentOfficialScript>>>()
  const certificateScripts = new Map<
    string,
    Awaited<ReturnType<typeof loadCertificateOfficialScript>>
  >()
  for (const taxType of taxTypes) {
    paymentScripts.set(taxType, await loadPaymentOfficialScript(taxType))
    certificateScripts.set(taxType, await loadCertificateOfficialScript(taxType))
  }

  const baseRows = rows.map((row) => ({
    id: row.id,
    taxType: row.taxType,
    period: row.period,
    status: row.status,
    taxAmount: row.taxAmount,
    paidAmount: row.paidAmount,
    receiptPayload: row.receiptPayload,
  }))

  const paymentPlan = planPaymentBatch(
    baseRows,
    (taxType) => paymentScripts.get(taxType) ?? { calibrated: false, steps: [] },
  )
  const certificatePlan = planCertificateBatch(
    baseRows,
    (taxType) => certificateScripts.get(taxType) ?? { calibrated: false, steps: [] },
  )
  return summarizeClosurePending(rows, paymentPlan, certificatePlan)
}
