// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, expect, it } from 'vitest'
import {
  addBitableRecord,
  createBitableDoc,
  isBitableAddRecordBlocked,
  isBitableExportBlocked,
  isBitableFieldReadOnly,
  isBitableRecordCopyBlocked,
  isBitableRecordDeleteBlocked,
  isBitableShareBlocked,
  parseBitable,
  serializeBitable,
  setBitableAdvancedPermissionEnabled,
  setBitableBlockAddRecord,
  setBitableBlockExport,
  setBitableBlockRecordCopy,
  setBitableBlockRecordDelete,
  setBitableBlockShare,
  setBitableFieldReadOnly,
  updateBitableCell,
} from '../bitable-model'

describe('多维表格高级权限（字段只读）', () => {
  it('启用后只读字段不可写入、关闭后可编辑，且可序列化往返', () => {
    let doc = createBitableDoc('权限测试')
    const table = doc.tables[0]!
    const fieldId = table.fields[0]!.id
    doc = addBitableRecord(doc, table.id)
    const recordId = doc.tables[0]!.records[0]!.id

    doc = setBitableFieldReadOnly(doc, fieldId, true)
    // 未启用总开关时只读配置不生效
    expect(isBitableFieldReadOnly(doc, fieldId)).toBe(false)

    doc = setBitableAdvancedPermissionEnabled(doc, true)
    expect(isBitableFieldReadOnly(doc, fieldId)).toBe(true)

    const blocked = updateBitableCell(doc, table.id, recordId, fieldId, '尝试写入')
    expect(blocked.tables[0]!.records[0]!.cells[fieldId]).toBe(
      doc.tables[0]!.records[0]!.cells[fieldId],
    )

    const roundTrip = parseBitable(serializeBitable(doc))
    expect(roundTrip.permissions?.enabled).toBe(true)
    expect(roundTrip.permissions?.readOnlyFieldIds).toContain(fieldId)

    const editableDoc = setBitableAdvancedPermissionEnabled(doc, false)
    const allowed = updateBitableCell(editableDoc, table.id, recordId, fieldId, '允许写入')
    expect(allowed.tables[0]!.records[0]!.cells[fieldId]).toBe('允许写入')
  })

  it('禁止导出仅在启用高级权限后生效，并可序列化往返', () => {
    let doc = createBitableDoc('禁止导出测试')
    doc = setBitableBlockExport(doc, true)
    expect(isBitableExportBlocked(doc)).toBe(false)

    doc = setBitableAdvancedPermissionEnabled(doc, true)
    expect(isBitableExportBlocked(doc)).toBe(true)

    const roundTrip = parseBitable(serializeBitable(doc))
    expect(roundTrip.permissions?.blockExport).toBe(true)

    const cleared = setBitableBlockExport(roundTrip, false)
    expect(cleared.permissions?.blockExport).toBeUndefined()
    expect(isBitableExportBlocked(cleared)).toBe(false)
  })

  it('禁止复制记录仅在启用高级权限后生效，并可序列化往返', () => {
    let doc = createBitableDoc('禁止复制测试')
    doc = setBitableBlockRecordCopy(doc, true)
    expect(isBitableRecordCopyBlocked(doc)).toBe(false)

    doc = setBitableAdvancedPermissionEnabled(doc, true)
    expect(isBitableRecordCopyBlocked(doc)).toBe(true)

    const roundTrip = parseBitable(serializeBitable(doc))
    expect(roundTrip.permissions?.blockRecordCopy).toBe(true)

    const cleared = setBitableBlockRecordCopy(roundTrip, false)
    expect(cleared.permissions?.blockRecordCopy).toBeUndefined()
    expect(isBitableRecordCopyBlocked(cleared)).toBe(false)
  })

  it('禁止删除记录仅在启用高级权限后生效，并可序列化往返', () => {
    let doc = createBitableDoc('禁止删除测试')
    doc = setBitableBlockRecordDelete(doc, true)
    expect(isBitableRecordDeleteBlocked(doc)).toBe(false)

    doc = setBitableAdvancedPermissionEnabled(doc, true)
    expect(isBitableRecordDeleteBlocked(doc)).toBe(true)

    const roundTrip = parseBitable(serializeBitable(doc))
    expect(roundTrip.permissions?.blockRecordDelete).toBe(true)

    const cleared = setBitableBlockRecordDelete(roundTrip, false)
    expect(cleared.permissions?.blockRecordDelete).toBeUndefined()
    expect(isBitableRecordDeleteBlocked(cleared)).toBe(false)
  })

  it('禁止新增记录仅在启用高级权限后生效，并可序列化往返', () => {
    let doc = createBitableDoc('禁止新增测试')
    doc = setBitableBlockAddRecord(doc, true)
    expect(isBitableAddRecordBlocked(doc)).toBe(false)

    doc = setBitableAdvancedPermissionEnabled(doc, true)
    expect(isBitableAddRecordBlocked(doc)).toBe(true)

    const roundTrip = parseBitable(serializeBitable(doc))
    expect(roundTrip.permissions?.blockAddRecord).toBe(true)

    const cleared = setBitableBlockAddRecord(roundTrip, false)
    expect(cleared.permissions?.blockAddRecord).toBeUndefined()
    expect(isBitableAddRecordBlocked(cleared)).toBe(false)
  })

  it('禁止分享链接仅在启用高级权限后生效，并可序列化往返', () => {
    let doc = createBitableDoc('禁止分享测试')
    doc = setBitableBlockShare(doc, true)
    expect(isBitableShareBlocked(doc)).toBe(false)

    doc = setBitableAdvancedPermissionEnabled(doc, true)
    expect(isBitableShareBlocked(doc)).toBe(true)

    const roundTrip = parseBitable(serializeBitable(doc))
    expect(roundTrip.permissions?.blockShare).toBe(true)

    const cleared = setBitableBlockShare(roundTrip, false)
    expect(cleared.permissions?.blockShare).toBeUndefined()
    expect(isBitableShareBlocked(cleared)).toBe(false)
  })
})