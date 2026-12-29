import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

const MESSAGES: Record<string, string> = {
  bitableTables: '数据表',
  bitableTableName: '数据表名称',
  bitableNewTable: '新建数据表',
  bitableDeleteTable: '删除数据表',
  bitableAddField: '添加字段',
  bitableFieldName: '字段名称',
  bitableFieldDescription: '字段说明',
  bitableFieldDescriptionPlaceholder: '可选：说明该字段的填写要求',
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
  bitableViewPivot: '透视视图',
  bitableViewDashboard: '仪表盘视图',
  bitableViewForm: '表单视图',
  bitableViewType: '视图类型',
  bitableDeleteView: '删除视图',
  bitableDuplicateView: '复制视图',
  bitableMoveViewUp: '上移视图',
  bitableMoveViewDown: '下移视图',
  bitableVisibleCount: '显示 {visible} / {total} 条',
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
  bitableUndo: '撤销',
  bitableRedo: '重做',
  bitableFilterAnd: '全部满足',
  bitableFilterOr: '任一满足',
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
  createBitableDoc,
  parseBitable,
  serializeBitable,
  updateBitableField,
} from '../bitable-model'

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

describe('BitableFormView 多维表格表单视图', () => {
  it('支持表单设计、必填校验、提交新增记录并随文件保存', async () => {
    const created = createBitableDoc('信息收集')
    const table = created.tables[0]!
    const nameField = table.fields[0]!
    const statusField = table.fields[1]!
    const baseDoc = updateBitableField(created, table.id, nameField.id, {
      description: '请填写真实姓名',
    })
    const blob = new Blob([serializeBitable(baseDoc)], { type: 'application/json' })
    const onSaved = vi.fn()
    render(
      <BitableEditPanel file={blob} name="信息收集.ibase" onClose={vi.fn()} onSaved={onSaved} />,
    )

    expect(await screen.findByTestId('bitable-edit-panel')).toBeTruthy()
    fireEvent.click(await screen.findByTestId('bitable-add-form-view'))
    expect(await screen.findByTestId('bitable-form')).toBeTruthy()
    expect(screen.getByTestId('bitable-form-heading').textContent).toBe('任务清单')

    fireEvent.change(screen.getByTestId('bitable-form-title-input'), {
      target: { value: '报名登记' },
    })
    fireEvent.change(screen.getByTestId('bitable-form-description-input'), {
      target: { value: '请填写完整信息' },
    })
    fireEvent.change(screen.getByTestId('bitable-form-submit-label-input'), {
      target: { value: '立即提交' },
    })
    fireEvent.change(screen.getByTestId('bitable-form-success-input'), {
      target: { value: '感谢提交' },
    })
    fireEvent.click(screen.getByTestId(`bitable-form-config-required-${nameField.id}`))
    expect(screen.getByTestId('bitable-form-heading').textContent).toBe('报名登记')

    expect(screen.getByTestId(`bitable-form-field-description-${nameField.id}`).textContent).toBe(
      '请填写真实姓名',
    )

    fireEvent.click(screen.getByTestId('bitable-form-submit'))
    expect(screen.getByTestId('bitable-form-status').textContent).toContain('请填写必填项')
    expect(screen.getByTestId(`bitable-form-missing-${nameField.id}`).textContent).toContain(
      '请填写任务名称',
    )

    fireEvent.change(screen.getByRole('textbox', { name: '任务名称' }), {
      target: { value: '李四' },
    })
    expect(screen.queryByTestId(`bitable-form-missing-${nameField.id}`)).toBeNull()
    fireEvent.change(screen.getByRole('combobox', { name: '状态' }), {
      target: { value: '进行中' },
    })
    fireEvent.click(screen.getByTestId('bitable-form-submit'))
    expect(screen.getByTestId('bitable-form-status').textContent).toBe('感谢提交')

    fireEvent.click(screen.getByTestId('bitable-save'))
    await waitFor(() => expect(onSaved).toHaveBeenCalledTimes(1))
    const saved = parseBitable(await (onSaved.mock.calls[0]![0] as Blob).text())
    const savedTable = saved.tables[0]!
    expect(savedTable.fields[0]!.description).toBe('请填写真实姓名')
    expect(savedTable.records).toHaveLength(1)
    expect(savedTable.records[0]!.cells[nameField.id]).toBe('李四')
    expect(savedTable.records[0]!.cells[statusField.id]).toBe('进行中')
    const formView = savedTable.views.find((view) => view.type === 'form')!
    expect(formView.formConfig).toMatchObject({
      title: '报名登记',
      description: '请填写完整信息',
      requiredFieldIds: [nameField.id],
      submitLabel: '立即提交',
      successMessage: '感谢提交',
    })
  })
})
