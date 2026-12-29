// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, expect, it } from 'vitest'
import {
  addBitableRecord,
  createBitableDoc,
  updateBitableCell,
  updateBitableView,
} from '@ihui/shared/utils/bitable-model'
import { buildShareViewTable } from '../../lib/share-view-table'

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
})
