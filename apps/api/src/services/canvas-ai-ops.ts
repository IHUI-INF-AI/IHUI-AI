// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 无限画布 AI 操作执行器(服务端单一真相源)。
 *
 * 所有动作都复用 `@ihui/shared/canvas` 的文档、排版、端口校验函数,与 Web / RN
 * 人工操作保持同一套规则;AI 工具与浏览器只负责传动作和持久化,不另写第二套画布逻辑。
 */

import {
  CANVAS_MAX_NODES,
  CANVAS_NODE_SPECS,
  addCanvasEdge,
  addCanvasNode,
  alignCanvasNodes,
  appendMissingAiPanelNodes,
  autoLayoutCanvasNodes,
  canvasCapabilityNodeSeed,
  canvasInputPortsOf,
  canvasOutputPortsOf,
  createCanvasNode,
  createEmptyCanvasDocument,
  distributeCanvasNodes,
  duplicateCanvasNodes,
  findCanvasNodePlacement,
  getCanvasCapability,
  isCanvasPortConnectionAllowed,
  normalizeCanvasDocument,
  removeCanvasEdge,
  removeCanvasNodes,
  setCanvasNodesLocked,
  setCanvasViewport,
  updateCanvasNode,
  type CanvasAlignMode,
  type CanvasAutoLayoutMode,
  type CanvasDistributeAxis,
  type CanvasDocument,
  type CanvasNode,
} from '@ihui/shared/canvas'
import { asTrimmedString as trimmed } from '@ihui/shared/utils/trim-string'

export class CanvasAiOperationError extends Error {
  readonly code = 'CANVAS_OPERATION_FAILED'

  constructor(message: string) {
    super(message)
    this.name = 'CanvasAiOperationError'
  }
}

interface CanvasAiOperationResult extends Record<string, unknown> {
  index: number
  op: string
}

const KNOWN_NODE_TYPES = new Set(CANVAS_NODE_SPECS.map((spec) => spec.type))
const ALIGN_MODES: readonly CanvasAlignMode[] = [
  'left',
  'center-x',
  'right',
  'top',
  'middle-y',
  'bottom',
]
const LAYOUT_MODES: readonly CanvasAutoLayoutMode[] = ['grid', 'row', 'column']
const DISTRIBUTE_AXES: readonly CanvasDistributeAxis[] = ['horizontal', 'vertical']

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null
}

function finiteNumber(value: unknown): number | undefined {
  if (typeof value === 'number' && Number.isFinite(value)) return value
  if (typeof value === 'string' && value.trim()) {
    const parsed = Number(value)
    if (Number.isFinite(parsed)) return parsed
  }
  return undefined
}

function stringList(value: unknown): string[] {
  if (!Array.isArray(value)) return []
  return value
    .map((item) => (typeof item === 'string' ? item.trim() : ''))
    .filter((item): item is string => Boolean(item))
}

function nodeIdsFrom(op: Record<string, unknown>, required = true): string[] {
  const ids = [...stringList(op.nodeIds), ...stringList([op.nodeId])]
  const unique = [...new Set(ids)]
  if (required && unique.length === 0) {
    throw new CanvasAiOperationError('缺少 nodeId 或 nodeIds')
  }
  return unique
}

function nodeExists(document: CanvasDocument, nodeId: string): CanvasNode {
  const node = document.nodes.find((item) => item.id === nodeId)
  if (!node) {
    const available = document.nodes
      .slice(0, 24)
      .map((item) => `${item.id}(${item.type})`)
      .join('、')
    throw new CanvasAiOperationError(
      `节点不存在: ${nodeId}${available ? `；可用节点: ${available}` : '；当前画布没有节点'}`,
    )
  }
  return node
}

