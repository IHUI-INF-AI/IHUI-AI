// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import {
  AI_PANEL_CHAT_TYPE,
  AI_PANEL_NODE_SPECS,
  CANVAS_NODE_SPECS,
  aiPanelTabOfNodeType,
  canvasConfigFieldsOf,
  getCanvasNodeSpec,
  isAiPanelNodeType,
  isCanvasPortConnectionAllowed,
} from './registry'
import { CANVAS_FUNCTION_ACTIONS } from './actions'
import {
  CANVAS_ACTION_NODE_TYPE,
  CANVAS_AI_PANEL_DEFAULT_ASPECT,
  CANVAS_FILE_NODE_TYPE,
  CANVAS_GRID_GAP,
  CANVAS_MAX_EDGES,
  CANVAS_MAX_NODES,
  CANVAS_MAX_TITLE_LENGTH,
  CANVAS_NODE_MAX_HEIGHT,
  CANVAS_NODE_MAX_WIDTH,
  CANVAS_NODE_MIN_HEIGHT,
  CANVAS_NODE_MIN_WIDTH,
  CANVAS_SCHEMA_VERSION,
} from './constants'
import { clampZoom } from './geometry'
import { canvasFileNodeSummaryOf } from './file-node'
import { canvasUpstreamOutputLine, canvasUpstreamOutputOf } from './upstream'
import { chooseAutoLayoutColumns } from './grid'
import type {
  CanvasDocument,
  CanvasEdge,
  CanvasNode,
  CanvasNodeAccent,
  CanvasPoint,
  CanvasViewport,
} from './types'

const CANVAS_NODE_ACCENTS: readonly CanvasNodeAccent[] = [
  'neutral',
  'blue',
  'green',
  'amber',
  'red',
  'purple',
]

function normalizeCanvasNodeAccent(value: unknown): CanvasNodeAccent | undefined {
  return typeof value === 'string' && CANVAS_NODE_ACCENTS.includes(value as CanvasNodeAccent)
    ? (value as CanvasNodeAccent)
    : undefined
}

let idSequence = 0

/** 跨端安全 ID 生成(不依赖 crypto.randomUUID,RN Hermes 也可用) */
export function createCanvasId(prefix: 'node' | 'edge' = 'node'): string {
  idSequence += 1
  const time = Date.now().toString(36)
  const seq = idSequence.toString(36)
  const rand = Math.random().toString(36).slice(2, 6)
  return `${prefix}-${time}-${seq}${rand}`
}

export function cloneCanvasData<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T
}

function finiteOr(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback
}

function clampNumber(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}

export function defaultNodeData(type: string): Record<string, unknown> {
  if (type === AI_PANEL_CHAT_TYPE) return { tab: 'chat' }
  if (isAiPanelNodeType(type)) return { tab: aiPanelTabOfNodeType(type) ?? 'goal' }
  if (type === 'text' || type === 'script') return { text: '' }
  if (type === 'image' || type === 'video' || type === 'audio') return { prompt: '', url: '' }
  const fields = canvasConfigFieldsOf(type)
  if (fields.length === 0) return {}
  const data: Record<string, unknown> = {}
  for (const field of fields) {
    if (field.defaultValue !== undefined) data[field.key] = field.defaultValue
    else if (field.kind === 'select' && field.options?.[0]) data[field.key] = field.options[0].value
    else if (field.kind === 'number') data[field.key] = 0
    else data[field.key] = ''
  }
  return data
}

