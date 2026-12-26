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
  bitableFieldType: '字段类型',
  bitableFieldOptions: '选项（用逗号分隔）',
  bitableDeleteField: '删除字段',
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
  addBitableRecord,
  createBitableDoc,
  parseBitable,
  serializeBitable,
  updateBitableCell,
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
      <BitableEditPanel
        file={blob}
        name="多条件筛选.ibase"
        onClose={vi.fn()}
        onSaved={onSaved}
      />,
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
