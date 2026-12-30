// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, expect, it } from 'vitest'
import * as XLSX from 'xlsx'
import {
  buildGridMergeMaps,
  cellRotationCss,
  computeAutoFitColumnWidths,
  computeAutoFitRowHeights,
  deleteSpreadsheetColumn,
  deleteSpreadsheetRow,
  displayValueFromRaw,
  editedSpreadsheetName,
  filterSpreadsheetRowIndexes,
  insertSpreadsheetColumn,
  insertSpreadsheetRow,
  patchSheetJsWorkbook,
  readSpreadsheetModel,
  serializeDelimitedRows,
  spreadsheetAutoFilterRange,
  styleToCss,
  trimDelimitedRows,
  spreadsheetMimeOf,
  type SpreadsheetSheetModel,
} from '../spreadsheet-workbook'
import { patchXlsxCellStyles, patchXlsxMerges } from '../xlsx-revision'

function writeXlsx(book: XLSX.WorkBook): Uint8Array {
  return new Uint8Array(XLSX.write(book, { type: 'array', bookType: 'xlsx' }) as ArrayBuffer)
}

describe('多格式表格读取模型', () => {
  it('xlsx 读取值、公式、样式、合并与工作表', async () => {
    const book = XLSX.utils.book_new()
    const grades = XLSX.utils.aoa_to_sheet([
      ['姓名', '分数', '备注'],
      ['张三', 90, ''],
      ['李四', 85, ''],
    ])
    grades['C2'] = { t: 'n', f: 'B2+5', v: 95 }
    XLSX.utils.book_append_sheet(book, grades, '成绩')
    XLSX.utils.book_append_sheet(book, XLSX.utils.aoa_to_sheet([['说明']]), '说明')
    const styled = await patchXlsxCellStyles(writeXlsx(book), [
      {
        sheet: '成绩',
        ref: 'A1',
        patch: { bold: true, fill: '#FFF2CC', align: 'center', numFmt: '@' },
      },
    ])
    const merged = await patchXlsxMerges(styled.bytes!, [{ sheet: '成绩', merges: ['A1:C1'] }])
    const { sheets } = await readSpreadsheetModel(merged.bytes!, 'xlsx')
    expect(sheets.map((sheet) => sheet.name)).toEqual(['成绩', '说明'])
    const gradeSheet = sheets[0]!
    expect(gradeSheet.rows[0]?.[0]).toBe('姓名')
    expect(gradeSheet.raws[1]?.[1]).toBe('90')
    expect(gradeSheet.raws[1]?.[2]).toBe('=B2+5')
    expect(gradeSheet.styles['A1']).toMatchObject({
      bold: true,
      fill: '#FFF2CC',
      align: 'center',
      numFmt: '@',
    })
    expect(gradeSheet.styles['A2']).toBeUndefined()
    expect(gradeSheet.merges).toEqual(['A1:C1'])
    expect(gradeSheet.startRow).toBe(0)
    expect(gradeSheet.startCol).toBe(0)
    expect(styleToCss(undefined)).toEqual({})
  })

  it('插入与删除行列时数据、样式、合并、行高列宽整体平移', () => {
    const base: SpreadsheetSheetModel = {
      id: 'sheet-1',
      name: '预算',
      rows: [
        ['项目', '金额', '备注'],
        ['办公', '100', '含税'],
        ['差旅', '200', '不含税'],
      ],
      raws: [
        ['项目', '金额', '备注'],
        ['办公', '100', '含税'],
        ['差旅', '200', '不含税'],
      ],
      startRow: 0,
      startCol: 0,
      styles: {
        A1: { bold: true },
        B2: { fill: '#FFF2CC' },
        C3: { italic: true },
      },
      merges: ['A1:B1', 'B2:C3'],
      colWidths: { 0: 120, 1: 100, 2: 80 },
      rowHeights: { 1: 40, 2: 50, 3: 60 },
      truncated: false,
    }

    const insertedRow = insertSpreadsheetRow(base, 0)!
    expect(insertedRow.rows.length).toBe(4)
    expect(insertedRow.rows[0]).toEqual(['', '', ''])
    expect(insertedRow.rows[1]).toEqual(['项目', '金额', '备注'])
    expect(insertedRow.styles).toEqual({
      A2: { bold: true },
      B3: { fill: '#FFF2CC' },
      C4: { italic: true },
    })
    expect(insertedRow.merges).toEqual(['A2:B2', 'B3:C4'])
    expect(insertedRow.rowHeights).toEqual({ 2: 40, 3: 50, 4: 60 })
    expect(insertedRow.colWidths).toEqual(base.colWidths)

    const deletedRow = deleteSpreadsheetRow(base, 0)!
    expect(deletedRow.rows.length).toBe(3)
    expect(deletedRow.rows[0]).toEqual(['办公', '100', '含税'])
    expect(deletedRow.rows[1]).toEqual(['差旅', '200', '不含税'])
    expect(deletedRow.rows[2]).toEqual(['', '', ''])
    expect(deletedRow.styles).toEqual({ B1: { fill: '#FFF2CC' }, C2: { italic: true } })
    expect(deletedRow.merges).toEqual(['B1:C2'])
    expect(deletedRow.rowHeights).toEqual({ 1: 50, 2: 60 })

    const insertedCol = insertSpreadsheetColumn(base, 1)!
    expect(insertedCol.rows[0]).toEqual(['项目', '', '金额', '备注'])
    expect(insertedCol.styles).toEqual({
      A1: { bold: true },
      C2: { fill: '#FFF2CC' },
      D3: { italic: true },
    })
    expect(insertedCol.merges).toEqual(['A1:C1', 'C2:D3'])
    expect(insertedCol.colWidths).toEqual({ 0: 120, 2: 100, 3: 80 })

    const deletedCol = deleteSpreadsheetColumn(base, 1)!
    expect(deletedCol.rows[0]).toEqual(['项目', '备注', ''])
    expect(deletedCol.styles).toEqual({ A1: { bold: true }, B3: { italic: true } })
    expect(deletedCol.merges).toEqual(['B2:B3'])
    expect(deletedCol.colWidths).toEqual({ 0: 120, 1: 80 })
  })

  it('单元格边框同时进入屏幕预览与打印样式', async () => {
    const book = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(book, XLSX.utils.aoa_to_sheet([['项目', '金额']]), '预算')
    const styled = await patchXlsxCellStyles(writeXlsx(book), [
      {
        sheet: '预算',
        ref: 'A1',
        patch: {
          borders: {
            top: { style: 'thin', color: '#FF0000' },
            bottom: { style: 'medium', color: '#00AA00' },
            left: { style: 'dashed', color: '#0000FF' },
            right: { style: 'double', color: '#112233' },
          },
        },
      },
    ])
    const { sheets } = await readSpreadsheetModel(styled.bytes!, 'xlsx')
    const css = styleToCss(sheets[0]?.styles['A1'])
    expect(css.borderTop).toBe('1px solid #FF0000')
    expect(css.borderBottom).toBe('2px solid #00AA00')
    expect(css.borderLeft).toBe('1px dashed #0000FF')
    expect(css.borderRight).toBe('3px double #112233')
    expect(styleToCss(sheets[0]?.styles['A1'], true).borderTop).toBe('1px solid #FF0000')
    expect(styleToCss(sheets[0]?.styles['B1'])).toEqual({})
  })

  it('删除线与下划线同时生效并可随 xlsx 写回还原', async () => {
    const book = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(book, XLSX.utils.aoa_to_sheet([['已取消', '正常']]), '任务')
    const styled = await patchXlsxCellStyles(writeXlsx(book), [
      { sheet: '任务', ref: 'A1', patch: { underline: true, strike: true } },
    ])
    const { sheets } = await readSpreadsheetModel(styled.bytes!, 'xlsx')
    expect(sheets[0]?.styles['A1']).toMatchObject({ underline: true, strike: true })
    expect(styleToCss(sheets[0]?.styles['A1']).textDecoration).toBe('underline line-through')
    expect(styleToCss(sheets[0]?.styles['B1']).textDecoration).toBeUndefined()
  })

  it('单元格缩进随 xlsx 写回还原并进入屏幕与打印样式', async () => {
    const book = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(book, XLSX.utils.aoa_to_sheet([['明细', '备注']]), '说明')
    const styled = await patchXlsxCellStyles(writeXlsx(book), [
      { sheet: '说明', ref: 'A1', patch: { indent: 2 } },
    ])
    const { sheets } = await readSpreadsheetModel(styled.bytes!, 'xlsx')
    expect(sheets[0]?.styles['A1']?.indent).toBe(2)
    expect(styleToCss(sheets[0]?.styles['A1']).paddingLeft).toBe('24px')
    expect(styleToCss(sheets[0]?.styles['A1'], true).paddingLeft).toBe('16pt')
    expect(styleToCss({ align: 'justify' }).textAlign).toBe('justify')
  })

  it('单元格文字旋转随 xlsx 写回还原并进入屏幕与打印样式', async () => {
    const book = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(book, XLSX.utils.aoa_to_sheet([['倾斜', '水平']]), '样式')
    const styled = await patchXlsxCellStyles(writeXlsx(book), [
      { sheet: '样式', ref: 'A1', patch: { rotation: -45 } },
      { sheet: '样式', ref: 'B1', patch: { rotation: 90 } },
    ])
    const { sheets } = await readSpreadsheetModel(styled.bytes!, 'xlsx')
    expect(sheets[0]?.styles['A1']?.rotation).toBe(-45)
    expect(sheets[0]?.styles['B1']?.rotation).toBe(90)
    expect(cellRotationCss(sheets[0]?.styles['A1'])).toMatchObject({
      display: 'inline-block',
      transform: 'rotate(45deg)',
    })
    expect(cellRotationCss(sheets[0]?.styles['B1']).transform).toBe('rotate(-90deg)')
    expect(cellRotationCss({ rotation: 0 })).toEqual({})
  })

  it('忽略只覆盖单个单元格的退化合并区域，避免合并写回失败', async () => {
    const book = XLSX.utils.book_new()
    const sheet = XLSX.utils.aoa_to_sheet([
      ['项目', '金额'],
      ['办公', 1],
    ])
    sheet['!merges'] = [{ s: { r: 0, c: 0 }, e: { r: 0, c: 0 } }]
    XLSX.utils.book_append_sheet(book, sheet, '预算')
    const base = writeXlsx(book)
    const loaded = await readSpreadsheetModel(base, 'xlsx')
    expect(loaded.sheets[0]?.merges).toEqual([])
    const patched = await patchXlsxMerges(base, [{ sheet: '预算', merges: ['A3:B3'] }])
    expect(patched.bytes).toBeTruthy()
    const next = await readSpreadsheetModel(patched.bytes!, 'xlsx')
    expect(next.sheets[0]?.merges).toEqual(['A3:B3'])
  })

  it('csv 支持 UTF-8 BOM、引号转义与中文内容；保存时按分隔符规范输出', async () => {
    const csv = new TextEncoder().encode(
      '\uFEFF姓名,分数,备注\r\n张三,90,"含,逗号"\r\n李四,85,"带""引号"""\r\n',
    )
    const { sheets } = await readSpreadsheetModel(csv, 'csv')
    const first = sheets[0]!
    expect(first.rows[0]?.slice(0, 3)).toEqual(['姓名', '分数', '备注'])
    expect(first.rows[1]?.slice(0, 3)).toEqual(['张三', '90', '含,逗号'])
    expect(first.rows[2]?.[2]).toBe('带"引号"')

    const output = serializeDelimitedRows(
      [
        ['a', 'b,c', 'd"e'],
        ['x\ny', 'z', ''],
      ],
      ',',
    )
    expect(Array.from(output.slice(0, 3))).toEqual([0xef, 0xbb, 0xbf])
    const text = new TextDecoder().decode(output)
    expect(text).toBe('a,"b,c","d""e"\r\n"x\ny",z,')
    expect(
      trimDelimitedRows([
        ['姓名', '分数', '', '', '', ''],
        ['张三', '90', '', '', '', ''],
        ['', '', '', '', '', ''],
      ]),
    ).toEqual([
      ['姓名', '分数'],
      ['张三', '90'],
    ])
  })

  it('tsv 按制表符解析', async () => {
    const tsv = new TextEncoder().encode('名称\t数量\n苹果\t3\n')
    const { sheets } = await readSpreadsheetModel(tsv, 'tsv')
    expect(sheets[0]?.rows[0]?.slice(0, 2)).toEqual(['名称', '数量'])
    expect(sheets[0]?.rows[1]?.slice(0, 2)).toEqual(['苹果', '3'])
  })

  it('xls 与 ods 支持改值、新增/改名工作表与合并，并按原格式写回', async () => {
    for (const ext of ['xls', 'ods'] as const) {
      const book = XLSX.utils.book_new()
      XLSX.utils.book_append_sheet(
        book,
        XLSX.utils.aoa_to_sheet([
          ['名称', '数量'],
          ['苹果', 3],
        ]),
        '明细',
      )
      const base = new Uint8Array(
        XLSX.write(book, {
          type: 'array',
          bookType: ext === 'xls' ? 'biff8' : 'ods',
        }) as ArrayBuffer,
      )
      const loaded = await readSpreadsheetModel(base, ext)
      expect(loaded.sheets[0]?.name).toBe('明细')
      expect(loaded.sheets[0]?.rows[0]?.slice(0, 2)).toEqual(['名称', '数量'])

      const updated = await patchSheetJsWorkbook(base, ext, {
        structure: { rename: [{ from: '明细', to: '清单' }], add: ['汇总'], delete: [] },
        cells: [
          { sheet: '清单', ref: 'B2', input: { kind: 'number', value: 12 } },
          { sheet: '汇总', ref: 'A1', input: { kind: 'string', value: '合计' } },
        ],
        merges: [{ sheet: '清单', merges: ['A1:B1'] }],
      })
      expect(updated, `${ext} 应写出字节`).toBeTruthy()

      const next = await readSpreadsheetModel(updated!, ext)
      expect(next.sheets.map((sheet) => sheet.name)).toEqual(['清单', '汇总'])
      const list = next.sheets.find((sheet) => sheet.name === '清单')!
      expect(list.raws[1]?.[1]).toBe('12')
      expect(list.rows[0]?.[0]).toBe('名称')
      expect(list.merges).toEqual(['A1:B1'])
      const summary = next.sheets.find((sheet) => sheet.name === '汇总')!
      expect(summary.raws[0]?.[0]).toBe('合计')
    }
  })

  it('损坏字节写回返回空，不让坏数据覆盖用户文件', async () => {
    const broken = await patchSheetJsWorkbook(new Uint8Array([1, 2, 3]), 'xls', {
      structure: { rename: [], add: [], delete: [] },
      cells: [],
      merges: [],
    })
    expect(broken).toBeNull()
  })

  it('辅助函数：合并映射、显示格式化、文件名与 MIME', () => {
    const maps = buildGridMergeMaps(['B2:C3'], 0, 0, 10, 10)
    expect(maps.starts.get('1:1')).toEqual({ rowSpan: 2, colSpan: 2 })
    expect(maps.covered.has('1:2')).toBe(true)
    expect(maps.covered.has('2:1')).toBe(true)
    expect(maps.covered.has('0:0')).toBe(false)

    expect(displayValueFromRaw('0.5', { numFmt: '0.00%' })).toBe('50.00%')
    expect(displayValueFromRaw('1234.5', { numFmt: '¥#,##0.00' })).toBe('¥1,234.50')
    expect(displayValueFromRaw('=SUM(A1:A2)')).toBe('=SUM(A1:A2)')
    expect(editedSpreadsheetName('预算.xlsx', 'xlsx')).toBe('预算-编辑稿.xlsx')
    expect(editedSpreadsheetName('数据.csv', 'csv')).toBe('数据-编辑稿.csv')
    expect(spreadsheetMimeOf('ods')).toContain('opendocument.spreadsheet')
  })

  it('自适应列宽与行高按中文宽度、换行和自动换行计算并限制上下界', () => {
    const sheet: SpreadsheetSheetModel = {
      id: 'sheet-fit',
      name: '排版',
      rows: [
        ['项目', '很长的中文内容\n第二行'],
        ['A', '短'],
        ['B', ''],
      ],
      raws: [
        ['项目', '很长的中文内容\n第二行'],
        ['A', '短'],
        ['B', ''],
      ],
      startRow: 0,
      startCol: 0,
      styles: { B1: { wrap: true } },
      merges: [],
      colWidths: {},
      rowHeights: {},
      truncated: false,
    }
    const widths = computeAutoFitColumnWidths(sheet)
    expect(widths[0]).toBe(56)
    expect(widths[1]).toBe(122)
    const heights = computeAutoFitRowHeights(sheet)
    expect(heights[1]).toBe(62)
    expect(heights[2]).toBe(26)
    const narrowWrap = computeAutoFitRowHeights({
      ...sheet,
      colWidths: { 1: 400 },
      rows: [['长文本'.repeat(40)]],
      raws: [['长文本'.repeat(40)]],
      styles: { A1: { wrap: true } },
    })
    expect(narrowWrap[1]).toBe(300)
  })

  it('自动筛选按内容计算区域并按列值过滤数据行且始终保留表头', () => {
    const sheet: SpreadsheetSheetModel = {
      id: 'sheet-filter',
      name: '名单',
      rows: [
        ['姓名', '部门'],
        ['张三', '研发'],
        ['李四', '市场'],
        ['王五', '研发'],
      ],
      raws: [
        ['姓名', '部门'],
        ['张三', '研发'],
        ['李四', '市场'],
        ['王五', '研发'],
      ],
      startRow: 0,
      startCol: 0,
      styles: {},
      merges: [],
      colWidths: {},
      rowHeights: {},
      truncated: false,
    }
    expect(spreadsheetAutoFilterRange(sheet)).toBe('A1:B4')
    expect(
      spreadsheetAutoFilterRange({ ...sheet, rows: [['姓名', '部门']], raws: [['姓名', '部门']] }),
    ).toBeNull()
    expect(filterSpreadsheetRowIndexes(sheet, {})).toEqual([0, 1, 2, 3])
    expect(filterSpreadsheetRowIndexes(sheet, { 1: ['研发'] })).toEqual([0, 1, 3])
    expect(filterSpreadsheetRowIndexes(sheet, { 1: ['研发'], 0: ['张三', '王五'] })).toEqual([
      0, 1, 3,
    ])
    expect(filterSpreadsheetRowIndexes(sheet, { 1: ['不存在'] })).toEqual([0])
  })

  it('xlsb 二进制工作簿也能读出表格模型供打印（与 xlsx 同一套打印输入）', async () => {
    const book = XLSX.utils.book_new()
    const sheet = XLSX.utils.aoa_to_sheet([
      ['项目', '金额'],
      ['差旅', 120],
    ])
    XLSX.utils.book_append_sheet(book, sheet, '费用')
    const xlsb = new Uint8Array(
      XLSX.write(book, { type: 'array', bookType: 'xlsb' }) as ArrayBuffer,
    )
    const { sheets } = await readSpreadsheetModel(xlsb, 'xlsb')
    expect(sheets.map((s) => s.name)).toEqual(['费用'])
    expect(sheets[0]?.rows[0]?.[0]).toBe('项目')
    expect(String(sheets[0]?.rows[1]?.[1])).toBe('120')
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