/** 节点配置摘要(两端通用的卡片摘要,最多取两个已填字段) */
export function canvasNodeSummaryOf(node: CanvasNode): string {
  if (node.type === CANVAS_FILE_NODE_TYPE) return canvasFileNodeSummaryOf(node)
  const upstream = canvasUpstreamOutputOf(node)
  const upstreamHint = upstream ? canvasUpstreamOutputLine(upstream).slice(0, 36) : ''
  if (node.type === CANVAS_ACTION_NODE_TYPE) {
    const action = CANVAS_FUNCTION_ACTIONS.find(
      (item) => item.id === String(node.data.action ?? ''),
    )
    const base = action ? `功能调用：${action.label}` : '功能调用'
    const runSummary = typeof node.data.runSummary === 'string' ? node.data.runSummary.trim() : ''
    const runStatus = typeof node.data.runStatus === 'string' ? node.data.runStatus : ''
    if (!runSummary) {
      return upstream ? `${base} · 收到上游：${upstreamHint}` : `${base} · 点按运行`
    }
    const mark = runStatus === 'error' ? '失败' : '已运行'
    return `${base} · ${mark} · ${runSummary.slice(0, 44)}`
  }
  const fields = canvasConfigFieldsOf(node.type)
  const parts: string[] = []
  for (const field of fields) {
    const raw = node.data[field.key]
    if (raw === undefined || raw === null) continue
    const text =
      field.kind === 'select'
        ? (field.options?.find((option) => option.value === String(raw))?.label ?? String(raw))
        : String(raw)
    const clean = text.trim()
    if (!clean) continue
    parts.push(`${field.label}: ${clean.slice(0, 36)}`)
    if (parts.length >= 2) break
  }
  const summary = parts.join(' · ') || getCanvasNodeSpec(node.type).description
  const runSummary = typeof node.data.runSummary === 'string' ? node.data.runSummary.trim() : ''
  const withRun = summary
  if (withRun && runSummary && !withRun.includes(runSummary)) return `${withRun} · ${runSummary}`
  return upstream ? `${withRun} · 上游：${upstreamHint}` : withRun
}

export function createCanvasNode(
  type: string,
  point: CanvasPoint,
  overrides: Partial<Omit<CanvasNode, 'type' | 'x' | 'y'>> = {},
): CanvasNode {
  const spec = getCanvasNodeSpec(type)
  const width = clampNumber(
    finiteOr(overrides.width, spec.defaultWidth),
    CANVAS_NODE_MIN_WIDTH,
    CANVAS_NODE_MAX_WIDTH,
  )
  const height = clampNumber(
    finiteOr(overrides.height, spec.defaultHeight),
    CANVAS_NODE_MIN_HEIGHT,
    CANVAS_NODE_MAX_HEIGHT,
  )
  const now = new Date().toISOString()
  return {
    id: overrides.id ?? createCanvasId('node'),
    type,
    title: overrides.title ?? spec.label,
    x: finiteOr(point.x, 0),
    y: finiteOr(point.y, 0),
    width,
    height,
    z: finiteOr(overrides.z, 1),
    data: { ...defaultNodeData(type), ...(overrides.data ?? {}) },
    ...(overrides.locked ? { locked: true } : {}),
    ...(overrides.accent ? { accent: normalizeCanvasNodeAccent(overrides.accent) } : {}),
    createdAt: overrides.createdAt ?? now,
    updatedAt: overrides.updatedAt ?? now,
  }
}

function createEmptyViewport(): CanvasViewport {
  return { x: 48, y: 48, zoom: 0.9 }
}

export function createEmptyCanvasDocument(title = '未命名画布'): CanvasDocument {
  return {
    schemaVersion: CANVAS_SCHEMA_VERSION,
    title,
    nodes: [],
    edges: [],
    viewport: createEmptyViewport(),
  }
}

/** 在文档里追加节点(不做边界/重叠处理,返回新文档) */
export function addCanvasNode(document: CanvasDocument, node: CanvasNode): CanvasDocument {
  if (document.nodes.length >= CANVAS_MAX_NODES) return document
  const topZ = document.nodes.reduce((max, item) => Math.max(max, item.z), 0)
  const placed = { ...node, z: Math.max(node.z, topZ + 1) }
  return { ...document, nodes: [...document.nodes, placed] }
}

function addCanvasNodeAt(
  document: CanvasDocument,
  type: string,
  point: CanvasPoint,
  overrides: Partial<Omit<CanvasNode, 'type' | 'x' | 'y'>> = {},
): { document: CanvasDocument; node: CanvasNode } {
  const node = createCanvasNode(type, point, overrides)
  return { document: addCanvasNode(document, node), node }
}

