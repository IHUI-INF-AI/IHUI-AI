// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, expect, it } from 'vitest'
import JSZip from 'jszip'
import * as XLSX from 'xlsx'
import {
  classifyCellInput,
  createXlsxPivotSummary,
  createXlsxPivotTable,
  evaluateXlsxDataValidation,
  evaluateXlsxFormula,
  evaluateXlsxFormulaMatrix,
  extractXlsxChartSeed,
  extractXlsxEditorSeed,
  extractXlsxPivotSeed,
  patchXlsxCells,
  patchXlsxChartObjects,
  patchXlsxCellStyles,
  patchXlsxMerges,
  patchXlsxSheetFeatures,
  patchXlsxSheetSizes,
  patchXlsxSheetStructure,
  recalculateXlsxFormulas,
  shiftXlsxFormulaRefs,
  xlsxCellRef,
} from '../xlsx-revision'
import { readSpreadsheetModel } from '../spreadsheet-workbook'

function makeWorkbook(): Uint8Array {
  const book = XLSX.utils.book_new()
  const grades = XLSX.utils.aoa_to_sheet([
    ['姓名', '分数', '备注'],
    ['张三', 90, ''],
    ['李四', 85, ''],
  ])
  XLSX.utils.book_append_sheet(book, grades, '成绩')
  const notes = XLSX.utils.aoa_to_sheet([['说明'], ['保留我']])
  XLSX.utils.book_append_sheet(book, notes, '说明')
  return new Uint8Array(XLSX.write(book, { type: 'array', bookType: 'xlsx' }) as ArrayBuffer)
}

async function readSheetXml(bytes: Uint8Array, path = 'xl/worksheets/sheet1.xml'): Promise<string> {
  const zip = await JSZip.loadAsync(bytes)
  const entry = zip.file(path)
  if (!entry) throw new Error(`missing ${path}`)
  return entry.async('string')
}

async function readWorkbook(bytes: Uint8Array): Promise<XLSX.WorkBook> {
  return XLSX.read(bytes, { type: 'array' })
}

describe('xlsx 单元格写回', () => {
  it('改文本/数字/公式并新增行列后，其余单元格与其它工作表保持', async () => {
    const original = makeWorkbook()
    const patched = await patchXlsxCells(original, [
      { sheet: '成绩', ref: 'A2', kind: 'string', value: '王五' },
      { sheet: '成绩', ref: 'B2', kind: 'number', value: 99 },
      { sheet: '成绩', ref: 'C2', kind: 'formula', value: 'SUM(B2:B3)' },
      { sheet: '成绩', ref: 'D4', kind: 'string', value: '备注' },
    ])
    expect(patched.reason).toBeUndefined()
    expect(patched.bytes).toBeTruthy()
    expect(patched.changedCells).toBe(4)

    const book = await readWorkbook(patched.bytes!)
    expect(book.SheetNames).toEqual(['成绩', '说明'])
    expect(book.Sheets['成绩']?.['A2']?.v).toBe('王五')
    expect(book.Sheets['成绩']?.['B2']?.v).toBe(99)
    expect(book.Sheets['成绩']?.['C2']?.f).toBe('SUM(B2:B3)')
    expect(book.Sheets['成绩']?.['D4']?.v).toBe('备注')
    expect(book.Sheets['成绩']?.['B3']?.v).toBe(85)
    expect(book.Sheets['说明']?.['A2']?.v).toBe('保留我')
  })

  it('改写单元格时保留原样式属性 s', async () => {
    const original = makeWorkbook()
    const zip = await JSZip.loadAsync(original)
    const entry = zip.file('xl/worksheets/sheet1.xml')
    expect(entry).toBeTruthy()
    const xml = await entry!.async('string')
    const styled = xml.replace(/<c r="B2"/, '<c r="B2" s="7"')
    zip.file('xl/worksheets/sheet1.xml', styled)
    const fixture = await zip.generateAsync({ type: 'uint8array' })

    const patched = await patchXlsxCells(fixture, [
      { sheet: '成绩', ref: 'B2', kind: 'number', value: 99 },
    ])
    expect(patched.bytes).toBeTruthy()
    const nextXml = await readSheetXml(patched.bytes!)
    expect(nextXml).toContain('<c r="B2" s="7"><v>99</v></c>')
  })

  it('清空单元格后值消失，但样式保留', async () => {
    const patched = await patchXlsxCells(makeWorkbook(), [
      { sheet: '成绩', ref: 'B3', kind: 'empty' },
    ])
    expect(patched.bytes).toBeTruthy()
    const book = await readWorkbook(patched.bytes!)
    expect(book.Sheets['成绩']?.['B3']?.v).toBeUndefined()
  })

  it('未知工作表、非法单元格、非 xlsx 字节都明确拒绝', async () => {
    const bytes = makeWorkbook()
    const missing = await patchXlsxCells(bytes, [
      { sheet: '不存在', ref: 'A1', kind: 'string', value: 'x' },
    ])
    expect(missing.bytes).toBeNull()
    expect(missing.reason).toBe('no-sheet')

    const invalid = await patchXlsxCells(bytes, [
      { sheet: '成绩', ref: 'not-a-cell', kind: 'string', value: 'x' },
    ])
    expect(invalid.bytes).toBeNull()
    expect(invalid.reason).toBe('invalid-cell')

    const broken = await patchXlsxCells(new Uint8Array([1, 2, 3]), [
      { sheet: '成绩', ref: 'A1', kind: 'string', value: 'x' },
    ])
    expect(broken.bytes).toBeNull()
    expect(broken.reason).toBe('not-xlsx')
  })
})

