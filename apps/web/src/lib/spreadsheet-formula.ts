// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 网页端表格公式重算入口（薄适配层，2027-01-02）：
 * 公式解析与求值统一走共享层单一引擎 `@ihui/shared/utils/xlsx-formula-model`（内核为
 * `evaluateXlsxFormula`，与保存重算 `recalculateXlsxFormulas` 同源）；本文件只保留原导出
 * 签名、显示格式化与按单元格样式的数字格式渲染，禁止在此另写公式解析或求值实现。
 */
import {
  formatXlsxFormulaNumber,
  isXlsxFormulaErrorValue,
  recalculateXlsxFormulaModels,
  type XlsxComputedValue,
  type XlsxFormulaModelRecalcHooks,
} from '@ihui/shared/utils/xlsx-formula-model'
import {
  cellRefAt,
  displayValueFromRaw,
  formatNumberForStyle,
  type SpreadsheetCellStyle,
  type SpreadsheetSheetModel,
} from './spreadsheet-workbook'

export type FormulaScalar = number | string | boolean | null
export interface FormulaError {
  readonly error: string
}

export interface SpreadsheetRecalculateOptions {
  /** 整个工作簿的工作表快照；跨工作表引用（如 Sheet2!A1）从其中解析。 */
  readonly sheets?: readonly SpreadsheetSheetModel[]
}

function formatComputedValue(
  value: XlsxComputedValue,
  style: SpreadsheetCellStyle | undefined,
): string {
  if (value === null) return ''
  if (typeof value === 'boolean') return value ? 'TRUE' : 'FALSE'
  if (typeof value === 'number') {
    const normalized = formatXlsxFormulaNumber(value)
    return formatNumberForStyle(normalized, style)
  }
  return value
}

function createHooks(sheets: readonly SpreadsheetSheetModel[]): XlsxFormulaModelRecalcHooks {
  return {
    formatStatic: (raw, sheetIndex, rowIndex, colIndex) => {
      const target = sheets[sheetIndex]!
      return displayValueFromRaw(raw, target.styles[cellRefAt(target, rowIndex, colIndex)])
    },
    formatComputed: (value, sheetIndex, rowIndex, colIndex) => {
      const target = sheets[sheetIndex]!
      const style = target.styles[cellRefAt(target, rowIndex, colIndex)]
      if (isXlsxFormulaErrorValue(value) && value === '#NAME?') {
        const cachedDisplay = target.rows[rowIndex]?.[colIndex] ?? ''
        if (cachedDisplay && !cachedDisplay.startsWith('=')) return cachedDisplay
      }
      return formatComputedValue(value, style)
    },
  }
}

/** 按当前原始值重新计算整张工作表：非公式保持原显示格式，公式支持常用函数、单元格引用、跨表引用与依赖重算。 */
export function recalculateSpreadsheetSheet(
  sheet: SpreadsheetSheetModel,
  options?: SpreadsheetRecalculateOptions,
): SpreadsheetSheetModel {
  const contextSheets = options?.sheets ?? [sheet]
  const directIndex = contextSheets.indexOf(sheet)
  const workbook = directIndex >= 0 ? [...contextSheets] : [...contextSheets, sheet]
  const targetIndex = directIndex >= 0 ? directIndex : workbook.length - 1
  const result = recalculateXlsxFormulaModels(workbook, createHooks(workbook))
  return result.sheets[targetIndex] ?? sheet
}

/** 一次性重算整个工作簿，共享公式求值缓存并支持工作表之间互相引用。 */
export function recalculateSpreadsheetWorkbook(
  sheets: readonly SpreadsheetSheetModel[],
): SpreadsheetSheetModel[] {
  const workbook = [...sheets]
  return recalculateXlsxFormulaModels(workbook, createHooks(workbook)).sheets
}
