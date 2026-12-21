// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
import { describe, expect, it } from 'vitest'
import {
  FIN_ACCOUNT_CATEGORIES,
  FIN_TAX_TYPES,
  FINANCE_AUTOMATION_DEFAULT_SELECTED,
  FINANCE_AUTOMATION_TARGETS,
  HR_CONTRACT_TYPES,
  HR_IMPORT_KINDS,
  TAX_FILING_CYCLES,
} from '../src/finance-hr'

describe('finance & hr vocabulary', () => {
  it('会计科目类别六值与顺序稳定', () => {
    expect(FIN_ACCOUNT_CATEGORIES).toEqual([
      'asset',
      'liability',
      'equity',
      'revenue',
      'expense',
      'cost',
    ])
  })

  it('申报周期与税种清单完整', () => {
    expect(TAX_FILING_CYCLES).toEqual(['monthly', 'quarterly', 'annual'])
    expect(FIN_TAX_TYPES).toHaveLength(11)
    expect(FIN_TAX_TYPES[0]).toBe('VAT')
    expect(FIN_TAX_TYPES.at(-1)).toBe('OTHER')
  })

  it('人事导入类型与劳动合同类型完整', () => {
    expect(HR_IMPORT_KINDS).toEqual(['attendance', 'leave', 'overtime', 'outgoing'])
    expect(HR_CONTRACT_TYPES).toEqual(['fixed', 'indefinite', 'internship', 'parttime', 'labor'])
  })

  it('财务自动化目标与默认勾选同源且默认项都在目标集内', () => {
    expect(FINANCE_AUTOMATION_TARGETS).toHaveLength(7)
    for (const id of FINANCE_AUTOMATION_DEFAULT_SELECTED) {
      expect(FINANCE_AUTOMATION_TARGETS).toContain(id)
    }
    expect(FINANCE_AUTOMATION_DEFAULT_SELECTED).toEqual([
      'etax_vat_declaration',
      'etax_cit_quarterly',
      'etax_iit_declaration',
      'social_insurance',
      'medical_insurance',
    ])
  })
})
