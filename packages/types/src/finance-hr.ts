// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

/**
 * 财务、税务、人事业务枚举唯一词表。
 *
 * 各端只从这里取合法值与展示顺序，禁止再写第二份本地数组；
 * 文案键映射仍留在各端展示组件内（同一枚举可配不同翻译命名空间）。
 */

/** 会计科目类别（资产/负债/所有者权益/收入/费用/成本）。 */
export const FIN_ACCOUNT_CATEGORIES = [
  'asset',
  'liability',
  'equity',
  'revenue',
  'expense',
  'cost',
] as const
export type FinAccountCategory = (typeof FIN_ACCOUNT_CATEGORIES)[number]

/** 纳税申报周期。 */
export const TAX_FILING_CYCLES = ['monthly', 'quarterly', 'annual'] as const
export type TaxFilingCycle = (typeof TAX_FILING_CYCLES)[number]

/** 税种代码（键值同后端枚举，展示时不翻译代码本身）。 */
export const FIN_TAX_TYPES = [
  'VAT',
  'CIT',
  'IIT',
  'SURTAX',
  'STAMP',
  'CONSUMPTION',
  'PROPERTY',
  'LAND_USE',
  'VEHICLE_VESSEL',
  'CULTURE',
  'OTHER',
] as const
export type FinTaxType = (typeof FIN_TAX_TYPES)[number]

/** 人事数据导入类型（考勤数据导入接口的 importKind）。 */
export const HR_IMPORT_KINDS = ['attendance', 'leave', 'overtime', 'outgoing'] as const
export type HrImportKind = (typeof HR_IMPORT_KINDS)[number]

/** 劳动合同类型。 */
export const HR_CONTRACT_TYPES = ['fixed', 'indefinite', 'internship', 'parttime', 'labor'] as const
export type HrContractType = (typeof HR_CONTRACT_TYPES)[number]

/** 国标平台财务自动化目标 id 与展示顺序。 */
export const FINANCE_AUTOMATION_TARGETS = [
  'etax_invoice_ledger',
  'etax_vat_declaration',
  'etax_cit_quarterly',
  'etax_iit_declaration',
  'social_insurance',
  'medical_insurance',
  'bank_statement',
] as const
export type FinanceAutomationTargetId = (typeof FINANCE_AUTOMATION_TARGETS)[number]

/** 报税默认勾选集（与 ai-service `_AUTOMATION_DEFAULT_TARGETS.tax` 同源语义）。 */
export const FINANCE_AUTOMATION_DEFAULT_SELECTED = [
  'etax_vat_declaration',
  'etax_cit_quarterly',
  'etax_iit_declaration',
  'social_insurance',
  'medical_insurance',
] as const satisfies readonly FinanceAutomationTargetId[]
