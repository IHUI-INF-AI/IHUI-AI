// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

import { parseXlsxChartRange } from './xlsx-chart'

export type XlsxPivotAggregation = 'sum' | 'count' | 'average' | 'max' | 'min'

export interface XlsxPivotConfig {
  /** 源数据区域（如 A1:D20），首行必须为字段标题。 */
  readonly range: string
  readonly rowField: number
  /** 列字段；传 null 表示不按列拆分。 */
  readonly columnField: number | null
  readonly valueField: number
  readonly aggregation: XlsxPivotAggregation
}

export interface XlsxPivotResult {
  readonly rowLabels: readonly string[]
  readonly columnLabels: readonly string[]
  readonly values: readonly (readonly (number | null)[])[]
  readonly rowTotals: readonly (number | null)[]
  readonly columnTotals: readonly (number | null)[]
  readonly grandTotal: number | null
  readonly recordCount: number
}

interface Accumulator {
  sum: number
  numericCount: number
  count: number
  min: number
  max: number
}

function emptyAccumulator(): Accumulator {
  return {
    sum: 0,
    numericCount: 0,
    count: 0,
    min: Number.POSITIVE_INFINITY,
    max: Number.NEGATIVE_INFINITY,
  }
}

function parseNumericValue(raw: string): number | null {
  const cleaned = raw
    .trim()
    .replace(/,/g, '')
    .replace(/^[¥￥$€£]\s*/, '')
  if (!cleaned) return null
  const isPercent = cleaned.endsWith('%')
  const numeric = Number(isPercent ? cleaned.slice(0, -1) : cleaned)
  if (!Number.isFinite(numeric)) return null
  return numeric
}

function addToAccumulator(acc: Accumulator, raw: string, aggregation: XlsxPivotAggregation): void {
  if (aggregation === 'count') {
    if (raw.trim() !== '') acc.count += 1
    return
  }
  const numeric = parseNumericValue(raw)
  if (numeric === null) return
  acc.sum += numeric
  acc.numericCount += 1
  acc.min = Math.min(acc.min, numeric)
  acc.max = Math.max(acc.max, numeric)
}

function finalizeAccumulator(acc: Accumulator, aggregation: XlsxPivotAggregation): number | null {
  if (aggregation === 'count') return acc.count
  if (acc.numericCount === 0) return null
  switch (aggregation) {
    case 'sum':
      return acc.sum
    case 'average':
      return acc.sum / acc.numericCount
    case 'max':
      return acc.max
    case 'min':
      return acc.min
    default:
      return null
  }
}

function cellValue(rows: readonly (readonly string[])[], row: number, col: number): string {
  return rows[row]?.[col] ?? ''
}

/** 读取区域首行的字段名；无标题时回落到列字母。 */
export function xlsxPivotFields(rows: readonly (readonly string[])[], range: string): string[] {
  const rect = parseXlsxChartRange(range)
  if (!rect) return []
  const fields: string[] = []
  for (let col = rect.c1; col <= rect.c2; col += 1) {
    const label = cellValue(rows, rect.r1, col).trim()
    fields.push(label || `列 ${String.fromCharCode(65 + col)}`)
  }
  return fields
}

/**
 * 根据数据区域与字段配置计算数据透视汇总。
 * 首行为标题行，其余行作为明细记录；行标签、列标签按首次出现顺序排列。
 */