export function updateCanvasNode(
  document: CanvasDocument,
  nodeId: string,
  patch: Partial<
    Pick<CanvasNode, 'title' | 'x' | 'y' | 'width' | 'height' | 'z' | 'data' | 'locked' | 'accent'>
  >,
): CanvasDocument {
  let changed = false
  const nodes = document.nodes.map((node) => {
    if (node.id !== nodeId) return node
    changed = true
    const spec = getCanvasNodeSpec(node.type)
    const next: CanvasNode = {
      ...node,
      ...patch,
      width: clampNumber(
        finiteOr(patch.width, node.width),
        Math.max(CANVAS_NODE_MIN_WIDTH, spec.minWidth),
        CANVAS_NODE_MAX_WIDTH,
      ),
      height: clampNumber(
        finiteOr(patch.height, node.height),
        Math.max(CANVAS_NODE_MIN_HEIGHT, spec.minHeight),
        CANVAS_NODE_MAX_HEIGHT,
      ),
      x: finiteOr(patch.x, node.x),
      y: finiteOr(patch.y, node.y),
      title: patch.title !== undefined ? String(patch.title).slice(0, 200) : node.title,
      data: patch.data ? { ...node.data, ...patch.data } : node.data,
      locked: patch.locked !== undefined ? Boolean(patch.locked) : node.locked,
      accent: patch.accent !== undefined ? normalizeCanvasNodeAccent(patch.accent) : node.accent,
      updatedAt: new Date().toISOString(),
    }
    return next
  })
  return changed ? { ...document, nodes } : document
}

export function updateCanvasNodeData(
  document: CanvasDocument,
  nodeId: string,
  dataPatch: Record<string, unknown>,
): CanvasDocument {
  return updateCanvasNode(document, nodeId, { data: dataPatch })
}

export function moveCanvasNodesBy(
  document: CanvasDocument,
  nodeIds: readonly string[],
  dx: number,
  dy: number,
): CanvasDocument {
  if (!Number.isFinite(dx) || !Number.isFinite(dy) || (dx === 0 && dy === 0)) return document
  const ids = new Set(nodeIds)
  if (ids.size === 0) return document
  let changed = false
  const nodes = document.nodes.map((node) => {
    if (!ids.has(node.id)) return node
    changed = true
    return { ...node, x: node.x + dx, y: node.y + dy, updatedAt: new Date().toISOString() }
  })
  return changed ? { ...document, nodes } : document
}

export function removeCanvasNodes(
  document: CanvasDocument,
  nodeIds: readonly string[],
): CanvasDocument {
  const ids = new Set(nodeIds)
  if (ids.size === 0) return document
  const nodes = document.nodes.filter((node) => !ids.has(node.id))
  if (nodes.length === document.nodes.length) return document
  const edges = document.edges.filter((edge) => !ids.has(edge.source) && !ids.has(edge.target))
  return { ...document, nodes, edges }
}

export function duplicateCanvasNode(
  document: CanvasDocument,
  nodeId: string,
  offset = 36,
): { document: CanvasDocument; node: CanvasNode | null } {
  const source = document.nodes.find((node) => node.id === nodeId)
  if (!source) return { document, node: null }
  const topZ = document.nodes.reduce((max, item) => Math.max(max, item.z), 0)
  const copy: CanvasNode = {
    ...cloneCanvasData(source),
    id: createCanvasId('node'),
    title: `${source.title} 副本`,
    x: source.x + offset,
    y: source.y + offset,
    z: topZ + 1,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  }
  return { document: { ...document, nodes: [...document.nodes, copy] }, node: copy }
}