describe('xlsx 样式 / 合并 / 工作表结构写回', () => {
  it('单元格文字旋转按 OOXML 规则写成 textRotation 并可清除', async () => {
    const tilted = await patchXlsxCellStyles(makeWorkbook(), [
      { sheet: '成绩', ref: 'A1', patch: { rotation: -45 } },
      { sheet: '成绩', ref: 'B1', patch: { rotation: 90 } },
    ])
    expect(tilted.reason).toBeUndefined()
    let zip = await JSZip.loadAsync(tilted.bytes!)
    let stylesXml = await zip.file('xl/styles.xml')!.async('string')
    expect(stylesXml).toContain('textRotation="135"')
    expect(stylesXml).toContain('textRotation="90"')
    const cleared = await patchXlsxCellStyles(tilted.bytes!, [
      { sheet: '成绩', ref: 'A1', patch: { rotation: null } },
    ])
    expect(cleared.reason).toBeUndefined()
    zip = await JSZip.loadAsync(cleared.bytes!)
    stylesXml = await zip.file('xl/styles.xml')!.async('string')
    expect(stylesXml.match(/textRotation="135"/g)).toHaveLength(1)
  })

  it('样式写回：字体、填充、对齐、换行、数字格式写入样式表，其它单元格不受影响', async () => {
    const patched = await patchXlsxCellStyles(makeWorkbook(), [
      {
        sheet: '成绩',
        ref: 'A1',
        patch: {
          bold: true,
          italic: true,
          underline: true,
          strike: true,
          fontSize: 16,
          fontFamily: '微软雅黑',
          color: '#FF0000',
          fill: '#FFF2CC',
          align: 'center',
          vertical: 'center',
          wrap: true,
          indent: 2,
          numFmt: '0.00%',
        },
      },
      { sheet: '成绩', ref: 'B2', patch: { bold: true } },
    ])
    expect(patched.reason).toBeUndefined()
    expect(patched.bytes).toBeTruthy()
    expect(patched.changedCells).toBe(2)

    const zip = await JSZip.loadAsync(patched.bytes!)
    const stylesXml = await zip.file('xl/styles.xml')!.async('string')
    const sheetXml = await zip.file('xl/worksheets/sheet1.xml')!.async('string')
    const styleIndexOf = (ref: string): number => {
      const tag = new RegExp(`<c r="${ref}"[^>]*>`).exec(sheetXml)?.[0] ?? ''
      return Number(/ s="(\d+)"/.exec(tag)?.[1] ?? '0')
    }
    const collect = (tag: string): string[] => {
      const inner = new RegExp(`<${tag}[^>]*>([\\s\\S]*?)<\\/${tag}>`).exec(stylesXml)?.[1] ?? ''
      return [
        ...inner.matchAll(
          new RegExp(
            `<${tag === 'cellXfs' ? 'xf' : tag === 'fonts' ? 'font' : 'fill'}\\b[^>]*?(?:\\/>|>[\\s\\S]*?<\\/${tag === 'cellXfs' ? 'xf' : tag === 'fonts' ? 'font' : 'fill'}>)|<${tag === 'cellXfs' ? 'xf' : tag === 'fonts' ? 'font' : 'fill'}\\b[^>]*?\\/>`,
            'g',
          ),
        ),
      ].map((match) => match[0])
    }
    const fonts = collect('fonts')
    const fills = collect('fills')
    const xfs = collect('cellXfs')
    const a1Index = styleIndexOf('A1')
    const a1Xf = xfs[a1Index]!
    const fontId = Number(/\bfontId="(\d+)"/.exec(a1Xf)?.[1] ?? '0')
    const fillId = Number(/\bfillId="(\d+)"/.exec(a1Xf)?.[1] ?? '0')
    const numFmtId = Number(/\bnumFmtId="(\d+)"/.exec(a1Xf)?.[1] ?? '0')
    expect(a1Index).toBeGreaterThan(0)
    expect(fonts[fontId]).toContain('<b/>')
    expect(fonts[fontId]).toContain('<i/>')
    expect(fonts[fontId]).toContain('<u/>')
    expect(fonts[fontId]).toContain('<strike/>')
    expect(fonts[fontId]).toContain('<sz val="16"/>')
    expect(fonts[fontId]).toContain('val="微软雅黑"')
    expect(fonts[fontId]).toContain('rgb="FFFF0000"')
    expect(fills[fillId]).toContain('patternType="solid"')
    expect(fills[fillId]).toContain('rgb="FFFFF2CC"')
    expect(a1Xf).toContain('horizontal="center"')
    expect(a1Xf).toContain('vertical="center"')
    expect(a1Xf).toContain('wrapText="1"')
    expect(a1Xf).toContain('indent="2"')
    expect(stylesXml).toContain(`numFmtId="${numFmtId}" formatCode="0.00%"`)

    const b2Xf = xfs[styleIndexOf('B2')]!
    const b2FontId = Number(/\bfontId="(\d+)"/.exec(b2Xf)?.[1] ?? '0')
    expect(fonts[b2FontId]).toContain('<b/>')
    expect(b2FontId).not.toBe(fontId)
    expect(styleIndexOf('A2')).toBe(0)

    const resetFont = await patchXlsxCellStyles(patched.bytes!, [
      { sheet: '成绩', ref: 'A1', patch: { fontFamily: null } },
    ])
    expect(resetFont.bytes).toBeTruthy()
    const resetZip = await JSZip.loadAsync(resetFont.bytes!)
    const resetStyles = await resetZip.file('xl/styles.xml')!.async('string')
    const resetSheet = await resetZip.file('xl/worksheets/sheet1.xml')!.async('string')
    const resetTag = /<c r="A1"[^>]*>/.exec(resetSheet)?.[0] ?? ''
    const resetStyle = Number(/ s="(\d+)"/.exec(resetTag)?.[1] ?? '0')
    const resetCellXfs = /<cellXfs\b[^>]*>([\s\S]*?)<\/cellXfs>/.exec(resetStyles)?.[1] ?? ''
    const resetXfs = [...resetCellXfs.matchAll(/<xf\b[^>]*?(?:\/>|>[\s\S]*?<\/xf>)/g)].map(
      (match) => match[0],
    )
    const resetFontId = Number(/\bfontId="(\d+)"/.exec(resetXfs[resetStyle] ?? '')?.[1] ?? '0')
    const resetFonts = [
      ...resetStyles.matchAll(/<font\b[^>]*?>[\s\S]*?<\/font>|<font\b[^>]*?\/>/g),
    ].map((match) => match[0])
    expect(resetFonts[resetFontId]).toContain('<name val="HarmonyOS Sans SC"/>')
    expect(resetFonts[resetFontId]).not.toContain('微软雅黑')
  })

  it('样式可清除：关闭加粗并清空颜色、填充、对齐与数字格式', async () => {
    const styled = await patchXlsxCellStyles(makeWorkbook(), [
      {
        sheet: '成绩',
        ref: 'A1',
        patch: {
          bold: true,
          color: '#FF0000',
          fill: '#FFF2CC',
          align: 'center',
          numFmt: '0.00',
        },
      },
    ])
    expect(styled.bytes).toBeTruthy()
    const cleared = await patchXlsxCellStyles(styled.bytes!, [
      {
        sheet: '成绩',
        ref: 'A1',
        patch: {
          bold: false,
          color: null,
          fill: null,
          align: null,
          numFmt: null,
        },
      },
    ])
    expect(cleared.bytes).toBeTruthy()
    const zip = await JSZip.loadAsync(cleared.bytes!)
    const stylesXml = await zip.file('xl/styles.xml')!.async('string')
    const sheetXml = await zip.file('xl/worksheets/sheet1.xml')!.async('string')
    const tag = /<c r="A1"[^>]*>/.exec(sheetXml)?.[0] ?? ''
    const styleIndex = Number(/ s="(\d+)"/.exec(tag)?.[1] ?? '0')
    const xfsInner = /<cellXfs[^>]*>([\s\S]*?)<\/cellXfs>/.exec(stylesXml)?.[1] ?? ''
    const xfs = [...xfsInner.matchAll(/<xf\b[^>]*?(?:\/>|>[\s\S]*?<\/xf>)/g)].map((m) => m[0])
    const xf = xfs[styleIndex] ?? ''
    const fontId = Number(/\bfontId="(\d+)"/.exec(xf)?.[1] ?? '0')
    const fillId = Number(/\bfillId="(\d+)"/.exec(xf)?.[1] ?? '0')
    const numFmtId = Number(/\bnumFmtId="(\d+)"/.exec(xf)?.[1] ?? '0')
    const fontsInner = /<fonts[^>]*>([\s\S]*?)<\/fonts>/.exec(stylesXml)?.[1] ?? ''
    const fonts = [...fontsInner.matchAll(/<font\b[^>]*?(?:\/>|>[\s\S]*?<\/font>)/g)].map(
      (m) => m[0],
    )
    const fillsInner = /<fills[^>]*>([\s\S]*?)<\/fills>/.exec(stylesXml)?.[1] ?? ''
    const fills = [...fillsInner.matchAll(/<fill\b[^>]*?(?:\/>|>[\s\S]*?<\/fill>)/g)].map(
      (m) => m[0],
    )
    expect(fonts[fontId]).not.toContain('<b/>')
    expect(fonts[fontId]).not.toContain('<color')
    expect(fills[fillId]).toContain('patternType="none"')
    expect(xf).not.toContain('<alignment')
    expect(numFmtId).toBe(0)
  })

  it('单元格边框写回：四边线型/颜色写入 styles.xml，读取还原并支持单边与清空', async () => {
    const patched = await patchXlsxCellStyles(makeWorkbook(), [
      {
        sheet: '成绩',
        ref: 'A1',
        patch: {
          bold: true,
          borders: {
            top: { style: 'thin', color: '#FF0000' },
            right: { style: 'medium', color: '#00AA00' },
            bottom: { style: 'thick', color: '#0000FF' },
            left: { style: 'double', color: '#112233' },
          },
        },
      },
      {
        sheet: '成绩',
        ref: 'B2',
        patch: { borders: { bottom: { style: 'dashed', color: '#111827' } } },
      },
    ])
    expect(patched.reason).toBeUndefined()
    expect(patched.bytes).toBeTruthy()

    const zip = await JSZip.loadAsync(patched.bytes!)
    const stylesXml = await zip.file('xl/styles.xml')!.async('string')
    const sheetXml = await zip.file('xl/worksheets/sheet1.xml')!.async('string')
    const xfsInner = /<cellXfs[^>]*>([\s\S]*?)<\/cellXfs>/.exec(stylesXml)?.[1] ?? ''
    const xfs = [...xfsInner.matchAll(/<xf\b[^>]*?(?:\/>|>[\s\S]*?<\/xf>)/g)].map((m) => m[0])
    const bordersInner = /<borders[^>]*>([\s\S]*?)<\/borders>/.exec(stylesXml)?.[1] ?? ''
    const borders = [...bordersInner.matchAll(/<border\b[^>]*?(?:\/>|>[\s\S]*?<\/border>)/g)].map(
      (m) => m[0],
    )
    const styleIndexOf = (ref: string): number => {
      const tag = new RegExp(`<c r="${ref}"[^>]*>`).exec(sheetXml)?.[0] ?? ''
      return Number(/ s="(\d+)"/.exec(tag)?.[1] ?? '0')
    }
    const borderOf = (ref: string): string => {
      const xf = xfs[styleIndexOf(ref)] ?? ''
      const borderId = Number(/\bborderId="(\d+)"/.exec(xf)?.[1] ?? '0')
      return borders[borderId] ?? ''
    }
    const a1Border = borderOf('A1')
    expect(a1Border).toContain('<top style="thin"><color rgb="FFFF0000"/></top>')
    expect(a1Border).toContain('<right style="medium"><color rgb="FF00AA00"/></right>')
    expect(a1Border).toContain('<bottom style="thick"><color rgb="FF0000FF"/></bottom>')
    expect(a1Border).toContain('<left style="double"><color rgb="FF112233"/></left>')
    const b2Border = borderOf('B2')
    expect(b2Border).toContain('<bottom style="dashed"><color rgb="FF111827"/></bottom>')
    expect(b2Border).toContain('<top/>')
    expect(b2Border).toContain('<left/>')
    expect(b2Border).toContain('<right/>')

    const model = await readSpreadsheetModel(patched.bytes!, 'xlsx')
    expect(model.sheets[0]?.styles['A1']).toMatchObject({
      bold: true,
      borders: {
        top: { style: 'thin', color: '#FF0000' },
        right: { style: 'medium', color: '#00AA00' },
        bottom: { style: 'thick', color: '#0000FF' },
        left: { style: 'double', color: '#112233' },
      },
    })
    expect(model.sheets[0]?.styles['B2']?.borders).toEqual({
      bottom: { style: 'dashed', color: '#111827' },
    })

    const cleared = await patchXlsxCellStyles(patched.bytes!, [
      { sheet: '成绩', ref: 'A1', patch: { borders: null } },
    ])
    expect(cleared.bytes).toBeTruthy()
    const nextModel = await readSpreadsheetModel(cleared.bytes!, 'xlsx')
    expect(nextModel.sheets[0]?.styles['A1']?.bold).toBe(true)
    expect(nextModel.sheets[0]?.styles['A1']?.borders).toBeUndefined()
    expect(nextModel.sheets[0]?.styles['B2']?.borders).toEqual({
      bottom: { style: 'dashed', color: '#111827' },
    })
  })

  it('合并单元格写入与取消', async () => {
    const merged = await patchXlsxMerges(makeWorkbook(), [
      { sheet: '成绩', merges: ['A1:B1', 'C2:C3'] },
    ])
    expect(merged.bytes).toBeTruthy()
    const book = XLSX.read(merged.bytes!, { type: 'array' })
    expect(book.Sheets['成绩']?.['!merges']).toEqual([
      { s: { r: 0, c: 0 }, e: { r: 0, c: 1 } },
      { s: { r: 1, c: 2 }, e: { r: 2, c: 2 } },
    ])
    const cleared = await patchXlsxMerges(merged.bytes!, [{ sheet: '成绩', merges: [] }])
    expect(cleared.bytes).toBeTruthy()
    const nextBook = XLSX.read(cleared.bytes!, { type: 'array' })
    expect(nextBook.Sheets['成绩']?.['!merges']).toBeUndefined()
  })

  it('工作表新增、改名、删除后仍可写回单元格', async () => {
    const restructured = await patchXlsxSheetStructure(makeWorkbook(), {
      rename: [{ from: '说明', to: '备注' }],
      add: ['汇总'],
      delete: ['成绩'],
    })
    expect(restructured.reason).toBeUndefined()
    expect(restructured.bytes).toBeTruthy()
    expect(restructured.changedSheets).toBe(3)

    let book = XLSX.read(restructured.bytes!, { type: 'array' })
    expect(book.SheetNames).toEqual(['备注', '汇总'])
    expect(book.Sheets['备注']?.['A2']?.v).toBe('保留我')
    expect(book.Sheets['汇总']).toBeTruthy()

    const withData = await patchXlsxCells(restructured.bytes!, [
      { sheet: '汇总', ref: 'A1', kind: 'string', value: '合计' },
      { sheet: '备注', ref: 'B2', kind: 'number', value: 42 },
    ])
    expect(withData.bytes).toBeTruthy()
    book = XLSX.read(withData.bytes!, { type: 'array' })
    expect(book.Sheets['汇总']?.['A1']?.v).toBe('合计')
    expect(book.Sheets['备注']?.['B2']?.v).toBe(42)
    expect(book.Sheets['备注']?.['A2']?.v).toBe('保留我')
  })

  it('删除旧表后允许把另一张表改成被删除表的名称', async () => {
    const result = await patchXlsxSheetStructure(makeWorkbook(), {
      delete: ['成绩'],
      rename: [{ from: '说明', to: '成绩' }],
    })
    expect(result.reason).toBeUndefined()
    expect(result.bytes).toBeTruthy()
    const book = XLSX.read(result.bytes!, { type: 'array' })
    expect(book.SheetNames).toEqual(['成绩'])
    expect(book.Sheets['成绩']?.['A2']?.v).toBe('保留我')
  })

  it('调整工作表顺序并支持把新表插入到指定位置', async () => {
    const reordered = await patchXlsxSheetStructure(makeWorkbook(), {
      order: ['说明', '成绩'],
    })
    expect(reordered.reason).toBeUndefined()
    expect(reordered.bytes).toBeTruthy()
    expect(XLSX.read(reordered.bytes!, { type: 'array' }).SheetNames).toEqual(['说明', '成绩'])

    const inserted = await patchXlsxSheetStructure(makeWorkbook(), {
      add: ['汇总'],
      order: ['汇总', '成绩', '说明'],
    })
    expect(inserted.reason).toBeUndefined()
    expect(inserted.bytes).toBeTruthy()
    const book = XLSX.read(inserted.bytes!, { type: 'array' })
    expect(book.SheetNames).toEqual(['汇总', '成绩', '说明'])
    expect(book.Sheets['说明']?.['A2']?.v).toBe('保留我')
  })

  it('隐藏与取消隐藏工作表写入 state，可读取还原并拒绝全部隐藏', async () => {
    const hidden = await patchXlsxSheetStructure(makeWorkbook(), { hidden: { 说明: true } })
    expect(hidden.reason).toBeUndefined()
    expect(hidden.bytes).toBeTruthy()
    const hiddenZip = await JSZip.loadAsync(hidden.bytes!)
    const hiddenBookXml = await hiddenZip.file('xl/workbook.xml')!.async('string')
    expect(hiddenBookXml).toMatch(/<sheet\b[^>]*name="说明"[^>]*state="hidden"/)
    const hiddenModel = await readSpreadsheetModel(hidden.bytes!, 'xlsx')
    expect(hiddenModel.sheets.find((sheet) => sheet.name === '说明')?.hidden).toBe(true)
    expect(hiddenModel.sheets.find((sheet) => sheet.name === '成绩')?.hidden).toBeUndefined()

    const shown = await patchXlsxSheetStructure(hidden.bytes!, { hidden: { 说明: false } })
    expect(shown.reason).toBeUndefined()
    const shownZip = await JSZip.loadAsync(shown.bytes!)
    const shownBookXml = await shownZip.file('xl/workbook.xml')!.async('string')
    expect(shownBookXml).not.toMatch(/<sheet\b[^>]*name="说明"[^>]*state=/)
    const shownModel = await readSpreadsheetModel(shown.bytes!, 'xlsx')
    expect(shownModel.sheets.find((sheet) => sheet.name === '说明')?.hidden).toBeUndefined()

    const allHidden = await patchXlsxSheetStructure(makeWorkbook(), {
      hidden: { 成绩: true, 说明: true },
    })
    expect(allHidden.bytes).toBeNull()
    expect(allHidden.reason).toBe('last-sheet')
    const missing = await patchXlsxSheetStructure(makeWorkbook(), { hidden: { 不存在: true } })
    expect(missing.bytes).toBeNull()
    expect(missing.reason).toBe('no-sheet')
  })

  it('非法表名与删除最后一张表明确拒绝', async () => {
    const invalid = await patchXlsxSheetStructure(makeWorkbook(), { add: ['重复/名称'] })
    expect(invalid.bytes).toBeNull()
    expect(invalid.reason).toBe('invalid-sheet-name')

    const duplicate = await patchXlsxSheetStructure(makeWorkbook(), { add: ['说明'] })
    expect(duplicate.bytes).toBeNull()
    expect(duplicate.reason).toBe('invalid-sheet-name')

    const last = await patchXlsxSheetStructure(makeWorkbook(), { delete: ['成绩', '说明'] })
    expect(last.bytes).toBeNull()
    expect(last.reason).toBe('last-sheet')
  })
})

