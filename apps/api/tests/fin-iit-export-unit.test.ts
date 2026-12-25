// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, expect, it } from 'vitest'

import {
  IIT_COLUMNS,
  buildIitCsv,
  iitPeriodBounds,
  mapIitRows,
  summarizeIitRows,
  type IitPayrollItemInput,
} from '../src/services/fin-accounting/iit-export-service.js'

/**
 * 个税扣缴端导出单测(2026-12-08 立)。
 * 只钉纯口径:期间边界、逐人映射、缺证件号 fail-closed、CSV 转义。不连库。
 */

const base: IitPayrollItemInput = {
  employeeNo: 'E001',
  name: '张三',
  idNumber: '220102199001011234',
  grossPay: '12000.00',
  insurancePersonal: '800.00',
  housingFundPersonal: '1200.00',
  otherDeduction: '0.00',
  taxableIncome: '5000.00',
  incomeTax: '150.00',
}

describe('iitPeriodBounds', () => {
  it('二月按平年 28 天收口', () => {
    expect(iitPeriodBounds('2026-02')).toEqual({ start: '2026-02-01', end: '2026-02-28' })
  })
  it('闰年二月 29 天', () => {
    expect(iitPeriodBounds('2024-02')).toEqual({ start: '2024-02-01', end: '2024-02-29' })
  })
  it('30 天月与 31 天月', () => {
    expect(iitPeriodBounds('2026-04').end).toBe('2026-04-30')
    expect(iitPeriodBounds('2026-12').end).toBe('2026-12-31')
  })
  it('非 YYYY-MM 直接拒绝', () => {
    expect(() => iitPeriodBounds('2026-13')).toThrowError(/所得期间须为 YYYY-MM/)
    expect(() => iitPeriodBounds('2026-1')).toThrowError(/所得期间须为 YYYY-MM/)
  })
})

describe('mapIitRows', () => {
  it('收入/专项扣除/应纳税额逐列来自工资明细', () => {
    const [row] = mapIitRows([base], '2026-11')
    expect(row).toMatchObject({
      periodStart: '2026-11-01',
      periodEnd: '2026-11-30',
      employeeNo: 'E001',
      name: '张三',
      idType: '居民身份证',
      income: '12000.00',
      basicDeduction: '5000.00',
      specialDeduction: '2000.00',
      taxableIncome: '5000.00',
      taxAmount: '150.00',
      refundable: '150.00',
      paidTax: '0.00',
      taxFreeIncome: '0.00',
      taxRelief: '0.00',
    })
  })
  it('专项附加扣除/税率/速算扣除数留空,不填 0 冒充已核对', () => {
    const [row] = mapIitRows([base], '2026-11')
    expect(row.specialAdditionalDeduction).toBe('')
    expect(row.taxRate).toBe('')
    expect(row.quickDeduction).toBe('')
  })
  it('缺证件号 fail-closed 并点名,不生成半份表', () => {
    expect(() => mapIitRows([{ ...base, idNumber: '  ' }], '2026-11')).toThrowError(
      /张三\(E001\)/,
    )
  })
  it('同一批次多人按输入顺序逐行映射', () => {
    const rows = mapIitRows(
      [
        base,
        { ...base, employeeNo: 'E002', name: '李四', idNumber: '220102199202022345', grossPay: '9000.00', incomeTax: '60.00' },
      ],
      '2026-11',
    )
    expect(rows.map((r) => r.employeeNo)).toEqual(['E001', 'E002'])
    expect(rows[1]!.taxAmount).toBe('60.00')
  })
})

describe('summarizeIitRows', () => {
  it('合计等于逐行求和,人数等于行数', () => {
    const rows = mapIitRows(
      [base, { ...base, employeeNo: 'E002', name: '李四', grossPay: '9000.00', taxableIncome: '1000.00', incomeTax: '30.00' }],
      '2026-11',
    )
    const p = summarizeIitRows(rows, '2026-11')
    expect(p.headcount).toBe(2)
    expect(p.totals).toEqual({
      income: '21000.00',
      specialDeduction: '4000.00',
      taxableIncome: '6000.00',
      taxAmount: '180.00',
    })
  })
  it('明确列出需人工补录的列,且带专附留空说明', () => {
    const p = summarizeIitRows(mapIitRows([base], '2026-11'), '2026-11')
    expect(p.needsManualInput).toContain('专项附加扣除')
    expect(p.warnings.join('')).toMatch(/专项附加扣除留空/)
  })
})

describe('buildIitCsv', () => {
  it('表头与列定义一致,带 BOM 与 CRLF', () => {
    const csv = buildIitCsv(summarizeIitRows(mapIitRows([base], '2026-11'), '2026-11'))
    expect(csv.charCodeAt(0)).toBe(0xfeff)
    const lines = csv.replace(/^\uFEFF/, '').split('\r\n')
    expect(lines[0]).toBe(IIT_COLUMNS.join(','))
    expect(lines[1]!.startsWith('2026-11-01,2026-11-30,E001,张三,居民身份证,220102199001011234')).toBe(true)
    expect(csv.endsWith('\r\n')).toBe(true)
  })
  it('逗号/引号/换行按 CSV 规则转义', () => {
    const payload = summarizeIitRows(
      mapIitRows([{ ...base, name: '张,三"小"', employeeNo: 'E,001' }], '2026-11'),
      '2026-11',
    )
    const csv = buildIitCsv(payload)
    expect(csv).toContain('"E,001"')
    expect(csv).toContain('"张,三""小"""')
  })
  it('行数与人数、表头行相加一致', () => {
    const rows = mapIitRows([base, { ...base, employeeNo: 'E002', name: '李四' }], '2026-11')
    const csv = buildIitCsv(summarizeIitRows(rows, '2026-11'))
    const lines = csv.replace(/^\uFEFF/, '').trimEnd().split('\r\n')
    expect(lines.length).toBe(3)
  })
})
