// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, expect, it } from 'vitest'
import { recalculateSpreadsheetSheet } from '../spreadsheet-formula'
import type { SpreadsheetCellStyle, SpreadsheetSheetModel } from '../spreadsheet-workbook'

function makeSheet(
  raws: readonly (readonly string[])[],
  styles: Readonly<Record<string, SpreadsheetCellStyle>> = {},
): SpreadsheetSheetModel {
  return {
    id: 'sheet-formula',
    name: '计算',
    rows: raws.map((row) => row.map((raw) => raw)),
    raws,
    startRow: 0,
    startCol: 0,
    styles,
    merges: [],
    colWidths: {},
    rowHeights: {},
    truncated: false,
  }
}

describe('表格公式重算', () => {
  it('支持求和、平均、条件、四舍五入、文本拼接与常用函数', () => {
    const result = recalculateSpreadsheetSheet(
      makeSheet([
        ['10', '20', '30'],
        ['=SUM(A1:C1)', '=AVERAGE(A1:C1)', '=A1*2'],
        ['=IF(A1>5,"高","低")', '=ROUND(B1/3,2)', '=CONCAT(A1,"-",C1)'],
        ['=LEN("中文abc")', '=MAX(A1:C1)', '=A1&"分"'],
      ]),
    )
    expect(result.rows[1]).toEqual(['60', '20', '20'])
    expect(result.rows[2]).toEqual(['高', '6.67', '10-30'])
    expect(result.rows[3]).toEqual(['5', '30', '10分'])
  })

  it('修改被引用单元格后，依赖公式整链重新计算并按数字格式显示', () => {
    const base = makeSheet(
      [
        ['10', '=A1*2', '=B1+5'],
        ['=1/2', '=1/0', '=50%'],
        ['=A1>5', '=COUNT(A1:C1)', '=COUNTA(A1:C1)'],
      ],
      { A2: { numFmt: '0.00%' } },
    )
    const first = recalculateSpreadsheetSheet(base)
    expect(first.rows[0]).toEqual(['10', '20', '25'])
    expect(first.rows[1]).toEqual(['50.00%', '#DIV/0!', '0.5'])
    expect(first.rows[2]).toEqual(['TRUE', '3', '3'])

    const updated = recalculateSpreadsheetSheet({
      ...first,
      raws: first.raws.map((row, index) =>
        index === 0 ? row.map((cell, col) => (col === 0 ? '20' : cell)) : row,
      ),
    })
    expect(updated.rows[0]).toEqual(['20', '40', '45'])
  })

  it('循环引用显示错误，未支持的函数保留已有缓存显示', () => {
    const result = recalculateSpreadsheetSheet({
      ...makeSheet([
        ['=B1', '=A1', '=VLOOKUP(A1,A1:B1,2,0)'],
        ['=ROUND(1.25,2)', '=MID("abcdef",2,3)', '=LEFT("中文abc",2)'],
      ]),
      rows: [
        ['', '', '已有缓存'],
        ['', '', ''],
      ],
    })
    expect(result.rows[0]).toEqual(['#CIRC!', '#CIRC!', '已有缓存'])
    expect(result.rows[1]).toEqual(['1.25', 'bcd', '中文'])
  })
})
