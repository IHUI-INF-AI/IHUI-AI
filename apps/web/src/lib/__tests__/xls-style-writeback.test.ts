// @vitest-environment jsdom
import { readFileSync } from 'node:fs'
import path from 'node:path'
import * as XLSX from 'xlsx'
import { describe, expect, it } from 'vitest'
import { patchSheetJsWorkbook } from '../spreadsheet-workbook'

const STYLED_XLS_BASE64 = readFileSync(
  path.join(process.cwd(), 'src/lib/__tests__/fixtures/xls-styled-sample.b64'),
  'utf8',
).trim()

const NAMED_XLS_BASE64 = readFileSync(
  path.join(process.cwd(), 'src/lib/__tests__/fixtures/xls-named-sample.b64'),
  'utf8',
).trim()

function styledXls(): Uint8Array {
  return new Uint8Array(Buffer.from(STYLED_XLS_BASE64, 'base64'))
}

function namedXls(): Uint8Array {
  return new Uint8Array(Buffer.from(NAMED_XLS_BASE64, 'base64'))
}

/** 提取工作簿流中的样式相关记录（字体/格式/XF/样式/调色板），用于验证写回后原样式字节原样保留。 */
function styleRecordSignature(bytes: Uint8Array): string {
  const cfb = (XLSX as unknown as { CFB: { read: (d: Uint8Array, o: { type: 'array' }) => unknown; find: (c: unknown, path: string) => { content?: Uint8Array } | null } }).CFB
  const container = cfb.read(bytes, { type: 'array' })
  const stream = cfb.find(container, 'Workbook') ?? cfb.find(container, 'Book')
  if (!stream?.content) throw new Error('missing workbook stream')
  const data = new Uint8Array(stream.content)
  const parts: string[] = []
  let offset = 0
  while (offset + 4 <= data.length) {
    const type = data[offset]! | (data[offset + 1]! << 8)
    const length = data[offset + 2]! | (data[offset + 3]! << 8)
    const end = offset + 4 + length
    if (end > data.length) break
    if ([0x0031, 0x041e, 0x00e0, 0x0293, 0x0092].includes(type)) {
      parts.push(`${type.toString(16)}:${Array.from(data.subarray(offset, end)).map((b) => b.toString(16).padStart(2, '0')).join('')}`)
    }
    offset = end
  }
  return parts.join('|')
}

