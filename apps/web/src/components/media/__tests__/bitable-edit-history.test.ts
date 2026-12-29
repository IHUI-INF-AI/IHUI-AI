// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, expect, it } from 'vitest'
import {
  BITABLE_EDIT_HISTORY_MAX,
  addBitableRecord,
  clearBitableEditHistory,
  createBitableDoc,
  listBitableEditHistory,
  parseBitable,
  serializeBitable,
  updateBitableCell,
} from '../bitable-model'

describe('多维表格编辑历史', () => {
  it('单元格变更记录字段名与新旧值，可清空并序列化往返', () => {
    let doc = createBitableDoc('历史测试')
    const table = doc.tables[0]!
    const field = table.fields[0]!
    doc = addBitableRecord(doc, table.id)
    const recordId = doc.tables[0]!.records[0]!.id
    expect(listBitableEditHistory(doc)).toHaveLength(0)

    const at = new Date('2026-12-29T12:00:00.000Z')
    doc = updateBitableCell(doc, table.id, recordId, field.id, '第一版', at)
    expect(listBitableEditHistory(doc)).toHaveLength(1)
    const first = doc.editHistory![0]!
    expect(first.fieldName).toBe(field.name)
    expect(first.before).toBe('')
    expect(first.after).toBe('第一版')
    expect(first.at).toBe(at.toISOString())

    // 相同值不产生新历史
    doc = updateBitableCell(doc, table.id, recordId, field.id, '第一版', at)
    expect(listBitableEditHistory(doc)).toHaveLength(1)

    doc = updateBitableCell(doc, table.id, recordId, field.id, '第二版', at)
    expect(listBitableEditHistory(doc, { tableId: table.id, recordId })).toHaveLength(2)
    expect(doc.editHistory![0]!.before).toBe('第一版')
    expect(doc.editHistory![0]!.after).toBe('第二版')

    const roundTrip = parseBitable(serializeBitable(doc))
    expect(roundTrip.editHistory).toHaveLength(2)
    expect(roundTrip.editHistory![0]!.after).toBe('第二版')

    const cleared = clearBitableEditHistory(roundTrip)
    expect(cleared.editHistory).toBeUndefined()
    expect(clearBitableEditHistory(cleared)).toBe(cleared)
  })

  it('超过上限时丢弃最旧记录', () => {
    let doc = createBitableDoc('历史上限')
    const table = doc.tables[0]!
    const field = table.fields[0]!
    doc = addBitableRecord(doc, table.id)
    const recordId = doc.tables[0]!.records[0]!.id
    for (let i = 0; i < BITABLE_EDIT_HISTORY_MAX + 5; i += 1) {
      doc = updateBitableCell(doc, table.id, recordId, field.id, `值${i}`)
    }
    expect(doc.editHistory).toHaveLength(BITABLE_EDIT_HISTORY_MAX)
    expect(doc.editHistory![0]!.after).toBe(`值${BITABLE_EDIT_HISTORY_MAX + 4}`)
    expect(doc.editHistory![BITABLE_EDIT_HISTORY_MAX - 1]!.after).toBe('值5')
  })
})
