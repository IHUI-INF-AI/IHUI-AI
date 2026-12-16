// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 单位社保业务台(2026-12-14)。
 *
 * 目标是把「社保费管理客户端」里企业每天真正要干的活搬到本系统:
 *   人 —— 职工参保档案(分组、批量导入导出、本月新增/停缴清单);
 *   钱 —— 缴费工资申报(年度/调整/月度) → 应缴测算 → 社保费申报 → 缴款;
 *   票 —— 完税证明与缴费/参保记录归档(只收官方原件)。
 *
 * 与官方渠道的分工:本层负责业务数据、计算与台账;真实提交仍由
 * social-insurance-official-job 在内置浏览器的已登录页面上完成。
 * 金额计算的唯一实现仍来自 social-insurance-unit-package 的 computeAmounts,
 * 这里不另写一套费率公式(§6 单一真相源)。
 */

import { and, asc, desc, eq, ilike, or } from 'drizzle-orm'

import { db } from '../db/index.js'
import { hrInsuranceRateConfig } from '@ihui/database'

import { computeAmounts, loadUnitPackage } from './social-insurance-unit-package.js'
import {
  socialInsuranceDeclaration,
  socialInsuranceEmployee,
  socialInsuranceWageDeclaration,
  socialInsuranceWageItem,
} from './social-insurance-tables.js'
import {
  DECLARATION_STATUS_LABELS,
  EMPLOYEE_STATUS_LABELS,
  INSURANCE_TYPE_LABELS,
  MAX_EMPLOYEES,
  WAGE_KIND_LABELS,
  clean,
  money,
  num,
  normalizeEmployee,
} from './social-insurance-workbench-shared.js'
import type { EmployeeInput } from './social-insurance-workbench-shared.js'

export * from './social-insurance-workbench-shared.js'

/* ── 职工参保档案 ───────────────────────────────────────────── */

export async function listEmployees(
  query: {
    q?: string
    status?: string
    group?: string
  } = {},
) {
  const where = [eq(socialInsuranceEmployee.enabled, true)]
  if (query.status === 'active' || query.status === 'stopped') {
    where.push(eq(socialInsuranceEmployee.status, query.status))
  }
  if (query.group) where.push(eq(socialInsuranceEmployee.groupName, clean(query.group)))
  const keyword = clean(query.q)
  if (keyword) {
    const like = `%${keyword}%`
    const hit = or(
      ilike(socialInsuranceEmployee.name, like),
      ilike(socialInsuranceEmployee.employeeNo, like),
      ilike(socialInsuranceEmployee.phone, like),
      ilike(socialInsuranceEmployee.idCard, like),
    )
    if (hit) where.push(hit)
  }
  const rows = await db
    .select()
    .from(socialInsuranceEmployee)
    .where(and(...where))
    .orderBy(asc(socialInsuranceEmployee.groupName), asc(socialInsuranceEmployee.employeeNo))
    .limit(MAX_EMPLOYEES)
  return rows.map((row) => ({
    ...row,
    insuranceLabels: row.insuranceTypes.map((item) => INSURANCE_TYPE_LABELS[item] ?? item),
    statusLabel: EMPLOYEE_STATUS_LABELS[row.status] ?? row.status,
  }))
}

export async function createEmployee(input: EmployeeInput, operatorId: string | null) {
  const values = normalizeEmployee(input)
  if (!values.name) throw new Error('职工姓名不能为空')
  const [row] = await db
    .insert(socialInsuranceEmployee)
    .values({ ...values, createdBy: operatorId })
    .returning()
  return row
}