describe('xls（BIFF8）原地写回样式保留', () => {
  it('编辑字符串/数字/布尔/清空/公式单元格后保留字体填充边框对齐等原样式记录', async () => {
    const original = styledXls()
    const beforeSignature = styleRecordSignature(original)
    const beforeBook = XLSX.read(original, { type: 'array', cellStyles: true })
    const beforeA1Style = beforeBook.Sheets['数据']?.['A1']?.s
    const beforeB2Style = beforeBook.Sheets['数据']?.['B2']?.s
    expect(beforeA1Style).toBeTruthy()
    expect(beforeB2Style).toBeTruthy()

    const output = await patchSheetJsWorkbook(original, 'xls', {
      structure: { rename: [], add: [], delete: [] },
      cells: [
        { sheet: '数据', ref: 'A1', input: { kind: 'string', value: '新姓名' } },
        { sheet: '数据', ref: 'B2', input: { kind: 'number', value: 0.5 } },
        { sheet: '数据', ref: 'B3', input: { kind: 'boolean', value: true } },
        { sheet: '数据', ref: 'A3', input: { kind: 'empty' } },
        { sheet: '数据', ref: 'C1', input: { kind: 'formula', value: '=B2*2' } },
        { sheet: '数据', ref: 'C2', input: { kind: 'formula', value: '=SUM(A1:B2)' } },
        { sheet: '数据', ref: 'C3', input: { kind: 'formula', value: '=IF(B1>1,10,0)' } },
        { sheet: '数据', ref: 'D1', input: { kind: 'formula', value: '=TODAY()' } },
        { sheet: '数据', ref: 'D2', input: { kind: 'formula', value: '=ROUND(B2,1)' } },
        { sheet: '数据', ref: 'E1', input: { kind: 'formula', value: '=SUM({1,2;3,4})' } },
        { sheet: '数据', ref: 'F1', input: { kind: 'formula', value: '=COUNTA({"a","b"})' } },
        { sheet: '数据', ref: 'G1', input: { kind: 'formula', value: '=IF(TRUE,#N/A,0)' } },
        { sheet: '数据', ref: 'H1', input: { kind: 'formula', value: '=SUM({1,#N/A})' } },
      ],
      merges: [],
    })
    expect(output).not.toBeNull()
    // 整本样式记录字节级保持不变（字体、格式、XF、样式、调色板）
    expect(styleRecordSignature(output!)).toBe(beforeSignature)

    const book = XLSX.read(output!, { type: 'array', cellStyles: true })
    const sheet = book.Sheets['数据']!
    expect(sheet['A1']?.v).toBe('新姓名')
    expect(sheet['B2']?.v).toBe(0.5)
    expect(sheet['B3']?.v).toBe(true)
    expect(sheet['A3']?.v).toBeUndefined()
    expect(sheet['C1']?.f).toBe('B2*2')
    expect(sheet['C2']?.f).toBe('SUM(A1:B2)')
    expect(sheet['C3']?.f).toBe('IF(B1>1,10,0)')
    expect(sheet['D1']?.f).toBe('TODAY()')
    expect(sheet['D2']?.f).toBe('ROUND(B2,1)')
    expect(sheet['E1']?.f).toBe('SUM({1,2;3,4})')
    expect(sheet['F1']?.f).toBe('COUNTA({"a","b"})')
    expect(sheet['G1']?.f).toBe('IF(TRUE,#N/A,0)')
    expect(sheet['H1']?.f).toBe('SUM({1,#N/A})')
    // 编辑后的单元格仍保留原样式对象（黄底 / 绿底）
    expect(sheet['A1']?.s).toMatchObject({ patternType: 'solid', fgColor: { rgb: 'FFFF00' } })
    expect(sheet['B2']?.s).toMatchObject({ patternType: 'solid', fgColor: { rgb: 'CCFFCC' } })
  })

  it('重命名/新增/删除工作表原地写回并保留原有样式记录', async () => {
    const original = styledXls()
    const beforeSignature = styleRecordSignature(original)
    const expanded = await patchSheetJsWorkbook(original, 'xls', {
      structure: { rename: [{ from: '数据', to: '汇总' }], add: ['新表'], delete: [] },
      cells: [
        { sheet: '汇总', ref: 'A1', input: { kind: 'string', value: '改名后表头' } },
        { sheet: '新表', ref: 'A1', input: { kind: 'string', value: '新表内容' } },
        { sheet: '新表', ref: 'B2', input: { kind: 'number', value: 12 } },
      ],
      merges: [],
    })
    expect(expanded).not.toBeNull()
    expect(styleRecordSignature(expanded!)).toBe(beforeSignature)
    const expandedBook = XLSX.read(expanded!, { type: 'array', cellStyles: true })
    expect(expandedBook.SheetNames).toEqual(['汇总', '新表'])
    expect(expandedBook.Sheets['汇总']?.['A1']?.v).toBe('改名后表头')
    expect(expandedBook.Sheets['汇总']?.['A1']?.s).toMatchObject({ patternType: 'solid', fgColor: { rgb: 'FFFF00' } })
    expect(expandedBook.Sheets['新表']?.['A1']?.v).toBe('新表内容')
    expect(expandedBook.Sheets['新表']?.['B2']?.v).toBe(12)

    const shrunk = await patchSheetJsWorkbook(expanded!, 'xls', {
      structure: { rename: [], add: [], delete: ['新表'] },
      cells: [{ sheet: '汇总', ref: 'B2', input: { kind: 'number', value: 0.25 } }],
      merges: [],
    })
    expect(shrunk).not.toBeNull()
    expect(styleRecordSignature(shrunk!)).toBe(beforeSignature)
    const shrunkBook = XLSX.read(shrunk!, { type: 'array', cellStyles: true })
    expect(shrunkBook.SheetNames).toEqual(['汇总'])
    expect(shrunkBook.Sheets['汇总']?.['B2']?.v).toBe(0.25)
    expect(shrunkBook.Sheets['汇总']?.['B2']?.s).toMatchObject({ patternType: 'solid', fgColor: { rgb: 'CCFFCC' } })
  })

  it('同簿跨表公式原地写回并自动补齐 SUPBOOK/EXTERNSHEET 记录，保留原有样式', async () => {
    const original = styledXls()
    const beforeSignature = styleRecordSignature(original)
    const output = await patchSheetJsWorkbook(original, 'xls', {
      structure: { rename: [], add: ['目标'], delete: [] },
      cells: [
        { sheet: '目标', ref: 'A1', input: { kind: 'number', value: 7 } },
        { sheet: '目标', ref: 'A2', input: { kind: 'number', value: 9 } },
        { sheet: '数据', ref: 'C1', input: { kind: 'formula', value: '=目标!A1+1' } },
        { sheet: '数据', ref: 'C2', input: { kind: 'formula', value: '=SUM(目标!A1:A2)' } },
      ],
      merges: [],
    })
    expect(output).not.toBeNull()
    expect(styleRecordSignature(output!)).toBe(beforeSignature)
    const book = XLSX.read(output!, { type: 'array', cellStyles: true })
    expect(book.SheetNames).toEqual(['数据', '目标'])
    expect(book.Sheets['数据']?.['C1']?.f).toBe('目标!A1+1')
    expect(book.Sheets['数据']?.['C2']?.f).toBe('SUM(目标!A1:A2)')
    expect(book.Sheets['目标']?.['A1']?.v).toBe(7)
    expect(book.Sheets['目标']?.['A2']?.v).toBe(9)
  })

  it('定义名称公式（中文 NAME 记录）原地写回并保留样式', async () => {
    const original = namedXls()
    const beforeSignature = styleRecordSignature(original)
    const beforeBook = XLSX.read(original, { type: 'array', cellStyles: true })
    expect(beforeBook.Workbook?.Names?.some((item) => item.Name === '税率')).toBe(true)
    expect(beforeBook.Sheets['数据']?.['A1']?.s).toMatchObject({ patternType: 'solid', fgColor: { rgb: 'FFFF00' } })

    const output = await patchSheetJsWorkbook(original, 'xls', {
      structure: { rename: [], add: [], delete: [] },
      cells: [
        { sheet: '数据', ref: 'A1', input: { kind: 'string', value: '新税率' } },
        { sheet: '数据', ref: 'C1', input: { kind: 'formula', value: '=B2*税率' } },
        { sheet: '数据', ref: 'C2', input: { kind: 'formula', value: '=SUM(B2:B3)*税率' } },
      ],
      merges: [],
    })
    expect(output).not.toBeNull()
    expect(styleRecordSignature(output!)).toBe(beforeSignature)
    const book = XLSX.read(output!, { type: 'array', cellStyles: true })
    const sheet = book.Sheets['数据']!
    expect(sheet['C1']?.f).toBe('B2*税率')
    expect(sheet['C2']?.f).toBe('SUM(B2:B3)*税率')
    expect(sheet['A1']?.v).toBe('新税率')
    expect(sheet['A1']?.s).toMatchObject({ patternType: 'solid', fgColor: { rgb: 'FFFF00' } })
  })

  it('合并区域新增与取消原地写回，保留原有样式记录', async () => {
    const original = styledXls()
    const beforeSignature = styleRecordSignature(original)
    const merged = await patchSheetJsWorkbook(original, 'xls', {
      structure: { rename: [], add: [], delete: [] },
      cells: [],
      merges: [{ sheet: '数据', merges: ['A1:B1', 'A2:A3'] }],
    })
    expect(merged).not.toBeNull()
    expect(styleRecordSignature(merged!)).toBe(beforeSignature)
    const mergedSheet = XLSX.read(merged!, { type: 'array', cellStyles: true }).Sheets['数据']!
    expect((mergedSheet['!merges'] ?? []).length).toBe(2)

    const unmerged = await patchSheetJsWorkbook(merged!, 'xls', {
      structure: { rename: [], add: [], delete: [] },
      cells: [],
      merges: [{ sheet: '数据', merges: [] }],
    })
    expect(unmerged).not.toBeNull()
    expect(styleRecordSignature(unmerged!)).toBe(beforeSignature)
    const unmergedSheet = XLSX.read(unmerged!, { type: 'array', cellStyles: true }).Sheets['数据']!
    expect((unmergedSheet['!merges'] ?? []).length).toBe(0)
  })
})
