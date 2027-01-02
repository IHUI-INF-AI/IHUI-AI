/**
 * T11/T16 办公样本矩阵与性能基准（2027-01-02）。
 *
 * 覆盖 Word / Excel / PPT 的典型中文样本、旧格式（xls / ods）、异常文件与
 * 大文件解析基准；导出兼容性以 OOXML 包结构 + 共享解析器读回 + SheetJS 读回
 * 作为判据（本机未安装 Office / LibreOffice，真实 Office 打开属环境边界）。
 */
import { describe, expect, it } from 'vitest'
import * as XLSX from 'xlsx'
import JSZip from 'jszip'
import {
  extractDocxEditorSeed,
  patchDocxParagraphTexts,
} from '@ihui/shared/utils/docx-revision'
import {
  extractXlsxEditorSeed,
  patchXlsxCells,
  recalculateXlsxFormulas,
} from '@ihui/shared/utils/xlsx-revision'
import { extractPptxEditorSeed, patchPptxEdits } from '@ihui/shared/utils/pptx-revision'
import { patchSheetJsWorkbook } from '../spreadsheet-workbook'
import { makeDocx, makeImageDocx, makeTableDocx } from './fixtures/make-docx'

function toArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  const buffer = new ArrayBuffer(bytes.byteLength)
  new Uint8Array(buffer).set(bytes)
  return buffer
}

function makeWorkbookBytes(bookType: 'xlsx' | 'xls' | 'ods'): Uint8Array {
  const wb = XLSX.utils.book_new()
  const ws = XLSX.utils.aoa_to_sheet([
    ['月份', '销售额', '利润'],
    ['一月', 120, 36],
    ['二月', 80, 24],
    ['合计', 200, 60],
  ])
  ws['E1'] = { t: 's', v: '合并单元格' }
  ws['!merges'] = [{ s: { r: 0, c: 4 }, e: { r: 0, c: 5 } }]
  ws['B5'] = { t: 'n', f: 'SUM(B2:B3)', v: 200 }
  ws['C1'].z = '0.0%'
  // aoa_to_sheet 只把 !ref 设到 A1:C4；补写区域外的单元格（E1/B5）前必须扩展范围，
  // 否则 SheetJS 写出时会按旧范围裁掉这些单元格。
  ws['!ref'] = 'A1:F6'
  XLSX.utils.book_append_sheet(wb, ws, '月度汇总')
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([['第二张表', 1]]), '明细')
  const out = XLSX.write(wb, { type: 'array', bookType }) as ArrayBuffer
  return new Uint8Array(out)
}

function pptTextShape(id: number, name: string, text: string): string {
  return `<p:sp>
    <p:nvSpPr><p:cNvPr id="${id}" name="${name}"/><p:cNvSpPr/><p:nvPr/></p:nvSpPr>
    <p:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="12192000" cy="6858000"/></a:xfrm></p:spPr>
    <p:txBody><a:bodyPr/><a:lstStyle/><a:p><a:r><a:rPr lang="zh-CN" sz="2000"/><a:t>${text}</a:t></a:r></a:p></p:txBody>
  </p:sp>`
}

function pptSlideXml(text: string): string {
  return `<p:sld xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><p:cSld><p:spTree>${pptTextShape(2, '标题 1', text)}</p:spTree></p:cSld></p:sld>`
}

