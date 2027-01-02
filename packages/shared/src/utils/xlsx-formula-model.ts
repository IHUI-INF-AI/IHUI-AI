// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { evaluateXlsxFormula, type XlsxComputedValue } from './xlsx-revision'

export type { XlsxComputedValue }

/**
 * 表格编辑模型的公式重算引擎（共享单一实现，2027-01-02）。
 *
 * 网页端表格编辑面板载入/编辑后的整簿重算与保存重算共用同一套 `evaluateXlsxFormula` 求值内核；
 * 本文件只负责“编辑模型（行窗口 + 原始输入）”到求值上下文的适配：静态值解析、依赖缓存、
 * 循环引用检测、跨工作表引用与行列偏移，不包含第二套公式解析或求值实现。
 */
export interface XlsxFormulaModelSheet {
  readonly id: string
  readonly name: string
  readonly originalName?: string
  readonly startRow: number
  readonly startCol: number
  readonly rows: readonly (readonly string[])[]
  readonly raws: readonly (readonly string[])[]
}

export interface XlsxFormulaModelRecalcHooks {
  /** 非公式单元格按原值得到显示文本（应用层按自身数字格式规则渲染）。 */
  readonly formatStatic: (raw: string, sheetIndex: number, rowIndex: number, colIndex: number) => string
  /** 公式求值结果转为显示文本；value 为 '#NAME?' 时表示函数未识别，调用方可回退到已有缓存显示。 */
  readonly formatComputed: (
    value: XlsxComputedValue,
    sheetIndex: number,
    rowIndex: number,
    colIndex: number,
    raw: string,
  ) => string
}

export interface XlsxFormulaModelRecalcResult<T extends XlsxFormulaModelSheet> {
  readonly sheets: T[]
  readonly formulaCells: number
  readonly errors: readonly { readonly sheet: string; readonly ref: string; readonly error: string }[]
}

/** 公式数值显示口径：整数原样输出，非整数按 12 位有效数字归一（与旧网页端显示保持一致）。 */
export function formatXlsxFormulaNumber(value: number): string {
  if (!Number.isFinite(value)) return String(value)
  return Number.isInteger(value) ? String(value) : String(Number(value.toPrecision(12)))
}

export function isXlsxFormulaErrorValue(value: XlsxComputedValue): value is string {
  return typeof value === 'string' && /^#(?:DIV\/0!|VALUE!|REF!|NAME\?|N\/A|NUM!|NULL!|CIRC!|SPILL!|CALC!|ERROR!)/.test(value)
}

function staticFormulaValueFromRaw(raw: string): XlsxComputedValue {
  const trimmed = raw.trim()
  if (!trimmed) return null
  if (trimmed.startsWith("'")) return trimmed.slice(1)
  if (/^(true|false)$/i.test(trimmed)) return trimmed.toLowerCase() === 'true'
  const numeric = Number(trimmed)
  if (Number.isFinite(numeric)) return numeric
  return trimmed
}

function columnIndexFromLetters(letters: string): number {
  let col = 0
  for (const char of letters.toUpperCase()) col = col * 26 + (char.charCodeAt(0) - 64)
  return col - 1
}

function parseFormulaRef(ref: string): { row: number; col: number } | null {
  const match = /^\$?([A-Za-z]{1,3})\$?([1-9]\d*)$/.exec(ref.trim())
  if (!match) return null
  return { row: Number(match[2]) - 1, col: columnIndexFromLetters(match[1]!) }
}

export function recalculateXlsxFormulaModels<T extends XlsxFormulaModelSheet>(
  input: readonly T[],
  hooks: XlsxFormulaModelRecalcHooks,
): XlsxFormulaModelRecalcResult<T> {
  const memo = new Map<string, XlsxComputedValue>()
  const visiting = new Set<string>()
  const errors: { sheet: string; ref: string; error: string }[] = []
  let formulaCells = 0
  const resolveSheet = (name: string): { sheet: T; index: number } | undefined => {
    const lower = name.toLowerCase()
    for (let index = 0; index < input.length; index += 1) {
      const sheet = input[index]!
      if (sheet.name.toLowerCase() === lower || sheet.originalName?.toLowerCase() === lower) return { sheet, index }
    }
    return undefined
  }
  const evalInSheet = (sheetIndex: number, rowIndex: number, colIndex: number): XlsxComputedValue => {
    const sheet = input[sheetIndex]!
    const key = `${sheet.id}:${rowIndex}:${colIndex}`
    if (memo.has(key)) return memo.get(key) ?? null
    if (visiting.has(key)) return '#CIRC!'
    const raw = sheet.raws[rowIndex]?.[colIndex] ?? ''
    const trimmed = raw.trim()
    if (!trimmed.startsWith('=')) {
      const value = staticFormulaValueFromRaw(raw)
      memo.set(key, value)
      return value
    }
    visiting.add(key)
    formulaCells += 1
    const value = evaluateXlsxFormula(trimmed.slice(1), {
      defaultSheet: sheet.name,
      getCell: (targetSheet, ref) => {
        const target = targetSheet === undefined ? { sheet, index: sheetIndex } : resolveSheet(targetSheet)
        if (!target) return '#REF!'
        const pos = parseFormulaRef(ref)
        if (!pos) return '#REF!'
        const r = pos.row - target.sheet.startRow
        const c = pos.col - target.sheet.startCol
        if (r < 0 || r >= target.sheet.raws.length || c < 0) return null
        if (c >= (target.sheet.raws[r]?.length ?? 0)) return null
        return evalInSheet(target.index, r, c)
      },
    })
    visiting.delete(key)
    memo.set(key, value)
    if (isXlsxFormulaErrorValue(value)) errors.push({ sheet: sheet.name, ref: `${String.fromCharCode(65 + colIndex)}${sheet.startRow + rowIndex + 1}`, error: value })
    return value
  }
  const sheets = input.map((sheet, sheetIndex) => {
    const rows = sheet.raws.map((rawRow, rowIndex) =>
      rawRow.map((raw, colIndex) => {
        const trimmed = raw.trim()
        if (!trimmed.startsWith('=')) return hooks.formatStatic(raw, sheetIndex, rowIndex, colIndex)
        const value = evalInSheet(sheetIndex, rowIndex, colIndex)
        return hooks.formatComputed(value, sheetIndex, rowIndex, colIndex, raw)
      }),
    )
    const rowsUnchanged =
      rows.length === sheet.rows.length &&
      rows.every(
        (row, rowIndex) =>
          row.length === sheet.rows[rowIndex]?.length &&
          row.every((value, colIndex) => value === sheet.rows[rowIndex]?.[colIndex]),
      )
    if (rowsUnchanged) return sheet
    return { ...sheet, rows } as T
  })
  return { sheets, formulaCells, errors }
}
