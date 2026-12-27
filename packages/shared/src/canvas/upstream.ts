// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

/**
 * 画布节点互通:上游输出读取 + `{{upstream.xxx}}` / `{{inputs.<端口>.xxx}}` 模板解析(跨端单一真相源)。
 *
 * 任意可运行节点运行后把结果推给下游节点的 data.upstreamOutput(最近一路)与
 * data.upstreamInputs(按下游入口端口分槽保存多路上游);
 * 下游节点(功能调用 args、功能界面 path/params、工作节点配置字段等)用
 * `{{upstream.xxx}}` 引用最近一路,或用 `{{inputs.<端口>.output.xxx}}` 精确读取某个入口端口的上游,
 * 让「文本 → 文档模板 → 能力检索 → 打开界面」以及多路汇合这类链路真正串起来。
 *
 * 模板作用域 = 上游输出记录(CanvasUpstreamOutput):
 *   {{upstream}}                      最近一路上游记录
 *   {{upstream.summary}}              上游摘要
 *   {{upstream.fromTitle}}            上游节点标题
 *   {{upstream.output.capabilities.0.id}}  上游返回的 output 里按点号/数组下标取值
 *   {{inputs.a.output.fields.content}}     入口端口 a 收到的上游输出(多路输入互不覆盖)
 *   {{inputs.b}}                      入口端口 b 的整条上游记录
 * 只认 upstream / inputs 开头的占位符,其它 `{{...}}` 原样保留。
 */

import type { CanvasNode } from './types'

export interface CanvasUpstreamOutput {
  readonly fromNodeId: string
  readonly fromTitle: string
  readonly action: string
  readonly ok: boolean
  readonly summary: string
  readonly output: unknown
  readonly at: string
}

/** 下游节点各入口端口收到的上游输出(键 = 连线目标端口 id,例如 in / a / b / context) */
export type CanvasUpstreamInputs = Record<string, CanvasUpstreamOutput>

/** 模板缺失上游或字段时抛出的业务错误(调用方转成节点失败状态) */
export class CanvasUpstreamTemplateError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'CanvasUpstreamTemplateError'
  }
}

export interface ResolveCanvasUpstreamOptions {
  /** 缺上游或字段时的行为:throw 抛错(默认,运行节点用);keep 原样保留占位符(界面渲染用) */
  missing?: 'throw' | 'keep'
  /** 节点各入口端口收到的上游输出;不传时由 resolveCanvasNodeTemplates 从节点 data.upstreamInputs 读取 */
  inputs?: CanvasUpstreamInputs
}

const TEMPLATE_RE = /\{\{\s*([^{}]+?)\s*\}\}/g
const WHOLE_TEMPLATE_RE = /^\{\{\s*([^{}]+?)\s*\}\}$/

function asPlainRecord(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null
  return value as Record<string, unknown>
}

function normalizeCanvasUpstreamOutput(value: unknown): CanvasUpstreamOutput | null {
  const record = asPlainRecord(value)
  if (!record) return null
  const fromNodeId = typeof record.fromNodeId === 'string' ? record.fromNodeId : ''
  const fromTitle = typeof record.fromTitle === 'string' ? record.fromTitle : ''
  const action = typeof record.action === 'string' ? record.action : ''
  const summary = typeof record.summary === 'string' ? record.summary : ''
  const at = typeof record.at === 'string' ? record.at : ''
  if (!fromNodeId && !fromTitle && !summary) return null
  return {
    fromNodeId,
    fromTitle,
    action,
    ok: record.ok === true,
    summary,
    output: record.output ?? null,
    at,
  }
}

/** 读取节点 data.upstreamOutput(最近一路上游)并规范成结构化记录;没有或不合法的返回 null */
export function canvasUpstreamOutputOf(
  node: CanvasNode | null | undefined,
): CanvasUpstreamOutput | null {
  return normalizeCanvasUpstreamOutput(node?.data?.upstreamOutput)
}

/** 读取节点 data.upstreamInputs(按入口端口分槽保存的多路上游);没有或不合法的返回空对象 */
export function canvasUpstreamInputsOf(node: CanvasNode | null | undefined): CanvasUpstreamInputs {
  const raw = asPlainRecord(node?.data?.upstreamInputs)
  if (!raw) return {}
  const inputs: Record<string, CanvasUpstreamOutput> = {}
  for (const [port, value] of Object.entries(raw)) {
    const key = port.trim()
    if (!key) continue
    const record = normalizeCanvasUpstreamOutput(value)
    if (record) inputs[key] = record
  }
  return inputs
}