function summarizeNode(node: CanvasNode): Record<string, unknown> {
  return {
    id: node.id,
    type: node.type,
    title: node.title,
    x: node.x,
    y: node.y,
    width: node.width,
    height: node.height,
    locked: Boolean(node.locked),
    ...(node.data && Object.keys(node.data).length > 0 ? { data: node.data } : {}),
  }
}

function resolvePort(
  ports: readonly { id: string }[],
  requested: unknown,
  fallbackId: string,
): string {
  const explicit = trimmed(requested)
  if (explicit) return explicit
  if (ports.length === 1) return ports[0]!.id
  return ports.find((port) => port.id === fallbackId)?.id ?? fallbackId
}

function addNode(
  document: CanvasDocument,
  op: Record<string, unknown>,
): {
  document: CanvasDocument
  result: Record<string, unknown>
} {
  const capabilityId = trimmed(op.capabilityId) || trimmed(op.capability)
  const capability = capabilityId ? getCanvasCapability(capabilityId) : undefined
  if (capabilityId && !capability) {
    throw new CanvasAiOperationError(
      `未知能力: ${capabilityId}；请先调用 action=capabilities 搜索功能界面/样式/功能动作`,
    )
  }
  const seed = capability ? canvasCapabilityNodeSeed(capability) : undefined
  const type = trimmed(op.type) || seed?.type || ''
  if (!type) {
    throw new CanvasAiOperationError(
      '缺少节点 type 或 capability；可用类型见 action=catalog，可用能力见 action=capabilities',
    )
  }
  if (!KNOWN_NODE_TYPES.has(type)) {
    throw new CanvasAiOperationError(`未知节点类型: ${type}；请先调用 action=catalog 查看可用类型`)
  }
  if (document.nodes.length >= CANVAS_MAX_NODES) {
    throw new CanvasAiOperationError(`节点数量已达上限(${CANVAS_MAX_NODES})`)
  }
  const spec = CANVAS_NODE_SPECS.find((item) => item.type === type)!
  const width = finiteNumber(op.width) ?? spec.defaultWidth
  const height = finiteNumber(op.height) ?? spec.defaultHeight
  const offset = (document.nodes.length % 8) * 20
  const desired = {
    x: finiteNumber(op.x) ?? document.viewport.x + 80 + offset,
    y: finiteNumber(op.y) ?? document.viewport.y + 80 + offset,
    width,
    height,
  }
  const placement =
    finiteNumber(op.x) !== undefined && finiteNumber(op.y) !== undefined
      ? { x: finiteNumber(op.x)!, y: finiteNumber(op.y)! }
      : findCanvasNodePlacement(document.nodes, desired, 24)
  const data = { ...(seed?.data ?? {}), ...(asRecord(op.data) ?? {}) }
  const node = createCanvasNode(type, placement, {
    title: trimmed(op.title) || seed?.title || spec.label,
    width,
    height,
    data,
    ...(op.locked === true ? { locked: true } : {}),
    ...(typeof op.accent === 'string' ? { accent: op.accent as CanvasNode['accent'] } : {}),
  })
  const next = addCanvasNode(document, node)
  const placed = next.nodes.find((item) => item.id === node.id) ?? node
  return {
    document: next,
    result: {
      nodeId: placed.id,
      ...(capability ? { capabilityId: capability.id } : {}),
      node: summarizeNode(placed),
    },
  }
}

