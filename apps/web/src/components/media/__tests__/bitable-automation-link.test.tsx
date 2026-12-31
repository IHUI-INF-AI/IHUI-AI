import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

const MESSAGES: Record<string, string> = {
  bitableTables: '数据表',
  bitableTableName: '数据表名称',
  bitableNewTable: '新建数据表',
  bitableDeleteTable: '删除数据表',
  bitableAddField: '添加字段',
  bitableFieldName: '字段名称',
  bitableFieldType: '字段类型',
  bitableFieldTypeText: '文本',
  bitableFieldTypeNumber: '数字',
  bitableFieldTypeSingleSelect: '单选',
  bitableFieldTypeMultiSelect: '多选',
  bitableFieldTypeDate: '日期',
  bitableFieldTypeCheckbox: '复选框',
  bitableFieldTypeAttachment: '附件',
  bitableFieldTypeFormula: '公式',
  bitableFieldOptions: '选项',
  bitableFieldFormula: '公式',
  bitableFieldFormulaPlaceholder: '输入公式',
  bitableFieldRequired: '请填写字段名称',
  bitableDeleteField: '删除字段',
  bitableAddRecord: '添加记录',
  bitableDeleteRecord: '删除记录',
  bitableEmptyRecords: '暂无记录',
  bitableNoOptions: '未选择',
  bitableAttachmentPlaceholder: '每行一个附件',
  bitableUntitledRecord: '未命名记录',
  bitableSave: '保存多维表格',
  bitableCancel: '取消',
  bitableUnsaved: '有未保存的修改',
  bitableViews: '视图',
  bitableViewName: '视图名称',
  bitableViewGrid: '表格视图',
  bitableViewKanban: '看板视图',
  bitableViewGantt: '甘特视图',
  bitableViewCalendar: '日历视图',
  bitableCalendarDate: '日期字段',
  bitableCalendarTitle: '标题字段',
  bitableCalendarDefaultTitle: '默认记录标题',
  bitableCalendarToday: '今天',
  bitableCalendarPrev: '上个月',
  bitableCalendarNext: '下个月',
  bitableCalendarWeekdays: '日 一 二 三 四 五 六',
  bitableCalendarNoDateField: '需要先添加日期字段才能使用日历视图',
  bitableCalendarEmpty: '暂无带日期的记录',
  bitableCalendarEventCount: '共 {count} 条',
  bitableViewPivot: '透视视图',
  bitableViewDashboard: '仪表盘视图',
  bitableViewForm: '表单视图',
  bitableViewType: '视图类型',
  bitableDeleteView: '删除视图',
  bitableDuplicateView: '复制视图',
  bitableMoveViewUp: '上移视图',
  bitableMoveViewDown: '下移视图',
  bitableVisibleCount: '显示 {visible} / {total} 条',
  bitablePageSize: '每页',
  bitablePageSizeOption: '{count} 条',
  bitablePagePrev: '上一页',
  bitablePageNext: '下一页',
  bitablePageInfo: '第 {page} / {total} 页',
  bitableSearchPlaceholder: '搜索记录',
  bitableFilterField: '筛选字段',
  bitableFilterNone: '不筛选',
  bitableFilterAdd: '添加筛选条件',
  bitableFilterValue: '筛选值',
  bitableFilterOp: '筛选条件',
  bitableFilterOpContains: '包含',
  bitableFilterRemove: '删除筛选条件',
  bitableSortField: '排序字段',
  bitableSortAdd: '添加排序条件',
  bitableSortNone: '不排序',
  bitableSortDirection: '排序方向',
  bitableSortAsc: '升序',
  bitableSortDesc: '降序',
  bitableSortRemove: '删除排序条件',
  bitableGroupBy: '看板分组',
  bitableUngrouped: '未分组',
  bitableNoMatchingRecords: '没有符合筛选条件的记录',
  bitableCheckbox: '复选框',
  bitableCheckedCount: '已勾选 {count} 项',
  bitableNumberSummary: '{name} 合计 {sum}',
  bitableExportCsv: '导出 CSV',
  bitableImportCsv: '导入 CSV',
  bitableCsvImportPartial: '已导入 {records} 条记录，跳过 {skipped} 条无效行',
  bitableCsvImportAllSkipped: '未导入任何记录，共 {skipped} 条无效行需要修正',
  bitableCsvImportIssueLine: '第 {row} 行「{column}」：{message}',
  bitableCsvImportMoreIssues: '另有 {count} 条错误',
  bitableCsvErrorInvalidNumber: '不是有效数字',
  bitableCsvErrorInvalidDate: '日期格式无法识别',
  bitableCsvDownloadErrors: '下载错误行 CSV',
  bitableCsvErrorsDownloaded: '错误行 CSV 已下载',
  bitableDashboardWidgets: '仪表盘组件',
  bitableDashboardChart: '图表类型',
  bitableDashboardChartKpi: '指标卡',
  bitableDashboardChartBar: '条形图',
  bitableDashboardChartPie: '饼图',
  bitableDashboardAdd: '添加组件',
  bitableDashboardNoGroupField: '暂无可分组字段',
  bitableFormDefaultTitle: '信息收集',
  bitableFormSubmit: '提交',
  bitableFormSuccess: '提交成功，感谢填写',
  bitableFormLimitReached: '记录数量已达上限，无法继续提交',
  bitableFormRequiredError: '请填写必填项',
  bitableFormEmptyFields: '表单尚未选择字段',
  bitableFormRequired: '必填',
  bitableFormFieldRequired: '请填写{name}',
  bitableFormReadonlyHint: '只读预览：进入编辑后可提交记录',
  bitableFormDesign: '表单设计',
  bitableFormTitleLabel: '表单标题',
  bitableFormDescriptionLabel: '表单说明',
  bitableFormDescriptionPlaceholder: '填写说明（可选）',
  bitableFormSubmitLabel: '提交按钮文案',
  bitableFormSuccessLabel: '提交成功提示',
  bitableFormFields: '展示字段',
  bitableSelectAllRecords: '全选当前记录',
  bitableSelectRecord: '选择第 {index} 条记录',
  bitableSelectedCount: '已选 {count} 条记录',
  bitableDuplicateRecords: '复制所选记录',
  bitableDeleteRecords: '删除所选记录',
  bitableClearSelection: '取消选择',
  bitableBatchEdit: '批量修改字段',
  bitableBatchField: '要修改的字段',
  bitableBatchValue: '批量修改值',
  bitableBatchApply: '应用到所选记录',
  bitableBatchApplied: '已修改 {count} 条记录',
  bitableFields: '显示字段',
  bitableFreezeFirstColumn: '冻结首列',
  bitableMoveFieldUp: '上移字段',
  bitableMoveFieldDown: '下移字段',
  bitableRowHeight: '行高',
  bitableRowHeightCompact: '紧凑',
  bitableRowHeightMedium: '适中',
  bitableRowHeightTall: '宽松',
  bitableUndo: '撤销',
  bitableRedo: '重做',
  bitableFilterAnd: '全部满足',
  bitableFilterOr: '任一满足',
  bitableConditionalFormats: '条件格式',
  bitableConditionalFormatsHint: '满足条件时自动给单元格或整行着色',
  bitableConditionalFormatAdd: '添加规则',
  bitableConditionalFormatEmpty: '暂无规则',
  bitableConditionalStyle: '样式',
  bitableConditionalStyleDanger: '红色提醒',
  bitableConditionalStyleWarning: '黄色提醒',
  bitableConditionalStyleSuccess: '绿色完成',
  bitableConditionalStyleInfo: '蓝色提示',
  bitableConditionalScope: '范围',
  bitableConditionalScopeCell: '当前单元格',
  bitableConditionalScopeRow: '整行',
  bitableConditionalFormatRemove: '删除规则',
  bitableFieldTypeLink: '关联记录',
  bitableFieldLinkTable: '关联数据表',
  bitableFieldLinkNoTable: '暂无可关联的数据表',
  bitableFieldLinkRequired: '请选择要关联的数据表',
  bitableLinkUnlinked: '未关联',
  bitableAutomations: '自动化规则',
  bitableAutomationAdd: '新增规则',
  bitableAutomationEmpty: '暂无自动化规则',
  bitableAutomationHint: '当记录满足条件时自动写入指定字段',
  bitableAutomationEnabled: '启用规则',
  bitableAutomationTrigger: '当',
  bitableAutomationTriggerField: '触发字段',
  bitableAutomationTriggerOperator: '触发条件',
  bitableAutomationAction: '则设置',
  bitableAutomationActionField: '写入字段',
  bitableAutomationDelete: '删除规则',
  bitableAutomationAddCondition: '添加条件',
  bitableAutomationRemoveCondition: '删除条件',
  bitableAutomationAddAction: '添加动作',
  bitableAutomationRemoveAction: '删除动作',
  bitableAutomationValue: '条件值',
  bitableAutomationYes: '是',
  bitableAutomationNo: '否',
  bitableAutomationValuePlaceholder: '请输入值',
  bitableAutomationTriggerEvent: '触发时机',
  bitableAutomationEventAny: '任意变更',
  bitableAutomationEventCreated: '新增记录时',
  bitableAutomationEventUpdated: '修改记录时',
  bitableAutomationEventFieldChanged: '指定字段变更时',
  bitableAutomationEventScheduled: '定时触发',
  bitableAutomationWatchedFields: '监听字段',
  bitableAutomationWatchedFieldsHint: '不勾选时任意字段变更都会触发',
  bitableAutomationSchedule: '执行周期',
  bitableAutomationScheduleHourly: '每小时',
  bitableAutomationScheduleDaily: '每天',
  bitableAutomationScheduleWeekly: '每周',
  bitableAutomationScheduleMonthly: '每月',
  bitableAutomationRunNow: '立即运行',
  bitableAutomationLastRun: '上次运行：{time}',
  bitableAutomationScheduleHint: '到点自动检查记录并执行，也可立即运行',
  bitableAutomationLogs: '执行记录',
  bitableAutomationLogsEmpty: '暂无执行记录',
  bitableAutomationLogFailed: '执行失败',
  bitableAutomationRetry: '重试',
  bitableAutomationLogAttempts: '第 {count} 次执行',
  bitableAutomationLogRule: '规则 {index}',
  bitableAutomationLogDeletedRule: '已删除规则',
  bitableAutomationLogDeletedRecord: '已删除记录',
  bitableAutomationLogDeletedField: '已删除字段',
  bitableFieldTypeLookup: '查找引用',
  bitableFieldTypeRollup: '汇总统计',
  bitableFieldTypeAutoNumber: '自动编号',
  bitableFieldTypeCreatedTime: '创建时间',
  bitableFieldTypeUpdatedTime: '更新时间',
  bitableSystemFieldHint: '系统自动维护，无需手动填写',
  bitableFieldLookupLink: '关联字段',
  bitableFieldLookupTarget: '引用字段',
  bitableFieldLookupNoLink: '当前数据表没有关联字段，请先创建关联记录字段',
  bitableFieldLookupRequired: '请选择关联字段和引用字段',
  bitableRollupFunction: '汇总方式',
  bitableFieldLinkMultiple: '允许多个记录',
  bitableFieldLinkBidirectional: '双向关联',
  bitablePivotCount: '计数',
  bitablePivotSum: '求和',
  bitablePivotAvg: '平均',
  bitablePivotMin: '最小',
  bitablePivotMax: '最大',
}

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string, values?: Record<string, unknown>) => {
    const template = MESSAGES[key] ?? key
    return values
      ? template.replace(/\{(\w+)\}/g, (_, name: string) => String(values[name] ?? `{${name}}`))
      : template
  },
}))

