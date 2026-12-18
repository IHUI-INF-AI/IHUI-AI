// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 个税扣缴端明细导出(2026-12-08 立,补"个税只有汇总数、没法进扣缴端"的最后一公里)。
 *
 * 定位:
 *   · 发工资时算薪引擎已按累计预扣法逐人算出应纳税额(hr_payroll_item),本服务只做
 *     "把逐人结果摊成扣缴端能吃的明细表",不复算税率表、不改数;
 *   · 导出两态:JSON(前端预览/对账)与 CSV(UTF-8 BOM + CRLF,Excel/扣缴端导入可直接打开);
 *   · 证件号码缺失直接 fail-closed:扣缴端对空证件号必退,与其导出一份送不进去的表,
 *     不如当场点名缺谁 —— 不猜、不补、不造。
 *
 * 口径纪律:
 *   · 收入额 = 应发(gross_pay);减除费用 = 5000/月(法定基本减除费用);
 *   · 专项扣除 = 个人社保 + 个人公积金(算薪里只有这两项有逐人明细);
 *   · 专项附加扣除/税率/速算扣除数 **留空**:算薪链路没有登记逐人专附数据,
 *     扣缴端会按员工自己填报的专附重算;留空 + 备注,比填 0 冒充"已核对"诚实;
 *   · 应纳税额 = 算薪逐人 income_tax,已缴税额 = 0(本期预扣),应补退 = 应纳税额。
 */

import { eq } from 'drizzle-orm'

import { db } from '../../db/index.js'
import { hrEmployee, hrPayrollItem, hrPayrollPeriod } from '@ihui/database'
import { AppError } from '../../errors/AppError.js'
import { fromCents, toCents } from './money.js'

export const IIT_TEMPLATE_VERSION = '扣缴端明细(通用列) v1'

/** 列顺序即扣缴端"正常工资薪金"导入页的阅读顺序,别随意调换。 */
export const IIT_COLUMNS = [
  '所得期间起',
  '所得期间止',
  '工号',
  '姓名',
  '证件类型',
  '证件号码',
  '收入额',
  '免税收入',
  '减除费用',
  '专项扣除',
  '专项附加扣除',
  '其他扣除',
  '应纳税所得额',
  '税率',
  '速算扣除数',
  '应纳税额',
  '减免税额',
  '已缴税额',
  '应补(退)税额',
  '备注',
] as const

export interface IitPayrollItemInput {
  employeeNo: string
  name: string
  idNumber: string | null
  grossPay: string
  insurancePersonal: string
  housingFundPersonal: string
  otherDeduction: string
  taxableIncome: string
  incomeTax: string
}

export interface IitExportRow {
  periodStart: string
  periodEnd: string
  employeeNo: string
  name: string
  idType: string
  idNumber: string
  income: string
  taxFreeIncome: string
  basicDeduction: string
  specialDeduction: string
  specialAdditionalDeduction: string
  otherDeduction: string
  taxableIncome: string
  taxRate: string
  quickDeduction: string
  taxAmount: string
  taxRelief: string
  paidTax: string
  refundable: string
  remark: string
}

export interface IitExportPayload {
  templateVersion: string
  period: string
  periodStart: string
  periodEnd: string
  headcount: number
  totals: { income: string; specialDeduction: string; taxableIncome: string; taxAmount: string }
  needsManualInput: string[]
  warnings: string[]
  rows: ReadonlyArray<IitExportRow>
}

const MONTHLY_BASIC_DEDUCTION_CENTS = 500_000 // 5000.00

/** 期间边界:YYYY-MM → 当月 1 日 / 当月最后一日(不依赖本地时区)。 */
export function iitPeriodBounds(period: string): { start: string; end: string } {
  const m = /^(\d{4})-(0[1-9]|1[0-2])$/.exec(period)
  if (!m) {
    throw new AppError(`所得期间须为 YYYY-MM,收到 ${period}`, 400, 'FIN_IIT_EXPORT_BAD_PERIOD')
  }
  const year = Number(m[1])
  const month = Number(m[2])
  const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate()
  const mm = String(month).padStart(2, '0')
  return { start: `${m[1]}-${mm}-01`, end: `${m[1]}-${mm}-${String(lastDay).padStart(2, '0')}` }
}

/**
 * 纯映射:工资明细 → 扣缴端行。证件号码缺失抛 409 并点名,不生成半份表。
 */