function updateNode(
  document: CanvasDocument,
  op: Record<string, unknown>,
): {
  document: CanvasDocument
  result: Record<string, unknown>
} {
  const nodeId = trimmed(op.nodeId)
  if (!nodeId) throw new CanvasAiOperationError('缺少 nodeId')
  nodeExists(document, nodeId)
  const patch: Partial<
    Pick<CanvasNode, 'title' | 'x' | 'y' | 'width' | 'height' | 'z' | 'data' | 'locked' | 'accent'>
  > = {}
  if (op.title !== undefined) patch.title = String(op.title).slice(0, 200)
  const x = finiteNumber(op.x)
  const y = finiteNumber(op.y)
  const width = finiteNumber(op.width)
  const height = finiteNumber(op.height)
  if (x !== undefined) patch.x = x
  if (y !== undefined) patch.y = y
  if (width !== undefined) patch.width = width
  if (height !== undefined) patch.height = height
  if (typeof op.locked === 'boolean') patch.locked = op.locked
  if (typeof op.accent === 'string' || op.accent === null) {
    patch.accent = op.accent as CanvasNode['accent']
  }
  const data = asRecord(op.data) ?? asRecord(op.dataPatch)
  if (data) patch.data = data
  const topZ = document.nodes.reduce((max, item) => Math.max(max, item.z), 0)
  const bottomZ = document.nodes.reduce((min, item) => Math.min(min, item.z), 0)
  if (op.bringToFront === true) patch.z = topZ + 1
  if (op.sendToBack === true) patch.z = bottomZ - 1
  if (Object.keys(patch).length === 0) {
    throw new CanvasAiOperationError('update_node 未提供任何要修改的字段')
  }
  const next = updateCanvasNode(document, nodeId, patch)
  const updated = next.nodes.find((item) => item.id === nodeId)!
  return { document: next, result: { nodeId, node: summarizeNode(updated) } }
}

function deleteNodes(
  document: CanvasDocument,
  op: Record<string, unknown>,
): {
  document: CanvasDocument
  result: Record<string, unknown>
} {
  const ids = nodeIdsFrom(op)
  const existing = new Set(document.nodes.map((node) => node.id))
  const removedIds = ids.filter((id) => existing.has(id))
  if (removedIds.length === 0) {
    throw new CanvasAiOperationError(`要删除的节点都不存在: ${ids.join(', ')}`)
  }
  const beforeEdges = document.edges.length
  const next = removeCanvasNodes(document, removedIds)
  return {
    document: next,
    result: {
      removedNodeIds: removedIds,
      removedCount: removedIds.length,
      removedEdgeCount: beforeEdges - next.edges.length,
    },
  }
}

function connect(
  document: CanvasDocument,
  op: Record<string, unknown>,
): {
  document: CanvasDocument
  result: Record<string, unknown>
} {
  const source = trimmed(op.sourceId) || trimmed(op.source)
  const target = trimmed(op.targetId) || trimmed(op.target)
  if (!source || !target) throw new CanvasAiOperationError('缺少 sourceId 或 targetId')
  if (source === target) throw new CanvasAiOperationError('不能把节点连接到自身')
  const sourceNode = nodeExists(document, source)
  const targetNode = nodeExists(document, target)
  const outputs = canvasOutputPortsOf(sourceNode.type)
  const inputs = canvasInputPortsOf(targetNode.type)
  const sourcePort = resolvePort(outputs, op.sourcePort, 'out')
  const targetPort = resolvePort(inputs, op.targetPort, 'in')
  if (!isCanvasPortConnectionAllowed(sourceNode.type, sourcePort, targetNode.type, targetPort)) {
    const outText = outputs.map((port) => `${port.id}:${port.dataType}`).join(', ') || '无'
    const inText = inputs.map((port) => `${port.id}:${port.dataType}`).join(', ') || '无'
    throw new CanvasAiOperationError(
      `端口类型不匹配: ${sourceNode.type}.${sourcePort} 不能连接到 ${targetNode.type}.${targetPort}；` +
        `${sourceNode.type} 输出端口[${outText}]，${targetNode.type} 输入端口[${inText}]`,
    )
  }
  const duplicated = document.edges.some(
    (edge) =>
      edge.source === source &&
      edge.target === target &&
      (edge.sourcePort ?? 'out') === sourcePort &&
      (edge.targetPort ?? 'in') === targetPort,
  )
  if (duplicated) {
    throw new CanvasAiOperationError(
      `这两个端口之间已经存在连线: ${source}.${sourcePort} → ${target}.${targetPort}`,
    )
  }
  const added = addCanvasEdge(document, source, target, { sourcePort, targetPort })
  if (!added.edge) {
    throw new CanvasAiOperationError('创建连线失败(可能已达连线数量上限)')
  }
  return {
    document: added.document,
    result: {
      edgeId: added.edge.id,
      sourceId: source,
      targetId: target,
      sourcePort,
      targetPort,
    },
  }
}

