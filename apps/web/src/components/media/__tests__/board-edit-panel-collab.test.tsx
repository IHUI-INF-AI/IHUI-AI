import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

const MESSAGES: Record<string, string> = {
  boardElementText: '元素文案',
  boardTypeNote: '便签',
  boardTypeText: '文本',
  boardTypeRect: '矩形',
  boardSave: '保存画板',
  boardUnsaved: '有未保存的修改',
  boardUndo: '撤销',
  boardRedo: '重做',
  boardCancel: '取消',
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

vi.mock('@/lib/download', () => ({
  downloadBlob: vi.fn(),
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
        { peerId: 'peer-2', name: '小王', sheetName: null, ref: null, isSelf: false, color: '#2563eb' },
      ],
      sendCell: vi.fn(),
      sendState,
    }
  },
}))

import { BoardEditPanel } from '../board-edit-panel'
import {
  addBoardElement,
  createBoardDoc,
  createBoardElement,
  parseBoard,
  serializeBoard,
  updateBoardElement,
} from '../board-model'

afterEach(() => {
  cleanup()
  vi.clearAllMocks()
  capturedOptions = null
  capturedRemote = null
})

describe('BoardEditPanel 画板实时协同', () => {
  it('以 iboard 作用域接入统一协同底座，显示在线成员并合并远端画布变动', async () => {
    const note = createBoardElement('note', { x: 10, y: 20, text: '本地便签' })
    const doc = addBoardElement(createBoardDoc('协同画板'), note)
    const remoteDoc = updateBoardElement(doc, note.id, { text: '远端便签' })
    const onSaved = vi.fn()
    render(
      <BoardEditPanel
        file={new Blob([serializeBoard(doc)], { type: 'application/json' })}
        name="协同画板.iboard"
        collabFileId="file-collab-2"
        onClose={vi.fn()}
        onSaved={onSaved}
      />,
    )

    const canvasElement = await screen.findByTestId(`board-canvas-element-${note.id}`)
    fireEvent.pointerDown(canvasElement, { pointerId: 1, clientX: 0, clientY: 0 })
    fireEvent.pointerUp(canvasElement, { pointerId: 1, clientX: 0, clientY: 0 })
    expect((screen.getByLabelText('元素文案') as HTMLInputElement).value).toBe('本地便签')
    expect(capturedOptions?.scope).toBe('iboard')
    expect(capturedOptions?.fileId).toBe('file-collab-2')
    const presence = screen.getByTestId('office-collab-presence')
    expect(presence.getAttribute('data-collab-count')).toBe('1')
    expect(presence.textContent).toContain('1 人在线')

    act(() => capturedRemote?.({ document: remoteDoc }))
    expect(await screen.findByDisplayValue('远端便签')).toBeTruthy()
    expect(screen.getByText('有未保存的修改')).toBeTruthy()

    fireEvent.click(screen.getByTestId('board-save'))
    await waitFor(() => expect(onSaved).toHaveBeenCalledTimes(1))
    const saved = parseBoard(await (onSaved.mock.calls[0]![0] as Blob).text())
    expect(saved.elements[0]?.text).toBe('远端便签')
  })
})
