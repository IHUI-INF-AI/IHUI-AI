// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, expect, it } from 'vitest'
import {
  AI_PANEL_CHAT_TYPE,
  CANVAS_NODE_LIVE_ZOOM,
  CanvasSyncController,
  AI_PANEL_TOOL_TABS,
  CANVAS_GRID_GAP,
  CANVAS_NODE_SPECS,
  CONTROL_NODE_SPECS,
  WORK_NODE_SPECS,
  appendMissingAiPanelNodes,
  aiPanelPreviewKindOf,
  alignCanvasNodes,
  autoLayoutCanvasNodes,
  bezierEdgePath,
  canvasConfigFieldsOf,
  canvasEdgeArrowPath,
  canvasEdgeToneHexes,
  canvasToneHexOfNode,
  canvasToneOfNode,
  canvasInputPortsOf,
  canvasNodeSummaryOf,
  canvasOutputPortsOf,
  centerOnWorldPoint,
  chooseAutoLayoutColumns,
  computeFitViewport,
  createAiPanelBoardDocument,
  createCanvasNode,
  createCanvasStore,
  createStarterCanvasDocument,
  createWorkflowCanvasDocument,
  defaultNodeData,
  distributeCanvasNodes,
  duplicateCanvasNodes,
  getCanvasNodeSpec,
  groupCanvasNodeSpecs,
  isCanvasNodeLive,
  isCanvasPortConnectionAllowed,
  normalizeCanvasDocument,
  parseCanvasDocument,
  screenToWorld,
  serializeCanvasDocument,
  viewportForPinch,
  worldToScreen,
} from '../index'
import type {
  CanvasProjectCreateInput,
  CanvasProjectRecord,
  CanvasProjectSaveInput,
  CanvasSyncAdapter,
} from '../index'

describe('画布节点注册表(Web/RN 单一真相源)', () => {
  it('AI 面板全部组件 = 对话 + 27 个工具 tab,物料库一个不少', () => {
    expect(AI_PANEL_TOOL_TABS).toHaveLength(27)
    expect(CANVAS_NODE_SPECS.filter((spec) => spec.type.startsWith('ai-panel:'))).toHaveLength(28)
    expect(getCanvasNodeSpec(AI_PANEL_CHAT_TYPE).label).toBe('AI 对话')
    const grouped = groupCanvasNodeSpecs()
    expect(grouped.reduce((sum, group) => sum + group.specs.length, 0)).toBe(
      CANVAS_NODE_SPECS.length,
    )
    expect(grouped.some((group) => group.group === '对话')).toBe(true)
    const descriptions = AI_PANEL_TOOL_TABS.map(
      (tab) => getCanvasNodeSpec(`ai-panel:${tab.key}`).description,
    )
    expect(new Set(descriptions).size).toBe(27)
    expect(
      descriptions.every((desc) => desc.length >= 8 && !desc.startsWith('AI 面板组件 ·')),
    ).toBe(true)
  })
})

