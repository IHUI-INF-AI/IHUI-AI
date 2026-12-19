// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 单位社保办理包(2026-12-14)。
 *
 * 目标不是再造一个“申报按钮”,而是把单位社保办理前必须核对的事实一次算清:
 *   · 人:在职员工、当月增员/减员/基数调整；
 *   · 钱:逐人社保/公积金基数、单位与个人应缴、五险分项合计；
 *   · 口径:参保地当年度费率、基数上下限、缺项与超限；
 *   · 边界:官方申报/缴费/证明仍走电子税务局或客户端,本模块只产底稿与阻断项。
 *
 * 真实申报以人社/医保/税务核定为准；本模块不联网、不代报、不代缴。
 */
import { centsToYuanString as money } from '@ihui/shared/utils/number-format'
import { and, desc, eq, gte, inArray, isNull, lte, or } from 'drizzle-orm'

import {
  hrEmployee,
  hrInsuranceRateConfig,
  hrSalaryConfig,
  hrSocialInsuranceChange,
} from '@ihui/database'
import { db } from '../db/index.js'

export type UnitPackageCheckLevel = 'block' | 'warn'

export interface UnitPackageCheck {
  code: string
  level: UnitPackageCheckLevel
  message: string
  employeeIds?: string[]
}

export interface UnitPackageAmounts {
  pensionEmployer: string
  pensionEmployee: string
  medicalEmployer: string
  medicalEmployee: string
  unemploymentEmployer: string
  unemploymentEmployee: string
  injuryEmployer: string
  fundEmployer: string
  fundEmployee: string
  employeeTotal: string
  employerTotal: string
  total: string
}

export interface UnitPackageEmployeeInput {
  id: string
  employeeNo: string
  name: string
  idNumber: string | null
  hireDate: string | null
  status: string
}

export interface UnitPackageChangeInput {
  employeeId: string
  changeType: string
  status: string
  regionName: string | null
  insuranceBase: string | null
  fundBase: string | null
  platformRef: string | null
}

export interface UnitPackageSalaryInput {
  employeeId: string
  insuranceBase: string | null
  effectiveFrom: string
  effectiveTo: string | null
}

export interface UnitPackageRateInput {
  regionName: string
  effectiveYear: number
  pensionEmployer: string | null
  pensionPersonal: string | null
  unemploymentEmployer: string | null
  unemploymentPersonal: string | null
  medicalEmployer: string | null
  medicalPersonal: string | null
  injuryEmployer: string | null
  housingFundRate: string | null
  insuranceBaseMin: string | null
  insuranceBaseMax: string | null
  fundBaseMin: string | null
  fundBaseMax: string | null
}

export interface UnitPackageEmployee {
  id: string
  employeeNo: string
  name: string
  idNumberMasked: string | null
  hireDate: string | null
  status: string
  changeType: string | null
  changeStatus: string | null
  regionName: string | null
  insuranceBase: string | null
  fundBase: string | null
  baseSource: 'change' | 'salary' | 'none'
  payable: boolean
  amounts: UnitPackageAmounts | null
  issues: string[]
}

export interface UnitPackageSummary {
  activeCount: number
  payableCount: number
  employeeTotal: string
  employerTotal: string
  total: string
  byInsurance: {
    pension: { employee: string; employer: string }
    medical: { employee: string; employer: string }
    unemployment: { employee: string; employer: string }
    injury: { employee: string; employer: string }
    fund: { employee: string; employer: string }
  }
}

export interface UnitPackageCapability {
  key: string
  label: string
  status: 'ready' | 'blocked' | 'manual'
  detail: string
}

export interface UnitPackage {
  period: string
  region: string | null
  rateYear: number
  generatedAt: string
  headcount: number
  employees: UnitPackageEmployee[]
  changes: Array<{
    employeeId: string
    name: string
    employeeNo: string
    changeType: string
    status: string
    platformRef: string | null
  }>
  summary: UnitPackageSummary
  checks: UnitPackageCheck[]
  capabilities: UnitPackageCapability[]
  disclaimer: string
}

const SOCIAL_RATE_FIELDS = [
  'pensionEmployer',
  'pensionPersonal',
  'unemploymentEmployer',
  'unemploymentPersonal',
  'medicalEmployer',
  'medicalPersonal',
  'injuryEmployer',
] as const

