// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 无限画布 AI 操作与功能调用节点执行器(跨端单一真相源)。
 *
 * 所有动作都复用本包的文档、排版、端口校验函数,与 Web / RN
 * 人工操作保持同一套规则;AI 工具、API 与浏览器/移动端只负责传动作和持久化,
 * 不另写第二套画布逻辑。
 */

import {
  CANVAS_FUNCTION_ACTIONS,
  isCanvasNodeActionId,
  type CanvasAiActionId,
  type CanvasNodeActionId,
} from './actions'
import {
  CanvasUpstreamTemplateError,
  canvasUpstreamInputsOf,
  resolveCanvasNodeTemplates,
} from './upstream'
import {
  canvasCapabilityCounts,
  canvasCapabilityNodeSeed,
  canvasSurfaceContextOf,
  getCanvasCapability,
  searchCanvasCapabilities,
  type CanvasCapabilityKind,
  type CanvasSurfaceContext,
} from './capabilities'
import {
  CANVAS_ACTION_NODE_TYPE,
  CANVAS_MAX_NODES,
  CANVAS_SITE_CAPABILITY_NODE_TYPE,
  CANVAS_STYLE_NODE_TYPE,
  CANVAS_SURFACE_NODE_TYPE,
} from './constants'
import { canvasStyleContextOf, type CanvasStyleContext } from './style-presets'
import {
  canvasSiteCapabilityInvocationOf,
  invokeCanvasSiteCapability,
  type CanvasCapabilityToolInvoker,
  type CanvasSiteCapabilityContext,
  type CanvasSiteCapabilityExecution,
  type CanvasSiteCapabilityInvocation,
} from './site-capability'
import {
  canvasContentContextOf,
  canvasContentEmptyMessageOf,
  canvasContentKindLabelOf,
  canvasContentRunSummaryOf,
  isCanvasContentNodeType,
  type CanvasContentContext,
} from './content-node'
import {
  canvasNodeContextEmptyMessageOf,
  canvasNodeContextOf,
  canvasNodeContextRunSummaryOf,
  isCanvasNodeContextType,
  type CanvasNodeContext,
} from './node-context'
import {
  addCanvasEdge,
  addCanvasNode,
  appendMissingAiPanelNodes,
  createCanvasNode,
  createEmptyCanvasDocument,
  normalizeCanvasDocument,
  removeCanvasEdge,
  removeCanvasNodes,
  setCanvasViewport,
  updateCanvasNode,
} from './document'
import {
  alignCanvasNodes,
  autoLayoutCanvasNodes,
  distributeCanvasNodes,
  duplicateCanvasNodes,
  findCanvasNodePlacement,
  setCanvasNodesLocked,
  type CanvasAlignMode,
  type CanvasAutoLayoutMode,
  type CanvasDistributeAxis,
} from './arrange'
import {
  CANVAS_NODE_SPECS,
  canvasInputPortsOf,
  canvasOutputPortsOf,
  isAiPanelNodeType,
  isCanvasPortConnectionAllowed,
} from './registry'
import { asTrimmedString as trimmed } from '../utils/trim-string'
import type { CanvasDocument, CanvasNode } from './types'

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

interface CanvasAiApplyOptions {
  /** 当前嵌套调用深度(防止 run_node 递归自调用) */
  runDepth?: number
  /** 正在运行的 action:invoke 节点链,用于阻断循环调用 */
  runningNodeIds?: readonly string[]
  /** 允许的最大嵌套深度,默认 4 */
  maxRunDepth?: number
}

