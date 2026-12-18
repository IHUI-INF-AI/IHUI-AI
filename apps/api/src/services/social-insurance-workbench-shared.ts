// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 单位社保业务台的标签、类型与金额工具(2026-12-14)。
 * 从 social-insurance-workbench.ts 拆出:单文件行数门要求新增文件小于 800 行。
 */

export const INSURANCE_TYPE_LABELS: Record<string, string> = {
  pension: '企业职工基本养老保险',
  medical: '职工基本医疗保险',
  injury: '工伤保险',
  unemployment: '失业保险',
  maternity: '生育保险',
}

export const EMPLOYEE_STATUS_LABELS: Record<string, string> = {
  active: '参保中',
  stopped: '停止缴费',
}

export const WAGE_KIND_LABELS: Record<string, string> = {
  annual: '年度缴费工资申报',
  adjust: '年度缴费工资调整',
  monthly: '月度缴费工资申报',
}

export const DECLARATION_STATUS_LABELS: Record<string, string> = {
  draft: '待申报',
  declared: '已申报',
  paid: '已缴款',
  void: '已作废',
}

export const PAYMENT_STATUS_LABELS: Record<string, string> = {
  pending: '待缴款',
  succeeded: '缴款成功',
  failed: '缴款失败',
}

export const CERTIFICATE_KIND_LABELS: Record<string, string> = {
  tax_proof: '税收完税证明',
  unit_records: '单位缴费记录',
  employee_records: '职工缴费记录',
  insurance_proof: '参保缴费证明',
}

export const AGREEMENT_STATUS_LABELS: Record<string, string> = {
  pending: '待验证',
  active: '有效',
  invalid: '已失效',
}

export const MAX_EMPLOYEES = 2000

export interface EmployeeInput {
  unitNo?: string
  employeeNo?: string
  name: string
  idCard?: string
  phone?: string
  groupName?: string
  socialOrg?: string
  insuranceTypes?: string[]
  status?: string
  joinedMonth?: string | null
  leftMonth?: string | null
  wageBase?: string | number
  wageEffectiveMonth?: string | null
  note?: string | null
}

export function clean(value: string | null | undefined): string {
  return (value ?? '').trim()
}

export function money(value: number): string {
  return (Math.round(value * 100) / 100).toFixed(2)
}

export function num(value: string | number | null | undefined): number {
  const n = Number(value ?? 0)
  return Number.isFinite(n) ? n : 0
}

export function normalizeEmployee(input: EmployeeInput) {
  const insuranceTypes = (input.insuranceTypes ?? [])
    .map((item) => clean(item))
    .filter((item) => Object.hasOwn(INSURANCE_TYPE_LABELS, item))
  return {
    unitNo: clean(input.unitNo),
    employeeNo: clean(input.employeeNo),
    name: clean(input.name),
    idCard: clean(input.idCard),
    phone: clean(input.phone),
    groupName: clean(input.groupName),
    socialOrg: clean(input.socialOrg),
    insuranceTypes,
    status: input.status === 'stopped' ? 'stopped' : 'active',
    joinedMonth: input.joinedMonth ? clean(input.joinedMonth) : null,
    leftMonth: input.leftMonth ? clean(input.leftMonth) : null,
    wageBase: money(Math.max(0, num(input.wageBase))),
    wageEffectiveMonth: input.wageEffectiveMonth ? clean(input.wageEffectiveMonth) : null,
    note: input.note ?? null,
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
