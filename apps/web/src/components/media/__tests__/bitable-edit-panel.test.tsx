// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

const MESSAGES: Record<string, string> = {
  loading: '加载中...',
  bitableTables: '数据表',
  bitableTableName: '数据表名称',
  bitableNewTable: '新建数据表',
  bitableDeleteTable: '删除数据表',
  bitableAddField: '添加字段',
  bitableFieldName: '字段名称',
  bitableFieldDescription: '字段说明',
  bitableFieldDescriptionPlaceholder: '可选：说明该字段的填写要求',
  bitableFieldType: '字段类型',
  bitableFieldOptions: '选项（用逗号分隔）',
  bitableDeleteField: '删除字段',
  bitableDuplicateField: '复制字段',
  bitableAddRecord: '添加记录',
  bitableDeleteRecord: '删除记录',
  bitableEmptyRecords: '暂无记录，点击“添加记录”开始填写',
  bitableRecordCount: '共 {count} 条记录',
  bitableSave: '保存多维表格',
  bitableCancel: '取消',
  bitableUnsaved: '有未保存的修改',
  bitableLoadFailed: '多维表格加载失败，请稍后重试',
  bitableInvalidFile: '文件格式异常，无法打开多维表格',
  bitableFieldTypeText: '文本',
  bitableFieldTypeNumber: '数字',
  bitableFieldTypeSingleSelect: '单选',
  bitableFieldTypeDate: '日期',
  bitableFieldTypeCheckbox: '复选框',
  bitableFieldTypePerson: '人员',
  bitableNoOptions: '未选择',
  bitableFieldRequired: '请填写字段名称',
  bitableViews: '视图',
  bitableViewName: '视图名称',
  bitableViewGrid: '表格',
  bitableViewKanban: '看板',
  bitableDeleteView: '删除视图',
  bitableViewType: '视图类型',
  bitableVisibleCount: '显示 {visible} / {total} 条',
  bitableSearchPlaceholder: '搜索记录…',
  bitableFilterField: '筛选字段',
  bitableFilterNone: '不筛选',
  bitableFilterValue: '筛选值',
  bitableSortField: '排序字段',
  bitableSortAdd: '添加排序条件',
  bitableSortRemove: '删除排序条件',
  bitableSortNone: '不排序',
  bitableSortDirection: '排序方向',
  bitableSortAsc: '升序',
  bitableSortDesc: '降序',
  bitableGroupBy: '看板分组',
  bitableUngrouped: '未分组',
  bitableNoMatchingRecords: '没有符合筛选条件的记录',
  bitableCheckedCount: '已勾选 {count} 项',
  bitableNumberSummary: '{name} 合计 {sum}',
  bitableUntitledRecord: '未命名记录',
  bitableEmptyGroup: '暂无记录',
  bitableDuplicateView: '复制视图',
  bitableMoveViewUp: '上移视图',
  bitableMoveViewDown: '下移视图',
  bitableFilterOp: '筛选条件',
  bitableFilterOpContains: '包含',
  bitableFilterOpNotContains: '不包含',
  bitableFilterOpEquals: '等于',
  bitableFilterOpNotEquals: '不等于',
  bitableFilterOpIsEmpty: '为空',
  bitableFilterOpIsNotEmpty: '不为空',
  bitableExportCsv: '导出 CSV',
  bitableImportCsv: '导入 CSV',
  bitableImportDone: '已导入 {records} 条记录，新增 {fields} 个字段',
  bitableImportFailed: '导入失败，请检查 CSV 文件',
  bitableFilterAnd: '全部满足（且）',
  bitableFilterOr: '任一满足（或）',
  bitableFilterAdd: '添加筛选条件',
  bitableFilterRemove: '删除筛选条件',
  bitableUndo: '撤销',
  bitableRedo: '重做',
  bitableSelectAllRecords: '全选当前记录',
  bitableSelectRecord: '选择第 {index} 条记录',
  bitableSelectedCount: '已选 {count} 条记录',
  bitableDuplicateRecords: '复制所选记录',
  bitableDeleteRecords: '删除所选记录',
  bitableClearSelection: '取消选择',
  bitableShortcutHint: '编辑单元格后可按 Ctrl+S 保存、Ctrl+Z 撤销、Ctrl+Y 或 Ctrl+Shift+Z 重做，按 Esc 退出当前单元格编辑。',
}

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string, values?: Record<string, unknown>) => {
    const tpl = MESSAGES[key] ?? key
    return values ? tpl.replace(/\{(\w+)\}/g, (_, k: string) => String(values[k] ?? `{${k}}`)) : tpl
  },
}))

import { BitableEditPanel } from '../bitable-edit-panel'
import { BitablePreview } from '../bitable-preview'
import {
  addBitableField,
  addBitableRecord,
  createBitableDoc,
  parseBitable,
  serializeBitable,
  updateBitableCell,
  updateBitableView,
} from '../bitable-model'

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