/** 功能调用节点一次运行的结果(Web / RN / AI 共用同一份口径) */
export interface CanvasActionNodeRunOutcome {
  ok: boolean
  nodeId: string
  action: string
  status: 'success' | 'error'
  summary: string
  output?: unknown
  error?: string
  document: CanvasDocument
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

function parseCanvasActionNodeArgs(node: CanvasNode): Record<string, unknown> {
  const raw = node.data?.args
  if (raw === undefined || raw === null) return {}
  if (typeof raw === 'string') {
    const text = raw.trim()
    if (!text) return {}
    let parsed: unknown
    try {
      parsed = JSON.parse(text)
    } catch {
      throw new CanvasAiOperationError(
        '调用参数不是合法的 JSON，请填写 JSON 对象，例如 {"query":"课表"}',
      )
    }
    const record = asRecord(parsed)
    if (!record) throw new CanvasAiOperationError('调用参数必须是 JSON 对象，例如 {"query":"课表"}')
    return record
  }
  const record = asRecord(raw)
  if (!record) throw new CanvasAiOperationError('调用参数必须是 JSON 对象')
  return record
}

function capabilityKindOfArg(value: unknown): CanvasCapabilityKind | undefined {
  const kind = trimmed(value)
  if (!kind || kind === 'all') return undefined
  if (['screen', 'site', 'panel', 'style', 'action', 'node'].includes(kind)) {
    return kind as CanvasCapabilityKind
  }
  throw new CanvasAiOperationError(
    `不支持的能力类别: ${kind}(可用 screen/site/panel/style/action/node)`,
  )
}

function safePropagationOutput(value: unknown): unknown {
  if (value === undefined) return null
  try {
    const json = JSON.stringify(value)
    if (!json) return null
    if (json.length <= 6000) return value
    return { truncated: true, preview: json.slice(0, 6000), originalLength: json.length }
  } catch {
    return null
  }
}

/**
 * 把上游节点的结果推给所有直接下游节点(内容/能力/工作节点/面板节点共用这一份口径)。
 * 下游 data.upstreamOutput 保存最近一路(供 {{upstream.xxx}} 模板与上游输入卡片消费),
 * data.upstreamInputs[目标端口] 按入口端口分槽保存多路上游(供 {{inputs.<端口>.output.xxx}} 消费,互不覆盖)。
 */
function pushCanvasUpstreamOutput(
  document: CanvasDocument,
  nodeId: string,
  payload: { action: string; ok: boolean; summary: string; output: unknown; at: string },
): CanvasDocument {
  const sourceNode = document.nodes.find((item) => item.id === nodeId)
  if (!sourceNode) return document
  const outgoing = document.edges.filter((edge) => edge.source === nodeId && edge.target !== nodeId)
  if (outgoing.length === 0) return document
  const record = {
    fromNodeId: nodeId,
    fromTitle: sourceNode.title,
    action: payload.action,
    ok: payload.ok,
    summary: payload.summary,
    output: payload.ok ? payload.output : null,
    at: payload.at,
  }
  let nextDoc = document
  for (const edge of outgoing) {
    const targetNode = nextDoc.nodes.find((item) => item.id === edge.target)
    if (!targetNode) continue
    const targetPort = (edge.targetPort ?? 'in').trim() || 'in'
    const previousInputs = canvasUpstreamInputsOf(targetNode)
    nextDoc = updateCanvasNode(nextDoc, edge.target, {
      data: {
        upstreamOutput: record,
        upstreamInputs: { ...previousInputs, [targetPort]: record },
      },
    })
  }
  return nextDoc
}

interface CanvasActionNodeExecution {
  document: CanvasDocument
  output: unknown
  summary: string
}

function executeCanvasActionNodeBody(
  document: CanvasDocument,
  action: CanvasNodeActionId,
  args: Record<string, unknown>,
  options: CanvasAiApplyOptions,
): CanvasActionNodeExecution {
  if (action === 'capabilities') {
    const query = trimmed(args.query)
    const kind = capabilityKindOfArg(args.kind)
    const rawLimit = finiteNumber(args.limit) ?? 20
    const limit = Math.min(50, Math.max(1, Math.floor(rawLimit)))
    const capabilities = searchCanvasCapabilities(query, {
      ...(kind ? { kind } : {}),
      limit,
    })
    const output = {
      action,
      query,
      kind: kind ?? 'all',
      total: capabilities.length,
      capabilities: capabilities.map((capability) => ({
        id: capability.id,
        kind: capability.kind,
        label: capability.label,
        group: capability.group,
        description: capability.description,
        nodeType: capability.nodeType,
        ref: capability.ref,
      })),
    }
    return {
      document,
      output,
      summary: `能力检索完成：找到 ${capabilities.length} 项${query ? `（${query}）` : ''}`,
    }
  }
  if (action === 'catalog') {
    const types = CANVAS_NODE_SPECS.map((spec) => ({
      type: spec.type,
      label: spec.label,
      category: spec.category,
      group: spec.group,
      description: spec.description,
    }))
    const output = {
      action,
      byKind: canvasCapabilityCounts(),
      total: types.length,
      types,
    }
    return { document, output, summary: `节点类型目录共 ${types.length} 种` }
  }
  if (action === 'get') {
    const output = {
      action,
      title: document.title,
      nodeCount: document.nodes.length,
      edgeCount: document.edges.length,
      viewport: document.viewport,
      nodes: document.nodes.slice(0, 60).map((item) => ({
        id: item.id,
        type: item.type,
        title: item.title,
        x: item.x,
        y: item.y,
      })),
    }
    return {
      document,
      output,
      summary: `画布「${document.title}」：${document.nodes.length} 个节点、${document.edges.length} 条连线`,
    }
  }
  if (action === 'apply') {
    const operations = args.operations
    if (!Array.isArray(operations) || operations.length === 0) {
      throw new CanvasAiOperationError(
        '批量画布操作需要 args.operations 非空数组，例如 {"operations":[{"op":"add_node","capability":"style:compact"}]}',
      )
    }
    const applied = applyCanvasAiOperations(document, operations, {
      ...options,
      runDepth: (options.runDepth ?? 0) + 1,
    })
    const output = { action, applied: applied.results.length, results: applied.results }
    return {
      document: applied.document,
      output,
      summary: `已执行 ${applied.results.length} 个画布操作`,
    }
  }
  if (action === 'rename') {
    const title = trimmed(args.title)
    if (!title) throw new CanvasAiOperationError('重命名画布需要在 args.title 提供新标题')
    const nextTitle = title.slice(0, 200)
    const output = { action, title: nextTitle }
    return {
      document: { ...document, title: nextTitle },
      output,
      summary: `画布已重命名为「${nextTitle}」`,
    }
  }
  throw new CanvasAiOperationError(`未知功能动作: ${String(action)}`)
}

/**
 * 运行画布里的「功能调用」节点(action:invoke)。
 *
 * 这是 Web / RN 运行按钮与 AI `run_node` 共用的唯一执行入口:
 *  - 同步执行能力检索、节点目录、读取画布、批量画布操作、重命名等画布内可完成动作;
 *  - 结果写回节点 data(runStatus/runSummary/runOutput/runError/lastRunAt);
 *  - 若节点有下游连线,把结果作为 upstreamOutput 推给下游节点。
 * 动作参数非法等业务失败会落成节点失败状态而不是抛错;节点不存在/类型不对/循环调用才抛错。
 */
export function runCanvasActionNode(
  input: CanvasDocument,
  nodeId: string,
  options: CanvasAiApplyOptions = {},
): CanvasActionNodeRunOutcome {
  const document = normalizeCanvasDocument(input)
  const node = document.nodes.find((item) => item.id === nodeId)
  if (!node) throw new CanvasAiOperationError(`节点不存在: ${nodeId}`)
  if (node.type !== CANVAS_ACTION_NODE_TYPE) {
    throw new CanvasAiOperationError(
      `节点 ${nodeId} 不是功能调用节点(${CANVAS_ACTION_NODE_TYPE})，当前类型: ${node.type}`,
    )
  }
  const running = options.runningNodeIds ?? []
  if (running.includes(nodeId)) {
    throw new CanvasAiOperationError(`检测到功能调用节点循环调用: ${nodeId}`)
  }
  const depth = options.runDepth ?? 0
  const maxDepth = options.maxRunDepth ?? 4
  if (depth > maxDepth) {
    throw new CanvasAiOperationError(`功能调用嵌套层级超过上限(${maxDepth})`)
  }
  const actionRaw = trimmed(node.data?.action)
  const startedAt = new Date().toISOString()
  let ok = false
  let summary = ''
  let output: unknown
  let errorMessage = ''
  let nextDoc = document
  try {
    if (!CANVAS_FUNCTION_ACTIONS.some((item) => item.id === actionRaw)) {
      throw new CanvasAiOperationError(
        `未知功能动作: ${actionRaw || '(空)'}；请从功能动作下拉项中选择`,
      )
    }
    const action = actionRaw as CanvasAiActionId
    if (!isCanvasNodeActionId(action)) {
      const meta = CANVAS_FUNCTION_ACTIONS.find((item) => item.id === action)
      throw new CanvasAiOperationError(
        `动作「${meta?.label ?? action}」会操作画布列表或历史，不能在单张画布内的功能调用节点里执行；请在 AI 对话或 API 中调用 action=${action}`,
      )
    }
    const parsedArgs = parseCanvasActionNodeArgs(node)
    let args: Record<string, unknown>
    try {
      args = resolveCanvasNodeTemplates(parsedArgs, node)
    } catch (error) {
      if (error instanceof CanvasUpstreamTemplateError) {
        throw new CanvasAiOperationError(error.message)
      }
      throw error
    }
    const executed = executeCanvasActionNodeBody(nextDoc, action, args, {
      ...options,
      runDepth: depth,
      runningNodeIds: [...running, nodeId],
    })
    nextDoc = executed.document
    if (!nextDoc.nodes.some((item) => item.id === nodeId)) {
      throw new CanvasAiOperationError('执行过程中删除了功能调用节点自身，结果无法写回')
    }
    ok = true
    summary = executed.summary
    output = executed.output
  } catch (error) {
    if (!(error instanceof CanvasAiOperationError)) throw error
    nextDoc = document
    errorMessage = error.message
    summary = `运行失败：${errorMessage}`
  }
  nextDoc = updateCanvasNode(nextDoc, nodeId, {
    data: {
      runStatus: ok ? 'success' : 'error',
      runSummary: summary,
      runOutput: ok ? output : null,
      runError: ok ? '' : errorMessage,
      lastRunAt: startedAt,
    },
  })
  nextDoc = pushCanvasUpstreamOutput(nextDoc, nodeId, {
    action: actionRaw,
    ok,
    summary,
    output: safePropagationOutput(output),
    at: startedAt,
  })
  return {
    ok,
    nodeId,
    action: actionRaw,
    status: ok ? 'success' : 'error',
    summary,
    ...(ok ? { output } : { error: errorMessage }),
    document: nextDoc,
  }
}

/** 功能界面节点一次「输出界面上下文」的结果(Web / RN / AI 共用同一份口径) */
export interface CanvasSurfaceNodeRunOutcome {
  ok: boolean
  nodeId: string
  status: 'success' | 'error'
  summary: string
  context?: CanvasSurfaceContext
  error?: string
  document: CanvasDocument
}

/**
 * 输出画布「功能界面」节点(surface:screen)的界面上下文。
 *
 * 与 runCanvasActionNode 同一套运行口径:把解析后的界面信息(标签/功能路由/打开地址/界面参数)
 * 写回节点 data(runStatus/runSummary/runOutput/runError/lastRunAt),并作为 upstreamOutput 推给下游节点,
 * 下游用 {{upstream.output.path}} / {{upstream.output.label}} / {{upstream.output.params.xxx}} 继续串联。
 * 节点不存在/不是功能界面节点才抛错;路径不可用会落成节点失败状态而不是抛错。
 */
export function runCanvasSurfaceNode(
  input: CanvasDocument,
  nodeId: string,
): CanvasSurfaceNodeRunOutcome {
  const document = normalizeCanvasDocument(input)
  const node = document.nodes.find((item) => item.id === nodeId)
  if (!node) throw new CanvasAiOperationError(`节点不存在: ${nodeId}`)
  if (node.type !== CANVAS_SURFACE_NODE_TYPE) {
    throw new CanvasAiOperationError(
      `节点 ${nodeId} 不是功能界面节点(${CANVAS_SURFACE_NODE_TYPE})，当前类型: ${node.type}`,
    )
  }
  const startedAt = new Date().toISOString()
  const context = canvasSurfaceContextOf(node)
  const ok = Boolean(context)
  const errorMessage = ok ? '' : '界面上下文不可用：请先填写功能路由或安全的站内页面路径(以 / 开头)'
  const summary = context
    ? `界面上下文：${context.label}（${context.path}）`
    : `输出失败：${errorMessage}`
  let nextDoc = updateCanvasNode(document, nodeId, {
    data: {
      runStatus: ok ? 'success' : 'error',
      runSummary: summary,
      runOutput: context ?? null,
      runError: errorMessage,
      lastRunAt: startedAt,
    },
  })
  nextDoc = pushCanvasUpstreamOutput(nextDoc, nodeId, {
    action: 'surface',
    ok,
    summary,
    output: safePropagationOutput(context),
    at: startedAt,
  })
  return {
    ok,
    nodeId,
    status: ok ? 'success' : 'error',
    summary,
    ...(context ? { context } : { error: errorMessage }),
    document: nextDoc,
  }
}

/** 画布样式节点一次「输出样式上下文」的结果(Web / RN / AI 共用同一份口径) */
export interface CanvasStyleNodeRunOutcome {
  ok: boolean
  nodeId: string
  status: 'success' | 'error'
  summary: string
  context?: CanvasStyleContext
  error?: string
  document: CanvasDocument
}

/**
 * 输出画布「画布样式」节点(style:theme)的样式上下文。
 *
 * 与 runCanvasSurfaceNode 同一套运行口径:把当前样式预设(标签/圆角/点阵/是否隐藏小地图)
 * 写回节点 data(runStatus/runSummary/runOutput/runError/lastRunAt),并作为 upstreamOutput 推给下游节点,
 * 下游用 {{upstream.output.preset}} / {{upstream.output.nodeRadius}} 等引用。
 * 预设非法或缺失时与画布容器共用 getCanvasStylePreset 回落默认样式;节点不存在/不是画布样式节点才抛错。
 */
export function runCanvasStyleNode(
  input: CanvasDocument,
  nodeId: string,
): CanvasStyleNodeRunOutcome {
  const document = normalizeCanvasDocument(input)
  const node = document.nodes.find((item) => item.id === nodeId)
  if (!node) throw new CanvasAiOperationError(`节点不存在: ${nodeId}`)
  if (node.type !== CANVAS_STYLE_NODE_TYPE) {
    throw new CanvasAiOperationError(
      `节点 ${nodeId} 不是画布样式节点(${CANVAS_STYLE_NODE_TYPE})，当前类型: ${node.type}`,
    )
  }
  const startedAt = new Date().toISOString()
  const context = canvasStyleContextOf(node)
  const errorMessage = context ? '' : '样式上下文不可用'
  const summary = context
    ? `样式上下文：${context.label}（圆角 ${context.nodeRadius}px · 点阵 ${context.gridGap}px${
        context.hideMiniMap ? ' · 隐藏小地图' : ''
      }）`
    : `输出失败：${errorMessage}`
  let nextDoc = updateCanvasNode(document, nodeId, {
    data: {
      runStatus: context ? 'success' : 'error',
      runSummary: summary,
      runOutput: context ?? null,
      runError: errorMessage,
      lastRunAt: startedAt,
    },
  })
  nextDoc = pushCanvasUpstreamOutput(nextDoc, nodeId, {
    action: 'style',
    ok: Boolean(context),
    summary,
    output: safePropagationOutput(context),
    at: startedAt,
  })
  return {
    ok: Boolean(context),
    nodeId,
    status: context ? 'success' : 'error',
    summary,
    ...(context ? { context } : { error: errorMessage }),
    document: nextDoc,
  }
}

/** 内容节点一次「输出内容上下文」的结果(Web / RN / AI 共用同一份口径) */
export interface CanvasContentNodeRunOutcome {
  ok: boolean
  nodeId: string
  status: 'success' | 'error'
  summary: string
  context?: CanvasContentContext
  error?: string
  document: CanvasDocument
}

/**
 * 输出画布内容节点(文本/脚本/图片/视频/音频/文件)的内容上下文。
 *
 * 与功能界面/画布样式节点同一套运行口径:把节点里已有的文本/素材/文件信息整理成上下文,
 * 写回节点 data(runStatus/runSummary/runOutput/runError/lastRunAt),并作为 upstreamOutput 推给下游节点,
 * 下游用 {{upstream.output.text}} / {{upstream.output.url}} / {{upstream.output.filename}} 等继续串联。
 * 内容为空时落成节点失败状态而不是抛错;节点不存在/不是内容节点才抛错。
 */
export function runCanvasContentNode(
  input: CanvasDocument,
  nodeId: string,
): CanvasContentNodeRunOutcome {
  const document = normalizeCanvasDocument(input)
  const node = document.nodes.find((item) => item.id === nodeId)
  if (!node) throw new CanvasAiOperationError(`节点不存在: ${nodeId}`)
  if (!isCanvasContentNodeType(node.type)) {
    throw new CanvasAiOperationError(
      `节点 ${nodeId} 不是内容节点(文本/脚本/图片/视频/音频/文件)，当前类型: ${node.type}`,
    )
  }
  const startedAt = new Date().toISOString()
  const context = canvasContentContextOf(node)
  const ok = Boolean(context)
  const errorMessage = ok ? '' : canvasContentEmptyMessageOf(node.type)
  const summary = context ? canvasContentRunSummaryOf(context) : `输出失败：${errorMessage}`
  let nextDoc = updateCanvasNode(document, nodeId, {
    data: {
      runStatus: ok ? 'success' : 'error',
      runSummary: summary,
      runOutput: context ?? null,
      runError: errorMessage,
      lastRunAt: startedAt,
    },
  })
  nextDoc = pushCanvasUpstreamOutput(nextDoc, nodeId, {
    action: node.type,
    ok,
    summary,
    output: safePropagationOutput(context),
    at: startedAt,
  })
  return {
    ok,
    nodeId,
    status: ok ? 'success' : 'error',
    summary,
    ...(context ? { context } : { error: errorMessage }),
    document: nextDoc,
  }
}

/** 通用节点(AI 面板/工作节点)一次「输出上下文」的结果(Web / RN / AI 共用同一份口径) */
export interface CanvasNodeContextRunOutcome {
  ok: boolean
  nodeId: string
  action: string
  status: 'success' | 'error'
  summary: string
  context?: CanvasNodeContext
  error?: string
  document: CanvasDocument
}

/**
 * 输出通用节点(控制/上下文/知识/文档/数据/工具/环境/应用/智能体工作节点与 AI 面板节点)的上下文。
 *
 * 与内容/样式/界面节点同一套运行口径:工作节点把配置字段(解析上游模板后)与各入口端口收到的上游
 * 汇总成 CanvasWorkNodeContext;AI 面板节点输出 {kind:'panel',tab,label,...};
 * 结果写回节点 data(runStatus/runSummary/runOutput/runError/lastRunAt)并推给下游节点。
 * 没有配置且没有上游输入时落成节点失败状态而不是抛错;节点不存在/类型不支持才抛错。
 */
export function runCanvasNodeContext(
  input: CanvasDocument,
  nodeId: string,
): CanvasNodeContextRunOutcome {
  const document = normalizeCanvasDocument(input)
  const node = document.nodes.find((item) => item.id === nodeId)
  if (!node) throw new CanvasAiOperationError(`节点不存在: ${nodeId}`)
  if (!isCanvasNodeContextType(node.type)) {
    throw new CanvasAiOperationError(
      `节点 ${nodeId} 不是可输出上下文的通用节点或 AI 面板节点，当前类型: ${node.type}`,
    )
  }
  const startedAt = new Date().toISOString()
  let context: CanvasNodeContext | null = null
  let errorMessage = ''
  try {
    context = canvasNodeContextOf(node, { resolveTemplates: true })
    if (!context) errorMessage = canvasNodeContextEmptyMessageOf(node)
  } catch (error) {
    if (!(error instanceof CanvasUpstreamTemplateError)) throw error
    errorMessage = error.message
  }
  const ok = Boolean(context)
  const summary = context ? canvasNodeContextRunSummaryOf(context) : `输出失败：${errorMessage}`
  let nextDoc = updateCanvasNode(document, nodeId, {
    data: {
      runStatus: ok ? 'success' : 'error',
      runSummary: summary,
      runOutput: context ?? null,
      runError: ok ? '' : errorMessage,
      lastRunAt: startedAt,
    },
  })
  nextDoc = pushCanvasUpstreamOutput(nextDoc, nodeId, {
    action: node.type,
    ok,
    summary,
    output: safePropagationOutput(context),
    at: startedAt,
  })
  return {
    ok,
    nodeId,
    action: node.type,
    status: ok ? 'success' : 'error',
    summary,
    ...(context ? { context } : { error: errorMessage }),
    document: nextDoc,
  }
}

/** 全站能力节点发起真实工具调用前的参数准备结果 */
export interface CanvasSiteCapabilityInvocationPlan {
  ok: boolean
  nodeId: string
  capabilityId: string
  title: string
  tool: string
  args: Record<string, unknown>
  invocation: CanvasSiteCapabilityInvocation | null
  reason: string
}

/** 全站能力节点一次运行的结果(真实调用成功/失败,或未就绪时回退输出能力上下文) */
export interface CanvasSiteCapabilityRunOutcome extends CanvasNodeContextRunOutcome {
  execution?: CanvasSiteCapabilityExecution
  capability?: CanvasSiteCapabilityContext
}

/**
 * 解析全站能力节点的已解析参数并判断是否可以真实调用工具。
 * 参数缺失/非法/仅界面能力/模板无法解析时返回 ok=false 与中文原因,不抛业务错,由调用方决定回退输出上下文。
 */
export function prepareCanvasSiteCapabilityInvocation(
  input: CanvasDocument,
  nodeId: string,
): CanvasSiteCapabilityInvocationPlan {
  const document = normalizeCanvasDocument(input)
  const node = document.nodes.find((item) => item.id === nodeId)
  if (!node) throw new CanvasAiOperationError(`节点不存在: ${nodeId}`)
  if (node.type !== CANVAS_SITE_CAPABILITY_NODE_TYPE) {
    throw new CanvasAiOperationError(
      `节点 ${nodeId} 不是全站能力节点(${CANVAS_SITE_CAPABILITY_NODE_TYPE})，当前类型: ${node.type}`,
    )
  }
  const capabilityId = trimmed(node.data?.capability)
  let context: CanvasNodeContext | null = null
  let templateError = ''
  try {
    context = canvasNodeContextOf(node, { resolveTemplates: true })
  } catch (error) {
    if (!(error instanceof CanvasUpstreamTemplateError)) throw error
    templateError = error.message
  }
  const site = context?.kind === 'node' ? context.siteCapability : undefined
  const invocation = site?.invocation ?? null
  const title = site?.title ?? capabilityId ?? node.title?.trim() ?? ''
  if (!site || !invocation) {
    return {
      ok: false,
      nodeId,
      capabilityId,
      title,
      tool: '',
      args: {},
      invocation: null,
      reason: templateError || '未登记的全站能力',
    }
  }
  if (!invocation.callable || invocation.state !== 'ready' || !invocation.tool) {
    return {
      ok: false,
      nodeId,
      capabilityId,
      title,
      tool: '',
      args: {},
      invocation,
      reason: invocation.reason || '当前能力没有可调用的 Agent 工具',
    }
  }
  const args = asRecord(site.args) ?? asRecord(invocation.args) ?? {}
  return {
    ok: true,
    nodeId,
    capabilityId,
    title,
    tool: invocation.tool,
    args,
    invocation,
    reason: '',
  }
}

/**
 * 把一次全站能力工具调用的执行结果写回节点:保存 capabilityExecution、重新计算含 execution 的能力上下文、
 * 更新运行摘要/状态/错误,并把结果作为 upstreamOutput 推给下游节点。
 */
export function recordCanvasSiteCapabilityExecution(
  input: CanvasDocument,
  nodeId: string,
  execution: CanvasSiteCapabilityExecution,
): CanvasSiteCapabilityRunOutcome {
  const document = normalizeCanvasDocument(input)
  const node = document.nodes.find((item) => item.id === nodeId)
  if (!node) throw new CanvasAiOperationError(`节点不存在: ${nodeId}`)
  if (node.type !== CANVAS_SITE_CAPABILITY_NODE_TYPE) {
    throw new CanvasAiOperationError(
      `节点 ${nodeId} 不是全站能力节点(${CANVAS_SITE_CAPABILITY_NODE_TYPE})，当前类型: ${node.type}`,
    )
  }
  let nextDoc = updateCanvasNode(document, nodeId, {
    data: { capabilityExecution: execution },
  })
  const updated = nextDoc.nodes.find((item) => item.id === nodeId)
  let context: CanvasNodeContext | null = null
  let contextError = ''
  try {
    context = updated ? canvasNodeContextOf(updated, { resolveTemplates: true }) : null
    if (!context && updated) contextError = canvasNodeContextEmptyMessageOf(updated)
  } catch (error) {
    if (!(error instanceof CanvasUpstreamTemplateError)) throw error
    contextError = error.message
  }
  const ok = Boolean(context) && execution.ok
  const errorMessage = !context
    ? contextError || '能力上下文不可用'
    : execution.ok
      ? ''
      : execution.error || '能力调用失败'
  const summary = context ? canvasNodeContextRunSummaryOf(context) : `输出失败：${errorMessage}`
  const finishedAt = execution.invokedAt || new Date().toISOString()
  nextDoc = updateCanvasNode(nextDoc, nodeId, {
    data: {
      runStatus: ok ? 'success' : 'error',
      runSummary: summary,
      runOutput: context ?? null,
      runError: ok ? '' : errorMessage,
      lastRunAt: finishedAt,
    },
  })
  nextDoc = pushCanvasUpstreamOutput(nextDoc, nodeId, {
    action: node.type,
    ok,
    summary,
    output: safePropagationOutput(context),
    at: finishedAt,
  })
  const capability =
    context?.kind === 'node' && context.siteCapability ? context.siteCapability : undefined
  return {
    ok,
    nodeId,
    action: node.type,
    status: ok ? 'success' : 'error',
    summary,
    execution,
    ...(capability ? { capability } : {}),
    ...(context ? { context } : { error: errorMessage }),
    document: nextDoc,
  }
}

/**
 * 运行全站能力节点:参数就绪时通过调用器真实执行对应 Agent 工具并写回结果;
 * 未就绪(缺参/非法/仅界面/模板错误)时回退输出能力上下文与就绪度,保持旧行为不报错。
 */
export async function runCanvasSiteCapabilityNode(
  input: CanvasDocument,
  nodeId: string,
  invoke: CanvasCapabilityToolInvoker,
  options: { now?: () => string } = {},
): Promise<CanvasSiteCapabilityRunOutcome> {
  const plan = prepareCanvasSiteCapabilityInvocation(input, nodeId)
  if (!plan.ok) return runCanvasNodeContext(input, nodeId)
  const execution = await invokeCanvasSiteCapability(
    { tool: plan.tool, args: plan.args },
    invoke,
    options,
  )
  return recordCanvasSiteCapabilityExecution(input, nodeId, execution)
}

/** 节点运行/输出上下文按钮的统一文案(Web / RN 共用,避免各写一套判断) */
export function canvasNodeRunLabelOf(
  node:
    | (Pick<CanvasNode, 'type'> & Partial<Pick<CanvasNode, 'data'>> & { title?: string })
    | null
    | undefined,
): string {
  if (!node) return '运行节点'
  if (node.type === CANVAS_ACTION_NODE_TYPE) return '运行功能调用'
  if (node.type === CANVAS_SURFACE_NODE_TYPE) return '输出界面上下文'
  if (node.type === CANVAS_STYLE_NODE_TYPE) return '输出样式上下文'
  if (node.type === CANVAS_SITE_CAPABILITY_NODE_TYPE) {
    const data = node.data ?? {}
    const invocation = canvasSiteCapabilityInvocationOf(data.capability, data.args)
    return invocation.callable && invocation.state === 'ready' ? '调用能力' : '输出能力上下文'
  }
  if (isCanvasContentNodeType(node.type)) return `输出${canvasContentKindLabelOf(node.type)}上下文`
  if (isAiPanelNodeType(node.type)) return '输出面板上下文'
  if (isCanvasNodeContextType(node.type)) return '输出节点上下文'
  return '运行节点'
}

/** 可无条件运行的能力节点类型：功能调用 / 功能界面 / 画布样式 */
const CANVAS_RUNNABLE_NODE_TYPES: readonly string[] = [
  CANVAS_ACTION_NODE_TYPE,
  CANVAS_SURFACE_NODE_TYPE,
  CANVAS_STYLE_NODE_TYPE,
]

/**
 * 节点能否被运行：功能调用/功能界面/画布样式三类能力节点，
 * 内容不为空的文本/脚本/图片/视频/音频/文件节点(空内容节点不参与链路，避免全选时误报失败)，
 * 以及通用工作节点与 AI 面板节点(输出节点/面板上下文，参与上下游互通)。
 */
export function isCanvasRunnableNode(
  node:
    | (Pick<CanvasNode, 'type'> & Partial<Pick<CanvasNode, 'data'>> & { title?: string })
    | null
    | undefined,
): boolean {
  if (!node) return false
  if (CANVAS_RUNNABLE_NODE_TYPES.includes(node.type)) return true
  if (isCanvasContentNodeType(node.type)) return Boolean(canvasContentContextOf(node))
  return isCanvasNodeContextType(node.type)
}

/** 链路运行里单个节点的结果（Web / RN / AI 共用同一份口径） */
export interface CanvasNodeChainStepResult {
  nodeId: string
  nodeType: string
  /** 节点对应的动作标识：surface / style / 内容节点类型 / 功能动作 ID / 工作节点或面板节点类型 */
  action: string
  ok: boolean
  status: 'success' | 'error'
  summary: string
  context?: CanvasSurfaceContext | CanvasStyleContext | CanvasContentContext | CanvasNodeContext
  error?: string
}

/** 一键运行节点链路的结果（Web / RN / AI 共用同一份口径） */
export interface CanvasNodeChainRunOutcome {
  ok: boolean
  results: CanvasNodeChainStepResult[]
  document: CanvasDocument
}

/** 计算链路运行的目标节点集合与上游→下游拓扑顺序(同步链路与带全站能力调用的异步链路共用) */
function canvasNodeChainPlanOf(
  input: CanvasDocument,
  seedNodeIds?: readonly string[],
): { initial: CanvasDocument; order: string[] } {
  const initial = normalizeCanvasDocument(input)
  const nodeById = new Map(initial.nodes.map((node) => [node.id, node]))
  const seeds = seedNodeIds?.filter((id) => Boolean(id?.trim())) ?? []
  const targetIds = new Set<string>()
  if (seeds.length === 0) {
    for (const node of initial.nodes) {
      if (isCanvasRunnableNode(node)) targetIds.add(node.id)
    }
  } else {
    const queue: string[] = []
    for (const id of seeds) {
      const seed = nodeById.get(id)
      if (!seed || !isCanvasRunnableNode(seed) || targetIds.has(id)) continue
      targetIds.add(id)
      queue.push(id)
    }
    while (queue.length > 0) {
      const currentId = queue.shift()!
      for (const edge of initial.edges) {
        if (edge.target !== currentId) continue
        const upstream = nodeById.get(edge.source)
        if (!upstream || !isCanvasRunnableNode(upstream) || targetIds.has(upstream.id)) continue
        targetIds.add(upstream.id)
        queue.push(upstream.id)
      }
    }
  }
  if (targetIds.size === 0) {
    throw new CanvasAiOperationError(
      '没有可运行的节点：请选择有内容的文本/脚本/图片/视频/音频/文件节点、工作节点/AI 面板节点，或功能调用(action:invoke)、功能界面(surface:screen)、画布样式(style:theme)节点',
    )
  }
  // 只统计目标集合内部的连线（去重、去自环），按入度做拓扑排序；环里的节点最后按文档顺序补齐
  const indegree = new Map<string, number>()
  const downstream = new Map<string, string[]>()
  for (const node of initial.nodes) {
    if (!targetIds.has(node.id)) continue
    indegree.set(node.id, 0)
    downstream.set(node.id, [])
  }
  const seen = new Set<string>()
  for (const edge of initial.edges) {
    if (!targetIds.has(edge.source) || !targetIds.has(edge.target)) continue
    if (edge.source === edge.target) continue
    const key = `${edge.source}\u0000${edge.target}`
    if (seen.has(key)) continue
    seen.add(key)
    downstream.get(edge.source)!.push(edge.target)
    indegree.set(edge.target, (indegree.get(edge.target) ?? 0) + 1)
  }
  const order: string[] = []
  const pending = initial.nodes.map((node) => node.id).filter((id) => targetIds.has(id))
  let progressed = true
  while (progressed) {
    progressed = false
    for (const id of pending) {
      if (order.includes(id) || (indegree.get(id) ?? 0) > 0) continue
      order.push(id)
      progressed = true
      for (const nextId of downstream.get(id) ?? []) {
        indegree.set(nextId, (indegree.get(nextId) ?? 0) - 1)
      }
    }
  }
  for (const id of pending) {
    if (!order.includes(id)) order.push(id)
  }
  return { initial, order }
}

/**
 * 一键运行画布节点链路（Web 多选整理条、RN 选中操作条与 AI run_nodes 共用同一份实现）。
 *
 * 目标节点 = 种子里的可运行节点（功能调用 / 功能界面 / 画布样式，或内容不为空的文本/脚本/图片/视频/音频/文件节点）及其沿连线向上的可运行上游；
 * 不传种子时取整张画布所有可运行节点。运行顺序按节点间连线拓扑排序（上游先跑、下游后跑），
 * 每跑完一个节点立刻用最新文档继续，保证下游拿到上游刚推送的 upstreamOutput；
 * 环形依赖兜底按文档里的节点顺序各跑一次，同一个节点一次链路里只跑一次。
 * 没有任何可运行节点时抛 CanvasAiOperationError；单个节点失败不中断后续节点，
 * 但 outcome.ok 为 false 且对应结果带 error。
 */
export function runCanvasNodeChain(
  input: CanvasDocument,
  seedNodeIds?: readonly string[],
  options: CanvasAiApplyOptions = {},
): CanvasNodeChainRunOutcome {
  const { initial, order } = canvasNodeChainPlanOf(input, seedNodeIds)
  let document = initial
  const results: CanvasNodeChainStepResult[] = []
  for (const nodeId of order) {
    const step = runCanvasNodeChainStep(document, nodeId, options)
    document = step.document
    results.push(step.result)
  }
  return {
    ok: results.length > 0 && results.every((item) => item.ok),
    results,
    document,
  }
}

/** 同步链路里运行单个节点(全站能力节点在这里只输出上下文,真实调用走异步链路/专用函数) */
function runCanvasNodeChainStep(
  document: CanvasDocument,
  nodeId: string,
  options: CanvasAiApplyOptions,
): { result: CanvasNodeChainStepResult; document: CanvasDocument } {
  const node = document.nodes.find((item) => item.id === nodeId)
  if (!node) {
    const message = `节点不存在或已被上游操作删除: ${nodeId}`
    return {
      document,
      result: {
        nodeId,
        nodeType: '',
        action: '',
        ok: false,
        status: 'error',
        summary: `运行失败：${message}`,
        error: message,
      },
    }
  }
  try {
    if (isCanvasContentNodeType(node.type)) {
      const outcome = runCanvasContentNode(document, nodeId)
      return {
        document: outcome.document,
        result: {
          nodeId: outcome.nodeId,
          nodeType: node.type,
          action: node.type,
          ok: outcome.ok,
          status: outcome.status,
          summary: outcome.summary,
          ...(outcome.context ? { context: outcome.context } : {}),
          ...(outcome.error ? { error: outcome.error } : {}),
        },
      }
    }
    if (node.type === CANVAS_SURFACE_NODE_TYPE) {
      const outcome = runCanvasSurfaceNode(document, nodeId)
      return {
        document: outcome.document,
        result: {
          nodeId: outcome.nodeId,
          nodeType: node.type,
          action: 'surface',
          ok: outcome.ok,
          status: outcome.status,
          summary: outcome.summary,
          ...(outcome.context ? { context: outcome.context } : {}),
          ...(outcome.error ? { error: outcome.error } : {}),
        },
      }
    }
    if (node.type === CANVAS_STYLE_NODE_TYPE) {
      const outcome = runCanvasStyleNode(document, nodeId)
      return {
        document: outcome.document,
        result: {
          nodeId: outcome.nodeId,
          nodeType: node.type,
          action: 'style',
          ok: outcome.ok,
          status: outcome.status,
          summary: outcome.summary,
          ...(outcome.context ? { context: outcome.context } : {}),
          ...(outcome.error ? { error: outcome.error } : {}),
        },
      }
    }
    if (isCanvasNodeContextType(node.type)) {
      const outcome = runCanvasNodeContext(document, nodeId)
      return {
        document: outcome.document,
        result: {
          nodeId: outcome.nodeId,
          nodeType: node.type,
          action: outcome.action,
          ok: outcome.ok,
          status: outcome.status,
          summary: outcome.summary,
          ...(outcome.context ? { context: outcome.context } : {}),
          ...(outcome.error ? { error: outcome.error } : {}),
        },
      }
    }
    const outcome = runCanvasActionNode(document, nodeId, {
      ...options,
      runningNodeIds: options.runningNodeIds ?? [],
    })
    return {
      document: outcome.document,
      result: {
        nodeId: outcome.nodeId,
        nodeType: node.type,
        action: outcome.action,
        ok: outcome.ok,
        status: outcome.status,
        summary: outcome.summary,
        ...(outcome.error ? { error: outcome.error } : {}),
      },
    }
  } catch (error) {
    if (!(error instanceof CanvasAiOperationError)) throw error
    const action =
      node.type === CANVAS_ACTION_NODE_TYPE
        ? trimmed(node.data?.action)
        : node.type === CANVAS_SURFACE_NODE_TYPE
          ? 'surface'
          : node.type === CANVAS_STYLE_NODE_TYPE
            ? 'style'
            : node.type
    return {
      document,
      result: {
        nodeId,
        nodeType: node.type,
        action,
        ok: false,
        status: 'error',
        summary: `运行失败：${error.message}`,
        error: error.message,
      },
    }
  }
}

/**
 * 带全站能力真实调用的异步链路运行:
 * 与 runCanvasNodeChain 共用目标计算/拓扑排序/单节点执行;遇到参数已就绪的 site:capability 节点时,
 * 通过调用器真的调用对应 Agent 工具并把执行结果写回节点(下游可读 {{upstream.output.siteCapability.execution...}});
 * 未就绪的能力节点回退输出能力上下文与就绪度,其余节点行为与同步链路完全一致。
 */
export async function runCanvasNodeChainWithCapabilities(
  input: CanvasDocument,
  seedNodeIds: readonly string[] | undefined,
  invoke: CanvasCapabilityToolInvoker,
  options: CanvasAiApplyOptions & { now?: () => string } = {},
): Promise<CanvasNodeChainRunOutcome> {
  const { initial, order } = canvasNodeChainPlanOf(input, seedNodeIds)
  let document = initial
  const results: CanvasNodeChainStepResult[] = []
  for (const nodeId of order) {
    const node = document.nodes.find((item) => item.id === nodeId)
    if (node && node.type === CANVAS_SITE_CAPABILITY_NODE_TYPE) {
      const plan = prepareCanvasSiteCapabilityInvocation(document, nodeId)
      if (plan.ok) {
        const execution = await invokeCanvasSiteCapability(
          { tool: plan.tool, args: plan.args },
          invoke,
          options.now ? { now: options.now } : {},
        )
        const outcome = recordCanvasSiteCapabilityExecution(document, nodeId, execution)
        document = outcome.document
        results.push({
          nodeId: outcome.nodeId,
          nodeType: node.type,
          action: outcome.action,
          ok: outcome.ok,
          status: outcome.status,
          summary: outcome.summary,
          ...(outcome.context ? { context: outcome.context } : {}),
          ...(outcome.error ? { error: outcome.error } : {}),
        })
        continue
      }
    }
    const step = runCanvasNodeChainStep(document, nodeId, options)
    document = step.document
    results.push(step.result)
  }
  return {
    ok: results.length > 0 && results.every((item) => item.ok),
    results,
    document,
  }
}

export function applyCanvasAiOperations(
  input: CanvasDocument,
  rawOperations: readonly unknown[],
  options: CanvasAiApplyOptions = {},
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
        case 'run_node': {
          const targetId = trimmed(op.nodeId) || trimmed(op.id)
          if (!targetId) throw new CanvasAiOperationError('run_node 缺少 nodeId')
          const targetNode = document.nodes.find((item) => item.id === targetId)
          if (targetNode && isCanvasContentNodeType(targetNode.type)) {
            const outcome = runCanvasContentNode(document, targetId)
            document = outcome.document
            result = {
              nodeId: outcome.nodeId,
              action: targetNode.type,
              ok: outcome.ok,
              status: outcome.status,
              summary: outcome.summary,
              ...(outcome.context ? { context: outcome.context } : {}),
              ...(outcome.error ? { error: outcome.error } : {}),
            }
            break
          }
          if (targetNode?.type === CANVAS_SURFACE_NODE_TYPE) {
            const outcome = runCanvasSurfaceNode(document, targetId)
            document = outcome.document
            result = {
              nodeId: outcome.nodeId,
              action: 'surface',
              ok: outcome.ok,
              status: outcome.status,
              summary: outcome.summary,
              ...(outcome.context ? { context: outcome.context } : {}),
              ...(outcome.error ? { error: outcome.error } : {}),
            }
            break
          }
          if (targetNode?.type === CANVAS_STYLE_NODE_TYPE) {
            const outcome = runCanvasStyleNode(document, targetId)
            document = outcome.document
            result = {
              nodeId: outcome.nodeId,
              action: 'style',
              ok: outcome.ok,
              status: outcome.status,
              summary: outcome.summary,
              ...(outcome.context ? { context: outcome.context } : {}),
              ...(outcome.error ? { error: outcome.error } : {}),
            }
            break
          }
          if (targetNode && isCanvasNodeContextType(targetNode.type)) {
            const outcome = runCanvasNodeContext(document, targetId)
            document = outcome.document
            result = {
              nodeId: outcome.nodeId,
              action: outcome.action,
              ok: outcome.ok,
              status: outcome.status,
              summary: outcome.summary,
              ...(outcome.context ? { context: outcome.context } : {}),
              ...(outcome.error ? { error: outcome.error } : {}),
            }
            break
          }
          const outcome = runCanvasActionNode(document, targetId, {
            runDepth: (options.runDepth ?? 0) + 1,
            runningNodeIds: options.runningNodeIds ?? [],
            maxRunDepth: options.maxRunDepth,
          })
          document = outcome.document
          result = {
            nodeId: outcome.nodeId,
            action: outcome.action,
            ok: outcome.ok,
            status: outcome.status,
            summary: outcome.summary,
            ...(outcome.error ? { error: outcome.error } : {}),
          }
          break
        }
        case 'run_nodes': {
          const requestedIds = nodeIdsFrom(op, false)
          const runAll = op.all === true
          if (requestedIds.length === 0 && !runAll) {
            throw new CanvasAiOperationError(
              'run_nodes 需要 nodeIds（可运行节点 ID 数组）或 all:true（运行整张画布可运行节点）',
            )
          }
          const outcome = runCanvasNodeChain(
            document,
            runAll && requestedIds.length === 0 ? undefined : requestedIds,
            {
              runDepth: (options.runDepth ?? 0) + 1,
              runningNodeIds: options.runningNodeIds ?? [],
              maxRunDepth: options.maxRunDepth,
            },
          )
          document = outcome.document
          result = {
            ok: outcome.ok,
            ran: outcome.results.length,
            succeeded: outcome.results.filter((item) => item.ok).length,
            failed: outcome.results.filter((item) => !item.ok).length,
            results: outcome.results,
          }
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

/**
 * 带全站能力真实调用的 AI 操作执行器(API/AI 工具调用链使用):
 * 逐条执行 operations;普通操作直接复用 applyCanvasAiOperations 的单操作执行保持完全一致,
 * run_node 命中 site:capability 节点时真实调用其 Agent 工具并写回 execution,
 * run_nodes 走带能力调用的异步链路(链路中任一就绪的全站能力节点都会被真实调用)。
 */
export async function applyCanvasAiOperationsWithCapabilities(
  input: CanvasDocument,
  rawOperations: readonly unknown[],
  invoke: CanvasCapabilityToolInvoker,
  options: CanvasAiApplyOptions & { now?: () => string } = {},
): Promise<{ document: CanvasDocument; results: CanvasAiOperationResult[] }> {
  if (!Array.isArray(rawOperations) || rawOperations.length === 0) {
    throw new CanvasAiOperationError('operations 必须是非空数组')
  }
  let document = normalizeCanvasDocument(input)
  const results: CanvasAiOperationResult[] = []
  for (let index = 0; index < rawOperations.length; index++) {
    const raw = rawOperations[index]
    const op = asRecord(raw)
    const kind = trimmed(op?.op)
    if (!op || !kind) {
      throw new CanvasAiOperationError(`第 ${index + 1} 个操作缺少 op 名称`)
    }
    try {
      if (kind === 'run_node') {
        const targetId = trimmed(op.nodeId)
        const targetNode = document.nodes.find((item) => item.id === targetId)
        if (targetNode?.type === CANVAS_SITE_CAPABILITY_NODE_TYPE) {
          const outcome = await runCanvasSiteCapabilityNode(
            document,
            targetId,
            invoke,
            options.now ? { now: options.now } : {},
          )
          document = outcome.document
          results.push({
            index,
            op: kind,
            nodeId: outcome.nodeId,
            action: outcome.action,
            ok: outcome.ok,
            status: outcome.status,
            summary: outcome.summary,
            ...(outcome.context ? { context: outcome.context } : {}),
            ...(outcome.execution ? { execution: outcome.execution } : {}),
            ...(outcome.error ? { error: outcome.error } : {}),
          })
          continue
        }
      }
      if (kind === 'run_nodes') {
        const requestedIds = Array.isArray(op.nodeIds)
          ? op.nodeIds.map((id) => trimmed(id)).filter((id): id is string => Boolean(id))
          : []
        const runAll = op.all === true
        if (requestedIds.length === 0 && !runAll) {
          throw new CanvasAiOperationError(
            'run_nodes 需要 nodeIds（可运行节点 ID 数组）或 all:true（运行整张画布可运行节点）',
          )
        }
        const outcome = await runCanvasNodeChainWithCapabilities(
          document,
          runAll && requestedIds.length === 0 ? undefined : requestedIds,
          invoke,
          {
            runDepth: (options.runDepth ?? 0) + 1,
            runningNodeIds: options.runningNodeIds ?? [],
            maxRunDepth: options.maxRunDepth,
            ...(options.now ? { now: options.now } : {}),
          },
        )
        document = outcome.document
        results.push({
          index,
          op: kind,
          ok: outcome.ok,
          ran: outcome.results.length,
          succeeded: outcome.results.filter((item) => item.ok).length,
          failed: outcome.results.filter((item) => !item.ok).length,
          results: outcome.results,
        })
        continue
      }
      const delegated = applyCanvasAiOperations(document, [raw], options)
      document = delegated.document
      results.push({ ...delegated.results[0], index, op: kind })
    } catch (error) {
      if (error instanceof CanvasAiOperationError) {
        const message = error.message.replace(/^第 1 个操作/, `第 ${index + 1} 个操作`)
        throw new CanvasAiOperationError(message)
      }
      throw new CanvasAiOperationError(
        `第 ${index + 1} 个操作(${kind})失败: ${error instanceof Error ? error.message : String(error)}`,
      )
    }
  }
  return { document, results }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