function disconnect(
  document: CanvasDocument,
  op: Record<string, unknown>,
): {
  document: CanvasDocument
  result: Record<string, unknown>
} {
  const edgeId = trimmed(op.edgeId)
  if (edgeId) {
    if (!document.edges.some((edge) => edge.id === edgeId)) {
      throw new CanvasAiOperationError(`连线不存在: ${edgeId}`)
    }
    return {
      document: removeCanvasEdge(document, edgeId),
      result: { removedEdgeIds: [edgeId], removedCount: 1 },
    }
  }
  const source = trimmed(op.sourceId) || trimmed(op.source)
  const target = trimmed(op.targetId) || trimmed(op.target)
  if (!source || !target) {
    throw new CanvasAiOperationError('缺少 edgeId，或同时提供 sourceId 与 targetId')
  }
  const sourcePort = trimmed(op.sourcePort)
  const targetPort = trimmed(op.targetPort)
  const matched = document.edges.filter(
    (edge) =>
      edge.source === source &&
      edge.target === target &&
      (!sourcePort || edge.sourcePort === sourcePort) &&
      (!targetPort || edge.targetPort === targetPort),
  )
  if (matched.length === 0) {
    throw new CanvasAiOperationError(`未找到 ${source} → ${target} 的连线`)
  }
  let next = document
  for (const edge of matched) next = removeCanvasEdge(next, edge.id)
  return {
    document: next,
    result: { removedEdgeIds: matched.map((edge) => edge.id), removedCount: matched.length },
  }
}

