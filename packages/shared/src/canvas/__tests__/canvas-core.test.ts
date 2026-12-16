// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, expect, it } from 'vitest'
import {
  AI_PANEL_CHAT_TYPE,
  CanvasSyncController,
  AI_PANEL_TOOL_TABS,
  CANVAS_AI_BOARD_COLUMNS,
  CANVAS_NODE_SPECS,
  appendMissingAiPanelNodes,
  bezierEdgePath,
  centerOnWorldPoint,
  computeFitViewport,
  createAiPanelBoardDocument,
  createCanvasStore,
  createStarterCanvasDocument,
  getCanvasNodeSpec,
  groupCanvasNodeSpecs,
  normalizeCanvasDocument,
  parseCanvasDocument,
  screenToWorld,
  serializeCanvasDocument,
  viewportForPinch,
  worldToScreen,
} from '../index'
import type { CanvasProjectCreateInput, CanvasProjectRecord, CanvasProjectSaveInput, CanvasSyncAdapter } from '../index'

describe('画布节点注册表(Web/RN 单一真相源)', () => {
  it('AI 面板全部组件 = 对话 + 27 个工具 tab,物料库一个不少', () => {
    expect(AI_PANEL_TOOL_TABS).toHaveLength(27)
    expect(CANVAS_NODE_SPECS.filter((spec) => spec.type.startsWith('ai-panel:'))).toHaveLength(28)
    expect(getCanvasNodeSpec(AI_PANEL_CHAT_TYPE).label).toBe('AI 对话')
    const grouped = groupCanvasNodeSpecs()
    expect(grouped.reduce((sum, group) => sum + group.specs.length, 0)).toBe(CANVAS_NODE_SPECS.length)
    expect(grouped.some((group) => group.group === '对话')).toBe(true)
    const descriptions = AI_PANEL_TOOL_TABS.map((tab) => getCanvasNodeSpec(`ai-panel:${tab.key}`).description)
    expect(new Set(descriptions).size).toBe(27)
    expect(descriptions.every((desc) => desc.length >= 8 && !desc.startsWith('AI 面板组件 ·'))).toBe(
      true,
    )
  })
})

describe('画布文档操作', () => {
  it('AI 面板画布包含对话与全部 27 个组件,且按 4 列网格排布', () => {
    const doc = createAiPanelBoardDocument('AI 面板画布')
    expect(doc.nodes).toHaveLength(28)
    expect(doc.nodes.some((node) => node.type === AI_PANEL_CHAT_TYPE)).toBe(true)
    for (const tab of AI_PANEL_TOOL_TABS) {
      expect(doc.nodes.some((node) => node.type === `ai-panel:${tab.key}`)).toBe(true)
    }
    const xs = new Set(doc.nodes.slice(0, CANVAS_AI_BOARD_COLUMNS).map((node) => node.x))
    expect(xs.size).toBe(CANVAS_AI_BOARD_COLUMNS)
  })

  it('appendMissingAiPanelNodes 只补缺失组件,重复调用不新增', () => {
    const starter = createStarterCanvasDocument()
    const first = appendMissingAiPanelNodes(starter)
    expect(first.added).toBe(28)
    expect(first.document.nodes).toHaveLength(starter.nodes.length + 28)
    const second = appendMissingAiPanelNodes(first.document)
    expect(second.added).toBe(0)
    expect(second.document).toBe(first.document)
  })

  it('序列化/反序列化保留节点、连线与视口', () => {
    const doc = createStarterCanvasDocument('往返测试')
    const raw = serializeCanvasDocument(doc)
    const parsed = parseCanvasDocument(raw)
    expect(parsed.title).toBe('往返测试')
    expect(parsed.nodes).toHaveLength(doc.nodes.length)
    expect(parsed.edges).toHaveLength(doc.edges.length)
    expect(parsed.viewport).toEqual(doc.viewport)
    expect(normalizeCanvasDocument(null).schemaVersion).toBe(1)
  })
})

