/**
 * 画布「通用节点上下文」单一真相源(控制/上下文/知识/文档/数据/工具/环境/应用/智能体与 AI 面板)。
 *
 * 这些节点过去只能摆不能输出;补上 CanvasNodeContext 后,任意节点都能作为上游:
 *  - 工作节点:输出已填配置字段(fields)+ 各入口端口收到的上游(inputs),模板引用会在运行时解析;
 *  - 合并汇聚(control:merge):额外按 strategy 算出合并结果 value,真正吃下多路输入;
 *  - AI 面板节点:输出 panel 上下文(tab/label/group/description),可继续传给下游。
 * 下游用 {{upstream.output.fields.xxx}} / {{upstream.output.inputs.a.output.xxx}} 消费。
 */

import {
  CANVAS_ACTION_NODE_TYPE,
  CANVAS_SITE_CAPABILITY_NODE_TYPE,
  CANVAS_STYLE_NODE_TYPE,
  CANVAS_SURFACE_NODE_TYPE,
} from './constants'
import { isCanvasContentNodeType } from './content-node'
import {
  canvasSiteCapabilityContextOf,
  canvasSiteCapabilityExecutionPreviewOf,
  type CanvasSiteCapabilityContext,
  type CanvasSiteCapabilityExecution,
} from './site-capability'
import {
  AI_PANEL_TOOL_TABS,
  aiPanelTabOfNodeType,
  canvasConfigFieldsOf,
  canvasInputPortsOf,
  canvasOutputPortsOf,
  getCanvasNodeSpec,
  isAiPanelNodeType,
} from './registry'
import {
  canvasUpstreamInputsOf,
  resolveCanvasNodeTemplates,
  type CanvasUpstreamInputs,
  type CanvasUpstreamOutput,
} from './upstream'
import type { CanvasNode } from './types'

export interface CanvasPanelContext {
  readonly kind: 'panel'
  readonly nodeType: string
  readonly tab: string
  readonly title: string
  readonly label: string
  readonly group: string
  readonly description: string
}

export interface CanvasWorkNodeContext {
  readonly kind: 'node'
  readonly nodeType: string
  readonly title: string
  readonly label: string
  readonly group: string
  readonly description: string
  readonly fields: Record<string, unknown>
  readonly inputs: CanvasUpstreamInputs
  readonly inputCount: number
  /** 合并汇聚节点按 strategy 计算出的合并结果;其它工作节点没有该字段 */
  readonly value?: unknown
  readonly strategy?: string
  /** 全站能力节点(site:capability)输出:目录元信息 + 已解析调用参数 + 就绪度 + 最近调用结果;其它节点没有该字段 */
  readonly siteCapability?: CanvasSiteCapabilityContext
}

export type CanvasNodeContext = CanvasPanelContext | CanvasWorkNodeContext

const INTERNAL_NODE_DATA_KEYS = new Set([
  'runStatus',
  'runSummary',
  'runOutput',
  'runError',
  'lastRunAt',
  'capabilityExecution',
  'upstreamOutput',
  'upstreamInputs',
  'status',
  'error',
  'progress',
  'jobId',
  'taskId',
  'generationId',
])

type NodeContextLike =
  (Pick<CanvasNode, 'type'> & Partial<Pick<CanvasNode, 'data' | 'title'>>) | null | undefined

function dataOf(node: Exclude<NodeContextLike, null | undefined>): Record<string, unknown> {
  return (node.data ?? {}) as Record<string, unknown>
}

/**
 * 节点类型是否属于通用上下文输出(工作节点或 AI 面板节点):
 * 排除内容节点、功能调用/功能界面/画布样式三类能力节点,以及不产出输出的便签/结构节点。
 */
export function isCanvasNodeContextType(type: string): boolean {
  if (isAiPanelNodeType(type)) return true
  if (isCanvasContentNodeType(type)) return false
  if (
    type === CANVAS_ACTION_NODE_TYPE ||
    type === CANVAS_SURFACE_NODE_TYPE ||
    type === CANVAS_STYLE_NODE_TYPE
  ) {
    return false
  }
  const spec = getCanvasNodeSpec(type)
  if (spec.producesOutput === false) return false
  return canvasOutputPortsOf(type).length > 0
}

/** AI 面板节点的面板上下文;非 AI 面板节点返回 null */
export function canvasPanelContextOf(node: NodeContextLike): CanvasPanelContext | null {
  if (!node || !isAiPanelNodeType(node.type)) return null
  const spec = getCanvasNodeSpec(node.type)
  const data = dataOf(node)
  const rawTab = typeof data.tab === 'string' ? data.tab.trim() : ''
  const tab = rawTab || aiPanelTabOfNodeType(node.type) || 'chat'
  const toolTab = AI_PANEL_TOOL_TABS.find((item) => item.key === tab)
  const label = spec.label || toolTab?.label || node.title?.trim() || 'AI 面板'
  const group = spec.group || toolTab?.group || 'AI 面板'
  const description = spec.description || toolTab?.description || 'AI 面板组件'
  return {
    kind: 'panel',
    nodeType: node.type,
    tab,
    title: node.title?.trim() || label,
    label,
    group,
    description,
  }
}

function resolveWorkNodeFields(
  node: Pick<CanvasNode, 'type'> & Partial<Pick<CanvasNode, 'data'>>,
  resolveTemplates: boolean,
  fullNode: CanvasNode | null,
): { fields: Record<string, unknown>; explicitKeys: string[] } {
  const spec = getCanvasNodeSpec(node.type)
  const data = dataOf(node)
  const fields: Record<string, unknown> = {}
  const explicitKeys: string[] = []
  const definedKeys = new Set<string>()
  for (const field of spec.configFields ?? []) {
    definedKeys.add(field.key)
    if (field.key in data) {
      fields[field.key] = data[field.key]
      explicitKeys.push(field.key)
    } else if (field.defaultValue !== undefined) fields[field.key] = field.defaultValue
  }
  for (const [key, value] of Object.entries(data)) {
    if (definedKeys.has(key) || INTERNAL_NODE_DATA_KEYS.has(key) || value === undefined) continue
    fields[key] = value
    explicitKeys.push(key)
  }
  if (!resolveTemplates || !fullNode) return { fields, explicitKeys }
  return { fields: resolveCanvasNodeTemplates(fields, fullNode), explicitKeys }
}

function isDefaultFieldValue(
  field: { defaultValue?: unknown } | undefined,
  value: unknown,
): boolean {
  if (!field || field.defaultValue === undefined) return false
  if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') {
    const normalizedValue = typeof value === 'string' ? value.trim() : value
    const normalizedDefault =
      typeof field.defaultValue === 'string' ? field.defaultValue.trim() : field.defaultValue
    return normalizedDefault === normalizedValue
  }
  return false
}

function fieldHasUserValue(
  field: { kind: string; defaultValue?: unknown } | undefined,
  value: unknown,
): boolean {
  if (value === undefined || value === null) return false
  if (isDefaultFieldValue(field, value)) return false
  if (typeof value === 'string') return value.trim().length > 0
  if (typeof value === 'number' || typeof value === 'boolean') return true
  if (Array.isArray(value)) return value.length > 0
  if (typeof value === 'object') return Object.keys(value as Record<string, unknown>).length > 0
  return false
}

function hasMeaningfulFields(
  nodeType: string,
  fields: Record<string, unknown>,
  explicitKeys: string[],
): boolean {
  const specFields = canvasConfigFieldsOf(nodeType)
  for (const key of explicitKeys) {
    const fieldSpec = specFields.find((field) => field.key === key)
    if (fieldHasUserValue(fieldSpec, fields[key])) return true
  }
  return false
}

function mergeValueOf(nodeType: string, inputs: CanvasUpstreamInputs, strategy: string): unknown {
  const ports = canvasInputPortsOf(nodeType)
    .map((port) => port.id)
    .filter((portId) => portId in inputs)
  const records = ports.length > 0 ? ports.map((portId) => inputs[portId]!) : Object.values(inputs)
  const outputOf = (record: CanvasUpstreamOutput): unknown =>
    record.ok ? (record.output ?? record.summary) : { error: record.summary || '上游运行失败' }
  if (strategy === 'first') return records.length > 0 ? outputOf(records[0]!) : null
  if (strategy === 'last') return records.length > 0 ? outputOf(records[records.length - 1]!) : null
  if (strategy === 'merge') {
    const merged: Record<string, unknown> = {}
    for (const portId of ports) merged[portId] = outputOf(inputs[portId]!)
    if (ports.length === 0) {
      for (const [portId, record] of Object.entries(inputs)) merged[portId] = outputOf(record)
    }
    return merged
  }
  return records.map(outputOf)
}

/**
 * 汇总工作节点上下文(配置字段 + 入口上游输入);没有实际配置且没有上游输入时返回 null。
 * resolveTemplates=true 时(运行/AI 调用)会解析字段里的上游模板,缺失上游按运行错误抛出。
 */
