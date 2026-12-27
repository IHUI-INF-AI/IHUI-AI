// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

/**
 * 画布节点互通:上游输出读取 + `{{upstream.xxx}}` 模板解析(跨端单一真相源)。
 *
 * 功能调用节点运行后把结果推给下游节点的 data.upstreamOutput;
 * 下游节点(功能调用节点的 args、功能界面节点的 params 等)用 `{{upstream.xxx}}`
 * 引用上游输出,让「检索 → 落节点 → 打开界面」这类链路真正串起来。
 *
 * 模板作用域 = 上游输出记录(CanvasUpstreamOutput):
 *   {{upstream}}                      整条上游记录
 *   {{upstream.summary}}              上游摘要
 *   {{upstream.fromTitle}}            上游节点标题
 *   {{upstream.output.capabilities.0.id}}  上游返回的 output 里按点号/数组下标取值
 * 只认 upstream 开头的占位符,其它 `{{...}}` 原样保留。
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

/** 模板缺失上游或字段时抛出的业务错误(调用方转成节点失败状态) */
export class CanvasUpstreamTemplateError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'CanvasUpstreamTemplateError'
  }
}

export interface ResolveCanvasUpstreamOptions {
  /** 缺上游或字段时的行为:throw 抛错(默认,功能调用节点用);keep 原样保留占位符(界面渲染用) */
  missing?: 'throw' | 'keep'
}

const TEMPLATE_RE = /\{\{\s*([^{}]+?)\s*\}\}/g
const WHOLE_TEMPLATE_RE = /^\{\{\s*([^{}]+?)\s*\}\}$/

function asPlainRecord(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null
  return value as Record<string, unknown>
}

/** 读取节点 data.upstreamOutput 并规范成结构化记录;没有或不合法的返回 null */
export function canvasUpstreamOutputOf(
  node: CanvasNode | null | undefined,
): CanvasUpstreamOutput | null {
  const record = asPlainRecord(node?.data?.upstreamOutput)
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

function lookupUpstreamPath(
  upstream: CanvasUpstreamOutput,
  expression: string,
): { found: boolean; value?: unknown } {
  const trimmed = expression.trim()
  if (trimmed === 'upstream') return { found: true, value: upstream }
  if (!trimmed.startsWith('upstream.')) return { found: false }
  let current: unknown = upstream
  for (const segment of trimmed.slice('upstream.'.length).split('.')) {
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

function resolveTemplateString(
  input: string,
  upstream: CanvasUpstreamOutput | null,
  missing: 'throw' | 'keep',
): unknown {
  if (!input.includes('{{')) return input
  const expressions = [...input.matchAll(TEMPLATE_RE)]
    .map((match) => String(match[1] ?? '').trim())
    .filter(isUpstreamExpression)
  if (expressions.length === 0) return input
  if (!upstream) {
    if (missing === 'keep') return input
    throw new CanvasUpstreamTemplateError('该节点还没有上游输出,请先运行上游节点后再试')
  }
  // 整串只有一个占位符时保留原始类型(对象/数组/数字不被转成字符串)
  const whole = input.trim().match(WHOLE_TEMPLATE_RE)
  if (whole && isUpstreamExpression(String(whole[1] ?? '').trim())) {
    const expression = String(whole[1] ?? '').trim()
    const hit = lookupUpstreamPath(upstream, expression)
    if (!hit.found) {
      if (missing === 'keep') return input
      throw new CanvasUpstreamTemplateError(`上游输出里没有字段「${expression}」`)
    }
    return hit.value
  }
  return input.replace(TEMPLATE_RE, (full, rawExpression: string) => {
    const expression = String(rawExpression).trim()
    if (!isUpstreamExpression(expression)) return full
    const hit = lookupUpstreamPath(upstream, expression)
    if (!hit.found) {
      if (missing === 'keep') return full
      throw new CanvasUpstreamTemplateError(`上游输出里没有字段「${expression}」`)
    }
    return stringifyCanvasTemplateValue(hit.value)
  })
}

/**
 * 递归解析参数里的 `{{upstream...}}` 模板(字符串、数组、对象逐层下钻,不改原值)。
 * 没有模板时原样返回,调用方可以无脑传。
 */
export function resolveCanvasUpstreamTemplates<T>(
  value: T,
  upstream: CanvasUpstreamOutput | null,
  options: ResolveCanvasUpstreamOptions = {},
): T {
  const missing = options.missing ?? 'throw'
  const walk = (input: unknown): unknown => {
    if (typeof input === 'string') return resolveTemplateString(input, upstream, missing)
    if (Array.isArray(input)) return input.map((item) => walk(item))
    const record = asPlainRecord(input)
    if (!record) return input
    const output: Record<string, unknown> = {}
    for (const [key, item] of Object.entries(record)) output[key] = walk(item)
    return output
  }
  return walk(value) as T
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
