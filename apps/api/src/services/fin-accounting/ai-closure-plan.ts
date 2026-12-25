/**
 * 缴款与完税凭证就绪汇总（纯函数，便于单测）。
 * 输入必须是 planPaymentBatch / planCertificateBatch 的原始结果，本文件不重复判定规则。
 */

import { taxTypeLabel } from './filing-prep-guide.js'

export interface ClosurePlanRow {
  id: string
  taxType: string
  period: string
  status: string
  taxAmount: string | null
  paidAmount: string | null
}

export interface ClosureTaskItem {
  taskId: string
  taxType: string
  taxTypeName: string
  period: string
  taxAmount: string | null
  paidAmount: string | null
  status: string
  ready: boolean
  code?: string
  message?: string
}

export interface ClosureSkippedItem {
  taskId: string
  code: string
  message: string
}

export interface ClosurePlanLike {
  runnable: string[]
  skipped: ClosureSkippedItem[]
}

export interface ClosurePendingResult {
  payment: {
    total: number
    readyCount: number
    readyAmount: string
    items: ClosureTaskItem[]
  }
  certificate: {
    total: number
    readyCount: number
    archivedCount: number
    items: ClosureTaskItem[]
  }
}

const PAYMENT_DONE_CODES = new Set([
  'FILING_PAYMENT_ALREADY_PAID',
  'FILING_PAYMENT_ALREADY_PAID_OFFICIAL',
  'FILING_PAYMENT_ZERO_AMOUNT',
])

function hasPositiveAmount(value: string | null | undefined): boolean {
  const amount = Number(String(value ?? '0').replace(/[,，¥￥\s]/g, ''))
  return Number.isFinite(amount) && amount > 0
}

export function summarizeClosurePending(
  rows: readonly ClosurePlanRow[],
  paymentPlan: ClosurePlanLike & { totalAmount: string },
  certificatePlan: ClosurePlanLike,
): ClosurePendingResult {
  const paymentRunnable = new Set(paymentPlan.runnable)
  const certificateRunnable = new Set(certificatePlan.runnable)
  const paymentSkipped = new Map(paymentPlan.skipped.map((item) => [item.taskId, item]))
  const certificateSkipped = new Map(certificatePlan.skipped.map((item) => [item.taskId, item]))
  const paymentItems: ClosureTaskItem[] = []
  const certificateItems: ClosureTaskItem[] = []
  let archivedCount = 0

  for (const row of rows) {
    const base = {
      taskId: row.id,
      taxType: row.taxType,
      taxTypeName: taxTypeLabel(row.taxType),
      period: row.period,
      taxAmount: row.taxAmount,
      paidAmount: row.paidAmount,
      status: row.status,
    }

    if (paymentRunnable.has(row.id)) {
      paymentItems.push({ ...base, ready: true })
    } else {
      const skip = paymentSkipped.get(row.id)
      if (!skip || !PAYMENT_DONE_CODES.has(skip.code)) {
        paymentItems.push({
          ...base,
          ready: false,
          ...(skip ? { code: skip.code, message: skip.message } : {}),
        })
      }
    }

    if (certificateRunnable.has(row.id)) {
      certificateItems.push({ ...base, ready: true })
    } else {
      const skip = certificateSkipped.get(row.id)
      if (skip?.code === 'FILING_CERTIFICATE_ALREADY_ARCHIVED') {
        archivedCount += 1
      } else if (
        skip?.code !== 'FILING_CERTIFICATE_NOT_PAID' &&
        hasPositiveAmount(row.paidAmount)
      ) {
        certificateItems.push({
          ...base,
          ready: false,
          ...(skip ? { code: skip.code, message: skip.message } : {}),
        })
      }
    }
  }

  return {
    payment: {
      total: paymentItems.length,
      readyCount: paymentItems.filter((item) => item.ready).length,
      readyAmount: paymentPlan.totalAmount,
      items: paymentItems,
    },
    certificate: {
      total: certificateItems.length,
      readyCount: certificateItems.filter((item) => item.ready).length,
      archivedCount,
      items: certificateItems,
    },
  }
}