export async function updateEmployee(
  id: string,
  input: Partial<EmployeeInput>,
  _operatorId: string | null,
) {
  const patch: Record<string, unknown> = { updatedAt: new Date() }
  if (input.unitNo !== undefined) patch.unitNo = clean(input.unitNo)
  if (input.employeeNo !== undefined) patch.employeeNo = clean(input.employeeNo)
  if (input.name !== undefined) {
    const name = clean(input.name)
    if (!name) throw new Error('职工姓名不能为空')
    patch.name = name
  }
  if (input.idCard !== undefined) patch.idCard = clean(input.idCard)
  if (input.phone !== undefined) patch.phone = clean(input.phone)
  if (input.groupName !== undefined) patch.groupName = clean(input.groupName)
  if (input.socialOrg !== undefined) patch.socialOrg = clean(input.socialOrg)
  if (input.insuranceTypes !== undefined) {
    patch.insuranceTypes = input.insuranceTypes.filter((item) =>
      Object.hasOwn(INSURANCE_TYPE_LABELS, item),
    )
  }
  if (input.status !== undefined) patch.status = input.status === 'stopped' ? 'stopped' : 'active'
  if (input.joinedMonth !== undefined) patch.joinedMonth = input.joinedMonth || null
  if (input.leftMonth !== undefined) patch.leftMonth = input.leftMonth || null
  if (input.wageBase !== undefined) patch.wageBase = money(Math.max(0, num(input.wageBase)))
  if (input.wageEffectiveMonth !== undefined) {
    patch.wageEffectiveMonth = input.wageEffectiveMonth || null
  }
  if (input.note !== undefined) patch.note = input.note ?? null
  const [row] = await db
    .update(socialInsuranceEmployee)
    .set(patch)
    .where(eq(socialInsuranceEmployee.id, id))
    .returning()
  if (!row) throw new Error('职工档案不存在')
  return row
}

/** 停缴而不是删档:客户端也只停止缴费,历史记录要留 */
export async function stopEmployee(id: string, leftMonth: string | null) {
  const [row] = await db
    .update(socialInsuranceEmployee)
    .set({
      status: 'stopped',
      leftMonth: leftMonth || null,
      enabled: false,
      updatedAt: new Date(),
    })
    .where(eq(socialInsuranceEmployee.id, id))
    .returning()
  if (!row) throw new Error('职工档案不存在')
  return row
}

export async function importEmployees(rows: EmployeeInput[], operatorId: string | null) {
  let created = 0
  let updated = 0
  let skipped = 0
  for (const raw of rows) {
    const values = normalizeEmployee(raw)
    if (!values.name) {
      skipped += 1
      continue
    }
    if (!values.employeeNo) {
      await db.insert(socialInsuranceEmployee).values({ ...values, createdBy: operatorId })
      created += 1
      continue
    }
    const existing = await db
      .select()
      .from(socialInsuranceEmployee)
      .where(
        and(
          eq(socialInsuranceEmployee.unitNo, values.unitNo),
          eq(socialInsuranceEmployee.employeeNo, values.employeeNo),
        ),
      )
      .limit(1)
    if (existing[0]) {
      const current = existing[0]
      // 先取现值按键比较，只有真变化的字段（或尚未启用）才写库并推进 updatedAt。
      const record = current as unknown as Record<string, unknown>
      const changed: Partial<typeof socialInsuranceEmployee.$inferInsert> = {}
      for (const [key, value] of Object.entries(values)) {
        const prev = record[key]
        const same =
          Object.is(prev, value) ||
          (typeof prev === 'object' &&
            prev !== null &&
            typeof value === 'object' &&
            value !== null &&
            JSON.stringify(prev) === JSON.stringify(value))
        if (!same) (changed as Record<string, unknown>)[key] = value
      }
      if (current.enabled !== true) changed.enabled = true
      if (Object.keys(changed).length > 0) {
        await db
          .update(socialInsuranceEmployee)
          .set({ ...changed, updatedAt: new Date() })
          .where(eq(socialInsuranceEmployee.id, current.id))
      }
      updated += 1
    } else {
      await db.insert(socialInsuranceEmployee).values({ ...values, createdBy: operatorId })
      created += 1
    }
  }
  return { created, updated, skipped, total: rows.length }
}

/** 导出成客户端同款的制表符文本,直接可贴进 Excel */
export async function exportEmployees(): Promise<string> {
  const rows = await listEmployees({})
  const header = [
    '单位编号',
    '人员编号',
    '姓名',
    '证件号码',
    '手机号',
    '分组',
    '社保经办机构',
    '参保状态',
    '参保险种',
    '缴费工资',
    '工资生效月份',
    '参保月份',
    '停缴月份',
  ].join('\t')
  const lines = rows.map((row) =>
    [
      row.unitNo,
      row.employeeNo,
      row.name,
      row.idCard,
      row.phone,
      row.groupName,
      row.socialOrg,
      row.statusLabel,
      row.insuranceLabels.join('、'),
      row.wageBase,
      row.wageEffectiveMonth ?? '',
      row.joinedMonth ?? '',
      row.leftMonth ?? '',
    ].join('\t'),
  )
  return [header, ...lines].join('\n')
}