const RATE_LABELS: Record<(typeof SOCIAL_RATE_FIELDS)[number], string> = {
  pensionEmployer: '养老单位',
  pensionPersonal: '养老个人',
  unemploymentEmployer: '失业单位',
  unemploymentPersonal: '失业个人',
  medicalEmployer: '医疗单位',
  medicalPersonal: '医疗个人',
  injuryEmployer: '工伤单位',
}

const DISCLAIMER =
  '本办理包是内部核对底稿,不代替官方申报。真实申报、缴费、完税/缴费证明仍走吉林省电子税务局或单位社保费管理客户端;金额以人社、医保、税务核定为准。'

export function monthBounds(period: string): { start: string; end: string } {
  const [year, month] = period.split('-').map(Number)
  if (!year || !month) throw new Error(`账期格式错误: ${period}`)
  const end = new Date(Date.UTC(year, month, 0)).toISOString().slice(0, 10)
  return { start: `${period}-01`, end }
}

function toNumber(value: string | null | undefined): number | null {
  if (value === null || value === undefined || value === '') return null
  const n = Number(value)
  return Number.isFinite(n) ? n : null
}


function rateCents(baseYuan: number, rate: number): number {
  return Math.round(baseYuan * 100 * rate)
}

function maskIdNumber(value: string | null): string | null {
  const s = (value ?? '').trim()
  return s.length >= 4 ? `****${s.slice(-4)}` : null
}

function pickSalary(
  employeeId: string,
  salaries: UnitPackageSalaryInput[],
  periodStart: string,
  periodEnd: string,
): UnitPackageSalaryInput | null {
  return (
    salaries
      .filter(
        (row) =>
          row.employeeId === employeeId &&
          row.effectiveFrom <= periodEnd &&
          (row.effectiveTo === null || row.effectiveTo >= periodStart),
      )
      .sort((a, b) => b.effectiveFrom.localeCompare(a.effectiveFrom))[0] ?? null
  )
}

function pickChange(
  employeeId: string,
  changes: UnitPackageChangeInput[],
): UnitPackageChangeInput | null {
  const rank: Record<string, number> = { adjust: 3, increase: 2, decrease: 1 }
  return (
    changes
      .filter((row) => row.employeeId === employeeId)
      .sort((a, b) => (rank[b.changeType] ?? 0) - (rank[a.changeType] ?? 0))[0] ?? null
  )
}

export function computeAmounts(
  base: number,
  fundBase: number,
  rate: UnitPackageRateInput | null,
): UnitPackageAmounts | null {
  if (!rate) return null
  const r = (key: keyof UnitPackageRateInput): number => {
    const raw = rate[key]
    return typeof raw === 'string' ? Number(raw) || 0 : 0
  }
  const pensionEmployer = rateCents(base, r('pensionEmployer'))
  const pensionEmployee = rateCents(base, r('pensionPersonal'))
  const medicalEmployer = rateCents(base, r('medicalEmployer'))
  const medicalEmployee = rateCents(base, r('medicalPersonal'))
  const unemploymentEmployer = rateCents(base, r('unemploymentEmployer'))
  const unemploymentEmployee = rateCents(base, r('unemploymentPersonal'))
  const injuryEmployer = rateCents(base, r('injuryEmployer'))
  const fundEmployer = rateCents(fundBase, r('housingFundRate'))
  const fundEmployee = rateCents(fundBase, r('housingFundRate'))
  const employeeTotal = pensionEmployee + medicalEmployee + unemploymentEmployee + fundEmployee
  const employerTotal =
    pensionEmployer + medicalEmployer + unemploymentEmployer + injuryEmployer + fundEmployer
  return {
    pensionEmployer: money(pensionEmployer),
    pensionEmployee: money(pensionEmployee),
    medicalEmployer: money(medicalEmployer),
    medicalEmployee: money(medicalEmployee),
    unemploymentEmployer: money(unemploymentEmployer),
    unemploymentEmployee: money(unemploymentEmployee),
    injuryEmployer: money(injuryEmployer),
    fundEmployer: money(fundEmployer),
    fundEmployee: money(fundEmployee),
    employeeTotal: money(employeeTotal),
    employerTotal: money(employerTotal),
    total: money(employeeTotal + employerTotal),
  }
}