async function makePptxSample(slideCount = 1): Promise<ArrayBuffer> {
  const zip = new JSZip()
  const slidePaths = Array.from({ length: slideCount }, (_, i) => `/ppt/slides/slide${i + 1}.xml`)
  zip.file(
    '[Content_Types].xml',
    `<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
      <Default Extension="xml" ContentType="application/xml"/>
      <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
      <Override PartName="/ppt/presentation.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.presentation.main+xml"/>
      ${slidePaths
        .map(
          (p) =>
            `<Override PartName="${p}" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slide+xml"/>`,
        )
        .join('')}
    </Types>`,
  )
  zip.file(
    'ppt/presentation.xml',
    `<p:presentation xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><p:sldIdLst>${Array.from(
      { length: slideCount },
      (_, i) => `<p:sldId id="${256 + i}" r:id="rId${i + 1}"/>`,
    ).join('')}</p:sldIdLst><p:sldSz cx="12192000" cy="6858000"/></p:presentation>`,
  )
  zip.file(
    'ppt/_rels/presentation.xml.rels',
    `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${Array.from(
      { length: slideCount },
      (_, i) =>
        `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slide" Target="slides/slide${i + 1}.xml"/>`,
    ).join('')}</Relationships>`,
  )
  for (let i = 0; i < slideCount; i += 1) {
    zip.file(`ppt/slides/slide${i + 1}.xml`, pptSlideXml(`第${i + 1}页标题：中文演示`))
  }
  return zip.generateAsync({ type: 'arraybuffer' })
}

function heapUsed(): number {
  const proc = (globalThis as { process?: { memoryUsage?: () => { heapUsed: number } } })
    .process
  return proc?.memoryUsage ? proc.memoryUsage().heapUsed : 0
}

describe('办公样本矩阵：Word', () => {
  it('中文正文：解析、段落修订写回后仍可重新解析', async () => {
    const bytes = await makeDocx(['季度总结：中文内容', '第二段：销售额增长 12%', 'Third line'])
    const seed = await extractDocxEditorSeed(bytes)
    expect(seed.reason).toBeUndefined()
    expect(seed.paragraphs).toEqual(
      expect.arrayContaining(['季度总结：中文内容', '第二段：销售额增长 12%']),
    )
    const originalText = seed.paragraphs.join('\n')
    const mergedText = originalText.replace('12%', '15%')
    const patched = await patchDocxParagraphTexts(bytes, originalText, mergedText)
    expect(patched.bytes).toBeTruthy()
    const next = await extractDocxEditorSeed(patched.bytes as Uint8Array)
    expect(next.paragraphs).toEqual(
      expect.arrayContaining(['季度总结：中文内容', '第二段：销售额增长 15%']),
    )
  })

  it('表格与图片：结构解析保留表格单元格与内嵌图片', async () => {
    const tableDocx = await makeTableDocx({
      before: ['表格前说明'],
      rows: [
        ['季度', '销售额'],
        ['一季度', '1200'],
      ],
      after: ['表格后说明'],
    })
    const tableSeed = await extractDocxEditorSeed(tableDocx)
    expect(tableSeed.reason).toBeUndefined()
    expect(tableSeed.tables.length).toBeGreaterThanOrEqual(1)
    expect(JSON.stringify(tableSeed.tables)).toContain('一季度')
    const imageDocx = await makeImageDocx({ paragraphs: ['含图片的段落'] })
    const imageSeed = await extractDocxEditorSeed(imageDocx)
    expect(imageSeed.reason).toBeUndefined()
    expect(imageSeed.images.length).toBe(1)
    expect(imageSeed.paragraphs.join('\n')).toContain('含图片的段落')
  })

  it('多节文档：分节符被识别为多个节', async () => {
    const bytes = await makeDocx([], {
      rawParagraphs: [
        '<w:p><w:pPr><w:sectPr><w:pgSz w:w="11906" w:h="16838"/></w:sectPr></w:pPr><w:r><w:t>第一节正文</w:t></w:r></w:p>',
        '<w:p><w:r><w:t>第二节正文</w:t></w:r></w:p>',
      ],
    })
    const seed = await extractDocxEditorSeed(bytes)
    expect(seed.reason).toBeUndefined()
    expect(seed.sectionCount).toBeGreaterThanOrEqual(2)
    expect(seed.paragraphs.join('\n')).toContain('第二节正文')
  })
})

describe('办公样本矩阵：Excel', () => {
  it('中文/公式/合并/数字格式：解析、保存重算与单元格写回一致', async () => {
    const bytes = makeWorkbookBytes('xlsx')
    const seed = await extractXlsxEditorSeed(bytes)
    expect(seed.reason).toBeUndefined()
    expect(seed.sheets.map((sheet) => sheet.name)).toEqual(
      expect.arrayContaining(['月度汇总', '明细']),
    )
    const serialized = JSON.stringify(seed)
    expect(serialized).toContain('销售额')
    expect(serialized).toContain('E1:F1')
    const rawBook = XLSX.read(bytes, { type: 'array' })
    expect(String(rawBook.Sheets['月度汇总']?.['B5']?.f ?? '')).toContain('SUM(B2:B3)')

    const recalc = await recalculateXlsxFormulas(bytes)
    expect(recalc.bytes).toBeTruthy()
    expect(recalc.formulaCells ?? 0).toBeGreaterThanOrEqual(1)
    const recalculatedBook = XLSX.read(recalc.bytes as Uint8Array, { type: 'array' })
    expect(recalculatedBook.SheetNames).toEqual(expect.arrayContaining(['月度汇总', '明细']))
    const recalculatedSheet = recalculatedBook.Sheets['月度汇总']
    expect(recalculatedSheet?.['B5']?.v).toBe(200)

    const patched = await patchXlsxCells(bytes, [
      { sheet: '月度汇总', ref: 'B2', kind: 'number', value: 150 },
    ])
    expect(patched.bytes).toBeTruthy()
    const patchedBook = XLSX.read(patched.bytes as Uint8Array, { type: 'array' })
    const patchedSheet = patchedBook.Sheets['月度汇总']
    expect(patchedSheet?.['B2']?.v).toBe(150)
    expect(patchedSheet?.['E1']?.v).toBe('合并单元格')
    expect(patchedSheet?.['!merges']?.length ?? 0).toBeGreaterThanOrEqual(1)
    expect(patchedBook.Sheets['明细']).toBeTruthy()
  })

  it('旧格式 xls / ods：写回后数据可被重新读回', async () => {
    for (const ext of ['xls', 'ods'] as const) {
      const bytes = makeWorkbookBytes(ext)
      const patched = await patchSheetJsWorkbook(bytes, ext, {
        structure: { rename: [], add: [], delete: [] },
        cells: [
          { sheet: '月度汇总', ref: 'B2', input: { kind: 'number', value: 150 } },
          { sheet: '月度汇总', ref: 'D2', input: { kind: 'string', value: '旧格式写回' } },
        ],
        merges: [],
      })
      expect(patched).toBeTruthy()
      const book = XLSX.read(patched as Uint8Array, { type: 'array' })
      const sheet = book.Sheets['月度汇总']
      expect(sheet?.['B2']?.v).toBe(150)
      expect(String(sheet?.['D2']?.v ?? '')).toContain('旧格式写回')
      expect(book.Sheets['明细']).toBeTruthy()
    }
  })
})

describe('办公样本矩阵：PPT', () => {
  it('中文幻灯片：解析、文本修订写回后重新解析', async () => {
    const buffer = await makePptxSample(2)
    const seed = await extractPptxEditorSeed(buffer)
    expect(seed.reason).toBeUndefined()
    expect(seed.slides).toHaveLength(2)
    expect(JSON.stringify(seed)).toContain('第1页标题：中文演示')
    const firstBlock = seed.slides[0]?.blocks[0]
    expect(firstBlock).toBeTruthy()
    const patched = await patchPptxEdits(buffer, {
      textEdits: [
        {
          slideIndex: firstBlock?.slideIndex ?? 0,
          sourceIndex: firstBlock?.sourceIndex ?? 0,
          text: '修订后的中文标题',
        },
      ],
    })
    expect(patched.bytes, patched.reason).toBeTruthy()
    const next = await extractPptxEditorSeed(toArrayBuffer(patched.bytes as Uint8Array))
    expect(JSON.stringify(next)).toContain('修订后的中文标题')
    expect(next.slides).toHaveLength(2)
  })
})

describe('异常文件样本：不抛错、返回可判定结构', () => {
  const badSamples: Array<[string, Uint8Array]> = [
    ['空文件', new Uint8Array()],
    ['截断压缩包', new Uint8Array([0x50, 0x4b, 0x03, 0x04, 0x14, 0x00, 0x00, 0x00])],
    ['纯文本改名', new TextEncoder().encode('这不是 Office 压缩包，只是被改名成 docx/xlsx/pptx 的文本。')],
  ]
  for (const [label, bad] of badSamples) {
    it(`${label}：三族提取器安全返回`, async () => {
      const docx = await extractDocxEditorSeed(bad)
      expect(Array.isArray(docx.paragraphs)).toBe(true)
      const xlsx = await extractXlsxEditorSeed(bad)
      expect(Array.isArray(xlsx.sheets)).toBe(true)
      const pptx = await extractPptxEditorSeed(toArrayBuffer(bad))
      expect(Array.isArray(pptx.slides)).toBe(true)
      await expect(patchDocxParagraphTexts(bad, '旧', '新')).resolves.toBeTruthy()
    })
  }
})

describe('大文件性能基准：解析耗时与内存增量', () => {
  it('Word 600 段中文正文解析', async () => {
    const paragraphs = Array.from(
      { length: 600 },
      (_, i) => `第 ${i + 1} 段：这是用于大文件解析基准的中文正文内容，包含数字 ${i * 7}。`,
    )
    const bytes = await makeDocx(paragraphs)
    const before = heapUsed()
    const start = performance.now()
    const seed = await extractDocxEditorSeed(bytes)
    const elapsed = performance.now() - start
    expect(seed.reason).toBeUndefined()
    expect(seed.paragraphs.length).toBeGreaterThanOrEqual(600)
    expect(elapsed).toBeLessThan(5000)
    if (before > 0) expect(heapUsed() - before).toBeLessThan(512 * 1024 * 1024)
  })

  it('Excel 300 行 × 40 列中文表解析', async () => {
    const rows = Array.from({ length: 300 }, (_, r) =>
      Array.from({ length: 40 }, (_, c) => (c === 0 ? `第${r + 1}行` : r * 40 + c)),
    )
    const wb = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(rows), '大表')
    const bytes = new Uint8Array(XLSX.write(wb, { type: 'array', bookType: 'xlsx' }) as ArrayBuffer)
    const before = heapUsed()
    const start = performance.now()
    const seed = await extractXlsxEditorSeed(bytes, { maxRows: 300, maxCols: 40 })
    const elapsed = performance.now() - start
    expect(seed.reason).toBeUndefined()
    expect(seed.sheets).toHaveLength(1)
    expect(JSON.stringify(seed)).toContain('第300行')
    expect(elapsed).toBeLessThan(6000)
    if (before > 0) expect(heapUsed() - before).toBeLessThan(512 * 1024 * 1024)
  })

  it('PPT 60 页中文幻灯片解析', async () => {
    const buffer = await makePptxSample(60)
    const before = heapUsed()
    const start = performance.now()
    const seed = await extractPptxEditorSeed(buffer)
    const elapsed = performance.now() - start
    expect(seed.reason).toBeUndefined()
    expect(seed.slides).toHaveLength(60)
    expect(elapsed).toBeLessThan(8000)
    if (before > 0) expect(heapUsed() - before).toBeLessThan(512 * 1024 * 1024)
  })
})