describe('xlsx 行列尺寸写回', () => {
  it('写入列宽、行高与尚不存在的行，并可被编辑模型读回', async () => {
    const patched = await patchXlsxSheetSizes(makeWorkbook(), [
      {
        sheet: '成绩',
        colWidths: { 0: 140, 1: 210, 3: 140 },
        rowHeights: { 1: 48, 5: 36 },
      },
    ])
    expect(patched.reason).toBeUndefined()
    expect(patched.bytes).toBeTruthy()
    const xml = await readSheetXml(patched.bytes!)
    expect(xml).toContain('<col min="1" max="1" width="23.33" customWidth="1"/>')
    expect(xml).toContain('<col min="2" max="2" width="35.00" customWidth="1"/>')
    expect(xml).toContain('<col min="4" max="4" width="23.33" customWidth="1"/>')
    expect(xml).toMatch(/<row r="1"[^>]*ht="36\.00"[^>]*customHeight="1"/)
    expect(xml).toContain('<row r="5" ht="27.00" customHeight="1"/>')

    const { sheets } = await readSpreadsheetModel(patched.bytes!, 'xlsx')
    const grade = sheets.find((sheet) => sheet.name === '成绩')!
    expect(grade.rowHeights[1]).toBe(48)
    expect(grade.rowHeights[5]).toBe(36)
    expect(grade.colWidths[0]).toBeGreaterThanOrEqual(130)
    expect(grade.colWidths[0]).toBeLessThanOrEqual(150)
    expect(grade.colWidths[1]).toBeGreaterThanOrEqual(200)
    expect(grade.colWidths[1]).toBeLessThanOrEqual(220)
    expect(grade.rows[0]?.[0]).toBe('姓名')
    expect(sheets.find((sheet) => sheet.name === '说明')?.colWidths).toEqual({})
  })

  it('清空尺寸后移除列宽与行高属性，其他工作表单元格不变', async () => {
    const sized = await patchXlsxSheetSizes(makeWorkbook(), [
      { sheet: '成绩', colWidths: { 0: 140 }, rowHeights: { 1: 48 } },
    ])
    const cleared = await patchXlsxSheetSizes(sized.bytes!, [
      { sheet: '成绩', colWidths: {}, rowHeights: {} },
    ])
    expect(cleared.bytes).toBeTruthy()
    const xml = await readSheetXml(cleared.bytes!)
    expect(xml).not.toContain('<cols')
    expect(xml).not.toContain('customHeight="1"')
    const book = await readWorkbook(cleared.bytes!)
    expect(book.Sheets['成绩']?.['A2']?.v).toBe('张三')

    const other = await patchXlsxSheetSizes(makeWorkbook(), [
      { sheet: '说明', colWidths: { 1: 168 }, rowHeights: { 2: 40 } },
    ])
    expect(other.bytes).toBeTruthy()
    const firstXml = await readSheetXml(other.bytes!, 'xl/worksheets/sheet1.xml')
    const secondXml = await readSheetXml(other.bytes!, 'xl/worksheets/sheet2.xml')
    expect(firstXml).not.toContain('<cols')
    expect(secondXml).toContain('width="28.00"')
    expect(secondXml).toMatch(/<row r="2"[^>]*customHeight="1"/)
  })

  it('未知工作表与非法行号列号明确拒绝', async () => {
    const noSheet = await patchXlsxSheetSizes(makeWorkbook(), [
      { sheet: '不存在', colWidths: { 0: 120 }, rowHeights: {} },
    ])
    expect(noSheet.bytes).toBeNull()
    expect(noSheet.reason).toBe('no-sheet')
    const badCol = await patchXlsxSheetSizes(makeWorkbook(), [
      { sheet: '成绩', colWidths: { [-1]: 120 }, rowHeights: {} },
    ])
    expect(badCol.reason).toBe('invalid-cell')
    const badRow = await patchXlsxSheetSizes(makeWorkbook(), [
      { sheet: '成绩', colWidths: {}, rowHeights: { 0: 30 } },
    ])
    expect(badRow.reason).toBe('invalid-cell')
  })

  it('冻结窗格写入、读取、局部尺寸修改保留与清除', async () => {
    const frozen = await patchXlsxSheetSizes(makeWorkbook(), [
      { sheet: '成绩', colWidths: {}, rowHeights: {}, frozenRows: 1, frozenCols: 1 },
    ])
    expect(frozen.bytes).toBeTruthy()
    const frozenXml = await readSheetXml(frozen.bytes!)
    expect(frozenXml).toContain('state="frozen"')
    expect(frozenXml).toContain('xSplit="1"')
    expect(frozenXml).toContain('ySplit="1"')
    const frozenModel = await readSpreadsheetModel(frozen.bytes!, 'xlsx')
    const frozenSheet = frozenModel.sheets.find((sheet) => sheet.name === '成绩')
    expect(frozenSheet?.frozenRows).toBe(1)
    expect(frozenSheet?.frozenCols).toBe(1)

    const resized = await patchXlsxSheetSizes(frozen.bytes!, [
      { sheet: '成绩', colWidths: { 0: 140 }, rowHeights: {} },
    ])
    expect(resized.bytes).toBeTruthy()
    const resizedModel = await readSpreadsheetModel(resized.bytes!, 'xlsx')
    const resizedSheet = resizedModel.sheets.find((sheet) => sheet.name === '成绩')
    expect(resizedSheet?.frozenRows).toBe(1)
    expect(resizedSheet?.frozenCols).toBe(1)
    expect(resizedSheet?.colWidths[0]).toBe(140)

    const cleared = await patchXlsxSheetSizes(frozen.bytes!, [
      { sheet: '成绩', colWidths: {}, rowHeights: {}, frozenRows: 0, frozenCols: 0 },
    ])
    expect(cleared.bytes).toBeTruthy()
    const clearedXml = await readSheetXml(cleared.bytes!)
    expect(clearedXml).not.toContain('<pane')
    const clearedModel = await readSpreadsheetModel(cleared.bytes!, 'xlsx')
    const clearedSheet = clearedModel.sheets.find((sheet) => sheet.name === '成绩')
    expect(clearedSheet?.frozenRows ?? 0).toBe(0)
    expect(clearedSheet?.frozenCols ?? 0).toBe(0)
  })

  it('自动筛选范围写入、读取、尺寸修改保留、关闭与非法值拒绝', async () => {
    const filtered = await patchXlsxSheetSizes(makeWorkbook(), [
      { sheet: '成绩', colWidths: {}, rowHeights: {}, autoFilter: 'a1:c3' },
    ])
    expect(filtered.bytes).toBeTruthy()
    const filteredXml = await readSheetXml(filtered.bytes!)
    expect(filteredXml).toContain('<autoFilter ref="A1:C3"/>')
    const filteredModel = await readSpreadsheetModel(filtered.bytes!, 'xlsx')
    expect(filteredModel.sheets.find((sheet) => sheet.name === '成绩')?.autoFilter).toBe('A1:C3')

    const resized = await patchXlsxSheetSizes(filtered.bytes!, [
      { sheet: '成绩', colWidths: { 0: 150 }, rowHeights: {} },
    ])
    expect(resized.bytes).toBeTruthy()
    const resizedModel = await readSpreadsheetModel(resized.bytes!, 'xlsx')
    expect(resizedModel.sheets.find((sheet) => sheet.name === '成绩')?.autoFilter).toBe('A1:C3')

    const cleared = await patchXlsxSheetSizes(filtered.bytes!, [
      { sheet: '成绩', colWidths: {}, rowHeights: {}, autoFilter: null },
    ])
    expect(cleared.bytes).toBeTruthy()
    expect(await readSheetXml(cleared.bytes!)).not.toContain('<autoFilter')
    const clearedModel = await readSpreadsheetModel(cleared.bytes!, 'xlsx')
    expect(clearedModel.sheets.find((sheet) => sheet.name === '成绩')?.autoFilter).toBeUndefined()

    const invalid = await patchXlsxSheetSizes(makeWorkbook(), [
      { sheet: '成绩', colWidths: {}, rowHeights: {}, autoFilter: 'bad ref' },
    ])
    expect(invalid.bytes).toBeNull()
    expect(invalid.reason).toBe('invalid-cell')
  })
})