export function computeXlsxPivot(
  rows: readonly (readonly string[])[],
  config: XlsxPivotConfig,
): XlsxPivotResult | null {
  const rect = parseXlsxChartRange(config.range)
  if (!rect) return null
  const columnCount = rect.c2 - rect.c1 + 1
  const inRange = (field: number | null): field is number =>
    field !== null && Number.isInteger(field) && field >= 0 && field < columnCount
  if (!inRange(config.rowField) || !inRange(config.valueField)) return null
  if (config.columnField !== null && !inRange(config.columnField)) return null

  const rowLabels: string[] = []
  const columnLabels: string[] = []
  const rowIndex = new Map<string, number>()
  const columnIndex = new Map<string, number>()
  const cells: Accumulator[][] = []
  const rowTotals: Accumulator[] = []
  const columnTotals: Accumulator[] = []
  const grandTotal = emptyAccumulator()
  let recordCount = 0

  const ensureRow = (label: string): number => {
    const existing = rowIndex.get(label)
    if (existing !== undefined) return existing
    const index = rowLabels.length
    rowLabels.push(label)
    rowIndex.set(label, index)
    cells.push([])
    rowTotals.push(emptyAccumulator())
    return index
  }
  const ensureColumn = (label: string): number => {
    const existing = columnIndex.get(label)
    if (existing !== undefined) return existing
    const index = columnLabels.length
    columnLabels.push(label)
    columnIndex.set(label, index)
    columnTotals.push(emptyAccumulator())
    return index
  }

  for (let row = rect.r1 + 1; row <= rect.r2; row += 1) {
    const rowLabelRaw = cellValue(rows, row, rect.c1 + config.rowField).trim()
    const valueRaw = cellValue(rows, row, rect.c1 + config.valueField)
    if (!rowLabelRaw && !valueRaw.trim()) continue
    const rowLabel = rowLabelRaw || '（空白）'
    const rowPos = ensureRow(rowLabel)
    let colPos: number
    if (config.columnField === null) {
      if (columnLabels.length === 0) {
        columnLabels.push('')
        columnTotals.push(emptyAccumulator())
      }
      colPos = 0
    } else {
      colPos = ensureColumn(cellValue(rows, row, rect.c1 + config.columnField).trim() || '（空白）')
    }
    const rowCells = cells[rowPos]!
    while (rowCells.length <= colPos) rowCells.push(emptyAccumulator())
    const cellAcc = rowCells[colPos]!
    addToAccumulator(cellAcc, valueRaw, config.aggregation)
    addToAccumulator(rowTotals[rowPos]!, valueRaw, config.aggregation)
    addToAccumulator(columnTotals[colPos]!, valueRaw, config.aggregation)
    addToAccumulator(grandTotal, valueRaw, config.aggregation)
    recordCount += 1
  }

  if (recordCount === 0) {
    return {
      rowLabels: [],
      columnLabels: [],
      values: [],
      rowTotals: [],
      columnTotals: [],
      grandTotal: null,
      recordCount: 0,
    }
  }

  return {
    rowLabels,
    columnLabels,
    values: rowLabels.map((_label, r) =>
      columnLabels.map((_col, c) => {
        const acc = cells[r]?.[c]
        return acc ? finalizeAccumulator(acc, config.aggregation) : null
      }),
    ),
    rowTotals: rowLabels.map((_label, r) => finalizeAccumulator(rowTotals[r]!, config.aggregation)),
    columnTotals: columnLabels.map((_label, c) => {
      const acc = columnTotals[c]
      return acc ? finalizeAccumulator(acc, config.aggregation) : null
    }),
    grandTotal: finalizeAccumulator(grandTotal, config.aggregation),
    recordCount,
  }
}

/** 把汇总结果格式化为可直接写入工作表的文本矩阵。 */
export function buildXlsxPivotRows(
  result: XlsxPivotResult,
  config: XlsxPivotConfig,
  fields: readonly string[],
): string[][] {
  const rowHeader = fields[config.rowField] ?? '行标签'
  const valueHeader = fields[config.valueField] ?? '值'
  const columnHeaders =
    config.columnField === null || result.columnLabels.length === 0
      ? [valueHeader]
      : result.columnLabels.map((label) => `${label}`)
  const format = (value: number | null): string => {
    if (value === null) return ''
    if (Number.isInteger(value)) return String(value)
    return String(Number(value.toFixed(4)))
  }
  const header = [rowHeader, ...columnHeaders, '总计']
  const lines: string[][] = [header]
  for (let r = 0; r < result.rowLabels.length; r += 1) {
    const values = result.values[r] ?? []
    lines.push([
      result.rowLabels[r]!,
      ...values.map((value) => format(value)),
      format(result.rowTotals[r] ?? null),
    ])
  }
  lines.push([
    '总计',
    ...result.columnTotals.map((value) => format(value)),
    format(result.grandTotal),
  ])
  return lines
}
