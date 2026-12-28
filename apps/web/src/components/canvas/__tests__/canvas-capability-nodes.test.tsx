// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { NextIntlClientProvider } from 'next-intl'
import type { ReactNode } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  CANVAS_STYLE_NODE_TYPE,
  CANVAS_SURFACE_NODE_TYPE,
  canvasCapabilityNodeSeed,
  createCanvasNode,
  getCanvasCapability,
  type CanvasStore,
} from '@ihui/shared/canvas'
import { CanvasWorkbenchContext } from '@/components/canvas/canvas-context'
import { CanvasSurfaceNodeBody } from '@/components/canvas/canvas-surface-node-body'
import { CanvasWorkNodeBody } from '@/components/canvas/canvas-work-node-body'
import { CanvasSidebar } from '@/components/canvas/canvas-sidebar'

afterEach(() => {
  cleanup()
})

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

function withIntl(node: ReactNode) {
  return (
    <NextIntlClientProvider locale="zh-CN" messages={messages}>
      {node}
    </NextIntlClientProvider>
  )
}

function surfaceNode(data: Record<string, unknown>) {
  const node = createCanvasNode(
    CANVAS_SURFACE_NODE_TYPE,
    { x: 0, y: 0 },
    { title: '课表', data: { route: 'EduSchedule', ...data } },
  )
  return node
}

describe('CanvasSurfaceNodeBody · 功能界面节点', () => {
  it('未选中/缩小态只显示功能摘要,不挂 iframe', () => {
    const node = surfaceNode({ path: '/timetable' })
    render(<CanvasSurfaceNodeBody node={node} live={false} />)
    expect(screen.getByText('功能界面')).toBeTruthy()
    expect(screen.getByText('功能路由:EduSchedule')).toBeTruthy()
    expect(screen.queryByTestId(`canvas-surface-iframe-${node.id}`)).toBeNull()
  })

  it('选中或放大后按页面路径内嵌打开同源界面,并提供新窗口入口', () => {
    const node = surfaceNode({ path: '/timetable' })
    render(<CanvasSurfaceNodeBody node={node} live />)
    const iframe = screen.getByTestId(`canvas-surface-iframe-${node.id}`) as HTMLIFrameElement
    expect(iframe.getAttribute('src')).toBe('/timetable')
    expect(screen.getByLabelText('新窗口打开课表').getAttribute('href')).toBe('/timetable')
  })

  it('能力目录落出的课表节点自带站内路径,选中即可内嵌真实页面', () => {
    const seed = canvasCapabilityNodeSeed(getCanvasCapability('screen:EduSchedule')!)
    expect(seed.type).toBe(CANVAS_SURFACE_NODE_TYPE)
    const node = createCanvasNode(CANVAS_SURFACE_NODE_TYPE, { x: 0, y: 0 }, seed)
    render(<CanvasSurfaceNodeBody node={node} live />)
    const iframe = screen.getByTestId(`canvas-surface-iframe-${node.id}`) as HTMLIFrameElement
    expect(iframe.getAttribute('src')).toBe('/edu/schedule')
    expect(screen.getByLabelText('新窗口打开课表').getAttribute('href')).toBe('/edu/schedule')
  })

  it('没有合法站内路径时给出提示,拒绝 // 协议相对地址', () => {
    const node = surfaceNode({ path: '//evil.example.com/x' })
    render(<CanvasSurfaceNodeBody node={node} live />)
    expect(screen.queryByTestId(`canvas-surface-iframe-${node.id}`)).toBeNull()
    expect(screen.getByText(/填写页面路径/)).toBeTruthy()
  })

  it('界面参数(params)真正拼进内嵌地址与外部链接,普通说明文字不拼', () => {
    const node = surfaceNode({ path: '/timetable', params: '{"tab":"week","week":12}' })
    render(<CanvasSurfaceNodeBody node={node} live />)
    const iframe = screen.getByTestId(`canvas-surface-iframe-${node.id}`) as HTMLIFrameElement
    expect(iframe.getAttribute('src')).toBe('/timetable?tab=week&week=12')
    expect(screen.getByLabelText('新窗口打开课表').getAttribute('href')).toBe(
      '/timetable?tab=week&week=12',
    )
    cleanup()
    const noteOnly = surfaceNode({ path: '/timetable', params: '给用户看的说明文字' })
    render(<CanvasSurfaceNodeBody node={noteOnly} live />)
    expect(
      (
        screen.getByTestId(`canvas-surface-iframe-${noteOnly.id}`) as HTMLIFrameElement
      ).getAttribute('src'),
    ).toBe('/timetable')
  })

  it('顶栏「界面配置」按钮展开通用配置字段(界面参数可编辑),不破坏内嵌地址', () => {
    const node = surfaceNode({ path: '/timetable', params: 'tab=day' })
    const store = { setNodeData: vi.fn(), updateNode: vi.fn() } as unknown as CanvasStore
    render(
      <CanvasWorkbenchContext.Provider value={{ store, beginEdit: vi.fn(), endEdit: vi.fn() }}>
        <CanvasSurfaceNodeBody node={node} live />
      </CanvasWorkbenchContext.Provider>,
    )
    expect(screen.queryByTestId(`canvas-surface-config-${node.id}`)).toBeNull()
    fireEvent.click(screen.getByTestId(`canvas-surface-config-toggle-${node.id}`))
    expect(screen.getByTestId(`canvas-surface-config-${node.id}`)).toBeTruthy()
    expect(screen.getByText('界面参数')).toBeTruthy()
    expect(
      (screen.getByTestId(`canvas-surface-iframe-${node.id}`) as HTMLIFrameElement).getAttribute(
        'src',
      ),
    ).toBe('/timetable?tab=day')
  })

  it('顶栏「输出界面上下文」按钮调用共享 runSurfaceNode,并显示最近输出摘要', () => {
    const node = surfaceNode({ path: '/timetable', label: '课表' })
    const store = {
      setNodeData: vi.fn(),
      updateNode: vi.fn(),
      runSurfaceNode: vi.fn(),
    } as unknown as CanvasStore
    const context = { store, beginEdit: vi.fn(), endEdit: vi.fn() }
    const { rerender } = render(
      <CanvasWorkbenchContext.Provider value={context}>
        <CanvasSurfaceNodeBody node={node} live />
      </CanvasWorkbenchContext.Provider>,
    )
    fireEvent.click(screen.getByTestId(`canvas-surface-run-${node.id}`))
    expect(store.runSurfaceNode).toHaveBeenCalledWith(node.id)
    rerender(
      <CanvasWorkbenchContext.Provider value={context}>
        <CanvasSurfaceNodeBody
          node={{
            ...node,
            data: {
              ...node.data,
              runStatus: 'success',
              runSummary: '界面上下文：课表（/timetable）',
            },
          }}
          live
        />
      </CanvasWorkbenchContext.Provider>,
    )
    const summary = screen.getByTestId(`canvas-surface-run-summary-${node.id}`)
    expect(summary.textContent).toContain('界面上下文：课表')
    expect(summary.getAttribute('data-run-status')).toBe('success')
  })
})

