// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

import { describe, expect, it } from 'vitest'
import {
  buildXlsxPivotRows,
  computeXlsxPivot,
  xlsxPivotFields,
  type XlsxPivotConfig,
} from '../xlsx-pivot'

const rows = [
  ['月份', '产品', '销量'],
  ['一月', 'A', '100'],
  ['一月', 'B', '50'],
  ['二月', 'A', '200'],
  ['二月', 'B', '150'],
  ['三月', 'A', ''],
]

const sumConfig: XlsxPivotConfig = {
  range: 'A1:C6',
  rowField: 0,
  columnField: 1,
  valueField: 2,
  aggregation: 'sum',
}

describe('xlsx-pivot', () => {
  it('读取标题字段并按行、列汇总求和与总计', () => {
    expect(xlsxPivotFields(rows, 'A1:C6')).toEqual(['月份', '产品', '销量'])
    const result = computeXlsxPivot(rows, sumConfig)
    expect(result).toBeTruthy()
    expect(result!.rowLabels).toEqual(['一月', '二月', '三月'])
    expect(result!.columnLabels).toEqual(['A', 'B'])
    expect(result!.values).toEqual([
      [100, 50],
      [200, 150],
      [null, null],
    ])
    expect(result!.rowTotals).toEqual([150, 350, null])
    expect(result!.columnTotals).toEqual([300, 200])
    expect(result!.grandTotal).toBe(500)
    expect(result!.recordCount).toBe(5)
    expect(buildXlsxPivotRows(result!, sumConfig, xlsxPivotFields(rows, 'A1:C6'))).toEqual([
      ['月份', 'A', 'B', '总计'],
      ['一月', '100', '50', '150'],
      ['二月', '200', '150', '350'],
      ['三月', '', '', ''],
      ['总计', '300', '200', '500'],
    ])
  })

  it('支持计数、平均值、最大值与最小值', () => {
    const base = { ...sumConfig, range: 'A1:C5' }
    expect(computeXlsxPivot(rows, { ...base, aggregation: 'average' })!.values).toEqual([
      [100, 50],
      [200, 150],
    ])
    expect(computeXlsxPivot(rows, { ...base, aggregation: 'max' })!.grandTotal).toBe(200)
    expect(computeXlsxPivot(rows, { ...base, aggregation: 'min' })!.grandTotal).toBe(50)
    expect(computeXlsxPivot(rows, { ...base, aggregation: 'count' })!.grandTotal).toBe(4)
  })

  it('不按列拆分时生成单列汇总并保持导出矩阵对齐', () => {
    const config: XlsxPivotConfig = {
      range: 'A1:C5',
      rowField: 0,
      columnField: null,
      valueField: 2,
      aggregation: 'sum',
    }
    const fields = xlsxPivotFields(rows, config.range)
    const result = computeXlsxPivot(rows, config)!
    expect(result.columnLabels).toHaveLength(1)
    expect(result.values).toEqual([[150], [350]])
    expect(result.columnTotals).toEqual([500])
    expect(result.grandTotal).toBe(500)
    expect(buildXlsxPivotRows(result, config, fields)).toEqual([
      ['月份', '销量', '总计'],
      ['一月', '150', '150'],
      ['二月', '350', '350'],
      ['总计', '500', '500'],
    ])
  })

  it('非法区域或字段越界返回空结果', () => {
    expect(computeXlsxPivot(rows, { ...sumConfig, range: 'bad' })).toBeNull()
    expect(computeXlsxPivot(rows, { ...sumConfig, rowField: 9 })).toBeNull()
    expect(computeXlsxPivot(rows, { ...sumConfig, columnField: 9 })).toBeNull()
    expect(computeXlsxPivot(rows, sumConfig)!.recordCount).toBeGreaterThan(0)
  })
})
