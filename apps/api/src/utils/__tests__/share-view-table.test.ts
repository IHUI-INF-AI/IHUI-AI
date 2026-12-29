// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, expect, it } from 'vitest'
import {
  addBitableRecord,
  addBitableView,
  createBitableDoc,
  updateBitableCell,
  updateBitableView,
} from '@ihui/shared/utils/bitable-model'
import { buildShareDashboard, buildShareViewTable } from '../../lib/share-view-table'

describe('视图分享记录表', () => {
  it('按视图筛选记录、跳过隐藏字段并按列输出解析文本', () => {
    let doc = createBitableDoc('视图分享')
    const tableId = doc.tables[0]!.id
    const table0 = doc.tables[0]!
    const nameField = table0.fields[0]!
    const statusField = table0.fields[1]!
    doc = addBitableRecord(doc, tableId)
    doc = addBitableRecord(doc, tableId)
    const [r1, r2] = doc.tables[0]!.records.map((record) => record.id) as [string, string]
    doc = updateBitableCell(doc, tableId, r1, nameField.id, '任务A')
    doc = updateBitableCell(doc, tableId, r1, statusField.id, '进行中')
    doc = updateBitableCell(doc, tableId, r2, nameField.id, '任务B')
    doc = updateBitableCell(doc, tableId, r2, statusField.id, '已完成')

    const viewId = doc.tables[0]!.views[0]!.id
    doc = updateBitableView(doc, tableId, viewId, {
      filterFieldId: statusField.id,
      filterOp: 'equals',
      filterValue: '进行中',
      hiddenFieldIds: [statusField.id],
    })

    const shared = buildShareViewTable(doc, viewId)
    expect(shared).toBeDefined()
    expect(shared!.name).toBe('表格视图')
    expect(shared!.columns).toEqual(['任务名称', '负责人', '截止日期', '已完成'])
    expect(shared!.rows).toHaveLength(1)
    expect(shared!.rows[0]![0]).toBe('任务A')
    expect(buildShareViewTable(doc, 'missing')).toBeUndefined()
  })

  it('仪表盘分享按组件配置输出指标卡/文本块/分组切片摘要', () => {
    let doc = createBitableDoc('仪表盘分享')
    const tableId = doc.tables[0]!.id
    const table0 = doc.tables[0]!
    const statusField = table0.fields[1]!
    doc = addBitableRecord(doc, tableId)
    doc = addBitableRecord(doc, tableId)
    const [r1, r2] = doc.tables[0]!.records.map((record) => record.id) as [string, string]
    doc = updateBitableCell(doc, tableId, r1, statusField.id, '进行中')
    doc = updateBitableCell(doc, tableId, r2, statusField.id, '已完成')

    doc = addBitableView(doc, tableId, 'dashboard')
    const dashboard = doc.tables[0]!.views.at(-1)!
    doc = updateBitableView(doc, tableId, dashboard.id, {
      dashboardWidgets: [
        { id: 'w-kpi', chart: 'kpi', aggregation: 'count' },
        { id: 'w-bar', chart: 'bar', aggregation: 'count', groupBy: statusField.id },
        { id: 'w-text', chart: 'text', aggregation: 'count', text: '本周重点' },
      ],
    })

    const shared = buildShareDashboard(doc, dashboard.id)
    expect(shared).toBeDefined()
    expect(shared!.name).toBe('仪表盘视图')
    expect(shared!.blocks).toHaveLength(3)
    expect(shared!.blocks[0]!.chart).toBe('kpi')
    expect(shared!.blocks[0]!.value).toBe(2)
    expect(shared!.blocks[1]!.slices).toEqual([
      { key: '进行中', value: 1 },
      { key: '已完成', value: 1 },
    ])
    expect(shared!.blocks[2]!.text).toBe('本周重点')
    expect(buildShareViewTable(doc, dashboard.id)).toBeUndefined()
    expect(buildShareDashboard(doc, 'missing')).toBeUndefined()
  })
})
