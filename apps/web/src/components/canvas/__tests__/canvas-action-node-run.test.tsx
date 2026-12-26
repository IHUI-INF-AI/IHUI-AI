// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { useSyncExternalStore } from 'react'
import { afterEach, describe, expect, it } from 'vitest'
import {
  CANVAS_ACTION_NODE_TYPE,
  CANVAS_STYLE_NODE_TYPE,
  CanvasStore,
  addCanvasEdge,
  addCanvasNode,
  createCanvasNode,
  createEmptyCanvasDocument,
  type CanvasDocument,
  type CanvasNode,
} from '@ihui/shared/canvas'
import { CanvasActionNodeBody } from '@/components/canvas/canvas-action-node-body'
import { CanvasWorkbenchContext } from '@/components/canvas/canvas-context'

afterEach(() => {
  cleanup()
})

function withActionNode(
  data: Record<string, unknown>,
  build?: (document: CanvasDocument, action: CanvasNode) => CanvasDocument,
) {
  const action = createCanvasNode(CANVAS_ACTION_NODE_TYPE, { x: 0, y: 0 }, {
    title: '功能调用',
    data,
  })
  let document = addCanvasNode(createEmptyCanvasDocument('画布'), action)
  if (build) document = build(document, action)
  return { action, document }
}

function Harness({ store, nodeId }: { store: CanvasStore; nodeId: string }) {
  const state = useSyncExternalStore(store.subscribe, store.getState)
  const node = state.doc.nodes.find((item) => item.id === nodeId)!
  return (
    <CanvasWorkbenchContext.Provider
      value={{ store, beginEdit: () => {}, endEdit: () => {} }}
    >
      <CanvasActionNodeBody node={node} live />
    </CanvasWorkbenchContext.Provider>
  )
}

describe('CanvasActionNodeBody · 功能调用节点运行闭环', () => {
  it('点击运行执行能力检索,结果写回节点并推给下游节点', () => {
    const { action, document } = withActionNode(
      { action: 'capabilities', args: '{"query":"课表","limit":5}' },
      (doc, source) => {
        const downstream = createCanvasNode('text', { x: 420, y: 0 }, { title: '下游文本' })
        const withTarget = addCanvasNode(doc, downstream)
        return addCanvasEdge(withTarget, source.id, downstream.id, {
          sourcePort: 'out',
          targetPort: 'in',
        }).document
      },
    )
    const store = new CanvasStore(document)
    render(<Harness store={store} nodeId={action.id} />)

    fireEvent.click(screen.getByTestId(`canvas-action-node-run-${action.id}`))

    const result = screen.getByTestId(`canvas-action-node-result-${action.id}`)
    expect(result.getAttribute('data-run-status')).toBe('success')
    expect(result.textContent).toContain('能力检索完成')

    const nextAction = store.getState().doc.nodes.find((node) => node.id === action.id)!
    expect(nextAction.data.runStatus).toBe('success')
    const output = nextAction.data.runOutput as { capabilities: Array<{ id: string }> }
    expect(output.capabilities.some((item) => item.id === 'screen:EduSchedule')).toBe(true)

    const downstream = store
      .getState()
      .doc.nodes.find((node) => node.type === 'text' && node.id !== action.id)!
    expect(downstream.data.upstreamOutput).toMatchObject({
      fromNodeId: action.id,
      action: 'capabilities',
      ok: true,
    })
    expect(store.getState().canUndo).toBe(true)
  })

  it('点击运行执行批量画布操作,把样式节点加进同一张画布', () => {
    const { action, document } = withActionNode({
      action: 'apply',
      args: JSON.stringify({
        operations: [{ op: 'add_node', capability: 'style:compact', x: 16, y: 24 }],
      }),
    })
    const store = new CanvasStore(document)
    render(<Harness store={store} nodeId={action.id} />)

    fireEvent.click(screen.getByTestId(`canvas-action-node-run-${action.id}`))

    expect(screen.getByTestId(`canvas-action-node-result-${action.id}`).textContent).toContain(
      '已执行 1 个画布操作',
    )
    const styleNode = store.getState().doc.nodes.find((node) => node.type === CANVAS_STYLE_NODE_TYPE)
    expect(styleNode?.data.preset).toBe('compact')
  })

  it('调用参数 JSON 非法时显示失败原因,不抛出页面错误', () => {
    const { action, document } = withActionNode({ action: 'capabilities', args: '{oops' })
    const store = new CanvasStore(document)
    render(<Harness store={store} nodeId={action.id} />)

    act(() => {
      fireEvent.click(screen.getByTestId(`canvas-action-node-run-${action.id}`))
    })

    const result = screen.getByTestId(`canvas-action-node-result-${action.id}`)
    expect(result.getAttribute('data-run-status')).toBe('error')
    expect(result.textContent).toContain('运行失败')
    expect(result.textContent).toContain('JSON')
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
