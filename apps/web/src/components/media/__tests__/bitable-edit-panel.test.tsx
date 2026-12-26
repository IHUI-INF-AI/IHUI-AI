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
    expect(screen.getByText('任务名称')).toBeTruthy()
    expect(screen.getByText('任务清单')).toBeTruthy()
    expect(fetchMock).toHaveBeenCalledWith('/api/workspace/files/file-1', {
      credentials: 'include',
    })
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