import { BitableEditPanel } from '../bitable-edit-panel'
import {
  addBitableAutomation,
  addBitableField,
  addBitableRecord,
  addBitableTable,
  createBitableDoc,
  parseBitable,
  removeBitableRecord,
  serializeBitable,
  updateBitableCell,
} from '../bitable-model'

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

describe('BitableGrid 自动化与关联字段', () => {
  it('支持创建关联记录字段、选择目标记录，并新增自动化规则随文件保存', async () => {
    let doc = createBitableDoc('关联与自动化')
    const tableId = doc.tables[0]!.id
    const nameField = doc.tables[0]!.fields[0]!
    const statusField = doc.tables[0]!.fields[1]!
    doc = addBitableTable(doc, '需求池')
    const targetTable = doc.tables[1]!
    const targetTitle = targetTable.fields[0]!
    doc = addBitableRecord(doc, targetTable.id)
    const targetRecordId = doc.tables[1]!.records[0]!.id
    doc = updateBitableCell(doc, targetTable.id, targetRecordId, targetTitle.id, '需求一')
    doc = addBitableField(doc, tableId, '已有字段', 'text')
    const blob = new Blob([serializeBitable(doc)], { type: 'application/json' })
    const onSaved = vi.fn()
    render(
      <BitableEditPanel
        file={blob}
        name="关联与自动化.ibase"
        onClose={vi.fn()}
        onSaved={onSaved}
      />,
    )
    expect(await screen.findByTestId('bitable-edit-panel')).toBeTruthy()

    // 创建关联记录字段并指向第二个数据表。
    fireEvent.click(screen.getByTestId('bitable-open-field-form'))
    fireEvent.change(screen.getByTestId('bitable-new-field-name'), {
      target: { value: '关联需求' },
    })
    fireEvent.change(screen.getByTestId('bitable-new-field-type'), { target: { value: 'link' } })
    expect(screen.getByTestId('bitable-new-field-link-table')).toBeTruthy()
    expect((screen.getByTestId('bitable-new-field-link-table') as HTMLSelectElement).value).toBe(
      targetTable.id,
    )
    fireEvent.click(screen.getByTestId('bitable-submit-field'))

    // 新增一条记录并选择目标表记录。
    fireEvent.click(screen.getByTestId('bitable-add-record'))
    const linkSelect = (await screen.findByTestId('bitable-link-select')) as HTMLSelectElement
    expect(linkSelect).toBeTruthy()
    expect(screen.getByRole('option', { name: '需求一' })).toBeTruthy()
    fireEvent.change(linkSelect, { target: { value: targetRecordId } })
    expect(linkSelect.value).toBe(targetRecordId)

    // 新增自动化规则并修改为“状态等于已完成时勾选已完成”。
    fireEvent.click(screen.getByTestId('bitable-toggle-automations'))
    fireEvent.click(screen.getByTestId('bitable-automation-add'))
    const rule = screen.getByTestId('bitable-automation-rule-0')
    expect(rule.textContent).toContain('启用规则')
    fireEvent.change(screen.getByTestId('bitable-automation-trigger-operator-0'), {
      target: { value: 'equals' },
    })
    fireEvent.change(screen.getByTestId('bitable-automation-trigger-value-0'), {
      target: { value: '已完成' },
    })

    fireEvent.click(screen.getByTestId('bitable-save'))
    await waitFor(() => expect(onSaved).toHaveBeenCalledTimes(1))
    const saved = parseBitable(await (onSaved.mock.calls[0]![0] as Blob).text())
    const savedTable = saved.tables[0]!
    const linkField = savedTable.fields.find((field) => field.name === '关联需求')!
    expect(linkField.type).toBe('link')
    expect(linkField.linkTableId).toBe(targetTable.id)
    expect(savedTable.records).toHaveLength(1)
    expect(savedTable.records[0]!.cells[nameField.id]).toBe('')
    expect(savedTable.records[0]!.cells[statusField.id]).toBe('')
    expect(savedTable.records[0]!.cells[linkField.id]).toBe(targetRecordId)
    expect(savedTable.automations).toHaveLength(1)
    expect(savedTable.automations![0]).toMatchObject({
      triggerFieldId: statusField.id,
      triggerOperator: 'equals',
      triggerValue: '已完成',
    })
  })

  it('自动化面板支持增加条件、切换且/或关系与增加多个写入动作', async () => {
    const doc = createBitableDoc('多条件多动作')
    const tableId = doc.tables[0]!.id
    const fields = doc.tables[0]!.fields
    const nameField = fields.find((field) => field.name === '任务名称')!
    const statusField = fields.find((field) => field.name === '状态')!
    const ownerField = fields.find((field) => field.name === '负责人')!
    const blob = new Blob([serializeBitable(doc)], { type: 'application/json' })
    const onSaved = vi.fn()
    render(
      <BitableEditPanel
        file={blob}
        name="多条件多动作.ibase"
        onClose={vi.fn()}
        onSaved={onSaved}
      />,
    )
    expect(await screen.findByTestId('bitable-edit-panel')).toBeTruthy()
    fireEvent.click(screen.getByTestId('bitable-toggle-automations'))
    fireEvent.click(screen.getByTestId('bitable-automation-add'))

    // 第一条条件：状态等于进行中。
    fireEvent.change(screen.getByTestId('bitable-automation-trigger-operator-0'), {
      target: { value: 'equals' },
    })
    fireEvent.change(screen.getByTestId('bitable-automation-trigger-value-0'), {
      target: { value: '进行中' },
    })

    // 增加第二条条件：任务名称包含“订单”，并切换为任一满足。
    fireEvent.click(screen.getByTestId('bitable-automation-add-condition-0'))
    fireEvent.change(screen.getByTestId('bitable-automation-trigger-operator-0-1'), {
      target: { value: 'contains' },
    })
    fireEvent.change(screen.getByTestId('bitable-automation-trigger-value-0-1'), {
      target: { value: '订单' },
    })
    expect(
      (screen.getByTestId('bitable-automation-trigger-field-0-1') as HTMLSelectElement).value,
    ).toBe(nameField.id)
    fireEvent.change(screen.getByTestId('bitable-automation-trigger-logic-0'), {
      target: { value: 'or' },
    })

    // 增加第二个动作：负责人写为自动负责人。
    fireEvent.click(screen.getByTestId('bitable-automation-add-action-0'))
    fireEvent.change(screen.getByTestId('bitable-automation-action-field-0-1'), {
      target: { value: ownerField.id },
    })
    fireEvent.change(screen.getByTestId('bitable-automation-action-value-0-1'), {
      target: { value: '自动负责人' },
    })
    expect(screen.getByTestId('bitable-automation-remove-condition-0-1')).toBeTruthy()
    expect(screen.getByTestId('bitable-automation-remove-action-0-1')).toBeTruthy()

    fireEvent.click(screen.getByTestId('bitable-save'))
    await waitFor(() => expect(onSaved).toHaveBeenCalledTimes(1))
    const saved = parseBitable(await (onSaved.mock.calls[0]![0] as Blob).text())
    expect(saved.tables[0]!.id).toBe(tableId)
    const savedRule = saved.tables[0]!.automations![0]!
    expect(savedRule.triggerLogic).toBe('or')
    expect(savedRule.triggerFieldId).toBe(statusField.id)
    expect(savedRule.triggerOperator).toBe('equals')
    expect(savedRule.triggerValue).toBe('进行中')
    expect(savedRule.triggerConditions).toEqual([
      { fieldId: statusField.id, operator: 'equals', value: '进行中' },
      { fieldId: nameField.id, operator: 'contains', value: '订单' },
    ])
    expect(savedRule.actions).toEqual([
      { fieldId: fields.find((field) => field.name === '已完成')!.id, value: '是' },
      { fieldId: ownerField.id, value: '自动负责人' },
    ])
  })

  it('自动化面板支持选择触发时机并展示执行记录', async () => {
    let doc = createBitableDoc('触发时机与记录')
    const tableId = doc.tables[0]!.id
    const fields = doc.tables[0]!.fields
    const nameField = fields.find((field) => field.name === '任务名称')!
    const statusField = fields.find((field) => field.name === '状态')!
    const doneField = fields.find((field) => field.name === '已完成')!
    doc = addBitableAutomation(doc, tableId, {
      name: '进行中自动完成',
      triggerFieldId: statusField.id,
      triggerOperator: 'equals',
      triggerValue: '进行中',
      actionFieldId: doneField.id,
      actionValue: '是',
    })
    doc = addBitableRecord(doc, tableId)
    const recordId = doc.tables[0]!.records[0]!.id
    doc = updateBitableCell(doc, tableId, recordId, nameField.id, '订单A')
    doc = updateBitableCell(doc, tableId, recordId, statusField.id, '进行中')

    const blob = new Blob([serializeBitable(doc)], { type: 'application/json' })
    const onSaved = vi.fn()
    render(
      <BitableEditPanel
        file={blob}
        name="触发时机与记录.ibase"
        onClose={vi.fn()}
        onSaved={onSaved}
      />,
    )
    expect(await screen.findByTestId('bitable-edit-panel')).toBeTruthy()
    fireEvent.click(screen.getByTestId('bitable-toggle-automations'))

    const triggerEvent = screen.getByTestId(
      'bitable-automation-trigger-event-0',
    ) as HTMLSelectElement
    expect(triggerEvent.value).toBe('any')
    expect(triggerEvent.textContent).toContain('任意变更')
    const log = screen.getByTestId('bitable-automation-log-0')
    expect(log.textContent).toContain('进行中自动完成')
    expect(log.textContent).toContain('订单A')
    expect(log.textContent).toContain('已完成 → 是')
    expect(screen.getByTestId('bitable-automation-logs').textContent).toContain('1/50')

    fireEvent.change(triggerEvent, { target: { value: 'updated' } })
    expect(triggerEvent.value).toBe('updated')
    fireEvent.click(screen.getByTestId('bitable-save'))
    await waitFor(() => expect(onSaved).toHaveBeenCalledTimes(1))
    const saved = parseBitable(await (onSaved.mock.calls[0]![0] as Blob).text())
    const savedTable = saved.tables[0]!
    expect(savedTable.automations![0]!.triggerEvent).toBe('updated')
    expect(savedTable.automationLogs).toHaveLength(1)
    expect(savedTable.automationLogs![0]).toMatchObject({
      ruleName: '进行中自动完成',
      recordId,
      event: 'updated',
      changes: [{ fieldId: doneField.id, value: '是' }],
    })
  })

  it('自动化面板支持指定字段监听、定时周期与立即运行', async () => {
    let doc = createBitableDoc('字段变更与定时')
    const tableId = doc.tables[0]!.id
    const fields = doc.tables[0]!.fields
    const titleField = fields.find((field) => field.name === '任务名称')!
    const statusField = fields.find((field) => field.name === '状态')!
    const doneField = fields.find((field) => field.name === '已完成')!
    doc = addBitableRecord(doc, tableId)
    const recordId = doc.tables[0]!.records[0]!.id
    doc = updateBitableCell(doc, tableId, recordId, titleField.id, '订单A')
    doc = updateBitableCell(doc, tableId, recordId, statusField.id, '进行中')

    const blob = new Blob([serializeBitable(doc)], { type: 'application/json' })
    const onSaved = vi.fn()
    render(
      <BitableEditPanel
        file={blob}
        name="字段变更与定时.ibase"
        onClose={vi.fn()}
        onSaved={onSaved}
      />,
    )
    expect(await screen.findByTestId('bitable-edit-panel')).toBeTruthy()
    fireEvent.click(screen.getByTestId('bitable-toggle-automations'))
    fireEvent.click(screen.getByTestId('bitable-automation-add'))

    const event0 = screen.getByTestId('bitable-automation-trigger-event-0') as HTMLSelectElement
    expect(event0.textContent).toContain('指定字段变更时')
    expect(event0.textContent).toContain('定时触发')
    fireEvent.change(event0, { target: { value: 'field_changed' } })
    expect(screen.getByTestId('bitable-automation-watched-fields-0')).toBeTruthy()
    const statusWatch = screen.getByTestId('bitable-automation-watch-field-0-1')
    const titleWatch = screen.getByTestId('bitable-automation-watch-field-0-0')
    expect(statusWatch.getAttribute('data-state')).toBe('checked')
    expect(titleWatch.getAttribute('data-state')).toBe('unchecked')
    fireEvent.click(titleWatch)
    expect(titleWatch.getAttribute('data-state')).toBe('checked')

    fireEvent.click(screen.getByTestId('bitable-automation-add'))
    const event1 = screen.getByTestId('bitable-automation-trigger-event-1') as HTMLSelectElement
    fireEvent.change(event1, { target: { value: 'scheduled' } })
    const schedule = screen.getByTestId('bitable-automation-schedule-1') as HTMLSelectElement
    expect(schedule.value).toBe('daily')
    expect(screen.getByTestId('bitable-automation-schedule-hint-1').textContent).toContain(
      '到点自动检查记录并执行',
    )
    fireEvent.click(screen.getByTestId('bitable-automation-run-now-1'))
    expect(screen.getByTestId('bitable-automation-logs').textContent).toContain('1/50')
    const log = screen.getByTestId('bitable-automation-log-0')
    expect(log.textContent).toContain('订单A')
    expect(log.textContent).toContain('定时触发')
    expect(log.textContent).toContain('已完成 → 是')
    expect(screen.getByTestId('bitable-automation-last-run-1').textContent).toContain('上次运行')
    fireEvent.change(schedule, { target: { value: 'weekly' } })
    expect(schedule.value).toBe('weekly')

    fireEvent.click(screen.getByTestId('bitable-save'))
    await waitFor(() => expect(onSaved).toHaveBeenCalledTimes(1))
    const saved = parseBitable(await (onSaved.mock.calls[0]![0] as Blob).text())
    const savedTable = saved.tables[0]!
    expect(savedTable.automations).toHaveLength(2)
    expect(savedTable.automations![0]).toMatchObject({
      triggerEvent: 'field_changed',
      triggerChangedFieldIds: [statusField.id, titleField.id],
    })
    const scheduledRule = savedTable.automations![1]!
    expect(scheduledRule).toMatchObject({
      triggerEvent: 'scheduled',
      scheduleInterval: 'weekly',
      actions: [{ fieldId: doneField.id, value: '是' }],
    })
    expect(typeof scheduledRule.lastRunAt).toBe('string')
    expect(savedTable.automationLogs).toHaveLength(1)
    expect(savedTable.automationLogs![0]).toMatchObject({
      ruleId: scheduledRule.id,
      recordId,
      event: 'scheduled',
      changes: [{ fieldId: doneField.id, value: '是' }],
    })
  })

  it('自动化执行失败显示原因与重试按钮，修复动作值后重试成功', async () => {
    let doc = createBitableDoc('失败重试界面')
    const tableId = doc.tables[0]!.id
    const titleField = doc.tables[0]!.fields.find((field) => field.name === '任务名称')!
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
      triggerFieldId: titleField.id,
      triggerOperator: 'is_not_empty',
      actionFieldId: linkField.id,
      actionValue: customerB,
    })
    doc = addBitableRecord(doc, tableId)
    const orderId = doc.tables[0]!.records[0]!.id
    doc = updateBitableCell(doc, tableId, orderId, titleField.id, '订单A')

    const blob = new Blob([serializeBitable(doc)], { type: 'application/json' })
    const onSaved = vi.fn()
    render(
      <BitableEditPanel
        file={blob}
        name="失败重试界面.ibase"
        onClose={vi.fn()}
        onSaved={onSaved}
      />,
    )
    expect(await screen.findByTestId('bitable-edit-panel')).toBeTruthy()
    fireEvent.click(screen.getByTestId('bitable-toggle-automations'))
    const failedLog = screen.getByTestId('bitable-automation-log-0')
    expect(failedLog.textContent).toContain('执行失败')
    expect(failedLog.textContent).toContain('关联目标记录不存在')
    expect(screen.getByTestId('bitable-automation-log-retry-0')).toBeTruthy()

    const actionValue = screen.getByTestId('bitable-automation-action-value-0') as HTMLSelectElement
    const customerOption = Array.from(actionValue.options).find(
      (option) => option.textContent === '客户甲',
    )!
    fireEvent.change(actionValue, { target: { value: customerOption.value } })
    expect(actionValue.value).toBe(customerA)
    fireEvent.click(screen.getByTestId('bitable-automation-log-retry-0'))
    await waitFor(() =>
      expect(screen.getByTestId('bitable-automation-log-0').textContent).toContain(
        '关联客户 → 客户甲',
      ),
    )
    const successLog = screen.getByTestId('bitable-automation-log-0')
    expect(successLog.textContent).not.toContain('执行失败')
    expect(successLog.textContent).toContain('第 2 次执行')
    expect(screen.queryByTestId('bitable-automation-log-retry-0')).toBeNull()

    fireEvent.click(screen.getByTestId('bitable-save'))
    await waitFor(() => expect(onSaved).toHaveBeenCalledTimes(1))
    const saved = parseBitable(await (onSaved.mock.calls[0]![0] as Blob).text())
    const savedTable = saved.tables[0]!
    expect(savedTable.records[0]!.cells[linkField.id]).toBe(customerA)
    expect(savedTable.automationLogs).toHaveLength(1)
    expect(savedTable.automationLogs![0]).toMatchObject({
      attempts: 2,
      changes: [{ fieldId: linkField.id, value: customerA }],
    })
    expect(savedTable.automationLogs![0]!.status).toBeUndefined()
  })

  it('支持新增自动编号系统字段并随记录新增自动维护', async () => {
    let doc = createBitableDoc('系统字段界面')
    const tableId = doc.tables[0]!.id
    const titleField = doc.tables[0]!.fields.find((field) => field.name === '任务名称')!
    doc = addBitableRecord(doc, tableId)
    doc = updateBitableCell(doc, tableId, doc.tables[0]!.records[0]!.id, titleField.id, '订单A')
    doc = addBitableRecord(doc, tableId)
    doc = updateBitableCell(doc, tableId, doc.tables[0]!.records[1]!.id, titleField.id, '订单B')

    const blob = new Blob([serializeBitable(doc)], { type: 'application/json' })
    const onSaved = vi.fn()
    render(
      <BitableEditPanel
        file={blob}
        name="系统字段界面.ibase"
        onClose={vi.fn()}
        onSaved={onSaved}
      />,
    )
    expect(await screen.findByTestId('bitable-edit-panel')).toBeTruthy()
    fireEvent.click(screen.getByTestId('bitable-open-field-form'))
    fireEvent.change(screen.getByTestId('bitable-new-field-name'), { target: { value: '编号' } })
    fireEvent.change(screen.getByTestId('bitable-new-field-type'), {
      target: { value: 'auto_number' },
    })
    expect(screen.getByTestId('bitable-new-field-system-hint').textContent).toContain(
      '系统自动维护',
    )
    fireEvent.click(screen.getByTestId('bitable-submit-field'))
    await waitFor(() => expect(screen.getAllByTestId('bitable-auto_number-cell')).toHaveLength(2))
    expect(screen.getAllByTestId('bitable-auto_number-cell').map((node) => node.textContent)).toEqual([
      '1',
      '2',
    ])
    fireEvent.click(screen.getByTestId('bitable-add-record'))
    await waitFor(() => expect(screen.getAllByTestId('bitable-auto_number-cell')).toHaveLength(3))
    expect(screen.getAllByTestId('bitable-auto_number-cell').map((node) => node.textContent)).toEqual([
      '1',
      '2',
      '3',
    ])
    fireEvent.click(screen.getByTestId('bitable-save'))
    await waitFor(() => expect(onSaved).toHaveBeenCalledTimes(1))
    const saved = parseBitable(await (onSaved.mock.calls[0]![0] as Blob).text())
    const savedTable = saved.tables[0]!
    const autoField = savedTable.fields.find((field) => field.name === '编号')!
    expect(autoField.type).toBe('auto_number')
    expect(savedTable.records.map((record) => record.cells[autoField.id])).toEqual(['1', '2', '3'])
  })

  it('支持配置条件格式并为单元格和整行着色后随视图保存', async () => {
    let doc = createBitableDoc('条件格式界面')
    const tableId = doc.tables[0]!.id
    const fields = doc.tables[0]!.fields
    const titleField = fields.find((field) => field.name === '任务名称')!
    const statusField = fields.find((field) => field.name === '状态')!
    doc = addBitableRecord(doc, tableId)
    doc = addBitableRecord(doc, tableId)
    const firstId = doc.tables[0]!.records[0]!.id
    const secondId = doc.tables[0]!.records[1]!.id
    doc = updateBitableCell(doc, tableId, firstId, titleField.id, '订单A')
    doc = updateBitableCell(doc, tableId, firstId, statusField.id, '进行中')
    doc = updateBitableCell(doc, tableId, secondId, titleField.id, '订单B')
    doc = updateBitableCell(doc, tableId, secondId, statusField.id, '已完成')

    const blob = new Blob([serializeBitable(doc)], { type: 'application/json' })
    const onSaved = vi.fn()
    render(
      <BitableEditPanel
        file={blob}
        name="条件格式界面.ibase"
        onClose={vi.fn()}
        onSaved={onSaved}
      />,
    )
    expect(await screen.findByTestId('bitable-edit-panel')).toBeTruthy()
    fireEvent.click(screen.getByTestId('bitable-toggle-conditional-formats'))
    expect(screen.getByTestId('bitable-conditional-format-empty')).toBeTruthy()
    fireEvent.click(screen.getByTestId('bitable-conditional-format-add'))
    expect(screen.getByTestId('bitable-conditional-format-0')).toBeTruthy()
    fireEvent.change(screen.getByTestId('bitable-conditional-format-op-0'), {
      target: { value: 'equals' },
    })
    fireEvent.change(screen.getByTestId('bitable-conditional-format-value-0'), {
      target: { value: '进行中' },
    })
    await waitFor(() =>
      expect(document.querySelectorAll('td[data-conditional-format="danger"]')).toHaveLength(1),
    )
    expect(document.querySelector('td[data-conditional-format="danger"]')?.textContent).toContain(
      '进行中',
    )

    fireEvent.click(screen.getByTestId('bitable-conditional-format-add'))
    fireEvent.change(screen.getByTestId('bitable-conditional-format-field-1'), {
      target: { value: titleField.id },
    })
    fireEvent.change(screen.getByTestId('bitable-conditional-format-value-1'), {
      target: { value: '订单B' },
    })
    fireEvent.change(screen.getByTestId('bitable-conditional-format-style-1'), {
      target: { value: 'info' },
    })
    fireEvent.change(screen.getByTestId('bitable-conditional-format-scope-1'), {
      target: { value: 'row' },
    })
    await waitFor(() =>
      expect(document.querySelectorAll('tr[data-conditional-row="info"]')).toHaveLength(1),
    )
    expect(
      (
        document.querySelector(
          'tr[data-conditional-row="info"] input[aria-label="任务名称 · 2"]',
        ) as HTMLInputElement | null
      )?.value,
    ).toBe('订单B')

    fireEvent.click(screen.getByTestId('bitable-save'))
    await waitFor(() => expect(onSaved).toHaveBeenCalledTimes(1))
    const saved = parseBitable(await (onSaved.mock.calls[0]![0] as Blob).text())
    const savedView = saved.tables[0]!.views[0]!
    expect(savedView.conditionalFormats).toHaveLength(2)
    expect(savedView.conditionalFormats![0]).toMatchObject({
      fieldId: statusField.id,
      operator: 'equals',
      value: '进行中',
      style: 'danger',
    })
    expect(savedView.conditionalFormats![1]).toMatchObject({
      fieldId: titleField.id,
      operator: 'contains',
      value: '订单B',
      style: 'info',
      scope: 'row',
    })
  })

  it('支持创建查找引用与汇总统计字段并展示计算结果', async () => {
    let doc = createBitableDoc('关联计算')
    const tableId = doc.tables[0]!.id
    doc = addBitableTable(doc, '客户档案')
    const customerId = doc.tables[1]!.id
    const customerTitle = doc.tables[1]!.fields.find((field) => field.name === '任务名称')!
    doc = addBitableField(doc, customerId, '预算', 'number')
    const budgetField = doc.tables[1]!.fields.find((field) => field.name === '预算')!
    doc = addBitableRecord(doc, customerId)
    const customerRecordId = doc.tables[1]!.records[0]!.id
    doc = updateBitableCell(doc, customerId, customerRecordId, customerTitle.id, '客户甲')
    doc = updateBitableCell(doc, customerId, customerRecordId, budgetField.id, '880')
    doc = addBitableField(doc, tableId, '所属客户', 'link', [], '', customerId)
    const linkField = doc.tables[0]!.fields.find((field) => field.name === '所属客户')!
    doc = addBitableRecord(doc, tableId)
    const orderRecordId = doc.tables[0]!.records[0]!.id
    doc = updateBitableCell(doc, tableId, orderRecordId, linkField.id, customerRecordId)

    const blob = new Blob([serializeBitable(doc)], { type: 'application/json' })
    const onSaved = vi.fn()
    render(
      <BitableEditPanel
        file={blob}
        name="关联计算.ibase"
        onClose={vi.fn()}
        onSaved={onSaved}
      />,
    )
    expect(await screen.findByTestId('bitable-edit-panel')).toBeTruthy()

    // 新建查找引用字段：引用关联客户的任务名称。
    fireEvent.click(screen.getByTestId('bitable-open-field-form'))
    fireEvent.change(screen.getByTestId('bitable-new-field-name'), {
      target: { value: '客户名称' },
    })
    fireEvent.change(screen.getByTestId('bitable-new-field-type'), { target: { value: 'lookup' } })
    expect(screen.getByTestId('bitable-new-field-lookup-config')).toBeTruthy()
    expect(
      (screen.getByTestId('bitable-new-field-lookup-link') as HTMLSelectElement).value,
    ).toBe(linkField.id)
    expect(
      (screen.getByTestId('bitable-new-field-lookup-target') as HTMLSelectElement).value,
    ).toBe(customerTitle.id)
    fireEvent.click(screen.getByTestId('bitable-submit-field'))
    expect((await screen.findByTestId('bitable-lookup-cell')).textContent).toBe('客户甲')

    // 新建汇总统计字段：对关联客户预算求和。
    fireEvent.click(screen.getByTestId('bitable-open-field-form'))
    fireEvent.change(screen.getByTestId('bitable-new-field-name'), {
      target: { value: '客户预算' },
    })
    fireEvent.change(screen.getByTestId('bitable-new-field-type'), { target: { value: 'rollup' } })
    fireEvent.change(screen.getByTestId('bitable-new-field-lookup-target'), {
      target: { value: budgetField.id },
    })
    fireEvent.change(screen.getByTestId('bitable-new-field-rollup-function'), {
      target: { value: 'sum' },
    })
    fireEvent.click(screen.getByTestId('bitable-submit-field'))
    expect((await screen.findByTestId('bitable-rollup-cell')).textContent).toBe('880')

    fireEvent.click(screen.getByTestId('bitable-save'))
    await waitFor(() => expect(onSaved).toHaveBeenCalledTimes(1))
    const saved = parseBitable(await (onSaved.mock.calls[0]![0] as Blob).text())
    const lookupField = saved.tables[0]!.fields.find((field) => field.name === '客户名称')!
    expect(lookupField).toMatchObject({
      type: 'lookup',
      lookupLinkFieldId: linkField.id,
      lookupTargetFieldId: customerTitle.id,
    })
    const rollupField = saved.tables[0]!.fields.find((field) => field.name === '客户预算')!
    expect(rollupField).toMatchObject({
      type: 'rollup',
      lookupLinkFieldId: linkField.id,
      lookupTargetFieldId: budgetField.id,
      rollupFunction: 'sum',
    })
  })

  it('支持创建多记录双向关联并通过标签选择多个目标记录', async () => {
    let doc = createBitableDoc('多记录关联')
    const tableId = doc.tables[0]!.id
    const taskTitle = doc.tables[0]!.fields.find((field) => field.name === '任务名称')!
    doc = addBitableTable(doc, '客户档案')
    const customerId = doc.tables[1]!.id
    const customerTitle = doc.tables[1]!.fields.find((field) => field.name === '任务名称')!
    doc = addBitableRecord(doc, customerId)
    doc = addBitableRecord(doc, customerId)
    const customer1 = doc.tables[1]!.records[0]!.id
    const customer2 = doc.tables[1]!.records[1]!.id
    doc = updateBitableCell(doc, customerId, customer1, customerTitle.id, '客户甲')
    doc = updateBitableCell(doc, customerId, customer2, customerTitle.id, '客户乙')
    doc = addBitableRecord(doc, tableId)
    const orderId = doc.tables[0]!.records[0]!.id
    doc = updateBitableCell(doc, tableId, orderId, taskTitle.id, '订单A')

    const blob = new Blob([serializeBitable(doc)], { type: 'application/json' })
    const onSaved = vi.fn()
    render(
      <BitableEditPanel
        file={blob}
        name="多记录关联.ibase"
        onClose={vi.fn()}
        onSaved={onSaved}
      />,
    )
    expect(await screen.findByTestId('bitable-edit-panel')).toBeTruthy()

    fireEvent.click(screen.getByTestId('bitable-open-field-form'))
    fireEvent.change(screen.getByTestId('bitable-new-field-name'), {
      target: { value: '关联客户' },
    })
    fireEvent.change(screen.getByTestId('bitable-new-field-type'), { target: { value: 'link' } })
    expect(screen.getByTestId('bitable-new-field-link-multiple')).toBeTruthy()
    expect(screen.getByTestId('bitable-new-field-link-bidirectional')).toBeTruthy()
    fireEvent.click(screen.getByTestId('bitable-new-field-link-multiple'))
    fireEvent.click(screen.getByTestId('bitable-new-field-link-bidirectional'))
    fireEvent.click(screen.getByTestId('bitable-submit-field'))

    const group = await screen.findByTestId('bitable-link-multi')
    expect(group.textContent).toContain('客户甲')
    expect(group.textContent).toContain('客户乙')
    const findOption = (name: string) =>
      screen
        .getAllByTestId('bitable-link-multi-option')
        .find((button) => button.textContent?.trim() === name)!
    fireEvent.click(findOption('客户甲'))
    fireEvent.click(findOption('客户乙'))
    expect(findOption('客户甲').getAttribute('aria-pressed')).toBe('true')
    expect(findOption('客户乙').getAttribute('aria-pressed')).toBe('true')

    fireEvent.click(screen.getByTestId('bitable-save'))
    await waitFor(() => expect(onSaved).toHaveBeenCalledTimes(1))
    const saved = parseBitable(await (onSaved.mock.calls[0]![0] as Blob).text())
    const savedTable = saved.tables[0]!
    const linkField = savedTable.fields.find((field) => field.name === '关联客户')!
    expect(linkField).toMatchObject({
      type: 'link',
      linkTableId: customerId,
      linkMultiple: true,
    })
    expect(linkField.linkReverseFieldId).toBeTruthy()
    const reverseField = saved.tables[1]!.fields.find(
      (field) => field.id === linkField.linkReverseFieldId,
    )!
    expect(reverseField).toMatchObject({
      type: 'link',
      linkTableId: tableId,
      linkMultiple: true,
      linkReverseFieldId: linkField.id,
    })
    expect(savedTable.records.find((record) => record.id === orderId)!.cells[linkField.id]).toEqual(
      [customer1, customer2],
    )
    expect(
      saved.tables[1]!.records.find((record) => record.id === customer1)!.cells[reverseField.id],
    ).toEqual([orderId])
    expect(
      saved.tables[1]!.records.find((record) => record.id === customer2)!.cells[reverseField.id],
    ).toEqual([orderId])
  })

  it('日历视图可按日期展示记录并支持切换月份与标题字段', async () => {
    let doc = createBitableDoc('日历验收')
    const tableId = doc.tables[0]!.id
    doc = addBitableField(doc, tableId, '截止日期', 'date')
    const table = doc.tables[0]!
    const nameField = table.fields.find((field) => field.name === '任务名称')!
    const dateField = table.fields.find((field) => field.name === '截止日期')!
    doc = addBitableRecord(doc, tableId)
    const recordId = doc.tables[0]!.records[0]!.id
    doc = updateBitableCell(doc, tableId, recordId, nameField.id, '客户回访')
    doc = updateBitableCell(doc, tableId, recordId, dateField.id, '2026-12-28')
    const statusField = table.fields.find((field) => field.name === '状态')!
    doc = updateBitableCell(doc, tableId, recordId, statusField.id, '待开始')
    const blob = new Blob([serializeBitable(doc)], { type: 'application/json' })
    render(
      <BitableEditPanel file={blob} name="日历验收.ibase" onClose={vi.fn()} onSaved={vi.fn()} />,
    )
    expect(await screen.findByTestId('bitable-edit-panel')).toBeTruthy()
    fireEvent.change(screen.getByTestId('bitable-view-type'), { target: { value: 'calendar' } })
    expect(await screen.findByTestId('bitable-calendar')).toBeTruthy()
    expect(screen.getByTestId('bitable-calendar-month').textContent).toContain('2026年12月')
    expect(screen.getByTestId('bitable-calendar-day-2026-12-28').textContent).toContain('客户回访')
    expect(screen.getByTestId('bitable-calendar-count').textContent).toContain('1')
    fireEvent.click(screen.getByTestId('bitable-calendar-next'))
    expect(screen.getByTestId('bitable-calendar-month').textContent).toContain('2027年1月')
    fireEvent.click(screen.getByTestId('bitable-calendar-prev'))
    expect(screen.getByTestId('bitable-calendar-month').textContent).toContain('2026年12月')
    fireEvent.change(screen.getByTestId('bitable-calendar-title'), {
      target: { value: table.fields.find((field) => field.name === '状态')!.id },
    })
    expect(screen.getByTestId('bitable-calendar-day-2026-12-28').textContent).toContain('待开始')
  })

  it('CSV 导入跳过无效行并显示错误明细与下载按钮', async () => {
    let doc = createBitableDoc('CSV 恢复验收')
    const tableId = doc.tables[0]!.id
    doc = addBitableField(doc, tableId, '工时', 'number')
    const csv = '任务名称,截止日期,工时\r\n有效任务,2026-12-28,3.5\r\n错误任务,下周一,2'
    const blob = new Blob([serializeBitable(doc)], { type: 'application/json' })
    render(
      <BitableEditPanel file={blob} name="CSV 恢复验收.ibase" onClose={vi.fn()} onSaved={vi.fn()} />,
    )
    expect(await screen.findByTestId('bitable-edit-panel')).toBeTruthy()
    const file = new File([csv], 'import.csv', { type: 'text/csv' })
    if (typeof file.text !== 'function') {
      Object.defineProperty(file, 'text', { value: () => Promise.resolve(csv) })
    }
    const input = screen.getByTestId('bitable-import-csv-input')
    fireEvent.change(input, { target: { files: [file] } })
    const status = await screen.findByTestId('bitable-csv-status')
    expect(status.textContent).toContain('已导入 1 条记录，跳过 1 条无效行')
    expect(screen.getByTestId('bitable-csv-issue-0').textContent).toContain('第 3 行「截止日期」')
    expect(screen.getByTestId('bitable-csv-issue-0').textContent).toContain('日期格式无法识别')
    expect(screen.getByTestId('bitable-csv-errors-download')).toBeTruthy()
  })

  it('网格视图支持每页条数切换与上一页下一页分页', async () => {
    let doc = createBitableDoc('分页验收')
    const tableId = doc.tables[0]!.id
    for (let index = 0; index < 60; index += 1) {
      doc = addBitableRecord(doc, tableId)
    }
    const blob = new Blob([serializeBitable(doc)], { type: 'application/json' })
    render(
      <BitableEditPanel file={blob} name="分页验收.ibase" onClose={vi.fn()} onSaved={vi.fn()} />,
    )
    expect(await screen.findByTestId('bitable-edit-panel')).toBeTruthy()
    expect(screen.getByTestId('bitable-page-info').textContent).toContain('第 1 / 2 页')
    expect((screen.getByTestId('bitable-page-prev') as HTMLButtonElement).disabled).toBe(true)
    fireEvent.click(screen.getByTestId('bitable-page-next'))
    expect(screen.getByTestId('bitable-page-info').textContent).toContain('第 2 / 2 页')
    expect(screen.getByLabelText('选择第 51 条记录')).toBeTruthy()
    expect((screen.getByTestId('bitable-page-next') as HTMLButtonElement).disabled).toBe(true)
    fireEvent.change(screen.getByTestId('bitable-page-size'), { target: { value: '20' } })
    expect(screen.getByTestId('bitable-page-info').textContent).toContain('第 1 / 3 页')
  })

  it('多选记录后可批量修改同一字段并支持一键撤回', async () => {
    let doc = createBitableDoc('批量修改验收')
    const tableId = doc.tables[0]!.id
    const nameField = doc.tables[0]!.fields.find((field) => field.name === '任务名称')!
    for (const name of ['任务甲', '任务乙', '任务丙']) {
      doc = addBitableRecord(doc, tableId)
      const recordId = doc.tables[0]!.records.at(-1)!.id
      doc = updateBitableCell(doc, tableId, recordId, nameField.id, name)
    }
    const blob = new Blob([serializeBitable(doc)], { type: 'application/json' })
    render(
      <BitableEditPanel file={blob} name="批量修改验收.ibase" onClose={vi.fn()} onSaved={vi.fn()} />,
    )
    expect(await screen.findByTestId('bitable-edit-panel')).toBeTruthy()
    fireEvent.click(screen.getByLabelText('选择第 1 条记录'))
    fireEvent.click(screen.getByLabelText('选择第 3 条记录'))
    expect(screen.getByTestId('bitable-batch-bar').textContent).toContain('已选 2 条记录')
    fireEvent.click(screen.getByTestId('bitable-batch-edit-open'))
    expect(screen.getByTestId('bitable-batch-edit-panel')).toBeTruthy()
    expect((screen.getByTestId('bitable-batch-field') as HTMLSelectElement).value).toBe(
      nameField.id,
    )
    fireEvent.change(screen.getByTestId('bitable-batch-value'), {
      target: { value: '已批量处理' },
    })
    fireEvent.click(screen.getByTestId('bitable-batch-apply'))
    expect(screen.getByTestId('bitable-batch-status').textContent).toContain('已修改 2 条记录')
    expect((screen.getByLabelText('任务名称 · 1') as HTMLInputElement).value).toBe('已批量处理')
    expect((screen.getByLabelText('任务名称 · 2') as HTMLInputElement).value).toBe('任务乙')
    expect((screen.getByLabelText('任务名称 · 3') as HTMLInputElement).value).toBe('已批量处理')
    fireEvent.click(screen.getByTestId('bitable-undo'))
    expect((screen.getByLabelText('任务名称 · 1') as HTMLInputElement).value).toBe('任务甲')
    expect((screen.getByLabelText('任务名称 · 2') as HTMLInputElement).value).toBe('任务乙')
    expect((screen.getByLabelText('任务名称 · 3') as HTMLInputElement).value).toBe('任务丙')
  })

  it('网格视图支持隐藏字段与切换行高并随文件保存', async () => {
    let doc = createBitableDoc('显示设置验收')
    const tableId = doc.tables[0]!.id
    const statusField = doc.tables[0]!.fields.find((field) => field.name === '状态')!
    doc = addBitableField(doc, tableId, '备注', 'text')
    doc = addBitableRecord(doc, tableId)
    const blob = new Blob([serializeBitable(doc)], { type: 'application/json' })
    const onSaved = vi.fn()
    render(
      <BitableEditPanel file={blob} name="显示设置验收.ibase" onClose={vi.fn()} onSaved={onSaved} />,
    )
    expect(await screen.findByTestId('bitable-edit-panel')).toBeTruthy()
    expect(screen.getByTestId('bitable-grid-table').getAttribute('data-row-height')).toBe('medium')
    fireEvent.click(screen.getByTestId('bitable-toggle-fields'))
    expect(screen.getByTestId('bitable-fields-panel')).toBeTruthy()
    fireEvent.click(screen.getByTestId(`bitable-field-visible-${statusField.id}`))
    expect(screen.queryByLabelText('状态 · 1')).toBeNull()
    fireEvent.change(screen.getByTestId('bitable-row-height'), { target: { value: 'tall' } })
    expect(screen.getByTestId('bitable-grid-table').getAttribute('data-row-height')).toBe('tall')
    fireEvent.click(screen.getByTestId('bitable-save'))
    await waitFor(() => expect(onSaved).toHaveBeenCalledTimes(1))
    const saved = parseBitable(await (onSaved.mock.calls[0]![0] as Blob).text())
    const view = saved.tables[0]!.views[0]!
    expect(view.hiddenFieldIds).toEqual([statusField.id])
    expect(view.rowHeight).toBe('tall')
  })

  it('网格视图支持冻结首列并随文件保存', async () => {
    let doc = createBitableDoc('冻结首列验收')
    const tableId = doc.tables[0]!.id
    doc = addBitableRecord(doc, tableId)
    const blob = new Blob([serializeBitable(doc)], { type: 'application/json' })
    const onSaved = vi.fn()
    render(<BitableEditPanel file={blob} name="冻结首列验收.ibase" onClose={vi.fn()} onSaved={onSaved} />)
    expect(await screen.findByTestId('bitable-edit-panel')).toBeTruthy()
    const freezeButton = screen.getByTestId('bitable-freeze-first-column')
    expect(freezeButton.getAttribute('aria-pressed')).toBe('false')
    expect(document.querySelectorAll('[data-frozen-column="true"]')).toHaveLength(0)
    fireEvent.click(freezeButton)
    expect(freezeButton.getAttribute('aria-pressed')).toBe('true')
    const frozenCells = Array.from(document.querySelectorAll('[data-frozen-column="true"]'))
    expect(frozenCells.length).toBeGreaterThanOrEqual(2)
    for (const cell of frozenCells) {
      expect(cell.className).toContain('sticky')
      expect((cell as HTMLElement).style.left).toBe('4.5rem')
    }
    fireEvent.click(screen.getByTestId('bitable-save'))
    await waitFor(() => expect(onSaved).toHaveBeenCalledTimes(1))
    const saved = parseBitable(await (onSaved.mock.calls[0]![0] as Blob).text())
    expect(saved.tables[0]!.views[0]!.freezeFirstColumn).toBe(true)
  })

  it('网格视图支持调整字段顺序并随文件保存', async () => {
    let doc = createBitableDoc('字段顺序验收')
    const tableId = doc.tables[0]!.id
    const fields = doc.tables[0]!.fields
    const nameField = fields[0]!
    const statusField = fields.find((field) => field.name === '状态')!
    doc = addBitableRecord(doc, tableId)
    const blob = new Blob([serializeBitable(doc)], { type: 'application/json' })
    const onSaved = vi.fn()
    render(<BitableEditPanel file={blob} name="字段顺序验收.ibase" onClose={vi.fn()} onSaved={onSaved} />)
    expect(await screen.findByTestId('bitable-edit-panel')).toBeTruthy()
    fireEvent.click(screen.getByTestId('bitable-toggle-fields'))
    expect(screen.getByTestId(`bitable-field-move-up-${nameField.id}`).hasAttribute('disabled')).toBe(true)
    fireEvent.click(screen.getByTestId(`bitable-field-move-up-${statusField.id}`))
    const fieldInputs = screen.getAllByLabelText('字段名称') as HTMLInputElement[]
    expect(fieldInputs.slice(0, 2).map((input) => input.value)).toEqual(['状态', '任务名称'])
    fireEvent.click(screen.getByTestId('bitable-save'))
    await waitFor(() => expect(onSaved).toHaveBeenCalledTimes(1))
    const saved = parseBitable(await (onSaved.mock.calls[0]![0] as Blob).text())
    expect(saved.tables[0]!.views[0]!.fieldOrder?.slice(0, 2)).toEqual([
      statusField.id,
      nameField.id,
    ])
  })

  it('网格视图支持拖动调整列宽、双击恢复默认并随文件保存', async () => {
    let doc = createBitableDoc('列宽验收')
    const tableId = doc.tables[0]!.id
    const nameField = doc.tables[0]!.fields[0]!
    doc = addBitableRecord(doc, tableId)
    const blob = new Blob([serializeBitable(doc)], { type: 'application/json' })
    const onSaved = vi.fn()
    render(<BitableEditPanel file={blob} name="列宽验收.ibase" onClose={vi.fn()} onSaved={onSaved} />)
    expect(await screen.findByTestId('bitable-edit-panel')).toBeTruthy()
    const headerInput = screen.getAllByLabelText('字段名称')[0] as HTMLInputElement
    const headerCell = headerInput.closest('th') as HTMLTableCellElement
    const bodyCell = (screen.getByLabelText('任务名称 · 1') as HTMLInputElement).closest(
      'td',
    ) as HTMLTableCellElement
    expect(headerCell.style.width).toBe('160px')
    expect(bodyCell.style.width).toBe('160px')
    const handle = screen.getByTestId(`bitable-col-resize-${nameField.id}`)
    fireEvent(handle, new MouseEvent('pointerdown', { bubbles: true, cancelable: true, clientX: 200, button: 0 }))
    fireEvent(window, new MouseEvent('pointermove', { bubbles: true, clientX: 260 }))
    expect(headerCell.style.width).toBe('220px')
    expect(bodyCell.style.width).toBe('220px')
    fireEvent(window, new MouseEvent('pointerup', { bubbles: true }))
    fireEvent.doubleClick(handle)
    expect(headerCell.style.width).toBe('160px')
    expect(bodyCell.style.width).toBe('160px')
    fireEvent(handle, new MouseEvent('pointerdown', { bubbles: true, cancelable: true, clientX: 200, button: 0 }))
    fireEvent(window, new MouseEvent('pointermove', { bubbles: true, clientX: 250 }))
    fireEvent(window, new MouseEvent('pointerup', { bubbles: true }))
    expect(headerCell.style.width).toBe('210px')
    fireEvent.click(screen.getByTestId('bitable-save'))
    await waitFor(() => expect(onSaved).toHaveBeenCalledTimes(1))
    const saved = parseBitable(await (onSaved.mock.calls[0]![0] as Blob).text())
    expect(saved.tables[0]!.views[0]!.columnWidths).toEqual({ [nameField.id]: 210 })
  })

  it('网格视图支持按字段分组、折叠分组并随文件保存', async () => {
    let doc = createBitableDoc('网格分组验收')
    const tableId = doc.tables[0]!.id
    const nameField = doc.tables[0]!.fields.find((field) => field.name === '任务名称')!
    for (const name of ['任务甲', '任务乙', '任务甲']) {
      doc = addBitableRecord(doc, tableId)
      const recordId = doc.tables[0]!.records.at(-1)!.id
      doc = updateBitableCell(doc, tableId, recordId, nameField.id, name)
    }
    const blob = new Blob([serializeBitable(doc)], { type: 'application/json' })
    const onSaved = vi.fn()
    render(<BitableEditPanel file={blob} name="网格分组验收.ibase" onClose={vi.fn()} onSaved={onSaved} />)
    expect(await screen.findByTestId('bitable-edit-panel')).toBeTruthy()
    const groupSelect = screen.getByTestId('bitable-group-by') as HTMLSelectElement
    expect(groupSelect.value).toBe('')
    fireEvent.change(groupSelect, { target: { value: nameField.id } })
    const headers = screen.getAllByTestId('bitable-group-header')
    expect(headers.map((header) => header.getAttribute('data-group-key'))).toEqual(['任务甲', '任务乙'])
    expect(
      screen.getAllByTestId('bitable-group-count').map((node) => node.getAttribute('data-count')),
    ).toEqual(['2', '1'])
    fireEvent.click(screen.getAllByTestId('bitable-group-toggle')[0]!)
    expect(screen.queryByLabelText('任务名称 · 1')).toBeNull()
    expect(screen.getByLabelText('任务名称 · 2')).toBeTruthy()
    expect(screen.getAllByTestId('bitable-group-toggle')[0]!.getAttribute('aria-expanded')).toBe('false')
    fireEvent.click(screen.getByTestId('bitable-save'))
    await waitFor(() => expect(onSaved).toHaveBeenCalledTimes(1))
    const saved = parseBitable(await (onSaved.mock.calls[0]![0] as Blob).text())
    const view = saved.tables[0]!.views[0]!
    expect(view.groupBy).toBe(nameField.id)
    expect(view.collapsedGroupKeys).toEqual(['任务甲'])
  })

  it('网格视图支持单条记录快捷复制并支持撤回与保存', async () => {
    let doc = createBitableDoc('单条复制验收')
    const tableId = doc.tables[0]!.id
    const nameField = doc.tables[0]!.fields.find((field) => field.name === '任务名称')!
    doc = addBitableRecord(doc, tableId)
    const recordId = doc.tables[0]!.records.at(-1)!.id
    doc = updateBitableCell(doc, tableId, recordId, nameField.id, '任务甲')
    const blob = new Blob([serializeBitable(doc)], { type: 'application/json' })
    const onSaved = vi.fn()
    render(<BitableEditPanel file={blob} name="单条复制验收.ibase" onClose={vi.fn()} onSaved={onSaved} />)
    expect(await screen.findByTestId('bitable-edit-panel')).toBeTruthy()
    expect((screen.getByLabelText('任务名称 · 1') as HTMLInputElement).value).toBe('任务甲')
    fireEvent.click(screen.getByTestId('bitable-duplicate-record-1'))
    expect((screen.getByLabelText('任务名称 · 2') as HTMLInputElement).value).toBe('任务甲')
    fireEvent.click(screen.getByTestId('bitable-undo'))
    expect(screen.queryByLabelText('任务名称 · 2')).toBeNull()
    fireEvent.click(screen.getByTestId('bitable-duplicate-record-1'))
    fireEvent.click(screen.getByTestId('bitable-save'))
    await waitFor(() => expect(onSaved).toHaveBeenCalledTimes(1))
    const saved = parseBitable(await (onSaved.mock.calls[0]![0] as Blob).text())
    expect(saved.tables[0]!.records).toHaveLength(2)
    expect(saved.tables[0]!.records.map((record) => record.cells[nameField.id])).toEqual([
      '任务甲',
      '任务甲',
    ])
  })
})
