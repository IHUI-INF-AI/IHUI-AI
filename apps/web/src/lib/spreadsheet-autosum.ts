// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { cellRefAt, type SpreadsheetSheetModel } from './spreadsheet-workbook'

export interface AutoSumRect {
  readonly r1: number
  readonly r2: number
  readonly c1: number
  readonly c2: number
}

export interface AutoSumResult {
  /** 结果写入的 0 起始行号（相对当前工作表切片）。 */
  readonly row: number
  /** 结果写入的 0 起始列号（相对当前工作表切片）。 */
  readonly col: number
  readonly formula: string
}

type AutoSumSheet = Pick<SpreadsheetSheetModel, 'rows' | 'startRow' | 'startCol'>

function isNumericDisplay(value: string | undefined): boolean {
  const trimmed = String(value ?? '')
    .trim()
    .replace(/[,\s]/g, '')
  if (!trimmed) return false
  const normalized = trimmed.endsWith('%') ? trimmed.slice(0, -1) : trimmed
  if (!normalized) return false
  return Number.isFinite(Number(normalized))
}

function sumFormula(sheet: AutoSumSheet, r1: number, c1: number, r2: number, c2: number): string {
  return `=SUM(${cellRefAt(sheet, r1, c1)}:${cellRefAt(sheet, r2, c2)})`
}

/**
 * 根据当前选区计算自动求和的目标单元格与 SUM 公式：
 * - 多单元格选区：优先在选区下方（无空位时在右侧）写入整个区域的求和公式；
 * - 单单元格：优先汇总上方连续数字，其次汇总左侧连续数字，结果写回当前单元格。
 * 无可用数字或没有放置结果的位置时返回 null。
 */
export function computeAutoSumFormula(
  sheet: AutoSumSheet,
  rect: AutoSumRect,
): AutoSumResult | null {
  const rowCount = sheet.rows.length
  const colCount = sheet.rows[0]?.length ?? 0
  if (rowCount === 0 || colCount === 0) return null
  const r1 = Math.max(0, Math.min(rowCount - 1, Math.min(rect.r1, rect.r2)))
  const r2 = Math.max(0, Math.min(rowCount - 1, Math.max(rect.r1, rect.r2)))
  const c1 = Math.max(0, Math.min(colCount - 1, Math.min(rect.c1, rect.c2)))
  const c2 = Math.max(0, Math.min(colCount - 1, Math.max(rect.c1, rect.c2)))

  if (r1 !== r2 || c1 !== c2) {
    const formula = sumFormula(sheet, r1, c1, r2, c2)
    if (r1 === r2 && c2 + 1 < colCount) return { row: r1, col: c2 + 1, formula }
    if (c1 === c2 && r2 + 1 < rowCount) return { row: r2 + 1, col: c1, formula }
    if (r2 + 1 < rowCount) return { row: r2 + 1, col: c1, formula }
    if (c2 + 1 < colCount) return { row: r1, col: c2 + 1, formula }
    return null
  }

  let aboveStart = r1 - 1
  while (aboveStart >= 0 && isNumericDisplay(sheet.rows[aboveStart]?.[c1])) aboveStart -= 1
  if (aboveStart + 1 <= r1 - 1) {
    return { row: r1, col: c1, formula: sumFormula(sheet, aboveStart + 1, c1, r1 - 1, c1) }
  }

  let leftStart = c1 - 1
  while (leftStart >= 0 && isNumericDisplay(sheet.rows[r1]?.[leftStart])) leftStart -= 1
  if (leftStart + 1 <= c1 - 1) {
    return { row: r1, col: c1, formula: sumFormula(sheet, r1, leftStart + 1, r1, c1 - 1) }
  }

  return null
}
