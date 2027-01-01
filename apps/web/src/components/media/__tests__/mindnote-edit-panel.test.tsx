// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

const MESSAGES: Record<string, string> = {
  mindnoteNodeText: '节点文案',
  mindnoteNewNode: '新节点',
}

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string, values?: Record<string, unknown>) => {
    const tpl = MESSAGES[key] ?? key
    return values ? tpl.replace(/\{(\w+)\}/g, (_, k: string) => String(values[k] ?? `{${k}}`)) : tpl
  },
}))

import {
  addMindNoteChild,
  createMindNoteDoc,
  parseMindNote,
  serializeMindNote,
} from '../mindnote-model'
import { MindNoteEditPanel } from '../mindnote-edit-panel'

afterEach(() => {
  cleanup()
})

describe('MindNoteEditPanel 键盘大纲交互', () => {
  it('Enter 新增子节点并聚焦，Tab / Shift+Tab 调整层级', async () => {
    let doc = createMindNoteDoc('项目大纲')
    doc = addMindNoteChild(doc, doc.root.id, '第一项')
    const file = new File([serializeMindNote(doc)], '项目大纲.imind', { type: 'application/json' })
    const onSaved = vi.fn()
    render(
      <MindNoteEditPanel
        file={file}
        name="项目大纲.imind"
        onClose={() => undefined}
        onSaved={onSaved}
      />,
    )
    const first = (await screen.findAllByLabelText('节点文案'))[1] as HTMLInputElement
    expect(first.value).toBe('第一项')

    fireEvent.keyDown(first, { key: 'Enter', isComposing: true })
    expect(screen.getAllByLabelText('节点文案')).toHaveLength(2)

    fireEvent.keyDown(first, { key: 'Enter' })
    await waitFor(() => expect(screen.getAllByLabelText('节点文案')).toHaveLength(3))
    const inputs = screen.getAllByLabelText('节点文案') as HTMLInputElement[]
    expect(inputs[2]!.value).toBe('新节点')
    await waitFor(() => expect(document.activeElement).toBe(inputs[2]))

    fireEvent.keyDown(inputs[2]!, { key: 'Tab' })
    fireEvent.keyDown(screen.getByTestId('mindnote-edit-panel'), { key: 's', ctrlKey: true })
    await waitFor(() => expect(onSaved).toHaveBeenCalledTimes(1))
    const saved = parseMindNote(await (onSaved.mock.calls[0]![0] as Blob).text())
    expect(saved.root.children[0]!.children[0]!.text).toBe('新节点')

    fireEvent.keyDown(screen.getAllByLabelText('节点文案')[2]!, { key: 'Tab', shiftKey: true })
    fireEvent.keyDown(screen.getByTestId('mindnote-edit-panel'), { key: 's', ctrlKey: true })
    await waitFor(() => expect(onSaved).toHaveBeenCalledTimes(2))
    const saved2 = parseMindNote(await (onSaved.mock.calls[1]![0] as Blob).text())
    expect(saved2.root.children[1]!.text).toBe('新节点')
  })

  it('Ctrl+Z 撤销新增节点，Ctrl+Y 重做', async () => {
    const doc = createMindNoteDoc('可撤销大纲')
    const file = new File([serializeMindNote(doc)], '可撤销大纲.imind', {
      type: 'application/json',
    })
    render(<MindNoteEditPanel file={file} name="可撤销大纲.imind" onClose={() => undefined} />)
    const rootInput = (await screen.findAllByLabelText('节点文案'))[0] as HTMLInputElement
    fireEvent.keyDown(rootInput, { key: 'Enter' })
    await waitFor(() => expect(screen.getAllByLabelText('节点文案')).toHaveLength(2))
    fireEvent.keyDown(screen.getByTestId('mindnote-edit-panel'), { key: 'z', ctrlKey: true })
    await waitFor(() => expect(screen.getAllByLabelText('节点文案')).toHaveLength(1))
    fireEvent.keyDown(screen.getByTestId('mindnote-edit-panel'), { key: 'y', ctrlKey: true })
    await waitFor(() => expect(screen.getAllByLabelText('节点文案')).toHaveLength(2))
  })

  it('Shift+Enter 在当前节点后添加同级节点并聚焦', async () => {
    let doc = createMindNoteDoc('同级大纲')
    doc = addMindNoteChild(doc, doc.root.id, '第一项')
    const file = new File([serializeMindNote(doc)], '同级大纲.imind', { type: 'application/json' })
    render(<MindNoteEditPanel file={file} name="同级大纲.imind" onClose={() => undefined} />)
    const first = (await screen.findAllByLabelText('节点文案'))[1] as HTMLInputElement
    fireEvent.keyDown(first, { key: 'Enter', shiftKey: true })
    await waitFor(() => expect(screen.getAllByLabelText('节点文案')).toHaveLength(3))
    const inputs = screen.getAllByLabelText('节点文案') as HTMLInputElement[]
    expect(inputs[2]!.value).toBe('新节点')
    await waitFor(() => expect(document.activeElement).toBe(inputs[2]))
  })

  it('非根节点的行内提供「添加同级」按钮，点击即可新增同级并聚焦', async () => {
    let doc = createMindNoteDoc('按钮同级大纲')
    doc = addMindNoteChild(doc, doc.root.id, '第一项')
    const file = new File([serializeMindNote(doc)], '按钮同级大纲.imind', { type: 'application/json' })
    render(<MindNoteEditPanel file={file} name="按钮同级大纲.imind" onClose={() => undefined} />)
    await screen.findAllByLabelText('节点文案')
    // 根节点没有同级，只有非根节点行出现「添加同级」按钮
    const siblingButtons = screen.getAllByTestId('mindnote-add-sibling')
    expect(siblingButtons).toHaveLength(1)
    fireEvent.click(siblingButtons[0]!)
    await waitFor(() => expect(screen.getAllByLabelText('节点文案')).toHaveLength(3))
    const inputs = screen.getAllByLabelText('节点文案') as HTMLInputElement[]
    expect(inputs[2]!.value).toBe('新节点')
    await waitFor(() => expect(document.activeElement).toBe(inputs[2]))
  })
})
