// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 银行流水 AI 自动制单（2026-12-25 补）。
 *
 * 目标：把「只有银行流水、没有专人记账」的小企业也能一键生成草稿凭证：
 *   · 按流水摘要/对方户名做确定性分类，常见项自动入费用、税费、往来、收入冲应收等科目；
 *   · 识别不了的**不瞎猜损益**：支出暂挂其他应收款、收入暂挂其他应付款，并带待核对说明；
 *   · 生成的一律是草稿（post=false），不过账、不申报，复核后才进入总账；
 *   · 幂等：同一笔流水用 sourceRef=`bank:<流水id>` 复用一个凭证，重复点击不会重复制单。
 *
 * 与发票自动制单的分工：
 *   · 发票自动制单走「费用/收入 + 应付/应收」；
 *   · 银行流水对供应商付款走「应付账款」、客户收款走「应收账款」，两边相遇自动对冲，
 *     不会同一笔费用既按发票又按流水重复计入损益。
 */

import { errorMessage } from '@ihui/shared/utils/error-messages'
import { and, asc, eq, isNull } from 'drizzle-orm'

import { db } from '../../db/index.js'
import { finBankStatement, finVoucher } from '@ihui/database'
import { attachStatementsToVoucher } from './bank-service.js'
import { getLedger } from './ledger-service.js'
import { assertPeriod } from './period.js'
import { createVoucher } from './voucher-service.js'

const ACCOUNT = {
  bank: '1002',
  adminExpense: '5502',
  financeExpense: '5503',
  payable: '2202',
  receivable: '1122',
  otherReceivable: '1221',
  otherPayable: '2241',
  advanceReceipt: '2203',
  shortLoan: '2001',
  paidInCapital: '3001',
  nonOperatingIncome: '5301',
  vatPayable: '222106',
  surchargePayable: '222107',
  stampPayable: '222110',
  citPayable: '222111',
  iitPayable: '222112',
} as const

export type BankVoucherConfidence = 'high' | 'medium' | 'low'

export interface BankStatementForVoucher {
  id?: string
  direction: string
  amount: string | number
  txnDate: string
  summary?: string | null
  counterparty?: string | null
}

export interface BankVoucherClassification {
  category: string
  debitAccount: string
  creditAccount: string
  confidence: BankVoucherConfidence
  note: string
}

function hasAny(text: string, words: readonly string[]): boolean {
  return words.some((word) => text.includes(word))
}

function classifyTaxPayment(text: string): BankVoucherClassification | null {
  if (hasAny(text, ['个人所得税', '个税'])) {
    return {
      category: '代扣个人所得税',
      debitAccount: ACCOUNT.iitPayable,
      creditAccount: ACCOUNT.bank,
      confidence: 'high',
      note: '已冲减应交个人所得税；请核对申报表与完税凭证。',
    }
  }
  if (hasAny(text, ['企业所得税', '所得税'])) {
    return {
      category: '缴纳企业所得税',
      debitAccount: ACCOUNT.citPayable,
      creditAccount: ACCOUNT.bank,
      confidence: 'high',
      note: '已冲减应交企业所得税；请核对申报表与完税凭证。',
    }
  }
  if (hasAny(text, ['增值税'])) {
    return {
      category: '缴纳增值税',
      debitAccount: ACCOUNT.vatPayable,
      creditAccount: ACCOUNT.bank,
      confidence: 'high',
      note: '已冲减未交增值税；请核对申报表与完税凭证。',
    }
  }
  if (hasAny(text, ['印花税'])) {
    return {
      category: '缴纳印花税',
      debitAccount: ACCOUNT.stampPayable,
      creditAccount: ACCOUNT.bank,
      confidence: 'high',
      note: '已冲减应交印花税；请核对申报表与完税凭证。',
    }
  }
  if (hasAny(text, ['附加税', '城建税', '教育费附加', '地方教育附加'])) {
    return {
      category: '缴纳附加税费',
      debitAccount: ACCOUNT.surchargePayable,
      creditAccount: ACCOUNT.bank,
      confidence: 'high',
      note: '已冲减应交城市维护建设税；附加税费明细请核对后调整。',
    }
  }
  if (hasAny(text, ['税款', '缴税', '扣税', '税务', '国库', '纳税'])) {
    return {
      category: '缴纳税费（税种待核对）',
      debitAccount: ACCOUNT.otherPayable,
      creditAccount: ACCOUNT.bank,
      confidence: 'medium',
      note: '流水摘要未写明税种，暂挂其他应付款；请按申报表改为对应应交税费科目。',
    }
  }
  return null
}

