// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { NextIntlClientProvider } from 'next-intl'
import type { ReactNode } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  CANVAS_SURFACE_NODE_TYPE,
  canvasCapabilityNodeSeed,
  createCanvasNode,
  getCanvasCapability,
} from '@ihui/shared/canvas'
import { CanvasSurfaceNodeBody } from '@/components/canvas/canvas-surface-node-body'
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
