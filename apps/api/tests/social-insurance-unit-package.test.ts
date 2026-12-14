// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, expect, it, vi } from 'vitest'

vi.mock('@ihui/database', () => ({
  hrEmployee: {},
  hrInsuranceRateConfig: {},
  hrSalaryConfig: {},
  hrSocialInsuranceChange: {},
}))
vi.mock('../src/db/index.js', () => ({ db: {} }))

import { buildUnitPackage } from '../src/services/social-insurance-unit-package.js'

const rate = {
  regionName: '长春市',
  effectiveYear: 2026,
  pensionEmployer: '0.16',
  pensionPersonal: '0.08',
  unemploymentEmployer: '0.005',
  unemploymentPersonal: '0.005',
  medicalEmployer: '0.07',
  medicalPersonal: '0.02',
  injuryEmployer: '0.002',
  housingFundRate: '0.05',
  insuranceBaseMin: '4000',
  insuranceBaseMax: '20000',
  fundBaseMin: '2000',
  fundBaseMax: '30000',
}

const employees = [
  {
    id: 'e1',
    employeeNo: 'A001',
    name: '张三',
    idNumber: '220101199001011234',
    hireDate: '2024-01-01',
    status: 'active',
  },
  {
    id: 'e2',
    employeeNo: 'A002',
    name: '李四',
    idNumber: '220101199202022345',
    hireDate: '2025-01-01',
    status: 'active',
  },
  {
    id: 'e3',
    employeeNo: 'A003',
    name: '王五',
    idNumber: '220101198803033456',
    hireDate: '2023-01-01',
    status: 'left',
  },
]

describe('单位社保办理包', () => {
  it('按增减员基数优先、逐人算五险一金并汇总', () => {
    const result = buildUnitPackage({
      period: '2026-12',
      region: '长春市',
      employees,
      changes: [
        {
          employeeId: 'e1',
          changeType: 'increase',
          status: 'accepted',
          regionName: '长春市',
          insuranceBase: '10000',
          fundBase: '10000',
          platformRef: 'HZ001',
        },
        {
          employeeId: 'e3',
          changeType: 'decrease',
          status: 'accepted',
          regionName: '长春市',
          insuranceBase: '8000',
          fundBase: '8000',
          platformRef: 'HZ002',
        },
      ],
      salaries: [
        {
          employeeId: 'e1',
          insuranceBase: '9000',
          effectiveFrom: '2026-01-01',
          effectiveTo: null,
        },
        {
          employeeId: 'e2',
          insuranceBase: '7000',
          effectiveFrom: '2025-01-01',
          effectiveTo: '2025-12-31',
        },
        {
          employeeId: 'e2',
          insuranceBase: '8000',
          effectiveFrom: '2026-01-01',
          effectiveTo: null,
        },
      ],
      rate,
    })

    expect(result.headcount).toBe(2)
    expect(result.employees).toHaveLength(3)
    expect(result.summary.payableCount).toBe(2)
    expect(result.summary.employeeTotal).toBe('2790.00')
    expect(result.summary.employerTotal).toBe('5166.00')
    expect(result.summary.total).toBe('7956.00')
    expect(result.summary.byInsurance.pension).toEqual({ employee: '1440.00', employer: '2880.00' })

    const first = result.employees.find((row) => row.id === 'e1')
    expect(first?.baseSource).toBe('change')
    expect(first?.insuranceBase).toBe('10000.00')
    expect(first?.idNumberMasked).toBe('****1234')
    expect(first?.amounts).toMatchObject({
      pensionEmployer: '1600.00',
      pensionEmployee: '800.00',
      medicalEmployer: '700.00',
      medicalEmployee: '200.00',
      unemploymentEmployer: '50.00',
      unemploymentEmployee: '50.00',
      injuryEmployer: '20.00',
      fundEmployer: '500.00',
      fundEmployee: '500.00',
      employeeTotal: '1550.00',
      employerTotal: '2870.00',
      total: '4420.00',
    })

    const second = result.employees.find((row) => row.id === 'e2')
    expect(second?.baseSource).toBe('salary')
    expect(second?.insuranceBase).toBe('8000.00')
    expect(second?.amounts?.total).toBe('3536.00')

    const leaver = result.employees.find((row) => row.id === 'e3')
    expect(leaver?.payable).toBe(false)
    expect(leaver?.amounts).toBeNull()
    expect(result.checks).toEqual([])
  })

  it('缺证件号、缺基数、缺费率时给出阻断项', () => {
    const result = buildUnitPackage({
      period: '2026-12',
      employees: [
        {
          id: 'e4',
          employeeNo: 'A004',
          name: '赵六',
          idNumber: null,
          hireDate: null,
          status: 'active',
        },
      ],
      changes: [],
      salaries: [],
      rate: null,
    })

    expect(result.checks.map((check) => check.code)).toEqual([
      'MISSING_ID_NUMBER',
      'MISSING_INSURANCE_BASE',
      'MISSING_RATE_CONFIG',
    ])
    expect(result.checks.every((check) => check.level === 'block')).toBe(true)
    expect(result.summary.payableCount).toBe(0)
  })

  it('基数超出上下限时阻断,并提示待报增减员', () => {
    const result = buildUnitPackage({
      period: '2026-12',
      employees: [employees[0]!],
      changes: [
        {
          employeeId: 'e1',
          changeType: 'adjust',
          status: 'pending',
          regionName: '长春市',
          insuranceBase: '30000',
          fundBase: '30000',
          platformRef: null,
        },
      ],
      salaries: [],
      rate,
    })

    expect(result.checks.map((check) => check.code)).toContain('BASE_OUT_OF_RANGE')
    expect(result.checks.map((check) => check.code)).toContain('PENDING_CHANGES')
    expect(result.checks.find((check) => check.code === 'PENDING_CHANGES')?.level).toBe('warn')
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
