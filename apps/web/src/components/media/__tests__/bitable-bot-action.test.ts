// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, expect, it } from 'vitest'
import {
  addBitableAutomation,
  addBitableRecord,
  createBitableDoc,
  parseBitable,
  serializeBitable,
  updateBitableAutomation,
  updateBitableCell,
} from '../bitable-model'

describe('多维表格机器人通知动作', () => {
  it('自动化规则可配置机器人通知动作：触发后写入执行记录且不改写字段，可序列化往返', () => {
    let doc = createBitableDoc('机器人测试')
    const table = doc.tables[0]!
    const fieldId = table.fields[0]!.id
    doc = addBitableRecord(doc, table.id)
    const recordId = doc.tables[0]!.records[0]!.id

    doc = addBitableAutomation(doc, table.id)
    const ruleId = doc.tables[0]!.automations![0]!.id
    doc = updateBitableAutomation(doc, table.id, ruleId, {
      triggerConditions: [{ fieldId, operator: 'is_not_empty' }],
      actions: [{ kind: 'bot', fieldId: '', value: '', message: '有新的负责人' }],
    })
    const rule = doc.tables[0]!.automations![0]!
    expect(rule.actions?.[0]?.kind).toBe('bot')
    expect(rule.actions?.[0]?.message).toBe('有新的负责人')

    const before = doc.tables[0]!.records[0]!.cells[fieldId]
    doc = updateBitableCell(doc, table.id, recordId, fieldId, '张三')
    const logs = doc.tables[0]!.automationLogs ?? []
    expect(logs.length).toBe(1)
    expect(logs[0]?.botMessage).toBe('有新的负责人')
    // 机器人动作不改字段，只有用户写入本身生效
    expect(before).not.toBe('张三')
    expect(doc.tables[0]!.records[0]!.cells[fieldId]).toBe('张三')

    const roundTrip = parseBitable(serializeBitable(doc))
    expect(roundTrip.tables[0]!.automations![0]!.actions?.[0]?.kind).toBe('bot')
    expect(roundTrip.tables[0]!.automationLogs?.[0]?.botMessage).toBe('有新的负责人')
  })
})
