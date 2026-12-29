// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { FUNCTION_CATALOG, type FunctionCatalogGroupId } from '../data/function-catalog'
import { CAPABILITY_CATALOG } from '../capabilities/catalog'
import {
  FUNCTION_CATALOG_RN_ONLY_ROUTES,
  FUNCTION_CATALOG_WEB_PATHS,
} from '../data/function-catalog/web-paths.generated'
import {
  CANVAS_WEB_SCREEN_GROUP_LABELS,
  CANVAS_WEB_SCREEN_ROUTES,
} from '../data/function-catalog/web-screens.generated'
import { CANVAS_NODE_ACTIONS } from './actions'
import { resolveCanvasNodeTemplates } from './upstream'
import {
  CANVAS_ACTION_NODE_TYPE,
  CANVAS_SITE_CAPABILITY_NODE_TYPE,
  CANVAS_STYLE_NODE_TYPE,
  CANVAS_SURFACE_NODE_TYPE,
} from './constants'
import {
  CANVAS_SITE_DOMAIN_LABELS,
  CANVAS_SITE_STATUS_LABELS,
  canvasSiteCapabilityInfoOf,
} from './site-capability'
import {
  AI_PANEL_CHAT_TYPE,
  AI_PANEL_TOOL_TABS,
  CANVAS_NODE_SPECS,
  getCanvasNodeSpec,
} from './registry'
import { CANVAS_STYLE_PRESETS } from './style-presets'
import type { CanvasNode } from './types'

/**
 * 无限画布「全域能力目录」(单一真相源)。
 *
 * 把本项目全部可放进画布的东西聚合到一个可检索目录,让 AI 与用户都能:
 *  - 搜到任意功能界面(FUNCTION_CATALOG)与功能目录之外的全站页面(CANVAS_WEB_SCREEN_ROUTES,
 *    由 UI_ROUTES 派生,含管理后台/设置/开发者/资讯等)、全站能力(CAPABILITY_CATALOG,
 *    含 Agent 可调用工具与仅界面能力)、AI 面板组件(AI_PANEL_TOOL_TABS)、
 *    画布样式(CANVAS_STYLE_PRESETS)、功能动作(CANVAS_NODE_ACTIONS,只含画布内可执行项)与节点物料(CANVAS_NODE_SPECS);
 *  - 一键变成画布上的节点(功能界面节点 / 全站能力节点 / 画布样式节点 / 功能调用节点 / 对应物料节点)。
 * 这里不另造第二套清单,所有条目都从现有单一真相源派生。
 */

export type CanvasCapabilityKind = 'screen' | 'site' | 'panel' | 'style' | 'action' | 'node'

export interface CanvasCapability {
  /** 全局唯一 ID:screen:<route> / site:<capabilityId> / panel:<tab> / style:<preset> / action:<id> / node:<type> */
  id: string
  kind: CanvasCapabilityKind
  label: string
  group: string
  description: string
  /** 小写检索词(标签、路由、关键词、说明拼接) */
  keywords: string
  /** 放进画布时使用的节点类型 */
  nodeType: string
  /** 放进画布时预填到节点 data 的字段 */
  prefill: Record<string, unknown>
  /** 对应的功能路由/全站能力 ID/面板 tab/样式预设/动作 ID/节点类型 */
  ref: string
}

export const CANVAS_CAPABILITY_KIND_LABELS: Record<CanvasCapabilityKind, string> = {
  screen: '功能界面',
  site: '全站能力',
  panel: 'AI 面板',
  style: '样式',
  action: '功能动作',
  node: '节点物料',
}

const SCREEN_GROUP_LABELS: Record<FunctionCatalogGroupId, string> = {
  edu: '教育',
  work: '工作与协作',
  content: '内容与创作',
  trade: '交易与金融',
  account: '账号与服务',
  developer: '开发者',
}

/** 功能目录里只有 i18n 键,这里取关键词里的中文短名作为能力标签(没有中文词时回落路由名) */
function screenLabelOf(keywords: string, route: string): string {
  const token = keywords.split(/\s+/).find((part) => /[\u4e00-\u9fff]/.test(part))
  return token ?? route
}

const RN_ONLY_ROUTE_SET = new Set<string>(FUNCTION_CATALOG_RN_ONLY_ROUTES)

