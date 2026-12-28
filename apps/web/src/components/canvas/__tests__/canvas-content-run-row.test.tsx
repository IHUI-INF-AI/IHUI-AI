// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import {
  CANVAS_ACTION_NODE_TYPE,
  addCanvasEdge,
  addCanvasNode,
  createCanvasNode,
  createCanvasStore,
  createEmptyCanvasDocument,
} from '@ihui/shared/canvas'
import { CanvasWorkbenchContext } from '@/components/canvas/canvas-context'
import { CanvasContentRunRow } from '@/components/canvas/canvas-content-run-row'

afterEach(() => {
  cleanup()
})

describe('CanvasContentRunRow · 内容节点输出上下文', () => {
  it('点「输出文本上下文」写回摘要并推给下游功能调用节点;空文本显示失败摘要', () => {
    const text = createCanvasNode('text', { x: 0, y: 0 }, { title: '文案', data: { text: '课表' } })
    const search = createCanvasNode(
      CANVAS_ACTION_NODE_TYPE,
      { x: 320, y: 0 },
      {
        title: '能力检索',
        data: { action: 'capabilities', args: '{"query":"{{upstream.output.text}}"}' },
      },
    )
    let doc = createEmptyCanvasDocument('内容节点测试')
    doc = addCanvasNode(doc, text)
    doc = addCanvasNode(doc, search)
    doc = addCanvasEdge(doc, text.id, search.id, { sourcePort: 'out', targetPort: 'in' }).document
    const store = createCanvasStore(doc)
    const value = {
      store,
      beginEdit: () => store.beginTransaction(),
      endEdit: () => store.endTransaction(),
    }
    render(
      <CanvasWorkbenchContext.Provider value={value}>
        <CanvasContentRunRow
          node={store.getState().doc.nodes.find((node) => node.id === text.id)!}
        />
      </CanvasWorkbenchContext.Provider>,
    )
    const button = screen.getByRole('button', { name: '输出文本上下文' })
    fireEvent.click(button)
    const storedText = store.getState().doc.nodes.find((node) => node.id === text.id)!
    expect(storedText.data.runSummary).toBe('文本上下文：课表')
    const storedSearch = store.getState().doc.nodes.find((node) => node.id === search.id)!
    expect(storedSearch.data.upstreamOutput).toMatchObject({
      fromNodeId: text.id,
      action: 'text',
      ok: true,
    })
    cleanup()

    const empty = createCanvasNode('text', { x: 0, y: 0 })
    const emptyDoc = addCanvasNode(createEmptyCanvasDocument('空文本'), empty)
    const emptyStore = createCanvasStore(emptyDoc)
    const emptyValue = {
      store: emptyStore,
      beginEdit: () => emptyStore.beginTransaction(),
      endEdit: () => emptyStore.endTransaction(),
    }
    render(
      <CanvasWorkbenchContext.Provider value={emptyValue}>
        <CanvasContentRunRow node={emptyStore.getState().doc.nodes[0]!} />
      </CanvasWorkbenchContext.Provider>,
    )
    fireEvent.click(screen.getByRole('button', { name: '输出文本上下文' }))
    const storedEmpty = emptyStore.getState().doc.nodes[0]!
    expect(storedEmpty.data.runStatus).toBe('error')
    expect(String(storedEmpty.data.runSummary)).toContain('文本内容为空')
    cleanup()
    render(
      <CanvasWorkbenchContext.Provider value={emptyValue}>
        <CanvasContentRunRow node={storedEmpty} />
      </CanvasWorkbenchContext.Provider>,
    )
    const summary = screen.getByTestId(`canvas-content-run-summary-${empty.id}`)
    expect(summary.textContent).toContain('文本内容为空')
    expect(summary.getAttribute('data-run-status')).toBe('error')
  })
})