export function applyCanvasAiOperations(
  input: CanvasDocument,
  rawOperations: readonly unknown[],
): { document: CanvasDocument; results: CanvasAiOperationResult[] } {
  if (!Array.isArray(rawOperations) || rawOperations.length === 0) {
    throw new CanvasAiOperationError('operations 必须是非空数组')
  }
  let document = normalizeCanvasDocument(input)
  const results: CanvasAiOperationResult[] = []
  rawOperations.forEach((raw, index) => {
    const op = asRecord(raw)
    const kind = trimmed(op?.op)
    if (!op || !kind) {
      throw new CanvasAiOperationError(`第 ${index + 1} 个操作缺少 op 名称`)
    }
    try {
      let result: Record<string, unknown>
      switch (kind) {
        case 'add_node':
          ;({ document, result } = addNode(document, op))
          break
        case 'update_node':
        case 'set_node_data':
          ;({ document, result } = updateNode(document, op))
          break
        case 'delete_node':
          ;({ document, result } = deleteNodes(document, op))
          break
        case 'duplicate_node': {
          const ids = nodeIdsFrom(op)
          const duplicated = duplicateCanvasNodes(document, ids, finiteNumber(op.offset) ?? 36)
          if (duplicated.nodes.length === 0) {
            throw new CanvasAiOperationError(`要复制的节点都不存在: ${ids.join(', ')}`)
          }
          document = duplicated.document
          result = {
            nodeIds: duplicated.nodes.map((node) => node.id),
            nodes: duplicated.nodes.map(summarizeNode),
          }
          break
        }
        case 'connect':
          ;({ document, result } = connect(document, op))
          break
        case 'disconnect':
          ;({ document, result } = disconnect(document, op))
          break
        case 'auto_layout': {
          const modeRaw = trimmed(op.mode) || 'grid'
          if (!LAYOUT_MODES.includes(modeRaw as CanvasAutoLayoutMode)) {
            throw new CanvasAiOperationError(`不支持的排版模式: ${modeRaw}(可用 grid/row/column)`)
          }
          const ids = stringList(op.nodeIds)
          const gap = finiteNumber(op.gap)
          const columns = finiteNumber(op.columns)
          const previous = document
          const next = autoLayoutCanvasNodes(
            document,
            ids.length > 0 ? ids : undefined,
            modeRaw as CanvasAutoLayoutMode,
            {
              ...(gap !== undefined ? { gap } : {}),
              ...(columns !== undefined ? { columns } : {}),
            },
          )
          document = next
          result = { mode: modeRaw, changed: next !== previous }
          break
        }
        case 'align': {
          const mode = trimmed(op.mode)
          if (!ALIGN_MODES.includes(mode as CanvasAlignMode)) {
            throw new CanvasAiOperationError(
              `不支持的对齐模式: ${mode}(可用 left/center-x/right/top/middle-y/bottom)`,
            )
          }
          const ids = nodeIdsFrom(op, false)
          document = alignCanvasNodes(
            document,
            ids.length > 0 ? ids : document.nodes.map((node) => node.id),
            mode as CanvasAlignMode,
          )
          result = { mode }
          break
        }
        case 'distribute': {
          const axis = (trimmed(op.axis) || 'horizontal') as CanvasDistributeAxis
          if (!DISTRIBUTE_AXES.includes(axis)) {
            throw new CanvasAiOperationError(`不支持的分布方向: ${axis}(可用 horizontal/vertical)`)
          }
          const ids = nodeIdsFrom(op, false)
          document = distributeCanvasNodes(
            document,
            ids.length > 0 ? ids : document.nodes.map((node) => node.id),
            axis,
          )
          result = { axis }
          break
        }
        case 'set_locked': {
          const ids = nodeIdsFrom(op)
          if (typeof op.locked !== 'boolean') {
            throw new CanvasAiOperationError('set_locked 需要布尔字段 locked')
          }
          document = setCanvasNodesLocked(document, ids, op.locked)
          result = { nodeIds: ids, locked: op.locked }
          break
        }
        case 'import_ai_panels': {
          const imported = appendMissingAiPanelNodes(document)
          document = imported.document
          result = { added: imported.added }
          break
        }
        case 'set_title': {
          const title = trimmed(op.title)
          if (!title) throw new CanvasAiOperationError('set_title 缺少标题')
          document = { ...document, title: title.slice(0, 200) }
          result = { title: document.title }
          break
        }
        case 'set_viewport': {
          const current = document.viewport
          const x = finiteNumber(op.x)
          const y = finiteNumber(op.y)
          const zoom = finiteNumber(op.zoom)
          if (x === undefined && y === undefined && zoom === undefined) {
            throw new CanvasAiOperationError('set_viewport 至少需要 x、y 或 zoom 之一')
          }
          document = setCanvasViewport(document, {
            x: x ?? current.x,
            y: y ?? current.y,
            zoom: zoom ?? current.zoom,
          })
          result = { viewport: document.viewport }
          break
        }
        case 'clear_canvas': {
          const removedNodes = document.nodes.length
          const removedEdges = document.edges.length
          const cleared = createEmptyCanvasDocument(document.title)
          document = { ...cleared, title: document.title, viewport: document.viewport }
          result = { removedNodes, removedEdges }
          break
        }
        default:
          throw new CanvasAiOperationError(`未知操作: ${kind}`)
      }
      results.push({ index, op: kind, ...result })
    } catch (error) {
      if (error instanceof CanvasAiOperationError) {
        throw new CanvasAiOperationError(`第 ${index + 1} 个操作(${kind})失败: ${error.message}`)
      }
      throw new CanvasAiOperationError(
        `第 ${index + 1} 个操作(${kind})失败: ${error instanceof Error ? error.message : String(error)}`,
      )
    }
  })
  return { document, results }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