function screenCapabilities(): CanvasCapability[] {
  const rnOnly = RN_ONLY_ROUTE_SET
  return FUNCTION_CATALOG.map((item) => {
    const label = screenLabelOf(item.keywords, item.route)
    const webPath = FUNCTION_CATALOG_WEB_PATHS[item.route] ?? ''
    const isRnOnly = !webPath && rnOnly.has(item.route)
    return {
      id: `screen:${item.route}`,
      kind: 'screen',
      label,
      group: `功能界面 · ${SCREEN_GROUP_LABELS[item.group] ?? item.group}`,
      description: webPath
        ? `把功能界面「${label}」放进画布,可直接内嵌打开或交给 AI 操作(${item.route})`
        : isRnOnly
          ? `移动端专属界面「${label}」,放入画布后由移动端原生打开(${item.route})`
          : `把功能界面「${label}」放进画布(${item.route})`,
      keywords: `${item.route} ${webPath} ${item.keywords} ${item.labelKey}`.toLowerCase(),
      nodeType: CANVAS_SURFACE_NODE_TYPE,
      prefill: {
        route: item.route,
        label,
        ...(webPath ? { path: webPath } : {}),
      },
      ref: item.route,
    }
  })
}

const FUNCTION_CATALOG_WEB_PATH_SET = new Set<string>(Object.values(FUNCTION_CATALOG_WEB_PATHS))

/**
 * 全站页面能力:功能目录(FUNCTION_CATALOG)只覆盖功能界面,
 * 这里把 UI_ROUTES 派生的全站 Web 页面清单(管理后台 / 设置 / 开发者 / 资讯 …)补进能力目录;
 * 已在功能目录里的路径跳过(以带 route、可跨端原生打开的那条为准)。
 * 条目只带 path+label(Web 端内嵌),route 留空,故移动端不会把它当原生界面打开。
 */
function siteScreenCapabilities(): CanvasCapability[] {
  return CANVAS_WEB_SCREEN_ROUTES.filter(
    (route) => !FUNCTION_CATALOG_WEB_PATH_SET.has(route.path),
  ).map((route) => {
    const groupLabel = CANVAS_WEB_SCREEN_GROUP_LABELS[route.group] ?? (route.group || '首页')
    return {
      id: `screen:web:${route.path}`,
      kind: 'screen',
      label: route.label,
      group: `全站页面 · ${groupLabel}`,
      description: route.param
        ? `把全站页面「${route.label}」放进画布内嵌打开(Web 端,${route.path}),路径含动态段,在「界面配置」的界面参数里补全对应值`
        : `把全站页面「${route.label}」放进画布内嵌打开(Web 端,${route.path})`,
      keywords:
        `${route.path} ${route.group} ${groupLabel} ${route.label} 全站页面 页面 page`.toLowerCase(),
      nodeType: CANVAS_SURFACE_NODE_TYPE,
      prefill: { path: route.path, label: route.label },
      ref: route.path,
    }
  })
}

/**
 * 全站能力目录能力:把 `packages/shared/src/capabilities/catalog.ts` 的 CAPABILITY_CATALOG
 * 原样接进画布能力目录,每条落成一个「全站能力」节点(site:capability),预填能力 ID 与空参数。
 * 状态与工具名只做展示和检索,不伪造可调用性:仅界面可用/规划中的能力同样可放进画布作为占位与入口。
 */
function siteCapabilities(): CanvasCapability[] {
  return CAPABILITY_CATALOG.map((capability) => {
    const domainLabel = CANVAS_SITE_DOMAIN_LABELS[capability.domain] ?? capability.domain
    const statusLabel = CANVAS_SITE_STATUS_LABELS[capability.status] ?? capability.status
    const toolHint = capability.agentTool ? `工具：${capability.agentTool}` : ''
    const pageHint = capability.uiHref ? `页面：${capability.uiHref}` : ''
    const hints = [`状态：${statusLabel}`, toolHint, pageHint].filter(Boolean).join(' · ')
    return {
      id: `site:${capability.id}`,
      kind: 'site',
      label: capability.title,
      group: `全站能力 · ${domainLabel}`,
      description: `${capability.description}（${hints}）`,
      keywords: [
        capability.id,
        capability.verb,
        capability.title,
        capability.description,
        capability.domain,
        domainLabel,
        capability.status,
        statusLabel,
        capability.agentTool ?? '',
        capability.uiHref ?? '',
        '全站能力 capability',
      ]
        .join(' ')
        .toLowerCase(),
      nodeType: CANVAS_SITE_CAPABILITY_NODE_TYPE,
      prefill: { capability: capability.id, args: '{}' },
      ref: capability.id,
    }
  })
}