describe('画布视觉语义(节点色调与连线端点色)', () => {
  it('强调色优先于分类色,未设强调色按分类取色', () => {
    const chat = createCanvasNode(AI_PANEL_CHAT_TYPE, { x: 0, y: 0 })
    expect(canvasToneOfNode(chat)).toBe('violet')
    const text = createCanvasNode('text', { x: 0, y: 0 })
    expect(canvasToneOfNode(text)).toBe('sky')
    const accented = createCanvasNode('text', { x: 0, y: 0 }, { accent: 'green' })
    expect(canvasToneOfNode(accented)).toBe('emerald')
    expect(canvasToneHexOfNode(accented)).toBe('#10b981')
    // AI 面板全部组件走统一紫色调,避免 28 个节点五彩斑斓
    expect(canvasToneOfNode(createCanvasNode('ai-panel:tasks', { x: 0, y: 0 }))).toBe('violet')
    expect(canvasToneOfNode(createCanvasNode('ai-panel:tokens', { x: 0, y: 0 }))).toBe('violet')
    // AI 面板总览预览类型两端共用一张表
    expect(aiPanelPreviewKindOf('goal')).toBe('goal')
    expect(aiPanelPreviewKindOf('tasks')).toBe('steps')
    expect(aiPanelPreviewKindOf('memorygraph')).toBe('graph')
    expect(aiPanelPreviewKindOf('tokens')).toBe('bars')
    expect(aiPanelPreviewKindOf('kanban')).toBe('board')
    expect(aiPanelPreviewKindOf('progress')).toBe('progress')
    expect(aiPanelPreviewKindOf('unknown-tab')).toBe('docs')
  })

  it('连线端点色由源/目标节点色调决定,缺节点时回落中性色', () => {
    const from = createCanvasNode('text', { x: 0, y: 0 })
    const to = createCanvasNode(AI_PANEL_CHAT_TYPE, { x: 0, y: 0 })
    expect(canvasEdgeToneHexes(from, to)).toEqual({ from: '#0ea5e9', to: '#8b5cf6' })
    expect(canvasEdgeToneHexes(undefined, to).from).toBe('#737373')
  })

  it('连线箭头与水平贝塞尔末端切线对齐', () => {
    expect(canvasEdgeArrowPath(100, 50, 'left')).toBe('M 92 45.5 L 98.5 50 L 92 54.5')
    expect(canvasEdgeArrowPath(100, 50, 'right')).toBe('M 108 45.5 L 101.5 50 L 108 54.5')
  })

  it('连线箭头支持按屏幕坐标系缩放且非法倍率回落 1', () => {
    expect(canvasEdgeArrowPath(100, 50, 'left', 0.5)).toBe('M 96 47.8 L 99.3 50 L 96 52.3')
    expect(canvasEdgeArrowPath(100, 50, 'right', 2)).toBe('M 116 41 L 103 50 L 116 59')
    expect(canvasEdgeArrowPath(100, 50, 'left', 0)).toBe('M 92 45.5 L 98.5 50 L 92 54.5')
    expect(canvasEdgeArrowPath(100, 50, 'left', Number.NaN)).toBe('M 92 45.5 L 98.5 50 L 92 54.5')
  })

  it('节点实时组件阈值:选中即进入,未选中需放大到 175% 以上', () => {
    expect(CANVAS_NODE_LIVE_ZOOM).toBe(1.75)
    expect(isCanvasNodeLive(true, 0.5)).toBe(true)
    expect(isCanvasNodeLive(false, 1.74)).toBe(false)
    expect(isCanvasNodeLive(false, 1.75)).toBe(true)
  })
})

