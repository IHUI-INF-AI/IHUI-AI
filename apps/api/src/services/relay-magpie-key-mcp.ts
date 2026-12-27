/**
 * 网关 Key 粒度的 MCP 服务/工具白名单（2026-12-23 第 303 批）。
 *
 * 对标 Magpie internal/access/mcp.go 与 internal/gateway/mcp_key.go：
 * - 网关 Key 的 `permissions` 里已有 `magpie:mcp:<encodeURIComponent(JSON)>` 配置（管理 API 可写）；
 * - 条目形如 `server`（该服务全部工具）或 `server/tool`（仅该工具）；`-` 表示完全禁止 MCP；
 * - 空列表 / 未配置 = 不限制（兼容历史 Key）；
 * - 所有自有 MCP 入口（列表、工具、记忆、会话、设置、信箱、产物、Library Hub）统一按同一份判据过滤：
 *   tools/list 只留允许工具，tools/call 被拒时返回 JSON-RPC -32602，服务级不允许则 HTTP 403。
 */
import type { FastifyReply } from 'fastify'
import {
  McpInvalidParamsError,
  type StreamableMcpDispatchConfig,
  type StreamableMcpToolDefinition,
} from '../utils/mcp-streamable.js'

export const MAGPIE_KEY_MCP_PREFIX = 'magpie:mcp:'
/** 「仅 MCP」网关 Key 的模型哨兵与权限标记：模型一律不可用，MCP 放行。 */
export const MAGPIE_MODELS_NONE = '__magpie_none__'
export const MAGPIE_MODELS_NONE_PERMISSION = 'magpie:models:none'
const MAGPIE_KEY_MCP_NONE = '-'
const MAGPIE_KEY_MCP_MAX_ENTRIES = 500

/** 是否为仅用于 MCP 的网关 Key（管理端创建的权限标记或历史模型哨兵，两处判同一口径）。 */
export function isMagpieMcpOnlyKey(
  allowedModels?: readonly string[] | null,
  permissions?: readonly string[] | null,
): boolean {
  if (
    Array.isArray(allowedModels) &&
    allowedModels.length === 1 &&
    allowedModels[0] === MAGPIE_MODELS_NONE
  ) {
    return true
  }
  return (permissions ?? []).some((p) => p === MAGPIE_MODELS_NONE_PERMISSION)
}

/** 仅 MCP Key 误调模型通道时的统一提示。 */
export function magpieMcpOnlyModelMessage(keyName?: string | null): string {
  return `${keyLabel(keyName)} 仅用于 MCP 服务，不能调用模型；如需模型调用请在网关 Key 设置里放开模型白名单`
}

/** 仅 MCP Key 误调模型通道时的标准错误体（errorCode=gateway_key_mcp_only）。 */
export function magpieMcpOnlyModelError(keyName?: string | null): {
  statusCode: number
  code: number
  errorCode: 'gateway_key_mcp_only'
  message: string
} {
  return {
    statusCode: 403,
    code: 403,
    errorCode: 'gateway_key_mcp_only',
    message: magpieMcpOnlyModelMessage(keyName),
  }
}

const SERVER_RE = /^[A-Za-z0-9][A-Za-z0-9_-]*$/

interface KeyMcpPolicy {
  /** 是否受白名单限制（空列表/未配置为 false，表示所有服务与工具都可用）。 */
  held: boolean
  /** 是否配置为 `-`（禁止任何 MCP 服务）。 */
  noMcp: boolean
  /** 清洗后的条目：`server` 或 `server/tool`。 */
  entries: string[]
}

function decodeStoredMcp(raw: string): { ok: true; value: unknown } | { ok: false } {
  try {
    return { ok: true, value: JSON.parse(decodeURIComponent(raw)) }
  } catch {
    try {
      return { ok: true, value: JSON.parse(raw) }
    } catch {
      return { ok: false }
    }
  }
}

function cleanEntry(raw: string): string | null {
  const entry = raw.trim()
  if (!entry) return null
  if (entry === MAGPIE_KEY_MCP_NONE) return MAGPIE_KEY_MCP_NONE
  const slash = entry.indexOf('/')
  const server = slash === -1 ? entry : entry.slice(0, slash)
  const tool = slash === -1 ? '' : entry.slice(slash + 1)
  if (!SERVER_RE.test(server)) return null
  if (slash !== -1) {
    if (!tool || tool.length > 128 || /\s/.test(tool)) return null
  }
  return entry
}

