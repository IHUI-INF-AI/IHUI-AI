// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, expect, it } from 'vitest'
import { computeAutoSumFormula } from '../spreadsheet-autosum'

function sheet(rows: string[][], startRow = 0, startCol = 0) {
  return { rows, startRow, startCol }
}

describe('computeAutoSumFormula', () => {
  it('多行单列选区在下方写入整列求和公式', () => {
    const model = sheet([
      ['项目', '金额'],
      ['A', '100'],
      ['B', '200'],
      ['C', '300'],
      ['', ''],
    ])
    const result = computeAutoSumFormula(model, { r1: 1, r2: 3, c1: 1, c2: 1 })
    expect(result).toEqual({ row: 4, col: 1, formula: '=SUM(B2:B4)' })
  })

  it('单行多列选区在右侧写入整行求和公式', () => {
    const model = sheet([
      ['金额', '10', '20', '30', ''],
      ['', '', '', '', ''],
    ])
    const result = computeAutoSumFormula(model, { r1: 0, r2: 0, c1: 1, c2: 3 })
    expect(result).toEqual({ row: 0, col: 4, formula: '=SUM(B1:D1)' })
  })

  it('多行多列选区优先在区域下方写总和,无下方空位时落在右侧', () => {
    const model = sheet([
      ['1', '2'],
      ['3', '4'],
      ['', ''],
    ])
    expect(computeAutoSumFormula(model, { r1: 0, r2: 1, c1: 0, c2: 1 })).toEqual({
      row: 2,
      col: 0,
      formula: '=SUM(A1:B2)',
    })
    const noSpaceBelow = sheet([
      ['1', '2', ''],
      ['3', '4', ''],
    ])
    expect(computeAutoSumFormula(noSpaceBelow, { r1: 0, r2: 1, c1: 0, c2: 1 })).toEqual({
      row: 0,
      col: 2,
      formula: '=SUM(A1:B2)',
    })
  })

  it('单单元格优先汇总上方连续数字,跳过表头与空行', () => {
    const model = sheet([['表头'], ['1,000'], ['2,500'], ['87.5%'], ['']])
    const result = computeAutoSumFormula(model, { r1: 4, r2: 4, c1: 0, c2: 0 })
    expect(result).toEqual({ row: 4, col: 0, formula: '=SUM(A2:A4)' })
  })

  it('上方没有连续数字时回退为汇总左侧连续数字', () => {
    const model = sheet([
      ['10', '20', '30', ''],
      ['', '', '', ''],
    ])
    const result = computeAutoSumFormula(model, { r1: 0, r2: 0, c1: 3, c2: 3 })
    expect(result).toEqual({ row: 0, col: 3, formula: '=SUM(A1:C1)' })
  })

  it('遵守工作表起始偏移并使用绝对列行号', () => {
    const model = sheet(
      [
        ['1', '2'],
        ['3', '4'],
        ['', ''],
      ],
      4,
      2,
    )
    const result = computeAutoSumFormula(model, { r1: 0, r2: 1, c1: 0, c2: 1 })
    expect(result).toEqual({ row: 2, col: 0, formula: '=SUM(C5:D6)' })
  })

  it('上方和左侧都没有连续数字时返回 null', () => {
    const model = sheet([
      ['文字', '文字', ''],
      ['', '', ''],
    ])
    expect(computeAutoSumFormula(model, { r1: 1, r2: 1, c1: 2, c2: 2 })).toBeNull()
  })
})
