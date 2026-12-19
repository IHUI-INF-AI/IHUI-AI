// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 发票自动制单(2026-12-08)。
 *
 * 目标:票一入库就有账,不再要求会计为每张进项/销项票手工点一遍。
 * 生成的凭证是**草稿**(post=false),不直接过账 —— 自动化的边界放在"生成",
 * 过账仍受账套的复核闸/结账期约束,避免规则误判直接把错账记进总账。
 *
 * 默认科目口径(小企业/服务型主体):
 *   进项:借 管理费用 5502(不含税) + 借 应交增值税—进项税额 222101(可抵扣时)
 *         贷 应付账款 2202(价税合计)
 *         不可抵扣(普票/福利等):税额并入费用,只留两行。
 *   销项:借 应收账款 1122(价税合计)
 *         贷 主营业务收入 5001(不含税) + 贷 应交增值税—销项税额 222102
 *
 * 发票上的货物/服务明细没有结构化落库(只有价税合计与税率),所以费用侧统一进
 * 管理费用;需要按存货/成本归集的,在后台改这张草稿凭证的科目即可,不影响税额与总额。
 */
import { errorMessage } from '@ihui/shared/utils/error-messages'
import { and, eq, isNull } from 'drizzle-orm'

import { db } from '../../db/index.js'
import { finInvoice, finVoucher } from '@ihui/database'
import { AppError } from '../../errors/AppError.js'
import { createVoucher } from './voucher-service.js'
import { linkInvoiceToVoucher } from './invoice-service.js'

const ACCOUNT = {
  inputExpense: '5502',
  inputVat: '222101',
  payable: '2202',
  receivable: '1122',
  revenue: '5001',
  outputVat: '222102',
} as const

function positive(value: string | null | undefined): boolean {
  return Number(value ?? 0) > 0
}

export interface AutoVoucherSource {
  direction: string
  invoiceType?: string | null
  invoiceNo: string
  sellerName?: string | null
  buyerName?: string | null
  amountExclTax: string | number
  taxAmount: string | number
  totalAmount: string | number
  deductible: boolean
}

/**
 * 进项可抵扣判定:专票/数电专票默认可抵;普票默认不可抵(农产品/旅客运输等特殊普票
 * 需会计在后台手工把 deductible 置真)。销项不涉及抵扣。
 */
export function resolveInputDeductible(input: {
  direction: string
  invoiceType?: string | null
  deductible?: boolean
}): boolean {
  if (input.direction !== 'input') return false
  if (input.deductible) return true
  return input.invoiceType === 'special' || input.invoiceType === 'electronic_special'
}

export interface AutoVoucherDraft {
  summary: string
  lines: Array<{ accountCode: string; direction: 'debit' | 'credit'; amount: string; summary: string }>
}

/**
 * 纯函数:按发票方向/可抵扣性产出凭证行。抽出来单测,避免规则只能靠连库验证。
 */
export function buildInvoiceVoucherDraft(invoice: AutoVoucherSource): AutoVoucherDraft {
  const excl = String(invoice.amountExclTax)
  const tax = String(invoice.taxAmount)
  const total = String(invoice.totalAmount)
  const summary =
    invoice.direction === 'input'
      ? `进项发票 ${invoice.invoiceNo} ${invoice.sellerName ?? ''}`.trim()
      : `销项发票 ${invoice.invoiceNo} ${invoice.buyerName ?? ''}`.trim()

  const lines =
    invoice.direction === 'input'
      ? invoice.deductible && positive(tax)
        ? [
            { accountCode: ACCOUNT.inputExpense, direction: 'debit' as const, amount: excl, summary },
            { accountCode: ACCOUNT.inputVat, direction: 'debit' as const, amount: tax, summary },
            { accountCode: ACCOUNT.payable, direction: 'credit' as const, amount: total, summary },
          ]
        : [
            { accountCode: ACCOUNT.inputExpense, direction: 'debit' as const, amount: total, summary },
            { accountCode: ACCOUNT.payable, direction: 'credit' as const, amount: total, summary },
          ]
      : [
          { accountCode: ACCOUNT.receivable, direction: 'debit' as const, amount: total, summary },
          { accountCode: ACCOUNT.revenue, direction: 'credit' as const, amount: excl, summary },
          ...(positive(tax)
            ? [{ accountCode: ACCOUNT.outputVat, direction: 'credit' as const, amount: tax, summary }]
            : []),
        ]
  return { summary, lines }
}

/**
 * 为单张发票生成草稿凭证并回写关联。幂等:已有 voucherId 直接返回。
 * 返回 null 表示金额全为 0(没有可制单的内容)。
 */
export async function autoVoucherForInvoice(
  ledgerId: string,
  invoiceId: string,
  userId?: string | null,
): Promise<string | null> {
  const [invoice] = await db
    .select()
    .from(finInvoice)
    .where(
      and(eq(finInvoice.id, invoiceId), eq(finInvoice.ledgerId, ledgerId), isNull(finInvoice.deletedAt)),
    )
  if (!invoice) throw new AppError('发票不存在或已删除', 404, 'FIN_INVOICE_NOT_FOUND')
  if (invoice.voucherId) return invoice.voucherId

  // 断点续作:上次可能"凭证已建、发票未回写"就中断,按 sourceRef 复用已有凭证,避免重复制单。
  const [existing] = await db
    .select({ id: finVoucher.id })
    .from(finVoucher)
    .where(and(eq(finVoucher.ledgerId, ledgerId), eq(finVoucher.sourceRef, `invoice:${invoice.id}`)))
  if (existing) {
    await linkInvoiceToVoucher(invoice.id, existing.id)
    return existing.id
  }

  const total = String(invoice.totalAmount)
  if (!positive(total) && !positive(String(invoice.amountExclTax))) return null

  const draft = buildInvoiceVoucherDraft({
    direction: invoice.direction,
    invoiceType: invoice.invoiceType,
    invoiceNo: invoice.invoiceNo,
    sellerName: invoice.sellerName,
    buyerName: invoice.buyerName,
    amountExclTax: invoice.amountExclTax,
    taxAmount: invoice.taxAmount,
    totalAmount: invoice.totalAmount,
    deductible: resolveInputDeductible({
      direction: invoice.direction,
      invoiceType: invoice.invoiceType,
      deductible: invoice.deductible,
    }),
  })

  const voucher = await createVoucher(
    ledgerId,
    {
      period: invoice.period,
      voucherDate: invoice.invoiceDate,
      summary: draft.summary,
      source: 'auto',
      sourceRef: `invoice:${invoice.id}`,
      post: false,
      lines: draft.lines,
    },
    userId ?? null,
  )
  await linkInvoiceToVoucher(invoice.id, voucher.id)
  return voucher.id
}

/** 批量入口:逐张生成,单张失败不影响其它票(返回失败清单供日志/告警)。 */
export async function autoVoucherForInvoices(
  ledgerId: string,
  invoiceIds: string[],
  userId?: string | null,
): Promise<{ created: string[]; failed: Array<{ id: string; message: string }> }> {
  const created: string[] = []
  const failed: Array<{ id: string; message: string }> = []
  for (const id of invoiceIds) {
    try {
      const voucherId = await autoVoucherForInvoice(ledgerId, id, userId)
      if (voucherId) created.push(voucherId)
    } catch (err) {
      failed.push({ id, message: errorMessage(err) })
    }
  }
  return { created, failed }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