function panelCapabilities(): CanvasCapability[] {
  const chatSpec = getCanvasNodeSpec(AI_PANEL_CHAT_TYPE)
  const list: CanvasCapability[] = [
    {
      id: 'panel:chat',
      kind: 'panel',
      label: chatSpec.label,
      group: `AI 面板 · ${chatSpec.group}`,
      description: chatSpec.description,
      keywords: `chat 对话 ai 面板 conversation`.toLowerCase(),
      nodeType: AI_PANEL_CHAT_TYPE,
      prefill: { tab: 'chat' },
      ref: 'chat',
    },
  ]
  for (const tab of AI_PANEL_TOOL_TABS) {
    list.push({
      id: `panel:${tab.key}`,
      kind: 'panel',
      label: tab.label,
      group: `AI 面板 · ${tab.group}`,
      description: tab.description,
      keywords: `${tab.key} ${tab.label} ${tab.group} ${tab.description}`.toLowerCase(),
      nodeType: `ai-panel:${tab.key}`,
      prefill: { tab: tab.key },
      ref: tab.key,
    })
  }
  return list
}

function styleCapabilities(): CanvasCapability[] {
  return CANVAS_STYLE_PRESETS.map((preset) => ({
    id: `style:${preset.id}`,
    kind: 'style',
    label: preset.label,
    group: '画布样式',
    description: preset.description,
    keywords: `style 样式 ${preset.id} ${preset.label} ${preset.keywords}`.toLowerCase(),
    nodeType: CANVAS_STYLE_NODE_TYPE,
    prefill: { preset: preset.id },
    ref: preset.id,
  }))
}

function actionCapabilities(): CanvasCapability[] {
  return CANVAS_NODE_ACTIONS.map((action) => ({
    id: `action:${action.id}`,
    kind: 'action',
    label: action.label,
    group: '功能动作',
    description: action.description,
    keywords: `${action.id} ${action.label} ${action.keywords}`.toLowerCase(),
    nodeType: CANVAS_ACTION_NODE_TYPE,
    prefill: { action: action.id },
    ref: action.id,
  }))
}

const CAPABILITY_NODE_TYPE_SET = new Set([
  CANVAS_SURFACE_NODE_TYPE,
  CANVAS_STYLE_NODE_TYPE,
  CANVAS_ACTION_NODE_TYPE,
])

function nodeCapabilities(): CanvasCapability[] {
  return CANVAS_NODE_SPECS.filter(
    (spec) => !spec.type.startsWith('ai-panel:') && !CAPABILITY_NODE_TYPE_SET.has(spec.type),
  ).map((spec) => ({
    id: `node:${spec.type}`,
    kind: 'node',
    label: spec.label,
    group: `节点物料 · ${spec.group}`,
    description: spec.description,
    keywords: `${spec.type} ${spec.label} ${spec.group} ${spec.description}`.toLowerCase(),
    nodeType: spec.type,
    prefill: {},
    ref: spec.type,
  }))
}

/** 全域能力目录:功能界面 → 全站页面 → 全站能力 → AI 面板 → 样式 → 功能动作 → 其余节点物料 */
export const CANVAS_CAPABILITIES: readonly CanvasCapability[] = [
  ...screenCapabilities(),
  ...siteScreenCapabilities(),
  ...siteCapabilities(),
  ...panelCapabilities(),
  ...styleCapabilities(),
  ...actionCapabilities(),
  ...nodeCapabilities(),
]

const CAPABILITY_KIND_ORDER: Record<CanvasCapabilityKind, number> = {
  screen: 0,
  site: 1,
  panel: 2,
  style: 3,
  action: 4,
  node: 5,
}

export interface CanvasCapabilitySearchOptions {
  kind?: CanvasCapabilityKind | 'all'
  /** 返回数量上限,默认 40,最大 200 */
  limit?: number
}

function capabilityScore(capability: CanvasCapability, tokens: readonly string[]): number {
  const label = capability.label.toLowerCase()
  const ref = capability.ref.toLowerCase()
  const id = capability.id.toLowerCase()
  const description = capability.description.toLowerCase()
  const group = capability.group.toLowerCase()
  let score = 0
  for (const token of tokens) {
    if (label === token) score += 12
    else if (label.includes(token)) score += 6
    if (ref === token || id === token) score += 10
    else if (ref.includes(token) || id.includes(token)) score += 4
    if (capability.keywords.includes(token)) score += 3
    if (description.includes(token)) score += 1
    if (group.includes(token)) score += 1
  }
  return score
}

/** 按关键词检索全域能力(空查询按目录顺序返回全部/某一类,受 limit 限制) */
export function searchCanvasCapabilities(
  query: string,
  options: CanvasCapabilitySearchOptions = {},
): CanvasCapability[] {
  const kind = options.kind && options.kind !== 'all' ? options.kind : null
  const pool = kind ? CANVAS_CAPABILITIES.filter((item) => item.kind === kind) : CANVAS_CAPABILITIES
  const limit = Math.min(200, Math.max(1, Math.floor(options.limit ?? 40)))
  const tokens = query.trim().toLowerCase().split(/\s+/).filter(Boolean)
  if (tokens.length === 0) return pool.slice(0, limit)
  return pool
    .map((capability, index) => ({
      capability,
      index,
      score: capabilityScore(capability, tokens),
    }))
    .filter((entry) => entry.score > 0)
    .sort(
      (a, b) =>
        b.score - a.score ||
        CAPABILITY_KIND_ORDER[a.capability.kind] - CAPABILITY_KIND_ORDER[b.capability.kind] ||
        a.index - b.index,
    )
    .slice(0, limit)
    .map((entry) => entry.capability)
}

const CAPABILITY_BY_ID = new Map(
  CANVAS_CAPABILITIES.map((capability) => [capability.id.toLowerCase(), capability]),
)

/** 按 ID 取能力;也支持直接用节点类型(如 text)命中 node:<type> */
export function getCanvasCapability(id: string): CanvasCapability | null {
  const normalized = id.trim().toLowerCase()
  if (!normalized) return null
  return CAPABILITY_BY_ID.get(normalized) ?? CAPABILITY_BY_ID.get(`node:${normalized}`) ?? null
}

/** 功能界面节点解析后的目标:路由名供 RN/小程序原生跳转,Web 路径供 Web 内嵌 */
export interface CanvasSurfaceTarget {
  readonly route: string
  readonly label: string
  readonly path: string
  readonly mobileOnly: boolean
}

/**
 * 从「功能界面」节点解析可打开目标(跨端单一真相源)。
 * 优先读节点 data.route,其次按 data.path 反查同一功能目录;不在目录内的路由/路径返回 null,
 * 避免手填未知路由把原生导航带进死页。旧节点只有 route 或只有 path 都能解析。
 */
export function canvasSurfaceTargetOf(
  node: CanvasNode | null | undefined,
): CanvasSurfaceTarget | null {
  if (!node || node.type !== CANVAS_SURFACE_NODE_TYPE) return null
  const data = node.data ?? {}
  const rawRoute = typeof data.route === 'string' ? data.route.trim() : ''
  const rawPath = typeof data.path === 'string' ? data.path.trim() : ''
  const rawLabel = typeof data.label === 'string' ? data.label.trim() : ''
  const item =
    (rawRoute ? FUNCTION_CATALOG.find((entry) => entry.route === rawRoute) : undefined) ??
    (rawPath
      ? FUNCTION_CATALOG.find((entry) => FUNCTION_CATALOG_WEB_PATHS[entry.route] === rawPath)
      : undefined)
  if (!item) return null
  const path = FUNCTION_CATALOG_WEB_PATHS[item.route] ?? ''
  return {
    route: item.route,
    label: rawLabel || screenLabelOf(item.keywords, item.route),
    path,
    mobileOnly: !path && RN_ONLY_ROUTE_SET.has(item.route),
  }
}

/** 全站能力节点对应的功能页面入口:Web 直接打开 path,RN 有原生屏时按 route 跳转 */
export interface CanvasSiteCapabilityOpenTarget {
  readonly label: string
  readonly path: string
  readonly route: string
}

/**
 * 从「全站能力」节点解析功能页面入口(跨端单一真相源)。
 * 目录里的 uiHref 就是该能力在界面里的真实入口;只接受站内相对路径(以 / 开头且非 //),
 * 能反查到功能目录原生屏时一并带回 route,RN/小程序可原生跳转而非只能走浏览器。
 */
