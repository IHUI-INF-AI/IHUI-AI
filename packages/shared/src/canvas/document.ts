// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import {
  AI_PANEL_CHAT_TYPE,
  AI_PANEL_NODE_SPECS,
  CANVAS_NODE_SPECS,
  aiPanelTabOfNodeType,
  getCanvasNodeSpec,
  isAiPanelNodeType,
} from './registry'
import {
  CANVAS_AI_BOARD_COLUMNS,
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
import { boundsOfNodes, clampZoom } from './geometry'
import type {
  CanvasDocument,
  CanvasEdge,
  CanvasNode,
  CanvasPoint,
  CanvasViewport,
} from './types'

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
  return {}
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
    createdAt: overrides.createdAt ?? now,
    updatedAt: overrides.updatedAt ?? now,
  }
}

export function createEmptyViewport(): CanvasViewport {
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

export function addCanvasNodeAt(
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
  patch: Partial<Pick<CanvasNode, 'title' | 'x' | 'y' | 'width' | 'height' | 'z' | 'data'>>,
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

export function removeCanvasNodes(document: CanvasDocument, nodeIds: readonly string[]): CanvasDocument {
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
  const hasSource = document.nodes.some((node) => node.id === source)
  const hasTarget = document.nodes.some((node) => node.id === target)
  if (!hasSource || !hasTarget) return { document, edge: null }
  const duplicated = document.edges.some(
    (edge) =>
      edge.source === source &&
      edge.target === target &&
      (edge.sourcePort ?? 'out') === (options.sourcePort ?? 'out') &&
      (edge.targetPort ?? 'in') === (options.targetPort ?? 'in'),
  )
  if (duplicated) return { document, edge: null }
  const edge: CanvasEdge = {
    id: options.id ?? createCanvasId('edge'),
    source,
    target,
    sourcePort: options.sourcePort ?? 'out',
    targetPort: options.targetPort ?? 'in',
    createdAt: new Date().toISOString(),
  }
  return { document: { ...document, edges: [...document.edges, edge] }, edge }
}

export function removeCanvasEdge(document: CanvasDocument, edgeId: string): CanvasDocument {
  const edges = document.edges.filter((edge) => edge.id !== edgeId)
  return edges.length === document.edges.length ? document : { ...document, edges }
}

export function setCanvasViewport(document: CanvasDocument, viewport: CanvasViewport): CanvasDocument {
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
    const id = typeof e.id === 'string' && e.id.trim() && !seenEdges.has(e.id) ? e.id : createCanvasId('edge')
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
    raw.viewport && typeof raw.viewport === 'object' ? (raw.viewport as Record<string, unknown>) : {}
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
    const created = addCanvasNodeAt(document, item.type, { x: item.x, y: item.y })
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
    document = addCanvasEdge(document, ids[from]!, ids[to]!).document
  }
  return { ...document, viewport: { x: 48, y: 120, zoom: 0.75 } }
}

/** AI 面板全量画布:把 AI 面板里所有组件(对话 + 27 个工具 tab)各摆一个节点 */
export function createAiPanelBoardDocument(title = 'AI 面板画布'): CanvasDocument {
  let document = createEmptyCanvasDocument(title)
  const specs = AI_PANEL_NODE_SPECS
  const columns = CANVAS_AI_BOARD_COLUMNS
  specs.forEach((spec, index) => {
    const col = index % columns
    const row = Math.floor(index / columns)
    const x = 40 + col * (spec.defaultWidth + CANVAS_GRID_GAP)
    const y = 40 + row * (spec.defaultHeight + CANVAS_GRID_GAP)
    document = addCanvasNodeAt(document, spec.type, { x, y }).document
  })
  return { ...document, viewport: { x: 48, y: 48, zoom: 0.55 } }
}

/** 把文档里还没有的 AI 面板组件节点补到现有节点右侧(整体一次排成 4 列) */
export function appendMissingAiPanelNodes(document: CanvasDocument): {
  document: CanvasDocument
  added: number
} {
  const existingTypes = new Set(document.nodes.map((node) => node.type))
  const missing = AI_PANEL_NODE_SPECS.filter((spec) => !existingTypes.has(spec.type))
  if (missing.length === 0) return { document, added: 0 }
  const bounds = boundsOfNodes(document.nodes)
  const columns = CANVAS_AI_BOARD_COLUMNS
  const columnWidth = Math.max(...missing.map((spec) => spec.defaultWidth)) + CANVAS_GRID_GAP
  const rowHeight = Math.max(...missing.map((spec) => spec.defaultHeight)) + CANVAS_GRID_GAP
  const originX = bounds ? bounds.x + bounds.width + CANVAS_GRID_GAP * 2 : 40
  const originY = bounds ? bounds.y : 40
  let next = document
  missing.forEach((spec, index) => {
    const col = index % columns
    const row = Math.floor(index / columns)
    next = addCanvasNodeAt(next, spec.type, {
      x: originX + col * columnWidth,
      y: originY + row * rowHeight,
    }).document
  })
  return { document: next, added: missing.length }
}

export { CANVAS_NODE_SPECS }
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