describe('CanvasWorkNodeBody · 画布样式节点', () => {
  it('提供「输出样式上下文」按钮,调用共享 runStyleNode,并显示最近输出摘要', () => {
    const node = createCanvasNode(
      CANVAS_STYLE_NODE_TYPE,
      { x: 0, y: 0 },
      { title: '紧凑', data: { preset: 'compact' } },
    )
    const store = {
      setNodeData: vi.fn(),
      updateNode: vi.fn(),
      runStyleNode: vi.fn(),
    } as unknown as CanvasStore
    const context = { store, beginEdit: vi.fn(), endEdit: vi.fn() }
    const { rerender } = render(
      <CanvasWorkbenchContext.Provider value={context}>
        <CanvasWorkNodeBody node={node} live />
      </CanvasWorkbenchContext.Provider>,
    )
    fireEvent.click(screen.getByTestId(`canvas-style-run-${node.id}`))
    expect(store.runStyleNode).toHaveBeenCalledWith(node.id)
    rerender(
      <CanvasWorkbenchContext.Provider value={context}>
        <CanvasWorkNodeBody
          node={{
            ...node,
            data: {
              ...node.data,
              runStatus: 'success',
              runSummary: '样式上下文：紧凑（圆角 4px · 点阵 16px）',
            },
          }}
          live
        />
      </CanvasWorkbenchContext.Provider>,
    )
    const summary = screen.getByTestId(`canvas-style-run-summary-${node.id}`)
    expect(summary.textContent).toContain('样式上下文：紧凑')
    expect(summary.getAttribute('data-run-status')).toBe('success')
  })

  it('未选中/缩小态摘要卡片也显示最近一次样式上下文', () => {
    const node = createCanvasNode(
      CANVAS_STYLE_NODE_TYPE,
      { x: 0, y: 0 },
      {
        title: '紧凑',
        data: {
          preset: 'compact',
          runStatus: 'success',
          runSummary: '样式上下文：紧凑（圆角 4px · 点阵 16px）',
        },
      },
    )
    const store = { setNodeData: vi.fn(), updateNode: vi.fn() } as unknown as CanvasStore
    render(
      <CanvasWorkbenchContext.Provider value={{ store, beginEdit: vi.fn(), endEdit: vi.fn() }}>
        <CanvasWorkNodeBody node={node} live={false} />
      </CanvasWorkbenchContext.Provider>,
    )
    expect(screen.getByTestId(`canvas-style-run-summary-${node.id}`).textContent).toContain(
      '样式上下文：紧凑',
    )
    expect(screen.queryByTestId(`canvas-style-run-${node.id}`)).toBeNull()
  })
})

