// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { NextIntlClientProvider } from 'next-intl'
import type { ReactNode } from 'react'
import { afterEach, describe, expect, it } from 'vitest'
import {
  CANVAS_STYLE_NODE_TYPE,
  CANVAS_SURFACE_NODE_TYPE,
  addCanvasEdge,
  addCanvasNode,
  createCanvasNode,
  createCanvasStore,
  createEmptyCanvasDocument,
  createStarterCanvasDocument,
} from '@ihui/shared/canvas'
import { CanvasWorkbenchContext } from '@/components/canvas/canvas-context'
import { CanvasSelectionBar } from '@/components/canvas/canvas-selection-bar'

const messages = {
  canvasUi: {
    toolbarAria: '多选节点整理',
    selectedCount: '已选 {count} 个',
    runSelectedChain: '运行所选链路',
    alignLeft: '左对齐',
    alignCenterX: '水平居中',
    alignRight: '右对齐',
    alignTop: '顶对齐',
    alignMiddleY: '垂直居中',
    alignBottom: '底对齐',
    distributeH: '水平等距分布',
    distributeV: '垂直等距分布',
    rowLayout: '横向排成一行',
    columnLayout: '纵向排成一列',
    gridLayout: '网格自动排版',
    duplicateSelected: '复制选中节点',
    unlockSelected: '解除选中节点锁定',
    lockSelected: '锁定选中节点',
    deleteSelected: '删除选中节点',
  },
}

function renderBar(value: {
  store: ReturnType<typeof createCanvasStore>
  beginEdit: () => void
  endEdit: () => void
}) {
  return render(
    <NextIntlClientProvider locale="zh-CN" messages={messages}>
      <CanvasWorkbenchContext.Provider value={value}>
        <CanvasSelectionBar />
      </CanvasWorkbenchContext.Provider>
    </NextIntlClientProvider>,
  )
}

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
    renderBar(value)
    expect(screen.queryByTestId('canvas-selection-bar')).toBeNull()
  })

  it('少于 3 个节点时禁用等距分布,对齐/排版/复制/锁定/删除可用', () => {
    const { store, value } = setup()
    const allIds = store.getState().doc.nodes.map((node) => node.id)
    store.selectNodes(allIds.slice(0, 2))
    renderBar(value)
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
    renderBar(value)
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

  it('选中的都是不可运行节点时「运行所选链路」按钮禁用', () => {
    const { store, value } = setup()
    const ids = store.getState().doc.nodes.map((node) => node.id)
    store.selectNodes(ids.slice(0, 2))
    renderBar(value)
    expect(
      (screen.getByRole('button', { name: '运行所选链路' }) as HTMLButtonElement).disabled,
    ).toBe(true)
  })

  it('选中样式节点与界面节点点「运行所选链路」会按上游→下游跑通并写回上下文', async () => {
    const style = createCanvasNode(
      CANVAS_STYLE_NODE_TYPE,
      { x: 0, y: 0 },
      { title: '画布样式 · 紧凑', data: { preset: 'compact' } },
    )
    const surface = createCanvasNode(
      CANVAS_SURFACE_NODE_TYPE,
      { x: 320, y: 0 },
      {
        title: '课表（按样式主题）',
        data: {
          route: 'EduSchedule',
          label: '课表（按样式主题）',
          params: 'theme={{upstream.output.preset}}',
        },
      },
    )
    let doc = createEmptyCanvasDocument('链路验收')
    doc = addCanvasNode(doc, style)
    doc = addCanvasNode(doc, surface)
    doc = addCanvasEdge(doc, style.id, surface.id, { sourcePort: 'out', targetPort: 'in' }).document
    const store = createCanvasStore(doc)
    const value = {
      store,
      beginEdit: () => store.beginTransaction(),
      endEdit: () => store.endTransaction(),
    }
    store.selectNodes([style.id, surface.id])
    renderBar(value)
    const button = screen.getByRole('button', { name: '运行所选链路' }) as HTMLButtonElement
    expect(button.disabled).toBe(false)
    fireEvent.click(button)
    await waitFor(() => {
      const nextDoc = store.getState().doc
      expect(nextDoc.nodes.find((node) => node.id === style.id)!.data.runStatus).toBe('success')
      const storedSurface = nextDoc.nodes.find((node) => node.id === surface.id)!
      expect(storedSurface.data.upstreamOutput).toMatchObject({ action: 'style', ok: true })
      expect(storedSurface.data.runSummary).toBe(
        '界面上下文：课表（按样式主题）（/edu/schedule?theme=compact）',
      )
    })
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