/**
 * 清洗管理端/存储中的 MCP 白名单。非法格式直接抛错（保存时由管理 API 拒绝）；
 * 条目上限 500；列了整台服务就丢掉其下的单工具条目；`-` 只在没有服务条目时保留。
 */
export function cleanKeyMcpList(input: readonly unknown[]): string[] {
  const out: string[] = []
  let none = false
  for (const item of input) {
    if (typeof item !== 'string') {
      throw new Error('MCP 白名单条目必须是字符串，例如 github 或 github/search_code')
    }
    const entry = cleanEntry(item)
    if (entry === null) {
      throw new Error(
        `MCP 白名单条目格式应为 <server> 或 <server>/<tool>，例如 ihui-magpie-search 或 ihui-magpie-artifacts/publish_artifact：${item}`,
      )
    }
    if (entry === MAGPIE_KEY_MCP_NONE) {
      none = true
      continue
    }
    if (!out.includes(entry)) out.push(entry)
  }
  const servers = new Set(out.filter((e) => !e.includes('/')))
  const cleaned = out.filter((e) => {
    if (!e.includes('/')) return true
    return !servers.has(e.slice(0, e.indexOf('/')))
  })
  if (cleaned.length > MAGPIE_KEY_MCP_MAX_ENTRIES) {
    throw new Error(`一个网关 Key 最多配置 ${MAGPIE_KEY_MCP_MAX_ENTRIES} 个 MCP 服务与工具`)
  }
  if (cleaned.length === 0 && none) return [MAGPIE_KEY_MCP_NONE]
  return cleaned
}

/** 从网关 Key permissions 读取 MCP 白名单；缺失/空列表为不限制，损坏配置按“全部禁止”fail-closed。 */
export function readKeyMcpPolicy(permissions?: readonly string[] | null): KeyMcpPolicy {
  const hit = (permissions ?? []).find(
    (p): p is string => typeof p === 'string' && p.startsWith(MAGPIE_KEY_MCP_PREFIX),
  )
  if (!hit) return { held: false, noMcp: false, entries: [] }
  const decoded = decodeStoredMcp(hit.slice(MAGPIE_KEY_MCP_PREFIX.length))
  if (!decoded.ok) return { held: true, noMcp: true, entries: [MAGPIE_KEY_MCP_NONE] }
  const raw = decoded.value
  if (raw === null || raw === undefined) return { held: false, noMcp: false, entries: [] }
  const list = Array.isArray(raw) ? raw : typeof raw === 'string' ? [raw] : null
  if (!list) return { held: true, noMcp: true, entries: [MAGPIE_KEY_MCP_NONE] }
  if (list.length === 0) return { held: false, noMcp: false, entries: [] }
  try {
    const entries = cleanKeyMcpList(list)
    if (entries.length === 0) return { held: false, noMcp: false, entries: [] }
    const noMcp = entries.length === 1 && entries[0] === MAGPIE_KEY_MCP_NONE
    return { held: true, noMcp, entries }
  } catch {
    return { held: true, noMcp: true, entries: [MAGPIE_KEY_MCP_NONE] }
  }
}

/** 该 Key 是否允许使用 server，以及是否放行它的全部工具。 */
export function keyMcpServerAllowed(
  policy: KeyMcpPolicy,
  server: string,
): { ok: boolean; every: boolean } {
  if (!policy.held) return { ok: true, every: true }
  if (policy.noMcp) return { ok: false, every: false }
  let ok = false
  for (const entry of policy.entries) {
    const slash = entry.indexOf('/')
    if (slash === -1) {
      if (entry === server) return { ok: true, every: true }
    } else if (entry.slice(0, slash) === server) {
      ok = true
    }
  }
  return { ok, every: false }
}

/** 该 Key 是否允许调用 server 的 tool。 */
export function keyMcpToolAllowed(policy: KeyMcpPolicy, server: string, tool: string): boolean {
  if (!policy.held) return true
  if (policy.noMcp) return false
  const state = keyMcpServerAllowed(policy, server)
  if (!state.ok) return false
  if (state.every) return true
  return policy.entries.includes(`${server}/${tool}`)
}

export function keyMcpNoMcp(policy: KeyMcpPolicy): boolean {
  return policy.held && policy.noMcp
}

function keyLabel(name?: string | null): string {
  const trimmed = String(name ?? '').trim()
  return trimmed ? `网关 Key "${trimmed}"` : '该网关 Key'
}

