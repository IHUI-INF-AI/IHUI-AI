// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, expect, it } from 'vitest'
import {
  addBitableField,
  addBitableRecord,
  addBitableTable,
  BitableFormatError,
  bitableToPlainText,
  createBitableDoc,
  parseBitable,
  removeBitableField,
  removeBitableRecord,
  removeBitableTable,
  serializeBitable,
  updateBitableCell,
  updateBitableField,
} from '../bitable-model'

describe('bitable-model 多维表格文件模型', () => {
  it('默认模板包含任务清单与五种字段类型，可完整往返序列化', () => {
    const doc = createBitableDoc('项目任务看板')
    expect(doc.version).toBe(1)
    expect(doc.tables[0]?.fields.map((field) => field.type)).toEqual([
      'text',
      'single_select',
      'text',
      'date',
      'checkbox',
    ])
    const parsed = parseBitable(serializeBitable(doc))
    expect(parsed.name).toBe('项目任务看板')
    expect(parsed.tables[0]?.name).toBe('任务清单')
    expect(parsed.tables[0]?.records).toEqual([])
  })

  it('支持数据表、字段、记录的增删改和类型转换', () => {
    let doc = createBitableDoc('测试表格')
    const tableId = doc.tables[0]!.id
    const fields = doc.tables[0]!.fields
    const titleField = fields[0]!
    const statusField = fields[1]!
    const doneField = fields[4]!

    doc = addBitableRecord(doc, tableId)
    const recordId = doc.tables[0]!.records[0]!.id
    doc = updateBitableCell(doc, tableId, recordId, titleField.id, '完成对标分析')
    doc = updateBitableCell(doc, tableId, recordId, statusField.id, '进行中')
    doc = updateBitableCell(doc, tableId, recordId, doneField.id, true)
    doc = addBitableField(doc, tableId, '优先级', 'single_select', ['高', '中', '低'])
    const priorityField = doc.tables[0]!.fields.find((field) => field.name === '优先级')!
    doc = updateBitableCell(doc, tableId, recordId, priorityField.id, '高')
    expect(priorityField.options).toEqual(['高', '中', '低'])

    let table = doc.tables[0]!
    expect(table.records[0]?.cells[titleField.id]).toBe('完成对标分析')
    expect(table.records[0]?.cells[doneField.id]).toBe(true)

    // 复选框改成文本后布尔值转成可读文本
    doc = updateBitableField(doc, tableId, doneField.id, { type: 'text' })
    table = doc.tables[0]!
    expect(table.records[0]?.cells[doneField.id]).toBe('是')

    // 删除字段会同时清理记录里的单元格
    doc = removeBitableField(doc, tableId, priorityField.id)
    table = doc.tables[0]!
    expect(table.fields.some((field) => field.id === priorityField.id)).toBe(false)
    expect(table.records[0]?.cells[priorityField.id]).toBeUndefined()

    doc = removeBitableRecord(doc, tableId, recordId)
    expect(doc.tables[0]?.records).toEqual([])

    doc = addBitableTable(doc, '第二个表')
    expect(doc.tables).toHaveLength(2)
    doc = removeBitableTable(doc, doc.tables[0]!.id)
    expect(doc.tables).toHaveLength(1)
    doc = removeBitableTable(doc, doc.tables[0]!.id)
    expect(doc.tables).toHaveLength(1)
  })

  it('解析非法文件给出明确错误，并压成供 AI 阅读的文本', () => {
    expect(() => parseBitable('not-json')).toThrow(BitableFormatError)
    expect(() => parseBitable('{"version":2,"tables":[]}')).toThrow(BitableFormatError)
    expect(() => parseBitable('{"version":1,"tables":[]}')).toThrow(BitableFormatError)
    expect(() =>
      parseBitable(
        '{"version":1,"name":"x","tables":[{"id":"t","name":"表","fields":[{"id":"f","name":"字段","type":"unknown"}],"records":[]}]}',
      ),
    ).toThrow(BitableFormatError)

    let doc = createBitableDoc('人员表')
    const tableId = doc.tables[0]!.id
    const fields = doc.tables[0]!.fields
    doc = addBitableRecord(doc, tableId)
    const recordId = doc.tables[0]!.records[0]!.id
    doc = updateBitableCell(doc, tableId, recordId, fields[0]!.id, '张三')
    doc = updateBitableCell(doc, tableId, recordId, fields[4]!.id, true)
    const text = bitableToPlainText(doc)
    expect(text).toContain('人员表')
    expect(text).toContain('张三')
    expect(text).toContain('是')
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
