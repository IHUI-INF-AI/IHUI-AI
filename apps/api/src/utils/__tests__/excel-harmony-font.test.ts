import ExcelJS from 'exceljs'
import { describe, expect, it } from 'vitest'
import { exportToExcel } from '../../services/excel-export-service.js'
import { applyHarmonyExcelFont, HARMONY_EXCEL_FONT_NAME } from '../excel-font.js'
import { buildBlankOfficeFile } from '../office-blank.js'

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
  })

  it('空 XLSX 与预算/项目模板全部使用 HarmonyOS Sans SC', async () => {
    for (const template of [undefined, 'budget', 'project-tracker'] as const) {
      const file = await buildBlankOfficeFile('xlsx', template)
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
})