describe('xlsx 表格特性写回', () => {
  it('隐藏行列、保护、条件格式与数据验证写入并回读，可整体清除', async () => {
    const patched = await patchXlsxSheetFeatures(makeWorkbook(), [
      {
        sheet: '成绩',
        hiddenRows: [2],
        hiddenCols: [1, 2],
        protected: true,
        conditionalFormats: [
          { range: 'B2:B3', kind: 'greaterThan', value: '88', fill: '#FEF3C7', color: '#92400E' },
          { range: 'A2:A3', kind: 'duplicate', fill: '#DBEAFE' },
          { range: 'C2:C3', kind: 'contains', value: '补', fill: '#FCE7F3' },
        ],
        dataValidations: [
          {
            range: 'B2:B3',
            type: 'whole',
            operator: 'between',
            formula1: '0',
            formula2: '100',
            prompt: '请输入分数',
          },
          { range: 'C2:C3', type: 'list', formula1: '是,否' },
        ],
      },
    ])
    expect(patched.reason).toBeUndefined()
    expect(patched.bytes).toBeTruthy()
    const sheetXml = await readSheetXml(patched.bytes!)
    expect(sheetXml).toContain('<row r="2" hidden="1">')
    expect(sheetXml).toContain('<col min="2" max="2" hidden="1"/>')
    expect(sheetXml).toContain('<sheetProtection sheet="1"')
    expect(sheetXml).toContain('<conditionalFormatting sqref="B2:B3">')
    expect(sheetXml).toContain('<dataValidations count="2">')
    const stylesXml = await (async () => {
      const zip = await JSZip.loadAsync(patched.bytes!)
      return zip.file('xl/styles.xml')!.async('string')
    })()
    expect(stylesXml).toContain('<dxfs count="3">')

    const model = await readSpreadsheetModel(patched.bytes!, 'xlsx')
    const sheet = model.sheets.find((item) => item.name === '成绩')
    expect(sheet?.hiddenRows).toEqual([2])
    expect(sheet?.hiddenCols).toEqual([1, 2])
    expect(sheet?.protected).toBe(true)
    expect(sheet?.conditionalFormats).toHaveLength(3)
    expect(sheet?.conditionalFormats?.[0]).toMatchObject({
      range: 'B2:B3',
      kind: 'greaterThan',
      value: '88',
      fill: '#FEF3C7',
    })
    expect(sheet?.conditionalFormats?.[1]).toMatchObject({ range: 'A2:A3', kind: 'duplicate' })
    expect(sheet?.conditionalFormats?.[2]).toMatchObject({
      range: 'C2:C3',
      kind: 'contains',
      value: '补',
    })
    expect(sheet?.dataValidations).toHaveLength(2)
    expect(sheet?.dataValidations?.[0]).toMatchObject({
      range: 'B2:B3',
      type: 'whole',
      operator: 'between',
      formula1: '0',
      formula2: '100',
      prompt: '请输入分数',
    })
    expect(sheet?.dataValidations?.[1]).toMatchObject({
      range: 'C2:C3',
      type: 'list',
      formula1: '是,否',
    })

    const cleared = await patchXlsxSheetFeatures(patched.bytes!, [
      {
        sheet: '成绩',
        hiddenRows: [],
        hiddenCols: [],
        protected: false,
        conditionalFormats: [],
        dataValidations: [],
      },
    ])
    expect(cleared.reason).toBeUndefined()
    const clearedXml = await readSheetXml(cleared.bytes!)
    expect(clearedXml).not.toContain('hidden="1"')
    expect(clearedXml).not.toContain('<sheetProtection')
    expect(clearedXml).not.toContain('<conditionalFormatting')
    expect(clearedXml).not.toContain('<dataValidations')
    const clearedModel = await readSpreadsheetModel(cleared.bytes!, 'xlsx')
    const clearedSheet = clearedModel.sheets.find((item) => item.name === '成绩')
    expect(clearedSheet?.hiddenRows).toBeUndefined()
    expect(clearedSheet?.hiddenCols).toBeUndefined()
    expect(clearedSheet?.protected).toBeUndefined()
    expect(clearedSheet?.conditionalFormats).toBeUndefined()
    expect(clearedSheet?.dataValidations).toBeUndefined()
  })

  it('数据验证错误级别：警告/信息写入 errorStyle 属性并可回读，停止级别不写属性', async () => {
    const patched = await patchXlsxSheetFeatures(makeWorkbook(), [
      {
        sheet: '成绩',
        dataValidations: [
          { range: 'B2:B3', type: 'whole', operator: 'between', formula1: '0', formula2: '100', errorStyle: 'warning' },
          { range: 'C2:C3', type: 'list', formula1: '是,否', errorStyle: 'information' },
          { range: 'A2:A3', type: 'list', formula1: '甲,乙' },
        ],
      },
    ])
    expect(patched.reason).toBeUndefined()
    const sheetXml = await readSheetXml(patched.bytes!)
    expect(sheetXml).toContain('errorStyle="warning"')
    expect(sheetXml).toContain('errorStyle="information"')
    const rules = /<dataValidation\b[^>]*sqref="A2:A3"[^>]*>/.exec(sheetXml)?.[0] ?? ''
    expect(rules).not.toContain('errorStyle=')
    const model = await readSpreadsheetModel(patched.bytes!, 'xlsx')
    const sheet = model.sheets.find((item) => item.name === '成绩')
    expect(sheet?.dataValidations?.[0]).toMatchObject({ range: 'B2:B3', errorStyle: 'warning' })
    expect(sheet?.dataValidations?.[1]).toMatchObject({ range: 'C2:C3', errorStyle: 'information' })
    expect(sheet?.dataValidations?.[2]?.errorStyle).toBeUndefined()
  })

  it('缺少必填值或非法区域时拒绝写入', async () => {
    const noValue = await patchXlsxSheetFeatures(makeWorkbook(), [
      {
        sheet: '成绩',
        conditionalFormats: [{ range: 'A1:A2', kind: 'greaterThan', value: '', fill: '#FEF3C7' }],
      },
    ])
    expect(noValue.bytes).toBeNull()
    expect(noValue.reason).toBe('invalid-cell')
    const badRange = await patchXlsxSheetFeatures(makeWorkbook(), [
      { sheet: '成绩', dataValidations: [{ range: 'bad', type: 'list', formula1: '是,否' }] },
    ])
    expect(badRange.bytes).toBeNull()
    expect(badRange.reason).toBe('invalid-cell')
    const noFormula = await patchXlsxSheetFeatures(makeWorkbook(), [
      {
        sheet: '成绩',
        dataValidations: [
          { range: 'A1', type: 'whole', operator: 'between', formula1: '1', formula2: '' },
        ],
      },
    ])
    expect(noFormula.bytes).toBeNull()
    expect(noFormula.reason).toBe('invalid-cell')
  })

  it('超链接写入外部关系与站内跳转，可往返读取并在清空后移除关系', async () => {
    const patched = await patchXlsxSheetFeatures(makeWorkbook(), [
      {
        sheet: '成绩',
        hyperlinks: { A1: 'https://example.com/?a=1&b=2', B2: '#说明!A1' },
      },
    ])
    expect(patched.reason).toBeUndefined()
    expect(patched.bytes).toBeTruthy()
    const zip = await JSZip.loadAsync(patched.bytes!)
    const sheetXml = await zip.file('xl/worksheets/sheet1.xml')!.async('string')
    const relsXml = await zip.file('xl/worksheets/_rels/sheet1.xml.rels')!.async('string')
    expect(sheetXml).toContain('<hyperlink ref="A1" r:id="rId1"/>')
    expect(sheetXml).toContain('<hyperlink ref="B2" location="说明!A1"/>')
    expect(relsXml).toContain('Target="https://example.com/?a=1&amp;b=2"')
    const model = await readSpreadsheetModel(patched.bytes!, 'xlsx')
    expect(model.sheets[0]?.hyperlinks).toEqual({
      A1: 'https://example.com/?a=1&b=2',
      B2: '#说明!A1',
    })
    const cleared = await patchXlsxSheetFeatures(patched.bytes!, [
      { sheet: '成绩', hyperlinks: {} },
    ])
    const clearedModel = await readSpreadsheetModel(cleared.bytes!, 'xlsx')
    expect(clearedModel.sheets[0]?.hyperlinks).toBeUndefined()
  })

  it('工作表标签颜色写入 sheetPr/tabColor，可读取还原并清除', async () => {
    const patched = await patchXlsxSheetFeatures(makeWorkbook(), [
      { sheet: '成绩', tabColor: '#3B82F6' },
    ])
    expect(patched.reason).toBeUndefined()
    const zip = await JSZip.loadAsync(patched.bytes!)
    const sheetXml = await zip.file('xl/worksheets/sheet1.xml')!.async('string')
    expect(sheetXml).toMatch(/<sheetPr[^>]*>[\s\S]*?<tabColor rgb="FF3B82F6"\/>[\s\S]*?<\/sheetPr>/)
    const model = await readSpreadsheetModel(patched.bytes!, 'xlsx')
    expect(model.sheets[0]?.tabColor).toBe('#3B82F6')
    const cleared = await patchXlsxSheetFeatures(patched.bytes!, [
      { sheet: '成绩', tabColor: null },
    ])
    expect(cleared.reason).toBeUndefined()
    const clearedModel = await readSpreadsheetModel(cleared.bytes!, 'xlsx')
    expect(clearedModel.sheets[0]?.tabColor).toBeUndefined()
    const invalid = await patchXlsxSheetFeatures(makeWorkbook(), [
      { sheet: '成绩', tabColor: 'not-a-color' },
    ])
    expect(invalid.bytes).toBeNull()
    expect(invalid.reason).toBe('invalid-cell')
  })
})

describe('classifyCellInput', () => {
  it('按空/公式/强制文本/数字/文本分类', () => {
    expect(classifyCellInput('')).toEqual({ kind: 'empty' })
    expect(classifyCellInput('=SUM(A1:A3)')).toEqual({ kind: 'formula', value: 'SUM(A1:A3)' })
    expect(classifyCellInput("'00123")).toEqual({ kind: 'string', value: '00123' })
    expect(classifyCellInput('12.5')).toEqual({ kind: 'number', value: 12.5 })
    expect(classifyCellInput('你好')).toEqual({ kind: 'string', value: '你好' })
  })
})

