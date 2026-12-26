// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, expect, it } from 'vitest'
import {
  addBitableField,
  addBitableRecord,
  addBitableTable,
  addBitableView,
  bitableTableToCsv,
  BitableFormatError,
  bitableRecordTitle,
  bitableToPlainText,
  createBitableDoc,
  duplicateBitableView,
  filterBitableRecords,
  groupBitableRecords,
  importBitableCsv,
  moveBitableView,
  parseBitable,
  queryBitableRecords,
  removeBitableField,
  removeBitableRecord,
  removeBitableTable,
  removeBitableView,
  serializeBitable,
  sortBitableRecords,
  summarizeBitableRecords,
  updateBitableCell,
  updateBitableField,
  updateBitableView,
  type BitableFilterOperator,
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

  it('多视图配置可往返序列化，旧文件缺省自动补默认表格视图', () => {
    let doc = createBitableDoc('视图测试')
    const tableId = doc.tables[0]!.id
    const statusField = doc.tables[0]!.fields[1]!
    expect(doc.tables[0]?.views).toHaveLength(1)
    expect(doc.tables[0]?.views[0]?.type).toBe('grid')

    doc = addBitableView(doc, tableId, 'kanban')
    const kanban = doc.tables[0]!.views.at(-1)!
    expect(kanban.type).toBe('kanban')
    expect(kanban.groupBy).toBe(statusField.id)
    doc = updateBitableView(doc, tableId, kanban.id, {
      name: '状态看板',
      sort: { fieldId: statusField.id, direction: 'desc' },
    })
    const parsed = parseBitable(serializeBitable(doc))
    expect(parsed.tables[0]?.views).toHaveLength(2)
    expect(parsed.tables[0]?.views[1]?.name).toBe('状态看板')
    expect(parsed.tables[0]?.views[1]?.sort).toEqual({
      fieldId: statusField.id,
      direction: 'desc',
    })

    // 旧版 .ibase 没有 views 字段，解析时自动回退默认视图
    const legacy = JSON.parse(serializeBitable(doc)) as {
      tables: Array<Record<string, unknown>>
    }
    delete legacy.tables[0]!.views
    const parsedLegacy = parseBitable(JSON.stringify(legacy))
    expect(parsedLegacy.tables[0]?.views).toEqual([expect.objectContaining({ type: 'grid' })])

    doc = removeBitableView(doc, tableId, kanban.id)
    expect(doc.tables[0]?.views).toHaveLength(1)
    doc = removeBitableView(doc, tableId, doc.tables[0]!.views[0]!.id)
    expect(doc.tables[0]?.views).toHaveLength(1)
  })

  it('支持关键词筛选、字段筛选、排序、看板分组与记录摘要', () => {
    let doc = createBitableDoc('任务统计')
    const tableId = doc.tables[0]!.id
    const titleField = doc.tables[0]!.fields[0]!
    const statusField = doc.tables[0]!.fields[1]!
    const doneField = doc.tables[0]!.fields[4]!
    doc = addBitableField(doc, tableId, '工时', 'number')
    const hoursField = doc.tables[0]!.fields.find((field) => field.name === '工时')!

    const addRecord = (title: string, status: string, hours: number, done: boolean): string => {
      doc = addBitableRecord(doc, tableId)
      const recordId = doc.tables[0]!.records.at(-1)!.id
      doc = updateBitableCell(doc, tableId, recordId, titleField.id, title)
      doc = updateBitableCell(doc, tableId, recordId, statusField.id, status)
      doc = updateBitableCell(doc, tableId, recordId, hoursField.id, String(hours))
      doc = updateBitableCell(doc, tableId, recordId, doneField.id, done)
      return recordId
    }
    addRecord('Alpha 方案', '待开始', 2, true)
    addRecord('Beta 方案', '已完成', 3, false)
    addRecord('Gamma 方案', '进行中', 5, true)
    addRecord('无状态事项', '', 0, false)
    const table = doc.tables[0]!

    expect(filterBitableRecords(table, { query: 'beta' }).map((r) => r.id)).toHaveLength(1)
    expect(filterBitableRecords(table, { fieldId: statusField.id, value: '完成' })).toHaveLength(1)
    expect(
      sortBitableRecords(table, table.records, {
        fieldId: hoursField.id,
        direction: 'desc',
      }).map((record) => bitableRecordTitle(table, record)),
    ).toEqual(['Gamma 方案', 'Beta 方案', 'Alpha 方案', '无状态事项'])

    const filteredView = updateBitableView(doc, tableId, table.views[0]!.id, {
      filterFieldId: titleField.id,
      filterValue: '方案',
      sort: { fieldId: hoursField.id, direction: 'asc' },
    }).tables[0]!.views[0]!
    expect(
      queryBitableRecords(table, filteredView).map((r) => bitableRecordTitle(table, r)),
    ).toEqual(['Alpha 方案', 'Beta 方案', 'Gamma 方案'])
    expect(queryBitableRecords(table, table.views[0], 'gamma')).toHaveLength(1)

    const groups = groupBitableRecords(table, table.records, statusField.id)
    expect(groups.map((group) => group.key)).toEqual(['待开始', '进行中', '已完成', ''])
    expect(groups.map((group) => group.records.length)).toEqual([1, 1, 1, 1])

    const summary = summarizeBitableRecords(table, table.records)
    expect(summary.total).toBe(4)
    expect(summary.checked).toBe(2)
    expect(summary.numbers[0]).toEqual({ fieldId: hoursField.id, name: '工时', sum: 10 })
  })

  it('字段筛选支持不包含、等于、不等于、为空与不为空，并可往返序列化', () => {
    let doc = createBitableDoc('筛选测试')
    const tableId = doc.tables[0]!.id
    const titleField = doc.tables[0]!.fields[0]!
    const statusField = doc.tables[0]!.fields[1]!

    const add = (title: string, status: string): void => {
      doc = addBitableRecord(doc, tableId)
      const record = doc.tables[0]!.records.at(-1)!
      doc = updateBitableCell(doc, tableId, record.id, titleField.id, title)
      doc = updateBitableCell(doc, tableId, record.id, statusField.id, status)
    }
    add('已完成任务', '已完成')
    add('已完成文档', '待开始')
    add('待处理事项', '')

    const table = doc.tables[0]!
    const filterTitles = (
      fieldId: string,
      operator: BitableFilterOperator | undefined,
      value = '',
    ): string[] =>
      filterBitableRecords(table, { fieldId, operator, value }).map((record) =>
        bitableRecordTitle(table, record),
      )

    expect(filterTitles(titleField.id, 'contains', '完成')).toEqual(['已完成任务', '已完成文档'])
    expect(filterTitles(titleField.id, 'not_contains', '完成')).toEqual(['待处理事项'])
    expect(filterTitles(statusField.id, 'equals', '待开始')).toEqual(['已完成文档'])
    expect(filterTitles(statusField.id, 'not_equals', '待开始')).toEqual([
      '已完成任务',
      '待处理事项',
    ])
    expect(filterTitles(statusField.id, 'is_empty')).toEqual(['待处理事项'])
    expect(filterTitles(statusField.id, 'is_not_empty')).toEqual(['已完成任务', '已完成文档'])

    doc = updateBitableView(doc, tableId, table.views[0]!.id, {
      filterFieldId: statusField.id,
      filterOp: 'not_equals',
      filterValue: '待开始',
    })
    const view = doc.tables[0]!.views[0]!
    expect(view.filterOp).toBe('not_equals')
    expect(
      queryBitableRecords(table, view).map((record) => bitableRecordTitle(table, record)),
    ).toEqual(['已完成任务', '待处理事项'])
    const roundtrip = parseBitable(serializeBitable(doc)).tables[0]!.views[0]!
    expect(roundtrip.filterOp).toBe('not_equals')
    expect(roundtrip.filterValue).toBe('待开始')

    // 清空筛选字段时一并清掉运算符与值；默认运算符不落盘
    const cleared = updateBitableView(doc, tableId, table.views[0]!.id, {
      filterFieldId: null,
    }).tables[0]!.views[0]!
    expect(cleared.filterFieldId).toBeUndefined()
    expect(cleared.filterOp).toBeUndefined()
    expect(cleared.filterValue).toBeUndefined()
    const defaultOp = updateBitableView(doc, tableId, table.views[0]!.id, {
      filterOp: 'contains',
    })
    expect(serializeBitable(defaultOp)).not.toContain('filterOp')
    expect(parseBitable(serializeBitable(defaultOp)).tables[0]!.views[0]!.filterOp).toBeUndefined()
  })

  it('支持复制视图与上下移动视图，复制保留配置并自动重名避让', () => {
    let doc = createBitableDoc('视图管理')
    const tableId = doc.tables[0]!.id
    const statusField = doc.tables[0]!.fields[1]!
    const originalView = doc.tables[0]!.views[0]!
    doc = updateBitableView(doc, tableId, originalView.id, {
      name: '全部任务',
      filterFieldId: statusField.id,
      filterOp: 'not_equals',
      filterValue: '已完成',
      sort: { fieldId: statusField.id, direction: 'desc' },
    })
    doc = duplicateBitableView(doc, tableId, originalView.id)
    let views = doc.tables[0]!.views
    expect(views).toHaveLength(2)
    expect(views[0]!.name).toBe('全部任务')
    expect(views[1]!.name).toBe('全部任务 副本')
    expect(views[1]!.id).not.toBe(originalView.id)
    expect(views[1]!.filterFieldId).toBe(statusField.id)
    expect(views[1]!.filterOp).toBe('not_equals')
    expect(views[1]!.filterValue).toBe('已完成')
    expect(views[1]!.sort).toEqual({ fieldId: statusField.id, direction: 'desc' })

    doc = duplicateBitableView(doc, tableId, originalView.id)
    views = doc.tables[0]!.views
    expect(views.map((view) => view.name)).toEqual(['全部任务', '全部任务 副本 2', '全部任务 副本'])

    doc = moveBitableView(doc, tableId, originalView.id, 'down')
    expect(doc.tables[0]!.views.map((view) => view.name)[0]).toBe('全部任务 副本 2')
    doc = moveBitableView(doc, tableId, originalView.id, 'up')
    expect(doc.tables[0]!.views.map((view) => view.name)[0]).toBe('全部任务')
    const unchanged = moveBitableView(doc, tableId, originalView.id, 'up')
    expect(unchanged).toEqual(doc)
    expect(moveBitableView(doc, tableId, 'missing', 'down').tables[0]!.views).toHaveLength(3)
  })

  it('CSV 导出与导入可往返，导入自动补字段、选项与勾选值并拒绝非法输入', () => {
    let doc = createBitableDoc('数据交换')
    const tableId = doc.tables[0]!.id
    const fields = doc.tables[0]!.fields
    doc = addBitableRecord(doc, tableId)
    const recordId = doc.tables[0]!.records[0]!.id
    doc = updateBitableCell(doc, tableId, recordId, fields[0]!.id, '含逗号,和"引号"')
    doc = updateBitableCell(doc, tableId, recordId, fields[1]!.id, '进行中')
    doc = updateBitableCell(doc, tableId, recordId, fields[4]!.id, true)
    doc = addBitableField(doc, tableId, '工时', 'number')
    const hoursField = doc.tables[0]!.fields.find((field) => field.name === '工时')!
    doc = updateBitableCell(doc, tableId, recordId, hoursField.id, '3.5')

    const table = doc.tables[0]!
    const csv = bitableTableToCsv(table)
    expect(csv.split('\r\n')[0]).toBe('任务名称,状态,负责人,截止日期,已完成,工时')
    expect(csv).toContain('"含逗号,和""引号"""')

    // 导出文件再导入空表，应还原同样的单元格数据
    let target = createBitableDoc('导入目标')
    const targetTableId = target.tables[0]!.id
    const imported = importBitableCsv(target, targetTableId, `\ufeff${csv}`)
    expect(imported.addedRecords).toBe(1)
    expect(imported.addedFields).toBe(1)
    target = imported.doc
    const importedTable = target.tables[0]!
    const importedRecord = importedTable.records[0]!
    expect(importedRecord.cells[importedTable.fields[0]!.id]).toBe('含逗号,和"引号"')
    expect(importedRecord.cells[importedTable.fields[1]!.id]).toBe('进行中')
    expect(importedRecord.cells[importedTable.fields[4]!.id]).toBe(true)
    expect(
      importedRecord.cells[importedTable.fields.find((field) => field.name === '工时')!.id],
    ).toBe('3.5')

    // 新表头自动建成文本字段；单选新值自动补选项；常见勾选写法可识别
    const extra = importBitableCsv(
      target,
      targetTableId,
      '任务名称,状态,已完成,备注\r\n二次导入,待评审,1,"含 ""引号"""\r\n"再次导入","已完成",否,',
    )
    expect(extra.addedRecords).toBe(2)
    expect(extra.addedFields).toBe(1)
    const extraTable = extra.doc.tables[0]!
    expect(extraTable.fields.at(-1)?.name).toBe('备注')
    expect(extraTable.fields.find((field) => field.name === '状态')?.options).toContain('待评审')
    expect(extraTable.records).toHaveLength(3)
    expect(
      extraTable.records[1]?.cells[extraTable.fields.find((field) => field.name === '已完成')!.id],
    ).toBe(true)
    expect(
      extraTable.records[2]?.cells[extraTable.fields.find((field) => field.name === '已完成')!.id],
    ).toBe(false)
    expect(
      extraTable.records[1]?.cells[extraTable.fields.find((field) => field.name === '备注')!.id],
    ).toBe('含 "引号"')

    expect(() => importBitableCsv(doc, tableId, '')).toThrow(BitableFormatError)
    expect(() => importBitableCsv(doc, 'missing', csv)).toThrow(BitableFormatError)
    expect(() => importBitableCsv(doc, tableId, '   \r\n')).toThrow(BitableFormatError)
  })

  it('多条件筛选支持且/或组合、旧单条件兼容与保存往返', () => {
    let doc = createBitableDoc('多条件筛选')
    const tableId = doc.tables[0]!.id
    const fields = doc.tables[0]!.fields
    const viewId = doc.tables[0]!.views[0]!.id
    doc = addBitableRecord(doc, tableId)
    const secondId = doc.tables[0]!.records[0]!.id
    doc = updateBitableCell(doc, tableId, secondId, fields[0]!.id, '写周报')
    doc = updateBitableCell(doc, tableId, secondId, fields[1]!.id, '进行中')
    doc = addBitableRecord(doc, tableId)
    const thirdId = doc.tables[0]!.records[1]!.id
    doc = updateBitableCell(doc, tableId, thirdId, fields[0]!.id, '周报归档')
    doc = updateBitableCell(doc, tableId, thirdId, fields[1]!.id, '已完成')

    const conditions = [
      { fieldId: fields[1]!.id, operator: 'equals' as BitableFilterOperator, value: '进行中' },
      { fieldId: fields[0]!.id, operator: 'contains' as BitableFilterOperator, value: '周报' },
    ]
    doc = updateBitableView(doc, tableId, viewId, { filters: conditions, filterLogic: 'or' })
    let table = doc.tables[0]!
    let view = table.views[0]!
    expect(view.filters).toEqual(conditions)
    expect(view.filterLogic).toBe('or')
    expect(view.filterFieldId).toBeUndefined()
    expect(queryBitableRecords(table, view)).toHaveLength(2)

    doc = updateBitableView(doc, tableId, viewId, { filters: conditions, filterLogic: 'and' })
    table = doc.tables[0]!
    view = table.views[0]!
    expect(view.filterLogic).toBeUndefined()
    expect(queryBitableRecords(table, view)).toHaveLength(1)

    // 保存后重新解析，多条件与且/或逻辑保持
    const roundtrip = parseBitable(serializeBitable(doc))
    const roundtripView = roundtrip.tables[0]!.views[0]!
    expect(roundtripView.filters).toHaveLength(2)
    expect(queryBitableRecords(roundtrip.tables[0]!, roundtripView)).toHaveLength(1)

    // 多条件含空值操作符
    const emptyCheck = filterBitableRecords(roundtrip.tables[0]!, {
      conditions: [{ fieldId: fields[3]!.id, operator: 'is_empty' }],
    })
    expect(emptyCheck).toHaveLength(2)

    // 单条件回落到旧格式，保持旧 .ibase 与既有测试兼容
    doc = updateBitableView(doc, tableId, viewId, {
      filters: null,
      filterFieldId: fields[1]!.id,
      filterOp: 'equals',
      filterValue: '已完成',
    })
    view = doc.tables[0]!.views[0]!
    expect(view.filters).toBeUndefined()
    expect(view.filterFieldId).toBe(fields[1]!.id)
    expect(queryBitableRecords(doc.tables[0]!, view)).toHaveLength(1)
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
