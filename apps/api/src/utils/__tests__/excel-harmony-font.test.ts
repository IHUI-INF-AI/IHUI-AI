import ExcelJS from 'exceljs'
import { describe, expect, it } from 'vitest'
import { exportToExcel } from '../../services/excel-export-service.js'
import { applyHarmonyExcelFont, HARMONY_EXCEL_FONT_NAME } from '../excel-font.js'
import { buildBlankOfficeFile } from '../office-blank.js'
import { applyHarmonyXlsxFontPackage } from '../office-xlsx-font.js'
import { unzipOfficeBuffer } from '../office-zip.js'

async function loadWorkbook(buffer: Buffer): Promise<ExcelJS.Workbook> {
  const workbook = new ExcelJS.Workbook()
  await workbook.xlsx.load(
    buffer.buffer.slice(buffer.byteOffset, buffer.byteOffset + buffer.byteLength) as ArrayBuffer,
  )
  return workbook
}

function populatedFontNames(workbook: ExcelJS.Workbook): string[] {
  const names: string[] = []
  workbook.eachSheet((sheet) => {
    sheet.eachRow((row) => {
      row.eachCell((cell) => {
        if (cell.value !== null && cell.value !== undefined && cell.value !== '') {
          names.push(cell.font?.name ?? '')
        }
      })
    })
  })
  return names
}

function assertPackageFontsHarmony(buffer: Buffer): void {
  const entries = unzipOfficeBuffer(buffer)
  expect(entries, 'XLSX 应为可解析的 ZIP 包').not.toBeNull()
  const stylesXml = entries?.get('xl/styles.xml')?.toString('utf8') ?? ''
  const fontsBlock = /<fonts\b[^>]*>([\s\S]*?)<\/fonts>/.exec(stylesXml)?.[1] ?? ''
  expect(fontsBlock).not.toBe('')
  expect(fontsBlock).not.toMatch(/Calibri|Cambria|宋体|SimSun/)
  const fontNames = [...fontsBlock.matchAll(/<name\b[^>]*\bval="([^"]*)"/g)].map((m) => m[1])
  expect(fontNames.length).toBeGreaterThan(0)
  expect(new Set(fontNames)).toEqual(new Set([HARMONY_EXCEL_FONT_NAME]))

  const themeNames = [...(entries?.keys() ?? [])].filter((name) => /^xl\/theme\/theme\d+\.xml$/.test(name))
  expect(themeNames.length).toBeGreaterThan(0)
  for (const name of themeNames) {
    const themeXml = entries?.get(name)?.toString('utf8') ?? ''
    expect(themeXml).not.toMatch(/Calibri|Cambria|宋体|SimSun/)
    for (const tag of ['majorFont', 'minorFont']) {
      const block = new RegExp(`<a:${tag}>([\\s\\S]*?)</a:${tag}>`).exec(themeXml)?.[1] ?? ''
      expect(block).toContain(`<a:latin typeface="${HARMONY_EXCEL_FONT_NAME}"/>`)
      expect(block).toContain(`<a:ea typeface="${HARMONY_EXCEL_FONT_NAME}"/>`)
      expect(block).toContain(`<a:cs typeface="${HARMONY_EXCEL_FONT_NAME}"/>`)
      expect(block).toContain(`<a:font script="Hans" typeface="${HARMONY_EXCEL_FONT_NAME}"/>`)
    }
  }
}

describe('HarmonyOS Excel exports', () => {
  it('exportToExcel 所有表头和数据单元格均使用 HarmonyOS Sans SC', async () => {
    const buffer = await exportToExcel(
      [
        { name: '张三', score: 98 },
        { name: '李四', score: 87 },
      ],
      {
        sheetName: '成绩',
        columns: [
          { header: '姓名', field: 'name' },
          { header: '分数', field: 'score' },
        ],
      },
    )
    const workbook = await loadWorkbook(buffer)
    const fonts = populatedFontNames(workbook)
    expect(fonts.length).toBeGreaterThanOrEqual(6)
    expect(new Set(fonts)).toEqual(new Set([HARMONY_EXCEL_FONT_NAME]))
    assertPackageFontsHarmony(buffer)
  })

  it('空 XLSX 与预算/项目模板全部使用 HarmonyOS Sans SC', async () => {
    for (const template of [undefined, 'budget', 'project-tracker'] as const) {
      const file = await buildBlankOfficeFile('xlsx', template)
      assertPackageFontsHarmony(file.buffer)
      const workbook = await loadWorkbook(file.buffer)
      const sheet = workbook.worksheets[0]
      expect(sheet).toBeTruthy()
      expect(sheet?.name).toBe(template === undefined ? '工作表1' : sheet?.name)
      if (template === undefined) continue
      const fonts = populatedFontNames(workbook)
      expect(fonts.length).toBeGreaterThan(0)
      expect(new Set(fonts)).toEqual(new Set([HARMONY_EXCEL_FONT_NAME]))
    }
  })

  it('applyHarmonyExcelFont 保留加粗与字号', async () => {
    const workbook = new ExcelJS.Workbook()
    const sheet = workbook.addWorksheet('S')
    sheet.getCell('A1').value = '标题'
    sheet.getCell('A1').font = { bold: true, size: 14, name: 'Calibri' }
    sheet.getCell('A2').value = '正文'
    applyHarmonyExcelFont(sheet)
    expect(sheet.getCell('A1').font).toMatchObject({
      name: HARMONY_EXCEL_FONT_NAME,
      bold: true,
      size: 14,
    })
    expect(sheet.getCell('A2').font?.name).toBe(HARMONY_EXCEL_FONT_NAME)
  })

  it('applyHarmonyXlsxFontPackage 修复工作簿默认主题并保留数值与数字格式', async () => {
    const workbook = new ExcelJS.Workbook()
    const sheet = workbook.addWorksheet('S')
    sheet.getCell('A1').value = 85.5
    sheet.getCell('A1').numFmt = '0.00'
    const raw = Buffer.from(await workbook.xlsx.writeBuffer())
    expect(unzipOfficeBuffer(raw)?.get('xl/theme/theme1.xml')?.toString('utf8')).toContain('Calibri')
    const patched = applyHarmonyXlsxFontPackage(raw)
    expect(patched).not.toBeNull()
    assertPackageFontsHarmony(patched as Buffer)
    const loaded = await loadWorkbook(patched as Buffer)
    expect(loaded.worksheets[0]?.getCell('A1').value).toBe(85.5)
    expect(loaded.worksheets[0]?.getCell('A1').numFmt).toBe('0.00')
  })
})