export function canvasSiteCapabilityOpenTargetOf(
  node: CanvasNode | null | undefined,
): CanvasSiteCapabilityOpenTarget | null {
  if (!node || node.type !== CANVAS_SITE_CAPABILITY_NODE_TYPE) return null
  const info = canvasSiteCapabilityInfoOf(node.data?.capability)
  const path = typeof info?.uiHref === 'string' ? info.uiHref.trim() : ''
  if (!path.startsWith('/') || path.startsWith('//')) return null
  const item = FUNCTION_CATALOG.find((entry) => FUNCTION_CATALOG_WEB_PATHS[entry.route] === path)
  return {
    label: info?.title ?? '',
    path,
    route: item?.route ?? '',
  }
}

function surfaceQueryPairsOf(search: string): Array<[string, string]> {
  const pairs: Array<[string, string]> = []
  for (const part of search.split('&')) {
    if (!part) continue
    const separator = part.indexOf('=')
    const rawKey = separator >= 0 ? part.slice(0, separator) : part
    const rawValue = separator >= 0 ? part.slice(separator + 1) : ''
    let key = rawKey
    let value = rawValue
    try {
      key = decodeURIComponent(rawKey.replace(/\+/g, ' '))
      value = decodeURIComponent(rawValue.replace(/\+/g, ' '))
    } catch {
      // 非法转义就按原文使用
    }
    if (key) pairs.push([key, value])
  }
  return pairs
}

function surfaceParamStringOf(value: unknown): string | null {
  if (typeof value === 'string') return value
  if (typeof value === 'number' && Number.isFinite(value)) return String(value)
  if (typeof value === 'boolean') return value ? 'true' : 'false'
  return null
}

/**
 * 解析「功能界面」节点的 params(界面参数),统一成 query 键值对。
 * 支持 JSON 对象文本({"id":"123"})、对象本体、以及查询串(id=123&tab=2);
 * 普通说明文字(既不是 JSON 对象也没有等号)不当参数处理,返回 null。
 */
export function canvasSurfaceParamsRecord(raw: unknown): Record<string, string> | null {
  if (raw === null || raw === undefined) return null
  if (typeof raw === 'object' && !Array.isArray(raw)) {
    const record: Record<string, string> = {}
    for (const [key, value] of Object.entries(raw as Record<string, unknown>)) {
      const text = surfaceParamStringOf(value)
      if (text !== null && key.trim()) record[key.trim()] = text
    }
    return Object.keys(record).length > 0 ? record : null
  }
  if (typeof raw !== 'string') return null
  const text = raw.trim()
  if (!text) return null
  if (text.startsWith('{')) {
    try {
      const parsed: unknown = JSON.parse(text)
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        return canvasSurfaceParamsRecord(parsed)
      }
    } catch {
      // 不是合法 JSON,继续按查询串尝试
    }
  }
  if (text.includes('=')) {
    const pairs = surfaceQueryPairsOf(text.startsWith('?') ? text.slice(1) : text)
    if (pairs.length === 0) return null
    const record: Record<string, string> = {}
    for (const [key, value] of pairs) record[key] = value
    return record
  }
  return null
}

/**
 * 功能界面节点最终要打开的站内地址:路径 + 界面参数(query)。
 * 路径与 params 里的上游模板({{upstream.xxx}})都按节点 data.upstreamOutput 解析,缺失时占位符原样保留;
 * 路径不是安全的站内相对路径(以 / 开头且非 //)时返回 null,Web 内嵌与外部打开共用这一份判断。
 */