describe('扩展工作对象节点(控制流/上下文/文档/数据/工具/应用)', () => {
  it('注册表覆盖全部新分组,且控制流节点具备多端口与配置字段', () => {
    expect(CONTROL_NODE_SPECS.length).toBeGreaterThanOrEqual(8)
    expect(WORK_NODE_SPECS.length).toBeGreaterThanOrEqual(30)
    const groups = new Set(groupCanvasNodeSpecs().map((item) => item.group))
    for (const group of [
      '控制流',
      '上下文与规格',
      '知识与来源',
      '文档与审阅',
      '数据与分析',
      '工具与环境',
      '应用与智能体',
      '画布结构',
    ]) {
      expect(groups.has(group)).toBe(true)
    }
    const condition = getCanvasNodeSpec('control:condition')
    expect(condition.inputs?.[0]?.id).toBe('in')
    expect(condition.outputs?.map((port) => port.id)).toEqual(['true', 'false'])
    expect(
      canvasConfigFieldsOf('control:condition').some((field) => field.key === 'expression'),
    ).toBe(true)
    expect(defaultNodeData('control:loop')).toMatchObject({ mode: 'sequential', concurrency: 3 })
    expect(
      canvasNodeSummaryOf({
        id: 'n',
        type: 'control:trigger',
        title: '触发器',
        x: 0,
        y: 0,
        width: 280,
        height: 200,
        z: 1,
        data: defaultNodeData('control:trigger'),
      }),
    ).toContain('手动触发')
  })

  it('类型化端口按数据类型校验,any 通配但 text/context 不混接', () => {
    expect(isCanvasPortConnectionAllowed('document:doc', 'out', 'document:review', 'in')).toBe(true)
    expect(isCanvasPortConnectionAllowed('context:pack', 'out', 'agent:agent', 'context')).toBe(
      true,
    )
    expect(isCanvasPortConnectionAllowed('context:pack', 'out', 'document:review', 'in')).toBe(
      false,
    )
    expect(isCanvasPortConnectionAllowed('agent:agent', 'out', 'document:review', 'in')).toBe(false)
    expect(isCanvasPortConnectionAllowed('control:condition', 'true', 'agent:agent', 'in')).toBe(
      true,
    )
    expect(canvasInputPortsOf('control:trigger')).toHaveLength(0)
    expect(canvasOutputPortsOf('control:trigger')).toHaveLength(1)
  })

  it('工作流模板全链路连接有效,类型不匹配的节点连线被拒绝', () => {
    const doc = createWorkflowCanvasDocument()
    expect(doc.nodes).toHaveLength(8)
    expect(doc.edges).toHaveLength(7)
    for (const edge of doc.edges) {
      const source = doc.nodes.find((node) => node.id === edge.source)!
      const target = doc.nodes.find((node) => node.id === edge.target)!
      expect(
        isCanvasPortConnectionAllowed(source.type, edge.sourcePort, target.type, edge.targetPort),
      ).toBe(true)
    }
    const store = createCanvasStore(doc)
    const agent = doc.nodes.find((node) => node.type === 'agent:agent')!
    const review = doc.nodes.find((node) => node.type === 'document:review')!
    expect(store.connect(agent.id, review.id)).toBeNull()
    expect(store.getState().doc.edges).toHaveLength(doc.edges.length)
  })

  it('节点锁定后不可移动/缩放,但可改标题、强调色与复制;非法强调色被归一化丢弃', () => {
    const store = createCanvasStore(createStarterCanvasDocument())
    const node = store.getState().doc.nodes[0]!
    store.updateNode(node.id, { locked: true, accent: 'green' })
    store.moveNodeTo(node.id, 999, 999)
    store.resizeNode(node.id, 999, 999)
    const locked = store.getState().doc.nodes.find((item) => item.id === node.id)!
    expect(locked.x).toBe(node.x)
    expect(locked.y).toBe(node.y)
    expect(locked.width).toBe(node.width)
    expect(locked.locked).toBe(true)
    expect(locked.accent).toBe('green')
    store.updateNode(node.id, { title: '锁定后的标题' })
    expect(store.getState().doc.nodes.find((item) => item.id === node.id)?.title).toBe(
      '锁定后的标题',
    )
    expect(store.duplicateNode(node.id)?.locked).toBe(true)
    const normalized = normalizeCanvasDocument({
      title: '归一化',
      nodes: [{ id: 'n1', type: 'control:wait', x: 0, y: 0, locked: true, accent: 'not-a-color' }],
      edges: [],
    })
    expect(normalized.nodes[0]?.locked).toBe(true)
    expect(normalized.nodes[0]?.accent).toBeUndefined()
  })
})