/** 添加连线:拒绝自连、重复连线、端点不存在 */
export function addCanvasEdge(
  document: CanvasDocument,
  source: string,
  target: string,
  options: { id?: string; sourcePort?: string; targetPort?: string } = {},
): { document: CanvasDocument; edge: CanvasEdge | null } {
  if (!source || !target || source === target) return { document, edge: null }
  if (document.edges.length >= CANVAS_MAX_EDGES) return { document, edge: null }
  const sourceNode = document.nodes.find((node) => node.id === source)
  const targetNode = document.nodes.find((node) => node.id === target)
  if (!sourceNode || !targetNode) return { document, edge: null }
  const sourcePort = options.sourcePort ?? 'out'
  const targetPort = options.targetPort ?? 'in'
  if (!isCanvasPortConnectionAllowed(sourceNode.type, sourcePort, targetNode.type, targetPort)) {
    return { document, edge: null }
  }
  const duplicated = document.edges.some(
    (edge) =>
      edge.source === source &&
      edge.target === target &&
      (edge.sourcePort ?? 'out') === sourcePort &&
      (edge.targetPort ?? 'in') === targetPort,
  )
  if (duplicated) return { document, edge: null }
  const edge: CanvasEdge = {
    id: options.id ?? createCanvasId('edge'),
    source,
    target,
    sourcePort,
    targetPort,
    createdAt: new Date().toISOString(),
  }
  return { document: { ...document, edges: [...document.edges, edge] }, edge }
}

export function removeCanvasEdge(document: CanvasDocument, edgeId: string): CanvasDocument {
  const edges = document.edges.filter((edge) => edge.id !== edgeId)
  return edges.length === document.edges.length ? document : { ...document, edges }
}

export function setCanvasViewport(
  document: CanvasDocument,
  viewport: CanvasViewport,
): CanvasDocument {
  return {
    ...document,
    viewport: {
      x: finiteOr(viewport.x, 0),
      y: finiteOr(viewport.y, 0),
      zoom: clampZoom(viewport.zoom),
    },
  }
}

/** 清理并补齐一份外部输入(DB/接口/旧版本)为合法文档 */
export function normalizeCanvasDocument(input: unknown): CanvasDocument {
  if (!input || typeof input !== 'object') return createEmptyCanvasDocument()
  const raw = input as Record<string, unknown>
  const rawNodes = Array.isArray(raw.nodes) ? raw.nodes.slice(0, CANVAS_MAX_NODES) : []
  const seenIds = new Set<string>()
  const nodes: CanvasNode[] = []
  for (const item of rawNodes) {
    if (!item || typeof item !== 'object') continue
    const n = item as Record<string, unknown>
    const id = typeof n.id === 'string' && n.id.trim() ? n.id : createCanvasId('node')
    if (seenIds.has(id)) continue
    const type = typeof n.type === 'string' && n.type.trim() ? n.type : 'text'
    const spec = getCanvasNodeSpec(type)
    const width = clampNumber(
      finiteOr(n.width, spec.defaultWidth),
      Math.max(CANVAS_NODE_MIN_WIDTH, spec.minWidth),
      CANVAS_NODE_MAX_WIDTH,
    )
    const height = clampNumber(
      finiteOr(n.height, spec.defaultHeight),
      Math.max(CANVAS_NODE_MIN_HEIGHT, spec.minHeight),
      CANVAS_NODE_MAX_HEIGHT,
    )
    const data =
      n.data && typeof n.data === 'object' && !Array.isArray(n.data)
        ? { ...defaultNodeData(type), ...(n.data as Record<string, unknown>) }
        : defaultNodeData(type)
    seenIds.add(id)
    const accent = normalizeCanvasNodeAccent(n.accent)
    nodes.push({
      id,
      type,
      title: typeof n.title === 'string' && n.title.trim() ? n.title.slice(0, 200) : spec.label,
      x: finiteOr(n.x, 0),
      y: finiteOr(n.y, 0),
      width,
      height,
      z: finiteOr(n.z, nodes.length + 1),
      data,
      ...(n.locked === true ? { locked: true } : {}),
      ...(accent ? { accent } : {}),
      ...(typeof n.createdAt === 'string' ? { createdAt: n.createdAt } : {}),
      ...(typeof n.updatedAt === 'string' ? { updatedAt: n.updatedAt } : {}),
    })
  }
  const rawEdges = Array.isArray(raw.edges) ? raw.edges.slice(0, CANVAS_MAX_EDGES) : []
  const seenEdges = new Set<string>()
  const seenPairs = new Set<string>()
  const edges: CanvasEdge[] = []
  for (const item of rawEdges) {
    if (!item || typeof item !== 'object') continue
    const e = item as Record<string, unknown>
    const source = typeof e.source === 'string' ? e.source : ''
    const target = typeof e.target === 'string' ? e.target : ''
    if (!source || !target || source === target) continue
    if (!seenIds.has(source) || !seenIds.has(target)) continue
    const sourcePort = typeof e.sourcePort === 'string' && e.sourcePort ? e.sourcePort : 'out'
    const targetPort = typeof e.targetPort === 'string' && e.targetPort ? e.targetPort : 'in'
    const pair = `${source}:${sourcePort}->${target}:${targetPort}`
    if (seenPairs.has(pair)) continue
    seenPairs.add(pair)
    const id =
      typeof e.id === 'string' && e.id.trim() && !seenEdges.has(e.id)
        ? e.id
        : createCanvasId('edge')
    seenEdges.add(id)
    edges.push({
      id,
      source,
      target,
      sourcePort,
      targetPort,
      ...(typeof e.createdAt === 'string' ? { createdAt: e.createdAt } : {}),
    })
  }
  const rawViewport =
    raw.viewport && typeof raw.viewport === 'object'
      ? (raw.viewport as Record<string, unknown>)
      : {}
  const viewport: CanvasViewport = {
    x: finiteOr(rawViewport.x, 48),
    y: finiteOr(rawViewport.y, 48),
    zoom: clampZoom(finiteOr(rawViewport.zoom, 0.9)),
  }
  const title =
    typeof raw.title === 'string' && raw.title.trim()
      ? raw.title.trim().slice(0, CANVAS_MAX_TITLE_LENGTH)
      : '未命名画布'
  return { schemaVersion: CANVAS_SCHEMA_VERSION, title, nodes, edges, viewport }
}

