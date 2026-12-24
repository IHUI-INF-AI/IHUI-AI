// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 单位社保业务台共享的类型、常量与工具(2026-12-14)。
 * 从 unit-workbench.tsx 拆出:单文件行数门要求新增文件小于 800 行。
 */

import { localMonthKey } from '@/lib/date-utils'

export const BASE = '/api/social-insurance/unit/workbench'

export type TabKey = 'employees' | 'wage' | 'declare' | 'vouchers' | 'official'

export const TAB_ITEMS: { key: TabKey; label: string }[] = [
  { key: 'employees', label: 'tabEmployees' },
  { key: 'wage', label: 'tabWage' },
  { key: 'declare', label: 'tabDeclare' },
  { key: 'vouchers', label: 'tabVouchers' },
  { key: 'official', label: 'tabOfficial' },
]

export const INSURANCE_OPTIONS = [
  { key: 'pension', label: 'insurancePension' },
  { key: 'medical', label: 'insuranceMedical' },
  { key: 'injury', label: 'insuranceInjury' },
  { key: 'unemployment', label: 'insuranceUnemployment' },
  { key: 'maternity', label: 'insuranceMaternity' },
] as const

export const WAGE_KINDS = [
  { key: 'annual', label: 'wageAnnual' },
  { key: 'adjust', label: 'wageAdjust' },
  { key: 'monthly', label: 'wageMonthly' },
] as const

export const WAGE_KINDS = [
  { key: 'annual', label: '年度缴费工资申报' },
  { key: 'adjust', label: '年度缴费工资调整' },
  { key: 'monthly', label: '月度缴费工资申报' },
] as const

export interface EmployeeRow {
  id: string
  unitNo: string
  employeeNo: string
  name: string
  idCard: string
  phone: string
  groupName: string
  socialOrg: string
  insuranceTypes: string[]
  insuranceLabels: string[]
  status: string
  statusLabel: string
  joinedMonth: string | null
  leftMonth: string | null
  wageBase: string
  wageEffectiveMonth: string | null
  note: string | null
}

export interface WageDeclarationRow {
  id: string
  periodMonth: string
  kind: string
  kindLabel: string
  status: string
  itemCount: number
  officialRef: string | null
  message: string | null
}

export interface WageItem {
  id: string
  employeeName: string
  employeeNo: string
  wageBase: string
  previousWage: string | null
  effectiveMonth: string | null
}

export interface DeclarationRow {
  id: string
  periodMonth: string
  kind: string
  status: string
  statusLabel: string
  personCount: number
  pensionAmount: string
  medicalAmount: string
  injuryAmount: string
  unemploymentAmount: string
  totalAmount: string
  officialRef: string | null
  note: string | null
}

export interface PaymentRow {
  id: string
  periodMonth: string
  method: string
  methodLabel: string
  status: string
  statusLabel: string
  amount: string
  serialNo: string | null
}

export interface CertificateRow {
  id: string
  periodMonth: string | null
  kind: string
  kindLabel: string
  source: string
  sourceLabel: string
  employeeName: string | null
  sha256: string | null
  note: string | null
}

export interface AgreementRow {
  id: string
  bankName: string
  accountName: string
  accountNo: string
  taxOrg: string
  status: string
  statusLabel: string
  signedAt: string | null
}

export interface Overview {
  period: string
  activeCount: number
  stoppedCount: number
  declarations: DeclarationRow[]
  payments: PaymentRow[]
  certificates: CertificateRow[]
  wageDeclarations: WageDeclarationRow[]
  agreements: AgreementRow[]
  activeAgreementCount: number
}

export function thisMonth(): string {
  return localMonthKey(new Date()) ?? ''
}

export function money(value: string | null | undefined): string {
  return Number(value ?? 0).toFixed(2)
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