export function canvasWorkNodeContextOf(
  node: CanvasNode | null | undefined,
  options: { resolveTemplates?: boolean } = {},
): CanvasWorkNodeContext | null {
  if (!node || !isCanvasNodeContextType(node.type) || isAiPanelNodeType(node.type)) return null
  const spec = getCanvasNodeSpec(node.type)
  const inputs = canvasUpstreamInputsOf(node)
  const inputCount = Object.keys(inputs).length
  const { fields, explicitKeys } = resolveWorkNodeFields(
    node,
    options.resolveTemplates === true,
    node,
  )
  const meaningful = hasMeaningfulFields(node.type, fields, explicitKeys) || inputCount > 0
  if (!meaningful) return null
  const strategy = typeof fields.strategy === 'string' ? fields.strategy.trim() : ''
  const siteCapability =
    node.type === CANVAS_SITE_CAPABILITY_NODE_TYPE
      ? canvasSiteCapabilityContextOf(
          fields.capability,
          fields.args,
          dataOf(node).capabilityExecution as CanvasSiteCapabilityExecution | undefined,
        )
      : null
  const base: CanvasWorkNodeContext = {
    kind: 'node',
    nodeType: node.type,
    title: node.title.trim() || spec.label,
    label: spec.label,
    group: spec.group,
    description: spec.description,
    fields,
    inputs,
    inputCount,
    ...(node.type === 'control:merge'
      ? { value: mergeValueOf(node.type, inputs, strategy || 'all'), strategy: strategy || 'all' }
      : {}),
    ...(siteCapability ? { siteCapability } : {}),
  }
  return base
}

/**
 * 读取任意通用节点的上下文(AI 面板 → 面板上下文;工作节点 → 配置字段 + 多路上游)。
 * 内容节点/三类能力节点不走这里,由各自的上下文函数负责。
 */
export function canvasNodeContextOf(
  node: CanvasNode | null | undefined,
  options: { resolveTemplates?: boolean } = {},
): CanvasNodeContext | null {
  if (!node) return null
  if (isAiPanelNodeType(node.type)) return canvasPanelContextOf(node)
  return canvasWorkNodeContextOf(node, options)
}

/** 节点没有可输出上下文时的中文原因 */
export function canvasNodeContextEmptyMessageOf(
  node: Pick<CanvasNode, 'type'> & Partial<Pick<CanvasNode, 'title'>>,
): string {
  const spec = getCanvasNodeSpec(node.type)
  const name = node.title?.trim() || spec.label
  return `节点「${name}」还没有可输出的内容：请先填写节点配置，或连接并运行上游节点`
}

function oneLinePreview(text: string, maxChars: number): string {
  const flat = text.replace(/\s+/g, ' ').trim()
  return flat.length > maxChars ? `${flat.slice(0, maxChars)}…` : flat
}

/** 通用节点一次「输出上下文」的摘要行(写回 data.runSummary、链路结果与卡片展示) */
export function canvasNodeContextRunSummaryOf(context: CanvasNodeContext): string {
  if (context.kind === 'panel') {
    return `面板上下文：${context.label}（${context.tab}）`
  }
  if (context.siteCapability) {
    const capability = context.siteCapability
    const tool = capability.agentTool ? ` · ${capability.agentTool}` : ''
    const execution = capability.execution
    if (execution) {
      const outcome = execution.ok ? '能力调用成功' : '能力调用失败'
      const preview = canvasSiteCapabilityExecutionPreviewOf(execution, 34)
      return `${outcome}：${capability.title}（${execution.tool} · ${preview}）`
    }
    const state = capability.invocation.state
    const readiness =
      state === 'ready'
        ? ' · 参数就绪'
        : state === 'missing-args' || state === 'invalid-args'
          ? ` · ${capability.invocation.reason}`
          : ''
    return `能力上下文：${capability.title}（${capability.statusLabel}${tool}${readiness}）`
  }
  const strategyLabels: Record<string, string> = {
    all: '全部汇总',
    first: '取第一个',
    last: '取最后一个',
    merge: '合并为对象',
  }
  if (context.nodeType === 'control:merge' && context.inputCount > 0) {
    const strategyLabel =
      strategyLabels[context.strategy ?? 'all'] ?? context.strategy ?? '全部汇总'
    return `节点上下文：${context.label}（${strategyLabel} · ${context.inputCount} 路上游）`
  }
  const specFields = canvasConfigFieldsOf(context.nodeType)
  for (const [key, value] of Object.entries(context.fields)) {
    const fieldSpec = specFields.find((field) => field.key === key)
    if (!fieldHasUserValue(fieldSpec, value)) continue
    const label = fieldSpec?.label ?? key
    const text =
      typeof value === 'string'
        ? value
        : value !== null && typeof value === 'object'
          ? JSON.stringify(value)
          : String(value)
    return `节点上下文：${context.label}（${label}：${oneLinePreview(text, 30)}）`
  }
  if (context.inputCount > 0) {
    return `节点上下文：${context.label}（收到 ${context.inputCount} 路上游）`
  }
  return `节点上下文：${context.label}`
}