/* ── 缴费工资申报 ───────────────────────────────────────────── */

export async function listWageDeclarations(period?: string) {
  const rows = period
    ? await db
        .select()
        .from(socialInsuranceWageDeclaration)
        .where(eq(socialInsuranceWageDeclaration.periodMonth, period))
        .orderBy(desc(socialInsuranceWageDeclaration.createdAt))
        .limit(50)
    : await db
        .select()
        .from(socialInsuranceWageDeclaration)
        .orderBy(desc(socialInsuranceWageDeclaration.periodMonth))
        .limit(50)
  return rows.map((row) => ({
    ...row,
    kindLabel: WAGE_KIND_LABELS[row.kind] ?? row.kind,
  }))
}

export async function createWageDeclaration(input: {
  periodMonth: string
  kind: 'annual' | 'adjust' | 'monthly'
  operatorId: string | null
}) {
  const period = clean(input.periodMonth)
  if (!/^\d{4}-\d{2}$/.test(period)) throw new Error('账期格式应为 YYYY-MM')
  const existing = await db
    .select()
    .from(socialInsuranceWageDeclaration)
    .where(
      and(
        eq(socialInsuranceWageDeclaration.periodMonth, period),
        eq(socialInsuranceWageDeclaration.kind, input.kind),
        eq(socialInsuranceWageDeclaration.status, 'draft'),
      ),
    )
    .limit(1)
  if (existing[0]) return { declaration: existing[0], created: false }

  const employees = await db
    .select()
    .from(socialInsuranceEmployee)
    .where(
      and(eq(socialInsuranceEmployee.enabled, true), eq(socialInsuranceEmployee.status, 'active')),
    )
    .orderBy(asc(socialInsuranceEmployee.employeeNo))
    .limit(MAX_EMPLOYEES)

  const [declaration] = await db
    .insert(socialInsuranceWageDeclaration)
    .values({
      periodMonth: period,
      kind: input.kind,
      status: 'draft',
      itemCount: employees.length,
      createdBy: input.operatorId,
    })
    .returning()
  if (!declaration) throw new Error('工资申报单创建失败')

  if (employees.length > 0) {
    await db.insert(socialInsuranceWageItem).values(
      employees.map((employee) => ({
        declarationId: declaration.id,
        employeeId: employee.id,
        employeeName: employee.name,
        employeeNo: employee.employeeNo,
        wageBase: employee.wageBase,
        previousWage: employee.wageBase,
        effectiveMonth: period,
      })),
    )
  }
  return { declaration, created: true }
}

export async function getWageDeclaration(id: string) {
  const [declaration] = await db
    .select()
    .from(socialInsuranceWageDeclaration)
    .where(eq(socialInsuranceWageDeclaration.id, id))
    .limit(1)
  if (!declaration) throw new Error('工资申报单不存在')
  const items = await db
    .select()
    .from(socialInsuranceWageItem)
    .where(eq(socialInsuranceWageItem.declarationId, id))
    .orderBy(asc(socialInsuranceWageItem.employeeNo))
    .limit(MAX_EMPLOYEES)
  return {
    declaration: {
      ...declaration,
      kindLabel: WAGE_KIND_LABELS[declaration.kind] ?? declaration.kind,
    },
    items,
  }
}

export async function updateWageItem(itemId: string, wageBase: string) {
  const value = money(Math.max(0, num(wageBase)))
  const [row] = await db
    .update(socialInsuranceWageItem)
    .set({ wageBase: value })
    .where(eq(socialInsuranceWageItem.id, itemId))
    .returning()
  if (!row) throw new Error('申报明细不存在')
  return row
}

export async function deleteWageItem(itemId: string) {
  await db.delete(socialInsuranceWageItem).where(eq(socialInsuranceWageItem.id, itemId))
  return { removed: true }
}

