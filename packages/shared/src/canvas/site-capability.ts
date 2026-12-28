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

/** 全站能力节点输出上下文:目录元信息 + 已解析的节点调用参数 */
export interface CanvasSiteCapabilityContext extends CanvasSiteCapabilityInfo {
  readonly args: unknown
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

/** 全站能力总数(与 CAPABILITY_CATALOG 同源,供能力统计/测试核对) */
export const CANVAS_SITE_CAPABILITY_COUNT = CAPABILITY_CATALOG.length
