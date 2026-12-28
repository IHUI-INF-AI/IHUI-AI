// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

/**
 * 全站能力目录接入无限画布的单一真相源。
 *
 * 全站能力定义继续复用 `packages/shared/src/capabilities/catalog.ts` 的 CAPABILITY_CATALOG,
 * 这里只负责把目录条目翻译成画布可展示/可串联的能力上下文(中文分组名、状态名与入参字段清单),
 * 不另抄一份能力清单。
 */

import {
  CAPABILITY_CATALOG,
  getCapability,
  type Capability,
  type CapabilityDomain,
} from '../capabilities/catalog'

export const CANVAS_SITE_DOMAIN_LABELS: Record<CapabilityDomain, string> = {
  content: '内容',
  publish: '发布',
  account: '账号',
  media: '媒体',
  knowledge: '知识',
  education: '教育',
  tool: '工具',
}

export const CANVAS_SITE_STATUS_LABELS: Record<Capability['status'], string> = {
  'agent-ready': 'Agent 可调用',
  'ui-only': '仅界面可用',
  planned: '规划中',
}

/** 全站能力上下文里携带的目录元信息(不含本次节点参数) */
export interface CanvasSiteCapabilityInfo {
  readonly id: string
  readonly title: string
  readonly domain: CapabilityDomain
  readonly domainLabel: string
  readonly description: string
  readonly status: Capability['status']
  readonly statusLabel: string
  readonly agentTool: string | null
  readonly uiHref: string | null
  readonly inputFields: readonly string[]
  readonly requiredFields: readonly string[]
  readonly priceMode: Capability['price']['mode']
  readonly permissionScope: Capability['permissionScope']
  readonly audit: Capability['audit']
}

/** 全站能力节点调用参数是否具备进入 Agent 执行的条件 */
export type CanvasSiteCapabilityInvocationState =
  'ready' | 'missing-args' | 'invalid-args' | 'ui-only' | 'planned' | 'unavailable'

/** 调用就绪度状态 → 画布节点上的中文短标签(三端共用同一份文案) */
export const CANVAS_SITE_INVOCATION_STATE_LABELS: Record<
  CanvasSiteCapabilityInvocationState,
  string
> = {
  ready: '可调用',
  'missing-args': '需补全参数',
  'invalid-args': '参数格式有误',
  'ui-only': '仅界面可用',
  planned: '规划中',
  unavailable: '能力不可用',
}

export function canvasSiteCapabilityInvocationLabelOf(
  state: CanvasSiteCapabilityInvocationState,
): string {
  return CANVAS_SITE_INVOCATION_STATE_LABELS[state] ?? state
}

/** 能力调用就绪度：下游节点与 AI 不靠猜状态字段，直接读这一份结构化结论 */
export interface CanvasSiteCapabilityInvocation {
  readonly callable: boolean
  readonly state: CanvasSiteCapabilityInvocationState
  readonly reason: string
  readonly tool: string | null
  readonly uiHref: string | null
  readonly args: unknown
  readonly missingRequiredFields: readonly string[]
  readonly invalidFields: readonly string[]
  readonly unknownFields: readonly string[]
}

/** 全站能力节点一次真实调用(Agent/MCP 工具)的执行结果 */
export interface CanvasSiteCapabilityExecution {
  readonly ok: boolean
  readonly status: 'success' | 'error'
  readonly tool: string
  readonly args: Record<string, unknown>
  readonly data: unknown
  readonly error: string
  readonly invokedAt: string
}

/** 全站能力节点输出上下文:目录元信息 + 已解析的节点调用参数 + 调用就绪度 + 最近一次调用结果 */
export interface CanvasSiteCapabilityContext extends CanvasSiteCapabilityInfo {
  readonly args: unknown
  readonly invocation: CanvasSiteCapabilityInvocation
  readonly execution?: CanvasSiteCapabilityExecution
}

/** 由调用端(Web / RN / API)提供的工具执行器:入参为工具名与解析后的参数对象,返回工具原始回执 */
export type CanvasCapabilityToolInvoker = (
  tool: string,
  args: Record<string, unknown>,
) => Promise<unknown>

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isEmptyInvocationArg(value: unknown): boolean {
  if (value === undefined || value === null) return true
  if (typeof value === 'string') return value.trim().length === 0
  if (Array.isArray(value)) return value.length === 0
  return false
}

function schemaTypeOf(property: unknown): string {
  if (!isPlainRecord(property) || typeof property.type !== 'string') return ''
  return property.type
}

function matchesSchemaType(value: unknown, type: string): boolean {
  switch (type) {
    case 'string':
      return typeof value === 'string'
    case 'integer':
      return typeof value === 'number' && Number.isInteger(value)
    case 'number':
      return typeof value === 'number' && Number.isFinite(value)
    case 'boolean':
      return typeof value === 'boolean'
    case 'array':
      return Array.isArray(value)
    case 'object':
      return isPlainRecord(value)
    default:
      return true
  }
}

function schemaStringList(value: unknown): string[] {
  if (!Array.isArray(value)) return []
  return value.filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
}

/** 按能力 ID 查全站能力目录条目(空值/未知返回 null),供画布能力检索与节点上下文共用 */
export function canvasSiteCapabilityById(id: unknown): Capability | null {
  if (typeof id !== 'string') return null
  const normalized = id.trim()
  if (!normalized) return null
  return getCapability(normalized) ?? null
}

/** 全站能力目录条目的画布元信息;未知能力 ID 返回 null */
export function canvasSiteCapabilityInfoOf(id: unknown): CanvasSiteCapabilityInfo | null {
  const capability = canvasSiteCapabilityById(id)
  if (!capability) return null
  const inputSchema = capability.inputSchema as {
    properties?: Record<string, unknown>
    required?: unknown
  }
  const inputFields = Object.keys(inputSchema.properties ?? {})
  const requiredFields = schemaStringList(inputSchema.required).filter((key) =>
    inputFields.includes(key),
  )
  return {
    id: capability.id,
    title: capability.title,
    domain: capability.domain,
    domainLabel: CANVAS_SITE_DOMAIN_LABELS[capability.domain] ?? capability.domain,
    description: capability.description,
    status: capability.status,
    statusLabel: CANVAS_SITE_STATUS_LABELS[capability.status] ?? capability.status,
    agentTool: capability.agentTool,
    uiHref: capability.uiHref,
    inputFields,
    requiredFields,
    priceMode: capability.price.mode,
    permissionScope: capability.permissionScope,
    audit: capability.audit,
  }
}

/** 把节点 data.args 的原始值转成可被下游消费的参数:JSON 文本解析为对象/数组,普通文本原样保留 */
export function parseCanvasSiteCapabilityArgs(raw: unknown): unknown {
  if (raw === null || raw === undefined) return null
  if (typeof raw !== 'string') return raw
  const text = raw.trim()
  if (!text) return null
  try {
    return JSON.parse(text) as unknown
  } catch {
    return text
  }
}

/**
 * 计算全站能力节点的调用就绪度。
 * - ui-only / planned：如实说明不可由 Agent 直接调用，并给出界面入口或规划状态；
 * - agent-ready：校验调用参数是否为 JSON 对象、必填项是否为空、字段类型是否符合目录入参定义，并列出未登记的扩展字段（仅提示，不拦截）。
 */