/** 申报成功后把新基数写回职工档案,下次生成申报单直接带出 */
export async function submitWageDeclaration(id: string, officialRef: string) {
  const ref = clean(officialRef)
  if (!ref) throw new Error('请填写官方受理编号')
  const existingRows = await db
    .select()
    .from(socialInsuranceWageDeclaration)
    .where(eq(socialInsuranceWageDeclaration.id, id))
    .limit(1)
  const existing = existingRows[0]
  if (!existing) throw new Error('工资申报单不存在')
  // 已提交且受理编号相同时原样返回，不重复写、不推进 updatedAt。
  const changed: Partial<typeof socialInsuranceWageDeclaration.$inferInsert> = {}
  if (existing.status !== 'submitted') changed.status = 'submitted'
  if (existing.officialRef !== ref) changed.officialRef = ref
  if (changed.status === 'submitted' || changed.officialRef !== undefined) {
    changed.submittedAt = new Date()
  }
  let declaration = existing
  if (Object.keys(changed).length > 0) {
    const [row] = await db
      .update(socialInsuranceWageDeclaration)
      .set({ ...changed, updatedAt: new Date() })
      .where(eq(socialInsuranceWageDeclaration.id, id))
      .returning()
    if (!row) throw new Error('工资申报单不存在')
    declaration = row
  }
  const items = await db
    .select()
    .from(socialInsuranceWageItem)
    .where(eq(socialInsuranceWageItem.declarationId, id))
  for (const item of items) {
    if (!item.employeeId) continue
    await db
      .update(socialInsuranceEmployee)
      .set({
        wageBase: item.wageBase,
        wageEffectiveMonth: item.effectiveMonth,
        updatedAt: new Date(),
      })
      .where(eq(socialInsuranceEmployee.id, item.employeeId))
  }
  return declaration
}

/* ── 社保费申报 ─────────────────────────────────────────────── */

interface DeclarationTotals {
  personCount: number
  pension: number
  medical: number
  injury: number
  unemployment: number
  maternity: number
  total: number
  issues: string[]
}

/**
 * 按社保档案算本属期应缴。
 * 基数优先取档案里的缴费工资;档案没填的,回退办理包里该职工的核定基数。
 */
async function computeDeclarationTotals(period: string): Promise<DeclarationTotals> {
  const year = Number(period.slice(0, 4))
  const [rateRow] = await db
    .select()
    .from(hrInsuranceRateConfig)
    .where(
      and(eq(hrInsuranceRateConfig.enabled, true), eq(hrInsuranceRateConfig.effectiveYear, year)),
    )
    .orderBy(desc(hrInsuranceRateConfig.updatedAt))
    .limit(1)

  const employees = await db
    .select()
    .from(socialInsuranceEmployee)
    .where(
      and(eq(socialInsuranceEmployee.enabled, true), eq(socialInsuranceEmployee.status, 'active')),
    )
    .limit(MAX_EMPLOYEES)

  const pkg = await loadUnitPackage(period)
  const pkgByNo = new Map(pkg.employees.map((row) => [row.employeeNo, row]))
  const pkgByName = new Map(pkg.employees.map((row) => [row.name, row]))

  const target = employees.length
    ? employees.map((row) => ({
        employeeNo: row.employeeNo,
        name: row.name,
        wageBase: num(row.wageBase),
        types: row.insuranceTypes,
      }))
    : pkg.employees
        .filter((row) => row.payable)
        .map((row) => ({
          employeeNo: row.employeeNo,
          name: row.name,
          wageBase: num(row.insuranceBase),
          types: Object.keys(INSURANCE_TYPE_LABELS),
        }))

  const issues: string[] = []
  let pension = 0
  let medical = 0
  let injury = 0
  let unemployment = 0
  let maternity = 0
  let counted = 0

  for (const person of target) {
    const pkgRow = pkgByNo.get(person.employeeNo) ?? pkgByName.get(person.name)
    let base = person.wageBase
    if (base <= 0 && pkgRow?.insuranceBase) base = num(pkgRow.insuranceBase)
    if (base <= 0) {
      issues.push(`${person.name} 缺少缴费工资，未计入应缴`)
      continue
    }
    const types = person.types.length ? person.types : Object.keys(INSURANCE_TYPE_LABELS)
    const amounts = rateRow ? computeAmounts(base, base, rateRow) : null
    if (!amounts) {
      issues.push(`${year} 年费率未配置，无法计算应缴`)
      break
    }
    if (types.includes('pension')) {
      pension += num(amounts.pensionEmployer) + num(amounts.pensionEmployee)
    }
    if (types.includes('medical')) {
      medical += num(amounts.medicalEmployer) + num(amounts.medicalEmployee)
    }
    if (types.includes('unemployment')) {
      unemployment += num(amounts.unemploymentEmployer) + num(amounts.unemploymentEmployee)
    }
    if (types.includes('injury')) injury += num(amounts.injuryEmployer)
    if (types.includes('maternity')) maternity += 0
    counted += 1
  }

  const total = pension + medical + injury + unemployment + maternity
  return {
    personCount: counted,
    pension,
    medical,
    injury,
    unemployment,
    maternity,
    total,
    issues,
  }
}

