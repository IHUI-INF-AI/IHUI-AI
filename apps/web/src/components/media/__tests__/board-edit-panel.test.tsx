// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

const MESSAGES: Record<string, string> = {
  boardElementText: '元素文案',
  boardTypeNote: '便签',
  boardTypeText: '文本',
  boardTypeRect: '矩形',
}

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string, values?: Record<string, unknown>) => {
    const tpl = MESSAGES[key] ?? key
    return values ? tpl.replace(/\{(\w+)\}/g, (_, k: string) => String(values[k] ?? `{${k}}`)) : tpl
  },
}))

const downloadBlobMock = vi.fn()
vi.mock('@/lib/download', () => ({
  downloadBlob: (...args: unknown[]) => downloadBlobMock(...args),
}))

import { addBoardElement, createBoardDoc, createBoardElement, serializeBoard } from '../board-model'
import { BoardEditPanel } from '../board-edit-panel'

describe('BoardEditPanel 导出 SVG', () => {
  afterEach(() => {
    cleanup()
    downloadBlobMock.mockReset()
  })

  it('点击导出 SVG 下载包含画板元素的 SVG 文件', async () => {
    const note = createBoardElement('note', { x: 10, y: 20, text: '里程碑' })
    const doc = addBoardElement(createBoardDoc('路线图'), note)
    const file = new File([serializeBoard(doc)], '路线图.iboard', { type: 'application/json' })
    render(<BoardEditPanel file={file} name="路线图.iboard" onClose={() => undefined} />)
    const button = await screen.findByTestId('board-export-svg')
    fireEvent.click(button)
    await waitFor(() => expect(downloadBlobMock).toHaveBeenCalled())
    const [blob, filename] = downloadBlobMock.mock.calls[0] as [Blob, string]
    expect(filename).toBe('路线图.svg')
    const text = await blob.text()
    expect(text).toContain('<svg')
    expect(text).toContain('里程碑')
    expect(text).toContain('viewBox=')
    expect(text).toContain('<title>路线图</title>')
  })

  it('修改画板后 Ctrl+S 快捷键触发保存', async () => {
    const doc = createBoardDoc('快捷键画板')
    const file = new File([serializeBoard(doc)], '快捷键画板.iboard', { type: 'application/json' })
    const onSaved = vi.fn()
    render(
      <BoardEditPanel
        file={file}
        name="快捷键画板.iboard"
        onClose={() => undefined}
        onSaved={onSaved}
      />,
    )
    fireEvent.click(await screen.findByTestId('board-add-note'))
    fireEvent.keyDown(screen.getByTestId('board-edit-panel'), { key: 's', ctrlKey: true })
    await waitFor(() => expect(onSaved).toHaveBeenCalledTimes(1))
  })

  it('添加元素后 Ctrl+Z 撤销，Ctrl+Y 重做', async () => {
    const doc = createBoardDoc('撤销画板')
    const file = new File([serializeBoard(doc)], '撤销画板.iboard', { type: 'application/json' })
    render(<BoardEditPanel file={file} name="撤销画板.iboard" onClose={() => undefined} />)
    fireEvent.click(await screen.findByTestId('board-add-note'))
    expect(document.querySelectorAll('[data-testid^="board-canvas-element-"]')).toHaveLength(1)
    fireEvent.keyDown(screen.getByTestId('board-edit-panel'), { key: 'z', ctrlKey: true })
    await waitFor(() =>
      expect(document.querySelectorAll('[data-testid^="board-canvas-element-"]')).toHaveLength(0),
    )
    fireEvent.keyDown(screen.getByTestId('board-edit-panel'), { key: 'y', ctrlKey: true })
    await waitFor(() =>
      expect(document.querySelectorAll('[data-testid^="board-canvas-element-"]')).toHaveLength(1),
    )
  })

  it('选中元素后按 Delete 删除，按 Escape 取消选中', async () => {
    const doc = createBoardDoc('键盘操作画板')
    const file = new File([serializeBoard(doc)], '键盘操作画板.iboard', {
      type: 'application/json',
    })
    render(<BoardEditPanel file={file} name="键盘操作画板.iboard" onClose={() => undefined} />)
    fireEvent.click(await screen.findByTestId('board-add-note'))
    const panel = screen.getByTestId('board-edit-panel')
    fireEvent.keyDown(panel, { key: 'Escape' })
    expect(screen.queryByTestId('board-resize-handle')).toBeNull()
    fireEvent.pointerDown(document.querySelector('[data-testid^="board-canvas-element-"]')!, {
      pointerId: 1,
      clientX: 0,
      clientY: 0,
    })
    expect(screen.getByTestId('board-resize-handle')).toBeTruthy()
    const textInput = screen.getByLabelText('元素文案')
    fireEvent.keyDown(textInput, { key: 'Escape' })
    expect(screen.getByTestId('board-resize-handle')).toBeTruthy()
    fireEvent.keyDown(panel, { key: 'Delete' })
    await waitFor(() =>
      expect(document.querySelectorAll('[data-testid^="board-canvas-element-"]')).toHaveLength(0),
    )
  })

  it('选中元素后用方向键微调位置，Shift+方向键加速移动', async () => {
    const note = createBoardElement('note', { x: 10, y: 20, text: '定位' })
    const doc = addBoardElement(createBoardDoc('方向键画板'), note)
    const file = new File([serializeBoard(doc)], '方向键画板.iboard', { type: 'application/json' })
    render(<BoardEditPanel file={file} name="方向键画板.iboard" onClose={() => undefined} />)
    const element = (await screen.findByTestId(`board-canvas-element-${note.id}`)) as HTMLElement
    fireEvent.pointerDown(element, { pointerId: 1, clientX: 0, clientY: 0 })
    fireEvent.pointerUp(element, { pointerId: 1, clientX: 0, clientY: 0 })
    const panel = screen.getByTestId('board-edit-panel')
    fireEvent.keyDown(panel, { key: 'ArrowRight' })
    await waitFor(() => expect(element.style.left).toBe('11px'))
    fireEvent.keyDown(panel, { key: 'ArrowDown', shiftKey: true })
    await waitFor(() => expect(element.style.top).toBe('30px'))
  })

  it('选中元素后 Ctrl+D 复制一份并偏移选中', async () => {
    const note = createBoardElement('note', { x: 10, y: 20, text: '复制' })
    const doc = addBoardElement(createBoardDoc('复制画板'), note)
    const file = new File([serializeBoard(doc)], '复制画板.iboard', { type: 'application/json' })
    render(<BoardEditPanel file={file} name="复制画板.iboard" onClose={() => undefined} />)
    const element = (await screen.findByTestId(`board-canvas-element-${note.id}`)) as HTMLElement
    fireEvent.pointerDown(element, { pointerId: 1, clientX: 0, clientY: 0 })
    fireEvent.pointerUp(element, { pointerId: 1, clientX: 0, clientY: 0 })
    fireEvent.keyDown(screen.getByTestId('board-edit-panel'), { key: 'd', ctrlKey: true })
    await waitFor(() =>
      expect(document.querySelectorAll('[data-testid^="board-canvas-element-"]')).toHaveLength(2),
    )
    const elements = Array.from(
      document.querySelectorAll<HTMLElement>('[data-testid^="board-canvas-element-"]'),
    )
    expect(elements[1]!.style.left).toBe('30px')
    expect(elements[1]!.style.top).toBe('40px')
  })
})