export function serializeCanvasDocument(document: CanvasDocument): string {
  return JSON.stringify(document)
}

export function parseCanvasDocument(text: string): CanvasDocument {
  try {
    return normalizeCanvasDocument(JSON.parse(text))
  } catch {
    return createEmptyCanvasDocument()
  }
}

/** LibTV 风格起步画布:脚本 → 文本 → 图片 → 视频 → 音频 */
export function createStarterCanvasDocument(title = '新的画布'): CanvasDocument {
  const layout: Array<{ type: string; x: number; y: number }> = [
    { type: 'script', x: 0, y: 0 },
    { type: 'text', x: 400, y: 40 },
    { type: 'image', x: 760, y: 0 },
    { type: 'video', x: 1150, y: 0 },
    { type: 'audio', x: 1150, y: 340 },
  ]
  let document = createEmptyCanvasDocument(title)
  const ids: Record<string, string> = {}
  for (const item of layout) {
    // 固定 ID：确保服务端渲染与客户端水合得到同一份节点树，避免随机 ID 触发水合不匹配
    const created = addCanvasNodeAt(
      document,
      item.type,
      { x: item.x, y: item.y },
      { id: `node-starter-${item.type}` },
    )
    document = created.document
    ids[item.type] = created.node.id
  }
  const pairs: Array<[string, string]> = [
    ['script', 'text'],
    ['text', 'image'],
    ['image', 'video'],
    ['video', 'audio'],
  ]
  for (const [from, to] of pairs) {
    document = addCanvasEdge(document, ids[from]!, ids[to]!, {
      id: `edge-starter-${from}-${to}`,
    }).document
  }
  return { ...document, viewport: { x: 48, y: 120, zoom: 0.75 } }
}

