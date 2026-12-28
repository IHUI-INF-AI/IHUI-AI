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

/** 全站能力节点输出上下文:目录元信息 + 已解析的节点调用参数 + 调用就绪度 */
export interface CanvasSiteCapabilityContext extends CanvasSiteCapabilityInfo {
  readonly args: unknown
  readonly invocation: CanvasSiteCapabilityInvocation
}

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

/** 组装全站能力节点上下文;找不到能力目录条目时返回 null */
export function canvasSiteCapabilityContextOf(
  capabilityId: unknown,
  rawArgs: unknown,
): CanvasSiteCapabilityContext | null {
  const info = canvasSiteCapabilityInfoOf(capabilityId)
  if (!info) return null
  return {
    ...info,
    args: parseCanvasSiteCapabilityArgs(rawArgs),
    invocation: canvasSiteCapabilityInvocationOf(capabilityId, rawArgs),
  }
}

/** 全站能力总数(与 CAPABILITY_CATALOG 同源,供能力统计/测试核对) */
export const CANVAS_SITE_CAPABILITY_COUNT = CAPABILITY_CATALOG.length