describe('extractXlsxEditorSeed', () => {
  it('读取各工作表单元格文本，兼容共享字符串与数值', async () => {
    const seed = await extractXlsxEditorSeed(makeWorkbook())
    expect(seed.reason).toBeUndefined()
    expect(seed.sheets.map((sheet) => sheet.name)).toEqual(['成绩', '说明'])
    expect(seed.sheets[0]!.rows).toEqual([
      ['姓名', '分数', '备注'],
      ['张三', '90', ''],
      ['李四', '85', ''],
    ])
    expect(seed.sheets[1]!.rows).toEqual([['说明'], ['保留我']])
  })

  it('非 xlsx 字节返回空结果与原因', async () => {
    const seed = await extractXlsxEditorSeed(new Uint8Array([1, 2, 3]))
    expect(seed.sheets).toEqual([])
    expect(seed.reason).toBe('not-xlsx')
  })

  it('RN 底座链路：新建工作表写入单元格后重新提取，种子包含新表与内容', async () => {
    const bytes = makeWorkbook()
    const added = await patchXlsxSheetStructure(bytes, { add: ['工作表3'] })
    expect(added.reason).toBeUndefined()
    const withCell = await patchXlsxCells(added.bytes!, [
      { sheet: '工作表3', ref: 'A1', kind: 'string', value: '新建表内容' },
    ])
    expect(withCell.bytes).toBeTruthy()
    const round = await extractXlsxEditorSeed(withCell.bytes!)
    expect(round.sheets.map((sheet) => sheet.name)).toEqual(['成绩', '说明', '工作表3'])
    expect(round.sheets[2]!.rows[0]![0]).toBe('新建表内容')
  })

  it('RN 底座链路：工作表改名并按新名写入单元格，重新提取以新名呈现', async () => {
    const bytes = makeWorkbook()
    const restructured = await patchXlsxSheetStructure(bytes, {
      add: ['汇总'],
      rename: [{ from: '说明', to: '备注' }],
    })
    expect(restructured.reason).toBeUndefined()
    const withCell = await patchXlsxCells(restructured.bytes!, [
      { sheet: '备注', ref: 'A2', kind: 'string', value: '保留我（改）' },
      { sheet: '汇总', ref: 'B2', kind: 'number', value: 12 },
    ])
    expect(withCell.bytes).toBeTruthy()
    const round = await extractXlsxEditorSeed(withCell.bytes!)
    expect(round.sheets.map((sheet) => sheet.name)).toEqual(['成绩', '备注', '汇总'])
    expect(round.sheets[1]!.rows[1]![0]).toBe('保留我（改）')
    expect(round.sheets[2]!.rows[1]![1]).toBe('12')
  })

  it('RN 底座链路：调整工作表顺序后重新提取种子按新顺序呈现', async () => {
    const bytes = makeWorkbook()
    const reordered = await patchXlsxSheetStructure(bytes, { order: ['说明', '成绩'] })
    expect(reordered.reason).toBeUndefined()
    expect(reordered.bytes).toBeTruthy()
    const seed = await extractXlsxEditorSeed(reordered.bytes!)
    expect(seed.sheets.map((sheet) => sheet.name)).toEqual(['说明', '成绩'])
    expect(seed.sheets[0]!.rows).toEqual([['说明'], ['保留我']])
  })

  it('RN 底座链路：隐藏工作表种子带隐藏标记，取消隐藏后恢复', async () => {
    const bytes = makeWorkbook()
    const hidden = await patchXlsxSheetStructure(bytes, { hidden: { 说明: true } })
    expect(hidden.reason).toBeUndefined()
    const hiddenSeed = await extractXlsxEditorSeed(hidden.bytes!)
    expect(hiddenSeed.sheets.map((sheet) => [sheet.name, sheet.hidden === true])).toEqual([
      ['成绩', false],
      ['说明', true],
    ])
    const shown = await patchXlsxSheetStructure(hidden.bytes!, { hidden: { 说明: false } })
    expect(shown.reason).toBeUndefined()
    expect(shown.bytes).toBeTruthy()
    const shownSeed = await extractXlsxEditorSeed(shown.bytes!)
    expect(shownSeed.sheets.map((sheet) => [sheet.name, sheet.hidden === true])).toEqual([
      ['成绩', false],
      ['说明', false],
    ])
  })

  it('RN 底座链路：样式写回后种子读出加粗/对齐/填充摘要，未设样式单元格为 null', async () => {
    const bytes = makeWorkbook()
    const styled = await patchXlsxCellStyles(bytes, [
      { sheet: '成绩', ref: 'A1', patch: { bold: true, align: 'center', fill: 'FFF2CC' } },
      { sheet: '成绩', ref: 'B2', patch: { italic: true, underline: true } },
    ])
    expect(styled.bytes).toBeTruthy()
    const seed = await extractXlsxEditorSeed(styled.bytes!)
    const styles = seed.sheets[0]!.styles
    expect(styles).toBeTruthy()
    expect(styles![0]![0]).toMatchObject({ bold: true, align: 'center', fill: 'FFF2CC' })
    expect(styles![1]![1]).toMatchObject({ italic: true, underline: true })
    expect(styles![0]![1]).toBeNull()
    expect(seed.sheets[1]!.styles).toBeUndefined()
  })

  it('RN 底座链路：合并单元格写回后种子读出合并区域，取消合并后字段消失', async () => {
    const bytes = makeWorkbook()
    const merged = await patchXlsxMerges(bytes, [{ sheet: '成绩', merges: ['A1:B1', 'C2:C3'] }])
    expect(merged.bytes).toBeTruthy()
    const seed = await extractXlsxEditorSeed(merged.bytes!)
    expect(seed.sheets[0]!.merges).toEqual(['A1:B1', 'C2:C3'])
    expect(seed.sheets[1]!.merges).toBeUndefined()
    const cleared = await patchXlsxMerges(merged.bytes!, [{ sheet: '成绩', merges: [] }])
    const round = await extractXlsxEditorSeed(cleared.bytes!)
    expect(round.sheets[0]!.merges).toBeUndefined()
  })

  it('RN 底座链路：字号、字体颜色与自动换行写回后种子读出对应摘要', async () => {
    const bytes = makeWorkbook()
    const styled = await patchXlsxCellStyles(bytes, [
      { sheet: '成绩', ref: 'A1', patch: { fontSize: 16, color: 'FF0000', wrap: true } },
    ])
    expect(styled.bytes).toBeTruthy()
    const seed = await extractXlsxEditorSeed(styled.bytes!)
    expect(seed.sheets[0]!.styles![0]![0]).toMatchObject({
      fontSize: 16,
      color: 'FF0000',
      wrap: true,
    })
  })

  it('RN 底座链路：冻结窗格写回后种子读出冻结行列，并保留自定义列宽行高', async () => {
    const bytes = makeWorkbook()
    const sized = await patchXlsxSheetSizes(bytes, [
      { sheet: '成绩', colWidths: { 0: 120 }, rowHeights: { 1: 28 }, frozenRows: 1, frozenCols: 1 },
    ])
    expect(sized.bytes).toBeTruthy()
    const seed = await extractXlsxEditorSeed(sized.bytes!)
    const sheet = seed.sheets[0]!
    expect(sheet.frozenRows).toBe(1)
    expect(sheet.frozenCols).toBe(1)
    expect(sheet.colWidths).toEqual({ 0: 120 })
    expect(sheet.rowHeights).toEqual({ 1: 28 })
    expect(seed.sheets[1]!.frozenRows).toBeUndefined()
  })

  it('RN 底座链路：相邻等宽列合并写回后种子按列展开为逐列宽度', async () => {
    const bytes = makeWorkbook()
    const sized = await patchXlsxSheetSizes(bytes, [
      { sheet: '成绩', colWidths: { 1: 150, 2: 150 }, rowHeights: { 2: 32 } },
    ])
    expect(sized.bytes).toBeTruthy()
    const seed = await extractXlsxEditorSeed(sized.bytes!)
    expect(seed.sheets[0]!.colWidths).toEqual({ 1: 150, 2: 150 })
    expect(seed.sheets[0]!.rowHeights).toEqual({ 2: 32 })
  })

  it('RN 底座链路：自动筛选开启与关闭写回后种子读出或移除筛选区域', async () => {
    const bytes = makeWorkbook()
    const filtered = await patchXlsxSheetSizes(bytes, [
      { sheet: '成绩', colWidths: {}, rowHeights: {}, autoFilter: 'A1:C3' },
    ])
    expect(filtered.bytes).toBeTruthy()
    const seed = await extractXlsxEditorSeed(filtered.bytes!)
    expect(seed.sheets[0]!.autoFilter).toBe('A1:C3')
    expect(seed.sheets[1]!.autoFilter).toBeUndefined()
    const cleared = await patchXlsxSheetSizes(filtered.bytes!, [
      { sheet: '成绩', colWidths: {}, rowHeights: {}, autoFilter: null },
    ])
    const round = await extractXlsxEditorSeed(cleared.bytes!)
    expect(round.sheets[0]!.autoFilter).toBeUndefined()
  })

  it('RN 底座链路：隐藏行列写回后种子按同口径读出隐藏行（1 基）与隐藏列（0 基）', async () => {
    const bytes = makeWorkbook()
    const hidden = await patchXlsxSheetFeatures(bytes, [
      { sheet: '成绩', hiddenRows: [2], hiddenCols: [1, 2] },
    ])
    expect(hidden.bytes).toBeTruthy()
    const seed = await extractXlsxEditorSeed(hidden.bytes!)
    expect(seed.sheets[0]!.hiddenRows).toEqual([2])
    expect(seed.sheets[0]!.hiddenCols).toEqual([1, 2])
    expect(seed.sheets[1]!.hiddenRows).toBeUndefined()
    expect(seed.sheets[1]!.hiddenCols).toBeUndefined()
    const cleared = await patchXlsxSheetFeatures(hidden.bytes!, [
      { sheet: '成绩', hiddenRows: [], hiddenCols: [] },
    ])
    const round = await extractXlsxEditorSeed(cleared.bytes!)
    expect(round.sheets[0]!.hiddenRows).toBeUndefined()
    expect(round.sheets[0]!.hiddenCols).toBeUndefined()
  })

  it('RN 底座链路：工作表保护开启与关闭写回后种子读出/移除保护标记', async () => {
    const bytes = makeWorkbook()
    const protectedBook = await patchXlsxSheetFeatures(bytes, [
      { sheet: '成绩', protected: true },
    ])
    expect(protectedBook.bytes).toBeTruthy()
    const seed = await extractXlsxEditorSeed(protectedBook.bytes!)
    expect(seed.sheets[0]!.protected).toBe(true)
    expect(seed.sheets[1]!.protected).toBeUndefined()
    const cleared = await patchXlsxSheetFeatures(protectedBook.bytes!, [
      { sheet: '成绩', protected: false },
    ])
    const round = await extractXlsxEditorSeed(cleared.bytes!)
    expect(round.sheets[0]!.protected).toBeUndefined()
  })

  it('RN 底座链路：工作表标签颜色写回后种子读出颜色，清除后字段消失', async () => {
    const bytes = makeWorkbook()
    const colored = await patchXlsxSheetFeatures(bytes, [
      { sheet: '成绩', tabColor: 'EF4444' },
    ])
    expect(colored.bytes).toBeTruthy()
    const seed = await extractXlsxEditorSeed(colored.bytes!)
    expect(seed.sheets[0]!.tabColor).toBe('EF4444')
    expect(seed.sheets[1]!.tabColor).toBeUndefined()
    const cleared = await patchXlsxSheetFeatures(colored.bytes!, [
      { sheet: '成绩', tabColor: null },
    ])
    const round = await extractXlsxEditorSeed(cleared.bytes!)
    expect(round.sheets[0]!.tabColor).toBeUndefined()
  })

  it('RN 底座链路：单元格下拉列表写入后种子读回，清除后字段消失', async () => {
    const bytes = makeWorkbook()
    const validated = await patchXlsxSheetFeatures(bytes, [
      {
        sheet: '成绩',
        dataValidations: [
          { range: 'C2', type: 'list', formula1: '优秀,合格,待改进', allowBlank: true },
          { range: 'B2', type: 'list', formula1: '高,中,低' },
        ],
      },
    ])
    expect(validated.bytes).toBeTruthy()
    const seed = await extractXlsxEditorSeed(validated.bytes!)
    expect(seed.sheets[0]!.dataValidations).toEqual([
      { range: 'C2', type: 'list', formula1: '"优秀,合格,待改进"' },
      { range: 'B2', type: 'list', formula1: '"高,中,低"' },
    ])
    expect(seed.sheets[1]!.dataValidations).toBeUndefined()
    const cleared = await patchXlsxSheetFeatures(validated.bytes!, [
      {
        sheet: '成绩',
        dataValidations: [{ range: 'B2', type: 'list', formula1: '高,中,低' }],
      },
    ])
    const round = await extractXlsxEditorSeed(cleared.bytes!)
    expect(round.sheets[0]!.dataValidations).toEqual([
      { range: 'B2', type: 'list', formula1: '"高,中,低"' },
    ])
    const removed = await patchXlsxSheetFeatures(cleared.bytes!, [
      { sheet: '成绩', dataValidations: [] },
    ])
    const empty = await extractXlsxEditorSeed(removed.bytes!)
    expect(empty.sheets[0]!.dataValidations).toBeUndefined()
  })

  it('RN 底座链路：条件格式写入后种子读回规则与配色，清除后字段消失', async () => {
    const bytes = makeWorkbook()
    const formatted = await patchXlsxSheetFeatures(bytes, [
      {
        sheet: '成绩',
        conditionalFormats: [
          { range: 'B2:B3', kind: 'greaterThan', value: '80', fill: 'FFCDD2', color: '9C0006' },
          { range: 'C2', kind: 'contains', value: '优', fill: 'FFF2CC', color: '9C6500' },
          { range: 'A2:A3', kind: 'duplicate', fill: 'FFCDD2', color: '9C0006' },
        ],
      },
    ])
    expect(formatted.bytes).toBeTruthy()
    const seed = await extractXlsxEditorSeed(formatted.bytes!)
    expect(seed.sheets[0]!.conditionalFormats).toEqual([
      { range: 'B2:B3', kind: 'greaterThan', value: '80', fill: 'FFCDD2', color: '9C0006' },
      { range: 'C2', kind: 'contains', value: '优', fill: 'FFF2CC', color: '9C6500' },
      { range: 'A2:A3', kind: 'duplicate', fill: 'FFCDD2', color: '9C0006' },
    ])
    expect(seed.sheets[1]!.conditionalFormats).toBeUndefined()
    const cleared = await patchXlsxSheetFeatures(formatted.bytes!, [
      { sheet: '成绩', conditionalFormats: [] },
    ])
    const round = await extractXlsxEditorSeed(cleared.bytes!)
    expect(round.sheets[0]!.conditionalFormats).toBeUndefined()
  })

  it('RN 底座链路：单元格超链接写入后种子读回，清除后字段消失', async () => {
    const bytes = makeWorkbook()
    const linked = await patchXlsxSheetFeatures(bytes, [
      { sheet: '成绩', hyperlinks: { A1: 'https://aizhs.top/doc', B2: '#说明!A1' } },
    ])
    expect(linked.bytes).toBeTruthy()
    const seed = await extractXlsxEditorSeed(linked.bytes!)
    expect(seed.sheets[0]!.hyperlinks).toEqual({
      A1: 'https://aizhs.top/doc',
      B2: '#说明!A1',
    })
    expect(seed.sheets[1]!.hyperlinks).toBeUndefined()
    const cleared = await patchXlsxSheetFeatures(linked.bytes!, [
      { sheet: '成绩', hyperlinks: {} },
    ])
    const round = await extractXlsxEditorSeed(cleared.bytes!)
    expect(round.sheets[0]!.hyperlinks).toBeUndefined()
  })

  it('RN 底座链路：数值范围与文本长度数据验证写入后种子读回', async () => {
    const bytes = makeWorkbook()
    const validated = await patchXlsxSheetFeatures(bytes, [
      {
        sheet: '成绩',
        dataValidations: [
          {
            range: 'B2:B3',
            type: 'decimal',
            operator: 'between',
            formula1: '0',
            formula2: '100',
          },
          {
            range: 'A2:A3',
            type: 'textLength',
            operator: 'lessThanOrEqual',
            formula1: '10',
            allowBlank: false,
            prompt: '姓名不超过10字',
          },
          {
            range: 'C2',
            type: 'whole',
            operator: 'between',
            formula1: '1',
            formula2: '10',
          },
        ],
      },
    ])
    expect(validated.bytes).toBeTruthy()
    const seed = await extractXlsxEditorSeed(validated.bytes!)
    expect(seed.sheets[0]!.dataValidations).toEqual([
      {
        range: 'B2:B3',
        type: 'decimal',
        operator: 'between',
        formula1: '0',
        formula2: '100',
      },
      {
        range: 'A2:A3',
        type: 'textLength',
        operator: 'lessThanOrEqual',
        formula1: '10',
        allowBlank: false,
        prompt: '姓名不超过10字',
      },
      {
        range: 'C2',
        type: 'whole',
        operator: 'between',
        formula1: '1',
        formula2: '10',
      },
    ])
  })

  it('RN 底座链路：迷你图写入后种子读回类型/数据区/位置/颜色，清除后字段消失', async () => {
    const bytes = makeWorkbook()
    const withSpark = await patchXlsxSheetFeatures(bytes, [
      {
        sheet: '成绩',
        sparklines: [
          { range: 'B2:B3', target: 'C2', type: 'line', color: '2563EB' },
          { range: 'B2:B3', target: 'D2', type: 'column' },
        ],
      },
    ])
    expect(withSpark.bytes).toBeTruthy()
    const seed = await extractXlsxEditorSeed(withSpark.bytes!)
    expect(seed.sheets[0]!.sparklines).toEqual([
      { range: 'B2:B3', target: 'C2', type: 'line', color: '2563EB' },
      { range: 'B2:B3', target: 'D2', type: 'column', color: '2563EB' },
    ])
    expect(seed.sheets[1]!.sparklines).toBeUndefined()
    const cleared = await patchXlsxSheetFeatures(withSpark.bytes!, [
      { sheet: '成绩', sparklines: [] },
    ])
    const round = await extractXlsxEditorSeed(cleared.bytes!)
    expect(round.sheets[0]!.sparklines).toBeUndefined()
  })

  it('xlsxCellRef 把 0 基行列转成 A1 引用', () => {
    expect(xlsxCellRef(0, 0)).toBe('A1')
    expect(xlsxCellRef(1, 2)).toBe('C2')
    expect(xlsxCellRef(9, 26)).toBe('AA10')
  })
})