describe('画布整理:对齐、等距分布、自动排版与批量操作', () => {
  function arrangeDoc() {
    return normalizeCanvasDocument({
      title: '整理测试',
      nodes: [
        { id: 'a', type: 'text', x: 0, y: 0, width: 200, height: 100 },
        { id: 'b', type: 'text', x: 300, y: 80, width: 100, height: 140 },
        { id: 'c', type: 'text', x: 500, y: 200, width: 160, height: 100 },
        { id: 'lock', type: 'text', x: 999, y: 999, width: 160, height: 100, locked: true },
      ],
      edges: [],
    })
  }

  it('六种对齐都只移动可移动节点,锁定节点保持原位', () => {
    const doc = arrangeDoc()
    const ids = ['a', 'b', 'c', 'lock']
    const left = alignCanvasNodes(doc, ids, 'left')
    expect(left.nodes.filter((node) => node.id !== 'lock').map((node) => node.x)).toEqual([0, 0, 0])
    expect(left.nodes.find((node) => node.id === 'lock')?.x).toBe(999)
    const right = alignCanvasNodes(doc, ids, 'right')
    expect(right.nodes.find((node) => node.id === 'a')?.x).toBe(500)
    expect(right.nodes.find((node) => node.id === 'b')?.x).toBe(500)
    expect(right.nodes.find((node) => node.id === 'c')?.x).toBe(500)
    const centerX = alignCanvasNodes(doc, ids, 'center-x')
    expect(centerX.nodes.find((node) => node.id === 'a')?.x).toBe(250)
    expect(centerX.nodes.find((node) => node.id === 'b')?.x).toBe(250)
    expect(centerX.nodes.find((node) => node.id === 'c')?.x).toBe(250)
    expect(alignCanvasNodes(doc, ids, 'top').nodes.find((node) => node.id === 'c')?.y).toBe(0)
    expect(alignCanvasNodes(doc, ids, 'bottom').nodes.find((node) => node.id === 'b')?.y).toBe(180)
    expect(alignCanvasNodes(doc, ids, 'middle-y').nodes.find((node) => node.id === 'b')?.y).toBe(90)
  })

  it('等距分布保持首尾不动,中间节点间距相等', () => {
    const doc = normalizeCanvasDocument({
      title: '分布测试',
      nodes: [
        { id: 'n1', type: 'text', x: 0, y: 0, width: 100, height: 100 },
        { id: 'n2', type: 'text', x: 120, y: 40, width: 100, height: 100 },
        { id: 'n3', type: 'text', x: 300, y: 80, width: 100, height: 100 },
        { id: 'n4', type: 'text', x: 600, y: 120, width: 100, height: 100 },
      ],
      edges: [],
    })
    const result = distributeCanvasNodes(doc, ['n1', 'n2', 'n3', 'n4'], 'horizontal')
    const xs = result.nodes.map((node) => node.x)
    expect(xs).toHaveLength(4)
    expect(xs[0]).toBe(0)
    expect(xs[3]).toBe(600)
    expect(xs[1]! - xs[0]!).toBeCloseTo(xs[2]! - xs[1]!, 1)
    expect(xs[3]! - xs[2]!).toBeCloseTo(xs[2]! - xs[1]!, 1)
    expect(result.nodes.map((node) => node.y)).toEqual([0, 40, 80, 120])
    const vertical = distributeCanvasNodes(
      normalizeCanvasDocument({
        title: '纵向',
        nodes: [
          { id: 'v1', type: 'text', x: 0, y: 0, width: 100, height: 100 },
          { id: 'v2', type: 'text', x: 20, y: 150, width: 100, height: 100 },
          { id: 'v3', type: 'text', x: 40, y: 500, width: 100, height: 100 },
        ],
        edges: [],
      }),
      ['v1', 'v2', 'v3'],
      'vertical',
    )
    expect(vertical.nodes.map((node) => node.y)).toEqual([0, 250, 500])
  })

  it('自动排版支持横向一行、纵向一列与按列宽行高对齐的网格', () => {
    const doc = normalizeCanvasDocument({
      title: '排版测试',
      nodes: [
        { id: 'a', type: 'text', x: 500, y: 300, width: 200, height: 100 },
        { id: 'b', type: 'text', x: 10, y: 20, width: 100, height: 150 },
        { id: 'c', type: 'text', x: 200, y: 0, width: 150, height: 120 },
      ],
      edges: [],
    })
    const row = autoLayoutCanvasNodes(doc, undefined, 'row', { gap: 20 })
    expect(row.nodes.find((node) => node.id === 'b')).toMatchObject({ x: 10, y: 0 })
    expect(row.nodes.find((node) => node.id === 'c')?.x).toBe(230)
    expect(row.nodes.find((node) => node.id === 'a')?.x).toBe(450)
    expect(row.nodes.every((node) => node.y === 0)).toBe(true)
    const column = autoLayoutCanvasNodes(doc, undefined, 'column', { gap: 20 })
    expect(column.nodes.find((node) => node.id === 'b')).toMatchObject({ x: 10, y: 0 })
    expect(column.nodes.find((node) => node.id === 'c')?.y).toBe(170)
    expect(column.nodes.find((node) => node.id === 'a')?.y).toBe(310)
    const grid = autoLayoutCanvasNodes(doc, undefined, 'grid', { gap: 20, columns: 2 })
    // 网格按阅读顺序(先上后下、先左后右):c(200,0) → b(10,20) → a(500,300)
    expect(grid.nodes.find((node) => node.id === 'c')).toMatchObject({ x: 10, y: 0 })
    expect(grid.nodes.find((node) => node.id === 'b')).toMatchObject({ x: 230, y: 0 })
    expect(grid.nodes.find((node) => node.id === 'a')).toMatchObject({ x: 10, y: 170 })
    const lockedDoc = normalizeCanvasDocument({
      title: '锁定',
      nodes: [
        { id: 'x', type: 'text', x: 100, y: 100, locked: true },
        { id: 'y', type: 'text', x: 0, y: 0 },
        { id: 'z', type: 'text', x: 50, y: 50 },
      ],
      edges: [],
    })
    expect(
      autoLayoutCanvasNodes(lockedDoc, undefined, 'row').nodes.find((n) => n.id === 'x'),
    ).toMatchObject({ x: 100, y: 100 })
  })

  it('批量复制复制内部连线与锁定状态,但不复制指向外部的连线', () => {
    let doc = normalizeCanvasDocument({
      title: '复制测试',
      nodes: [
        { id: 'src', type: 'document:doc', x: 0, y: 0, locked: true },
        { id: 'rev', type: 'document:review', x: 300, y: 0 },
        { id: 'out', type: 'document:note', x: 600, y: 0 },
      ],
      edges: [],
    })
    const store = createCanvasStore(doc)
    doc = store.getState().doc
    store.connect('src', 'rev', { sourcePort: 'out', targetPort: 'in' })
    expect(store.getState().doc.edges).toHaveLength(1)
    const result = duplicateCanvasNodes(store.getState().doc, ['src', 'rev'], 40)
    expect(result.nodes).toHaveLength(2)
    expect(result.nodes[0]?.locked).toBe(true)
    expect(result.nodes[0]?.x).toBe(40)
    expect(result.nodes[0]?.id).not.toBe('src')
    expect(result.document.nodes).toHaveLength(5)
    expect(result.document.edges).toHaveLength(2)
    const copiedEdge = result.document.edges.find((edge) => edge.source === result.nodes[0]?.id)
    expect(copiedEdge?.target).toBe(result.nodes[1]?.id)
  })

  it('store 支持多选整理、批量锁定、批量复制与删除选中', () => {
    const store = createCanvasStore(createWorkflowCanvasDocument())
    store.selectAllNodes()
    expect(store.getState().selectedNodeIds).toHaveLength(8)
    store.autoLayoutNodes('grid', { columns: 4, gap: 32 })
    const gridNodes = store.getState().doc.nodes
    const xs = Array.from(new Set(gridNodes.map((node) => node.x)))
    expect(xs).toHaveLength(4)
    store.alignSelected('top')
    expect(new Set(store.getState().doc.nodes.map((node) => node.y)).size).toBe(1)
    store.setSelectedLocked(true)
    expect(store.getState().doc.nodes.every((node) => node.locked)).toBe(true)
    store.alignSelected('left')
    expect(new Set(store.getState().doc.nodes.map((node) => node.x)).size).toBe(4)
    store.setSelectedLocked(false)
    const copies = store.duplicateSelected()
    expect(copies).toHaveLength(8)
    expect(store.getState().selectedNodeIds).toEqual(copies.map((node) => node.id))
    expect(store.getState().doc.nodes).toHaveLength(16)
    store.removeSelected()
    expect(store.getState().doc.nodes).toHaveLength(8)
    expect(store.getState().selectedNodeIds).toEqual([])
  })
})

