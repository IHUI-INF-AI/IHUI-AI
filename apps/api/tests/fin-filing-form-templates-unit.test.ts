// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, expect, it } from 'vitest'

import {
  materializeLines,
  templateFor,
} from '../src/services/fin-accounting/filing-form-templates.js'

/**
 * 申报表行次级表样单测(2026-12-08 立)。
 * 判据:锚点行必须落到正确的表样行次;非锚点行必须留空(manual),不硬塞数。
 */

const amounts = { base: 1_000_000, tax: 30_000 }

describe('templateFor:表样选取', () => {
  it('已登记表样可按代号取到', () => {
    expect(templateFor('vat_main')?.code).toBe('vat_main')
    expect(templateFor('vat_small')?.code).toBe('vat_small')
    expect(templateFor('vat_2027')?.code).toBe('vat_2027')
    expect(templateFor('surtax_main')?.code).toBe('surtax_main')
    expect(templateFor('cit_a')?.code).toBe('cit_a')
    expect(templateFor('stamp_main')?.code).toBe('stamp_main')
  })

  it('未登记表样返回 null(不硬套别的表)', () => {
    expect(templateFor('property_main')).toBeNull()
    expect(templateFor('unknown')).toBeNull()
  })

  it('表样代号大小写不敏感', () => {
    expect(templateFor('VAT_MAIN')?.code).toBe('vat_main')
  })
})

describe('materializeLines:锚点填数', () => {
  it('增值税一般纳税人:第 1 行取计税依据,19/24/34 行取应纳税额', () => {
    const t = templateFor('vat_main')!
    const lines = materializeLines(t, amounts)
    const byNo = new Map(lines.map((l) => [l.lineNo, l]))
    expect(byNo.get('1')).toMatchObject({ amount: 1_000_000, source: 'task' })
    expect(byNo.get('19')).toMatchObject({ amount: 30_000, source: 'task' })
    expect(byNo.get('24')).toMatchObject({ amount: 30_000, source: 'task' })
    expect(byNo.get('34')).toMatchObject({ amount: 30_000, source: 'task' })
  })

  it('增值税一般纳税人:销项/进项/留抵行必须留空待补', () => {
    const t = templateFor('vat_main')!
    const lines = materializeLines(t, amounts)
    const byNo = new Map(lines.map((l) => [l.lineNo, l]))
    for (const no of ['11', '12', '17', '18', '20', '32']) {
      expect(byNo.get(no)).toMatchObject({ amount: null, source: 'manual' })
    }
  })

  it('小规模:第 1 行取销售额,15/20/22 行取应纳税额,23-25 行算附加税费', () => {
    const lines = materializeLines(templateFor('vat_small')!, amounts)
    const byNo = new Map(lines.map((l) => [l.lineNo, l]))
    expect(byNo.get('1')).toMatchObject({ amount: 1_000_000 })
    expect(byNo.get('15')).toMatchObject({ amount: 30_000 })
    expect(byNo.get('20')).toMatchObject({ amount: 30_000 })
    expect(byNo.get('22')).toMatchObject({ amount: 30_000 })
    expect(byNo.get('23')).toMatchObject({ amount: 1_050 })
    expect(byNo.get('24')).toMatchObject({ amount: 450 })
    expect(byNo.get('25')).toMatchObject({ amount: 300 })
    expect(byNo.get('16')).toMatchObject({ amount: null, source: 'manual' })
  })

  it('2027 新版:0A00 取销售额,0B01/0B20/0C02 取税额,0D01-0D03 算附加税费', () => {
    const lines = materializeLines(templateFor('vat_2027')!, amounts)
    const byNo = new Map(lines.map((l) => [l.lineNo, l]))
    expect(byNo.get('0A00')).toMatchObject({ amount: 1_000_000 })
    expect(byNo.get('0B01')).toMatchObject({ amount: 30_000 })
    expect(byNo.get('0B20')).toMatchObject({ amount: 30_000 })
    expect(byNo.get('0C02')).toMatchObject({ amount: 30_000 })
    expect(byNo.get('0D01')).toMatchObject({ amount: 1_050 })
    expect(byNo.get('0D02')).toMatchObject({ amount: 450 })
    expect(byNo.get('0D03')).toMatchObject({ amount: 300 })
    expect(byNo.get('0B02')).toMatchObject({ amount: null, source: 'manual' })
  })

  it('附加税费:第 1 行计税依据,第 5 行合计;三项明细留空', () => {
    const lines = materializeLines(templateFor('surtax_main')!, amounts)
    const byNo = new Map(lines.map((l) => [l.lineNo, l]))
    expect(byNo.get('1')).toMatchObject({ amount: 1_000_000 })
    expect(byNo.get('5')).toMatchObject({ amount: 30_000 })
    for (const no of ['2', '3', '4']) {
      expect(byNo.get(no)).toMatchObject({ amount: null, source: 'manual' })
    }
  })

  it('企业所得税预缴:只有第 15 行落应纳税额,利润总额行不代填', () => {
    const lines = materializeLines(templateFor('cit_a')!, amounts)
    const byNo = new Map(lines.map((l) => [l.lineNo, l]))
    expect(byNo.get('15')).toMatchObject({ amount: 30_000 })
    expect(byNo.get('1')).toMatchObject({ amount: null, source: 'manual' })
    expect(byNo.get('10')).toMatchObject({ amount: null, source: 'manual' })
  })

  it('金额缺失时锚点行为 null(不回落 0),且仍标记来源', () => {
    const lines = materializeLines(templateFor('stamp_main')!, { base: null, tax: null })
    expect(lines).toHaveLength(3)
    for (const l of lines) {
      expect(l.amount).toBeNull()
    }
    expect(lines.find((l) => l.lineNo === '1')?.source).toBe('task')
    expect(lines.find((l) => l.lineNo === '3')?.source).toBe('task')
  })

  it('行次不重复', () => {
    for (const code of ['vat_main', 'vat_small', 'vat_2027', 'surtax_main', 'cit_a', 'stamp_main']) {
      const lines = materializeLines(templateFor(code)!, amounts)
      expect(new Set(lines.map((l) => l.lineNo)).size).toBe(lines.length)
    }
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