describe('BitableEditPanel 多维表格编辑面板', () => {
  it('新增记录、填写单元格并保存为新的 .ibase 字节', async () => {
    const blob = new Blob([serializeBitable(createBitableDoc('任务看板'))], {
      type: 'application/json',
    })
    const onSaved = vi.fn()
    render(
      <BitableEditPanel file={blob} name="任务看板.ibase" onClose={vi.fn()} onSaved={onSaved} />,
    )

    expect(await screen.findByTestId('bitable-edit-panel')).toBeTruthy()
    fireEvent.click(await screen.findByTestId('bitable-add-record'))
    fireEvent.change(await screen.findByLabelText('任务名称 · 1'), {
      target: { value: '整理验收清单' },
    })
    expect(screen.getByText('有未保存的修改')).toBeTruthy()
    fireEvent.click(screen.getByTestId('bitable-save'))

    await waitFor(() => expect(onSaved).toHaveBeenCalledTimes(1))
    const [savedBlob, savedName] = onSaved.mock.calls[0] as [Blob, string]
    expect(savedName).toBe('任务看板.ibase')
    const saved = parseBitable(await savedBlob.text())
    const table = saved.tables[0]!
    expect(table.records).toHaveLength(1)
    expect(table.records[0]?.cells[table.fields[0]!.id]).toBe('整理验收清单')
  })

  it('字段说明输入后保存写回 .ibase 字段定义', async () => {
    const blob = new Blob([serializeBitable(createBitableDoc('任务看板'))], {
      type: 'application/json',
    })
    const onSaved = vi.fn()
    render(
      <BitableEditPanel file={blob} name="任务看板.ibase" onClose={vi.fn()} onSaved={onSaved} />,
    )
    expect(await screen.findByTestId('bitable-edit-panel')).toBeTruthy()
    fireEvent.change(screen.getAllByLabelText('字段说明')[0]!, {
      target: { value: '填写任务名称' },
    })
    fireEvent.click(screen.getByTestId('bitable-save'))
    await waitFor(() => expect(onSaved).toHaveBeenCalledTimes(1))
    const saved = parseBitable(await (onSaved.mock.calls[0]![0] as Blob).text())
    expect(saved.tables[0]!.fields[0]!.description).toBe('填写任务名称')
  })

  it('点击字段复制按钮生成副本字段并随保存写回', async () => {
    const doc = createBitableDoc('任务看板')
    const fieldId = doc.tables[0]!.fields[0]!.id
    const blob = new Blob([serializeBitable(doc)], { type: 'application/json' })
    const onSaved = vi.fn()
    render(
      <BitableEditPanel file={blob} name="任务看板.ibase" onClose={vi.fn()} onSaved={onSaved} />,
    )
    expect(await screen.findByTestId('bitable-edit-panel')).toBeTruthy()
    fireEvent.click(screen.getByTestId(`bitable-duplicate-field-${fieldId}`))
    fireEvent.click(screen.getByTestId('bitable-save'))
    await waitFor(() => expect(onSaved).toHaveBeenCalledTimes(1))
    const saved = parseBitable(await (onSaved.mock.calls[0]![0] as Blob).text())
    expect(saved.tables[0]!.fields.map((field) => field.name)).toContain('任务名称 副本')
  })

  it('可以新增单选字段并保存到字段列表', async () => {
    const blob = new Blob([serializeBitable(createBitableDoc('任务看板'))], {
      type: 'application/json',
    })
    const onSaved = vi.fn()
    render(
      <BitableEditPanel file={blob} name="任务看板.ibase" onClose={vi.fn()} onSaved={onSaved} />,
    )

    fireEvent.click(await screen.findByTestId('bitable-open-field-form'))
    fireEvent.change(screen.getByTestId('bitable-new-field-name'), { target: { value: '优先级' } })
    fireEvent.change(screen.getByTestId('bitable-new-field-type'), {
      target: { value: 'single_select' },
    })
    fireEvent.change(screen.getByTestId('bitable-new-field-options'), {
      target: { value: '高, 中, 低' },
    })
    fireEvent.click(screen.getByTestId('bitable-submit-field'))
    expect(screen.getByDisplayValue('优先级')).toBeTruthy()
    fireEvent.click(screen.getByTestId('bitable-save'))
    await waitFor(() => expect(onSaved).toHaveBeenCalledTimes(1))
    const saved = parseBitable(await (onSaved.mock.calls[0]![0] as Blob).text())
    const field = saved.tables[0]!.fields.find((item) => item.name === '优先级')
    expect(field?.type).toBe('single_select')
    expect(field?.options).toEqual(['高', '中', '低'])
  })

  it('可以新增人员字段并保存成员名单', async () => {
    const blob = new Blob([serializeBitable(createBitableDoc('任务看板'))], {
      type: 'application/json',
    })
    const onSaved = vi.fn()
    render(
      <BitableEditPanel file={blob} name="任务看板.ibase" onClose={vi.fn()} onSaved={onSaved} />,
    )

    fireEvent.click(await screen.findByTestId('bitable-open-field-form'))
    fireEvent.change(screen.getByTestId('bitable-new-field-name'), { target: { value: '参与人' } })
    fireEvent.change(screen.getByTestId('bitable-new-field-type'), {
      target: { value: 'person' },
    })
    fireEvent.change(screen.getByTestId('bitable-new-field-options'), {
      target: { value: '张三, 李四' },
    })
    fireEvent.click(screen.getByTestId('bitable-submit-field'))
    fireEvent.click(screen.getByTestId('bitable-save'))
    await waitFor(() => expect(onSaved).toHaveBeenCalledTimes(1))
    const saved = parseBitable(await (onSaved.mock.calls[0]![0] as Blob).text())
    const field = saved.tables[0]!.fields.find((item) => item.name === '参与人')
    expect(field?.type).toBe('person')
    expect(field?.options).toEqual(['张三', '李四'])
  })

  it('人员字段支持多成员勾选、保存与只读预览展示', async () => {
    let doc = createBitableDoc('人员协作')
    const tableId = doc.tables[0]!.id
    doc = addBitableField(doc, tableId, '参与人', 'person', ['张三', '李四', '王五'])
    doc = addBitableRecord(doc, tableId)
    const blob = new Blob([serializeBitable(doc)], { type: 'application/json' })
    const onSaved = vi.fn()
    render(
      <BitableEditPanel file={blob} name="人员协作.ibase" onClose={vi.fn()} onSaved={onSaved} />,
    )

    expect(await screen.findByTestId('bitable-view-bar')).toBeTruthy()
    expect(screen.getByTestId('bitable-person-field')).toBeTruthy()
    const zhang = screen.getAllByRole('button', { name: '张三' })[0]!
    fireEvent.click(zhang)
    fireEvent.click(screen.getAllByRole('button', { name: '王五' })[0]!)
    expect(zhang.getAttribute('aria-pressed')).toBe('true')
    expect(screen.getAllByRole('button', { name: '李四' })[0]!.getAttribute('aria-pressed')).toBe(
      'false',
    )

    fireEvent.click(screen.getByTestId('bitable-save'))
    await waitFor(() => expect(onSaved).toHaveBeenCalledTimes(1))
    const saved = parseBitable(await (onSaved.mock.calls[0]![0] as Blob).text())
    const savedTable = saved.tables[0]!
    const savedField = savedTable.fields.find((field) => field.name === '参与人')!
    expect(savedField.type).toBe('person')
    expect(savedTable.records[0]!.cells[savedField.id]).toEqual(['张三', '王五'])

    cleanup()
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      text: async () => serializeBitable(saved),
    })
    vi.stubGlobal('fetch', fetchMock)
    render(<BitablePreview src="/api/workspace/files/team" />)
    expect(await screen.findByText('张三')).toBeTruthy()
    expect(screen.getByText('王五')).toBeTruthy()
    expect(screen.queryByTestId('bitable-person-field')).toBeNull()
  })

  it('支持新建看板视图、搜索筛选与保存视图配置', async () => {
    const baseDoc = createBitableDoc('任务看板')
    const statusFieldId = baseDoc.tables[0]!.fields[1]!.id
    const blob = new Blob([serializeBitable(baseDoc)], {
      type: 'application/json',
    })
    const onSaved = vi.fn()
    render(
      <BitableEditPanel file={blob} name="任务看板.ibase" onClose={vi.fn()} onSaved={onSaved} />,
    )

    expect(await screen.findByTestId('bitable-view-bar')).toBeTruthy()
    fireEvent.click(await screen.findByTestId('bitable-add-record'))
    fireEvent.change(await screen.findByLabelText('任务名称 · 1'), {
      target: { value: '整理验收清单' },
    })
    fireEvent.change(screen.getByLabelText('状态 · 1'), { target: { value: '待开始' } })
    expect(screen.getByTestId('bitable-checked-summary').textContent).toContain('已勾选 0 项')
    expect(screen.getByTestId('bitable-visible-count').textContent).toContain('显示 1 / 1 条')

    fireEvent.click(screen.getByTestId('bitable-add-kanban-view'))
    expect(await screen.findByTestId('bitable-kanban')).toBeTruthy()
    expect(screen.getByTestId('bitable-kanban-col-待开始')).toBeTruthy()
    expect(screen.getByTestId('bitable-kanban-card').textContent).toContain('整理验收清单')

    fireEvent.change(screen.getByTestId('bitable-search'), { target: { value: '不存在' } })
    expect(screen.getByTestId('bitable-visible-count').textContent).toContain('显示 0 / 1 条')
    expect(screen.queryByTestId('bitable-kanban-card')).toBeNull()
    fireEvent.change(screen.getByTestId('bitable-search'), { target: { value: '验收' } })
    expect(screen.getByTestId('bitable-kanban-card').textContent).toContain('整理验收清单')

    fireEvent.click(screen.getByTestId('bitable-add-grid-view'))
    expect(screen.getByTestId('bitable-visible-count').textContent).toContain('显示 1 / 1 条')
    fireEvent.change(screen.getByTestId('bitable-filter-field'), {
      target: { value: statusFieldId },
    })
    fireEvent.change(screen.getByTestId('bitable-filter-value'), { target: { value: '已完成' } })
    expect(screen.getByTestId('bitable-no-matching-records')).toBeTruthy()
    expect(screen.getByTestId('bitable-visible-count').textContent).toContain('显示 0 / 1 条')
    fireEvent.change(screen.getByTestId('bitable-filter-value'), { target: { value: '待开始' } })
    expect(screen.getByTestId('bitable-visible-count').textContent).toContain('显示 1 / 1 条')

    fireEvent.click(screen.getByTestId('bitable-save'))
    await waitFor(() => expect(onSaved).toHaveBeenCalledTimes(1))
    const saved = parseBitable(await (onSaved.mock.calls[0]![0] as Blob).text())
    expect(saved.tables[0]?.views).toHaveLength(3)
    expect(saved.tables[0]?.views.map((view) => view.type)).toEqual(['grid', 'kanban', 'grid'])
    expect(saved.tables[0]?.views[2]?.filterFieldId).toBe(saved.tables[0]?.fields[1]?.id)
    expect(saved.tables[0]?.records).toHaveLength(1)
  })

  it('支持筛选运算符、复制与上下移动视图并保存', async () => {
    let doc = createBitableDoc('视图与筛选')
    const tableId = doc.tables[0]!.id
    const fields = doc.tables[0]!.fields
    const addRecord = (title: string, status: string): void => {
      doc = addBitableRecord(doc, tableId)
      const recordId = doc.tables[0]!.records.at(-1)!.id
      doc = updateBitableCell(doc, tableId, recordId, fields[0]!.id, title)
      doc = updateBitableCell(doc, tableId, recordId, fields[1]!.id, status)
    }
    addRecord('任务甲', '待开始')
    addRecord('任务乙', '已完成')
    addRecord('任务丙', '')
    const blob = new Blob([serializeBitable(doc)], { type: 'application/json' })
    const onSaved = vi.fn()
    render(
      <BitableEditPanel file={blob} name="视图与筛选.ibase" onClose={vi.fn()} onSaved={onSaved} />,
    )

    expect(await screen.findByTestId('bitable-view-bar')).toBeTruthy()
    expect(screen.getByTestId('bitable-visible-count').textContent).toContain('显示 3 / 3 条')
    fireEvent.change(screen.getByTestId('bitable-filter-field'), {
      target: { value: fields[1]!.id },
    })
    expect((screen.getByTestId('bitable-filter-op') as HTMLSelectElement).value).toBe('contains')
    fireEvent.change(screen.getByTestId('bitable-filter-op'), { target: { value: 'equals' } })
    fireEvent.change(screen.getByTestId('bitable-filter-value'), { target: { value: '待开始' } })
    expect(screen.getByTestId('bitable-visible-count').textContent).toContain('显示 1 / 3 条')

    fireEvent.click(screen.getByTestId('bitable-duplicate-view'))
    expect((screen.getByTestId('bitable-view-name') as HTMLInputElement).value).toBe(
      '表格视图 副本',
    )
    expect(screen.getByTestId('bitable-visible-count').textContent).toContain('显示 1 / 3 条')
    fireEvent.click(screen.getByTestId('bitable-move-view-up'))
    const select = screen.getByTestId('bitable-view-select') as HTMLSelectElement
    expect(select.options[0]?.textContent).toBe('表格视图 副本')
    expect((screen.getByTestId('bitable-move-view-up') as HTMLButtonElement).disabled).toBe(true)

    fireEvent.change(screen.getByTestId('bitable-filter-op'), { target: { value: 'is_empty' } })
    expect(screen.queryByTestId('bitable-filter-value')).toBeNull()
    expect(screen.getByTestId('bitable-visible-count').textContent).toContain('显示 1 / 3 条')
    fireEvent.change(screen.getByTestId('bitable-filter-op'), { target: { value: 'not_equals' } })
    expect(screen.getByTestId('bitable-filter-value')).toBeTruthy()
    expect(screen.getByTestId('bitable-visible-count').textContent).toContain('显示 2 / 3 条')

    expect(screen.getByTestId('bitable-export-csv')).toBeTruthy()
    expect(screen.getByTestId('bitable-import-csv')).toBeTruthy()
    fireEvent.click(screen.getByTestId('bitable-save'))
    await waitFor(() => expect(onSaved).toHaveBeenCalledTimes(1))
    const saved = parseBitable(await (onSaved.mock.calls[0]![0] as Blob).text())
    expect(saved.tables[0]?.views).toHaveLength(2)
    expect(saved.tables[0]?.views[0]?.name).toBe('表格视图 副本')
    expect(saved.tables[0]?.views[0]?.filterOp).toBe('not_equals')
    expect(saved.tables[0]?.views[0]?.filterValue).toBe('待开始')
    expect(saved.tables[0]?.views[1]?.filterOp).toBe('equals')
  })

  it('支持添加多个筛选条件并按且/或组合，保存后保留配置', async () => {
    let doc = createBitableDoc('多条件筛选')
    const tableId = doc.tables[0]!.id
    const fields = doc.tables[0]!.fields
    const addRecord = (title: string, status: string): void => {
      doc = addBitableRecord(doc, tableId)
      const recordId = doc.tables[0]!.records.at(-1)!.id
      doc = updateBitableCell(doc, tableId, recordId, fields[0]!.id, title)
      doc = updateBitableCell(doc, tableId, recordId, fields[1]!.id, status)
    }
    addRecord('任务甲', '待开始')
    addRecord('任务乙', '已完成')
    addRecord('任务丙', '待开始')
    const blob = new Blob([serializeBitable(doc)], { type: 'application/json' })
    const onSaved = vi.fn()
    render(
      <BitableEditPanel file={blob} name="多条件筛选.ibase" onClose={vi.fn()} onSaved={onSaved} />,
    )

    expect(await screen.findByTestId('bitable-filter-panel')).toBeTruthy()
    fireEvent.change(screen.getByTestId('bitable-filter-field'), {
      target: { value: fields[1]!.id },
    })
    fireEvent.change(screen.getByTestId('bitable-filter-op'), { target: { value: 'equals' } })
    fireEvent.change(screen.getByTestId('bitable-filter-value'), {
      target: { value: '待开始' },
    })
    expect(screen.getByTestId('bitable-visible-count').textContent).toContain('显示 2 / 3 条')
    expect(screen.queryByTestId('bitable-filter-logic')).toBeNull()

    fireEvent.click(screen.getByTestId('bitable-filter-add'))
    expect(screen.getByTestId('bitable-filter-field-1')).toBeTruthy()
    expect((screen.getByTestId('bitable-filter-logic') as HTMLSelectElement).value).toBe('and')
    fireEvent.change(screen.getByTestId('bitable-filter-value-1'), {
      target: { value: '乙' },
    })
    expect(screen.getByTestId('bitable-visible-count').textContent).toContain('显示 0 / 3 条')

    fireEvent.change(screen.getByTestId('bitable-filter-logic'), { target: { value: 'or' } })
    expect(screen.getByTestId('bitable-visible-count').textContent).toContain('显示 3 / 3 条')

    fireEvent.click(screen.getByTestId('bitable-filter-remove-1'))
    expect(screen.queryByTestId('bitable-filter-logic')).toBeNull()
    expect(screen.getByTestId('bitable-visible-count').textContent).toContain('显示 2 / 3 条')

    fireEvent.click(screen.getByTestId('bitable-filter-add'))
    fireEvent.change(screen.getByTestId('bitable-filter-value-1'), {
      target: { value: '乙' },
    })
    fireEvent.change(screen.getByTestId('bitable-filter-logic'), { target: { value: 'or' } })
    expect(screen.getByTestId('bitable-visible-count').textContent).toContain('显示 3 / 3 条')

    fireEvent.click(screen.getByTestId('bitable-save'))
    await waitFor(() => expect(onSaved).toHaveBeenCalledTimes(1))
    const saved = parseBitable(await (onSaved.mock.calls[0]![0] as Blob).text())
    const savedView = saved.tables[0]!.views[0]!
    expect(savedView.filters).toHaveLength(2)
    expect(savedView.filters?.[0]?.operator).toBe('equals')
    expect(savedView.filters?.[1]?.fieldId).toBe(fields[0]!.id)
    expect(savedView.filterLogic).toBe('or')
  })

  it('编辑态可导入 CSV 并提示导入结果', async () => {
    const doc = createBitableDoc('CSV 导入')
    const blob = new Blob([serializeBitable(doc)], { type: 'application/json' })
    const onSaved = vi.fn()
    render(
      <BitableEditPanel file={blob} name="CSV 导入.ibase" onClose={vi.fn()} onSaved={onSaved} />,
    )

    expect(await screen.findByTestId('bitable-view-bar')).toBeTruthy()
    const csvText = '任务名称,状态,已完成,负责人\r\n导入任务,待开始,是,张三'
    const file = new File([csvText], '导入.csv', { type: 'text/csv' })
    Object.defineProperty(file, 'text', { value: async () => csvText })
    fireEvent.change(screen.getByTestId('bitable-import-csv-input'), {
      target: { files: [file] },
    })
    await waitFor(() =>
      expect(screen.getByTestId('bitable-csv-status').textContent).toContain(
        '已导入 1 条记录，新增 0 个字段',
      ),
    )
    expect(screen.getByTestId('bitable-visible-count').textContent).toContain('显示 1 / 1 条')
    expect(screen.getByDisplayValue('导入任务')).toBeTruthy()
    fireEvent.click(screen.getByTestId('bitable-save'))
    await waitFor(() => expect(onSaved).toHaveBeenCalledTimes(1))
    const saved = parseBitable(await (onSaved.mock.calls[0]![0] as Blob).text())
    const record = saved.tables[0]!.records[0]!
    expect(record.cells[saved.tables[0]!.fields.find((field) => field.name === '已完成')!.id]).toBe(
      true,
    )
    expect(record.cells[saved.tables[0]!.fields.find((field) => field.name === '负责人')!.id]).toBe(
      '张三',
    )
  })

  it('非法多维表格文件给出格式异常提示', async () => {
    render(
      <BitableEditPanel
        file={new Blob(['{bad json'], { type: 'application/json' })}
        name="broken.ibase"
        onClose={vi.fn()}
      />,
    )
    expect(await screen.findByText('文件格式异常，无法打开多维表格')).toBeTruthy()
  })

  it('支持多选、附件与公式字段的编辑、实时求值并保存', async () => {
    let doc = createBitableDoc('高级字段')
    const tableId = doc.tables[0]!.id
    doc = addBitableField(doc, tableId, '标签', 'multi_select', ['紧急', '重要'])
    doc = addBitableField(doc, tableId, '附件', 'attachment')
    doc = addBitableField(doc, tableId, '数量', 'number')
    doc = addBitableField(doc, tableId, '单价', 'number')
    doc = addBitableField(doc, tableId, '金额', 'formula', [], '{数量} * {单价}')
    const fields = doc.tables[0]!.fields
    const fieldId = (name: string): string => fields.find((field) => field.name === name)!.id
    doc = addBitableRecord(doc, tableId)
    const recordId = doc.tables[0]!.records[0]!.id
    doc = updateBitableCell(doc, tableId, recordId, fieldId('任务名称'), '采购设备')
    doc = updateBitableCell(doc, tableId, recordId, fieldId('标签'), ['紧急'])
    doc = updateBitableCell(
      doc,
      tableId,
      recordId,
      fieldId('附件'),
      '旧报价|https://aizhs.top/old.pdf',
    )
    doc = updateBitableCell(doc, tableId, recordId, fieldId('数量'), '3')
    doc = updateBitableCell(doc, tableId, recordId, fieldId('单价'), '4')
    const blob = new Blob([serializeBitable(doc)], { type: 'application/json' })
    const onSaved = vi.fn()
    render(
      <BitableEditPanel file={blob} name="高级字段.ibase" onClose={vi.fn()} onSaved={onSaved} />,
    )

    expect(await screen.findByTestId('bitable-view-bar')).toBeTruthy()
    expect(screen.getByTestId('bitable-formula-cell').textContent).toBe('12')
    const important = screen.getAllByRole('button', { name: '重要' })[0]!
    expect(important.getAttribute('aria-pressed')).toBe('false')
    fireEvent.click(important)
    fireEvent.change(screen.getByLabelText('附件 · 1'), {
      target: { value: '新报价|https://aizhs.top/new.pdf' },
    })
    fireEvent.change(screen.getByLabelText('数量 · 1'), { target: { value: '5' } })
    expect(screen.getByTestId('bitable-formula-cell').textContent).toBe('20')

    fireEvent.click(screen.getByTestId('bitable-save'))
    await waitFor(() => expect(onSaved).toHaveBeenCalledTimes(1))
    const saved = parseBitable(await (onSaved.mock.calls[0]![0] as Blob).text())
    const savedTable = saved.tables[0]!
    const savedRecord = savedTable.records[0]!
    expect(savedRecord.cells[fieldId('标签')]).toEqual(['紧急', '重要'])
    expect(savedRecord.cells[fieldId('附件')]).toBe('新报价|https://aizhs.top/new.pdf')
    expect(savedTable.fields.find((field) => field.name === '金额')?.formula).toBe(
      '{数量} * {单价}',
    )

    // 预览态展示多选标签、附件链接与公式结果
    cleanup()
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      text: async () => serializeBitable(saved),
    })
    vi.stubGlobal('fetch', fetchMock)
    render(<BitablePreview src="/api/workspace/files/advanced" />)
    expect(await screen.findByText('紧急')).toBeTruthy()
    expect(screen.getByRole('link', { name: '新报价' }).getAttribute('href')).toBe(
      'https://aizhs.top/new.pdf',
    )
    expect(screen.getByTestId('bitable-formula-cell').textContent).toBe('20')
  })

  it('支持甘特视图与透视视图的创建、配置、汇总渲染并保存', async () => {
    let doc = createBitableDoc('视图增强')
    const tableId = doc.tables[0]!.id
    doc = addBitableField(doc, tableId, '开始日期', 'date')
    doc = addBitableField(doc, tableId, '结束日期', 'date')
    doc = addBitableField(doc, tableId, '工时', 'number')
    doc = addBitableField(doc, tableId, '优先级', 'single_select', ['高', '低'])
    const fields = doc.tables[0]!.fields
    const fieldId = (name: string): string => fields.find((field) => field.name === name)!.id
    const addRecord = (
      title: string,
      status: string,
      priority: string,
      start: string,
      end: string,
      hours: string,
    ): void => {
      doc = addBitableRecord(doc, tableId)
      const recordId = doc.tables[0]!.records.at(-1)!.id
      doc = updateBitableCell(doc, tableId, recordId, fieldId('任务名称'), title)
      doc = updateBitableCell(doc, tableId, recordId, fieldId('状态'), status)
      doc = updateBitableCell(doc, tableId, recordId, fieldId('优先级'), priority)
      doc = updateBitableCell(doc, tableId, recordId, fieldId('开始日期'), start)
      doc = updateBitableCell(doc, tableId, recordId, fieldId('结束日期'), end)
      doc = updateBitableCell(doc, tableId, recordId, fieldId('工时'), hours)
    }
    addRecord('设计', '进行中', '高', '2026-12-01', '2026-12-05', '4')
    addRecord('开发', '进行中', '低', '2026-12-03', '2026-12-10', '6')
    addRecord('验收', '已完成', '低', '2026-12-08', '2026-12-09', '2')
    const blob = new Blob([serializeBitable(doc)], { type: 'application/json' })
    const onSaved = vi.fn()
    render(
      <BitableEditPanel file={blob} name="视图增强.ibase" onClose={vi.fn()} onSaved={onSaved} />,
    )

    expect(await screen.findByTestId('bitable-view-bar')).toBeTruthy()
    fireEvent.click(screen.getByTestId('bitable-add-gantt-view'))
    expect(screen.getByTestId('bitable-gantt')).toBeTruthy()
    expect(screen.getAllByTestId('bitable-gantt-row')).toHaveLength(3)
    expect(screen.getAllByTestId('bitable-gantt-bar')).toHaveLength(3)
    expect((screen.getByTestId('bitable-gantt-start') as HTMLSelectElement).value).toBe(
      fieldId('开始日期'),
    )
    expect((screen.getByTestId('bitable-gantt-end') as HTMLSelectElement).value).toBe(
      fieldId('结束日期'),
    )

    fireEvent.click(screen.getByTestId('bitable-add-pivot-view'))
    expect(screen.getByTestId('bitable-pivot')).toBeTruthy()
    fireEvent.change(screen.getByTestId('bitable-pivot-column'), {
      target: { value: fieldId('优先级') },
    })
    expect(screen.getByTestId('bitable-pivot-col-高')).toBeTruthy()
    expect(screen.getByTestId('bitable-pivot-col-低')).toBeTruthy()
    expect(screen.getByTestId('bitable-pivot-grand-total').textContent).toBe('12')
    fireEvent.change(screen.getByTestId('bitable-pivot-aggregation'), {
      target: { value: 'avg' },
    })
    expect(screen.getByTestId('bitable-pivot-grand-total').textContent).toBe('4')

    fireEvent.click(screen.getByTestId('bitable-save'))
    await waitFor(() => expect(onSaved).toHaveBeenCalledTimes(1))
    const saved = parseBitable(await (onSaved.mock.calls[0]![0] as Blob).text())
    const savedViews = saved.tables[0]!.views
    expect(savedViews.map((view) => view.type)).toEqual(['grid', 'gantt', 'pivot'])
    const savedGantt = savedViews.find((view) => view.type === 'gantt')!
    expect(savedGantt.startFieldId).toBe(fieldId('开始日期'))
    expect(savedGantt.endFieldId).toBe(fieldId('结束日期'))
    const savedPivot = savedViews.find((view) => view.type === 'pivot')!
    expect(savedPivot.pivotColumnFieldId).toBe(fieldId('优先级'))
    expect(savedPivot.pivotAggregation).toBe('avg')
    expect(savedPivot.pivotValueFieldId).toBe(fieldId('工时'))
  })

  it('支持按钮与快捷键撤销重做编辑并保存恢复后的结果', async () => {
    const blob = new Blob([serializeBitable(createBitableDoc('撤销重做'))], {
      type: 'application/json',
    })
    const onSaved = vi.fn()
    render(
      <BitableEditPanel file={blob} name="撤销重做.ibase" onClose={vi.fn()} onSaved={onSaved} />,
    )
    expect(await screen.findByTestId('bitable-edit-panel')).toBeTruthy()
    const undoButton = screen.getByTestId('bitable-undo') as HTMLButtonElement
    const redoButton = screen.getByTestId('bitable-redo') as HTMLButtonElement
    expect(undoButton.disabled).toBe(true)
    expect(redoButton.disabled).toBe(true)
    expect(screen.getByTestId('bitable-shortcut-hint').textContent).toContain('Ctrl+S')
    expect(screen.getByTestId('bitable-shortcut-hint').textContent).toContain('Esc')

    fireEvent.click(screen.getByTestId('bitable-add-record'))
    const cell = () => screen.getByLabelText('任务名称 · 1') as HTMLInputElement
    cell().focus()
    expect(document.activeElement).toBe(cell())
    fireEvent.keyDown(cell(), { key: 'Escape' })
    expect(document.activeElement).not.toBe(cell())
    fireEvent.change(cell(), { target: { value: '第一版' } })
    fireEvent.change(cell(), { target: { value: '第二版' } })
    fireEvent.click(screen.getByTestId('bitable-undo'))
    expect(cell().value).toBe('第一版')
    fireEvent.click(screen.getByTestId('bitable-undo'))
    expect(cell().value).toBe('')
    expect((screen.getByTestId('bitable-redo') as HTMLButtonElement).disabled).toBe(false)
    fireEvent.click(screen.getByTestId('bitable-redo'))
    expect(cell().value).toBe('第一版')

    fireEvent.keyDown(screen.getByTestId('bitable-edit-panel'), { key: 'z', ctrlKey: true })
    expect(cell().value).toBe('')
    fireEvent.keyDown(screen.getByTestId('bitable-edit-panel'), {
      key: 'z',
      ctrlKey: true,
      shiftKey: true,
    })
    expect(cell().value).toBe('第一版')
    fireEvent.keyDown(screen.getByTestId('bitable-edit-panel'), { key: 'y', ctrlKey: true })
    expect(cell().value).toBe('第二版')

    fireEvent.keyDown(screen.getByTestId('bitable-edit-panel'), { key: 's', ctrlKey: true })
    await waitFor(() => expect(onSaved).toHaveBeenCalledTimes(1))
    const [savedBlob] = onSaved.mock.calls[0] as [Blob, string]
    const saved = parseBitable(await savedBlob.text())
    expect(saved.tables[0]!.records).toHaveLength(1)
    expect(saved.tables[0]!.records[0]!.cells[saved.tables[0]!.fields[0]!.id]).toBe('第二版')
  })

  it('支持勾选记录批量复制与批量删除并保存', async () => {
    const blob = new Blob([serializeBitable(createBitableDoc('批量操作'))], {
      type: 'application/json',
    })
    const onSaved = vi.fn()
    render(
      <BitableEditPanel file={blob} name="批量操作.ibase" onClose={vi.fn()} onSaved={onSaved} />,
    )
    expect(await screen.findByTestId('bitable-edit-panel')).toBeTruthy()
    for (let index = 0; index < 3; index += 1) {
      fireEvent.click(screen.getByTestId('bitable-add-record'))
    }
    fireEvent.change(screen.getByLabelText('任务名称 · 1'), { target: { value: '甲' } })
    fireEvent.change(screen.getByLabelText('任务名称 · 2'), { target: { value: '乙' } })
    fireEvent.change(screen.getByLabelText('任务名称 · 3'), { target: { value: '丙' } })

    fireEvent.click(screen.getByLabelText('选择第 1 条记录'))
    fireEvent.click(screen.getByLabelText('选择第 2 条记录'))
    expect(screen.getByTestId('bitable-batch-bar')).toBeTruthy()
    expect(screen.getByText('已选 2 条记录')).toBeTruthy()
    fireEvent.click(screen.getByTestId('bitable-duplicate-selected'))
    expect(screen.queryByTestId('bitable-batch-bar')).toBeNull()
    expect(screen.getAllByLabelText(/^选择第 /)).toHaveLength(5)

    fireEvent.click(screen.getByLabelText('选择第 1 条记录'))
    fireEvent.click(screen.getByLabelText('选择第 2 条记录'))
    fireEvent.click(screen.getByTestId('bitable-delete-selected'))
    expect(screen.queryByTestId('bitable-batch-bar')).toBeNull()
    expect(screen.getAllByLabelText(/^选择第 /)).toHaveLength(3)

    fireEvent.click(screen.getByTestId('bitable-save'))
    await waitFor(() => expect(onSaved).toHaveBeenCalledTimes(1))
    const [savedBlob] = onSaved.mock.calls[0] as [Blob, string]
    const saved = parseBitable(await savedBlob.text())
    const table = saved.tables[0]!
    expect(table.records.map((record) => record.cells[table.fields[0]!.id])).toEqual([
      '丙',
      '甲',
      '乙',
    ])

    fireEvent.click(screen.getByLabelText('全选当前记录'))
    expect(screen.getByText('已选 3 条记录')).toBeTruthy()
    fireEvent.click(screen.getByTestId('bitable-clear-selection'))
    expect(screen.queryByTestId('bitable-batch-bar')).toBeNull()
  })

  it('支持添加多条排序条件、分别设置方向并保存为多字段排序', async () => {
    const base = createBitableDoc('多字段排序')
    const fields = base.tables[0]!.fields
    const statusField = fields.find((field) => field.name === '状态')!
    const ownerField = fields.find((field) => field.name === '负责人')!
    const blob = new Blob([serializeBitable(base)], { type: 'application/json' })
    const onSaved = vi.fn()
    render(
      <BitableEditPanel file={blob} name="多字段排序.ibase" onClose={vi.fn()} onSaved={onSaved} />,
    )
    expect(await screen.findByTestId('bitable-edit-panel')).toBeTruthy()

    fireEvent.click(screen.getByTestId('bitable-sort-add'))
    fireEvent.change(screen.getByTestId('bitable-sort-field'), {
      target: { value: statusField.id },
    })
    fireEvent.change(screen.getByTestId('bitable-sort-direction'), { target: { value: 'desc' } })
    fireEvent.click(screen.getByTestId('bitable-sort-add'))
    fireEvent.change(screen.getByTestId('bitable-sort-field-1'), {
      target: { value: ownerField.id },
    })
    fireEvent.change(screen.getByTestId('bitable-sort-direction-1'), {
      target: { value: 'desc' },
    })
    expect(screen.getByTestId('bitable-sort-remove-1')).toBeTruthy()

    fireEvent.click(screen.getByTestId('bitable-save'))
    await waitFor(() => expect(onSaved).toHaveBeenCalledTimes(1))
    const saved = parseBitable(await (onSaved.mock.calls[0]![0] as Blob).text())
    const view = saved.tables[0]!.views[0]!
    expect(view.sorts).toEqual([
      { fieldId: statusField.id, direction: 'desc' },
      { fieldId: ownerField.id, direction: 'desc' },
    ])
    expect(view.sort).toEqual({ fieldId: statusField.id, direction: 'desc' })
  })

  it('删除主排序条件后次排序自动提升为单排序', async () => {
    let doc = createBitableDoc('删除排序条件')
    const tableId = doc.tables[0]!.id
    const viewId = doc.tables[0]!.views[0]!.id
    const fields = doc.tables[0]!.fields
    const statusField = fields.find((field) => field.name === '状态')!
    const ownerField = fields.find((field) => field.name === '负责人')!
    doc = updateBitableView(doc, tableId, viewId, {
      sorts: [
        { fieldId: statusField.id, direction: 'asc' },
        { fieldId: ownerField.id, direction: 'desc' },
      ],
    })
    const blob = new Blob([serializeBitable(doc)], { type: 'application/json' })
    const onSaved = vi.fn()
    render(
      <BitableEditPanel
        file={blob}
        name="删除排序条件.ibase"
        onClose={vi.fn()}
        onSaved={onSaved}
      />,
    )
    expect(await screen.findByTestId('bitable-edit-panel')).toBeTruthy()
    fireEvent.click(screen.getByTestId('bitable-sort-remove'))
    expect(screen.queryByTestId('bitable-sort-field-1')).toBeNull()
    expect((screen.getByTestId('bitable-sort-field') as HTMLSelectElement).value).toBe(
      ownerField.id,
    )
    fireEvent.click(screen.getByTestId('bitable-save'))
    await waitFor(() => expect(onSaved).toHaveBeenCalledTimes(1))
    const saved = parseBitable(await (onSaved.mock.calls[0]![0] as Blob).text())
    const view = saved.tables[0]!.views[0]!
    expect(view.sort).toEqual({ fieldId: ownerField.id, direction: 'desc' })
    expect(view.sorts).toBeUndefined()
  })
})

describe('BitablePreview 多维表格只读预览', () => {
  it('读取 .ibase 字节并渲染数据表与记录', async () => {
    let doc = createBitableDoc('项目看板')
    const tableId = doc.tables[0]!.id
    const titleFieldId = doc.tables[0]!.fields[0]!.id
    doc = addBitableRecord(doc, tableId)
    doc = updateBitableCell(
      doc,
      tableId,
      doc.tables[0]!.records[0]!.id,
      titleFieldId,
      '完成对标分析',
    )
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      text: async () => serializeBitable(doc),
    })
    vi.stubGlobal('fetch', fetchMock)

    render(<BitablePreview src="/api/workspace/files/file-1" />)

    expect(await screen.findByText('完成对标分析')).toBeTruthy()
    expect(screen.getAllByText('任务名称').length).toBeGreaterThan(0)
    expect(screen.getByText('任务清单')).toBeTruthy()
    expect(fetchMock).toHaveBeenCalledWith('/api/workspace/files/file-1', {
      credentials: 'include',
    })
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