export function keyMcpNoMcpMessage(keyName?: string | null): string {
  return `${keyLabel(keyName)} 不能使用任何 MCP 服务：它只用于模型调用。请到网关 Key 设置里允许所需 MCP 服务`
}

export function keyMcpServerRefusedMessage(server: string, keyName?: string | null): string {
  return `${keyLabel(keyName)} 不能使用 MCP 服务 ${server}：请在网关 Key 设置里勾选允许的 MCP 服务`
}

export function keyMcpToolRefusedMessage(
  server: string,
  tool: string,
  keyName?: string | null,
): string {
  return `${keyLabel(keyName)} 不能使用 MCP 服务 ${server} 的工具 ${tool}：请在网关 Key 设置里勾选允许的 MCP 工具`
}

/**
 * 服务级门禁：不允许时直接写 403 并返回 false；调用方 `if (!keyMcpServerGate(...)) return`。
 * 未受 MCP 白名单限制的历史 Key 一律放行。
 */
export function keyMcpServerGate(
  permissions: readonly string[] | null | undefined,
  server: string,
  reply: FastifyReply,
  keyName?: string | null,
): boolean {
  const policy = readKeyMcpPolicy(permissions)
  if (keyMcpNoMcp(policy)) {
    reply.header('Cache-Control', 'no-store')
    void reply.status(403).send({ error: keyMcpNoMcpMessage(keyName), code: 'gateway_key_no_mcp' })
    return false
  }
  const state = keyMcpServerAllowed(policy, server)
  if (!state.ok) {
    reply.header('Cache-Control', 'no-store')
    void reply.status(403).send({
      error: keyMcpServerRefusedMessage(server, keyName),
      code: 'gateway_key_mcp_forbidden',
    })
    return false
  }
  return true
}

/**
 * 把 MCP 白名单套到 Streamable HTTP 配置上：
 * - tools/list：过滤掉不允许的工具；
 * - tools/call：dispatch 只认过滤后的 tools（未知工具 -32602），runTool 里再兜一层明确报错。
 */
export function applyKeyMcpPolicyToConfig<T extends StreamableMcpDispatchConfig>(
  cfg: T,
  server: string,
  permissions?: readonly string[] | null,
  keyName?: string | null,
): T {
  const policy = readKeyMcpPolicy(permissions)
  if (!policy.held) return cfg
  const serverState = keyMcpServerAllowed(policy, server)
  const tools = serverState.ok
    ? cfg.tools.filter((t) => keyMcpToolAllowed(policy, server, t.name))
    : []
  const baseRun = cfg.runTool
  return {
    ...cfg,
    tools,
    runTool: async (name, args) => {
      if (keyMcpNoMcp(policy)) throw new McpInvalidParamsError(keyMcpNoMcpMessage(keyName))
      if (!keyMcpServerAllowed(policy, server).ok) {
        throw new McpInvalidParamsError(keyMcpServerRefusedMessage(server, keyName))
      }
      if (!keyMcpToolAllowed(policy, server, name)) {
        throw new McpInvalidParamsError(keyMcpToolRefusedMessage(server, name, keyName))
      }
      return baseRun(name, args)
    },
  }
}

/** 自有 MCP 清单按 Key 白名单过滤：服务与服务内工具名都只留允许项。 */
export function filterOwnMcpServersForKey<T extends { name: string; tools: readonly string[] }>(
  servers: readonly T[],
  permissions?: readonly string[] | null,
): T[] {
  const policy = readKeyMcpPolicy(permissions)
  if (!policy.held) return [...servers]
  if (policy.noMcp) return []
  const out: T[] = []
  for (const server of servers) {
    const state = keyMcpServerAllowed(policy, server.name)
    if (!state.ok) continue
    if (state.every) {
      out.push(server)
      continue
    }
    out.push({
      ...server,
      tools: server.tools.filter((tool) => keyMcpToolAllowed(policy, server.name, tool)),
    })
  }
  return out
}

/** Library Hub 工具名形如 `<server>__<tool>`，按工具目录记录的真实 server/tool 判权。 */
export interface HubToolRef {
  def: StreamableMcpToolDefinition
  server: string
  tool: string
}

export function filterHubToolsForKey(
  refs: readonly HubToolRef[],
  permissions?: readonly string[] | null,
): StreamableMcpToolDefinition[] {
  const policy = readKeyMcpPolicy(permissions)
  if (!policy.held) return refs.map((r) => r.def)
  if (policy.noMcp) return []
  return refs.filter((r) => keyMcpToolAllowed(policy, r.server, r.tool)).map((r) => r.def)
}