describe('画布文档操作', () => {
  it('AI 面板画布包含对话与全部 27 个组件,且按自适应网格排布、无重叠', () => {
    const doc = createAiPanelBoardDocument('AI 面板画布')
    expect(doc.nodes).toHaveLength(28)
    expect(doc.nodes.some((node) => node.type === AI_PANEL_CHAT_TYPE)).toBe(true)
    for (const tab of AI_PANEL_TOOL_TABS) {
      expect(doc.nodes.some((node) => node.type === `ai-panel:${tab.key}`)).toBe(true)
    }
    const firstRowY = doc.nodes[0]!.y
    const firstRow = doc.nodes.filter((node) => node.y === firstRowY)
    expect(firstRow.length).toBeGreaterThan(1)
    expect(new Set(firstRow.map((node) => node.x)).size).toBe(firstRow.length)
    // 行高按该行最高节点计算:「AI 对话」440 高不能压住下一行 340 高节点
    for (let i = 0; i < doc.nodes.length; i += 1) {
      for (let j = i + 1; j < doc.nodes.length; j += 1) {
        const a = doc.nodes[i]!
        const b = doc.nodes[j]!
        const overlap =
          a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y
        expect(overlap, `${a.type} 与 ${b.type} 不应重叠`).toBe(false)
      }
    }
  })

  it('自适应网格列数随容器宽高比变化,不写死固定列数', () => {
    const nodes = createAiPanelBoardDocument().nodes
    const narrow = chooseAutoLayoutColumns(nodes, {
      gap: CANVAS_GRID_GAP,
      viewportWidth: 470,
      viewportHeight: 760,
    })
    const wide = chooseAutoLayoutColumns(nodes, {
      gap: CANVAS_GRID_GAP,
      viewportWidth: 1100,
      viewportHeight: 760,
    })
    const tall = chooseAutoLayoutColumns(nodes, {
      gap: CANVAS_GRID_GAP,
      viewportWidth: 300,
      viewportHeight: 900,
    })
    // 当前 AI 面板窄栏(约 470×760)自适应算出 4 列,拉宽后自动增加列数、压高后自动减少列数
    expect(narrow).toBe(4)
    expect(wide).toBeGreaterThan(narrow)
    expect(tall).toBeLessThan(narrow)
  })

  it('自动整理按传入的自适应列数铺开且不重叠,可撤销恢复原位', () => {
    const board = createAiPanelBoardDocument()
    const store = createCanvasStore(board)
    const nodes = store.getState().doc.nodes
    const wideColumns = chooseAutoLayoutColumns(nodes, {
      gap: CANVAS_GRID_GAP,
      viewportWidth: 1100,
      viewportHeight: 760,
    })
    store.autoLayoutNodes('grid', { columns: wideColumns, gap: CANVAS_GRID_GAP })
    const arranged = store.getState().doc.nodes
    expect(new Set(arranged.map((node) => node.x)).size).toBe(wideColumns)
    expect(new Set(arranged.map((node) => node.y)).size).toBe(Math.ceil(arranged.length / wideColumns))
    for (let i = 0; i < arranged.length; i += 1) {
      for (let j = i + 1; j < arranged.length; j += 1) {
        const a = arranged[i]!
        const b = arranged[j]!
        const overlap =
          a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y
        expect(overlap, `${a.type} 与 ${b.type} 不应重叠`).toBe(false)
      }
    }
    store.undo()
    expect(store.getState().doc.nodes.map((node) => ({ x: node.x, y: node.y }))).toEqual(
      board.nodes.map((node) => ({ x: node.x, y: node.y })),
    )
  })

  it('appendMissingAiPanelNodes 把缺失组件补回标准网格原位', () => {
    const full = createAiPanelBoardDocument()
    const missingTypes = new Set(full.nodes.slice(-2).map((node) => node.type))
    const partial = {
      ...full,
      nodes: full.nodes.filter((node) => !missingTypes.has(node.type)),
    }
    const result = appendMissingAiPanelNodes(partial)
    expect(result.added).toBe(2)
    for (const added of result.document.nodes.filter((node) => missingTypes.has(node.type))) {
      const slot = full.nodes.find((node) => node.type === added.type)!
      expect({ x: added.x, y: added.y }).toEqual({ x: slot.x, y: slot.y })
    }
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

  it('起步画布使用固定节点/连线 ID,服务端与客户端水合一致', () => {
    const first = createStarterCanvasDocument()
    const second = createStarterCanvasDocument()
    expect(first.nodes.map((node) => node.id)).toEqual(second.nodes.map((node) => node.id))
    expect(first.edges.map((edge) => edge.id)).toEqual(second.edges.map((edge) => edge.id))
    expect(first.nodes.every((node) => node.id.startsWith('node-starter-'))).toBe(true)
    expect(first.edges.every((edge) => edge.id.startsWith('edge-starter-'))).toBe(true)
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

  it('新增节点自动避让已有节点,不重叠也不遮挡;空位保持原落点', () => {
    const store = createCanvasStore(createStarterCanvasDocument())
    const added = store.addNode('video', { x: 675, y: 220 })
    expect(added).not.toBeNull()
    const placed = store.getState().doc.nodes.find((node) => node.id === added!.id)!
    // 期望点压在图片节点上,应自动落到图片下方最近空位,而不是盖住图片或被盖住。
    expect(placed.x).toBe(675)
    expect(placed.y).toBe(308)
    const clash = (a: typeof placed, b: typeof placed) =>
      a.x < b.x + b.width + CANVAS_GRID_GAP &&
      a.x + a.width + CANVAS_GRID_GAP > b.x &&
      a.y < b.y + b.height + CANVAS_GRID_GAP &&
      a.y + a.height + CANVAS_GRID_GAP > b.y
    for (const other of store.getState().doc.nodes) {
      if (other.id === placed.id) continue
      expect(clash(placed, other), `${placed.id} 与 ${other.id} 不应重叠`).toBe(false)
    }
    // 继续在同一落点新增第二个视频节点:仍自动找到新空位,不与任何已摆节点冲突。
    const second = store.addNode('video', { x: 675, y: 220 })!
    for (const other of store.getState().doc.nodes) {
      if (other.id === second.id) continue
      expect(clash(second, other), `${second.id} 与 ${other.id} 不应重叠`).toBe(false)
    }
    // 未被占用的位置保持用户期望落点,不无故挪动。
    const free = store.addNode('text', { x: 2200, y: 1200 })!
    expect(free.x).toBe(2200)
    expect(free.y).toBe(1200)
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
      const bottomRight = worldToScreen(
        { x: node.x + node.width, y: node.y + node.height },
        viewport,
      )
      expect(topLeft.x).toBeGreaterThanOrEqual(47)
      expect(topLeft.y).toBeGreaterThanOrEqual(47)
      expect(bottomRight.x).toBeLessThanOrEqual(753)
      expect(bottomRight.y).toBeLessThanOrEqual(553)
    }
    const point = centerOnWorldPoint({ x: 500, y: 400 }, 300, 200)
    expect(point).toEqual({ x: 350, y: 300 })
    // 窄小画布浮窗里适配 AI 面板全量画布(纵向长网格)也必须把每个节点完整装进安全区,
    // 不能被旧的 15% 缩放下限截掉上下两排。
    const board = createAiPanelBoardDocument()
    const narrow = computeFitViewport(board.nodes, 382, 357, 72)
    for (const node of board.nodes) {
      const topLeft = worldToScreen({ x: node.x, y: node.y }, narrow)
      const bottomRight = worldToScreen(
        { x: node.x + node.width, y: node.y + node.height },
        narrow,
      )
      expect(topLeft.x).toBeGreaterThanOrEqual(71.9)
      expect(topLeft.y).toBeGreaterThanOrEqual(71.9)
      expect(bottomRight.x).toBeLessThanOrEqual(310.1)
      expect(bottomRight.y).toBeLessThanOrEqual(285.1)
    }
    expect(bezierEdgePath(0, 0, 200, 100)).toContain('C')
    expect(bezierEdgePath(100, 50, 140, 90, 0.5)).toBe(
      'M 100 50 C 124 50, 116 90, 140 90',
    )
    expect(bezierEdgePath(0, 0, 200, 100, 0)).toBe(bezierEdgePath(0, 0, 200, 100))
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