export async function refreshDeclaration(input: {
  periodMonth: string
  kind?: string
  operatorId: string | null
}) {
  const period = clean(input.periodMonth)
  if (!/^\d{4}-\d{2}$/.test(period)) throw new Error('账期格式应为 YYYY-MM')
  const kind = input.kind === 'special' ? 'special' : 'daily'
  const totals = await computeDeclarationTotals(period)

  const existing = await db
    .select()
    .from(socialInsuranceDeclaration)
    .where(
      and(
        eq(socialInsuranceDeclaration.periodMonth, period),
        eq(socialInsuranceDeclaration.kind, kind),
      ),
    )
    .limit(1)

  if (existing[0]) {
    if (existing[0].status === 'paid') throw new Error('本期已缴款，不能重算')
    const [row] = await db
      .update(socialInsuranceDeclaration)
      .set({
        personCount: totals.personCount,
        pensionAmount: money(totals.pension),
        medicalAmount: money(totals.medical),
        injuryAmount: money(totals.injury),
        unemploymentAmount: money(totals.unemployment),
        maternityAmount: money(totals.maternity),
        totalAmount: money(totals.total),
        status: existing[0].status === 'declared' ? 'draft' : existing[0].status,
        updatedAt: new Date(),
      })
      .where(eq(socialInsuranceDeclaration.id, existing[0].id))
      .returning()
    return { declaration: row, issues: totals.issues }
  }

  const [row] = await db
    .insert(socialInsuranceDeclaration)
    .values({
      periodMonth: period,
      kind,
      status: 'draft',
      personCount: totals.personCount,
      pensionAmount: money(totals.pension),
      medicalAmount: money(totals.medical),
      injuryAmount: money(totals.injury),
      unemploymentAmount: money(totals.unemployment),
      maternityAmount: money(totals.maternity),
      totalAmount: money(totals.total),
      createdBy: input.operatorId,
    })
    .returning()
  return { declaration: row, issues: totals.issues }
}

export async function listDeclarations(period?: string) {
  const rows = period
    ? await db
        .select()
        .from(socialInsuranceDeclaration)
        .where(eq(socialInsuranceDeclaration.periodMonth, period))
        .orderBy(desc(socialInsuranceDeclaration.periodMonth))
        .limit(50)
    : await db
        .select()
        .from(socialInsuranceDeclaration)
        .orderBy(desc(socialInsuranceDeclaration.periodMonth))
        .limit(50)
  return rows.map((row) => ({
    ...row,
    statusLabel: DECLARATION_STATUS_LABELS[row.status] ?? row.status,
  }))
}

export async function markDeclarationSubmitted(id: string, officialRef: string) {
  const ref = clean(officialRef)
  if (!ref) throw new Error('请填写官方受理编号')
  const [row] = await db
    .update(socialInsuranceDeclaration)
    .set({
      status: 'declared',
      officialRef: ref,
      declaredAt: new Date(),
      updatedAt: new Date(),
    })
    .where(eq(socialInsuranceDeclaration.id, id))
    .returning()
  if (!row) throw new Error('申报单不存在')
  return row
}

export async function voidDeclaration(id: string, reason: string) {
  const [current] = await db
    .select()
    .from(socialInsuranceDeclaration)
    .where(eq(socialInsuranceDeclaration.id, id))
    .limit(1)
  if (!current) throw new Error('申报单不存在')
  if (current.status === 'paid') throw new Error('本期已缴款，不能作废')
  const [row] = await db
    .update(socialInsuranceDeclaration)
    .set({
      status: 'void',
      note: clean(reason) || '作废',
      updatedAt: new Date(),
    })
    .where(eq(socialInsuranceDeclaration.id, id))
    .returning()
  return row
}
