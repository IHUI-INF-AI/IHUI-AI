import { describe, expect, it } from 'vitest'
import { evaluateXlsxFormula, type XlsxComputedValue, type XlsxFormulaContext } from '../xlsx-revision'
import {
  formatXlsxFormulaNumber,
  isXlsxFormulaErrorValue,
  recalculateXlsxFormulaModels,
  type XlsxFormulaModelSheet,
} from '../xlsx-formula-model'

function makeContext(cells: Record<string, XlsxComputedValue>): XlsxFormulaContext {
  return {
    defaultSheet: 'S',
    getCell: (sheet, ref) => cells[`${sheet ?? 'S'}!${ref}`] ?? null,
  }
}

describe('共享公式引擎：原网页端专有函数与查找模式', () => {
  const ctx = makeContext({
    'S!A1': 10, 'S!A2': 20, 'S!A3': 30,
    'S!B1': '甲', 'S!B2': '乙', 'S!B3': '丙',
    'S!C1': 5, 'S!C2': 15, 'S!C3': 25,
  })

  it('补齐 IFS / SWITCH / LOOKUP / ROWS / COLUMNS / REPT / ISBLANK / ISERROR / NA', () => {
    expect(evaluateXlsxFormula('IFS(A1>20,"大",A1>5,"中",TRUE,"小")', ctx)).toBe('中')
    expect(evaluateXlsxFormula('IFS(A1>50,"大")', ctx)).toBe('#N/A')
    expect(evaluateXlsxFormula('SWITCH("乙","甲",1,"乙",2,3)', ctx)).toBe(2)
    expect(evaluateXlsxFormula('SWITCH("丁","甲",1,"乙",2,"其他")', ctx)).toBe('其他')
    expect(evaluateXlsxFormula('LOOKUP(25,A1:A3,B1:B3)', ctx)).toBe('乙')
    expect(evaluateXlsxFormula('ROWS(A1:B3)', ctx)).toBe(3)
    expect(evaluateXlsxFormula('COLUMNS(A1:B3)', ctx)).toBe(2)
    expect(evaluateXlsxFormula('REPT("ab",3)', ctx)).toBe('ababab')
    expect(evaluateXlsxFormula('ISBLANK(D1)', ctx)).toBe(true)
    expect(evaluateXlsxFormula('ISBLANK(C1)', ctx)).toBe(false)
    expect(evaluateXlsxFormula('ISERROR(1/0)', ctx)).toBe(true)
    expect(evaluateXlsxFormula('ISERROR(NA())', ctx)).toBe(true)
    expect(evaluateXlsxFormula('IFNA(NA(),"兜底")', ctx)).toBe('兜底')
  })

  it('XLOOKUP 支持匹配模式与反向搜索，未知函数返回 #NAME? 供上层回退缓存显示', () => {
    expect(evaluateXlsxFormula('XLOOKUP(25,A1:A3,B1:B3,"无",-1)', ctx)).toBe('乙')
    expect(evaluateXlsxFormula('XLOOKUP(25,A1:A3,B1:B3,"无",1)', ctx)).toBe('丙')
    expect(evaluateXlsxFormula('XLOOKUP(99,A1:A3,B1:B3,"无")', ctx)).toBe('无')
    expect(evaluateXlsxFormula('XLOOKUP("乙",B1:B3,A1:A3,0,0,-1)', ctx)).toBe(20)
    expect(evaluateXlsxFormula('XLOOKUP("丙",B1:B3,A1:A3,0,0,-1)', ctx)).toBe(30)
    expect(evaluateXlsxFormula('FORECAST(A1,A1:A3)', ctx)).toBe('#NAME?')
    expect(isXlsxFormulaErrorValue('#NAME?')).toBe(true)
  })

  it('条件汇总参数不配对、PMT 期数为零、NPV 无现金流给出明确错误', () => {
    expect(evaluateXlsxFormula('SUMIFS(A1:A3,B1:B3)', ctx)).toBe('#VALUE!')
    expect(evaluateXlsxFormula('PMT(0.05,0,-1000)', ctx)).toBe('#NUM!')
    expect(evaluateXlsxFormula('NPV(0.1)', ctx)).toBe('#VALUE!')
    expect(evaluateXlsxFormula('VLOOKUP(99,A1:B3,2,0)', ctx)).toBe('#N/A')
  })
})

describe('共享模型级公式重算引擎', () => {
  const sheet = (id: string, name: string, raws: string[][], rows?: string[][]): XlsxFormulaModelSheet => ({
    id,
    name,
    rows: rows ?? raws.map((row) => row.map(() => '')),
    raws,
    startRow: 0,
    startCol: 0,
  })

  it('同一工作簿内跨表引用、循环引用与未知函数回退缓存显示', () => {
    const sales = sheet('s1', '销售', [['10'], ['20']])
    const summary = sheet(
      's2',
      '汇总',
      [['=SUM(销售!A1:A2)', '=A1*2'], ['=B1', '=B2'], ['=FORECAST(1,销售!A1:A2)', '=不存在!A1']],
      [['', ''], ['', ''], ['已有缓存', '']],
    )
    const result = recalculateXlsxFormulaModels([sales, summary], {
      formatStatic: (raw) => raw,
      formatComputed: (value, sheetIndex, rowIndex, colIndex) => {
        const target = [sales, summary][sheetIndex]!
        if (value === '#NAME?') {
          const cached = target.rows[rowIndex]?.[colIndex] ?? ''
          if (cached && !cached.startsWith('=')) return cached
        }
        return typeof value === 'number' ? formatXlsxFormulaNumber(value) : value === null ? '' : String(value)
      },
    })
    expect(result.sheets[1]?.rows[0]).toEqual(['30', '60'])
    expect(result.sheets[1]?.rows[1]).toEqual(['60', '#CIRC!'])
    expect(result.sheets[1]?.rows[2]).toEqual(['已有缓存', '#REF!'])
    expect(result.formulaCells).toBe(6)
    expect(result.errors.some((item) => item.error === '#REF!')).toBe(true)
  })

  it('尊重工作表窗口偏移（startRow / startCol）解析绝对引用', () => {
    const windowed: XlsxFormulaModelSheet = {
      id: 'w1',
      name: '窗口',
      rows: [['', '']],
      raws: [['5', '=A6*2']],
      startRow: 5,
      startCol: 0,
    }
    const result = recalculateXlsxFormulaModels([windowed], {
      formatStatic: (raw) => raw,
      formatComputed: (value) => (typeof value === 'number' ? formatXlsxFormulaNumber(value) : String(value)),
    })
    expect(result.sheets[0]?.rows[0]).toEqual(['5', '10'])
  })
})