function sumAmounts(rows: UnitPackageEmployee[]): UnitPackageSummary {
  const totals = {
    pension: { employee: 0, employer: 0 },
    medical: { employee: 0, employer: 0 },
    unemployment: { employee: 0, employer: 0 },
    injury: { employee: 0, employer: 0 },
    fund: { employee: 0, employer: 0 },
  }
  let employeeTotal = 0
  let employerTotal = 0
  for (const row of rows) {
    const a = row.amounts
    if (!a) continue
    const cents = (v: string) => Math.round(Number(v) * 100)
    totals.pension.employee += cents(a.pensionEmployee)
    totals.pension.employer += cents(a.pensionEmployer)
    totals.medical.employee += cents(a.medicalEmployee)
    totals.medical.employer += cents(a.medicalEmployer)
    totals.unemployment.employee += cents(a.unemploymentEmployee)
    totals.unemployment.employer += cents(a.unemploymentEmployer)
    totals.injury.employer += cents(a.injuryEmployer)
    totals.fund.employee += cents(a.fundEmployee)
    totals.fund.employer += cents(a.fundEmployer)
    employeeTotal += cents(a.employeeTotal)
    employerTotal += cents(a.employerTotal)
  }
  return {
    activeCount: rows.filter((row) => row.status === 'active').length,
    payableCount: rows.filter((row) => row.payable && row.amounts).length,
    employeeTotal: money(employeeTotal),
    employerTotal: money(employerTotal),
    total: money(employeeTotal + employerTotal),
    byInsurance: {
      pension: {
        employee: money(totals.pension.employee),
        employer: money(totals.pension.employer),
      },
      medical: {
        employee: money(totals.medical.employee),
        employer: money(totals.medical.employer),
      },
      unemployment: {
        employee: money(totals.unemployment.employee),
        employer: money(totals.unemployment.employer),
      },
      injury: { employee: money(0), employer: money(totals.injury.employer) },
      fund: { employee: money(totals.fund.employee), employer: money(totals.fund.employer) },
    },
  }
}

export function buildUnitPackage(input: {
  period: string
  region?: string | null
  employees: UnitPackageEmployeeInput[]
  changes: UnitPackageChangeInput[]
  salaries: UnitPackageSalaryInput[]
  rate: UnitPackageRateInput | null
}): UnitPackage {
  const { start, end } = monthBounds(input.period)
  const active = input.employees.filter((row) => row.status === 'active')
  const activeIds = new Set(active.map((row) => row.id))
  const changedIds = new Set(input.changes.map((row) => row.employeeId))
  const candidates = input.employees.filter(
    (row) => activeIds.has(row.id) || changedIds.has(row.id),
  )

  const missingId: string[] = []
  const missingBase: string[] = []
  const outOfRange: string[] = []
  const regionMismatch: string[] = []
  const missingFundRate: string[] = []
  const rate = input.rate

  const employees: UnitPackageEmployee[] = candidates
    .map((employee) => {
      const change = pickChange(employee.id, input.changes)
      const salary = pickSalary(employee.id, input.salaries, start, end)
      const changeBase = toNumber(change?.insuranceBase)
      const salaryBase = toNumber(salary?.insuranceBase)
      const base = changeBase ?? salaryBase
      const fundBase = toNumber(change?.fundBase) ?? base
      const source: UnitPackageEmployee['baseSource'] =
        changeBase !== null ? 'change' : salaryBase !== null ? 'salary' : 'none'
      const payable = employee.status === 'active' && change?.changeType !== 'decrease'
      const issues: string[] = []
      if (!employee.idNumber) {
        missingId.push(employee.id)
        issues.push('缺证件号')
      }
      if (base === null || base <= 0) {
        missingBase.push(employee.id)
        issues.push('缺社保基数')
      }
      if (rate && base !== null) {
        const min = toNumber(rate.insuranceBaseMin)
        const max = toNumber(rate.insuranceBaseMax)
        if ((min !== null && base < min) || (max !== null && base > max)) {
          outOfRange.push(employee.id)
          issues.push(`社保基数 ${base} 超出 ${min ?? '—'}~${max ?? '—'}`)
        }
      }
      if (rate && fundBase !== null) {
        const min = toNumber(rate.fundBaseMin)
        const max = toNumber(rate.fundBaseMax)
        if ((min !== null && fundBase < min) || (max !== null && fundBase > max)) {
          outOfRange.push(employee.id)
          issues.push(`公积金基数 ${fundBase} 超出 ${min ?? '—'}~${max ?? '—'}`)
        }
      }
      if (change?.regionName && rate && change.regionName !== rate.regionName) {
        regionMismatch.push(employee.id)
        issues.push(`参保地 ${change.regionName} 与费率地区 ${rate.regionName} 不一致`)
      }
      if (rate && rate.housingFundRate === null) {
        missingFundRate.push(employee.id)
        issues.push('公积金费率未配置')
      }
      const amounts =
        payable && base !== null && base > 0 && rate
          ? computeAmounts(base, fundBase ?? base, rate)
          : null
      return {
        id: employee.id,
        employeeNo: employee.employeeNo,
        name: employee.name,
        idNumberMasked: maskIdNumber(employee.idNumber),
        hireDate: employee.hireDate,
        status: employee.status,
        changeType: change?.changeType ?? null,
        changeStatus: change?.status ?? null,
        regionName: change?.regionName ?? rate?.regionName ?? input.region ?? null,
        insuranceBase: base === null ? null : base.toFixed(2),
        fundBase: fundBase === null ? null : fundBase.toFixed(2),
        baseSource: source,
        payable,
        amounts,
        issues,
      }
    })
    .sort((a, b) => a.employeeNo.localeCompare(b.employeeNo))

  const checks: UnitPackageCheck[] = []
  if (active.length === 0) {
    checks.push({
      code: 'NO_ACTIVE_EMPLOYEE',
      level: 'block',
      message: '没有在职员工,无法生成单位社保办理包',
    })
  }
  if (missingId.length) {
    checks.push({
      code: 'MISSING_ID_NUMBER',
      level: 'block',
      message: `${missingId.length} 人缺证件号,官方申报无法通过实名校验`,
      employeeIds: missingId,
    })
  }
  if (missingBase.length) {
    checks.push({
      code: 'MISSING_INSURANCE_BASE',
      level: 'block',
      message: `${missingBase.length} 人缺社保基数,请先在薪资配置或增减员台账补录`,
      employeeIds: missingBase,
    })
  }
  if (!rate) {
    checks.push({
      code: 'MISSING_RATE_CONFIG',
      level: 'block',
      message: `未找到 ${input.period.slice(0, 4)} 年参保地费率配置,无法测算应缴`,
    })
  } else {
    const missing = SOCIAL_RATE_FIELDS.filter((key) => rate[key] === null)
    if (missing.length) {
      checks.push({
        code: 'MISSING_RATE_FIELD',
        level: 'block',
        message: `费率缺项: ${missing.map((key) => RATE_LABELS[key]).join('、')}`,
      })
    }
    if (missingFundRate.length) {
      checks.push({
        code: 'MISSING_FUND_RATE',
        level: 'warn',
        message: `${missingFundRate.length} 人公积金费率未配置,公积金按 0 展示`,
        employeeIds: missingFundRate,
      })
    }
  }
  if (outOfRange.length) {
    const unique = [...new Set(outOfRange)]
    checks.push({
      code: 'BASE_OUT_OF_RANGE',
      level: 'block',
      message: `${unique.length} 人基数超出当地上下限,请先调整基数`,
      employeeIds: unique,
    })
  }
  if (regionMismatch.length) {
    checks.push({
      code: 'REGION_MISMATCH',
      level: 'warn',
      message: `${regionMismatch.length} 人增减员台账参保地与费率地区不一致`,
      employeeIds: regionMismatch,
    })
  }
  const pendingChanges = input.changes.filter((row) => row.status === 'pending')
  if (pendingChanges.length) {
    checks.push({
      code: 'PENDING_CHANGES',
      level: 'warn',
      message: `${pendingChanges.length} 条增减员仍待平台申报,申报前先处理`,
    })
  }

  const summary = sumAmounts(employees)
  const ready = checks.every((check) => check.level !== 'block')
  const capabilities: UnitPackageCapability[] = [
    {
      key: 'roster',
      label: '参保人员与增减员',
      status: 'ready',
      detail: '员工主档 + 当月增员/减员/基数调整台账',
    },
    {
      key: 'wage_declaration',
      label: '缴费工资申报底稿',
      status: ready ? 'ready' : 'blocked',
      detail: '逐人基数、上下限校验和应缴测算;官方提交仍在电子税务局/客户端',
    },
    {
      key: 'declaration',
      label: '社保费申报测算',
      status: ready ? 'ready' : 'blocked',
      detail: '五险分项与单位/个人合计;最终申报需人确认',
    },
    {
      key: 'payment',
      label: '费款缴纳',
      status: 'manual',
      detail: '本系统不代扣、不代付;缴费在官方渠道完成',
    },
    {
      key: 'proof',
      label: '缴费凭证/证明',
      status: 'manual',
      detail: '从官方页面下载后回填凭证号,本系统只留台账',
    },
  ]

  return {
    period: input.period,
    region: rate?.regionName ?? input.region ?? null,
    rateYear: rate?.effectiveYear ?? Number(input.period.slice(0, 4)),
    generatedAt: new Date().toISOString(),
    headcount: active.length,
    employees,
    changes: input.changes.map((row) => {
      const employee = input.employees.find((item) => item.id === row.employeeId)
      return {
        employeeId: row.employeeId,
        name: employee?.name ?? '未知员工',
        employeeNo: employee?.employeeNo ?? '',
        changeType: row.changeType,
        status: row.status,
        platformRef: row.platformRef,
      }
    }),
    summary,
    checks,
    capabilities,
    disclaimer: DISCLAIMER,
  }
}

export async function loadUnitPackage(period: string, region?: string): Promise<UnitPackage> {
  const year = Number(period.slice(0, 4))
  const { start, end } = monthBounds(period)
  const rateWhere = [
    eq(hrInsuranceRateConfig.enabled, true),
    eq(hrInsuranceRateConfig.effectiveYear, year),
  ]
  if (region) rateWhere.push(eq(hrInsuranceRateConfig.regionName, region))
  const [rateRow] = await db
    .select()
    .from(hrInsuranceRateConfig)
    .where(and(...rateWhere))
    .orderBy(desc(hrInsuranceRateConfig.updatedAt))
    .limit(1)

  const employeeRows = await db
    .select({
      id: hrEmployee.id,
      employeeNo: hrEmployee.employeeNo,
      name: hrEmployee.name,
      idNumber: hrEmployee.idNumber,
      hireDate: hrEmployee.hireDate,
      status: hrEmployee.status,
    })
    .from(hrEmployee)
    .where(isNull(hrEmployee.deletedAt))
    .orderBy(hrEmployee.employeeNo)
    .limit(2000)

  const ids = employeeRows.map((row) => row.id)
  const changeRows = ids.length
    ? await db
        .select({
          employeeId: hrSocialInsuranceChange.employeeId,
          changeType: hrSocialInsuranceChange.changeType,
          status: hrSocialInsuranceChange.status,
          regionName: hrSocialInsuranceChange.regionName,
          insuranceBase: hrSocialInsuranceChange.insuranceBase,
          fundBase: hrSocialInsuranceChange.fundBase,
          platformRef: hrSocialInsuranceChange.platformRef,
        })
        .from(hrSocialInsuranceChange)
        .where(
          and(
            inArray(hrSocialInsuranceChange.employeeId, ids),
            eq(hrSocialInsuranceChange.effectiveMonth, period),
          ),
        )
        .limit(2000)
    : []

  const salaryRows = ids.length
    ? await db
        .select({
          employeeId: hrSalaryConfig.employeeId,
          insuranceBase: hrSalaryConfig.insuranceBase,
          effectiveFrom: hrSalaryConfig.effectiveFrom,
          effectiveTo: hrSalaryConfig.effectiveTo,
        })
        .from(hrSalaryConfig)
        .where(
          and(
            inArray(hrSalaryConfig.employeeId, ids),
            lte(hrSalaryConfig.effectiveFrom, end),
            or(isNull(hrSalaryConfig.effectiveTo), gte(hrSalaryConfig.effectiveTo, start)),
          ),
        )
        .limit(5000)
    : []

  return buildUnitPackage({
    period,
    region: region ?? rateRow?.regionName ?? null,
    employees: employeeRows,
    changes: changeRows,
    salaries: salaryRows,
    rate: rateRow ?? null,
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
