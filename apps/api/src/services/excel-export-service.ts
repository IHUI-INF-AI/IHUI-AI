// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * Excel 导入/导出服务。
 *
 * 迁移自旧架构 app/utils/excel_util.py（基于 openpyxl）。
 * 新架构使用 exceljs 库。
 *
 * 核心能力：
 * - exportToExcel：将数据列表导出为 Excel 文件（xlsx），支持表头样式/列宽/边框
 * - generateTemplate：生成带样式表头的导入模板
 * - importFromExcel：解析上传的 Excel 文件为数据列表
 */

import { padNumber } from '@ihui/shared/utils/pad';
import ExcelJS from 'exceljs';
import { fileExtOf, mimeOfFile } from '@ihui/shared/utils';

// =============================================================================
// 类型定义
// =============================================================================

/** 列类型。 */
type ColumnType = 'str' | 'int' | 'float' | 'date'

/** 列描述符。 */
export interface ColumnDef {
  /** 表头文字 */
  header: string
  /** 数据字段名 */
  field: string
  /** 列宽（字符数），默认 18 */
  width?: number
  /** 列类型，默认 str */
  type?: ColumnType
}

/** 导出选项。 */
export interface ExportOptions {
  /** 工作表名称，默认 Sheet1 */
  sheetName?: string
  /** 列描述符列表 */
  columns: ColumnDef[]
  /** 文件名（可选，用于设置 Buffer 的 name 属性） */
  filename?: string
  /** 是否冻结表头，默认 true */
  freezeHeader?: boolean
}

/** 导入结果。 */
export interface ImportResult {
  /** 解析出的数据行 */
  rows: Array<Record<string, unknown>>
  /** 匹配到的列数 */
  matchedColumns: number
  /** 总行数（不含表头） */
  totalRows: number
}

// =============================================================================
// 样式常量
// =============================================================================

const DEFAULT_COL_WIDTH = 18

const HEADER_FONT: Partial<ExcelJS.Font> = {
  name: '微软雅黑',
  bold: true,
  size: 11,
  color: { argb: 'FFFFFFFF' },
}

const HEADER_FILL: ExcelJS.FillPattern = {
  type: 'pattern',
  pattern: 'solid',
  fgColor: { argb: 'FF4472C4' },
}

const HEADER_ALIGN: Partial<ExcelJS.Alignment> = {
  horizontal: 'center',
  vertical: 'middle',
  wrapText: true,
}

const DATA_ALIGN: Partial<ExcelJS.Alignment> = {
  horizontal: 'left',
  vertical: 'middle',
  wrapText: true,
}

const THIN_BORDER: Partial<ExcelJS.Borders> = {
  top: { style: 'thin' as const },
  left: { style: 'thin' as const },
  bottom: { style: 'thin' as const },
  right: { style: 'thin' as const },
}

// =============================================================================
// 导出
// =============================================================================

/**
 * 将数据列表导出为 Excel 文件（xlsx）。
 *
 * 迁移自 Python export_to_excel。
 *
 * @param data 数据列表，每个 dict 的 key 应与 columns[*].field 匹配
 * @param options 导出选项
 * @returns 包含 xlsx 文件的 Buffer
 */
export async function exportToExcel(
  data: Array<Record<string, unknown>>,
  options: ExportOptions,
): Promise<Buffer> {
  const { columns, sheetName = 'Sheet1', filename, freezeHeader = true } = options

  const workbook = new ExcelJS.Workbook()
  const ws = workbook.addWorksheet(sheetName)

  // -- 表头行 --
  columns.forEach((colDef, i) => {
    const colIdx = i + 1
    const cell = ws.getCell(1, colIdx)
    cell.value = colDef.header
    cell.font = HEADER_FONT
    cell.fill = HEADER_FILL
    cell.alignment = HEADER_ALIGN
    cell.border = THIN_BORDER

    const width = colDef.width ?? DEFAULT_COL_WIDTH
    ws.getColumn(colIdx).width = width
  })

  // -- 数据行 --
  data.forEach((rowData, rowOffset) => {
    const rowIdx = rowOffset + 2
    columns.forEach((colDef, colI) => {
      const colIdx = colI + 1
      let value = rowData[colDef.field] ?? ''
      const colType = colDef.type ?? 'str'

      // 日期格式化
      if (colType === 'date' && value instanceof Date) {
        value = formatDate(value)
      }

      const cell = ws.getCell(rowIdx, colIdx)
      cell.value = value as ExcelJS.CellValue
      cell.alignment = DATA_ALIGN
      cell.border = THIN_BORDER
    })
  })

  // 冻结表头
  if (freezeHeader) {
    ws.views = [{ state: 'frozen', ySplit: 1 }]
  }

  // -- 写入 Buffer --
  const buffer = await workbook.xlsx.writeBuffer()
  const buf = Buffer.from(buffer)

  // 设置文件名（用于 StreamingResponse 推断下载名）
  if (filename) {
    Object.defineProperty(buf, 'name', {
      value: filename,
      enumerable: false,
      writable: false,
    })
  }

  return buf
}

// =============================================================================
// 模板生成
// =============================================================================

/**
 * 生成带样式表头的导入模板。
 *
 * 迁移自 Python generate_template。
 *
 * @param columns 列描述符
 * @param filename 文件名（可选）
 * @returns 包含 xlsx 文件的 Buffer
 */

// =============================================================================
// 导入
// =============================================================================

/**
 * 解析上传的 Excel 文件为数据列表。
 *
 * 迁移自 Python import_from_excel。
 * 第一行必须为表头，表头与 columns[*].header 匹配（不区分大小写、去除空白）。
 *
 * @param fileBytes xlsx 文件内容
 * @param columns 列描述符
 * @returns 解析结果
 */

/** 将 ExcelJS CellValue 转为字符串。 */

// =============================================================================
// 内部辅助
// =============================================================================

/** 格式化日期为 YYYY-MM-DD HH:mm:ss。 */
function formatDate(d: Date): string {
  return (
    `${d.getFullYear()}-${padNumber(d.getMonth() + 1)}-${padNumber(d.getDate())} ` +
    `${padNumber(d.getHours())}:${padNumber(d.getMinutes())}:${padNumber(d.getSeconds())}`
  )
}

/** 类型提示文字。 */

/** 将单元格值强制转换为期望的 Python/JS 类型。 */

/**
 * 根据文件扩展名猜测 Content-Type(唯一 MIME 源 shared file-mime;仅 3D 资产例外)。
 */
export function guessContentType(filename: string): string {
  const ext = fileExtOf(filename)
  if (ext === 'obj' || ext === 'stl') return 'application/octet-stream'
  if (ext === 'glb') return 'model/gltf-binary'
  return mimeOfFile(filename, 'application/octet-stream')
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