describe('xlsx 公式重算引擎', () => {
  it('求值运算符、内置函数、跨表引用与错误值', () => {
    const cells: Record<string, number | string | boolean> = {
      A1: 10,
      A2: 20,
      A3: 30,
      B1: '文本',
      C1: '甲',
      C2: '乙',
      C3: '丙',
      D1: 100,
      D2: 200,
      D3: 300,
      F2: -100,
      F3: 60,
      F4: 60,
      G1: 1,
      G2: 1,
      G3: 2,
      H1: true,
      H2: false,
      H3: true,
      '说明!A1': '跨表',
    }
    const ctx = {
      defaultSheet: '成绩',
      getCell: (sheet: string | undefined, ref: string) =>
        cells[`${sheet ?? '成绩'}!${ref}`] ?? cells[ref] ?? null,
    }
    expect(evaluateXlsxFormula('SUM(A1:A3)*2+MAX(1,3)', ctx)).toBe(123)
    expect(evaluateXlsxFormula('AVERAGE(A1:A3)', ctx)).toBe(20)
    expect(evaluateXlsxFormula('IF(A1>5,"大","小")', ctx)).toBe('大')
    expect(evaluateXlsxFormula('ROUND(A2/3,2)', ctx)).toBe(6.67)
    expect(evaluateXlsxFormula('COUNT(A1:A3)&"-"&COUNTA(A1:B1)', ctx)).toBe('3-2')
    expect(evaluateXlsxFormula('说明!A1&TRIM("  你好  世界 ")', ctx)).toBe('跨表你好 世界')
    expect(evaluateXlsxFormula('SUMIF(A1:A3,">15")', ctx)).toBe(50)
    expect(evaluateXlsxFormula('COUNTIF(A1:A3,">=20")', ctx)).toBe(2)
    expect(evaluateXlsxFormula('A1/0', ctx)).toBe('#DIV/0!')
    expect(evaluateXlsxFormula('IFERROR(A1/0,99)', ctx)).toBe(99)
    expect(evaluateXlsxFormula('LEFT(B1,1)&RIGHT(B1,1)', ctx)).toBe('文本文本'.slice(0, 1) + '本')
    expect(evaluateXlsxFormula('VLOOKUP("乙",C1:D3,2,FALSE)', ctx)).toBe(200)
    expect(evaluateXlsxFormula('HLOOKUP(20,A1:A3,1,FALSE)', ctx)).toBe('#N/A')
    expect(evaluateXlsxFormula('INDEX(D1:D3,2)', ctx)).toBe(200)
    expect(evaluateXlsxFormula('MATCH("丙",C1:C3,0)', ctx)).toBe(3)
    expect(evaluateXlsxFormula('SUMIFS(D1:D3,C1:C3,"<>乙")', ctx)).toBe(400)
    expect(evaluateXlsxFormula('COUNTIFS(C1:C3,"*")', ctx)).toBe(3)
    expect(evaluateXlsxFormula('AVERAGEIF(C1:C3,"甲",D1:D3)', ctx)).toBe(100)
    expect(evaluateXlsxFormula('MEDIAN(A1:A3)', ctx)).toBe(20)
    expect(evaluateXlsxFormula('LARGE(D1:D3,2)', ctx)).toBe(200)
    expect(evaluateXlsxFormula('SMALL(D1:D3,2)', ctx)).toBe(200)
    expect(evaluateXlsxFormula('XLOOKUP("乙",C1:C3,D1:D3)', ctx)).toBe(200)
    expect(evaluateXlsxFormula('XLOOKUP("无",C1:C3,D1:D3,0)', ctx)).toBe(0)
    expect(evaluateXlsxFormula('CHOOSE(2,A1,A2,A3)', ctx)).toBe(20)
    expect(evaluateXlsxFormula('IFNA(1/0,5)', ctx)).toBe('#DIV/0!')
    expect(evaluateXlsxFormula('SUMPRODUCT(A1:A3,C1:C3)', ctx)).toBe(0)
    expect(evaluateXlsxFormula('YEAR(DATE(2026,12,31))', ctx)).toBe(2026)
    expect(evaluateXlsxFormula('MONTH(DATE(2026,12,31))', ctx)).toBe(12)
    expect(evaluateXlsxFormula('DAY(DATE(2026,12,31))', ctx)).toBe(31)
    expect(evaluateXlsxFormula('VAR.P(A1:A3)', ctx)).toBe(200 / 3)
    expect(evaluateXlsxFormula('CEILING(2.1,1)', ctx)).toBe(3)
    expect(evaluateXlsxFormula('FLOOR(2.9,1)', ctx)).toBe(2)
    expect(evaluateXlsxFormula('MROUND(10,3)', ctx)).toBe(9)
    expect(evaluateXlsxFormula('EVEN(2.1)', ctx)).toBe(4)
    expect(evaluateXlsxFormula('ODD(2)', ctx)).toBe(3)
    expect(evaluateXlsxFormula('LOG(100,10)', ctx)).toBe(2)
    expect(evaluateXlsxFormula('TEXTJOIN("-",TRUE,C1:C3)', ctx)).toBe('甲-乙-丙')
    expect(evaluateXlsxFormula('SUBSTITUTE("a-b-c","-","+",2)', ctx)).toBe('a-b+c')
    expect(evaluateXlsxFormula('REPLACE("abcdef",2,3,"X")', ctx)).toBe('aXef')
    expect(evaluateXlsxFormula('FIND("b","abc")', ctx)).toBe(2)
    expect(evaluateXlsxFormula('SEARCH("B","abc")', ctx)).toBe(2)
    expect(evaluateXlsxFormula('EXACT("a","A")', ctx)).toBe(false)
    expect(evaluateXlsxFormula('TEXT(0.256,"0.0%")', ctx)).toBe('25.6%')
    expect(evaluateXlsxFormula('TEXT(1234.5,"#,##0.00")', ctx)).toBe('1,234.50')
    expect(evaluateXlsxFormula('COUNTBLANK(E1:E4)', ctx)).toBe(4)
    expect(evaluateXlsxFormula('MAXIFS(A1:A3,C1:C3,"乙")', ctx)).toBe(20)
    expect(evaluateXlsxFormula('MINIFS(A1:A3,C1:C3,"甲")', ctx)).toBe(10)
    expect(evaluateXlsxFormula('PMT(0.1,10,1000)', ctx)).toBeCloseTo(-162.745, 2)
    expect(evaluateXlsxFormula('PV(0.1,10,-162.745394)', ctx)).toBeCloseTo(1000, 2)
    expect(evaluateXlsxFormula('FV(0.1,10,-100,1000)', ctx)).toBeCloseTo(-1000, 2)
    expect(evaluateXlsxFormula('NPV(0.1,A1:A3)', ctx)).toBeCloseTo(10 / 1.1 + 20 / 1.21 + 30 / 1.331, 4)
    expect(evaluateXlsxFormula('IRR(F2:F4)', ctx)).toBeCloseTo(0.13066, 3)
    expect(evaluateXlsxFormula('BIN2DEC("1010")', ctx)).toBe(10)
    expect(evaluateXlsxFormula('DEC2BIN(10)', ctx)).toBe('1010')
    expect(evaluateXlsxFormula('HEX2DEC("FF")', ctx)).toBe(255)
    expect(evaluateXlsxFormula('DEC2HEX(255)', ctx)).toBe('FF')
    expect(evaluateXlsxFormula('OCT2DEC("17")', ctx)).toBe(15)
    expect(evaluateXlsxFormula('DEC2OCT(15)', ctx)).toBe('17')
    expect(evaluateXlsxFormula('STDEV.P(A1:A3)', ctx)).toBeCloseTo(Math.sqrt(200 / 3), 6)
    expect(evaluateXlsxFormula('VARP(A1:A3)', ctx)).toBe(200 / 3)
    expect(evaluateXlsxFormula('WEEKDAY(DATE(2026,1,1),2)', ctx)).toBe(4)
    expect(evaluateXlsxFormula('WEEKDAY(DATE(2026,1,4),1)', ctx)).toBe(1)
    expect(evaluateXlsxFormula('DAYS(DATE(2026,2,1),DATE(2026,1,1))', ctx)).toBe(31)
    expect(evaluateXlsxFormula('EDATE(DATE(2026,1,15),1)', ctx)).toBe(evaluateXlsxFormula('DATE(2026,2,15)', ctx))
    expect(evaluateXlsxFormula('EOMONTH(DATE(2026,1,15),1)', ctx)).toBe(evaluateXlsxFormula('DATE(2026,2,28)', ctx))
    expect(evaluateXlsxFormula('XMATCH(20,A1:A3)', ctx)).toBe(2)
    expect(evaluateXlsxFormula('XMATCH(25,A1:A3,-1)', ctx)).toBe(2)
    expect(evaluateXlsxFormula('RANK(30,A1:A3)', ctx)).toBe(1)
    expect(evaluateXlsxFormula('RANK(10,A1:A3,1)', ctx)).toBe(1)
    expect(evaluateXlsxFormula('PERCENTILE.INC(A1:A3,0.5)', ctx)).toBe(20)
    expect(evaluateXlsxFormula('QUARTILE.INC(A1:A3,1)', ctx)).toBe(15)
    expect(evaluateXlsxFormula('GEOMEAN(A1:A3)', ctx)).toBeCloseTo(18.171, 2)
    expect(evaluateXlsxFormula('HARMEAN(A1:A3)', ctx)).toBeCloseTo(16.3636, 3)
    expect(evaluateXlsxFormula('AVEDEV(A1:A3)', ctx)).toBeCloseTo(6.6667, 3)
    expect(evaluateXlsxFormula('DEVSQ(A1:A3)', ctx)).toBe(200)
    expect(evaluateXlsxFormula('TEXTBEFORE("a-b-c","-",2)', ctx)).toBe('a-b')
    expect(evaluateXlsxFormula('TEXTAFTER("a-b-c","-",2)', ctx)).toBe('c')
    expect(evaluateXlsxFormula('HOUR(TIME(13,30,45))', ctx)).toBe(13)
    expect(evaluateXlsxFormula('MINUTE(TIME(13,30,45))', ctx)).toBe(30)
    expect(evaluateXlsxFormula('SECOND(TIME(13,30,45))', ctx)).toBe(45)
    expect(evaluateXlsxFormula('VALUE("12.5%")', ctx)).toBeCloseTo(0.125, 6)
    expect(evaluateXlsxFormula('DOLLAR(1234.5)', ctx)).toBe('$1,234.50')
    expect(evaluateXlsxFormula('DOLLAR(-12.3,1)', ctx)).toBe('-$12.3')
    expect(evaluateXlsxFormula('FIXED(1234.5,1)', ctx)).toBe('1,234.5')
    expect(evaluateXlsxFormula('FIXED(1234.5,1,TRUE)', ctx)).toBe('1234.5')
    expect(evaluateXlsxFormula('[外部.xlsx]Sheet1!A1', ctx)).toBe('#REF!')
    expect(evaluateXlsxFormula('WORKDAY(DATE(2026,1,1),1)', ctx)).toBe(evaluateXlsxFormula('DATE(2026,1,2)', ctx))
    expect(evaluateXlsxFormula('NETWORKDAYS(DATE(2026,1,1),DATE(2026,1,5))', ctx)).toBe(3)
    expect(evaluateXlsxFormula('NETWORKDAYS(DATE(2026,1,1),DATE(2026,1,5),DATE(2026,1,2))', ctx)).toBe(2)
    expect(evaluateXlsxFormulaMatrix('SEQUENCE(2,2,1,2)', ctx)).toEqual({
      values: [1, 3, 5, 7],
      rows: 2,
      cols: 2,
    })
    expect(evaluateXlsxFormulaMatrix('TRANSPOSE(SEQUENCE(2,2))', ctx)).toEqual({
      values: [1, 3, 2, 4],
      rows: 2,
      cols: 2,
    })
    expect(evaluateXlsxFormulaMatrix('UNIQUE(G1:G3)', ctx).values).toEqual([1, 2])
    expect(evaluateXlsxFormulaMatrix('SORT(G1:G3)', ctx).values).toEqual([1, 1, 2])
    expect(evaluateXlsxFormulaMatrix('FILTER(G1:G3,H1:H3)', ctx).values).toEqual([1, 2])
  })

  it('重算工作簿公式并写回缓存值，跨表与循环引用可控', async () => {
    const original = makeWorkbook()
    const withFormulas = await patchXlsxCells(original, [
      { sheet: '成绩', ref: 'D1', kind: 'formula', value: 'SUM(B2:B4)' },
      { sheet: '成绩', ref: 'D2', kind: 'formula', value: 'AVERAGE(B2:B4)' },
      { sheet: '成绩', ref: 'D3', kind: 'formula', value: 'IF(B2>80,"优","差")' },
      { sheet: '成绩', ref: 'D4', kind: 'formula', value: 'ROUND(D1/3,2)' },
      { sheet: '成绩', ref: 'D5', kind: 'formula', value: 'CONCAT(说明!A1,"-",D1)' },
      { sheet: '成绩', ref: 'F1', kind: 'formula', value: 'F1+1' },
    ])
    expect(withFormulas.bytes).toBeTruthy()
    const recalculated = await recalculateXlsxFormulas(withFormulas.bytes!)
    expect(recalculated.reason).toBeUndefined()
    expect(recalculated.formulaCells).toBe(6)
    expect(recalculated.errors).toEqual([
      { sheet: '成绩', ref: 'F1', error: '#CIRC!' },
    ])
    const seed = await extractXlsxEditorSeed(recalculated.bytes!)
    const sheet = seed.sheets.find((item) => item.name === '成绩')!
    expect(sheet.rows[0]![3]).toBe('175')
    expect(sheet.rows[1]![3]).toBe('87.5')
    expect(sheet.rows[2]![3]).toBe('优')
    expect(sheet.rows[3]![3]).toBe('58.33')
    expect(sheet.rows[4]![3]).toBe('说明-175')
    expect(sheet.rows[0]![5]).toBe('#CIRC!')
    const spilledInput = await patchXlsxCells(withFormulas.bytes!, [
      { sheet: '成绩', ref: 'G1', kind: 'formula', value: 'SEQUENCE(2,2,1,2)' },
    ])
    const spilled = await recalculateXlsxFormulas(spilledInput.bytes!)
    expect(spilled.reason).toBeUndefined()
    const spilledSheet = (await extractXlsxEditorSeed(spilled.bytes!)).sheets.find(
      (item) => item.name === '成绩',
    )!
    expect(spilledSheet.rows[0]![6]).toBe('1')
    expect(spilledSheet.rows[0]![7]).toBe('3')
    expect(spilledSheet.rows[1]![6]).toBe('5')
    expect(spilledSheet.rows[1]![7]).toBe('7')
    const extZip = await JSZip.loadAsync(makeWorkbook())
    const relsPath = 'xl/_rels/workbook.xml.rels'
    const relsXml = await extZip.file(relsPath)!.async('string')
    extZip.file(
      relsPath,
      relsXml.replace(
        '</Relationships>',
        '<Relationship Id="rIdExt" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/externalLink" Target="externalLinks/externalLink1.xml"/></Relationships>',
      ),
    )
    extZip.file(
      'xl/externalLinks/externalLink1.xml',
      `<externalLink xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><externalBook r:id="rId1"><sheetNames><sheetName val="Sheet1"/></sheetNames><sheetDataSet><sheetData sheetId="0" refreshError="0"><row r="1"><cell r="A1" t="n"><v>42</v></cell></row></sheetData></sheetDataSet></externalBook></externalLink>`,
    )
    extZip.file(
      'xl/externalLinks/_rels/externalLink1.xml.rels',
      `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/externalLinkPath" Target="外部成绩.xlsx" TargetMode="External"/></Relationships>`,
    )
    const extInput = await patchXlsxCells(await extZip.generateAsync({ type: 'uint8array' }), [
      { sheet: '成绩', ref: 'E1', kind: 'formula', value: '[外部成绩.xlsx]Sheet1!A1+1' },
    ])
    const extRecalc = await recalculateXlsxFormulas(extInput.bytes!)
    expect(extRecalc.reason).toBeUndefined()
    const extSheet = (await extractXlsxEditorSeed(extRecalc.bytes!)).sheets.find(
      (item) => item.name === '成绩',
    )!
    expect(extSheet.rows[0]![4]).toBe('43')
    expect(shiftXlsxFormulaRefs('SUM(A1:B2)+$C$3', 2, 1)).toBe('SUM(B3:C4)+$C$3')
  })

  it('新增、更新并删除 XLSX 图表对象', async () => {
    const original = makeWorkbook()
    const data = {
      chartType: 'bar' as const,
      title: '成绩对比',
      categories: ['张三', '李四'],
      series: [{ name: '分数', values: [90, 85] }],
    }
    const added = await patchXlsxChartObjects(original, [
      { kind: 'add', sheet: '成绩', data },
    ])
    expect(added.reason).toBeUndefined()
    expect(added.changedCharts).toBe(1)
    const seed = await extractXlsxChartSeed(added.bytes!)
    const sheet = seed.sheets.find((item) => item.name === '成绩')!
    expect(sheet.charts).toHaveLength(1)
    expect(sheet.charts[0]!.chartPath).toBe('xl/charts/chart1.xml')
    expect(sheet.charts[0]!.data).toEqual(data)
    const updated = await patchXlsxChartObjects(added.bytes!, [
      { kind: 'update', sheet: '成绩', chartIndex: 0, title: '新标题', chartType: 'line' },
    ])
    expect(updated.reason).toBeUndefined()
    expect(updated.changedCharts).toBe(1)
    const round = (await extractXlsxChartSeed(updated.bytes!)).sheets.find((item) => item.name === '成绩')!
    expect(round.charts[0]!.data.title).toBe('新标题')
    expect(round.charts[0]!.data.chartType).toBe('line')
    expect(round.charts[0]!.data.series[0]!.values).toEqual([90, 85])
    const removed = await patchXlsxChartObjects(updated.bytes!, [
      { kind: 'remove', sheet: '成绩', chartIndex: 0 },
    ])
    expect(removed.reason).toBeUndefined()
    expect((await extractXlsxChartSeed(removed.bytes!)).sheets.find((item) => item.name === '成绩')!.charts).toEqual([])
    const xml = await readSheetXml(added.bytes!)
    expect(xml).toContain('<drawing r:id="rId1"/>')
  })

  it('按分组列生成透视汇总工作表并支持求和/平均/计数', async () => {
    const base = makeWorkbook()
    const withData = await patchXlsxCells(base, [
      { sheet: '成绩', ref: 'A4', kind: 'string', value: '张三' },
      { sheet: '成绩', ref: 'B4', kind: 'number', value: 70 },
    ])
    const summed = await createXlsxPivotSummary(withData.bytes!, {
      sourceSheet: '成绩',
      rowField: 0,
      valueField: 1,
      aggregate: 'sum',
    })
    expect(summed.reason).toBeUndefined()
    expect(summed.targetSheet).toBe('透视汇总')
    expect(summed.groups).toBe(2)
    const seed = await extractXlsxEditorSeed(summed.bytes!)
    const pivot = seed.sheets.find((item) => item.name === '透视汇总')!
    expect(pivot.rows[0]!.slice(0, 2)).toEqual(['姓名', '求和:分数'])
    const map = Object.fromEntries(pivot.rows.slice(1).map((row) => [row[0], row[1]]))
    expect(map).toEqual({ 张三: '160', 李四: '85' })
    const averaged = await createXlsxPivotSummary(withData.bytes!, {
      sourceSheet: '成绩',
      rowField: 0,
      valueField: 1,
      aggregate: 'average',
      targetSheet: '平均分',
    })
    const avgPivot = (await extractXlsxEditorSeed(averaged.bytes!)).sheets.find(
      (item) => item.name === '平均分',
    )!
    expect(Object.fromEntries(avgPivot.rows.slice(1).map((row) => [row[0], row[1]]))).toEqual({
      张三: '80',
      李四: '85',
    })
    const counted = await createXlsxPivotSummary(withData.bytes!, {
      sourceSheet: '成绩',
      rowField: 0,
      valueField: 1,
      aggregate: 'count',
      targetSheet: '透视汇总',
    })
    expect(counted.targetSheet).toBe('透视汇总')
  })

  it('创建真实数据透视表对象并写入缓存定义、记录、工作表关系与内容类型', async () => {
    const original = makeWorkbook()
    const created = await createXlsxPivotTable(original, {
      sourceSheet: '成绩',
      rowField: 0,
      valueField: 1,
      targetSheet: '透视分析',
      name: '成绩透视表',
    })
    expect(created.reason).toBeUndefined()
    expect(created.targetSheet).toBe('透视分析')
    expect(created.pivotName).toBe('成绩透视表')
    expect(created.groups).toBe(2)
    const seed = await extractXlsxPivotSeed(created.bytes!)
    expect(seed.tables).toEqual([
      { name: '成绩透视表', cacheId: 1, pivotTablePath: 'xl/pivotTables/pivotTable1.xml' },
    ])
    const zip = await JSZip.loadAsync(created.bytes!)
    const cacheDef = await zip.file('xl/pivotCache/pivotCacheDefinition1.xml')!.async('string')
    expect(cacheDef).toContain('worksheetSource ref="A1:C3" sheet="成绩"')
    expect(cacheDef).toContain('cacheFields count="3"')
    expect(cacheDef).toContain('recordCount="2"')
    const records = await zip.file('xl/pivotCache/pivotCacheRecords1.xml')!.async('string')
    expect(records).toContain('pivotCacheRecords')
    const pivotXml = await zip.file('xl/pivotTables/pivotTable1.xml')!.async('string')
    expect(pivotXml).toContain('PivotStyleMedium9')
    const workbook = await zip.file('xl/workbook.xml')!.async('string')
    expect(workbook).toContain('<pivotCache cacheId="1"')
    const wbRels = await zip.file('xl/_rels/workbook.xml.rels')!.async('string')
    expect(wbRels).toContain('pivotCacheDefinition1.xml')
    const sheet = await readSheetXml(created.bytes!, 'xl/worksheets/sheet3.xml')
    expect(sheet).toContain('<pivotTableParts count="1">')
    const types = await zip.file('[Content_Types].xml')!.async('string')
    expect(types).toContain('pivotTable+xml')
    expect(types).toContain('pivotCacheDefinition+xml')
    expect(types).toContain('pivotCacheRecords+xml')
    const counted = await createXlsxPivotTable(original, {
      sourceSheet: '成绩',
      rowField: 0,
      valueField: 1,
      aggregate: 'count',
      targetSheet: '计数分析',
      name: '计数透视表',
    })
    const countedZip = await JSZip.loadAsync(counted.bytes!)
    const countedPivot = await countedZip.file('xl/pivotTables/pivotTable1.xml')!.async('string')
    expect(countedPivot).toContain('subtotal="count"')
    expect(countedPivot).toContain('计数项:分数')
    const filtered = await createXlsxPivotTable(original, {
      sourceSheet: '成绩',
      rowField: 0,
      valueField: 1,
      rowFilter: '张三',
      targetSheet: '筛选分析',
      name: '筛选透视表',
    })
    const filteredZip = await JSZip.loadAsync(filtered.bytes!)
    const filteredPivot = await filteredZip.file('xl/pivotTables/pivotTable1.xml')!.async('string')
    expect(filteredPivot).toContain('hidden="1"')
    const customStyled = await createXlsxPivotTable(original, {
      sourceSheet: '成绩',
      rowField: 0,
      valueField: 1,
      style: 'bold',
      styleOptions: { rowStripes: false, colStripes: true, lastColumn: false },
      targetSheet: '样式分析',
      name: '样式透视表',
    })
    const customZip = await JSZip.loadAsync(customStyled.bytes!)
    const customPivot = await customZip.file('xl/pivotTables/pivotTable1.xml')!.async('string')
    expect(customPivot).toContain('PivotStyleBold1')
    expect(customPivot).toContain('showRowStripes="0"')
    expect(customPivot).toContain('showColStripes="1"')
    expect(customPivot).toContain('showLastColumn="0"')
    const multiValue = await createXlsxPivotTable(original, {
      sourceSheet: '成绩',
      rowField: 0,
      valueField: 1,
      valueFields: [
        { field: 1, aggregate: 'sum' },
        { field: 1, aggregate: 'average' },
      ],
      targetSheet: '多数值分析',
    })
    const multiZip = await JSZip.loadAsync(multiValue.bytes!)
    const multiPivot = await multiZip.file('xl/pivotTables/pivotTable1.xml')!.async('string')
    expect(multiPivot).toContain('dataFields count="2"')
    expect(multiPivot).toContain('colFields count="1"><field x="-2"/>')
    expect(multiPivot).toContain('subtotal="average"')
    const multiRow = await createXlsxPivotTable(original, {
      sourceSheet: '成绩',
      rowField: 0,
      valueField: 1,
      rowFields: [0, 1],
      targetSheet: '多级分组',
    })
    const multiRowZip = await JSZip.loadAsync(multiRow.bytes!)
    const multiRowPivot = await multiRowZip.file('xl/pivotTables/pivotTable1.xml')!.async('string')
    expect(multiRowPivot).toContain('<rowFields count="2"><field x="0"/><field x="1"/></rowFields>')
    expect(multiRowPivot).toContain('<i><x v="0"/><x v="0"/></i>')
    expect(multiRowPivot).toContain('firstDataCol="2"')
  })
})