/** 工作流画布模板:来源 → 上下文包 → 触发器 → 智能体 → 文档 → 审阅 → 人工审批 */
export function createWorkflowCanvasDocument(title = '工作流画布'): CanvasDocument {
  let document = createEmptyCanvasDocument(title)
  const ids: Record<string, string> = {}
  const layout: Array<{ key: string; type: string; x: number; y: number }> = [
    { key: 'source', type: 'knowledge:source', x: 0, y: 40 },
    { key: 'context', type: 'context:pack', x: 380, y: 0 },
    { key: 'prompt', type: 'context:prompt', x: 380, y: 380 },
    { key: 'trigger', type: 'control:trigger', x: 800, y: 120 },
    { key: 'agent', type: 'agent:agent', x: 1140, y: 40 },
    { key: 'doc', type: 'document:doc', x: 1540, y: 40 },
    { key: 'review', type: 'document:review', x: 1960, y: 40 },
    { key: 'approval', type: 'control:approval', x: 2340, y: 40 },
  ]
  for (const item of layout) {
    const created = addCanvasNodeAt(document, item.type, { x: item.x, y: item.y })
    document = created.document
    ids[item.key] = created.node.id
  }
  const links: Array<[string, string, string?, string?]> = [
    ['source', 'context', 'out', 'in'],
    ['context', 'agent', 'out', 'context'],
    ['prompt', 'agent', 'out', 'in'],
    ['trigger', 'agent', 'out', 'in'],
    ['agent', 'doc', 'out', 'in'],
    ['doc', 'review', 'out', 'in'],
    ['review', 'approval', 'out', 'in'],
  ]
  for (const [from, to, sourcePort, targetPort] of links) {
    document = addCanvasEdge(document, ids[from]!, ids[to]!, {
      sourcePort,
      targetPort,
    }).document
  }
  return { ...document, viewport: { x: 48, y: 140, zoom: 0.62 } }
}

const AI_PANEL_BOARD_ORIGIN = 40

function aiPanelBoardColumns(): number {
  return chooseAutoLayoutColumns(
    AI_PANEL_NODE_SPECS.map((spec) => ({ width: spec.defaultWidth, height: spec.defaultHeight })),
    {
      gap: CANVAS_GRID_GAP,
      targetAspectRatio: CANVAS_AI_PANEL_DEFAULT_ASPECT,
    },
  )
}

/**
 * AI 面板画布的初始网格槽位:列数按组件默认尺寸与面板默认宽高比自适应算出,不写死固定列数。
 * 行高/列宽取该行(列)内节点默认尺寸的最大值,避免「AI 对话」440 高与下一行 340 高节点叠在一起。
 */
function aiPanelBoardGrid(): {
  slots: Array<{ spec: (typeof AI_PANEL_NODE_SPECS)[number]; x: number; y: number }>
  columnX: number[]
  rowY: number[]
  columns: number
} {
  const specs = AI_PANEL_NODE_SPECS
  const columns = aiPanelBoardColumns()
  const rowCount = Math.max(1, Math.ceil(specs.length / columns))
  const columnX: number[] = []
  let cursorX = AI_PANEL_BOARD_ORIGIN
  for (let col = 0; col < columns; col += 1) {
    const width = Math.max(
      ...specs.filter((_, index) => index % columns === col).map((spec) => spec.defaultWidth),
      0,
    )
    columnX.push(cursorX)
    cursorX += width + CANVAS_GRID_GAP
  }
  const rowY: number[] = []
  let cursorY = AI_PANEL_BOARD_ORIGIN
  for (let row = 0; row < rowCount; row += 1) {
    const height = Math.max(
      ...specs.slice(row * columns, (row + 1) * columns).map((spec) => spec.defaultHeight),
      0,
    )
    rowY.push(cursorY)
    cursorY += height + CANVAS_GRID_GAP
  }
  const slots = specs.map((spec, index) => ({
    spec,
    x: columnX[index % columns]!,
    y: rowY[Math.floor(index / columns)]!,
  }))
  return { slots, columnX, rowY, columns }
}

function aiPanelNodeId(type: string): string {
  // 固定 ID:服务端渲染与客户端水合得到同一份节点树,避免随机 ID 触发水合不匹配
  return `node-ai-panel-${type.replace(/[^a-z0-9]+/gi, '-')}`
}

function rectsOverlap(
  a: { x: number; y: number; width: number; height: number },
  b: { x: number; y: number; width: number; height: number },
): boolean {
  return a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y
}

