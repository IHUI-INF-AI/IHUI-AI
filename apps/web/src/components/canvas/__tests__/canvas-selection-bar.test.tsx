// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { createCanvasStore, createStarterCanvasDocument } from '@ihui/shared/canvas'
import { CanvasWorkbenchContext } from '@/components/canvas/canvas-context'
import { CanvasSelectionBar } from '@/components/canvas/canvas-selection-bar'

afterEach(() => {
  cleanup()
})

function setup() {
  const store = createCanvasStore(createStarterCanvasDocument())
  const value = {
    store,
    beginEdit: () => store.beginTransaction(),
    endEdit: () => store.endTransaction(),
  }
  return { store, value }
}

describe('CanvasSelectionBar · 多选节点整理', () => {
  it('只有单选时不显示整理条', () => {
    const { store, value } = setup()
    store.selectNodes([store.getState().doc.nodes[0]!.id])
    render(
      <CanvasWorkbenchContext.Provider value={value}>
        <CanvasSelectionBar />
      </CanvasWorkbenchContext.Provider>,
    )
    expect(screen.queryByTestId('canvas-selection-bar')).toBeNull()
  })

  it('少于 3 个节点时禁用等距分布,对齐/排版/复制/锁定/删除可用', () => {
    const { store, value } = setup()
    const allIds = store.getState().doc.nodes.map((node) => node.id)
    store.selectNodes(allIds.slice(0, 2))
    render(
      <CanvasWorkbenchContext.Provider value={value}>
        <CanvasSelectionBar />
      </CanvasWorkbenchContext.Provider>,
    )
    expect(screen.getByTestId('canvas-selection-bar').textContent).toContain('已选 2 个')
    expect(
      (screen.getByRole('button', { name: '水平等距分布' }) as HTMLButtonElement).disabled,
    ).toBe(true)
    expect((screen.getByRole('button', { name: '左对齐' }) as HTMLButtonElement).disabled).toBe(
      false,
    )
  })

  it('对齐、网格排版、批量复制、锁定与删除都会写回共享 store', () => {
    const { store, value } = setup()
    store.selectAllNodes()
    render(
      <CanvasWorkbenchContext.Provider value={value}>
        <CanvasSelectionBar />
      </CanvasWorkbenchContext.Provider>,
    )
    fireEvent.click(screen.getByRole('button', { name: '左对齐' }))
    expect(new Set(store.getState().doc.nodes.map((node) => node.x)).size).toBe(1)
    fireEvent.click(screen.getByRole('button', { name: '网格自动排版' }))
    expect(new Set(store.getState().doc.nodes.map((node) => node.x)).size).toBeGreaterThan(1)
    fireEvent.click(screen.getByRole('button', { name: '复制选中节点' }))
    expect(store.getState().doc.nodes).toHaveLength(10)
    expect(store.getState().selectedNodeIds).toHaveLength(5)
    fireEvent.click(screen.getByRole('button', { name: '锁定选中节点' }))
    expect(
      store
        .getState()
        .doc.nodes.filter((node) => store.getState().selectedNodeIds.includes(node.id))
        .every((node) => node.locked),
    ).toBe(true)
    fireEvent.click(screen.getByRole('button', { name: '解除选中节点锁定' }))
    expect(
      store
        .getState()
        .doc.nodes.filter((node) => store.getState().selectedNodeIds.includes(node.id))
        .every((node) => !node.locked),
    ).toBe(true)
    fireEvent.click(screen.getByRole('button', { name: '删除选中节点' }))
    expect(store.getState().doc.nodes).toHaveLength(5)
    expect(screen.queryByTestId('canvas-selection-bar')).toBeNull()
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