describe('CanvasWorkNodeBody · 全站能力节点就绪度与界面直达', () => {
  function capabilityNode(capabilityId: string, args?: Record<string, unknown>) {
    const seed = canvasCapabilityNodeSeed(getCanvasCapability(`site:${capabilityId}`)!)
    return createCanvasNode(
      seed.type,
      { x: 0, y: 0 },
      {
        ...seed,
        data: args ? { ...seed.data, args } : seed.data,
      },
    )
  }

  function renderCapability(node: ReturnType<typeof capabilityNode>) {
    const store = {
      setNodeData: vi.fn(),
      updateNode: vi.fn(),
      invokeSiteCapabilityNode: vi.fn(),
    } as unknown as CanvasStore
    render(
      <CanvasWorkbenchContext.Provider value={{ store, beginEdit: vi.fn(), endEdit: vi.fn() }}>
        <CanvasWorkNodeBody node={node} live />
      </CanvasWorkbenchContext.Provider>,
    )
    return store
  }

  it('Agent 能力缺必填参数时显示需补全参数并保留功能页面直达链接,不渲染调用按钮', () => {
    const node = capabilityNode('content.rewrite')
    const store = renderCapability(node)
    const readiness = screen.getByTestId(`canvas-site-readiness-${node.id}`)
    expect(readiness.getAttribute('data-state')).toBe('missing-args')
    expect(readiness.textContent).toBe('需补全参数')
    expect(screen.queryByTestId(`canvas-node-context-run-${node.id}`)).toBeNull()
    const link = screen.getByTestId(`canvas-site-open-${node.id}`)
    expect(link.getAttribute('href')).toBe('/ai-generation')
    expect(link.getAttribute('aria-label')).toContain('打开功能页面')
    expect(store.invokeSiteCapabilityNode).not.toHaveBeenCalled()
  })

  it('Agent 能力缺必填参数时显示需补全参数并隐藏调用按钮,补齐后恢复可调用', () => {
    const missing = capabilityNode('publish.preflight')
    renderCapability(missing)
    const missingTag = screen.getByTestId(`canvas-site-readiness-${missing.id}`)
    expect(missingTag.getAttribute('data-state')).toBe('missing-args')
    expect(missingTag.textContent).toBe('需补全参数')
    expect(screen.queryByTestId(`canvas-node-context-run-${missing.id}`)).toBeNull()
    cleanup()

    const ready = capabilityNode('publish.preflight', {
      title: '画布互通验收',
      format: 'md',
      targets: [{ platform: 'douyin' }],
    })
    renderCapability(ready)
    const readyTag = screen.getByTestId(`canvas-site-readiness-${ready.id}`)
    expect(readyTag.getAttribute('data-state')).toBe('ready')
    expect(readyTag.textContent).toBe('可调用')
    expect(screen.getByTestId(`canvas-node-context-run-${ready.id}`)).toBeTruthy()
    expect(screen.getByTestId(`canvas-site-open-${ready.id}`).getAttribute('href')).toBe(
      '/publish/new',
    )
  })
})

describe('CanvasSidebar · 全域能力检索', () => {
  it('搜索课表命中功能界面能力并一键落节点', () => {
    const onAddCapability = vi.fn()
    render(
      withIntl(
        <CanvasSidebar
          projects={[]}
          currentProjectId={null}
          onOpenProject={vi.fn()}
          onCreateStarter={vi.fn()}
          onCreateWorkflow={vi.fn()}
          onCreateAiBoard={vi.fn()}
          onDeleteProject={vi.fn()}
          onImportAiPanels={vi.fn()}
          onAddNode={vi.fn()}
          onAddCapability={onAddCapability}
          onClose={vi.fn()}
        />,
      ),
    )
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: '课表' } })
    const result = screen.getByTestId('canvas-add-capability-screen:EduSchedule')
    expect(result.textContent).toContain('功能界面')
    expect(result.textContent).toContain('课表')
    fireEvent.click(result)
    expect(onAddCapability).toHaveBeenCalledWith('screen:EduSchedule')
  })

  it('搜索紧凑命中画布样式能力,空结果不再只剩无匹配提示', () => {
    const onAddCapability = vi.fn()
    render(
      withIntl(
        <CanvasSidebar
          projects={[]}
          currentProjectId={null}
          onOpenProject={vi.fn()}
          onCreateStarter={vi.fn()}
          onCreateWorkflow={vi.fn()}
          onCreateAiBoard={vi.fn()}
          onDeleteProject={vi.fn()}
          onImportAiPanels={vi.fn()}
          onAddNode={vi.fn()}
          onAddCapability={onAddCapability}
          onClose={vi.fn()}
        />,
      ),
    )
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: '紧凑' } })
    const style = screen.getByTestId('canvas-add-capability-style:compact')
    expect(style.textContent).toContain('样式')
    fireEvent.click(style)
    expect(onAddCapability).toHaveBeenCalledWith('style:compact')
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