describe('CanvasStore 编辑语义', () => {
  it('拖动合并为一条撤销记录并支持撤销/重做', () => {
    const store = createCanvasStore(createAiPanelBoardDocument())
    const node = store.getState().doc.nodes[0]!
    store.beginTransaction()
    store.moveNodeTo(node.id, 100, 120, { history: false })
    store.moveNodeTo(node.id, 260, 300, { history: false })
    store.endTransaction()
    expect(store.getState().doc.nodes.find((item) => item.id === node.id)?.x).toBe(260)
    expect(store.getState().canUndo).toBe(true)
    store.undo()
    expect(store.getState().doc.nodes.find((item) => item.id === node.id)?.x).toBe(node.x)
    store.redo()
    expect(store.getState().doc.nodes.find((item) => item.id === node.id)?.x).toBe(260)
  })

  it('连线禁止自连/重复/缺端点,删节点自动清理连线', () => {
    const canvasStore = createCanvasStore(createAiPanelBoardDocument())
    const [a, b] = canvasStore.getState().doc.nodes
    expect(a).toBeDefined()
    expect(b).toBeDefined()
    const edge = canvasStore.connect(a!.id, b!.id)
    expect(edge).not.toBeNull()
    expect(canvasStore.connect(a!.id, a!.id)).toBeNull()
    expect(canvasStore.connect(a!.id, b!.id)).toBeNull()
    expect(canvasStore.connect('missing', b!.id)).toBeNull()
    canvasStore.removeNodes([a!.id])
    expect(canvasStore.getState().doc.edges.some((item) => item.id === edge!.id)).toBe(false)
  })

  it('尺寸按节点规格钳制,复制节点生成独立副本', () => {
    const store = createCanvasStore(createStarterCanvasDocument())
    const node = store.getState().doc.nodes[0]!
    store.resizeNode(node.id, 1, 1)
    const spec = getCanvasNodeSpec(node.type)
    const resized = store.getState().doc.nodes.find((item) => item.id === node.id)!
    expect(resized.width).toBe(Math.max(160, spec.minWidth))
    expect(resized.height).toBe(Math.max(100, spec.minHeight))
    const copy = store.duplicateNode(node.id)
    expect(copy).not.toBeNull()
    expect(copy!.id).not.toBe(node.id)
    expect(store.getState().doc.nodes).toHaveLength(6)
    expect(store.getState().doc.nodes.filter((item) => item.type === node.type).length).toBe(2)
  })

  it('importAiPanelComponents 补全全部组件并选中保留', () => {
    const store = createCanvasStore(createStarterCanvasDocument())
    expect(store.importAiPanelComponents()).toBe(28)
    expect(store.importAiPanelComponents()).toBe(0)
    expect(store.getState().doc.nodes).toHaveLength(33)
  })
})

describe('画布几何', () => {
  it('世界坐标与屏幕坐标互逆', () => {
    const viewport = { x: 120, y: -40, zoom: 0.75 }
    const world = { x: 320, y: 180 }
    const screen = worldToScreen(world, viewport)
    const back = screenToWorld(screen, viewport)
    expect(back.x).toBeCloseTo(world.x)
    expect(back.y).toBeCloseTo(world.y)
  })

  it('双指捏合保持起始中心对应的世界点落在当前中心', () => {
    const start = { x: 40, y: 60, zoom: 1 }
    const startCenter = { x: 200, y: 150 }
    const currentCenter = { x: 260, y: 190 }
    const worldBefore = screenToWorld(startCenter, start)
    const next = viewportForPinch(start, startCenter, currentCenter, 2)
    expect(next.zoom).toBe(2)
    const screenAfter = worldToScreen(worldBefore, next)
    expect(screenAfter.x).toBeCloseTo(currentCenter.x)
    expect(screenAfter.y).toBeCloseTo(currentCenter.y)
  })

  it('适配视口把全部节点装进画布且新节点落点居中', () => {
    const doc = createStarterCanvasDocument()
    const viewport = computeFitViewport(doc.nodes, 800, 600, 48)
    for (const node of doc.nodes) {
      const topLeft = worldToScreen({ x: node.x, y: node.y }, viewport)
      const bottomRight = worldToScreen({ x: node.x + node.width, y: node.y + node.height }, viewport)
      expect(topLeft.x).toBeGreaterThanOrEqual(47)
      expect(topLeft.y).toBeGreaterThanOrEqual(47)
      expect(bottomRight.x).toBeLessThanOrEqual(753)
      expect(bottomRight.y).toBeLessThanOrEqual(553)
    }
    const point = centerOnWorldPoint({ x: 500, y: 400 }, 300, 200)
    expect(point).toEqual({ x: 350, y: 300 })
    expect(bezierEdgePath(0, 0, 200, 100)).toContain('C')
  })
})

