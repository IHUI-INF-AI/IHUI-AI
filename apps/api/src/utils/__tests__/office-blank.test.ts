// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

import { inflateRawSync } from 'node:zlib'
import ExcelJS from 'exceljs'
import { describe, expect, it } from 'vitest'
import { BLANK_OFFICE_META, buildBlankOfficeFile, normalizeBlankFileName } from '../office-blank.js'

function readStoredEntries(zip: Buffer): Map<string, string> {
  const entries = new Map<string, string>()
  let offset = 0
  while (offset + 30 <= zip.length && zip.readUInt32LE(offset) === 0x04034b50) {
    const method = zip.readUInt16LE(offset + 8)
    const size = zip.readUInt32LE(offset + 18)
    const nameLength = zip.readUInt16LE(offset + 26)
    const extraLength = zip.readUInt16LE(offset + 28)
    const name = zip.subarray(offset + 30, offset + 30 + nameLength).toString('utf8')
    const dataStart = offset + 30 + nameLength + extraLength
    const raw = zip.subarray(dataStart, dataStart + size)
    const data = method === 0 ? raw : method === 8 ? inflateRawSync(raw) : null
    expect(data, `不支持的压缩方式 ${method}`).not.toBeNull()
    entries.set(name, (data as Buffer).toString('utf8'))
    offset = dataStart + size
  }
  return entries
}

describe('office-blank', () => {
  it('生成真正的空 DOCX：包含 Office 包结构与一个可输入空段落', async () => {
    const file = await buildBlankOfficeFile('docx')
    expect(file.mimeType).toBe(BLANK_OFFICE_META.docx.mimeType)
    expect(file.buffer.subarray(0, 4).toString('latin1')).toBe('PK\u0003\u0004')
    const entries = readStoredEntries(file.buffer)
    expect(entries.get('[Content_Types].xml')).toContain(
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml',
    )
    const documentXml = entries.get('word/document.xml') ?? ''
    expect(documentXml).toContain('<w:body><w:p>')
    expect(documentXml).toContain('<w:sectPr>')
    expect(documentXml).not.toContain('<w:t')
  })

  it('生成可被 ExcelJS 直接打开的空 XLSX', async () => {
    const file = await buildBlankOfficeFile('xlsx')
    expect(file.mimeType).toBe(BLANK_OFFICE_META.xlsx.mimeType)
    const workbook = new ExcelJS.Workbook()
    const workbookData = file.buffer.buffer.slice(
      file.buffer.byteOffset,
      file.buffer.byteOffset + file.buffer.byteLength,
    ) as ArrayBuffer
    await workbook.xlsx.load(workbookData)
    expect(workbook.worksheets).toHaveLength(1)
    expect(workbook.worksheets[0]?.name).toBe('工作表1')
    expect(workbook.worksheets[0]?.getCell('A1').value ?? null).toBeNull()
  })

  it('生成真正的空 PPTX 包（含演示文稿、主题与至少一页幻灯片）', async () => {
    const file = await buildBlankOfficeFile('pptx')
    expect(file.mimeType).toBe(BLANK_OFFICE_META.pptx.mimeType)
    expect(file.buffer.subarray(0, 4).toString('latin1')).toBe('PK\u0003\u0004')
    const probe = file.buffer.toString('latin1')
    expect(probe).toContain('[Content_Types].xml')
    expect(probe).toContain('ppt/presentation.xml')
    expect(probe).toContain('ppt/slides/slide1.xml')
    expect(file.buffer.length).toBeGreaterThan(10_000)
    const themeXml = readStoredEntries(file.buffer).get('ppt/theme/theme1.xml') ?? ''
    for (const fontTag of ['majorFont', 'minorFont']) {
      const block =
        new RegExp(`<a:${fontTag}>([\\s\\S]*?)</a:${fontTag}>`).exec(themeXml)?.[1] ?? ''
      expect(block).toContain('<a:latin typeface="HarmonyOS Sans SC"/>')
      expect(block).toContain('<a:ea typeface="HarmonyOS Sans SC"/>')
      expect(block).toContain('<a:cs typeface="HarmonyOS Sans SC"/>')
      expect(block).toContain('<a:font script="Hans" typeface="HarmonyOS Sans SC"/>')
      expect(block).not.toContain('Calibri')
      expect(block).not.toContain('等线')
      expect(block).not.toContain('宋体')
    }
  })

  it('生成周报模板 DOCX：包含标题与本周完成/下周计划/风险章节', async () => {
    const file = await buildBlankOfficeFile('docx', 'weekly-report')
    const entries = readStoredEntries(file.buffer)
    const xml = entries.get('word/document.xml') ?? ''
    expect(xml).toContain('工作周报')
    expect(xml).toContain('本周完成')
    expect(xml).toContain('下周计划')
    expect(xml).toContain('风险与需要支持')
  })

  it('生成预算表模板 XLSX：带表头、差额公式与冻结首行', async () => {
    const file = await buildBlankOfficeFile('xlsx', 'budget')
    const workbook = new ExcelJS.Workbook()
    await workbook.xlsx.load(
      file.buffer.buffer.slice(
        file.buffer.byteOffset,
        file.buffer.byteOffset + file.buffer.byteLength,
      ) as ArrayBuffer,
    )
    const sheet = workbook.worksheets[0]
    expect(sheet?.name).toBe('预算表')
    expect(sheet?.getCell('A1').value).toBe('类别')
    expect(sheet?.getCell('E2').value).toEqual({ formula: 'C2-D2', result: 18000 })
    expect(sheet?.getCell('C7').value).toMatchObject({ formula: 'SUM(C2:C6)', result: 194000 })
    expect(sheet?.views[0]?.state).toBe('frozen')
  })

  it('生成项目进度表模板 XLSX：带状态下拉与进度百分比格式', async () => {
    const file = await buildBlankOfficeFile('xlsx', 'project-tracker')
    const workbook = new ExcelJS.Workbook()
    await workbook.xlsx.load(
      file.buffer.buffer.slice(
        file.buffer.byteOffset,
        file.buffer.byteOffset + file.buffer.byteLength,
      ) as ArrayBuffer,
    )
    const sheet = workbook.worksheets[0]
    expect(sheet?.name).toBe('项目进度表')
    expect(sheet?.getCell('A1').value).toBe('任务')
    expect(sheet?.getCell('E2').value).toBe('已完成')
    expect(sheet?.getCell('F2').numFmt).toBe('0%')
  })

  it('生成项目路演模板 PPTX：至少四页且保留真实演示包结构', async () => {
    const file = await buildBlankOfficeFile('pptx', 'pitch-deck')
    const probe = file.buffer.toString('latin1')
    expect(probe).toContain('ppt/slides/slide1.xml')
    expect(probe).toContain('ppt/slides/slide4.xml')
    expect(file.buffer.length).toBeGreaterThan(30_000)
  })

  it('模板与文档类型不匹配时拒绝生成', async () => {
    await expect(buildBlankOfficeFile('docx', 'budget' as never)).rejects.toThrow(
      /template kind mismatch/,
    )
  })

  it('规范化文件名：补扩展名、限制非法字符并避免重复扩展名', () => {
    expect(normalizeBlankFileName(undefined, 'docx')).toBe('未命名文档.docx')
    expect(normalizeBlankFileName('  销售计划  ', 'xlsx')).toBe('销售计划.xlsx')
    expect(normalizeBlankFileName('销售计划.xlsx', 'pptx')).toBe('销售计划.pptx')
    expect(normalizeBlankFileName('a/b:c* d', 'docx')).toBe('a_b_c_ d.docx')
  })
})