/**
 * 纯函数：按流水方向、摘要和对方户名判断科目。
 * 宁可挂往来并提示核对，也不把无票/不明支出直接计入成本费用。
 */
export function classifyBankStatement(
  statement: Pick<BankStatementForVoucher, 'direction' | 'summary' | 'counterparty'>,
): BankVoucherClassification {
  const text = `${statement.summary ?? ''} ${statement.counterparty ?? ''}`.trim()
  const isOut = statement.direction === 'out'

  if (isOut) {
    if (hasAny(text, ['社保', '医保', '养老保险', '医疗保险', '失业保险', '工伤保险', '生育保险', '社会保险', '公积金'])) {
      return {
        category: '社保公积金缴费',
        debitAccount: ACCOUNT.adminExpense,
        creditAccount: ACCOUNT.bank,
        confidence: 'high',
        note: '社保、公积金缴费凭证可作为税前扣除凭证，无需发票；个人承担部分请核对后调整。',
      }
    }
    if (hasAny(text, ['工资', '薪资', '薪金', '奖金', '劳务费', '劳务报酬', '代发'])) {
      return {
        category: '工资薪金/劳务支出',
        debitAccount: ACCOUNT.adminExpense,
        creditAccount: ACCOUNT.bank,
        confidence: 'high',
        note: '已计入管理费用；如已通过应付职工薪酬计提，请核对后调整，并留存工资表和个税申报记录。',
      }
    }
    if (hasAny(text, ['手续费', '账户管理费', '年费', '短信费', '工本费', '网银费', '利息支出', '贷款利息', '利息'])) {
      return {
        category: '银行手续费/利息支出',
        debitAccount: ACCOUNT.financeExpense,
        creditAccount: ACCOUNT.bank,
        confidence: 'high',
        note: '计入财务费用；银行回单可作为税前扣除凭证。',
      }
    }
    const tax = classifyTaxPayment(text)
    if (tax) return tax
    if (hasAny(text, ['还款', '归还借款', '偿还借款', '还本'])) {
      return {
        category: '归还借款',
        debitAccount: ACCOUNT.shortLoan,
        creditAccount: ACCOUNT.bank,
        confidence: 'medium',
        note: '暂按归还短期借款处理；若原借款挂在其他应付款，请调整科目。',
      }
    }
    if (hasAny(text, ['备用金', '借出', '借款给', '员工借', '押金', '保证金'])) {
      return {
        category: '备用金/押金/借出款',
        debitAccount: ACCOUNT.otherReceivable,
        creditAccount: ACCOUNT.bank,
        confidence: 'high',
        note: '暂挂其他应收款，后续凭报销单、押金退回或还款核销。',
      }
    }
    if (hasAny(text, ['货款', '采购', '材料', '设备', '房租', '租金', '办公', '服务费', '咨询', '设计', '推广', '广告', '差旅', '交通', '住宿', '水电', '电费', '水费', '物业', '通信', '话费', '宽带', '快递', '邮费', '报销', '工程', '外包', '代理', '软件', '云服务'])) {
      return {
        category: '供应商付款/经营支出',
        debitAccount: ACCOUNT.payable,
        creditAccount: ACCOUNT.bank,
        confidence: 'medium',
        note: '先按应付账款冲抵，已有对应发票草稿凭证会自动对冲；没有发票的支出不要直接计入成本费用。',
      }
    }
    if (hasAny(text, ['往来', '其他'])) {
      return {
        category: '往来转账',
        debitAccount: ACCOUNT.otherReceivable,
        creditAccount: ACCOUNT.bank,
        confidence: 'medium',
        note: '暂挂其他应收款；请核对实际用途后再重分类。',
      }
    }
    return {
      category: '未识别支出',
      debitAccount: ACCOUNT.otherReceivable,
      creditAccount: ACCOUNT.bank,
      confidence: 'low',
      note: '未识别用途，暂挂其他应收款；请核对后再调整科目，无票支出不要直接计入成本费用。',
    }
  }

  if (hasAny(text, ['利息', '结息'])) {
    return {
      category: '银行存款利息',
      debitAccount: ACCOUNT.bank,
      creditAccount: ACCOUNT.financeExpense,
      confidence: 'high',
      note: '存款利息冲减财务费用，银行回单可作为入账凭证。',
    }
  }
  if (hasAny(text, ['退税', '退库', '返还税款'])) {
    return {
      category: '收到退税',
      debitAccount: ACCOUNT.bank,
      creditAccount: ACCOUNT.vatPayable,
      confidence: 'medium',
      note: '暂冲减应交增值税—未交增值税；若为个税手续费返还或所得税退税，请调整科目。',
    }
  }
  if (hasAny(text, ['投资款', '实缴', '注册资本', '入股', '出资'])) {
    return {
      category: '实收资本/股东投资款',
      debitAccount: ACCOUNT.bank,
      creditAccount: ACCOUNT.paidInCapital,
      confidence: 'high',
      note: '计入实收资本；请核对公司章程、认缴比例和印花税申报。',
    }
  }
  if (hasAny(text, ['借款', '贷款', '放款', '融资'])) {
    return {
      category: '收到借款',
      debitAccount: ACCOUNT.bank,
      creditAccount: ACCOUNT.shortLoan,
      confidence: 'high',
      note: '暂计入短期借款；请核对借款合同、期限和利息计提。',
    }
  }
  if (hasAny(text, ['补贴', '补助', '奖励', '财政扶持'])) {
    return {
      category: '政府补助/奖励',
      debitAccount: ACCOUNT.bank,
      creditAccount: ACCOUNT.nonOperatingIncome,
      confidence: 'medium',
      note: '暂计入营业外收入；请按补助文件确认是否符合不征税收入条件。',
    }
  }
  if (hasAny(text, ['预收', '定金', '订金'])) {
    return {
      category: '预收款项',
      debitAccount: ACCOUNT.bank,
      creditAccount: ACCOUNT.advanceReceipt,
      confidence: 'high',
      note: '计入预收账款，待开票或达到收入确认条件后再结转收入。',
    }
  }
  if (hasAny(text, ['销售', '货款', '服务费', '项目款', '合同款', '收入', '收款'])) {
    return {
      category: '客户回款',
      debitAccount: ACCOUNT.bank,
      creditAccount: ACCOUNT.receivable,
      confidence: 'medium',
      note: '先冲减应收账款；尚未开票的请改为预收账款，并核对含税收入与增值税拆分。',
    }
  }
  if (hasAny(text, ['往来', '还款', '收回', '代收'])) {
    return {
      category: '收回往来款',
      debitAccount: ACCOUNT.bank,
      creditAccount: ACCOUNT.otherReceivable,
      confidence: 'medium',
      note: '暂冲减其他应收款；请核对原挂账对象和金额。',
    }
  }
  if (hasAny(text, ['退款', '退回'])) {
    return {
      category: '收到退款',
      debitAccount: ACCOUNT.bank,
      creditAccount: ACCOUNT.adminExpense,
      confidence: 'medium',
      note: '暂冲减管理费用；请核对原支出科目后调整。',
    }
  }
  return {
    category: '未识别收入',
    debitAccount: ACCOUNT.bank,
    creditAccount: ACCOUNT.otherPayable,
    confidence: 'low',
    note: '未识别款项性质，暂挂其他应付款；确认收入或往来后再调整，避免提前确认收入多缴税。',
  }
}