/** AI 面板全量画布:把 AI 面板里所有组件(对话 + 27 个工具 tab)各摆一个节点 */
export function createAiPanelBoardDocument(title = 'AI 面板画布'): CanvasDocument {
  let document = createEmptyCanvasDocument(title)
  for (const { spec, x, y } of aiPanelBoardGrid().slots) {
    document = addCanvasNodeAt(
      document,
      spec.type,
      { x, y },
      { id: aiPanelNodeId(spec.type) },
    ).document
  }
  return { ...document, viewport: { x: 16, y: 16, zoom: 0.5 } }
}

/**
 * 把文档里还没有的 AI 面板组件节点补齐。
 * 优先填回自适应初始网格中该组件的原位;原位被用户摆放的节点占用时,找网格里的空位;
 * 网格全满才在现有节点下方另起一行,不再甩到画布最右侧拉扁总览。
 */
export function appendMissingAiPanelNodes(document: CanvasDocument): {
  document: CanvasDocument
  added: number
} {
  const existingTypes = new Set(document.nodes.map((node) => node.type))
  const missing = AI_PANEL_NODE_SPECS.filter((spec) => !existingTypes.has(spec.type))
  if (missing.length === 0) return { document, added: 0 }

  const grid = aiPanelBoardGrid()
  const specs = AI_PANEL_NODE_SPECS
  const columns = grid.columns
  const fixedIds = new Set(document.nodes.map((node) => node.id))
  const rects = document.nodes.map((node) => ({
    x: node.x,
    y: node.y,
    width: node.width,
    height: node.height,
  }))
  const canPlace = (spec: (typeof specs)[number], x: number, y: number) => {
    const rect = { x, y, width: spec.defaultWidth, height: spec.defaultHeight }
    return !rects.some((existing) => rectsOverlap(existing, rect))
  }
  const place = (spec: (typeof specs)[number], x: number, y: number) => {
    rects.push({ x, y, width: spec.defaultWidth, height: spec.defaultHeight })
  }

  const lastRow = grid.rowY.length - 1
  const lastRowHeight = specs
    .slice(lastRow * columns)
    .reduce((max, spec) => Math.max(max, spec.defaultHeight), 0)
  const existingBottom = document.nodes.reduce(
    (max, node) => Math.max(max, node.y + node.height),
    0,
  )
  let extraRowY = Math.max(grid.rowY[lastRow]! + lastRowHeight, existingBottom) + CANVAS_GRID_GAP
  let extraCol = 0
  let extraRowHeight = 0

  let next = document
  for (const spec of missing) {
    const canonicalIndex = specs.indexOf(spec)
    const canonicalCol = canonicalIndex % columns
    const canonicalRow = Math.floor(canonicalIndex / columns)
    let point: CanvasPoint | null = null
    const canonicalX = grid.columnX[canonicalCol]
    const canonicalY = grid.rowY[canonicalRow]
    if (
      canonicalX !== undefined &&
      canonicalY !== undefined &&
      canPlace(spec, canonicalX, canonicalY)
    ) {
      point = { x: canonicalX, y: canonicalY }
    }
    if (!point) {
      for (let row = 0; row < grid.rowY.length && !point; row += 1) {
        for (let col = 0; col < columns; col += 1) {
          const x = grid.columnX[col]!
          const y = grid.rowY[row]!
          if (canPlace(spec, x, y)) {
            point = { x, y }
            break
          }
        }
      }
    }
    if (!point) {
      if (extraCol >= columns) {
        extraRowY += extraRowHeight + CANVAS_GRID_GAP
        extraCol = 0
        extraRowHeight = 0
      }
      point = { x: grid.columnX[extraCol]!, y: extraRowY }
      extraCol += 1
      extraRowHeight = Math.max(extraRowHeight, spec.defaultHeight)
    }
    place(spec, point.x, point.y)
    const fixedId = aiPanelNodeId(spec.type)
    const overrides = fixedIds.has(fixedId) ? {} : { id: fixedId }
    if (overrides.id) fixedIds.add(overrides.id)
    next = addCanvasNodeAt(next, spec.type, point, overrides).document
  }
  return { document: next, added: missing.length }
}

export { CANVAS_NODE_SPECS }
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
