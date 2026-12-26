// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

const MESSAGES: Record<string, string> = {
  loading: '加载中...',
  bitableSave: '保存多维表格',
  bitableCancel: '取消',
  bitableUnsaved: '有未保存的修改',
  bitableTables: '数据表',
  bitableViews: '视图',
}
const OFFICE_MESSAGES: Record<string, string> = {
  connected: '已连接',
  self: '我',
  online: '{count} 人在线',
}

vi.mock('next-intl', () => ({
  useTranslations: (namespace: string) => (key: string, values?: Record<string, unknown>) => {
    const tpl = (namespace === 'officeCollab' ? OFFICE_MESSAGES : MESSAGES)[key] ?? key
    return values ? tpl.replace(/\{(\w+)\}/g, (_, k: string) => String(values[k] ?? `{${k}}`)) : tpl
  },
}))

let capturedOptions: Record<string, unknown> | null = null
let capturedRemote: ((fields: Record<string, unknown>) => void) | null = null
const sendState = vi.fn()

vi.mock('@/hooks/use-office-collab-document', () => ({
  useOfficeCollabDocument: (options: Record<string, unknown>) => {
    capturedOptions = options
    capturedRemote = options.onRemoteFields as (fields: Record<string, unknown>) => void
    return {
      active: true,
      connected: true,
      synced: true,
      scope: options.scope,
      peers: [
        {
          peerId: 'peer-2',
          name: '小王',
          sheetName: null,
          ref: null,
          isSelf: false,
          color: '#2563eb',
        },
      ],
      sendCell: vi.fn(),
      sendState,
    }
  },
}))

import { BitableEditPanel } from '../bitable-edit-panel'
import {
  addBitableRecord,
  createBitableDoc,
  parseBitable,
  serializeBitable,
  updateBitableCell,
} from '../bitable-model'

afterEach(() => {
  cleanup()
  vi.clearAllMocks()
  capturedOptions = null
  capturedRemote = null
})

describe('BitableEditPanel 多维表格实时协同', () => {
  it('以 ibase 作用域接入统一协同底座，显示在线成员并接受远端文档更新', async () => {
    let doc = createBitableDoc('协同表格')
    const tableId = doc.tables[0]!.id
    doc = addBitableRecord(doc, tableId)
    const recordId = doc.tables[0]!.records[0]!.id
    doc = updateBitableCell(doc, tableId, recordId, doc.tables[0]!.fields[0]!.id, '本地任务')
    const remoteDoc = updateBitableCell(
      doc,
      tableId,
      recordId,
      doc.tables[0]!.fields[0]!.id,
      '远端任务',
    )
    const onSaved = vi.fn()
    render(
      <BitableEditPanel
        file={new Blob([serializeBitable(doc)], { type: 'application/json' })}
        name="协同表格.ibase"
        onClose={vi.fn()}
        onSaved={onSaved}
        collabFileId="file-collab-1"
      />,
    )

    expect(await screen.findByTestId('bitable-view-bar')).toBeTruthy()
    expect(capturedOptions?.scope).toBe('ibase')
    expect(capturedOptions?.fileId).toBe('file-collab-1')
    const presence = screen.getByTestId('office-collab-presence')
    expect(presence.getAttribute('data-collab-count')).toBe('1')
    expect(presence.textContent).toContain('1 人在线')

    act(() => capturedRemote?.({ document: remoteDoc }))
    expect(await screen.findByDisplayValue('远端任务')).toBeTruthy()
    expect(screen.getByText('有未保存的修改')).toBeTruthy()

    fireEvent.click(screen.getByTestId('bitable-save'))
    await waitFor(() => expect(onSaved).toHaveBeenCalledTimes(1))
    const saved = parseBitable(await (onSaved.mock.calls[0]![0] as Blob).text())
    expect(saved.tables[0]!.records[0]!.cells[saved.tables[0]!.fields[0]!.id]).toBe('远端任务')
  })
})