export function mapIitRows(items: ReadonlyArray<IitPayrollItemInput>, period: string): IitExportRow[] {
  const bounds = iitPeriodBounds(period)
  const missing = items.filter((i) => !i.idNumber || !i.idNumber.trim()).map((i) => `${i.name}(${i.employeeNo})`)
  if (missing.length > 0) {
    throw new AppError(
      `以下员工缺证件号码,扣缴端不收空证件号:${missing.join('、')};请先在人事档案补全再导出`,
      409,
      'FIN_IIT_EXPORT_ID_MISSING',
    )
  }
  return items.map((i) => {
    const specialCents = toCents(i.insurancePersonal) + toCents(i.housingFundPersonal)
    return {
      periodStart: bounds.start,
      periodEnd: bounds.end,
      employeeNo: i.employeeNo,
      name: i.name,
      idType: '居民身份证',
      idNumber: i.idNumber!.trim(),
      income: fromCents(toCents(i.grossPay)),
      taxFreeIncome: '0.00',
      basicDeduction: fromCents(MONTHLY_BASIC_DEDUCTION_CENTS),
      specialDeduction: fromCents(specialCents),
      specialAdditionalDeduction: '',
      otherDeduction: fromCents(toCents(i.otherDeduction)),
      taxableIncome: fromCents(toCents(i.taxableIncome)),
      taxRate: '',
      quickDeduction: '',
      taxAmount: fromCents(toCents(i.incomeTax)),
      taxRelief: '0.00',
      paidTax: '0.00',
      refundable: fromCents(toCents(i.incomeTax)),
      remark: '税额取算薪逐人累计预扣结果;专项附加扣除未在算薪登记,由扣缴端按员工填报重算',
    }
  })
}

/** 汇总 + 提醒。合计按行求和,与明细永远自洽。 */
export function summarizeIitRows(rows: ReadonlyArray<IitExportRow>, period: string): IitExportPayload {
  const bounds = iitPeriodBounds(period)
  let income = 0
  let special = 0
  let taxable = 0
  let tax = 0
  for (const r of rows) {
    income += toCents(r.income)
    special += toCents(r.specialDeduction)
    taxable += toCents(r.taxableIncome)
    tax += toCents(r.taxAmount)
  }
  return {
    templateVersion: IIT_TEMPLATE_VERSION,
    period,
    periodStart: bounds.start,
    periodEnd: bounds.end,
    headcount: rows.length,
    totals: {
      income: fromCents(income),
      specialDeduction: fromCents(special),
      taxableIncome: fromCents(taxable),
      taxAmount: fromCents(tax),
    },
    needsManualInput: ['专项附加扣除', '税率', '速算扣除数'],
    warnings: [
      '专项附加扣除留空:算薪未登记逐人专附,扣缴端会按员工自行填报数重算,税额以扣缴端为准',
      '本期已缴税额按 0 导出;若为补发/更正所属期,请在扣缴端改"已缴税额"后再申报',
    ],
    rows,
  }
}

function csvCell(v: string): string {
  return /[",\r\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v
}

/** CSV:UTF-8 BOM + CRLF,Excel 双击即正;列序与 IIT_COLUMNS 一致。 */
export function buildIitCsv(payload: IitExportPayload): string {
  const header = IIT_COLUMNS.join(',')
  const lines = payload.rows.map((r) =>
    [
      r.periodStart,
      r.periodEnd,
      r.employeeNo,
      r.name,
      r.idType,
      r.idNumber,
      r.income,
      r.taxFreeIncome,
      r.basicDeduction,
      r.specialDeduction,
      r.specialAdditionalDeduction,
      r.otherDeduction,
      r.taxableIncome,
      r.taxRate,
      r.quickDeduction,
      r.taxAmount,
      r.taxRelief,
      r.paidTax,
      r.refundable,
      r.remark,
    ]
      .map(csvCell)
      .join(','),
  )
  return `\uFEFF${[header, ...lines].join('\r\n')}\r\n`
}

/** 取数:只认 approved/paid 的当期批次;没有批次/没有明细一律 fail-closed。 */
export async function loadIitExport(period: string): Promise<IitExportPayload> {
  iitPeriodBounds(period)
  const [periodRow] = await db
    .select()
    .from(hrPayrollPeriod)
    .where(eq(hrPayrollPeriod.periodMonth, period))
  if (!periodRow || (periodRow.status !== 'approved' && periodRow.status !== 'paid')) {
    throw new AppError(
      `个税导出需要 ${period} 工资批次处于已批准/已发放(当前:${periodRow ? periodRow.status : '无批次'})`,
      409,
      'FIN_IIT_EXPORT_NO_PAYROLL',
    )
  }
  const items = await db
    .select({
      employeeNo: hrEmployee.employeeNo,
      name: hrEmployee.name,
      idNumber: hrEmployee.idNumber,
      grossPay: hrPayrollItem.grossPay,
      insurancePersonal: hrPayrollItem.insurancePersonal,
      housingFundPersonal: hrPayrollItem.housingFundPersonal,
      otherDeduction: hrPayrollItem.otherDeduction,
      taxableIncome: hrPayrollItem.taxableIncome,
      incomeTax: hrPayrollItem.incomeTax,
    })
    .from(hrPayrollItem)
    .innerJoin(hrEmployee, eq(hrEmployee.id, hrPayrollItem.employeeId))
    .where(eq(hrPayrollItem.periodId, periodRow.id))
    .orderBy(hrEmployee.employeeNo)
  if (items.length === 0) {
    throw new AppError(`${period} 工资批次已批准但没有明细行,无法导出`, 409, 'FIN_IIT_EXPORT_EMPTY')
  }
  return summarizeIitRows(mapIitRows(items, period), period)
}

/** 文件名:扣缴端_YYYY-MM.csv(中文名走 RFC 5987,ASCII 兜底 iit-YYYY-MM.csv)。 */
export function iitExportFilename(period: string): { ascii: string; utf8: string } {
  return { ascii: `iit-${period}.csv`, utf8: `扣缴端明细_${period}.csv` }
}