function lookupPathFrom(
  root: unknown,
  segments: readonly string[],
): { found: boolean; value?: unknown } {
  let current: unknown = root
  for (const segment of segments) {
    if (current === null || current === undefined) return { found: false }
    if (Array.isArray(current)) {
      if (!/^\d+$/.test(segment)) return { found: false }
      const index = Number(segment)
      if (index < 0 || index >= current.length) return { found: false }
      current = current[index]
      continue
    }
    const record = asPlainRecord(current)
    if (!record || !(segment in record)) return { found: false }
    current = record[segment]
  }
  return { found: true, value: current }
}

function lookupUpstreamPath(
  upstream: CanvasUpstreamOutput,
  expression: string,
): { found: boolean; value?: unknown } {
  const trimmed = expression.trim()
  if (trimmed === 'upstream') return { found: true, value: upstream }
  if (!trimmed.startsWith('upstream.')) return { found: false }
  return lookupPathFrom(upstream, trimmed.slice('upstream.'.length).split('.'))
}

function lookupInputsPath(
  inputs: CanvasUpstreamInputs,
  expression: string,
): { found: boolean; value?: unknown } {
  const trimmed = expression.trim()
  if (trimmed === 'inputs') {
    return Object.keys(inputs).length > 0 ? { found: true, value: inputs } : { found: false }
  }
  if (!trimmed.startsWith('inputs.')) return { found: false }
  const segments = trimmed.slice('inputs.'.length).split('.')
  const port = segments[0] ?? ''
  if (!port || !(port in inputs)) return { found: false }
  const record = inputs[port]!
  if (segments.length === 1) return { found: true, value: record }
  return lookupPathFrom(record, segments.slice(1))
}

/** 模板值转字符串:字符串原样,对象/数组转 JSON,空值转空串 */
export function stringifyCanvasTemplateValue(value: unknown): string {
  if (value === null || value === undefined) return ''
  if (typeof value === 'string') return value
  if (typeof value === 'number' || typeof value === 'boolean') return String(value)
  try {
    return JSON.stringify(value) ?? ''
  } catch {
    return String(value)
  }
}

function isUpstreamExpression(expression: string): boolean {
  return expression === 'upstream' || expression.startsWith('upstream.')
}

function isInputsExpression(expression: string): boolean {
  return expression === 'inputs' || expression.startsWith('inputs.')
}

function isCanvasTemplateExpression(expression: string): boolean {
  return isUpstreamExpression(expression) || isInputsExpression(expression)
}

function missingTemplateMessage(
  expression: string,
  upstream: CanvasUpstreamOutput | null,
  inputs: CanvasUpstreamInputs,
): string {
  if (isInputsExpression(expression)) {
    if (expression === 'inputs') {
      return '该节点还没有任何上游输入,请先连接并运行上游节点后再试'
    }
    const port = expression.slice('inputs.'.length).split('.')[0] ?? ''
    if (!port || !(port in inputs)) {
      return `输入端口「${port || '?'}」还没有上游输入,请先连接并运行上游节点后再试`
    }
    return `上游输入里没有字段「${expression}」`
  }
  if (!upstream) return '该节点还没有上游输出,请先运行上游节点后再试'
  return `上游输出里没有字段「${expression}」`
}

function lookupTemplateExpression(
  expression: string,
  upstream: CanvasUpstreamOutput | null,
  inputs: CanvasUpstreamInputs,
): { found: boolean; value?: unknown } {
  if (isInputsExpression(expression)) return lookupInputsPath(inputs, expression)
  if (!upstream) return { found: false }
  return lookupUpstreamPath(upstream, expression)
}

function resolveTemplateString(
  input: string,
  upstream: CanvasUpstreamOutput | null,
  inputs: CanvasUpstreamInputs,
  missing: 'throw' | 'keep',
): unknown {
  if (!input.includes('{{')) return input
  const expressions = [...input.matchAll(TEMPLATE_RE)]
    .map((match) => String(match[1] ?? '').trim())
    .filter(isCanvasTemplateExpression)
  if (expressions.length === 0) return input
  // 整串只有一个占位符时保留原始类型(对象/数组/数字不被转成字符串)
  const whole = input.trim().match(WHOLE_TEMPLATE_RE)
  if (whole && isCanvasTemplateExpression(String(whole[1] ?? '').trim())) {
    const expression = String(whole[1] ?? '').trim()
    const hit = lookupTemplateExpression(expression, upstream, inputs)
    if (!hit.found) {
      if (missing === 'keep') return input
      throw new CanvasUpstreamTemplateError(missingTemplateMessage(expression, upstream, inputs))
    }
    return hit.value
  }
  return input.replace(TEMPLATE_RE, (full, rawExpression: string) => {
    const expression = String(rawExpression).trim()
    if (!isCanvasTemplateExpression(expression)) return full
    const hit = lookupTemplateExpression(expression, upstream, inputs)
    if (!hit.found) {
      if (missing === 'keep') return full
      throw new CanvasUpstreamTemplateError(missingTemplateMessage(expression, upstream, inputs))
    }
    return stringifyCanvasTemplateValue(hit.value)
  })
}

/**
 * 递归解析参数里的 `{{upstream...}}` / `{{inputs.<端口>.xxx}}` 模板
 * (字符串、数组、对象逐层下钻,不改原值)。没有模板时原样返回,调用方可以无脑传。
 */
export function resolveCanvasUpstreamTemplates<T>(
  value: T,
  upstream: CanvasUpstreamOutput | null,
  options: ResolveCanvasUpstreamOptions = {},
): T {
  const missing = options.missing ?? 'throw'
  const inputs = options.inputs ?? {}
  const walk = (input: unknown): unknown => {
    if (typeof input === 'string') return resolveTemplateString(input, upstream, inputs, missing)
    if (Array.isArray(input)) return input.map((item) => walk(item))
    const record = asPlainRecord(input)
    if (!record) return input
    const output: Record<string, unknown> = {}
    for (const [key, item] of Object.entries(record)) output[key] = walk(item)
    return output
  }
  return walk(value) as T
}

/**
 * 读取节点自身保存的上游上下文(最近一路 upstreamOutput + 各入口端口 upstreamInputs),
 * 一次性解析模板。运行节点、界面渲染与工作节点字段解析共用这一份入口。
 */
export function resolveCanvasNodeTemplates<T>(
  value: T,
  node: CanvasNode | null | undefined,
  options: ResolveCanvasUpstreamOptions = {},
): T {
  return resolveCanvasUpstreamTemplates(value, canvasUpstreamOutputOf(node), {
    ...options,
    inputs: options.inputs ?? canvasUpstreamInputsOf(node),
  })
}

/** 上游输出的单行预览(JSON 压成一行并截断),用于卡片展示 */
export function canvasUpstreamOutputPreview(
  upstream: CanvasUpstreamOutput | null,
  maxLength = 240,
): string {
  if (!upstream) return ''
  const source = upstream.output ?? upstream.summary
  const text = typeof source === 'string' ? source : stringifyCanvasTemplateValue(source)
  const collapsed = text.replace(/\s+/g, ' ').trim()
  if (!collapsed) return upstream.summary
  return collapsed.length > maxLength ? `${collapsed.slice(0, maxLength)}…` : collapsed
}

/** 上游输出的完整可读文本(填入文本节点用):对象按缩进 JSON 输出并截断 */
export function canvasUpstreamOutputText(
  upstream: CanvasUpstreamOutput | null,
  maxLength = 4000,
): string {
  if (!upstream) return ''
  const source = upstream.output ?? upstream.summary
  let text: string
  if (typeof source === 'string') text = source
  else {
    try {
      text = JSON.stringify(source, null, 2) ?? upstream.summary
    } catch {
      text = upstream.summary
    }
  }
  return text.length > maxLength ? `${text.slice(0, maxLength)}\n…(已截断)` : text
}

/** 上游状态一句话(卡片/摘要共用):成功给摘要,失败给失败摘要 */
export function canvasUpstreamOutputLine(upstream: CanvasUpstreamOutput | null): string {
  if (!upstream) return ''
  const summary = upstream.summary.trim()
  if (summary) return summary
  return upstream.ok ? '已输出结果' : '上游运行失败'
}
