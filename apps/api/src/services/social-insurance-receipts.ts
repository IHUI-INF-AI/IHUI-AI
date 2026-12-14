// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 单位社保回执汇总(2026-12-14)。
 *
 * 回执是官方办理结果,不是内部测算。汇总只按类型累计笔数和金额,
 * 不改写金额、不推断状态,保证“页面显示的钱 = 官方回执上的钱”。
 */

export const RECEIPT_TYPES = ['declaration', 'payment', 'proof', 'agreement'] as const
export type ReceiptType = (typeof RECEIPT_TYPES)[number]

export interface ReceiptSummaryRow {
  receiptType: string
  amount: string | number | null | undefined
}

export interface ReceiptSummary {
  byType: Record<ReceiptType, { count: number; amount: string }>
  totalAmount: string
}

export type ReceiptStage = 'pending_declaration' | 'pending_payment' | 'pending_proof' | 'closed'

export interface ReceiptProgress {
  stage: ReceiptStage
  label: string
  nextAction: string
}

/**
 * 只按“申报→缴费→证明”三步判断闭环,三方协议不参与月度闭环。
 * 没有回执就是没办,不拿办理包测算冒充已申报。
 */
export function buildReceiptProgress(summary: ReceiptSummary): ReceiptProgress {
  const declared = summary.byType.declaration.count > 0
  const paid = summary.byType.payment.count > 0
  const proof = summary.byType.proof.count > 0
  if (!declared) {
    return {
      stage: 'pending_declaration',
      label: '待申报',
      nextAction: '先在电子税务局完成申报，再把申报流水号登记回来。',
    }
  }
  if (!paid) {
    return {
      stage: 'pending_payment',
      label: '已申报，待缴费',
      nextAction: '申报已留痕，缴款后登记缴费流水号和金额。',
    }
  }
  if (!proof) {
    return {
      stage: 'pending_proof',
      label: '已缴费，待开证明',
      nextAction: '缴费已留痕，开具完税/缴费证明后登记凭证号。',
    }
  }
  return {
    stage: 'closed',
    label: '本月已闭环',
    nextAction: '申报、缴费、证明三类回执齐全，无需再补。',
  }
}

export function summarizeReceipts(rows: readonly ReceiptSummaryRow[]): ReceiptSummary {
  const totals = new Map<ReceiptType, { count: number; amount: number }>()
  for (const type of RECEIPT_TYPES) totals.set(type, { count: 0, amount: 0 })
  let totalAmount = 0
  for (const row of rows) {
    const amount = Number(row.amount ?? 0)
    const safeAmount = Number.isFinite(amount) ? amount : 0
    const bucket = totals.get(row.receiptType as ReceiptType)
    if (bucket) {
      bucket.count += 1
      bucket.amount += safeAmount
    }
    totalAmount += safeAmount
  }
  return {
    byType: Object.fromEntries(
      RECEIPT_TYPES.map((type) => {
        const bucket = totals.get(type)!
        return [type, { count: bucket.count, amount: bucket.amount.toFixed(2) }]
      }),
    ) as Record<ReceiptType, { count: number; amount: string }>,
    totalAmount: totalAmount.toFixed(2),
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