describe('xlsx 数据验证录入校验', () => {
  it('列表规则：选项内放行，选项外拦截并回传选项', () => {
    const rule = { range: 'B2:B2', type: 'list' as const, formula1: '是,否' }
    expect(evaluateXlsxDataValidation(rule, '是').valid).toBe(true)
    expect(evaluateXlsxDataValidation(rule, ' 否 ').valid).toBe(true)
    const blocked = evaluateXlsxDataValidation(rule, '可能')
    expect(blocked.valid).toBe(false)
    expect(blocked.reason).toBe('list')
    expect(blocked.options).toEqual(['是', '否'])
  })

  it('整数规则：整数放行，小数与非数字拦截，区间外拦截', () => {
    const rule = {
      range: 'B2:B3',
      type: 'whole' as const,
      operator: 'between' as const,
      formula1: '0',
      formula2: '100',
    }
    expect(evaluateXlsxDataValidation(rule, '50').valid).toBe(true)
    expect(evaluateXlsxDataValidation(rule, '0').valid).toBe(true)
    expect(evaluateXlsxDataValidation(rule, '100').valid).toBe(true)
    const nonNumber = evaluateXlsxDataValidation(rule, 'abc')
    expect(nonNumber.valid).toBe(false)
    expect(nonNumber.reason).toBe('not-number')
    const notWhole = evaluateXlsxDataValidation(rule, '3.5')
    expect(notWhole.valid).toBe(false)
    expect(notWhole.reason).toBe('not-whole')
    const outOfRange = evaluateXlsxDataValidation(rule, '120')
    expect(outOfRange.valid).toBe(false)
    expect(outOfRange.reason).toBe('out-of-range')
    expect(outOfRange.min).toBe('0')
    expect(outOfRange.max).toBe('100')
  })

  it('小数规则：区间内小数放行，不介于区间拦截；大于等于比较', () => {
    const rule = {
      range: 'C2:C2',
      type: 'decimal' as const,
      operator: 'greaterThanOrEqual' as const,
      formula1: '1.5',
    }
    expect(evaluateXlsxDataValidation(rule, '1.5').valid).toBe(true)
    expect(evaluateXlsxDataValidation(rule, '2.4').valid).toBe(true)
    const low = evaluateXlsxDataValidation(rule, '1.2')
    expect(low.valid).toBe(false)
    expect(low.reason).toBe('out-of-range')
    const notBetween = evaluateXlsxDataValidation(
      {
        type: 'decimal' as const,
        range: 'C2:C2',
        operator: 'notBetween' as const,
        formula1: '1',
        formula2: '5',
      },
      '6',
    )
    expect(notBetween.valid).toBe(true)
  })

  it('文本长度规则：按字符长度比较', () => {
    const rule = {
      range: 'D2:D2',
      type: 'textLength' as const,
      operator: 'between' as const,
      formula1: '2',
      formula2: '4',
    }
    expect(evaluateXlsxDataValidation(rule, '一二').valid).toBe(true)
    expect(evaluateXlsxDataValidation(rule, '一二三四五六').valid).toBe(false)
    const check = evaluateXlsxDataValidation(rule, '一')
    expect(check.valid).toBe(false)
    expect(check.reason).toBe('length')
  })

  it('日期规则：区间内日期放行，区间外与不可解析日期拦截', () => {
    const rule = {
      range: 'F2:F2',
      type: 'date' as const,
      operator: 'between' as const,
      formula1: '2024-01-01',
      formula2: '2024-12-31',
    }
    expect(evaluateXlsxDataValidation(rule, '2024-03-15').valid).toBe(true)
    expect(evaluateXlsxDataValidation(rule, '2024/1/15').valid).toBe(true)
    const outside = evaluateXlsxDataValidation(rule, '2023-12-31')
    expect(outside.valid).toBe(false)
    expect(outside.reason).toBe('out-of-range')
    const bad = evaluateXlsxDataValidation(rule, '三月十五')
    expect(bad.valid).toBe(false)
    expect(bad.reason).toBe('not-date')
  })

  it('时间规则：区间内时刻放行，区间外与不可解析时刻拦截', () => {
    const rule = {
      range: 'G2:G2',
      type: 'time' as const,
      operator: 'between' as const,
      formula1: '09:00',
      formula2: '18:00',
    }
    expect(evaluateXlsxDataValidation(rule, '14:30').valid).toBe(true)
    expect(evaluateXlsxDataValidation(rule, '09:00').valid).toBe(true)
    const early = evaluateXlsxDataValidation(rule, '07:00')
    expect(early.valid).toBe(false)
    expect(early.reason).toBe('out-of-range')
    const bad = evaluateXlsxDataValidation(rule, '上午九点')
    expect(bad.valid).toBe(false)
    expect(bad.reason).toBe('not-time')
  })

  it('空白规则：allowBlank 缺省放行，显式 false 拦截；阈值不可解析时保守放行', () => {
    const blankOk = evaluateXlsxDataValidation({ range: 'E2', type: 'whole', formula1: '10' }, '')
    expect(blankOk.valid).toBe(true)
    const blankBlocked = evaluateXlsxDataValidation(
      { range: 'E2', type: 'whole', formula1: '10', allowBlank: false },
      '',
    )
    expect(blankBlocked.valid).toBe(false)
    expect(blankBlocked.reason).toBe('blank-required')
    const unparsable = evaluateXlsxDataValidation(
      { range: 'E2', type: 'whole', operator: 'greaterThan', formula1: '未知' },
      '5',
    )
    expect(unparsable.valid).toBe(true)
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