describe('CanvasSyncController 云端项目同步', () => {
  function createMemoryAdapter(): CanvasSyncAdapter & { failNextSaveWithConflict: () => void } {
    const projects = new Map<string, CanvasProjectRecord>()
    let seq = 0
    let conflict = false
    return {
      failNextSaveWithConflict() {
        conflict = true
      },
      async listProjects() {
        return [...projects.values()].map((record) => ({
          id: record.id,
          title: record.title,
          nodeCount: record.nodes.length,
          edgeCount: record.edges.length,
          version: record.version,
          createdAt: record.createdAt,
          updatedAt: record.updatedAt,
        }))
      },
      async createProject(input: CanvasProjectCreateInput) {
        seq += 1
        const now = new Date().toISOString()
        const record: CanvasProjectRecord = {
          ...input.document,
          title: input.title ?? input.document.title,
          id: `project-${seq}`,
          version: 1,
          createdAt: now,
          updatedAt: now,
        }
        projects.set(record.id, record)
        return record
      },
      async getProject(id: string) {
        const record = projects.get(id)
        if (!record) throw Object.assign(new Error('不存在'), { status: 404 })
        return record
      },
      async saveProject(id: string, input: CanvasProjectSaveInput) {
        const current = projects.get(id)
        if (!current) throw Object.assign(new Error('不存在'), { status: 404 })
        if (conflict) {
          conflict = false
          throw Object.assign(new Error('冲突'), { status: 409 })
        }
        if (input.baseVersion !== undefined && input.baseVersion !== current.version) {
          throw Object.assign(new Error('冲突'), { status: 409 })
        }
        const now = new Date().toISOString()
        const next: CanvasProjectRecord = {
          ...current,
          ...input.document,
          title: input.title ?? input.document.title,
          version: current.version + 1,
          updatedAt: now,
        }
        projects.set(id, next)
        return next
      },
      async deleteProject(id: string) {
        projects.delete(id)
      },
    }
  }

  it('新建→保存→冲突→覆盖云端,版本号单调递增', async () => {
    const store = createCanvasStore(createStarterCanvasDocument())
    const adapter = createMemoryAdapter()
    const controller = new CanvasSyncController(store, adapter)
    controller.start({ autoPoll: false, autoRefresh: false })
    try {
      const created = await controller.createProject('测试画布', store.getState().doc)
      expect(created.version).toBe(1)
      expect(controller.getState().currentProjectId).toBe('project-1')
      store.moveNodeTo(store.getState().doc.nodes[0]!.id, 50, 60)
      const saved = await controller.saveNow()
      expect(saved?.version).toBe(2)

      store.moveNodeTo(store.getState().doc.nodes[0]!.id, 70, 80)
      adapter.failNextSaveWithConflict()
      const conflicted = await controller.saveNow()
      expect(conflicted).toBeNull()
      expect(controller.getState().status).toBe('conflict')

      const overwritten = await controller.overwriteRemote()
      expect(overwritten?.version).toBe(3)
      expect(controller.getState().status).toBe('saved')

      const list = await controller.refreshProjects()
      expect(list).toHaveLength(1)
      expect(list[0]?.title).toBe('测试画布')

      expect(await controller.deleteProject('project-1')).toBe(true)
      expect(controller.getState().currentProjectId).toBeNull()
    } finally {
      controller.dispose()
    }
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
