// @vitest-environment jsdom
import JSZip from 'jszip'
import * as XLSX from 'xlsx'
import { describe, expect, it } from 'vitest'
import { patchSheetJsWorkbook, readSpreadsheetWorkbook } from '../spreadsheet-workbook'

const ODS_CONTENT = `<?xml version="1.0" encoding="UTF-8"?>
<office:document-content xmlns:office="urn:oasis:names:tc:opendocument:xmlns:office:1.0" xmlns:style="urn:oasis:names:tc:opendocument:xmlns:style:1.0" xmlns:text="urn:oasis:names:tc:opendocument:xmlns:text:1.0" xmlns:table="urn:oasis:names:tc:opendocument:xmlns:table:1.0" xmlns:fo="urn:oasis:names:tc:opendocument:xmlns:xsl-fo-compatible:1.0" xmlns:number="urn:oasis:names:tc:opendocument:xmlns:datastyle:1.0" office:version="1.2">
<office:automatic-styles>
<style:style style:name="co1" style:family="table-column"><style:table-column-properties fo:break-before="auto" style:column-width="2.5cm"/></style:style>
<style:style style:name="ro1" style:family="table-row"><style:table-row-properties style:row-height="0.6cm"/></style:style>
<number:number-style style:name="N1"><number:number number:decimal-places="2" number:min-integer-digits="1"/></number:number-style>
<style:style style:name="ce1" style:family="table-cell" style:parent-style-name="Default"><style:table-cell-properties fo:background-color="#ffff00" fo:border="1pt solid #000000" style:vertical-align="middle"/><style:paragraph-properties fo:text-align="center"/><style:text-properties fo:font-weight="bold" fo:color="#ff0000" fo:font-size="14pt" style:data-style-name="N1"/></style:style>
<style:style style:name="ce2" style:family="table-cell" style:parent-style-name="Default"><style:text-properties fo:font-style="italic"/></style:style>
</office:automatic-styles>
<office:body><office:spreadsheet><table:table table:name="数据">
<table:table-column table:style-name="co1"/>
<table:table-row table:style-name="ro1"><table:table-cell table:style-name="ce1" office:value-type="string"><text:p>姓名</text:p></table:table-cell><table:table-cell office:value-type="string"><text:p>分数</text:p></table:table-cell></table:table-row>
<table:table-row table:style-name="ro1"><table:table-cell office:value-type="string"><text:p>张三</text:p></table:table-cell><table:table-cell table:style-name="ce2" office:value-type="float" office:value="0.86"><text:p>0.86</text:p></table:table-cell><table:table-cell table:style-name="ce2" office:value-type="float" office:value="1"><text:p>1</text:p></table:table-cell></table:table-row>
</table:table></office:spreadsheet></office:body></office:document-content>`

async function makeStyledOds(extraSheets = ''): Promise<Uint8Array> {
  const zip = new JSZip()
  zip.file('mimetype', 'application/vnd.oasis.opendocument.spreadsheet', { compression: 'STORE' })
  zip.file('content.xml', ODS_CONTENT.replace('</office:spreadsheet>', `${extraSheets}</office:spreadsheet>`))
  zip.file(
    'styles.xml',
    `<?xml version="1.0" encoding="UTF-8"?><office:document-styles xmlns:office="urn:oasis:names:tc:opendocument:xmlns:office:1.0" xmlns:style="urn:oasis:names:tc:opendocument:xmlns:style:1.0" xmlns:fo="urn:oasis:names:tc:opendocument:xmlns:xsl-fo-compatible:1.0" office:version="1.2"><office:styles><style:default-style style:family="table-cell"><style:text-properties style:font-name="Arial"/></style:default-style></office:styles></office:document-styles>`,
  )
  zip.file(
    'META-INF/manifest.xml',
    `<?xml version="1.0" encoding="UTF-8"?><manifest:manifest xmlns:manifest="urn:oasis:names:tc:opendocument:xmlns:manifest:1.0" manifest:version="1.2"><manifest:file-entry manifest:full-path="/" manifest:media-type="application/vnd.oasis.opendocument.spreadsheet"/><manifest:file-entry manifest:full-path="content.xml" manifest:media-type="text/xml"/><manifest:file-entry manifest:full-path="styles.xml" manifest:media-type="text/xml"/></manifest:manifest>`,
  )
  return zip.generateAsync({ type: 'uint8array' })
}

async function readOdsContent(bytes: Uint8Array): Promise<string> {
  const zip = await JSZip.loadAsync(bytes)
  return zip.file('content.xml')!.async('string')
}

describe('ods/xls 写回样式保留', () => {
  it('ODS 编辑单元格后原地保留原样式定义、样式引用、列宽行高与数字格式', async () => {
    const original = await makeStyledOds()
    const output = await patchSheetJsWorkbook(original, 'ods', {
      structure: { rename: [{ from: '数据', to: '汇总' }], add: ['新表'], delete: [] },
      cells: [
        { sheet: '汇总', ref: 'A1', input: { kind: 'string', value: '名称' } },
        { sheet: '汇总', ref: 'B2', input: { kind: 'number', value: 0.5 } },
        { sheet: '汇总', ref: 'A2', input: { kind: 'string', value: '王五' } },
        { sheet: '汇总', ref: 'C2', input: { kind: 'string', value: '新增列' } },
      ],
      merges: [],
    })
    expect(output).not.toBeNull()
    const content = await readOdsContent(output!)
    // 自动样式定义（粗体红字、字号、黄底、边框、对齐、数字格式、斜体、列宽、行高）原样保留
    expect(content).toContain('style:name="ce1"')
    expect(content).toContain('fo:font-weight="bold"')
    expect(content).toContain('fo:color="#ff0000"')
    expect(content).toContain('fo:font-size="14pt"')
    expect(content).toContain('fo:background-color="#ffff00"')
    expect(content).toContain('fo:border="1pt solid #000000"')
    expect(content).toContain('style:vertical-align="middle"')
    expect(content).toContain('fo:text-align="center"')
    expect(content).toContain('style:name="N1"')
    expect(content).toContain('style:data-style-name="N1"')
    expect(content).toContain('style:name="ce2"')
    expect(content).toContain('style:name="co1"')
    expect(content).toContain('style:name="ro1"')
    // 被编辑的有样式单元格保留 style-name 引用
    expect(content).toMatch(/<table:table-cell[^>]*table:style-name="ce1"[^>]*office:value-type="string"[^>]*>.*?名称/s)
    expect(content).toMatch(/<table:table-cell[^>]*table:style-name="ce2"[^>]*office:value-type="float"[^>]*office:value="0.5"/s)
    expect(content).toContain('table:style-name="ro1"')
    expect(content).toContain('table:style-name="co1"')
    // 工作表重命名与新增
    expect(content).toContain('table:name="汇总"')
    expect(content).toContain('table:name="新表"')
    // 数据内容正确
    const book = XLSX.read(output!, { type: 'array', cellDates: true })
    expect(book.SheetNames).toEqual(['汇总', '新表'])
    const sheet = book.Sheets['汇总']!
    expect(sheet['A1']?.v).toBe('名称')
    expect(sheet['B2']?.v).toBe(0.5)
    expect(sheet['A2']?.v).toBe('王五')
    expect(sheet['C2']?.v).toBe('新增列')
  })

  it('ODS 公式编辑原地写回 OpenFormula 并保留原样式，跨表普通公式支持且特殊表名仍回退', async () => {
    const original = await makeStyledOds()
    const output = await patchSheetJsWorkbook(original, 'ods', {
      structure: { rename: [], add: [], delete: [] },
      cells: [{ sheet: '数据', ref: 'C2', input: { kind: 'formula', value: '=B2*2' } }],
      merges: [],
    })
    expect(output).not.toBeNull()
    const book = XLSX.read(output!, { type: 'array', cellDates: true })
    expect(book.Sheets['数据']?.['C2']?.f).toBe('B2*2')
    const content = await readOdsContent(output!)
    expect(content).toContain('table:formula="of:=[.B2]*2"')
    // 公式编辑原地写回，原自动样式定义与编辑单元格样式引用保持不变
    expect(content).toContain('#ff0000')
    expect(content).toContain('fo:font-weight="bold"')
    expect(content).toContain('style:name="ce2"')
    expect(content).toMatch(/<table:table-cell[^>]*table:style-name="ce2"[^>]*table:formula="of:=\[\.B2\]\*2"/s)

    const shared = await patchSheetJsWorkbook(original, 'ods', {
      structure: { rename: [], add: [], delete: [] },
      cells: [{ sheet: '数据', ref: 'C2', input: { kind: 'formula', value: '=SUM(A2:B2)' } }],
      merges: [],
    })
    expect(shared).not.toBeNull()
    const sharedBook = XLSX.read(shared!, { type: 'array', cellDates: true })
    expect(sharedBook.Sheets['数据']?.['C2']?.f).toBe('SUM(A2:B2)')
    expect(await readOdsContent(shared!)).toContain('table:formula="of:=SUM([.A2:.B2])"')

    const targetSheet = `<table:table table:name="目标"><table:table-column table:style-name="co1"/><table:table-row><table:table-cell office:value-type="float" office:value="7"><text:p>7</text:p></table:table-cell></table:table-row></table:table><table:table table:name="明细 表"><table:table-column table:style-name="co1"/><table:table-row><table:table-cell office:value-type="float" office:value="9"><text:p>9</text:p></table:table-cell></table:table-row><table:table-row><table:table-cell office:value-type="float" office:value="10"><text:p>10</text:p></table:table-cell></table:table-row></table:table><table:table table:name="O'Brien"><table:table-column table:style-name="co1"/><table:table-row><table:table-cell office:value-type="float" office:value="11"><text:p>11</text:p></table:table-cell></table:table-row></table:table><table:table table:name="A.B"><table:table-column table:style-name="co1"/><table:table-row><table:table-cell office:value-type="float" office:value="12"><text:p>12</text:p></table:table-cell></table:table-row></table:table><table:table table:name="A!B"><table:table-column table:style-name="co1"/><table:table-row><table:table-cell office:value-type="float" office:value="13"><text:p>13</text:p></table:table-cell></table:table-row></table:table><table:table table:name="A$B"><table:table-column table:style-name="co1"/><table:table-row><table:table-cell office:value-type="float" office:value="14"><text:p>14</text:p></table:table-cell></table:table-row></table:table><table:table table:name="A;B"><table:table-column table:style-name="co1"/><table:table-row><table:table-cell office:value-type="float" office:value="15"><text:p>15</text:p></table:table-cell></table:table-row></table:table>`
    const cross = await patchSheetJsWorkbook(await makeStyledOds(targetSheet), 'ods', {
      structure: { rename: [], add: [], delete: [] },
      cells: [
        { sheet: '数据', ref: 'C2', input: { kind: 'formula', value: '=目标!A1+1' } },
        { sheet: '数据', ref: 'A2', input: { kind: 'formula', value: '=SUM(目标!A1:A2)' } },
        { sheet: '数据', ref: 'B1', input: { kind: 'formula', value: "='明细 表'!A1+1" } },
        { sheet: '数据', ref: 'C1', input: { kind: 'formula', value: "=SUM('明细 表'!A1:A2)" } },
        { sheet: '数据', ref: 'C3', input: { kind: 'formula', value: "='O''Brien'!A1+1" } },
        { sheet: '数据', ref: 'D3', input: { kind: 'formula', value: "='A.B'!A1+2" } },
        { sheet: '数据', ref: 'E3', input: { kind: 'formula', value: "='A!B'!A1+1" } },
        { sheet: '数据', ref: 'F3', input: { kind: 'formula', value: "='A$B'!A1+2" } },
        { sheet: '数据', ref: 'G3', input: { kind: 'formula', value: "='A;B'!A1+3" } },
      ],
      merges: [],
    })
    expect(cross).not.toBeNull()
    const crossContent = await readOdsContent(cross!)
    expect(crossContent).toContain('table:formula="of:=[$目标.A1]+1"')
    expect(crossContent).toContain('table:formula="of:=SUM([$目标.A1:.A2])"')
    expect(crossContent).toContain(`table:formula="of:=[$'明细 表'.A1]+1"`)
    expect(crossContent).toContain(`table:formula="of:=SUM([$'明细 表'.A1:.A2])"`)
    expect(crossContent).toContain(`table:formula="of:=[$'O''Brien'.A1]+1"`)
    expect(crossContent).toContain(`table:formula="of:=[$'A.B'.A1]+2"`)
    expect(crossContent).toContain(`table:formula="of:=[$'A!B'.A1]+1"`)
    expect(crossContent).toContain(`table:formula="of:=[$'A$B'.A1]+2"`)
    expect(crossContent).toContain(`table:formula="of:=[$'A;B'.A1]+3"`)
    expect(crossContent).toContain('#ff0000')
    expect(crossContent).toContain('fo:font-weight="bold"')
    const crossBook = await readSpreadsheetWorkbook(cross!, 'ods')
    expect(crossBook.Sheets['数据']?.['C2']?.f).toBe('目标!A1+1')
    expect(crossBook.Sheets['数据']?.['A2']?.f).toBe('SUM(目标!A1:A2)')
    expect(crossBook.Sheets['数据']?.['B1']?.f).toBe("'明细 表'!A1+1")
    expect(crossBook.Sheets['数据']?.['C1']?.f).toBe("SUM('明细 表'!A1:A2)")
    expect(crossBook.Sheets['数据']?.['C3']?.f).toBe("'O''Brien'!A1+1")
    expect(crossBook.Sheets['数据']?.['D3']?.f).toBe("'A.B'!A1+2")
    expect(crossBook.Sheets['数据']?.['E3']?.f).toBe("'A!B'!A1+1")
    expect(crossBook.Sheets['数据']?.['F3']?.f).toBe("'A$B'!A1+2")
    expect(crossBook.Sheets['数据']?.['G3']?.f).toBe("'A;B'!A1+3")

    // 数组常量按 OpenFormula 矩阵写法原地写回并保留样式
    const arrayConst = await patchSheetJsWorkbook(original, 'ods', {
      structure: { rename: [], add: [], delete: [] },
      cells: [
        { sheet: '数据', ref: 'C2', input: { kind: 'formula', value: '=SUM({1,2;3,4})' } },
        { sheet: '数据', ref: 'A2', input: { kind: 'formula', value: '=COUNTA({"a","b"})' } },
      ],
      merges: [],
    })
    expect(arrayConst).not.toBeNull()
    const arrayContent = await readOdsContent(arrayConst!)
    expect(arrayContent).toContain('xmlns:of="urn:oasis:names:tc:opendocument:xmlns:of:1.2"')
    expect(arrayContent).toContain('table:formula="of:=SUM({1;2|3;4})"')
    expect(arrayContent).toContain('table:formula="of:=COUNTA({&quot;a&quot;;&quot;b&quot;})"')
    expect(arrayContent).toContain('#ff0000')
    expect(arrayContent).toContain('fo:font-weight="bold"')
    const arrayBook = await readSpreadsheetWorkbook(arrayConst!, 'ods')
    expect(arrayBook.Sheets['数据']?.['C2']?.f).toBe('SUM({1,2;3,4})')
    expect(arrayBook.Sheets['数据']?.['A2']?.f).toBe('COUNTA({"a","b"})')

    // 边界说明：方括号等不支持语法回退 SheetJS 全量重写，原样式定义不保留
    const fallback = await patchSheetJsWorkbook(original, 'ods', {
      structure: { rename: [], add: [], delete: [] },
      cells: [{ sheet: '数据', ref: 'C2', input: { kind: 'formula', value: '=SUM([1,2])' } }],
      merges: [],
    })
    expect(fallback).not.toBeNull()
    const fallbackContent = await readOdsContent(fallback!)
    expect(fallbackContent).not.toContain('#ff0000')
    expect(fallbackContent).not.toContain('fo:font-weight="bold"')
  })

  it('ODS 定义名称公式原地写回并保留原样式', async () => {
    const namedExpressions =
      '<table:named-expressions><table:named-range table:name="税率" table:base-cell-address="$数据.$B$2" table:cell-range-address="$数据.$B$2"/></table:named-expressions>'
    const original = await makeStyledOds(namedExpressions)
    const output = await patchSheetJsWorkbook(original, 'ods', {
      structure: { rename: [], add: [], delete: [] },
      cells: [{ sheet: '数据', ref: 'C2', input: { kind: 'formula', value: '=B2*税率' } }],
      merges: [],
    })
    expect(output).not.toBeNull()
    const content = await readOdsContent(output!)
    expect(content).toContain('table:formula="of:=[.B2]*税率"')
    expect(content).toContain('table:named-expressions')
    expect(content).toContain('#ff0000')
    expect(content).toContain('fo:font-weight="bold"')
    const book = await readSpreadsheetWorkbook(output!, 'ods')
    expect(book.Sheets['数据']?.['C2']?.f).toBe('B2*税率')
  })

  it('ODS 合并区域变更原地写回并保留左上角样式，取消合并后可恢复编辑', async () => {
    const original = await makeStyledOds()
    const output = await patchSheetJsWorkbook(original, 'ods', {
      structure: { rename: [], add: [], delete: [] },
      cells: [],
      merges: [{ sheet: '数据', merges: ['A1:C1'] }],
    })
    expect(output).not.toBeNull()
    const content = await readOdsContent(output!)
    expect(content).toContain('#ff0000')
    expect(content).toContain('fo:font-weight="bold"')
    expect(content).toContain('style:name="ce1"')
    expect(content).toContain('table:number-columns-spanned="3"')
    expect(content).toContain('covered-table-cell')

    const coveredEdit = await patchSheetJsWorkbook(output!, 'ods', {
      structure: { rename: [], add: [], delete: [] },
      cells: [{ sheet: '数据', ref: 'B1', input: { kind: 'string', value: '合并标题' } }],
      merges: [],
    })
    expect(coveredEdit).not.toBeNull()
    const coveredContent = await readOdsContent(coveredEdit!)
    expect(coveredContent).toContain('#ff0000')
    expect(coveredContent).toContain('fo:font-weight="bold"')
    expect(coveredContent).toMatch(/<table:table-cell[^>]*table:style-name="ce1"[^>]*office:value-type="string"[^>]*>.*?合并标题/s)
    expect(coveredContent).toContain('table:number-columns-spanned="3"')
    const coveredBook = await readSpreadsheetWorkbook(coveredEdit!, 'ods')
    expect(coveredBook.Sheets['数据']?.['A1']?.v).toBe('合并标题')
    expect((coveredBook.Sheets['数据']?.['!merges'] ?? []).length).toBe(1)

    const unmerged = await patchSheetJsWorkbook(output!, 'ods', {
      structure: { rename: [], add: [], delete: [] },
      cells: [{ sheet: '数据', ref: 'B1', input: { kind: 'string', value: '恢复' } }],
      merges: [{ sheet: '数据', merges: [] }],
    })
    expect(unmerged).not.toBeNull()
    const unmergedContent = await readOdsContent(unmerged!)
    expect(unmergedContent).not.toContain('table:number-columns-spanned')
    expect(unmergedContent).not.toContain('covered-table-cell')
    expect(unmergedContent).toContain('恢复')
    expect(unmergedContent).toContain('#ff0000')
    expect(unmergedContent).toContain('style:name="ce1"')
    const unmergedBook = XLSX.read(unmerged!, { type: 'array', cellDates: true })
    expect(unmergedBook.Sheets['数据']?.['B1']?.v).toBe('恢复')
  })

  it('ODS 多行多列合并与同表多个合并同时原地写回并保留样式', async () => {
    const original = await makeStyledOds()
    const output = await patchSheetJsWorkbook(original, 'ods', {
      structure: { rename: [], add: [], delete: [] },
      cells: [{ sheet: '数据', ref: 'A2', input: { kind: 'string', value: '合并锚点' } }],
      merges: [{ sheet: '数据', merges: ['A2:B3', 'C1:C3'] }],
    })
    expect(output).not.toBeNull()
    const content = await readOdsContent(output!)
    expect(content).toContain('合并锚点')
    expect(content).toContain('table:number-columns-spanned="2"')
    expect(content).toContain('table:number-rows-spanned="2"')
    expect(content).toContain('table:number-rows-spanned="3"')
    expect(content).toContain('#ff0000')
    expect(content).toContain('fo:font-weight="bold"')
    expect(content).toContain('style:name="ce1"')
    const book = XLSX.read(output!, { type: 'array', cellDates: true })
    expect(book.Sheets['数据']?.['A2']?.v).toBe('合并锚点')
  })

  it('xls 写回保留编辑与未编辑单元格的数字格式（字体/填充等样式为 SheetJS 社区版边界）', async () => {
    const sheet = XLSX.utils.aoa_to_sheet([['姓名', '分数'], ['张三', 0.86], ['李四', 0.42]])
    sheet['B2']!.z = '0.00%'
    sheet['B3']!.z = '0.00%'
    const book = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(book, sheet, '数据')
    const original = new Uint8Array(XLSX.write(book, { type: 'array', bookType: 'biff8' }) as ArrayBuffer)
    const output = await patchSheetJsWorkbook(original, 'xls', {
      structure: { rename: [], add: [], delete: [] },
      cells: [{ sheet: '数据', ref: 'B2', input: { kind: 'number', value: 0.5 } }],
      merges: [],
    })
    expect(output).not.toBeNull()
    const restored = XLSX.read(output!, { type: 'array', cellStyles: true, cellDates: true })
    expect(restored.Sheets['数据']?.['B2']?.v).toBe(0.5)
    expect(restored.Sheets['数据']?.['B2']?.z).toBe('0.00%')
    expect(restored.Sheets['数据']?.['B3']?.z).toBe('0.00%')
  })
})