export function canvasSiteCapabilityInvocationOf(
  capabilityId: unknown,
  rawArgs: unknown,
): CanvasSiteCapabilityInvocation {
  const capability = canvasSiteCapabilityById(capabilityId)
  const parsedArgs = parseCanvasSiteCapabilityArgs(rawArgs)
  if (!capability) {
    return {
      callable: false,
      state: 'unavailable',
      reason: '未找到对应的全站能力目录条目',
      tool: null,
      uiHref: null,
      args: parsedArgs,
      missingRequiredFields: [],
      invalidFields: [],
      unknownFields: [],
    }
  }
  const tool = capability.agentTool
  const uiHref = capability.uiHref
  if (capability.status === 'ui-only') {
    return {
      callable: false,
      state: 'ui-only',
      reason: uiHref ? `仅界面可用，可打开页面 ${uiHref} 使用` : '仅界面可用，暂不可由 Agent 调用',
      tool: null,
      uiHref,
      args: parsedArgs,
      missingRequiredFields: [],
      invalidFields: [],
      unknownFields: [],
    }
  }
  if (capability.status === 'planned') {
    return {
      callable: false,
      state: 'planned',
      reason: '规划中，尚未上线',
      tool: null,
      uiHref,
      args: parsedArgs,
      missingRequiredFields: [],
      invalidFields: [],
      unknownFields: [],
    }
  }
  if (!tool) {
    return {
      callable: false,
      state: 'unavailable',
      reason: '目录条目未登记 Agent 工具名',
      tool: null,
      uiHref,
      args: parsedArgs,
      missingRequiredFields: [],
      invalidFields: [],
      unknownFields: [],
    }
  }
  if (parsedArgs !== null && !isPlainRecord(parsedArgs)) {
    return {
      callable: false,
      state: 'invalid-args',
      reason: '调用参数应为 JSON 对象',
      tool,
      uiHref,
      args: parsedArgs,
      missingRequiredFields: [],
      invalidFields: [],
      unknownFields: [],
    }
  }
  const schema = isPlainRecord(capability.inputSchema) ? capability.inputSchema : {}
  const properties = isPlainRecord(schema.properties) ? schema.properties : {}
  const inputFields = Object.keys(properties)
  const requiredFields = schemaStringList(schema.required).filter((key) =>
    inputFields.includes(key),
  )
  const argsObject: Record<string, unknown> = isPlainRecord(parsedArgs) ? parsedArgs : {}
  const missingRequiredFields = requiredFields.filter((key) =>
    isEmptyInvocationArg(argsObject[key]),
  )
  const invalidFields =
    parsedArgs === null
      ? []
      : Object.entries(argsObject)
          .filter(([key, value]) => {
            const type = schemaTypeOf(properties[key])
            if (!type || value === undefined || value === null) return false
            return !matchesSchemaType(value, type)
          })
          .map(([key]) => key)
  const unknownFields =
    parsedArgs === null ? [] : Object.keys(argsObject).filter((key) => !(key in properties))
  if (invalidFields.length > 0) {
    return {
      callable: false,
      state: 'invalid-args',
      reason: `参数类型不符合要求：${invalidFields.join('、')}`,
      tool,
      uiHref,
      args: parsedArgs,
      missingRequiredFields,
      invalidFields,
      unknownFields,
    }
  }
  if (missingRequiredFields.length > 0) {
    return {
      callable: false,
      state: 'missing-args',
      reason: `缺少必填参数：${missingRequiredFields.join('、')}`,
      tool,
      uiHref,
      args: parsedArgs,
      missingRequiredFields,
      invalidFields,
      unknownFields,
    }
  }
  return {
    callable: true,
    state: 'ready',
    reason: '调用参数已就绪',
    tool,
    uiHref,
    args: parsedArgs,
    missingRequiredFields,
    invalidFields,
    unknownFields,
  }
}

function sameJsonValue(left: unknown, right: unknown): boolean {
  if (left === right) return true
  if (Array.isArray(left) && Array.isArray(right)) {
    return (
      left.length === right.length && left.every((item, index) => sameJsonValue(item, right[index]))
    )
  }
  if (isPlainRecord(left) && isPlainRecord(right)) {
    const leftKeys = Object.keys(left).sort()
    const rightKeys = Object.keys(right).sort()
    return (
      leftKeys.length === rightKeys.length &&
      leftKeys.every(
        (key, index) => key === rightKeys[index] && sameJsonValue(left[key], right[key]),
      )
    )
  }
  return false
}

/** 工具调用执行结果是否与当前能力节点参数匹配(参数被改动后旧结果自动失效) */
function executionMatchesInvocation(
  execution: CanvasSiteCapabilityExecution | undefined,
  invocation: CanvasSiteCapabilityInvocation,
): execution is CanvasSiteCapabilityExecution {
  if (!execution || !invocation.callable || !invocation.tool) return false
  if (execution.tool !== invocation.tool) return false
  const args = isPlainRecord(invocation.args) ? invocation.args : {}
  return sameJsonValue(execution.args, args)
}

/** 把 MCP 工具/接口回执归一为画布全站能力节点的执行结果 */
export function canvasSiteCapabilityExecutionFromToolResult(
  tool: string,
  args: Record<string, unknown>,
  rawResult: unknown,
  invokedAt: string = new Date().toISOString(),
): CanvasSiteCapabilityExecution {
  const record = isPlainRecord(rawResult) ? rawResult : null
  const failed = !record || record.ok === false
  const errorText =
    failed && record
      ? typeof record.error === 'string' && record.error.trim()
        ? record.error.trim()
        : typeof record.message === 'string' && record.message.trim()
          ? record.message.trim()
          : typeof record.errorCode === 'string' && record.errorCode.trim()
            ? `工具 ${tool} 调用失败（${record.errorCode.trim()}）`
            : `工具 ${tool} 调用失败`
      : failed
        ? `工具 ${tool} 返回为空`
        : ''
  return {
    ok: !failed,
    status: failed ? 'error' : 'success',
    tool,
    args,
    data: rawResult,
    error: errorText,
    invokedAt,
  }
}

/**
 * 执行一次全站能力工具调用并归一结果。
 * 调用器抛出的网络/权限错误会落成 status=error 的执行结果,不向 UI 冒泡未捕获异常。
 */
