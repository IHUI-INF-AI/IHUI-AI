// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, expect, it } from 'vitest'
import {
  addBitableAutomation,
  BITABLE_AUTOMATION_MAX_LOGS,
  BITABLE_FIELD_TYPES,
  BITABLE_CONDITIONAL_FORMATS_MAX,
  addBitableField,
  addBitableRecord,
  addBitableTable,
  addBitableView,
  bitableAutomationScheduleInterval,
  bitableConditionalFormatStyles,
  bitableLinkLabel,
  bitableTableToCsv,
  bitableViewSorts,
  bitableResolvedText,
  buildBitableCalendar,
  buildBitableDashboard,
  buildBitableGantt,
  buildBitablePivot,
  createBitableDashboardWidget,
  defaultBitableFormConfig,
  removeBitableAutomation,
  sanitizeBitableConditionalFormats,
  sanitizeBitableFormConfig,
  submitBitableForm,
  BitableFormatError,
  bitableRecordTitle,
  bitableToPlainText,
  createBitableDoc,
  createBitableConditionalFormat,
  duplicateBitableField,
  duplicateBitableRecords,
  duplicateBitableView,
  filterBitableRecords,
  groupBitableRecords,
  importBitableCsv,
  moveBitableFieldOrder,
  moveBitableView,
  orderedBitableFields,
  paginateBitableRecords,
  parseBitable,
  queryBitableRecords,
  removeBitableField,
  removeBitableRecord,
  removeBitableRecords,
  removeBitableTable,
  removeBitableView,
  retryBitableAutomationLog,
  runBitableScheduledAutomations,
  runBitableScheduledRule,
  serializeBitable,
  sortBitableRecords,
  summarizeBitableRecords,
  updateBitableAutomation,
  updateBitableCell,
  updateBitableRecordsCell,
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

  it('多选、附件与公式字段可编辑求值并完整往返，CSV 与筛选兼容', () => {
    let doc = createBitableDoc('高级字段')
    const tableId = doc.tables[0]!.id
    doc = addBitableField(doc, tableId, '标签', 'multi_select', ['紧急', '重要', '常规'])
    doc = addBitableField(doc, tableId, '附件', 'attachment')
    doc = addBitableField(doc, tableId, '数量', 'number')
    doc = addBitableField(doc, tableId, '单价', 'number')
    doc = addBitableField(doc, tableId, '金额', 'formula', [], '{数量} * {单价}')
    doc = addBitableField(
      doc,
      tableId,
      '状态文案',
      'formula',
      [],
      'IF({已完成}, "已完成", "未完成")',
    )
    const table = doc.tables[0]!
    const field = (name: string) => table.fields.find((item) => item.name === name)!
    doc = addBitableRecord(doc, tableId)
    const recordId = doc.tables[0]!.records[0]!.id
    doc = updateBitableCell(doc, tableId, recordId, field('任务名称').id, '采购设备')
    doc = updateBitableCell(doc, tableId, recordId, field('标签').id, ['紧急', '重要'])
    doc = updateBitableCell(
      doc,
      tableId,
      recordId,
      field('附件').id,
      '报价单|https://aizhs.top/quote.pdf',
    )
    doc = updateBitableCell(doc, tableId, recordId, field('数量').id, '3')
    doc = updateBitableCell(doc, tableId, recordId, field('单价').id, '4')
    doc = updateBitableCell(doc, tableId, recordId, field('已完成').id, true)

    let nextTable = doc.tables[0]!
    const record = nextTable.records[0]!
    expect(bitableResolvedText(nextTable, field('金额'), record)).toBe('12')
    expect(bitableResolvedText(nextTable, field('状态文案'), record)).toBe('已完成')
    expect(filterBitableRecords(nextTable, { query: '紧急' })).toHaveLength(1)
    expect(
      filterBitableRecords(nextTable, {
        fieldId: field('金额').id,
        operator: 'equals',
        value: '12',
      }),
    ).toHaveLength(1)
    const csv = bitableTableToCsv(nextTable)
    expect(csv).toContain('紧急、重要')
    expect(csv).toContain('报价单|https://aizhs.top/quote.pdf')
    expect(csv).toContain(',12,')

    const parsed = parseBitable(serializeBitable(doc))
    nextTable = parsed.tables[0]!
    const parsedField = (name: string) => nextTable.fields.find((item) => item.name === name)!
    expect(parsedField('标签').type).toBe('multi_select')
    expect(parsedField('标签').options).toEqual(['紧急', '重要', '常规'])
    expect(parsedField('附件').type).toBe('attachment')
    expect(parsedField('金额').formula).toBe('{数量} * {单价}')
    expect(nextTable.records[0]?.cells[parsedField('标签').id]).toEqual(['紧急', '重要'])
    expect(bitableResolvedText(nextTable, parsedField('金额'), nextTable.records[0]!)).toBe('12')
    expect(bitableToPlainText(parsed)).toContain('紧急、重要')

    // 公式缺少引用或字段被删除时显示错误，不崩溃
    doc = updateBitableField(doc, tableId, field('金额').id, { formula: '{不存在} + 1' })
    const brokenField = doc.tables[0]!.fields.find((item) => item.id === field('金额').id)!
    expect(bitableResolvedText(doc.tables[0]!, brokenField, doc.tables[0]!.records[0]!)).toBe(
      '#公式错误',
    )
  })

  it('甘特与透视视图配置可往返，时间轴与交叉聚合结果正确', () => {
    let doc = createBitableDoc('视图增强')
    const tableId = doc.tables[0]!.id
    doc = addBitableField(doc, tableId, '开始日期', 'date')
    doc = addBitableField(doc, tableId, '结束日期', 'date')
    doc = addBitableField(doc, tableId, '工时', 'number')
    doc = addBitableField(doc, tableId, '优先级', 'single_select', ['高', '低'])
    let table = doc.tables[0]!
    const field = (name: string) => table.fields.find((item) => item.name === name)!
    const add = (
      title: string,
      status: string,
      priority: string,
      start: string,
      end: string,
      hours: string,
    ): void => {
      doc = addBitableRecord(doc, tableId)
      const recordId = doc.tables[0]!.records.at(-1)!.id
      doc = updateBitableCell(doc, tableId, recordId, field('任务名称').id, title)
      doc = updateBitableCell(doc, tableId, recordId, field('状态').id, status)
      doc = updateBitableCell(doc, tableId, recordId, field('优先级').id, priority)
      doc = updateBitableCell(doc, tableId, recordId, field('开始日期').id, start)
      doc = updateBitableCell(doc, tableId, recordId, field('结束日期').id, end)
      doc = updateBitableCell(doc, tableId, recordId, field('工时').id, hours)
    }
    add('设计', '进行中', '高', '2026-12-01', '2026-12-05', '4')
    add('开发', '进行中', '高', '2026-12-03', '2026-12-10', '6')
    add('验收', '已完成', '低', '2026-12-08', '2026-12-09', '2')

    doc = addBitableView(doc, tableId, 'gantt')
    doc = addBitableView(doc, tableId, 'pivot')
    table = doc.tables[0]!
    const ganttView = table.views.find((view) => view.type === 'gantt')!
    const pivotView = table.views.find((view) => view.type === 'pivot')!
    expect(ganttView.name).toBe('甘特视图')
    expect(ganttView.startFieldId).toBe(field('开始日期').id)
    expect(ganttView.endFieldId).toBe(field('结束日期').id)
    const gantt = buildBitableGantt(table, table.records, ganttView)
    expect(gantt.items).toHaveLength(3)
    expect(gantt.items.map((item) => item.title)).toEqual(['设计', '开发', '验收'])
    expect(gantt.minMs).toBe(Date.parse('2026-12-01'))
    expect(gantt.maxMs).toBe(Date.parse('2026-12-10'))

    doc = updateBitableView(doc, tableId, pivotView.id, {
      pivotRowFieldId: field('状态').id,
      pivotColumnFieldId: field('优先级').id,
      pivotValueFieldId: field('工时').id,
      pivotAggregation: 'sum',
    })
    table = doc.tables[0]!
    const pivot = buildBitablePivot(
      table,
      table.records,
      table.views.find((view) => view.id === pivotView.id)!,
    )
    expect(pivot.rows).toEqual(['进行中', '已完成'])
    expect(pivot.columns).toEqual(['高', '低'])
    expect(pivot.cells['进行中']?.['高']).toBe(10)
    expect(pivot.cells['已完成']?.['低']).toBe(2)
    expect(pivot.rowTotals['进行中']).toBe(10)
    expect(pivot.grandTotal).toBe(12)

    const parsed = parseBitable(serializeBitable(doc)).tables[0]!
    const parsedPivot = parsed.views.find((view) => view.type === 'pivot')!
    const parsedGantt = parsed.views.find((view) => view.type === 'gantt')!
    expect(parsedPivot.pivotAggregation).toBe('sum')
    expect(parsedPivot.pivotColumnFieldId).toBe(field('优先级').id)
    expect(parsedGantt.startFieldId).toBe(field('开始日期').id)

    // 透视切换为计数与平均值
    doc = updateBitableView(doc, tableId, pivotView.id, { pivotAggregation: 'count' })
    table = doc.tables[0]!
    expect(
      buildBitablePivot(
        table,
        table.records,
        table.views.find((v) => v.id === pivotView.id)!,
      ).grandTotal,
    ).toBe(3)
    doc = updateBitableView(doc, tableId, pivotView.id, { pivotAggregation: 'avg' })
    table = doc.tables[0]!
    expect(
      buildBitablePivot(
        table,
        table.records,
        table.views.find((v) => v.id === pivotView.id)!,
      ).grandTotal,
    ).toBe(4)
  })

  it('支持批量复制与批量删除记录，副本字段值独立且忽略未知编号', () => {
    let doc = createBitableDoc('批量操作')
    const tableId = doc.tables[0]!.id
    doc = addBitableField(doc, tableId, '标签', 'multi_select', ['前端', '后端'])
    const field = (name: string) => doc.tables[0]!.fields.find((item) => item.name === name)!
    doc = addBitableRecord(doc, tableId)
    doc = addBitableRecord(doc, tableId)
    doc = addBitableRecord(doc, tableId)
    const ids = doc.tables[0]!.records.map((record) => record.id)
    doc = updateBitableCell(doc, tableId, ids[0]!, field('任务名称').id, '甲')
    doc = updateBitableCell(doc, tableId, ids[1]!, field('任务名称').id, '乙')
    doc = updateBitableCell(doc, tableId, ids[2]!, field('任务名称').id, '丙')
    doc = updateBitableCell(doc, tableId, ids[0]!, field('标签').id, ['前端'])

    const duplicated = duplicateBitableRecords(doc, tableId, [ids[0]!, ids[1]!, 'missing'])
    const copiedRecords = duplicated.tables[0]!.records
    expect(copiedRecords).toHaveLength(5)
    expect(copiedRecords.slice(3).map((record) => record.cells[field('任务名称').id])).toEqual([
      '甲',
      '乙',
    ])
    expect(new Set(copiedRecords.map((record) => record.id)).size).toBe(5)
    expect(copiedRecords[3]!.cells[field('标签').id]).toEqual(['前端'])
    expect(copiedRecords[3]!.cells[field('标签').id]).not.toBe(
      doc.tables[0]!.records[0]!.cells[field('标签').id],
    )
    expect(doc.tables[0]!.records).toHaveLength(3)
    expect(duplicateBitableRecords(doc, tableId, [])).toBe(doc)

    const removed = removeBitableRecords(doc, tableId, [ids[0]!, ids[2]!, 'missing'])
    expect(removed.tables[0]!.records.map((record) => record.id)).toEqual([ids[1]])
    expect(removed.tables[0]!.records[0]!.cells[field('任务名称').id]).toBe('乙')
    expect(removeBitableRecords(doc, tableId, [])).toBe(doc)
  })

  it('支持多字段排序：主排序并列时按次排序，兼容单排序并完整往返序列化', () => {
    let doc = createBitableDoc('多字段排序')
    const tableId = doc.tables[0]!.id
    doc = addBitableField(doc, tableId, '组号', 'number')
    doc = addBitableField(doc, tableId, '分数', 'number')
    const field = (name: string) => doc.tables[0]!.fields.find((item) => item.name === name)!
    const add = (title: string, group: string, score: string): void => {
      doc = addBitableRecord(doc, tableId)
      const recordId = doc.tables[0]!.records.at(-1)!.id
      doc = updateBitableCell(doc, tableId, recordId, field('任务名称').id, title)
      doc = updateBitableCell(doc, tableId, recordId, field('组号').id, group)
      doc = updateBitableCell(doc, tableId, recordId, field('分数').id, score)
    }
    add('一组低分', '1', '10')
    add('一组高分', '1', '30')
    add('二组低分', '2', '5')
    add('二组高分', '2', '20')

    const viewId = doc.tables[0]!.views[0]!.id
    doc = updateBitableView(doc, tableId, viewId, {
      sorts: [
        { fieldId: field('组号').id, direction: 'asc' },
        { fieldId: field('分数').id, direction: 'desc' },
      ],
    })
    let view = doc.tables[0]!.views[0]!
    expect(bitableViewSorts(view)).toEqual([
      { fieldId: field('组号').id, direction: 'asc' },
      { fieldId: field('分数').id, direction: 'desc' },
    ])
    expect(view.sort).toEqual({ fieldId: field('组号').id, direction: 'asc' })
    const ordered = queryBitableRecords(doc.tables[0]!, view)
    expect(ordered.map((record) => record.cells[field('任务名称').id])).toEqual([
      '一组高分',
      '一组低分',
      '二组高分',
      '二组低分',
    ])

    // 重复字段与无效字段会被清洗，且序列化/解析后多排序保持不变。
    doc = updateBitableView(doc, tableId, viewId, {
      sorts: [
        { fieldId: field('组号').id, direction: 'asc' },
        { fieldId: field('组号').id, direction: 'desc' },
        { fieldId: 'missing', direction: 'asc' },
        { fieldId: field('分数').id, direction: 'desc' },
      ],
    })
    const roundTripped = parseBitable(serializeBitable(doc)).tables[0]!
    view = roundTripped.views[0]!
    expect(view.sorts).toHaveLength(2)
    expect(view.sort).toEqual({ fieldId: field('组号').id, direction: 'asc' })
    expect(bitableViewSorts(view)[1]).toEqual({ fieldId: field('分数').id, direction: 'desc' })

    // 切回单排序会清掉多排序，避免旧配置残留；清空排序后不再排序。
    doc = updateBitableView(doc, tableId, viewId, {
      sort: { fieldId: field('分数').id, direction: 'asc' },
    })
    view = doc.tables[0]!.views[0]!
    expect(view.sort).toEqual({ fieldId: field('分数').id, direction: 'asc' })
    expect(view.sorts).toBeUndefined()
    doc = updateBitableView(doc, tableId, viewId, { sorts: null })
    view = doc.tables[0]!.views[0]!
    expect(view.sort).toBeUndefined()
    expect(view.sorts).toBeUndefined()
    expect(bitableViewSorts(view)).toEqual([])
  })

  it('仪表盘视图：默认生成指标卡与分组条形图，支持配置清洗、聚合计算和持久化', () => {
    let doc = createBitableDoc('经营仪表盘')
    const tableId = doc.tables[0]!.id
    doc = addBitableField(doc, tableId, '金额', 'number')
    doc = addBitableField(doc, tableId, '标签', 'multi_select')
    const field = (name: string) => doc.tables[0]!.fields.find((item) => item.name === name)!
    const add = (title: string, status: string, amount: string, tags: string): void => {
      doc = addBitableRecord(doc, tableId)
      const recordId = doc.tables[0]!.records.at(-1)!.id
      doc = updateBitableCell(doc, tableId, recordId, field('任务名称').id, title)
      doc = updateBitableCell(doc, tableId, recordId, field('状态').id, status)
      doc = updateBitableCell(doc, tableId, recordId, field('金额').id, amount)
      doc = updateBitableCell(doc, tableId, recordId, field('标签').id, tags)
      doc = updateBitableCell(doc, tableId, recordId, field('已完成').id, status === '已完成')
    }
    add('甲', '进行中', '10', '前端')
    add('乙', '已完成', '20', '前端,后端')
    add('丙', '已完成', '30', '后端')

    doc = addBitableView(doc, tableId, 'dashboard')
    const dashboard = doc.tables[0]!.views.at(-1)!
    expect(dashboard.type).toBe('dashboard')
    expect(dashboard.name).toBe('仪表盘视图')
    expect(dashboard.dashboardWidgets).toHaveLength(2)
    expect(dashboard.dashboardWidgets![0]).toMatchObject({ chart: 'kpi', aggregation: 'count' })
    expect(dashboard.dashboardWidgets![1]).toMatchObject({
      chart: 'bar',
      aggregation: 'count',
      groupBy: field('状态').id,
    })

    const table = doc.tables[0]!
    const defaults = buildBitableDashboard(table, table.records, dashboard)
    expect(defaults[0]!.value).toBe(3)
    expect(defaults[1]!.slices).toEqual([
      { key: '已完成', value: 2 },
      { key: '进行中', value: 1 },
    ])

    // 配置清洗：无效字段回退、非计数聚合缺少数值字段时降级为计数、缺分组字段时降级为指标卡。
    doc = updateBitableView(doc, tableId, dashboard.id, {
      dashboardWidgets: [
        {
          id: 'widget-pie',
          title: '  状态金额  ',
          chart: 'pie',
          aggregation: 'sum',
          valueFieldId: field('金额').id,
          groupBy: field('状态').id,
        },
        {
          id: 'widget-kpi',
          chart: 'kpi',
          aggregation: 'avg',
          valueFieldId: field('金额').id,
        },
        {
          id: 'widget-invalid',
          chart: 'bar',
          aggregation: 'sum',
          valueFieldId: 'missing',
          groupBy: 'missing',
        },
      ],
    })
    const configured = doc.tables[0]!.views.find((view) => view.id === dashboard.id)!
    expect(configured.dashboardWidgets![0]!.title).toBe('状态金额')
    expect(configured.dashboardWidgets![2]).toMatchObject({
      chart: 'bar',
      aggregation: 'count',
      groupBy: field('状态').id,
    })
    expect(configured.dashboardWidgets![2]!.valueFieldId).toBeUndefined()
    const built = buildBitableDashboard(doc.tables[0]!, doc.tables[0]!.records, configured)
    expect(built[0]!.slices).toEqual([
      { key: '已完成', value: 50 },
      { key: '进行中', value: 10 },
    ])
    expect(built[1]!.value).toBe(20)

    // 多选字段按每个已选标签分别计数；自定义指标卡 + 饼图往返序列化后保持。
    const kpi = createBitableDashboardWidget(doc.tables[0]!.fields, 'kpi')
    expect(kpi.chart).toBe('kpi')
    const multi = updateBitableView(doc, tableId, dashboard.id, {
      dashboardWidgets: [
        { id: 'w-tag', chart: 'pie', aggregation: 'count', groupBy: field('标签').id },
        { id: 'w-done', chart: 'kpi', aggregation: 'avg', valueFieldId: field('金额').id },
        { id: 'w-check', chart: 'bar', aggregation: 'count', groupBy: field('已完成').id },
      ],
    })
    const roundTripped = parseBitable(serializeBitable(multi)).tables[0]!
    const persisted = roundTripped.views.find((view) => view.id === dashboard.id)!
    expect(persisted.dashboardWidgets).toHaveLength(3)
    const multiResult = buildBitableDashboard(roundTripped, roundTripped.records, persisted)
    expect(multiResult[0]!.slices).toEqual([
      { key: '前端', value: 2 },
      { key: '后端', value: 2 },
    ])
    expect(multiResult[1]!.value).toBe(20)
    expect(multiResult[2]!.slices).toEqual([
      { key: 'true', value: 2 },
      { key: 'false', value: 1 },
    ])

    // 空组件列表允许保存且不被默认组件覆盖；复制视图会深拷贝组件。
    const emptyDoc = updateBitableView(multi, tableId, dashboard.id, { dashboardWidgets: [] })
    const emptyPersisted = parseBitable(serializeBitable(emptyDoc)).tables[0]!.views.find(
      (view) => view.id === dashboard.id,
    )!
    expect(emptyPersisted.dashboardWidgets).toEqual([])
    const copied = duplicateBitableView(multi, tableId, dashboard.id)
    const copiedView = copied.tables[0]!.views.find(
      (view) => view.id !== dashboard.id && view.type === 'dashboard',
    )!
    expect(copiedView.dashboardWidgets).toEqual(persisted.dashboardWidgets)
    expect(copiedView.dashboardWidgets).not.toBe(persisted.dashboardWidgets)
  })

  it('表单视图：默认配置、字段清洗、必填校验、提交记录与持久化', () => {
    let doc = createBitableDoc('信息收集')
    const tableId = doc.tables[0]!.id
    doc = addBitableField(doc, tableId, '工时', 'number')
    doc = addBitableField(doc, tableId, '标签', 'multi_select')
    doc = addBitableField(doc, tableId, '附件', 'attachment')
    doc = addBitableField(doc, tableId, '双倍工时', 'formula', [], '{工时}*2')
    const field = (name: string) => doc.tables[0]!.fields.find((item) => item.name === name)!
    const table = doc.tables[0]!
    expect(defaultBitableFormConfig(table.fields).fieldIds).toEqual(
      table.fields.filter((item) => item.type !== 'formula').map((item) => item.id),
    )

    doc = addBitableView(doc, tableId, 'form')
    const form = doc.tables[0]!.views.at(-1)!
    expect(form.type).toBe('form')
    expect(form.name).toBe('表单视图')
    expect(form.formConfig?.fieldIds).not.toContain(field('双倍工时').id)
    expect(form.formConfig?.fieldIds).toHaveLength(table.fields.length - 1)

    const configured = updateBitableView(doc, tableId, form.id, {
      formConfig: {
        title: '  报名登记  ',
        description: '  请填写完整信息  ',
        fieldIds: [
          field('任务名称').id,
          field('状态').id,
          field('工时').id,
          field('标签').id,
          field('已完成').id,
          field('附件').id,
          field('双倍工时').id,
          field('任务名称').id,
          'missing-field',
        ],
        requiredFieldIds: [
          field('任务名称').id,
          field('工时').id,
          field('标签').id,
          field('已完成').id,
          field('双倍工时').id,
          field('负责人').id,
        ],
        submitLabel: '  立即提交  ',
        successMessage: '  提交成功  ',
      },
    })
    const formView = configured.tables[0]!.views.find((view) => view.id === form.id)!
    expect(formView.formConfig).toEqual({
      title: '报名登记',
      description: '请填写完整信息',
      fieldIds: [
        field('任务名称').id,
        field('状态').id,
        field('工时').id,
        field('标签').id,
        field('已完成').id,
        field('附件').id,
      ],
      requiredFieldIds: [
        field('任务名称').id,
        field('工时').id,
        field('标签').id,
        field('已完成').id,
      ],
      submitLabel: '立即提交',
      successMessage: '提交成功',
    })
    expect(sanitizeBitableFormConfig({ fieldIds: [] }, table.fields)).toEqual({ fieldIds: [] })

    // 必填缺失时拒绝提交且不改动文档。
    const emptySubmit = submitBitableForm(configured, tableId, form.id, {})
    expect(emptySubmit.submitted).toBe(false)
    expect(emptySubmit.doc).toBe(configured)
    expect(emptySubmit.missingFieldIds).toEqual([
      field('任务名称').id,
      field('已完成').id,
      field('工时').id,
      field('标签').id,
    ])
    const invalidNumber = submitBitableForm(configured, tableId, form.id, {
      [field('任务名称').id]: '张三',
      [field('工时').id]: 'abc',
      [field('标签').id]: ['前端'],
      [field('已完成').id]: true,
    })
    expect(invalidNumber.submitted).toBe(false)
    expect(invalidNumber.missingFieldIds).toEqual([field('工时').id])

    // 填齐必填项后追加一条记录，未展示字段保持空值，公式字段按现有规则求值。
    const submitted = submitBitableForm(configured, tableId, form.id, {
      [field('任务名称').id]: ' 张三 ',
      [field('状态').id]: '进行中',
      [field('工时').id]: '12.5',
      [field('标签').id]: ['前端', '后端'],
      [field('已完成').id]: true,
      [field('附件').id]: '简历|https://example.com/cv',
      [field('负责人').id]: '不应写入',
      [field('双倍工时').id]: '999',
    })
    expect(submitted.submitted).toBe(true)
    expect(submitted.recordId).toBeTruthy()
    const nextTable = submitted.doc.tables[0]!
    expect(nextTable.records).toHaveLength(1)
    const added = nextTable.records[0]!
    expect(added.cells[field('任务名称').id]).toBe(' 张三 ')
    expect(added.cells[field('工时').id]).toBe('12.5')
    expect(added.cells[field('标签').id]).toEqual(['前端', '后端'])
    expect(added.cells[field('已完成').id]).toBe(true)
    expect(added.cells[field('附件').id]).toBe('简历|https://example.com/cv')
    expect(added.cells[field('负责人').id]).toBe('')
    expect(added.cells[field('双倍工时').id]).toBe('')
    expect(bitableResolvedText(nextTable, field('双倍工时'), added)).toBe('25')

    // 视图与新增记录完整往返序列化；复制视图深拷贝表单配置数组。
    const roundTripped = parseBitable(serializeBitable(submitted.doc))
    const persistedTable = roundTripped.tables[0]!
    expect(persistedTable.records).toHaveLength(1)
    expect(persistedTable.records[0]!.cells[field('标签').id]).toEqual(['前端', '后端'])
    const persistedForm = persistedTable.views.find((view) => view.id === form.id)!
    expect(persistedForm.formConfig).toEqual(formView.formConfig)
    const copied = duplicateBitableView(submitted.doc, tableId, form.id)
    const copiedForm = copied.tables[0]!.views.find(
      (view) => view.id !== form.id && view.type === 'form',
    )!
    expect(copiedForm.formConfig).toEqual(formView.formConfig)
    expect(copiedForm.formConfig?.fieldIds).not.toBe(formView.formConfig?.fieldIds)
    expect(copiedForm.formConfig?.requiredFieldIds).not.toBe(formView.formConfig?.requiredFieldIds)

    // 切换为其他视图清理表单配置，再切回表单自动生成默认配置；空字段列表可持久化。
    const asGrid = updateBitableView(configured, tableId, form.id, { type: 'grid' })
    expect(asGrid.tables[0]!.views.find((view) => view.id === form.id)!.formConfig).toBeUndefined()
    const backToForm = updateBitableView(asGrid, tableId, form.id, { type: 'form' })
    expect(backToForm.tables[0]!.views.find((view) => view.id === form.id)!.formConfig?.fieldIds)
      .toHaveLength(table.fields.length - 1)
    const emptyFields = updateBitableView(configured, tableId, form.id, {
      formConfig: { fieldIds: [] },
    })
    const emptyPersisted = parseBitable(serializeBitable(emptyFields))
    expect(
      emptyPersisted.tables[0]!.views.find((view) => view.id === form.id)!.formConfig?.fieldIds,
    ).toEqual([])
  })

  it('关联记录字段：跨表选择记录、展示目标标题并完整持久化', () => {
    let doc = createBitableDoc('项目任务')
    const tableId = doc.tables[0]!.id
    doc = addBitableTable(doc, '需求池')
    const targetTable = doc.tables[1]!
    const targetTitle = targetTable.fields[0]!
    doc = {
      ...doc,
      tables: doc.tables.map((table) =>
        table.id === targetTable.id
          ? {
              ...table,
              records: [
                { id: 'rec_req_1', cells: { [targetTitle.id]: '需求一' } },
                { id: 'rec_req_2', cells: { [targetTitle.id]: '需求二' } },
              ],
            }
          : table,
      ),
    }
    doc = addBitableField(doc, tableId, '关联需求', 'link', [], '', targetTable.id)
    const linkField = doc.tables[0]!.fields.find((field) => field.name === '关联需求')!
    expect(linkField.type).toBe('link')
    expect(linkField.linkTableId).toBe(targetTable.id)
    doc = addBitableRecord(doc, tableId)
    const recordId = doc.tables[0]!.records[0]!.id
    doc = updateBitableCell(doc, tableId, recordId, linkField.id, 'rec_req_2')

    const parsed = parseBitable(serializeBitable(doc))
    const parsedTable = parsed.tables[0]!
    const parsedField = parsedTable.fields.find((field) => field.id === linkField.id)!
    expect(parsedField.linkTableId).toBe(targetTable.id)
    expect(parsedTable.records[0]!.cells[linkField.id]).toBe('rec_req_2')
    expect(bitableLinkLabel(parsed, parsedField, 'rec_req_2')).toBe('需求二')
    expect(bitableLinkLabel(parsed, parsedField, '')).toBe('')
    expect(bitableLinkLabel(parsed, parsedField, 'missing')).toBe('missing')

    // 删除目标表后，来源表的关联目标被清空，字段本身仍保留。
    const withoutTarget = removeBitableTable(doc, targetTable.id)
    const detached = withoutTarget.tables[0]!.fields.find((field) => field.id === linkField.id)!
    expect(detached.type).toBe('link')
    expect(detached.linkTableId ?? '').toBe('')
  })

  it('自动化规则：条件满足自动写入字段，支持停用、表单/导入触发与持久化', () => {
    let doc = createBitableDoc('任务自动化')
    const tableId = doc.tables[0]!.id
    const field = (name: string) => doc.tables[0]!.fields.find((item) => item.name === name)!
    const statusField = field('状态')
    const doneField = field('已完成')

    // 默认规则：状态非空时自动勾选“已完成”，同时验证可停用。
    doc = addBitableAutomation(doc, tableId)
    let rule = doc.tables[0]!.automations![0]!
    expect(rule.triggerFieldId).toBe(statusField.id)
    expect(rule.triggerOperator).toBe('is_not_empty')
    expect(rule.actionFieldId).toBe(doneField.id)
    expect(rule.actionValue).toBe('是')
    doc = updateBitableAutomation(doc, tableId, rule.id, {
      triggerFieldId: statusField.id,
      triggerOperator: 'equals',
      triggerValue: '已完成',
      actionFieldId: doneField.id,
      actionValue: '是',
    })
    rule = doc.tables[0]!.automations![0]!
    expect(rule).toMatchObject({
      triggerFieldId: statusField.id,
      triggerOperator: 'equals',
      triggerValue: '已完成',
      actionFieldId: doneField.id,
      actionValue: '是',
    })

    doc = addBitableRecord(doc, tableId)
    const recordId = doc.tables[0]!.records[0]!.id
    doc = updateBitableCell(doc, tableId, recordId, statusField.id, '进行中')
    expect(doc.tables[0]!.records[0]!.cells[doneField.id]).toBe(false)
    doc = updateBitableCell(doc, tableId, recordId, statusField.id, '已完成')
    expect(doc.tables[0]!.records[0]!.cells[doneField.id]).toBe(true)

    // 停用规则后不再自动写入。
    doc = updateBitableAutomation(doc, tableId, rule.id, { enabled: false })
    doc = updateBitableCell(doc, tableId, recordId, doneField.id, false)
    doc = updateBitableCell(doc, tableId, recordId, statusField.id, '已完成')
    expect(doc.tables[0]!.records[0]!.cells[doneField.id]).toBe(false)

    // 启用后表单提交与 CSV 导入同样触发自动化。
    doc = updateBitableAutomation(doc, tableId, rule.id, { enabled: true })
    doc = addBitableView(doc, tableId, 'form')
    const form = doc.tables[0]!.views.at(-1)!
    const submitted = submitBitableForm(doc, tableId, form.id, {
      [statusField.id]: '已完成',
      [field('任务名称').id]: '表单任务',
    })
    expect(submitted.submitted).toBe(true)
    expect(
      submitted.doc.tables[0]!.records.find((record) => record.id === submitted.recordId)!.cells[
        doneField.id
      ],
    ).toBe(true)
    const imported = importBitableCsv(submitted.doc, tableId, '任务名称,状态\n导入任务,已完成')
    const importedRecord = imported.doc.tables[0]!.records.at(-1)!
    expect(importedRecord.cells[statusField.id]).toBe('已完成')
    expect(importedRecord.cells[doneField.id]).toBe(true)

    // 规则完整往返持久化；删除字段会同步删除引用它的规则。
    const roundTripped = parseBitable(serializeBitable(imported.doc))
    expect(roundTripped.tables[0]!.automations).toEqual(imported.doc.tables[0]!.automations)
    const removed = removeBitableField(roundTripped, tableId, statusField.id)
    expect(removed.tables[0]!.automations ?? []).toHaveLength(0)
    const removedRule = removeBitableAutomation(imported.doc, tableId, rule.id)
    expect(removedRule.tables[0]!.automations ?? []).toHaveLength(0)
  })

  it('自动化多条件多动作：且/或判断、写入多个字段、旧单条件格式兼容与字段删除收敛', () => {
    let doc = createBitableDoc('自动化工单')
    const tableId = doc.tables[0]!.id
    const field = (name: string) => doc.tables[0]!.fields.find((item) => item.name === name)!
    const titleField = field('任务名称')
    const statusField = field('状态')
    const ownerField = field('负责人')
    const doneField = field('已完成')

    doc = addBitableAutomation(doc, tableId)
    const rule = doc.tables[0]!.automations![0]!
    doc = updateBitableAutomation(doc, tableId, rule.id, {
      triggerLogic: 'and',
      triggerConditions: [
        { fieldId: statusField.id, operator: 'equals', value: '已完成' },
        { fieldId: titleField.id, operator: 'contains', value: '订单' },
      ],
      actions: [
        { fieldId: doneField.id, value: '是' },
        { fieldId: ownerField.id, value: '自动负责人' },
      ],
    })
    const multi = doc.tables[0]!.automations![0]!
    expect(multi.triggerFieldId).toBe(statusField.id)
    expect(multi.actionFieldId).toBe(doneField.id)
    expect(multi.triggerConditions).toHaveLength(2)
    expect(multi.actions).toHaveLength(2)

    doc = addBitableRecord(doc, tableId)
    const firstId = doc.tables[0]!.records[0]!.id
    doc = updateBitableCell(doc, tableId, firstId, titleField.id, '订单A')
    doc = updateBitableCell(doc, tableId, firstId, statusField.id, '已完成')
    expect(doc.tables[0]!.records[0]!.cells[doneField.id]).toBe(true)
    expect(doc.tables[0]!.records[0]!.cells[ownerField.id]).toBe('自动负责人')

    // 全部满足：标题不包含“订单”时不写入任何动作。
    doc = addBitableRecord(doc, tableId)
    const secondId = doc.tables[0]!.records[1]!.id
    doc = updateBitableCell(doc, tableId, secondId, titleField.id, '普通任务')
    doc = updateBitableCell(doc, tableId, secondId, statusField.id, '已完成')
    expect(doc.tables[0]!.records[1]!.cells[doneField.id]).toBe(false)
    expect(doc.tables[0]!.records[1]!.cells[ownerField.id]).toBe('')

    // 任一满足：状态改为进行中后，仅标题包含“订单”也能触发双动作。
    doc = updateBitableAutomation(doc, tableId, rule.id, { triggerLogic: 'or' })
    doc = updateBitableCell(doc, tableId, secondId, statusField.id, '进行中')
    expect(doc.tables[0]!.records[1]!.cells[doneField.id]).toBe(false)
    doc = updateBitableCell(doc, tableId, secondId, titleField.id, '订单B')
    expect(doc.tables[0]!.records[1]!.cells[doneField.id]).toBe(true)
    expect(doc.tables[0]!.records[1]!.cells[ownerField.id]).toBe('自动负责人')

    // 持久化后多条件/多动作与镜像字段完整保留。
    const roundTripped = parseBitable(serializeBitable(doc))
    expect(roundTripped.tables[0]!.automations).toEqual(doc.tables[0]!.automations)
    const persisted = roundTripped.tables[0]!.automations![0]!
    expect(persisted.triggerLogic).toBe('or')
    expect(persisted.triggerConditions).toHaveLength(2)
    expect(persisted.actions).toHaveLength(2)

    // 旧文件只有单条件字段时回退为单元素列表，并可正常执行。
    const legacy = parseBitable(
      JSON.stringify({
        version: 1,
        name: '旧版自动化',
        tables: [
          {
            id: tableId,
            name: '任务清单',
            fields: doc.tables[0]!.fields,
            records: [],
            views: doc.tables[0]!.views,
            automations: [
              {
                id: 'aut_legacy',
                enabled: true,
                triggerFieldId: statusField.id,
                triggerOperator: 'equals',
                triggerValue: '已完成',
                actionFieldId: doneField.id,
                actionValue: '是',
              },
            ],
          },
        ],
      }),
    )
    const legacyRule = legacy.tables[0]!.automations![0]!
    expect(legacyRule.triggerConditions).toEqual([
      { fieldId: statusField.id, operator: 'equals', value: '已完成' },
    ])
    expect(legacyRule.actions).toEqual([{ fieldId: doneField.id, value: '是' }])
    let legacyDoc = addBitableRecord(legacy, tableId)
    legacyDoc = updateBitableCell(
      legacyDoc,
      tableId,
      legacyDoc.tables[0]!.records[0]!.id,
      statusField.id,
      '已完成',
    )
    expect(legacyDoc.tables[0]!.records[0]!.cells[doneField.id]).toBe(true)

    // 删除字段后自动收掉失效条件/动作；全部失效时整条规则移除。
    const withoutOwner = removeBitableField(doc, tableId, ownerField.id)
    const shrunkAction = withoutOwner.tables[0]!.automations![0]!
    expect(shrunkAction.triggerConditions).toHaveLength(2)
    expect(shrunkAction.actions).toEqual([{ fieldId: doneField.id, value: '是' }])
    const withoutTitle = removeBitableField(withoutOwner, tableId, titleField.id)
    const shrunk = withoutTitle.tables[0]!.automations![0]!
    expect(shrunk.triggerConditions).toEqual([
      { fieldId: statusField.id, operator: 'equals', value: '已完成' },
    ])
    expect(shrunk.triggerFieldId).toBe(statusField.id)
    const withoutDone = removeBitableField(withoutTitle, tableId, doneField.id)
    expect(withoutDone.tables[0]!.automations ?? []).toHaveLength(0)
  })

  it('自动化触发时机与执行记录：新增/修改分流、写入变更记录、50条上限与持久化/删规则清理', () => {
    let doc = createBitableDoc('触发时机')
    const tableId = doc.tables[0]!.id
    const field = (name: string) => doc.tables[0]!.fields.find((item) => item.name === name)!
    const titleField = field('任务名称')
    const statusField = field('状态')
    const ownerField = field('负责人')
    const doneField = field('已完成')

    doc = addBitableAutomation(doc, tableId, {
      name: '新增时自动完成',
      triggerEvent: 'created',
      triggerFieldId: statusField.id,
      triggerOperator: 'equals',
      triggerValue: '已完成',
      actionFieldId: doneField.id,
      actionValue: '是',
    })
    const createdRule = doc.tables[0]!.automations!.at(-1)!
    doc = addBitableAutomation(doc, tableId, {
      name: '修改时指派负责人',
      triggerEvent: 'updated',
      triggerFieldId: statusField.id,
      triggerOperator: 'equals',
      triggerValue: '已完成',
      actionFieldId: ownerField.id,
      actionValue: '更新负责人',
    })
    const updatedRule = doc.tables[0]!.automations!.at(-1)!
    expect(createdRule.triggerEvent).toBe('created')
    expect(updatedRule.triggerEvent).toBe('updated')

    // 新增空白记录：条件未满足，不产生执行记录。
    doc = addBitableRecord(doc, tableId)
    const recordId = doc.tables[0]!.records[0]!.id
    expect(doc.tables[0]!.automationLogs ?? []).toHaveLength(0)

    // 修改记录：只触发「修改记录时」规则，并记录命中的规则与写入字段。
    doc = updateBitableCell(doc, tableId, recordId, statusField.id, '已完成')
    expect(doc.tables[0]!.records[0]!.cells[ownerField.id]).toBe('更新负责人')
    expect(doc.tables[0]!.records[0]!.cells[doneField.id]).toBe(false)
    expect(doc.tables[0]!.automationLogs).toHaveLength(1)
    expect(doc.tables[0]!.automationLogs![0]).toMatchObject({
      ruleId: updatedRule.id,
      ruleName: '修改时指派负责人',
      recordId,
      event: 'updated',
      changes: [{ fieldId: ownerField.id, value: '更新负责人' }],
    })

    // 表单提交新增：只触发「新增记录时」规则。
    doc = addBitableView(doc, tableId, 'form')
    const form = doc.tables[0]!.views.at(-1)!
    const submitted = submitBitableForm(doc, tableId, form.id, {
      [statusField.id]: '已完成',
      [titleField.id]: '表单任务',
    })
    expect(submitted.submitted).toBe(true)
    const submittedRecord = submitted.doc.tables[0]!.records.find(
      (record) => record.id === submitted.recordId,
    )!
    expect(submittedRecord.cells[doneField.id]).toBe(true)
    expect(submittedRecord.cells[ownerField.id]).toBe('')
    expect(submitted.doc.tables[0]!.automationLogs).toHaveLength(2)
    expect(submitted.doc.tables[0]!.automationLogs![0]).toMatchObject({
      ruleId: createdRule.id,
      ruleName: '新增时自动完成',
      recordId: submitted.recordId,
      event: 'created',
      changes: [{ fieldId: doneField.id, value: '是' }],
    })

    // CSV 导入同样按「新增记录时」触发并追加执行记录。
    const imported = importBitableCsv(submitted.doc, tableId, '任务名称,状态\n导入任务,已完成')
    const importedRecord = imported.doc.tables[0]!.records.at(-1)!
    expect(importedRecord.cells[doneField.id]).toBe(true)
    expect(imported.doc.tables[0]!.automationLogs).toHaveLength(3)
    expect(imported.doc.tables[0]!.automationLogs![0]).toMatchObject({
      ruleId: createdRule.id,
      event: 'created',
      recordId: importedRecord.id,
    })

    // 触发时机与执行记录完整持久化。
    const roundTripped = parseBitable(serializeBitable(imported.doc))
    expect(roundTripped.tables[0]!.automations![0]!.triggerEvent).toBe('created')
    expect(roundTripped.tables[0]!.automations![1]!.triggerEvent).toBe('updated')
    expect(roundTripped.tables[0]!.automationLogs).toEqual(imported.doc.tables[0]!.automationLogs)

    // 切回任意变更时不再保存触发时机字段。
    const resetToAny = updateBitableAutomation(roundTripped, tableId, updatedRule.id, {
      triggerEvent: 'any',
    })
    expect(
      resetToAny.tables[0]!.automations!.find((rule) => rule.id === updatedRule.id)!.triggerEvent,
    ).toBeUndefined()

    // 删除规则时同步清理该规则的执行记录。
    const removed = removeBitableAutomation(resetToAny, tableId, updatedRule.id)
    expect(removed.tables[0]!.automationLogs).toHaveLength(2)
    expect(
      (removed.tables[0]!.automationLogs ?? []).every((entry) => entry.ruleId !== updatedRule.id),
    ).toBe(true)

    // 连续触发超过 50 次时只保留最近 50 条。
    let many = removed
    for (let i = 0; i < 60; i += 1) {
      many = submitBitableForm(many, tableId, form.id, { [statusField.id]: '已完成' }).doc
    }
    expect(many.tables[0]!.automationLogs).toHaveLength(BITABLE_AUTOMATION_MAX_LOGS)
    expect(BITABLE_AUTOMATION_MAX_LOGS).toBe(50)
  })

  it('指定字段变更触发：只监听所选字段真实变化，其他字段修改与同值修改不触发', () => {
    let doc = createBitableDoc('字段变更触发')
    const tableId = doc.tables[0]!.id
    const field = (name: string) => doc.tables[0]!.fields.find((item) => item.name === name)!
    const titleField = field('任务名称')
    const statusField = field('状态')
    const ownerField = field('负责人')
    doc = addBitableAutomation(doc, tableId, {
      name: '状态变更派单',
      triggerEvent: 'field_changed',
      triggerChangedFieldIds: [statusField.id],
      triggerFieldId: statusField.id,
      triggerOperator: 'equals',
      triggerValue: '进行中',
      actionFieldId: ownerField.id,
      actionValue: '字段变更负责人',
    })
    const rule = doc.tables[0]!.automations![0]!
    expect(rule.triggerChangedFieldIds).toEqual([statusField.id])

    doc = addBitableRecord(doc, tableId)
    const recordId = doc.tables[0]!.records[0]!.id
    expect(doc.tables[0]!.automationLogs ?? []).toHaveLength(0)

    // 修改未监听的字段：不触发。
    doc = updateBitableCell(doc, tableId, recordId, titleField.id, '订单A')
    expect(doc.tables[0]!.automationLogs ?? []).toHaveLength(0)

    // 修改被监听字段且满足条件：触发并写入动作。
    doc = updateBitableCell(doc, tableId, recordId, statusField.id, '进行中')
    expect(doc.tables[0]!.records[0]!.cells[ownerField.id]).toBe('字段变更负责人')
    expect(doc.tables[0]!.automationLogs).toHaveLength(1)
    expect(doc.tables[0]!.automationLogs![0]).toMatchObject({
      ruleId: rule.id,
      recordId,
      event: 'updated',
      changes: [{ fieldId: ownerField.id, value: '字段变更负责人' }],
    })

    // 条件仍满足，但再次修改其他字段不触发。
    doc = updateBitableCell(doc, tableId, recordId, ownerField.id, '人工')
    doc = updateBitableCell(doc, tableId, recordId, titleField.id, '订单B')
    expect(doc.tables[0]!.records[0]!.cells[ownerField.id]).toBe('人工')
    expect(doc.tables[0]!.automationLogs).toHaveLength(1)

    // 被监听字段写入相同值不算变更。
    doc = updateBitableCell(doc, tableId, recordId, statusField.id, '进行中')
    expect(doc.tables[0]!.automationLogs).toHaveLength(1)

    // 被监听字段变为不满足条件的值：不写入。
    doc = updateBitableCell(doc, tableId, recordId, statusField.id, '已完成')
    expect(doc.tables[0]!.records[0]!.cells[ownerField.id]).toBe('人工')
    expect(doc.tables[0]!.automationLogs).toHaveLength(1)

    // 持久化保留监听字段并清理无效字段 ID。
    const raw = JSON.parse(serializeBitable(doc)) as {
      tables: { automations: { triggerChangedFieldIds?: string[] }[] }[]
    }
    raw.tables[0]!.automations[0]!.triggerChangedFieldIds = [statusField.id, statusField.id, 'fld_missing']
    const repaired = parseBitable(JSON.stringify(raw))
    expect(repaired.tables[0]!.automations![0]).toMatchObject({
      triggerEvent: 'field_changed',
      triggerChangedFieldIds: [statusField.id],
    })
    expect(parseBitable(serializeBitable(doc)).tables[0]!.automations![0]!.triggerChangedFieldIds).toEqual([
      statusField.id,
    ])
  })

  it('定时触发：按周期到期执行、立即运行、记录上次运行时间并持久化执行记录', () => {
    let doc = createBitableDoc('定时触发')
    const tableId = doc.tables[0]!.id
    const field = (name: string) => doc.tables[0]!.fields.find((item) => item.name === name)!
    const statusField = field('状态')
    const ownerField = field('负责人')
    doc = addBitableAutomation(doc, tableId, {
      name: '每日巡检',
      triggerEvent: 'scheduled',
      scheduleInterval: 'daily',
      triggerFieldId: statusField.id,
      triggerOperator: 'equals',
      triggerValue: '进行中',
      actionFieldId: ownerField.id,
      actionValue: '定时负责人',
    })
    const rule = doc.tables[0]!.automations![0]!
    expect(rule.scheduleInterval).toBe('daily')
    doc = addBitableRecord(doc, tableId)
    const recordId = doc.tables[0]!.records[0]!.id
    doc = updateBitableCell(doc, tableId, recordId, statusField.id, '进行中')
    expect(doc.tables[0]!.records[0]!.cells[ownerField.id]).toBe('')
    expect(doc.tables[0]!.automationLogs ?? []).toHaveLength(0)

    const t0 = new Date('2026-12-28T01:00:00.000Z')
    const first = runBitableScheduledAutomations(doc, t0)
    expect(first.tables[0]!.records[0]!.cells[ownerField.id]).toBe('定时负责人')
    expect(first.tables[0]!.automations![0]!.lastRunAt).toBe(t0.toISOString())
    expect(first.tables[0]!.automationLogs).toHaveLength(1)
    expect(first.tables[0]!.automationLogs![0]).toMatchObject({
      ruleId: rule.id,
      ruleName: '每日巡检',
      recordId,
      event: 'scheduled',
      at: t0.toISOString(),
      changes: [{ fieldId: ownerField.id, value: '定时负责人' }],
    })

    // 未到下一个周期：不重复执行。
    const edited = updateBitableCell(first, tableId, recordId, ownerField.id, '人工')
    expect(runBitableScheduledAutomations(edited, new Date('2026-12-28T05:00:00.000Z'))).toBe(edited)

    // 立即运行：不受周期限制，执行并刷新上次运行时间。
    const manualAt = new Date('2026-12-28T05:01:00.000Z')
    const manual = runBitableScheduledRule(edited, tableId, rule.id, manualAt)
    expect(manual.tables[0]!.records[0]!.cells[ownerField.id]).toBe('定时负责人')
    expect(manual.tables[0]!.automations![0]!.lastRunAt).toBe(manualAt.toISOString())
    expect(manual.tables[0]!.automationLogs).toHaveLength(2)
    expect(manual.tables[0]!.automationLogs![0]).toMatchObject({
      ruleId: rule.id,
      event: 'scheduled',
      at: manualAt.toISOString(),
    })

    // 满 24 小时后再次到期；即使动作值未变化也刷新上次运行时间，不重复写日志。
    const nextAt = new Date('2026-12-29T05:02:00.000Z')
    const nextDay = runBitableScheduledAutomations(manual, nextAt)
    expect(nextDay.tables[0]!.automations![0]!.lastRunAt).toBe(nextAt.toISOString())
    expect(nextDay.tables[0]!.automationLogs).toHaveLength(2)

    const roundTripped = parseBitable(serializeBitable(nextDay))
    expect(roundTripped.tables[0]!.automations![0]).toMatchObject({
      triggerEvent: 'scheduled',
      scheduleInterval: 'daily',
      lastRunAt: nextAt.toISOString(),
    })
    expect(roundTripped.tables[0]!.automationLogs).toEqual(nextDay.tables[0]!.automationLogs)

    // 非法周期回退为每天，方便旧文件与手改文件恢复。
    const raw = JSON.parse(serializeBitable(nextDay)) as {
      tables: { automations: { scheduleInterval?: string }[] }[]
    }
    raw.tables[0]!.automations[0]!.scheduleInterval = 'weird'
    const repaired = parseBitable(JSON.stringify(raw))
    expect(repaired.tables[0]!.automations![0]!.scheduleInterval).toBe('daily')
    expect(bitableAutomationScheduleInterval({ scheduleInterval: undefined })).toBe('daily')
  })

  it('自动化失败记录与重试：关联目标失效不写入字段，修复后可重试成功并累计次数', () => {
    let doc = createBitableDoc('失败重试')
    const tableId = doc.tables[0]!.id
    const mainTitle = doc.tables[0]!.fields.find((field) => field.name === '任务名称')!
    doc = addBitableTable(doc, '客户档案')
    const customerId = doc.tables[1]!.id
    const customerTitle = doc.tables[1]!.fields.find((field) => field.name === '任务名称')!
    doc = addBitableRecord(doc, customerId)
    const customerA = doc.tables[1]!.records[0]!.id
    doc = updateBitableCell(doc, customerId, customerA, customerTitle.id, '客户甲')
    doc = addBitableRecord(doc, customerId)
    const customerB = doc.tables[1]!.records[1]!.id
    doc = updateBitableCell(doc, customerId, customerB, customerTitle.id, '客户乙')
    doc = removeBitableRecord(doc, customerId, customerB)
    doc = addBitableField(doc, tableId, '关联客户', 'link', [], '', customerId)
    const linkField = doc.tables[0]!.fields.find((field) => field.name === '关联客户')!
    doc = addBitableAutomation(doc, tableId, {
      name: '自动关联客户',
      triggerFieldId: mainTitle.id,
      triggerOperator: 'is_not_empty',
      actionFieldId: linkField.id,
      actionValue: customerB,
    })
    const rule = doc.tables[0]!.automations![0]!
    doc = addBitableRecord(doc, tableId)
    const orderId = doc.tables[0]!.records[0]!.id
    doc = updateBitableCell(doc, tableId, orderId, mainTitle.id, '订单A')

    expect(doc.tables[0]!.records[0]!.cells[linkField.id]).toBe('')
    expect(doc.tables[0]!.automationLogs).toHaveLength(1)
    const failed = doc.tables[0]!.automationLogs![0]!
    expect(failed).toMatchObject({
      ruleId: rule.id,
      ruleName: '自动关联客户',
      recordId: orderId,
      status: 'failed',
      changes: [],
    })
    expect(failed.error).toContain('关联目标记录不存在')
    expect(failed.attempts).toBeUndefined()

    // 未修复规则直接重试：仍失败，累计为第 2 次执行。
    const retryAt = new Date('2026-12-28T03:00:00.000Z')
    const stillFailed = retryBitableAutomationLog(doc, tableId, failed.id, retryAt)
    expect(stillFailed.tables[0]!.records[0]!.cells[linkField.id]).toBe('')
    expect(stillFailed.tables[0]!.automationLogs).toHaveLength(1)
    expect(stillFailed.tables[0]!.automationLogs![0]).toMatchObject({
      id: failed.id,
      status: 'failed',
      attempts: 2,
      at: retryAt.toISOString(),
    })
    expect(stillFailed.tables[0]!.automationLogs![0]!.error).toContain('关联目标记录不存在')

    // 失败记录可持久化并在刷新后继续重试。
    const persisted = parseBitable(serializeBitable(stillFailed))
    expect(persisted.tables[0]!.automationLogs![0]).toMatchObject({
      id: failed.id,
      status: 'failed',
      attempts: 2,
    })
    expect(persisted.tables[0]!.automationLogs![0]!.error).toContain('关联目标记录不存在')

    // 修复动作值为存在的客户甲后重试：写入关联字段，失败记录转为成功记录。
    const fixed = updateBitableAutomation(persisted, tableId, rule.id, { actionValue: customerA })
    const successAt = new Date('2026-12-28T03:05:00.000Z')
    const retried = retryBitableAutomationLog(fixed, tableId, failed.id, successAt)
    expect(retried.tables[0]!.records[0]!.cells[linkField.id]).toBe(customerA)
    expect(retried.tables[0]!.automationLogs).toHaveLength(1)
    const successLog = retried.tables[0]!.automationLogs![0]!
    expect(successLog).toMatchObject({
      id: failed.id,
      ruleId: rule.id,
      recordId: orderId,
      event: 'updated',
      attempts: 3,
      at: successAt.toISOString(),
      changes: [{ fieldId: linkField.id, value: customerA }],
    })
    expect(successLog.status).toBeUndefined()
    expect(successLog.error).toBeUndefined()
    expect(retryBitableAutomationLog(retried, tableId, failed.id, successAt)).toBe(retried)
    expect(parseBitable(serializeBitable(retried)).tables[0]!.automationLogs![0]!.attempts).toBe(3)
  })

  it('自动化动作值校验：数字与日期无效时记录失败原因，修复后可重试成功', () => {
    let doc = createBitableDoc('动作值校验')
    const tableId = doc.tables[0]!.id
    const titleField = doc.tables[0]!.fields.find((field) => field.name === '任务名称')!
    doc = addBitableField(doc, tableId, '预算', 'number')
    doc = addBitableField(doc, tableId, '开始日期', 'date')
    const numberField = doc.tables[0]!.fields.find((field) => field.name === '预算')!
    const dateField = doc.tables[0]!.fields.find((field) => field.name === '开始日期')!
    doc = addBitableAutomation(doc, tableId, {
      name: '格式检查',
      triggerFieldId: titleField.id,
      triggerOperator: 'is_not_empty',
      actionFieldId: numberField.id,
      actionValue: 'abc',
    })
    doc = addBitableAutomation(doc, tableId, {
      name: '日期检查',
      triggerFieldId: titleField.id,
      triggerOperator: 'is_not_empty',
      actionFieldId: dateField.id,
      actionValue: '2026-13-40',
    })
    const numberRule = doc.tables[0]!.automations![0]!
    const dateRule = doc.tables[0]!.automations![1]!
    doc = addBitableRecord(doc, tableId)
    const recordId = doc.tables[0]!.records[0]!.id
    doc = updateBitableCell(doc, tableId, recordId, titleField.id, '订单A')
    expect(doc.tables[0]!.records[0]!.cells[numberField.id]).toBe('')
    expect(doc.tables[0]!.records[0]!.cells[dateField.id]).toBe('')
    expect(doc.tables[0]!.automationLogs).toHaveLength(2)
    expect(doc.tables[0]!.automationLogs!.every((entry) => entry.status === 'failed')).toBe(true)
    expect(doc.tables[0]!.automationLogs![0]!.error).toContain('数字格式无效')
    expect(doc.tables[0]!.automationLogs![1]!.error).toContain('日期格式无效')

    let fixed = updateBitableAutomation(doc, tableId, numberRule.id, { actionValue: '88' })
    fixed = updateBitableAutomation(fixed, tableId, dateRule.id, { actionValue: '2026-12-28' })
    const retriedNumber = retryBitableAutomationLog(
      fixed,
      tableId,
      doc.tables[0]!.automationLogs![0]!.id,
    )
    expect(retriedNumber.tables[0]!.records[0]!.cells[numberField.id]).toBe('88')
    const retriedBoth = retryBitableAutomationLog(
      retriedNumber,
      tableId,
      doc.tables[0]!.automationLogs![1]!.id,
    )
    expect(retriedBoth.tables[0]!.records[0]!.cells[dateField.id]).toBe('2026-12-28')
    expect(retriedBoth.tables[0]!.automationLogs!.every((entry) => entry.status === undefined)).toBe(
      true,
    )
  })

  it('系统字段：自动编号、创建时间、更新时间随新增修改复制导入自动维护并持久化', () => {
    let doc = createBitableDoc('系统字段')
    const tableId = doc.tables[0]!.id
    const titleField = doc.tables[0]!.fields.find((field) => field.name === '任务名称')!
    doc = addBitableRecord(doc, tableId, new Date(2026, 11, 28, 9, 0, 0))
    doc = addBitableRecord(doc, tableId, new Date(2026, 11, 28, 9, 5, 0))
    doc = updateBitableCell(
      doc,
      tableId,
      doc.tables[0]!.records[0]!.id,
      titleField.id,
      '订单A',
      new Date(2026, 11, 28, 9, 8, 0),
    )
    doc = updateBitableCell(
      doc,
      tableId,
      doc.tables[0]!.records[1]!.id,
      titleField.id,
      '订单B',
      new Date(2026, 11, 28, 9, 8, 0),
    )
    const fieldAt = new Date(2026, 11, 28, 9, 10, 0)
    doc = addBitableField(doc, tableId, '编号', 'auto_number', [], '', '', {}, {}, fieldAt)
    doc = addBitableField(doc, tableId, '创建时间', 'created_time', [], '', '', {}, {}, fieldAt)
    doc = addBitableField(doc, tableId, '更新时间', 'updated_time', [], '', '', {}, {}, fieldAt)
    const field = (name: string) => doc.tables[0]!.fields.find((item) => item.name === name)!
    const autoField = field('编号')
    const createdField = field('创建时间')
    const updatedField = field('更新时间')
    expect(field('编号').type).toBe('auto_number')
    expect(field('创建时间').type).toBe('created_time')
    expect(field('更新时间').type).toBe('updated_time')
    expect(doc.tables[0]!.records.map((record) => record.cells[autoField.id])).toEqual(['1', '2'])
    expect(doc.tables[0]!.records.map((record) => record.cells[createdField.id])).toEqual([
      '2026-12-28 09:10:00',
      '2026-12-28 09:10:00',
    ])
    expect(doc.tables[0]!.records.map((record) => record.cells[updatedField.id])).toEqual([
      '2026-12-28 09:10:00',
      '2026-12-28 09:10:00',
    ])

    // 新增记录：编号顺延，创建时间和更新时间写入当前时间。
    doc = addBitableRecord(doc, tableId, new Date(2026, 11, 28, 10, 0, 0))
    let records = doc.tables[0]!.records
    expect(records[2]!.cells[autoField.id]).toBe('3')
    expect(records[2]!.cells[createdField.id]).toBe('2026-12-28 10:00:00')
    expect(records[2]!.cells[updatedField.id]).toBe('2026-12-28 10:00:00')

    // 修改记录：只刷新更新时间，创建时间与自动编号保持稳定。
    const firstId = records[0]!.id
    doc = updateBitableCell(
      doc,
      tableId,
      firstId,
      titleField.id,
      '订单A更新',
      new Date(2026, 11, 28, 10, 30, 0),
    )
    records = doc.tables[0]!.records
    expect(records[0]!.cells[titleField.id]).toBe('订单A更新')
    expect(records[0]!.cells[autoField.id]).toBe('1')
    expect(records[0]!.cells[createdField.id]).toBe('2026-12-28 09:10:00')
    expect(records[0]!.cells[updatedField.id]).toBe('2026-12-28 10:30:00')
    expect(records[1]!.cells[updatedField.id]).toBe('2026-12-28 09:10:00')

    // 系统字段拒绝手动写入，也不会因手动写入刷新更新时间。
    doc = updateBitableCell(doc, tableId, firstId, autoField.id, '999', new Date(2026, 11, 28, 11, 0, 0))
    expect(doc.tables[0]!.records[0]!.cells[autoField.id]).toBe('1')

    // 复制记录：副本分配新编号并刷新创建/更新时间。
    doc = duplicateBitableRecords(doc, tableId, [firstId], new Date(2026, 11, 28, 11, 30, 0))
    const copy = doc.tables[0]!.records.at(-1)!
    expect(copy.cells[autoField.id]).toBe('4')
    expect(copy.cells[createdField.id]).toBe('2026-12-28 11:30:00')
    expect(copy.cells[updatedField.id]).toBe('2026-12-28 11:30:00')

    // 表单提交与 CSV 导入同样自动分配编号并写入时间。
    doc = addBitableView(doc, tableId, 'form')
    const form = doc.tables[0]!.views.at(-1)!
    const submitted = submitBitableForm(
      doc,
      tableId,
      form.id,
      { [titleField.id]: '表单订单' },
      new Date(2026, 11, 28, 12, 0, 0),
    )
    const formRecord = submitted.doc.tables[0]!.records.at(-1)!
    expect(formRecord.cells[autoField.id]).toBe('5')
    expect(formRecord.cells[createdField.id]).toBe('2026-12-28 12:00:00')
    expect(formRecord.cells[updatedField.id]).toBe('2026-12-28 12:00:00')
    const imported = importBitableCsv(
      submitted.doc,
      tableId,
      '任务名称\nCSV订单',
      new Date(2026, 11, 28, 13, 0, 0),
    )
    const csvRecord = imported.doc.tables[0]!.records.at(-1)!
    expect(csvRecord.cells[autoField.id]).toBe('6')
    expect(csvRecord.cells[createdField.id]).toBe('2026-12-28 13:00:00')
    expect(csvRecord.cells[updatedField.id]).toBe('2026-12-28 13:00:00')

    // 序列化/解析保留系统字段类型和值；系统字段不再进入表单可选字段。
    const persisted = parseBitable(serializeBitable(imported.doc))
    const persistedTable = persisted.tables[0]!
    expect(persistedTable.fields.map((item) => item.type)).toEqual(
      expect.arrayContaining(['auto_number', 'created_time', 'updated_time']),
    )
    expect(persistedTable.records[0]!.cells[autoField.id]).toBe('1')
    expect(persistedTable.records[0]!.cells[createdField.id]).toBe('2026-12-28 09:10:00')
    expect(persistedTable.records[0]!.cells[updatedField.id]).toBe('2026-12-28 10:30:00')
    expect(persistedTable.records.at(-1)!.cells[autoField.id]).toBe('6')
    const savedForm = persistedTable.views.find((view) => view.type === 'form')!
    expect(sanitizeBitableFormConfig(savedForm.formConfig, persistedTable.fields).fieldIds ?? []).not.toContain(
      autoField.id,
    )

    // 普通字段转为系统字段时自动补齐现有记录。
    let converted = addBitableField(persisted, tableId, '转换编号', 'text')
    const convertField = converted.tables[0]!.fields.at(-1)!
    converted = updateBitableField(
      converted,
      tableId,
      convertField.id,
      { type: 'auto_number' },
      new Date(2026, 11, 28, 14, 0, 0),
    )
    expect(converted.tables[0]!.records.map((record) => record.cells[convertField.id])).toEqual([
      '1',
      '2',
      '3',
      '4',
      '5',
      '6',
    ])
  })

  it('条件格式：单元格与整行着色、空值不命中、持久化、复制视图与非法规则清理', () => {
    let doc = createBitableDoc('条件格式')
    const tableId = doc.tables[0]!.id
    const field = (name: string) => doc.tables[0]!.fields.find((item) => item.name === name)!
    const titleField = field('任务名称')
    const statusField = field('状态')
    doc = addBitableRecord(doc, tableId)
    doc = addBitableRecord(doc, tableId)
    const firstId = doc.tables[0]!.records[0]!.id
    const secondId = doc.tables[0]!.records[1]!.id
    doc = updateBitableCell(doc, tableId, firstId, titleField.id, '紧急订单')
    doc = updateBitableCell(doc, tableId, firstId, statusField.id, '进行中')
    doc = updateBitableCell(doc, tableId, secondId, titleField.id, '普通订单')
    doc = updateBitableCell(doc, tableId, secondId, statusField.id, '已完成')
    const viewId = doc.tables[0]!.views[0]!.id
    const danger = {
      id: 'cfm_danger',
      fieldId: statusField.id,
      operator: 'equals' as const,
      value: '进行中',
      style: 'danger' as const,
    }
    const rowWarning = {
      id: 'cfm_row',
      fieldId: titleField.id,
      operator: 'contains' as const,
      value: '紧急',
      style: 'warning' as const,
      scope: 'row' as const,
    }
    const blankValue = {
      id: 'cfm_blank',
      fieldId: statusField.id,
      operator: 'equals' as const,
      value: '   ',
      style: 'success' as const,
    }
    doc = updateBitableView(doc, tableId, viewId, {
      conditionalFormats: [danger, rowWarning, blankValue],
    })
    const view = doc.tables[0]!.views[0]!
    expect(view.conditionalFormats).toHaveLength(3)
    expect(view.conditionalFormats![0]).toMatchObject({ fieldId: statusField.id, style: 'danger' })
    expect(view.conditionalFormats![1]).toMatchObject({ scope: 'row', style: 'warning' })

    // 第一条记录整行 warning，状态单元格命中 danger；空值规则不命中。
    let styles = bitableConditionalFormatStyles(
      doc.tables[0]!,
      doc.tables[0]!.records[0]!,
      view.conditionalFormats,
      doc,
    )
    expect(styles.row).toBe('warning')
    expect(styles.cells[statusField.id]).toBe('danger')
    expect(styles.cells[titleField.id]).toBeUndefined()
    // 第二条记录没有命中任何规则。
    styles = bitableConditionalFormatStyles(
      doc.tables[0]!,
      doc.tables[0]!.records[1]!,
      view.conditionalFormats,
      doc,
    )
    expect(styles.row).toBeUndefined()
    expect(styles.cells).toEqual({})
    // 状态改为进行中后单元格命中 danger，且多条单元格规则先匹配先生效。
    let active = updateBitableCell(doc, tableId, secondId, statusField.id, '进行中')
    active = updateBitableView(active, tableId, viewId, {
      conditionalFormats: [
        ...view.conditionalFormats!,
        {
          id: 'cfm_after',
          fieldId: statusField.id,
          operator: 'equals',
          value: '进行中',
          style: 'info',
        },
      ],
    })
    styles = bitableConditionalFormatStyles(
      active.tables[0]!,
      active.tables[0]!.records[1]!,
      active.tables[0]!.views[0]!.conditionalFormats,
      active,
    )
    expect(styles.cells[statusField.id]).toBe('danger')

    // 条件格式随文件持久化，复制视图时生成新的规则 ID。
    const persisted = parseBitable(serializeBitable(active))
    expect(persisted.tables[0]!.views[0]!.conditionalFormats).toEqual(
      active.tables[0]!.views[0]!.conditionalFormats,
    )
    const duplicated = duplicateBitableView(persisted, tableId, viewId)
    const copyView = duplicated.tables[0]!.views.at(-1)!
    expect(copyView.conditionalFormats).toHaveLength(4)
    expect(copyView.conditionalFormats!.map((format) => format.id)).not.toContain('cfm_danger')
    expect(copyView.conditionalFormats![0]).toMatchObject({
      fieldId: statusField.id,
      operator: 'equals',
      value: '进行中',
      style: 'danger',
    })

    // 非法字段丢弃，非法样式/运算符回退默认值；规则数量上限 10 条。
    const cleaned = sanitizeBitableConditionalFormats(
      [
        { fieldId: 'missing' },
        { fieldId: statusField.id, operator: 'bad', style: 'bad', value: ' 进行中 ' },
        { fieldId: titleField.id, value: '订单' },
      ],
      doc.tables[0]!.fields,
    )
    expect(cleaned).toHaveLength(2)
    expect(cleaned[0]).toMatchObject({
      fieldId: statusField.id,
      operator: 'contains',
      style: 'danger',
      value: '进行中',
    })
    expect(cleaned[0]!.scope).toBeUndefined()
    const many = sanitizeBitableConditionalFormats(
      Array.from({ length: 15 }, () => ({ fieldId: statusField.id, operator: 'contains', value: 'x' })),
      doc.tables[0]!.fields,
    )
    expect(many).toHaveLength(BITABLE_CONDITIONAL_FORMATS_MAX)
    expect(createBitableConditionalFormat(doc.tables[0]!.fields)).toMatchObject({
      fieldId: statusField.id,
      operator: 'contains',
      style: 'danger',
    })
    expect(createBitableConditionalFormat([])).toBeNull()
    // 传入 null 清空该视图的条件格式。
    const cleared = updateBitableView(active, tableId, viewId, { conditionalFormats: null })
    expect(cleared.tables[0]!.views[0]!.conditionalFormats).toBeUndefined()
  })

  it('查找引用与汇总统计字段：跟随关联记录计算、支持聚合、查询导出与持久化清理', () => {
    let doc = createBitableDoc('关联计算')
    const ordersId = doc.tables[0]!.id
    doc = addBitableTable(doc, '客户档案')
    const customersId = doc.tables[1]!.id
    doc = addBitableField(doc, customersId, '预算', 'number')
    const customerTitle = doc.tables[1]!.fields.find((field) => field.name === '任务名称')!
    const budgetField = doc.tables[1]!.fields.find((field) => field.name === '预算')!
    doc = addBitableRecord(doc, customersId)
    const customerRecordId = doc.tables[1]!.records[0]!.id
    doc = updateBitableCell(doc, customersId, customerRecordId, customerTitle.id, '客户甲')
    doc = updateBitableCell(doc, customersId, customerRecordId, budgetField.id, '1200')

    doc = addBitableField(doc, ordersId, '所属客户', 'link', [], '', customersId)
    const linkField = doc.tables[0]!.fields.find((field) => field.name === '所属客户')!
    doc = addBitableField(doc, ordersId, '客户名称', 'lookup', [], '', '', {
      lookupLinkFieldId: linkField.id,
      lookupTargetFieldId: customerTitle.id,
    })
    const lookupField = doc.tables[0]!.fields.find((field) => field.name === '客户名称')!
    doc = addBitableField(doc, ordersId, '客户预算', 'rollup', [], '', '', {
      lookupLinkFieldId: linkField.id,
      lookupTargetFieldId: budgetField.id,
      rollupFunction: 'sum',
    })
    const rollupField = doc.tables[0]!.fields.find((field) => field.name === '客户预算')!
    doc = addBitableField(doc, ordersId, '关联客户数', 'rollup', [], '', '', {
      lookupLinkFieldId: linkField.id,
      lookupTargetFieldId: customerTitle.id,
      rollupFunction: 'count',
    })
    const countField = doc.tables[0]!.fields.find((field) => field.name === '关联客户数')!

    doc = addBitableRecord(doc, ordersId)
    const orderId = doc.tables[0]!.records[0]!.id
    let orders = doc.tables[0]!
    let order = orders.records.find((record) => record.id === orderId)!
    expect(bitableResolvedText(orders, lookupField, order, doc)).toBe('')
    expect(bitableResolvedText(orders, rollupField, order, doc)).toBe('')
    expect(bitableResolvedText(orders, countField, order, doc)).toBe('0')

    doc = updateBitableCell(doc, ordersId, orderId, linkField.id, customerRecordId)
    orders = doc.tables[0]!
    order = orders.records.find((record) => record.id === orderId)!
    expect(bitableResolvedText(orders, lookupField, order, doc)).toBe('客户甲')
    expect(bitableResolvedText(orders, rollupField, order, doc)).toBe('1200')
    expect(bitableResolvedText(orders, countField, order, doc)).toBe('1')

    // 目标表字段更新后，查找引用与汇总统计实时跟随。
    doc = updateBitableCell(doc, customersId, customerRecordId, customerTitle.id, '客户乙')
    doc = updateBitableCell(doc, customersId, customerRecordId, budgetField.id, '2500.5')
    orders = doc.tables[0]!
    order = orders.records.find((record) => record.id === orderId)!
    expect(bitableResolvedText(orders, lookupField, order, doc)).toBe('客户乙')
    expect(bitableResolvedText(orders, rollupField, order, doc)).toBe('2500.5')
    for (const fn of ['avg', 'min', 'max'] as const) {
      doc = updateBitableField(doc, ordersId, rollupField.id, { rollupFunction: fn })
      orders = doc.tables[0]!
      order = orders.records.find((record) => record.id === orderId)!
      expect(bitableResolvedText(orders, rollupField, order, doc)).toBe('2500.5')
    }
    doc = updateBitableField(doc, ordersId, rollupField.id, { rollupFunction: 'sum' })

    // 查询、筛选、CSV 导出与纯文本都使用计算后的值；关联字段导出为标题。
    orders = doc.tables[0]!
    expect(queryBitableRecords(orders, orders.views[0], '客户乙', doc).map((r) => r.id)).toContain(
      orderId,
    )
    expect(
      filterBitableRecords(
        orders,
        { conditions: [{ fieldId: rollupField.id, operator: 'equals', value: '2500.5' }] },
        doc,
      ).map((r) => r.id),
    ).toContain(orderId)
    const csv = bitableTableToCsv(orders, orders.records, doc)
    expect(csv).toContain('客户乙')
    expect(csv).toContain('2500.5')
    expect(csv).not.toContain(customerRecordId)
    expect(bitableToPlainText(doc)).toContain('客户乙')

    // 持久化保留类型与配置，重新解析后仍可计算。
    const roundTripped = parseBitable(serializeBitable(doc))
    const savedLookup = roundTripped.tables[0]!.fields.find((field) => field.id === lookupField.id)!
    expect(savedLookup).toMatchObject({
      type: 'lookup',
      lookupLinkFieldId: linkField.id,
      lookupTargetFieldId: customerTitle.id,
    })
    const savedRollup = roundTripped.tables[0]!.fields.find((field) => field.id === rollupField.id)!
    expect(savedRollup).toMatchObject({
      type: 'rollup',
      lookupLinkFieldId: linkField.id,
      lookupTargetFieldId: budgetField.id,
      rollupFunction: 'sum',
    })
    expect(
      bitableResolvedText(
        roundTripped.tables[0]!,
        savedLookup,
        roundTripped.tables[0]!.records.find((record) => record.id === orderId)!,
        roundTripped,
      ),
    ).toBe('客户乙')

    // 删除来源关联字段或目标表被引用字段后，自动清理对应配置。
    const withoutLink = removeBitableField(roundTripped, ordersId, linkField.id)
    const orphanLookup = withoutLink.tables[0]!.fields.find((field) => field.id === lookupField.id)!
    expect(orphanLookup.lookupLinkFieldId).toBeUndefined()
    expect(orphanLookup.lookupTargetFieldId).toBeUndefined()
    const withoutBudget = removeBitableField(roundTripped, customersId, budgetField.id)
    const clearedRollup = withoutBudget.tables[0]!.fields.find((field) => field.id === rollupField.id)!
    expect(clearedRollup.lookupLinkFieldId).toBe(linkField.id)
    expect(clearedRollup.lookupTargetFieldId).toBeUndefined()
  })

  it('多记录关联与双向关联：多选目标记录、反向字段同步、查找汇总适配与删除清理', () => {
    let doc = createBitableDoc('多记录关联')
    const tasksId = doc.tables[0]!.id
    doc = addBitableTable(doc, '客户档案')
    const customersId = doc.tables[1]!.id
    const customerTitle = doc.tables[1]!.fields.find((field) => field.name === '任务名称')!
    doc = addBitableField(doc, customersId, '预算', 'number')
    const budgetField = doc.tables[1]!.fields.find((field) => field.name === '预算')!
    doc = addBitableRecord(doc, customersId)
    doc = addBitableRecord(doc, customersId)
    const customer1 = doc.tables[1]!.records[0]!.id
    const customer2 = doc.tables[1]!.records[1]!.id
    doc = updateBitableCell(doc, customersId, customer1, customerTitle.id, '客户甲')
    doc = updateBitableCell(doc, customersId, customer1, budgetField.id, '100')
    doc = updateBitableCell(doc, customersId, customer2, customerTitle.id, '客户乙')
    doc = updateBitableCell(doc, customersId, customer2, budgetField.id, '300')

    doc = addBitableField(doc, tasksId, '关联客户', 'link', [], '', customersId, {}, {
      linkMultiple: true,
      linkBidirectional: true,
    })
    const linkField = doc.tables[0]!.fields.find((field) => field.name === '关联客户')!
    expect(linkField.linkMultiple).toBe(true)
    expect(linkField.linkReverseFieldId).toBeTruthy()
    const reverseField = doc.tables[1]!.fields.find(
      (field) => field.id === linkField.linkReverseFieldId,
    )!
    expect(reverseField.type).toBe('link')
    expect(reverseField.linkTableId).toBe(tasksId)
    expect(reverseField.linkMultiple).toBe(true)
    expect(reverseField.linkReverseFieldId).toBe(linkField.id)

    doc = addBitableRecord(doc, tasksId)
    doc = addBitableRecord(doc, tasksId)
    const task1 = doc.tables[0]!.records[0]!.id
    const task2 = doc.tables[0]!.records[1]!.id
    const taskOf = (id: string) => doc.tables[0]!.records.find((record) => record.id === id)!
    const customerOf = (id: string) => doc.tables[1]!.records.find((record) => record.id === id)!
    expect(taskOf(task1).cells[linkField.id]).toEqual([])
    expect(customerOf(customer1).cells[reverseField.id]).toEqual([])

    // 多记录关联：一个任务可同时关联多个客户，反向字段自动写入任务 ID。
    doc = updateBitableCell(doc, tasksId, task1, linkField.id, [customer1, customer2])
    expect(taskOf(task1).cells[linkField.id]).toEqual([customer1, customer2])
    expect(customerOf(customer1).cells[reverseField.id]).toEqual([task1])
    expect(customerOf(customer2).cells[reverseField.id]).toEqual([task1])
    doc = updateBitableCell(doc, tasksId, task2, linkField.id, [customer1])
    expect(customerOf(customer1).cells[reverseField.id]).toEqual([task1, task2])
    expect(customerOf(customer2).cells[reverseField.id]).toEqual([task1])

    // 修改一侧的多记录关联会同步增删另一侧反向记录。
    doc = updateBitableCell(doc, tasksId, task1, linkField.id, [customer2])
    expect(customerOf(customer1).cells[reverseField.id]).toEqual([task2])
    expect(customerOf(customer2).cells[reverseField.id]).toEqual([task1])
    doc = updateBitableCell(doc, tasksId, task2, linkField.id, [customer2])
    expect(customerOf(customer1).cells[reverseField.id]).toEqual([])
    expect(customerOf(customer2).cells[reverseField.id]).toEqual([task1, task2])

    // 从反向字段取消关联，同样会回写来源任务的多记录关联。
    doc = updateBitableCell(doc, customersId, customer2, reverseField.id, [task1])
    expect(taskOf(task1).cells[linkField.id]).toEqual([customer2])
    expect(taskOf(task2).cells[linkField.id]).toEqual([])

    // 查找引用与汇总统计适配多条关联记录。
    doc = addBitableField(doc, tasksId, '客户名称', 'lookup', [], '', '', {
      lookupLinkFieldId: linkField.id,
      lookupTargetFieldId: customerTitle.id,
    })
    const lookupField = doc.tables[0]!.fields.find((field) => field.name === '客户名称')!
    doc = addBitableField(doc, tasksId, '预算合计', 'rollup', [], '', '', {
      lookupLinkFieldId: linkField.id,
      lookupTargetFieldId: budgetField.id,
      rollupFunction: 'sum',
    })
    const rollupField = doc.tables[0]!.fields.find((field) => field.name === '预算合计')!
    doc = addBitableField(doc, tasksId, '关联客户数', 'rollup', [], '', '', {
      lookupLinkFieldId: linkField.id,
      lookupTargetFieldId: customerTitle.id,
      rollupFunction: 'count',
    })
    const countField = doc.tables[0]!.fields.find((field) => field.name === '关联客户数')!
    doc = updateBitableCell(doc, tasksId, task2, linkField.id, [customer1, customer2])
    expect(bitableResolvedText(doc.tables[0]!, lookupField, taskOf(task2), doc)).toBe(
      '客户甲、客户乙',
    )
    expect(bitableLinkLabel(doc, linkField, taskOf(task2).cells[linkField.id])).toBe(
      '客户甲、客户乙',
    )
    expect(bitableResolvedText(doc.tables[0]!, rollupField, taskOf(task2), doc)).toBe('400')
    expect(bitableResolvedText(doc.tables[0]!, countField, taskOf(task2), doc)).toBe('2')
    expect(
      queryBitableRecords(doc.tables[0]!, doc.tables[0]!.views[0], '客户甲', doc).map(
        (record) => record.id,
      ),
    ).toContain(task2)
    const csv = bitableTableToCsv(doc.tables[0]!, doc.tables[0]!.records, doc)
    expect(csv).toContain('客户甲、客户乙')
    expect(csv).toContain('400')

    // 持久化保留多记录关联、双向字段与反向关联值。
    const roundTripped = parseBitable(serializeBitable(doc))
    const savedLink = roundTripped.tables[0]!.fields.find((field) => field.id === linkField.id)!
    expect(savedLink).toMatchObject({
      type: 'link',
      linkTableId: customersId,
      linkMultiple: true,
      linkReverseFieldId: reverseField.id,
    })
    const savedReverse = roundTripped.tables[1]!.fields.find((field) => field.id === reverseField.id)!
    expect(savedReverse).toMatchObject({
      type: 'link',
      linkTableId: tasksId,
      linkMultiple: true,
      linkReverseFieldId: linkField.id,
    })
    const savedTask2 = roundTripped.tables[0]!.records.find((record) => record.id === task2)!
    expect(savedTask2.cells[linkField.id]).toEqual([customer1, customer2])
    const savedRollup = roundTripped.tables[0]!.fields.find((field) => field.id === rollupField.id)!
    expect(
      bitableResolvedText(roundTripped.tables[0]!, savedRollup, savedTask2, roundTripped),
    ).toBe('400')

    // 删除目标记录：自动从所有单记录/多记录关联中清除悬空引用。
    const withoutCustomer1 = removeBitableRecord(roundTripped, customersId, customer1)
    const task2AfterDelete = withoutCustomer1.tables[0]!.records.find(
      (record) => record.id === task2,
    )!
    expect(task2AfterDelete.cells[linkField.id]).toEqual([customer2])
    const lookupAfterDelete = withoutCustomer1.tables[0]!.fields.find(
      (field) => field.id === lookupField.id,
    )!
    const rollupAfterDelete = withoutCustomer1.tables[0]!.fields.find(
      (field) => field.id === rollupField.id,
    )!
    expect(
      bitableResolvedText(withoutCustomer1.tables[0]!, lookupAfterDelete, task2AfterDelete, withoutCustomer1),
    ).toBe('客户乙')
    expect(
      bitableResolvedText(withoutCustomer1.tables[0]!, rollupAfterDelete, task2AfterDelete, withoutCustomer1),
    ).toBe('300')

    // 删除关联字段：双向两侧字段成对移除，依赖它的查找/汇总配置自动失效清理。
    const withoutLink = removeBitableField(roundTripped, tasksId, linkField.id)
    expect(withoutLink.tables[1]!.fields.some((field) => field.id === reverseField.id)).toBe(false)
    const orphanLookup = withoutLink.tables[0]!.fields.find((field) => field.id === lookupField.id)!
    expect(orphanLookup.lookupLinkFieldId).toBeUndefined()
    expect(orphanLookup.lookupTargetFieldId).toBeUndefined()
  })
  it('日历视图：按日期字段挂载记录，日期/标题字段配置可往返持久化', () => {
    let doc = createBitableDoc('日程管理')
    const tableId = doc.tables[0]!.id
    doc = addBitableField(doc, tableId, '截止日期', 'date')
    doc = addBitableField(doc, tableId, '负责人', 'single_select', ['小明', '小红'])
    let table = doc.tables[0]!
    const field = (name: string) => table.fields.find((item) => item.name === name)!
    doc = addBitableRecord(doc, tableId)
    const firstId = doc.tables[0]!.records.at(-1)!.id
    doc = updateBitableCell(doc, tableId, firstId, field('任务名称').id, '提交方案')
    doc = updateBitableCell(doc, tableId, firstId, field('截止日期').id, '2026-12-30')
    doc = addBitableRecord(doc, tableId)
    const secondId = doc.tables[0]!.records.at(-1)!.id
    doc = updateBitableCell(doc, tableId, secondId, field('任务名称').id, '客户回访')
    doc = updateBitableCell(doc, tableId, secondId, field('截止日期').id, '2026-12-28')
    doc = addBitableRecord(doc, tableId)
    const noDateId = doc.tables[0]!.records.at(-1)!.id
    doc = updateBitableCell(doc, tableId, noDateId, field('任务名称').id, '待排期')

    doc = addBitableView(doc, tableId, 'calendar')
    table = doc.tables[0]!
    const calendarView = table.views.find((view) => view.type === 'calendar')!
    expect(calendarView.name).toBe('日历视图')
    expect(calendarView.calendarDateFieldId).toBe(field('截止日期').id)
    expect(calendarView.calendarTitleFieldId).toBe(field('任务名称').id)
    const calendar = buildBitableCalendar(table, table.records, calendarView)
    expect(calendar.items.map((item) => [item.title, item.date])).toEqual([
      ['客户回访', '2026-12-28'],
      ['提交方案', '2026-12-30'],
    ])

    doc = updateBitableView(doc, tableId, calendarView.id, {
      calendarTitleFieldId: field('负责人').id,
    })
    table = doc.tables[0]!
    doc = updateBitableCell(doc, tableId, firstId, field('负责人').id, '小明')
    table = doc.tables[0]!
    const parsed = parseBitable(serializeBitable(doc)).tables[0]!
    const parsedCalendar = parsed.views.find((view) => view.type === 'calendar')!
    expect(parsedCalendar.calendarDateFieldId).toBe(field('截止日期').id)
    expect(parsedCalendar.calendarTitleFieldId).toBe(field('负责人').id)
    const custom = buildBitableCalendar(
      table,
      table.records,
      table.views.find((view) => view.id === calendarView.id)!,
    )
    expect(custom.items.find((item) => item.recordId === firstId)?.title).toBe('小明')
    expect(custom.items.find((item) => item.recordId === noDateId)).toBeUndefined()
  })


  it('CSV 导入跳过无效数字与日期行，返回错误明细和可重试的错误行 CSV', () => {
    let doc = createBitableDoc('导入恢复')
    const tableId = doc.tables[0]!.id
    doc = addBitableField(doc, tableId, '工时', 'number')
    let table = doc.tables[0]!
    const hoursId = table.fields.find((field) => field.name === '工时')!.id
    const dateId = table.fields.find((field) => field.name === '截止日期')!.id
    const csv = [
      '任务名称,截止日期,工时',
      '有效任务,2026-12-28,3.5',
      '数字错误,2026-12-29,三小时',
      '日期错误,下周一,2',
    ].join('\r\n')
    const result = importBitableCsv(doc, tableId, csv)
    expect(result.addedRecords).toBe(1)
    expect(result.skippedRows).toBe(2)
    expect(result.issues).toEqual([
      { row: 3, column: '工时', reason: 'invalid_number' },
      { row: 4, column: '截止日期', reason: 'invalid_date' },
    ])
    expect(result.errorCsv.split('\r\n')).toEqual([
      '任务名称,截止日期,工时',
      '数字错误,2026-12-29,三小时',
      '日期错误,下周一,2',
    ])
    const next = result.doc.tables[0]!
    expect(next.records).toHaveLength(1)
    expect(next.records[0]!.cells[hoursId]).toBe('3.5')
    expect(next.records[0]!.cells[dateId]).toBe('2026-12-28')

    const allInvalid = importBitableCsv(doc, tableId, '任务名称,截止日期\r\n无效日期,不是日期')
    expect(allInvalid.addedRecords).toBe(0)
    expect(allInvalid.skippedRows).toBe(1)
    expect(allInvalid.doc.tables[0]!.records).toHaveLength(0)
    expect(allInvalid.errorCsv).toContain('无效日期,不是日期')
    expect(table.name).toBe('任务清单')
  })

  it('分页函数按页切片并在页码或每页条数越界时自动夹紧', () => {
    const records = Array.from({ length: 55 }, (_, index) => index + 1)
    expect(paginateBitableRecords(records, 1, 20)).toMatchObject({
      page: 1,
      pageCount: 3,
      pageSize: 20,
    })
    expect(paginateBitableRecords(records, 1, 20).items).toHaveLength(20)
    expect(paginateBitableRecords(records, 2, 20).items[0]).toBe(21)
    expect(paginateBitableRecords(records, 3, 20).items).toEqual([41, 42, 43, 44, 45, 46, 47, 48, 49, 50, 51, 52, 53, 54, 55])
    expect(paginateBitableRecords(records, 99, 20).page).toBe(3)
    expect(paginateBitableRecords(records, 0, 20).page).toBe(1)
    expect(paginateBitableRecords(records, 2, 0)).toEqual({ items: [2], page: 2, pageCount: 55, pageSize: 1 })
    expect(paginateBitableRecords([], 1, 50)).toEqual({ items: [], page: 1, pageCount: 1, pageSize: 50 })
  })

  it('批量修改多条记录同一字段，忽略未知记录与不可写字段', () => {
    let doc = createBitableDoc('批量修改')
    const tableId = doc.tables[0]!.id
    const nameField = doc.tables[0]!.fields.find((field) => field.name === '任务名称')!
    for (const name of ['甲', '乙', '丙']) {
      doc = addBitableRecord(doc, tableId)
      const recordId = doc.tables[0]!.records.at(-1)!.id
      doc = updateBitableCell(doc, tableId, recordId, nameField.id, name)
    }
    doc = addBitableField(doc, tableId, '双倍工时', 'formula', [], '1')
    const formulaField = doc.tables[0]!.fields.find((field) => field.name === '双倍工时')!
    const ids = doc.tables[0]!.records.map((record) => record.id)
    const changed = updateBitableRecordsCell(
      doc,
      tableId,
      [ids[0]!, ids[2]!, 'missing'],
      nameField.id,
      '已处理',
    )
    expect(changed.tables[0]!.records.map((record) => record.cells[nameField.id])).toEqual([
      '已处理',
      '乙',
      '已处理',
    ])
    expect(updateBitableRecordsCell(doc, tableId, ids, formulaField.id, '3')).toBe(doc)
    expect(updateBitableRecordsCell(doc, tableId, [], nameField.id, '无')).toBe(doc)
    expect(updateBitableRecordsCell(doc, 'missing', ids, nameField.id, '无')).toBe(doc)
  })

  it('视图可持久化隐藏字段与行高，并清理非法字段且保留至少一个可见字段', () => {
    let doc = createBitableDoc('视图显示设置')
    const tableId = doc.tables[0]!.id
    doc = addBitableField(doc, tableId, '备注', 'text')
    const table = doc.tables[0]!
    const viewId = table.views[0]!.id
    const statusField = table.fields.find((field) => field.name === '状态')!
    const noteField = table.fields.find((field) => field.name === '备注')!
    doc = updateBitableView(doc, tableId, viewId, {
      hiddenFieldIds: [statusField.id, 'missing', statusField.id],
      rowHeight: 'tall',
    })
    doc = updateBitableView(doc, tableId, viewId, { hiddenFieldIds: [statusField.id, 'missing', statusField.id] })
    const parsed = parseBitable(serializeBitable(doc))
    const view = parsed.tables[0]!.views[0]!
    expect(view.hiddenFieldIds).toEqual([statusField.id])
    expect(view.rowHeight).toBe('tall')

    const allHidden = updateBitableView(doc, tableId, viewId, {
      hiddenFieldIds: table.fields.map((field) => field.id),
    })
    const hidden = allHidden.tables[0]!.views[0]!.hiddenFieldIds ?? []
    expect(hidden).toHaveLength(Math.max(0, table.fields.length - 1))
    expect(hidden).not.toContain('missing')

    const cleared = updateBitableView(doc, tableId, viewId, {
      hiddenFieldIds: null,
      rowHeight: null,
    })
    const clearedView = cleared.tables[0]!.views[0]!
    expect(clearedView.hiddenFieldIds).toBeUndefined()
    expect(clearedView.rowHeight).toBeUndefined()
    expect(noteField.id).not.toBe(statusField.id)
  })

  it('视图可持久化冻结首列并随复制保留、清空后移除', () => {
    let doc = createBitableDoc('冻结首列')
    const tableId = doc.tables[0]!.id
    const viewId = doc.tables[0]!.views[0]!.id
    doc = updateBitableView(doc, tableId, viewId, { freezeFirstColumn: true })
    expect(parseBitable(serializeBitable(doc)).tables[0]!.views[0]!.freezeFirstColumn).toBe(true)
    const copied = duplicateBitableView(doc, tableId, viewId)
    const copiedView = copied.tables[0]!.views[1]!
    expect(copiedView.freezeFirstColumn).toBe(true)
    expect(copiedView.id).not.toBe(viewId)
    const cleared = updateBitableView(doc, tableId, viewId, { freezeFirstColumn: null })
    expect(cleared.tables[0]!.views[0]!.freezeFirstColumn).toBeUndefined()
  })

  it('视图可持久化自定义字段顺序并随复制保留、清理非法顺序', () => {
    let doc = createBitableDoc('字段顺序')
    const tableId = doc.tables[0]!.id
    const viewId = doc.tables[0]!.views[0]!.id
    const fields = doc.tables[0]!.fields
    const first = fields[0]!
    const second = fields[1]!
    const restIds = fields.slice(2).map((field) => field.id)
    doc = updateBitableView(doc, tableId, viewId, {
      fieldOrder: [second.id, first.id, 'missing', second.id],
    })
    const parsed = parseBitable(serializeBitable(doc))
    const view = parsed.tables[0]!.views[0]!
    expect(view.fieldOrder).toEqual([second.id, first.id, ...restIds])
    expect(
      orderedBitableFields(parsed.tables[0]!.fields, view.fieldOrder)
        .slice(0, 2)
        .map((field) => field.id),
    ).toEqual([second.id, first.id])
    const moved = moveBitableFieldOrder(parsed.tables[0]!.fields, view.fieldOrder, first.id, 'up')
    expect(moved[0]).toBe(first.id)
    const copied = duplicateBitableView(doc, tableId, viewId)
    expect(copied.tables[0]!.views[1]!.fieldOrder).toEqual([second.id, first.id, ...restIds])
    const cleared = updateBitableView(doc, tableId, viewId, { fieldOrder: null })
    expect(cleared.tables[0]!.views[0]!.fieldOrder).toBeUndefined()
    const defaultOrder = updateBitableView(doc, tableId, viewId, {
      fieldOrder: fields.map((field) => field.id),
    })
    expect(defaultOrder.tables[0]!.views[0]!.fieldOrder).toBeUndefined()
  })

  it('视图可持久化列宽并限制范围、清理非法字段、默认宽度不落盘且随复制保留', () => {
    let doc = createBitableDoc('列宽设置')
    const tableId = doc.tables[0]!.id
    const viewId = doc.tables[0]!.views[0]!.id
    const first = doc.tables[0]!.fields[0]!
    const second = doc.tables[0]!.fields[1]!
    doc = updateBitableView(doc, tableId, viewId, {
      columnWidths: { [first.id]: 260, [second.id]: 10, missing: 300 },
    })
    const parsed = parseBitable(serializeBitable(doc))
    expect(parsed.tables[0]!.views[0]!.columnWidths).toEqual({
      [first.id]: 260,
      [second.id]: 80,
    })
    const widened = updateBitableView(doc, tableId, viewId, {
      columnWidths: { [second.id]: 5000 },
    })
    expect(widened.tables[0]!.views[0]!.columnWidths).toEqual({
      [first.id]: 260,
      [second.id]: 640,
    })
    const copied = duplicateBitableView(widened, tableId, viewId)
    expect(copied.tables[0]!.views[1]!.columnWidths).toEqual({
      [first.id]: 260,
      [second.id]: 640,
    })
    const defaulted = updateBitableView(widened, tableId, viewId, {
      columnWidths: { [first.id]: 160 },
    })
    expect(defaulted.tables[0]!.views[0]!.columnWidths).toEqual({ [second.id]: 640 })
    const clearedOne = updateBitableView(defaulted, tableId, viewId, {
      columnWidths: { [second.id]: null },
    })
    expect(clearedOne.tables[0]!.views[0]!.columnWidths).toBeUndefined()
    const clearedAll = updateBitableView(widened, tableId, viewId, { columnWidths: null })
    expect(clearedAll.tables[0]!.views[0]!.columnWidths).toBeUndefined()
  })

  it('网格视图支持按任意字段分组并持久化折叠分组，看板仍只允许单选分组', () => {
    let doc = createBitableDoc('网格分组')
    const tableId = doc.tables[0]!.id
    const viewId = doc.tables[0]!.views[0]!.id
    const fields = doc.tables[0]!.fields
    const nameField = fields.find((field) => field.name === '任务名称')!
    const statusField = fields.find((field) => field.name === '状态')!
    doc = updateBitableView(doc, tableId, viewId, {
      groupBy: nameField.id,
      collapsedGroupKeys: ['任务甲', '任务甲', ''],
    })
    const parsed = parseBitable(serializeBitable(doc))
    const view = parsed.tables[0]!.views[0]!
    expect(view.groupBy).toBe(nameField.id)
    expect(view.collapsedGroupKeys).toEqual(['任务甲', ''])
    const copied = duplicateBitableView(doc, tableId, viewId)
    expect(copied.tables[0]!.views[1]!.collapsedGroupKeys).toEqual(['任务甲', ''])
    const cleared = updateBitableView(doc, tableId, viewId, {
      groupBy: null,
      collapsedGroupKeys: null,
    })
    expect(cleared.tables[0]!.views[0]!.groupBy).toBeUndefined()
    expect(cleared.tables[0]!.views[0]!.collapsedGroupKeys).toBeUndefined()

    for (const name of ['任务甲', '任务乙', '任务甲']) {
      doc = addBitableRecord(doc, tableId)
      const recordId = doc.tables[0]!.records.at(-1)!.id
      doc = updateBitableCell(doc, tableId, recordId, nameField.id, name)
    }
    const table = doc.tables[0]!
    const groups = groupBitableRecords(table, table.records, nameField.id)
    expect(groups.map((group) => group.key)).toEqual(['任务甲', '任务乙'])
    expect(groups.map((group) => group.records.length)).toEqual([2, 1])

    const kanban = updateBitableView(doc, tableId, viewId, {
      type: 'kanban',
      groupBy: nameField.id,
    })
    expect(kanban.tables[0]!.views[0]!.groupBy).toBe(statusField.id)
  })

  it('字段说明：更新/截断 200 字/清空删除/序列化往返保留', () => {
    let doc = createBitableDoc('字段说明')
    const tableId = doc.tables[0]!.id
    const field = doc.tables[0]!.fields[0]!
    doc = updateBitableField(doc, tableId, field.id, { description: '  填写任务的全称  ' })
    expect(doc.tables[0]!.fields[0]!.description).toBe('填写任务的全称')
    const round = parseBitable(serializeBitable(doc))
    expect(round.tables[0]!.fields[0]!.description).toBe('填写任务的全称')
    const long = '说'.repeat(260)
    doc = updateBitableField(doc, tableId, field.id, { description: long })
    expect(doc.tables[0]!.fields[0]!.description).toHaveLength(200)
    const cleared = updateBitableField(doc, tableId, field.id, { description: '   ' })
    expect(cleared.tables[0]!.fields[0]!.description).toBeUndefined()
    const parsedCleared = parseBitable(serializeBitable(cleared))
    expect(parsedCleared.tables[0]!.fields[0]!.description).toBeUndefined()
  })

  it('复制字段：副本紧随原字段、名称去重、选项独立拷贝并复制记录值', () => {
    let doc = createBitableDoc('复制字段')
    const tableId = doc.tables[0]!.id
    const status = doc.tables[0]!.fields[1]!
    doc = addBitableRecord(doc, tableId)
    const recordId = doc.tables[0]!.records[0]!.id
    doc = updateBitableCell(doc, tableId, recordId, status.id, '进行中')
    doc = duplicateBitableField(doc, tableId, status.id)
    const fields = doc.tables[0]!.fields
    const sourceIndex = fields.findIndex((field) => field.id === status.id)
    const copy = fields[sourceIndex + 1]!
    expect(copy.name).toBe('状态 副本')
    expect(copy.id).not.toBe(status.id)
    expect(copy.type).toBe('single_select')
    expect(copy.options).toEqual(status.options)
    expect(copy.options).not.toBe(status.options)
    expect(doc.tables[0]!.records[0]!.cells[copy.id]).toBe('进行中')
    doc = duplicateBitableField(doc, tableId, status.id)
    expect(doc.tables[0]!.fields.map((field) => field.name)).toContain('状态 副本 2')
    expect(duplicateBitableField(doc, tableId, 'missing')).toEqual(doc)
  })

  it('人员字段：支持多成员、文本转换、CSV 导入导出与序列化往返', () => {
    expect(BITABLE_FIELD_TYPES).toContain('person')
    let doc = createBitableDoc('人员字段表')
    const tableId = doc.tables[0]!.id
    doc = addBitableField(doc, tableId, '参与人', 'person', ['张三', '李四', '王五'])
    let table = doc.tables[0]!
    const personField = table.fields.find((field) => field.name === '参与人')!
    expect(personField.type).toBe('person')
    expect(personField.options).toEqual(['张三', '李四', '王五'])

    doc = addBitableRecord(doc, tableId)
    const recordId = doc.tables[0]!.records[0]!.id
    expect(doc.tables[0]!.records[0]!.cells[personField.id]).toEqual([])
    doc = updateBitableCell(doc, tableId, recordId, personField.id, ['张三', '王五'])
    table = doc.tables[0]!
    expect(table.records[0]!.cells[personField.id]).toEqual(['张三', '王五'])
    expect(bitableResolvedText(table, personField, table.records[0]!, doc)).toBe('张三、王五')

    const round = parseBitable(serializeBitable(doc))
    const roundField = round.tables[0]!.fields.find((field) => field.name === '参与人')!
    expect(roundField.type).toBe('person')
    expect(roundField.options).toEqual(['张三', '李四', '王五'])
    expect(round.tables[0]!.records[0]!.cells[roundField.id]).toEqual(['张三', '王五'])
    expect(bitableTableToCsv(round.tables[0]!)).toContain('张三、王五')

    // 已有人员字段导入 CSV：顿号分隔的新成员会并入成员名单
    let csvDoc = createBitableDoc('导入')
    const csvTableId = csvDoc.tables[0]!.id
    csvDoc = addBitableField(csvDoc, csvTableId, '参与人', 'person', ['张三'])
    const importedCsv = importBitableCsv(csvDoc, csvTableId, '参与人\n张三、王五')
    const csvTable = importedCsv.doc.tables[0]!
    const csvField = csvTable.fields.find((field) => field.name === '参与人')!
    expect(csvTable.records[0]!.cells[csvField.id]).toEqual(['张三', '王五'])
    expect(csvField.options).toEqual(['张三', '王五'])

    // 文本字段转人员字段：按分隔符拆分已填写的成员
    let convertDoc = createBitableDoc('转换')
    const convertTableId = convertDoc.tables[0]!.id
    const titleField = convertDoc.tables[0]!.fields[0]!
    convertDoc = addBitableRecord(convertDoc, convertTableId)
    const convertRecordId = convertDoc.tables[0]!.records[0]!.id
    convertDoc = updateBitableCell(convertDoc, convertTableId, convertRecordId, titleField.id, '张三、李四')
    convertDoc = updateBitableField(convertDoc, convertTableId, titleField.id, { type: 'person' })
    const converted = convertDoc.tables[0]!.fields[0]!
    expect(converted.type).toBe('person')
    expect(converted.options).toEqual(['成员一', '成员二'])
    expect(convertDoc.tables[0]!.records[0]!.cells[titleField.id]).toEqual(['张三', '李四'])
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
