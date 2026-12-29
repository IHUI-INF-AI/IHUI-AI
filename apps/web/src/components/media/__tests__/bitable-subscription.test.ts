// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, expect, it } from 'vitest'
import {
  addBitableRecord,
  clearBitableSubscriptionNotices,
  createBitableDoc,
  isBitableRecordSubscribed,
  parseBitable,
  serializeBitable,
  subscribeBitableRecord,
  unsubscribeBitableRecord,
  updateBitableCell,
} from '../bitable-model'

describe('多维表格订阅记录', () => {
  it('订阅后记录字段变更写入订阅提醒，可取消订阅、清空提醒并序列化往返', () => {
    let doc = createBitableDoc('订阅测试')
    const table = doc.tables[0]!
    const fieldId = table.fields[0]!.id
    doc = addBitableRecord(doc, table.id)
    const recordId = doc.tables[0]!.records[0]!.id

    expect(isBitableRecordSubscribed(doc, table.id, recordId)).toBe(false)
    doc = subscribeBitableRecord(doc, table.id, recordId)
    expect(isBitableRecordSubscribed(doc, table.id, recordId)).toBe(true)
    // 重复订阅不重复添加
    expect(subscribeBitableRecord(doc, table.id, recordId)).toBe(doc)

    doc = updateBitableCell(doc, table.id, recordId, fieldId, '新值')
    expect(doc.subscriptionNotices?.length).toBe(1)
    expect(doc.subscriptionNotices?.[0]?.recordId).toBe(recordId)
    expect(doc.subscriptionNotices?.[0]?.fieldId).toBe(fieldId)

    const roundTrip = parseBitable(serializeBitable(doc))
    expect(roundTrip.subscriptions?.length).toBe(1)
    expect(roundTrip.subscriptionNotices?.length).toBe(1)

    const cleared = clearBitableSubscriptionNotices(roundTrip)
    expect(cleared.subscriptionNotices).toBeUndefined()
    expect(isBitableRecordSubscribed(cleared, table.id, recordId)).toBe(true)

    const unsubscribed = unsubscribeBitableRecord(cleared, table.id, recordId)
    expect(isBitableRecordSubscribed(unsubscribed, table.id, recordId)).toBe(false)
    // 取消订阅后变更不再产生提醒
    const after = updateBitableCell(unsubscribed, table.id, recordId, fieldId, '再改')
    expect(after.subscriptionNotices).toBeUndefined()
  })
})
