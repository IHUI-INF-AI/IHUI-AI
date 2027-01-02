import { readFileSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import {
  evaluateXlsxFormula,
  type XlsxComputedValue,
  type XlsxFormulaContext,
} from '@ihui/shared/utils/xlsx-revision'
import { formatXlsxFormulaNumber } from '@ihui/shared/utils/xlsx-formula-model'
import { recalculateSpreadsheetSheet } from '../spreadsheet-formula'
import type { SpreadsheetSheetModel } from '../spreadsheet-workbook'

function makeSheet(raws: readonly (readonly string[])[], rows?: readonly (readonly string[])[]): SpreadsheetSheetModel {
  return {
    id: 'sheet-consistency',
    name: '计算',
    rows: rows ?? raws.map((row) => row.map(() => '')),
    raws,
    startRow: 0,
    startCol: 0,
    styles: {},
    merges: [],
    colWidths: {},
    rowHeights: {},
    truncated: false,
  }
}

function formatDirect(value: XlsxComputedValue): string {
  if (value === null) return ''
  if (typeof value === 'boolean') return value ? 'TRUE' : 'FALSE'
  if (typeof value === 'number') return formatXlsxFormulaNumber(value)
  return value
}

describe('公式引擎单一真相源', () => {
  it('编辑模型重算与共享 evaluateXlsxFormula 对同一批公式给出完全一致的结果', () => {
    const formulas = [
      '=SUM(A1:C1)',
      '=AVERAGE(A1:C1)',
      '=IF(A1>5,"高","低")',
      '=ROUND(B1/3,2)',
      '=CONCAT(A1,"-",C1)',
      '=LEN("中文abc")',
      '=MAX(A1:C1)',
      '=A1&"分"',
      '=ROUND(STDEV.P(A1:C1),4)',
      '=COUNTIF(A1:C1,">=20")',
      '=SUMIF(A1:C1,">15")',
      '=IFS(A1>20,"大",A1>5,"中",TRUE,"小")',
      '=SWITCH(A1,1,"一",10,"十","其他")',
      '=LOOKUP(25,A1:C1,A1:C1)',
      '=ROWS(A1:C1)',
      '=COLUMNS(A1:C1)',
      '=REPT("ab",3)',
      '=ISBLANK(A1)',
      '=ISERROR(1/0)',
      '=IFNA(NA(),"兜底")',
    ]
    const raws = [['10', '20', '30'], formulas]
    const recalculated = recalculateSpreadsheetSheet(makeSheet(raws))
    const context: XlsxFormulaContext = {
      defaultSheet: '计算',
      getCell: (_sheet, ref) => {
        const map: Record<string, XlsxComputedValue> = { A1: 10, B1: 20, C1: 30 }
        return map[ref] ?? null
      },
    }
    formulas.forEach((formula, index) => {
      const direct = formatDirect(evaluateXlsxFormula(formula.slice(1), context))
      expect(recalculated.rows[1]?.[index], formula).toBe(direct)
    })
  })

  it('未识别函数沿用已有缓存显示，不因引擎切换丢失旧内容', () => {
    const result = recalculateSpreadsheetSheet(
      makeSheet([['=FORECAST(A1,A1:C1)']], [['已有缓存']]),
    )
    expect(result.rows[0]?.[0]).toBe('已有缓存')
  })

  it('网页端入口只是共享引擎的薄适配层，禁止再出现第二套解析/求值实现', () => {
    const source = readFileSync(path.resolve(process.cwd(), 'src/lib/spreadsheet-formula.ts'), 'utf8')
    expect(source).toContain('@ihui/shared/utils/xlsx-formula-model')
    expect(source).not.toMatch(/function\s+tokenize\s*\(/)
    expect(source).not.toMatch(/function\s+evalFunction\s*\(/)
    expect(source).not.toMatch(/function\s+parseRefToken\s*\(/)
    expect(source.length).toBeLessThan(6000)
  })
})
