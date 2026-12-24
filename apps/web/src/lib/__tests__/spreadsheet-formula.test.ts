// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, expect, it } from 'vitest'
import { recalculateSpreadsheetSheet, recalculateSpreadsheetWorkbook } from '../spreadsheet-formula'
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
        ['=B1', '=A1', '=FORECAST(A1,A1:B1)'],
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

  it('支持条件统计、多条件汇总与通配符条件', () => {
    const result = recalculateSpreadsheetSheet(
      makeSheet([
        ['苹果', '10', '=SUMIF(A1:A5,"苹果",B1:B5)', '=COUNTIF(A1:A5,"苹果")'],
        ['香蕉', '20', '=AVERAGEIF(A1:A5,"苹果",B1:B5)', '=COUNTIF(B1:B5,">=30")'],
        ['苹果', '30', '=SUMIF(B1:B5,"<>30")', '=COUNTIF(A1:A5,"香*")'],
        [
          '橙子',
          '40',
          '=SUMIFS(B1:B5,A1:A5,"苹果",B1:B5,">=20")',
          '=COUNTIFS(A1:A5,"苹果",B1:B5,">10")',
        ],
        ['香蕉', '50', '=AVERAGEIFS(B1:B5,A1:A5,"香蕉")', '=SUMIFS(B1:B5,A1:B5)'],
      ]),
    )
    expect(result.rows[0]?.[2]).toBe('40')
    expect(result.rows[0]?.[3]).toBe('2')
    expect(result.rows[1]?.[2]).toBe('20')
    expect(result.rows[1]?.[3]).toBe('3')
    expect(result.rows[2]?.[2]).toBe('120')
    expect(result.rows[2]?.[3]).toBe('2')
    expect(result.rows[3]?.[2]).toBe('30')
    expect(result.rows[3]?.[3]).toBe('1')
    expect(result.rows[4]?.[2]).toBe('35')
    expect(result.rows[4]?.[3]).toBe('#VALUE!')
  })

  it('支持查找引用函数与行列矩阵匹配', () => {
    const result = recalculateSpreadsheetSheet(
      makeSheet([
        ['苹果', '10', '10', '低', '', '10', '20', '30'],
        ['香蕉', '20', '20', '中', '', '低', '中', '高'],
        ['苹果', '30', '30', '高', '', '', '', ''],
        [
          '橙子',
          '40',
          '=VLOOKUP("香蕉",A1:B5,2,0)',
          '=VLOOKUP(25,C1:D3,2)',
          '=VLOOKUP(20,C1:D3,2,0)',
        ],
        [
          '香蕉',
          '50',
          '=HLOOKUP(20,F1:H2,2,0)',
          '=MATCH("香蕉",A1:A5,0)',
          '=INDEX(B1:B5,MATCH("橙子",A1:A5,0))',
        ],
      ]),
    )
    expect(result.rows[3]?.[2]).toBe('20')
    expect(result.rows[3]?.[3]).toBe('中')
    expect(result.rows[3]?.[4]).toBe('中')
    expect(result.rows[4]?.[2]).toBe('中')
    expect(result.rows[4]?.[3]).toBe('2')
    expect(result.rows[4]?.[4]).toBe('40')
    const errors = recalculateSpreadsheetSheet(
      makeSheet([
        ['=VLOOKUP("不存在",A2:B2,2,0)', '=INDEX(A2:B2,9,1)', '=INDEX(A2:B2,1,2)'],
        ['甲', '10', '=MATCH("乙",A2:A2,0)'],
      ]),
    )
    expect(errors.rows[0]).toEqual(['#N/A', '#REF!', '10'])
  })

  it('支持统计、文本处理、逻辑判断与数组乘积函数', () => {
    const result = recalculateSpreadsheetSheet(
      makeSheet([
        ['1', '2', '3', ''],
        [
          '=IFNA(VLOOKUP("X",A1:C1,2,0),"缺失")',
          '=IFNA(1/0,"替代")',
          '=SUMPRODUCT(A1:C1,A1:C1)',
          '=TEXTJOIN("-",TRUE,A1:C1,D1,"尾")',
          '=SUBSTITUTE("apple pie apple","apple","pear",2)',
          '=FIND("b","abc")',
          '=SEARCH("B","abc")',
          '=EXACT("A","a")',
          '=REPT("ab",3)',
          '=VALUE("1,234.5")',
          '=MEDIAN(A1:C1)',
          '=COUNTBLANK(A1:D1)',
          '=LARGE(A1:C1,2)',
          '=SMALL(A1:C1,1)',
          '=VAR.S(A1:C1)',
          '=VAR.P(A1:C1)',
          '=STDEV.S(A1:C1)',
          '=STDEV.P(A1:C1)',
          '=ISBLANK(D1)',
          '=ISNUMBER(A1)',
          '=ISTEXT(A1)',
          '=ISERROR(1/0)',
          '=ISERROR(NA())',
          '=NA()',
          '=IFNA(NA(),"兜底")',
        ],
      ]),
    )
    expect(result.rows[1]).toEqual([
      '缺失',
      '#DIV/0!',
      '14',
      '1-2-3-尾',
      'apple pie pear',
      '2',
      '2',
      'FALSE',
      'ababab',
      '1234.5',
      '2',
      '1',
      '2',
      '1',
      '1',
      '0.666666666667',
      '1',
      '0.816496580928',
      'TRUE',
      'TRUE',
      'FALSE',
      'TRUE',
      'TRUE',
      '#N/A',
      '兜底',
    ])
  })

  it('支持跨工作表引用、跨表区域统计与带空格工作表名', () => {
    const sales = {
      ...makeSheet([
        ['10', '甲'],
        ['20', '乙'],
        ['30', '丙'],
      ]),
      id: 'sales',
      name: '销售',
    }
    const detail = {
      ...makeSheet([['5']]),
      id: 'detail',
      name: '销售 明细',
    }
    const summary = {
      ...makeSheet([
        ['=SUM(销售!A1:A3)', '=销售!A1*2', '=AVERAGE(销售!A1:A3)', "='销售 明细'!A1+1"],
        ['=COUNTIF(销售!A1:A3,">=20")', '=VLOOKUP(20,销售!A1:B3,2,0)', '=不存在!A1', '=A1+1'],
      ]),
      id: 'summary',
      name: '汇总',
    }
    const result = recalculateSpreadsheetWorkbook([sales, detail, summary])
    expect(result[2]?.rows[0]).toEqual(['60', '20', '20', '6'])
    expect(result[2]?.rows[1]).toEqual(['2', '乙', '#REF!', '61'])
    const single = recalculateSpreadsheetSheet(summary, { sheets: [sales, detail, summary] })
    expect(single.rows[0]).toEqual(['60', '20', '20', '6'])
    expect(single.rows[1]).toEqual(['2', '乙', '#REF!', '61'])
  })

  it('跨工作表循环引用返回循环错误', () => {
    const first = { ...makeSheet([['=Sheet2!A1']]), id: 's1', name: 'Sheet1' }
    const second = { ...makeSheet([['=Sheet1!A1']]), id: 's2', name: 'Sheet2' }
    const result = recalculateSpreadsheetWorkbook([first, second])
    expect(result[0]?.rows[0]?.[0]).toBe('#CIRC!')
    expect(result[1]?.rows[0]?.[0]).toBe('#CIRC!')
  })

  it('支持 XLOOKUP、LOOKUP、IFS、SWITCH、CHOOSE 与行列统计', () => {
    const result = recalculateSpreadsheetSheet(
      makeSheet([
        ['10', '甲'],
        ['20', '乙'],
        ['30', '丙'],
        [
          '=XLOOKUP(20,A1:A3,B1:B3)',
          '=XLOOKUP(25,A1:A3,B1:B3,"无",-1)',
          '=XLOOKUP(25,A1:A3,B1:B3,"无",1)',
          '=XLOOKUP(99,A1:A3,B1:B3,"无")',
          '=XLOOKUP("乙",B1:B3,A1:A3)',
          '=XLOOKUP("乙",B1:B3,A1:A3,0,0,-1)',
          '=XLOOKUP("丙",B1:B3,A1:A3,0,0,-1)',
          '=LOOKUP(25,A1:A3,B1:B3)',
          '=IFS(A1>20,"大",A1>5,"中",TRUE,"小")',
          '=IFS(A1>50,"大")',
          '=SWITCH("乙","甲",1,"乙",2,3)',
          '=SWITCH("丁","甲",1,"乙",2,"其他")',
          '=CHOOSE(2,"一","二","三")',
          '=CHOOSE(5,"一")',
          '=ROWS(A1:B3)',
          '=COLUMNS(A1:B3)',
          '=RANK(20,A1:A3)',
          '=RANK(10,A1:A3,1)',
          '=RANK(99,A1:A3)',
        ],
      ]),
    )
    expect(result.rows[3]).toEqual([
      '乙',
      '乙',
      '丙',
      '无',
      '20',
      '20',
      '30',
      '乙',
      '中',
      '#N/A',
      '2',
      '其他',
      '二',
      '#VALUE!',
      '3',
      '2',
      '2',
      '1',
      '#N/A',
    ])
  })

  it('支持贷款月供、现值、终值、净现值与内部收益率财务函数', () => {
    const result = recalculateSpreadsheetSheet(
      makeSheet([
        [
          '=ROUND(PMT(0.05/12,12,-10000),2)',
          '=ROUND(PMT(0.05/12,12,-10000,0,1),2)',
          '=ROUND(PMT(0,10,-1000),2)',
        ],
        ['=ROUND(PV(0.05,10,-1000),2)', '=ROUND(FV(0.05,10,-1000),2)', '=ROUND(FV(0,10,-1000),2)'],
        ['-1000', '300', '400', '500', '=ROUND(NPV(0.1,A3:D3),2)', '=ROUND(IRR(A3:D3),4)'],
        ['=IRR(B3:D3)', '=IRR(A3:A3)', '=NPV(0.1)', '=PMT(0.05,0,-1000)'],
      ]),
    )
    expect(result.rows[0]).toEqual(['856.07', '852.52', '100'])
    expect(result.rows[1]).toEqual(['7721.73', '12577.89', '10000'])
    expect(result.rows[2]).toEqual(['-1000', '300', '400', '500', '-19.12', '0.089'])
    expect(result.rows[3]).toEqual(['#NUM!', '#NUM!', '#VALUE!', '#NUM!'])
  })
})