export function canvasSurfaceUrlOf(node: CanvasNode | null | undefined): string | null {
  if (!node || node.type !== CANVAS_SURFACE_NODE_TYPE) return null
  // 显式填写的站内路径优先(保持旧节点与自定义深链页面的行为),没有时再回落到功能目录里的标准路径
  let explicitPath = typeof node.data?.path === 'string' ? node.data.path.trim() : ''
  if (explicitPath.includes('{{')) {
    const resolved = resolveCanvasNodeTemplates(explicitPath, node, {
      missing: 'keep',
    })
    explicitPath = typeof resolved === 'string' ? resolved.trim() : ''
  }
  let path: string
  if (explicitPath) {
    if (!explicitPath.startsWith('/') || explicitPath.startsWith('//')) return null
    path = explicitPath
  } else {
    const target = canvasSurfaceTargetOf(node)
    if (!target || !target.path) return null
    if (!target.path.startsWith('/') || target.path.startsWith('//')) return null
    path = target.path
  }
  let rawParams: unknown = node.data?.params
  if (typeof rawParams === 'string' && rawParams.includes('{{')) {
    rawParams = resolveCanvasNodeTemplates(rawParams, node, {
      missing: 'keep',
    })
  }
  const params = canvasSurfaceParamsRecord(rawParams)
  if (!params) return path
  const hashIndex = path.indexOf('#')
  const beforeHash = hashIndex >= 0 ? path.slice(0, hashIndex) : path
  const hash = hashIndex >= 0 ? path.slice(hashIndex) : ''
  const queryIndex = beforeHash.indexOf('?')
  const pathname = queryIndex >= 0 ? beforeHash.slice(0, queryIndex) : beforeHash
  const search = queryIndex >= 0 ? beforeHash.slice(queryIndex + 1) : ''
  let pairs = surfaceQueryPairsOf(search)
  for (const [key, value] of Object.entries(params)) {
    pairs = pairs.filter(([existingKey]) => existingKey !== key)
    pairs.push([key, value])
  }
  const qs = pairs
    .map(([key, value]) => `${encodeURIComponent(key)}=${encodeURIComponent(value)}`)
    .join('&')
  return `${pathname}${qs ? `?${qs}` : ''}${hash}`
}

/** 功能界面节点输出的「界面上下文」:下游节点用 {{upstream.output.xxx}} 引用它续接或打开界面 */
export interface CanvasSurfaceContext {
  readonly kind: 'surface'
  readonly label: string
  /** 功能目录路由名(全站页面没有原生路由时为空串) */
  readonly route: string
  /** 解析后的站内打开地址(路径 + 界面参数,含已代换的上游模板) */
  readonly path: string
  /** 解析后的界面参数键值对,没有参数时为 null */
  readonly params: Record<string, string> | null
  readonly mobileOnly: boolean
  /** 是否只能 Web 内嵌(全站页面这类不在原生功能目录里的界面) */
  readonly webOnly: boolean
}

/**
 * 汇总「功能界面」节点当前的界面上下文(标签/功能路由/打开地址/界面参数)。
 * 与画布内嵌 iframe、外链、RN 原生跳转共用 canvasSurfaceUrlOf 的解析结果,不另算一套;
 * 路径不可用(未填路由/路径或不是安全站内路径)时返回 null。
 */
export function canvasSurfaceContextOf(
  node: CanvasNode | null | undefined,
): CanvasSurfaceContext | null {
  if (!node || node.type !== CANVAS_SURFACE_NODE_TYPE) return null
  const url = canvasSurfaceUrlOf(node)
  if (!url) return null
  const target = canvasSurfaceTargetOf(node)
  const data = node.data ?? {}
  const rawLabel = typeof data.label === 'string' ? data.label.trim() : ''
  const label = rawLabel || target?.label || node.title.trim() || '功能界面'
  const hashIndex = url.indexOf('#')
  const beforeHash = hashIndex >= 0 ? url.slice(0, hashIndex) : url
  const queryIndex = beforeHash.indexOf('?')
  const search = queryIndex >= 0 ? beforeHash.slice(queryIndex + 1) : ''
  const pairs = surfaceQueryPairsOf(search)
  let params: Record<string, string> | null = null
  if (pairs.length > 0) {
    params = {}
    for (const [key, value] of pairs) params[key] = value
  }
  return {
    kind: 'surface',
    label,
    route: target?.route ?? '',
    path: url,
    params,
    mobileOnly: target?.mobileOnly ?? false,
    webOnly: !target?.route,
  }
}

export interface CanvasCapabilityNodeSeed {
  type: string
  title: string
  data: Record<string, unknown>
}

/** 能力 → 画布节点种子(人工侧栏与 AI 落节点共用同一份口径) */
export function canvasCapabilityNodeSeed(capability: CanvasCapability): CanvasCapabilityNodeSeed {
  return {
    type: capability.nodeType,
    title: capability.label,
    data: { ...capability.prefill },
  }
}

/** 各类能力数量统计(catalog 概览用) */
export function canvasCapabilityCounts(): Record<CanvasCapabilityKind, number> {
  const counts: Record<CanvasCapabilityKind, number> = {
    screen: 0,
    site: 0,
    panel: 0,
    style: 0,
    action: 0,
    node: 0,
  }
  for (const capability of CANVAS_CAPABILITIES) counts[capability.kind] += 1
  return counts
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