export interface BankVoucherItem {
  statementId: string
  voucherId: string
  voucherNo: string | null
  category: string
  confidence: BankVoucherConfidence
  note: string
}

export interface BankVoucherGenerateResult {
  period: string
  scanned: number
  created: BankVoucherItem[]
  reused: BankVoucherItem[]
  failed: Array<{ statementId: string; message: string }>
}

function voucherSummary(
  statement: { txnDate: string; summary?: string | null; counterparty?: string | null },
  classification: BankVoucherClassification,
): string {
  const parts = [statement.txnDate, classification.category, statement.counterparty, statement.summary]
    .map((part) => (part ?? '').trim())
    .filter(Boolean)
  return `银行流水 ${parts.join(' ')}`.slice(0, 500)
}

/**
 * 为账套某期间所有未匹配流水生成草稿凭证并回写流水匹配关系。
 * 单笔失败不影响其它流水；重复调用幂等复用同一凭证。
 */
export async function autoVoucherForBankStatements(
  ledgerId: string,
  options?: { period?: string | null; userId?: string | null },
): Promise<BankVoucherGenerateResult> {
  const ledger = await getLedger(ledgerId)
  const period = options?.period?.trim() || ledger.currentPeriod
  assertPeriod(period)

  const rows = await db
    .select()
    .from(finBankStatement)
    .where(
      and(
        eq(finBankStatement.ledgerId, ledgerId),
        eq(finBankStatement.period, period),
        eq(finBankStatement.matchStatus, 'unmatched'),
        isNull(finBankStatement.matchedVoucherId),
        isNull(finBankStatement.deletedAt),
      ),
    )
    .orderBy(asc(finBankStatement.txnDate), asc(finBankStatement.createdAt))

  const created: BankVoucherItem[] = []
  const reused: BankVoucherItem[] = []
  const failed: Array<{ statementId: string; message: string }> = []

  for (const statement of rows) {
    try {
      const classification = classifyBankStatement(statement)
      const amount = Number(statement.amount)
      if ((statement.direction !== 'in' && statement.direction !== 'out') || !Number.isFinite(amount) || amount <= 0) {
        throw new Error('流水方向或金额不合法，无法生成凭证')
      }
      const sourceRef = `bank:${statement.id}`
      const summary = voucherSummary(statement, classification)

      // 断点续作：上次可能凭证已建、流水未回写；按 sourceRef 复用避免重复制单。
      const [existing] = await db
        .select({ id: finVoucher.id, voucherNo: finVoucher.voucherNo })
        .from(finVoucher)
        .where(
          and(
            eq(finVoucher.ledgerId, ledgerId),
            eq(finVoucher.sourceRef, sourceRef),
            isNull(finVoucher.deletedAt),
          ),
        )
      if (existing) {
        await attachStatementsToVoucher([statement.id], existing.id)
        reused.push({
          statementId: statement.id,
          voucherId: existing.id,
          voucherNo: existing.voucherNo,
          category: classification.category,
          confidence: classification.confidence,
          note: classification.note,
        })
        continue
      }

      const voucher = await createVoucher(
        ledgerId,
        {
          period,
          voucherDate: statement.txnDate,
          summary,
          source: 'auto',
          sourceRef,
          post: false,
          lines: [
            {
              accountCode: classification.debitAccount,
              direction: 'debit',
              amount: String(statement.amount),
              summary,
            },
            {
              accountCode: classification.creditAccount,
              direction: 'credit',
              amount: String(statement.amount),
              summary,
            },
          ],
        },
        options?.userId ?? null,
      )
      await attachStatementsToVoucher([statement.id], voucher.id)
      created.push({
        statementId: statement.id,
        voucherId: voucher.id,
        voucherNo: voucher.voucherNo,
        category: classification.category,
        confidence: classification.confidence,
        note: classification.note,
      })
    } catch (err) {
      failed.push({ statementId: statement.id, message: errorMessage(err) })
    }
  }

  return { period, scanned: rows.length, created, reused, failed }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