export async function invokeCanvasSiteCapability(
  request: { tool: string; args: Record<string, unknown> },
  invoke: CanvasCapabilityToolInvoker,
  options: { now?: () => string } = {},
): Promise<CanvasSiteCapabilityExecution> {
  const now = options.now ?? (() => new Date().toISOString())
  try {
    const raw = await invoke(request.tool, request.args)
    return canvasSiteCapabilityExecutionFromToolResult(request.tool, request.args, raw, now())
  } catch (error) {
    return {
      ok: false,
      status: 'error',
      tool: request.tool,
      args: request.args,
      data: null,
      error: error instanceof Error ? error.message : String(error),
      invokedAt: now(),
    }
  }
}

/** 从结构化工具回执里提取一条人类可读的单行摘要；提取不到返回 null 交给外层兜底 */
function capabilityPreviewOfRecord(
  record: Record<string, unknown>,
  maxChars: number,
  depth = 0,
): string | null {
  const flatten = (text: string): string => {
    const flat = text.replace(/\s+/g, ' ').trim()
    return flat.length > maxChars ? `${flat.slice(0, maxChars)}…` : flat
  }
  for (const key of ['summary', 'message', 'text', 'content', 'answer'] as const) {
    const value = record[key]
    if (typeof value === 'string' && value.trim()) return flatten(value)
  }
  const valid = record.valid
  const invalid = record.invalid
  if (Array.isArray(valid) && Array.isArray(invalid)) {
    return `有效 ${valid.length} · 掉线 ${invalid.length}`
  }
  if (typeof record.count === 'number') return `${record.count} 条`
  for (const key of ['items', 'titles', 'cards', 'results', 'details'] as const) {
    const value = record[key]
    if (Array.isArray(value)) return `${value.length} 条`
  }
  if (Array.isArray(record.platforms)) return `${record.platforms.length} 个平台`
  if (typeof record.checked === 'number') return `已检查 ${record.checked} 项`
  if (typeof record.hint === 'string' && record.hint.trim()) return flatten(record.hint)
  if (depth < 2) {
    for (const key of ['data', 'result', 'output'] as const) {
      const nested = record[key]
      if (Array.isArray(nested)) return `${nested.length} 条`
      if (!isPlainRecord(nested)) continue
      const preview = capabilityPreviewOfRecord(nested, maxChars, depth + 1)
      if (preview) return preview
    }
  }
  return null
}

/** 工具返回结果的单行摘要(卡片摘要与 AI 回执共用,限制长度避免撑爆节点标题区) */
export function canvasSiteCapabilityExecutionPreviewOf(
  execution: CanvasSiteCapabilityExecution,
  maxChars = 36,
): string {
  if (!execution.ok) return execution.error || '调用失败'
  const data = execution.data
  const flatten = (text: string): string => {
    const flat = text.replace(/\s+/g, ' ').trim()
    return flat.length > maxChars ? `${flat.slice(0, maxChars)}…` : flat
  }
  if (isPlainRecord(data)) {
    const preview = capabilityPreviewOfRecord(data, maxChars)
    if (preview) return preview
    const payload =
      isPlainRecord(data.data) && ('tool' in data || 'ok' in data) ? data.data : data
    try {
      return flatten(JSON.stringify(payload))
    } catch {
      return '调用成功'
    }
  }
  if (typeof data === 'string' && data.trim()) return flatten(data)
  if (typeof data === 'number' || typeof data === 'boolean') return String(data)
  return '调用成功'
}

/** 组装全站能力节点上下文;找不到能力目录条目时返回 null。execution 只在参数与工具仍匹配时附带 */
export function canvasSiteCapabilityContextOf(
  capabilityId: unknown,
  rawArgs: unknown,
  execution?: CanvasSiteCapabilityExecution,
): CanvasSiteCapabilityContext | null {
  const info = canvasSiteCapabilityInfoOf(capabilityId)
  if (!info) return null
  const invocation = canvasSiteCapabilityInvocationOf(capabilityId, rawArgs)
  const matchedExecution = executionMatchesInvocation(execution, invocation) ? execution : undefined
  return {
    ...info,
    args: parseCanvasSiteCapabilityArgs(rawArgs),
    invocation,
    ...(matchedExecution ? { execution: matchedExecution } : {}),
  }
}

/** 全站能力总数(与 CAPABILITY_CATALOG 同源,供能力统计/测试核对) */
export const CANVAS_SITE_CAPABILITY_COUNT = CAPABILITY_CATALOG.length
