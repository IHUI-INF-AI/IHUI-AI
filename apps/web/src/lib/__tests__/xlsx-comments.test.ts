import { describe, expect, it } from 'vitest'
import JSZip from 'jszip'
import { patchXlsxComments, readXlsxComments } from '../xlsx-comments'

async function makeWorkbook(): Promise<Uint8Array> {
  const zip = new JSZip()
  zip.file(
    '[Content_Types].xml',
    `<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>`,
  )
  zip.file(
    'xl/workbook.xml',
    `<?xml version="1.0" encoding="UTF-8"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="销售表" sheetId="1" r:id="rId1"/></sheets></workbook>`,
  )
  zip.file(
    'xl/_rels/workbook.xml.rels',
    `<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/></Relationships>`,
  )
  zip.file(
    'xl/worksheets/sheet1.xml',
    `<?xml version="1.0" encoding="UTF-8"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData/></worksheet>`,
  )
  return zip.generateAsync({ type: 'uint8array' })
}

describe('xlsx-comments', () => {
  it('写入单元格批注部件与关系，并可读回', async () => {
    const bytes = await makeWorkbook()
    const result = await patchXlsxComments(bytes, [
      { sheet: '销售表', ref: 'b2', text: '重点客户<核对>' },
    ])
    expect(result.reason).toBeUndefined()
    expect(await readXlsxComments(result.bytes!)).toEqual([
      { sheet: '销售表', ref: 'B2', text: '重点客户<核对>' },
    ])
    const zip = await JSZip.loadAsync(result.bytes!)
    expect(await zip.file('xl/comments1.xml')!.async('string')).toContain('<comments')
    const rels = await zip.file('xl/worksheets/_rels/sheet1.xml.rels')!.async('string')
    expect(rels).toContain('/comments')
    const types = await zip.file('[Content_Types].xml')!.async('string')
    expect(types).toContain('/xl/comments1.xml')
    expect(types).toContain('Extension="vml"')
    const vml = await zip.file('xl/drawings/commentsDrawing1.vml')!.async('string')
    expect(vml).toContain('<v:shape')
    const sheetXml = await zip.file('xl/worksheets/sheet1.xml')!.async('string')
    expect(sheetXml).toContain('<legacyDrawing')
  })

  it('清空全部批注时移除批注部件、关系与 legacyDrawing', async () => {
    const bytes = await makeWorkbook()
    const added = await patchXlsxComments(bytes, [{ sheet: '销售表', ref: 'A1', text: '待删' }])
    const cleared = await patchXlsxComments(added.bytes!, [])
    expect(cleared.reason).toBeUndefined()
    expect(await readXlsxComments(cleared.bytes!)).toEqual([])
    const zip = await JSZip.loadAsync(cleared.bytes!)
    expect(zip.file('xl/comments1.xml')).toBeNull()
    const rels = await zip.file('xl/worksheets/_rels/sheet1.xml.rels')!.async('string')
    expect(rels).not.toContain('/comments')
    expect(rels).not.toContain('/vmlDrawing')
    const sheetXml = await zip.file('xl/worksheets/sheet1.xml')!.async('string')
    expect(sheetXml).not.toContain('<legacyDrawing')
  })

  it('拒绝非法引用与重复引用，未写入时保持工作簿可读', async () => {
    const bytes = await makeWorkbook()
    expect(
      (await patchXlsxComments(bytes, [{ sheet: '销售表', ref: 'bad', text: 'x' }])).reason,
    ).toBe('invalid-cell')
    expect(
      (
        await patchXlsxComments(bytes, [
          { sheet: '销售表', ref: 'A1', text: 'a' },
          { sheet: '销售表', ref: 'a1', text: 'b' },
        ])
      ).reason,
    ).toBe('duplicate-cell')
    expect(
      (await patchXlsxComments(bytes, [{ sheet: '不存在', ref: 'A1', text: 'x' }])).reason,
    ).toBe('no-sheet')
  })
})
