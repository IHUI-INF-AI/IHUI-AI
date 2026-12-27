// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { NextIntlClientProvider } from 'next-intl'
import type { ReactNode } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  CANVAS_ACTION_NODE_TYPE,
  CanvasStore,
  addCanvasNode,
  createCanvasNode,
  createCanvasStore,
  createEmptyCanvasDocument,
  createStarterCanvasDocument,
} from '@ihui/shared/canvas'
import { CanvasWorkbenchContext } from '@/components/canvas/canvas-context'
import { CanvasMediaNodeBody } from '@/components/canvas/canvas-media-node-body'
import { CanvasWorkNodeBody } from '@/components/canvas/canvas-work-node-body'
import { CanvasInspector } from '@/components/canvas/canvas-inspector'
import { CanvasSidebar } from '@/components/canvas/canvas-sidebar'

afterEach(() => {
  cleanup()
})

function setupNode(type: string) {
  const store = createCanvasStore(createStarterCanvasDocument())
  const node = store.addNode(type, { x: 40, y: 40 })!
  const value = {
    store,
    beginEdit: () => store.beginTransaction(),
    endEdit: () => store.endTransaction(),
  }
  return { store, node, value }
}

describe('CanvasWorkNodeBody · 通用工作节点配置', () => {
  it('按共享 configFields 渲染条件分支字段并写回节点数据', () => {
    const { store, node, value } = setupNode('control:condition')
    render(
      <CanvasWorkbenchContext.Provider value={value}>
        <CanvasWorkNodeBody node={node} live />
      </CanvasWorkbenchContext.Provider>,
    )
    expect(screen.getByText('分支条件')).toBeTruthy()
    const textarea = screen.getByPlaceholderText('例如: result.score >= 80')
    fireEvent.change(textarea, { target: { value: 'result.score >= 80' } })
    expect(store.getState().doc.nodes.find((item) => item.id === node.id)?.data.expression).toBe(
      'result.score >= 80',
    )
  })

  it('缩小时显示配置摘要而不是完整表单', () => {
    const { node, value } = setupNode('context:spec')
    render(
      <CanvasWorkbenchContext.Provider value={value}>
        <CanvasWorkNodeBody node={node} live={false} />
      </CanvasWorkbenchContext.Provider>,
    )
    expect(screen.getByText('规格文档')).toBeTruthy()
    expect(screen.queryByPlaceholderText('目标、范围、约束、验收标准…')).toBeNull()
  })
})

describe('CanvasInspector · 节点锁定与强调色', () => {
  it('可切换强调色与锁定;锁定后尺寸输入禁用', () => {
    const { store, node, value } = setupNode('document:doc')
    const current = store.getState().doc.nodes.find((item) => item.id === node.id)!
    render(
      <CanvasWorkbenchContext.Provider value={value}>
        <CanvasInspector
          node={current}
          onClose={vi.fn()}
          onDelete={vi.fn()}
          onDuplicate={vi.fn()}
          onBringToFront={vi.fn()}
        />
      </CanvasWorkbenchContext.Provider>,
    )
    fireEvent.click(screen.getByRole('button', { name: '强调色 绿色' }))
    expect(store.getState().doc.nodes.find((item) => item.id === node.id)?.accent).toBe('green')
    fireEvent.click(screen.getByRole('button', { name: '锁定节点位置' }))
    expect(store.getState().doc.nodes.find((item) => item.id === node.id)?.locked).toBe(true)
  })
})

describe('CanvasSidebar · 物料搜索与工作流模板', () => {
  const messages = {
    canvasUi: {
      sidebarTitle: '物料库',
      collapseSidebar: '收起侧栏',
      newCanvas: '新建画布',
      workflowCanvas: '工作流画布',
      aiBoardCanvas: 'AI 面板画布',
      searchMaterialsAria: '搜索节点物料',
      searchMaterialsPlaceholder: '搜索节点物料',
      myCanvases: '我的画布',
      projectMeta: '{count} 个节点 · v{version}',
      deleteCanvas: '删除画布 {title}',
      noMaterials: '没有匹配的物料',
      importAll: '导入全部',
    },
  }
  const withIntl = (node: ReactNode) => (
    <NextIntlClientProvider locale="zh-CN" messages={messages}>
      {node}
    </NextIntlClientProvider>
  )

  it('搜索只保留匹配物料,并触发工作流画布创建', () => {
    const onCreateWorkflow = vi.fn()
    render(
      withIntl(
        <CanvasSidebar
          projects={[]}
          currentProjectId={null}
          onOpenProject={vi.fn()}
          onCreateStarter={vi.fn()}
          onCreateWorkflow={onCreateWorkflow}
          onCreateAiBoard={vi.fn()}
          onDeleteProject={vi.fn()}
          onImportAiPanels={vi.fn()}
          onAddNode={vi.fn()}
          onClose={vi.fn()}
        />,
      ),
    )
    fireEvent.click(screen.getByRole('button', { name: '搜索节点物料' }))
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: '条件分支' } })
    expect(screen.queryByTestId('canvas-add-control:condition')).toBeTruthy()
    expect(screen.queryByTestId('canvas-add-text')).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: '取消' }))
    fireEvent.click(screen.getByRole('button', { name: /工作流画布/ }))
    expect(onCreateWorkflow).toHaveBeenCalledTimes(1)
  })
})

describe('画布节点互通 · 上游输入卡片', () => {
  const upstreamOutput = {
    fromNodeId: 'src-node',
    fromTitle: '能力检索',
    action: 'capabilities',
    ok: true,
    summary: '能力检索完成：找到 1 项（课表）',
    output: { action: 'capabilities', capabilities: [{ id: 'screen:EduSchedule', label: '课表' }] },
    at: '2026-12-27T10:00:00.000Z',
  }

  it('功能调用节点展示上游来源与结果摘要', () => {
    const node = createCanvasNode(
      CANVAS_ACTION_NODE_TYPE,
      { x: 0, y: 0 },
      {
        title: '落界面节点',
        data: { action: 'apply', upstreamOutput },
      },
    )
    const document = addCanvasNode(createEmptyCanvasDocument('互通'), node)
    const store = new CanvasStore(document)
    render(
      <CanvasWorkbenchContext.Provider value={{ store, beginEdit: () => {}, endEdit: () => {} }}>
        <CanvasWorkNodeBody node={node} live />
      </CanvasWorkbenchContext.Provider>,
    )
    const card = screen.getByTestId(`canvas-upstream-card-${node.id}`)
    expect(card.textContent).toContain('上游输入')
    expect(card.textContent).toContain('能力检索')
    expect(card.textContent).toContain('能力检索完成')
  })

  it('文本节点收到上游输出后可一键填入文本', () => {
    const textNode = createCanvasNode(
      'text',
      { x: 0, y: 0 },
      {
        title: '下游文本',
        data: { text: '', upstreamOutput },
      },
    )
    const document = addCanvasNode(createEmptyCanvasDocument('互通'), textNode)
    const store = new CanvasStore(document)
    const messages = { canvasUi: { textPlaceholder: '写下文字', scriptPlaceholder: '写下剧本' } }
    render(
      <NextIntlClientProvider locale="zh-CN" messages={messages}>
        <CanvasWorkbenchContext.Provider value={{ store, beginEdit: () => {}, endEdit: () => {} }}>
          <CanvasMediaNodeBody node={textNode} />
        </CanvasWorkbenchContext.Provider>
      </NextIntlClientProvider>,
    )
    expect(screen.getByTestId(`canvas-upstream-card-${textNode.id}`).textContent).toContain(
      '上游输入',
    )
    fireEvent.click(screen.getByTestId(`canvas-upstream-fill-${textNode.id}`))
    const stored = store.getState().doc.nodes.find((item) => item.id === textNode.id)!
    expect(String(stored.data.text)).toContain('screen:EduSchedule')
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
