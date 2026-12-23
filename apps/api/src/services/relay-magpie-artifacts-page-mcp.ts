/**
 * Artifacts 页面 `mcp` 服务端接口（2026-12-23 第 315 批）。
 *
 * - list 返回清单中确实在 Library 中启用的服务器及其列出的工具（不带 schema）与清单本身；
 * - describe 返回单个工具的 schema 与注解；
 * - call 按 Library 服务器名与原始工具名调用，复用 relay-mcp-hub 的连接与缓存；
 * - 每个制品每分钟最多 300 次调用；只在服务端检查清单、开关与速率；
 * - 本期不支持 `$file` 文件参数（页面运行时与外壳也会提前拒绝）。
 */
import {
  callHubTool,
  listHubTools,
  McpHubDisabledError,
  readLibraryDocumentForHub,
} from './relay-mcp-hub.js'
import {
  artifactMcpAllows,
  type ArtifactMcpManifest,
} from './relay-magpie-artifacts-mcp-manifest.js'

export const ARTIFACT_PAGE_MCP_RATE_MAX = 300
export const ARTIFACT_PAGE_MCP_INPUT_MAX = 1 << 20

export class ArtifactPageMcpError extends Error {
  code: string
  status: number
  server?: string
  extra?: Record<string, unknown>
  constructor(
    code: string,
    message: string,
    status = 400,
    server?: string,
    extra?: Record<string, unknown>,
  ) {
    super(message)
    this.name = 'ArtifactPageMcpError'
    this.code = code
    this.status = status
    this.server = server
    this.extra = extra
  }
}

interface McpToolInfo {
  name: string
  description: string
  annotations?: Record<string, boolean>
  inputSchema?: Record<string, unknown>
}

const rateBuckets = new Map<string, number[]>()
const ANNOTATION_KEYS = ['readOnlyHint', 'destructiveHint', 'idempotentHint', 'openWorldHint']

function toolAnnotations(raw: unknown): Record<string, boolean> | undefined {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined
  const rec = raw as Record<string, unknown>
  const out: Record<string, boolean> = {}
  for (const k of ANNOTATION_KEYS) {
    if (typeof rec[k] === 'boolean') out[k] = rec[k] as boolean
  }
  return Object.keys(out).length ? out : undefined
}

function hostName(name: string): string {
  return name.replace(/[^A-Za-z0-9_-]/g, '_')
}

function libraryServerOf(name: string, servers: string[]): string {
  if (servers.includes(name)) return name
  if (!name.startsWith('host:')) return ''
  const host = name.slice(5)
  if (!host) return ''
  if (servers.includes(host)) return host
  return servers.find((s) => hostName(s) === host) ?? ''
}

export function checkArtifactPageMcpRate(artifactId: string, now = Date.now()): void {
  const bucket = rateBuckets.get(artifactId) ?? []
  const cutoff = now - 60_000
  while (bucket.length && bucket[0]! <= cutoff) bucket.shift()
  if (bucket.length >= ARTIFACT_PAGE_MCP_RATE_MAX) {
    rateBuckets.set(artifactId, bucket)
    throw new ArtifactPageMcpError(
      'rate_limited',
      `a page makes at most ${ARTIFACT_PAGE_MCP_RATE_MAX} MCP calls a minute`,
      429,
      undefined,
      { retryable: true, retryAfterMs: 10_000 },
    )
  }
  bucket.push(now)
  rateBuckets.set(artifactId, bucket)
}

interface CatalogSnapshot {
  on: boolean
  servers: string[]
  toolsByLibrary: Map<string, McpToolInfo[]>
  fullNames: Map<string, string>
}

async function catalogSnapshot(): Promise<CatalogSnapshot> {
  const doc = readLibraryDocumentForHub()
  const servers = doc.mcpServers.filter((s) => s.enabled !== false).map((s) => s.name)
  if (!doc.mcpHub) return { on: false, servers, toolsByLibrary: new Map(), fullNames: new Map() }
  let catalog
  try {
    catalog = await listHubTools('')
  } catch (e) {
    if (e instanceof McpHubDisabledError) {
      return { on: false, servers, toolsByLibrary: new Map(), fullNames: new Map() }
    }
    throw new ArtifactPageMcpError(
      'upstream_error',
      e instanceof Error ? e.message : 'MCP router failed',
      502,
    )
  }
  const toolsByLibrary = new Map<string, McpToolInfo[]>()
  const fullNames = new Map<string, string>()
  for (const tool of catalog.tools) {
    const target = catalog.byName.get(tool.name)
    if (!target) continue
    const server = target.server.name
    const info: McpToolInfo = {
      name: target.toolName,
      description: typeof tool.description === 'string' ? tool.description : '',
      ...(toolAnnotations(tool.annotations)
        ? { annotations: toolAnnotations(tool.annotations) }
        : {}),
      ...(tool.inputSchema && typeof tool.inputSchema === 'object'
        ? { inputSchema: tool.inputSchema as Record<string, unknown> }
        : {}),
    }
    const list = toolsByLibrary.get(server) ?? []
    list.push(info)
    toolsByLibrary.set(server, list)
    fullNames.set(`${server}\0${target.toolName}`, tool.name)
  }
  return { on: true, servers, toolsByLibrary, fullNames }
}

function pageTool(tool: McpToolInfo, withSchema: boolean): Record<string, unknown> {
  return {
    name: tool.name,
    description: tool.description,
    ...(tool.annotations ? { annotations: tool.annotations } : {}),
    ...(withSchema ? { inputSchema: tool.inputSchema ?? { type: 'object', properties: {} } } : {}),
  }
}

export async function listArtifactPageMcp(manifest: ArtifactMcpManifest): Promise<{
  servers: Record<string, unknown>[]
  manifest: ArtifactMcpManifest['servers']
  off?: string
}> {
  const snap = await catalogSnapshot()
  const servers: Record<string, unknown>[] = []
  if (snap.on) {
    for (const entry of manifest.servers) {
      const libName = libraryServerOf(entry.server, snap.servers)
      if (!libName) continue
      const live = snap.toolsByLibrary.get(libName) ?? []
      const tools = live.filter((t) => entry.tools.includes(t.name)).map((t) => pageTool(t, false))
      servers.push({
        server: entry.server,
        kind: 'connector',
        authStatus: 'connected',
        tools,
      })
    }
  }
  return {
    servers,
    manifest: manifest.servers,
    ...(snap.on ? {} : { off: 'MCP router is off: turn on MCP router in Agent Library → MCP' }),
  }
}

async function requireManifestTarget(
  manifest: ArtifactMcpManifest,
  server: string,
  tool: string,
): Promise<{ snap: CatalogSnapshot; libName: string; fullName: string; info: McpToolInfo }> {
  if (!artifactMcpAllows(manifest, server, tool)) {
    throw new ArtifactPageMcpError(
      'not_in_manifest',
      `${server}'s ${tool} isn't in the page's manifest`,
      403,
      server,
    )
  }
  const snap = await catalogSnapshot()
  if (!snap.on) {
    throw new ArtifactPageMcpError(
      'server_not_connected',
      'MCP router is off: turn on MCP router in Agent Library → MCP',
      404,
      server,
    )
  }
  const libName = libraryServerOf(server, snap.servers)
  if (!libName) {
    throw new ArtifactPageMcpError(
      'server_not_connected',
      `no MCP server named ${server} in the Library: add it in Library → MCP`,
      404,
      server,
    )
  }
  const info = (snap.toolsByLibrary.get(libName) ?? []).find((t) => t.name === tool)
  const fullName = snap.fullNames.get(`${libName}\0${tool}`)
  if (!info || !fullName) {
    throw new ArtifactPageMcpError('bad_request', `${server} doesn't list ${tool} now`, 400, server)
  }
  return { snap, libName, fullName, info }
}

export async function describeArtifactPageMcp(
  manifest: ArtifactMcpManifest,
  server: string,
  tool: string,
): Promise<Record<string, unknown>> {
  const { info } = await requireManifestTarget(manifest, server, tool)
  return pageTool(info, true)
}

function containsFileArg(value: unknown): boolean {
  if (!value || typeof value !== 'object') return false
  if (Array.isArray(value)) return value.some(containsFileArg)
  const rec = value as Record<string, unknown>
  if (Object.prototype.hasOwnProperty.call(rec, '$file')) return true
  return Object.values(rec).some(containsFileArg)
}

export async function callArtifactPageMcp(
  artifactId: string,
  manifest: ArtifactMcpManifest,
  server: string,
  tool: string,
  input: unknown,
  watch: boolean,
): Promise<Record<string, unknown>> {
  const { fullName, info } = await requireManifestTarget(manifest, server, tool)
  if (watch && info.annotations?.readOnlyHint === false) {
    throw new ArtifactPageMcpError(
      'bad_request',
      `${tool} changes things (readOnlyHint false): call it with callTool, never watch it`,
      400,
      server,
    )
  }
  const args = input === undefined || input === null ? {} : input
  if (!args || typeof args !== 'object' || Array.isArray(args)) {
    throw new ArtifactPageMcpError('bad_request', "a tool's input is a JSON object", 400, server)
  }
  const json = JSON.stringify(args)
  if (Buffer.byteLength(json, 'utf8') > ARTIFACT_PAGE_MCP_INPUT_MAX) {
    throw new ArtifactPageMcpError('bad_request', "a call's input is at most 1 MiB", 400, server)
  }
  if (containsFileArg(args)) {
    throw new ArtifactPageMcpError(
      'capability_disabled',
      'file arguments ($file) are not served here: send the bytes inline, as base64',
      400,
      server,
    )
  }
  checkArtifactPageMcpRate(artifactId)
  let result
  try {
    result = await callHubTool(fullName, args as Record<string, unknown>, '')
  } catch (e) {
    throw new ArtifactPageMcpError(
      'server_unavailable',
      `the MCP server ${server} couldn't run ${tool}: ${e instanceof Error ? e.message : String(e)}`,
      502,
      server,
      { retryable: true },
    )
  }
  if (result.isError) {
    const first = Array.isArray(result.content)
      ? (result.content as { type?: string; text?: string }[]).find(
          (b) => b?.type === 'text' && typeof b.text === 'string' && b.text.trim(),
        )
      : undefined
    throw new ArtifactPageMcpError(
      'tool_error',
      first?.text?.trim().slice(0, 2000) || `${tool} failed`,
      200,
      server,
      { result },
    )
  }
  return {
    result,
    ...(info.annotations ? { annotations: info.annotations } : {}),
  }
}
