import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

const MESSAGES: Record<string, string> = {
  mindnoteNodeText: '节点文案',
  mindnoteNewNode: '新节点',
  mindnoteSave: '保存思维笔记',
  mindnoteUnsaved: '有未保存的修改',
  mindnoteUndo: '撤销',
  mindnoteRedo: '重做',
  mindnoteCancel: '取消',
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
        { peerId: 'peer-2', name: '小王', sheetName: null, ref: null, isSelf: false, color: '#2563eb' },
      ],
      sendCell: vi.fn(),
      sendState,
    }
  },
}))

import { MindNoteEditPanel } from '../mindnote-edit-panel'
import {
  addMindNoteChild,
  createMindNoteDoc,
  parseMindNote,
  serializeMindNote,
  updateMindNoteText,
} from '../mindnote-model'

afterEach(() => {
  cleanup()
  vi.clearAllMocks()
  capturedOptions = null
  capturedRemote = null
})

describe('MindNoteEditPanel 思维笔记实时协同', () => {
  it('以 imind 作用域接入统一协同底座，显示在线成员并接受远端文档合并', async () => {
    let doc = createMindNoteDoc('协同大纲')
    doc = addMindNoteChild(doc, doc.root.id, '本地节点')
    const child = doc.root.children[0]!
    const remoteDoc = updateMindNoteText(doc, child.id, '远端节点')
    const onSaved = vi.fn()
    render(
      <MindNoteEditPanel
        file={new Blob([serializeMindNote(doc)], { type: 'application/json' })}
        name="协同大纲.imind"
        collabFileId="file-collab-1"
        onClose={vi.fn()}
        onSaved={onSaved}
      />,
    )

    expect(await screen.findByDisplayValue('本地节点')).toBeTruthy()
    expect(capturedOptions?.scope).toBe('imind')
    expect(capturedOptions?.fileId).toBe('file-collab-1')
    const presence = screen.getByTestId('office-collab-presence')
    expect(presence.getAttribute('data-collab-count')).toBe('1')
    expect(presence.textContent).toContain('1 人在线')

    act(() => capturedRemote?.({ document: remoteDoc }))
    expect(await screen.findByDisplayValue('远端节点')).toBeTruthy()
    expect(screen.getByText('有未保存的修改')).toBeTruthy()

    fireEvent.click(screen.getByTestId('mindnote-save'))
    await waitFor(() => expect(onSaved).toHaveBeenCalledTimes(1))
    const saved = parseMindNote(await (onSaved.mock.calls[0]![0] as Blob).text())
    expect(saved.root.children[0]?.text).toBe('远端节点')
  })
})
