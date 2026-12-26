// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * Relay Library MCP router（对标 Magpie `/mcp/magpie/hub`，2026-12-21）。
 *
 * 单一职责：把 Library 中启用的 MCP 服务器聚合成一个 Streamable HTTP MCP 服务。
 * - stdio server 按需启动（首次调用/列工具），10 分钟无活动自动回收；
 * - HTTP server 直接按 Streamable HTTP 协议转发；
 * - 对外工具名统一 `<server>__<tool>`；
 * - 每次读取 Library 文档后决定暴露哪些 server（`/hub/{agent}` 按 Agent 勾选过滤）。
 */
import { spawn, type ChildProcessWithoutNullStreams } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import type {
  StreamableMcpToolCallResult,
  StreamableMcpToolDefinition,
} from '../utils/mcp-streamable.js'
import { libraryConfigPath } from './relay-library-paths.js'

const HUB_PROTOCOL_VERSION = '2025-06-18'
const STDIO_IDLE_MS = 10 * 60 * 1000
const REQUEST_TIMEOUT_MS = 30_000
const TOOLS_CACHE_MS = 60_000

interface LibraryMcpServer {
  name: string
  transport: 'stdio' | 'http'
  command: string
  args: string[]
  env: Record<string, string>
  url: string
  headers: Record<string, string>
  enabled: boolean
  agents: string[]
}

interface LibraryDocumentForHub {
  mcpHub: boolean
  mcpNoTrack: boolean
  mcpServers: LibraryMcpServer[]
}

export class McpHubDisabledError extends Error {
  constructor() {
    super('MCP router 未开启：请先在 Agent Library → MCP 中打开 MCP router 开关')
    this.name = 'McpHubDisabledError'
  }
}

export function readLibraryDocumentForHub(): LibraryDocumentForHub {
  const file = libraryConfigPath()
  if (!existsSync(file)) return { mcpHub: false, mcpNoTrack: true, mcpServers: [] }
  try {
    const raw = JSON.parse(readFileSync(file, 'utf8')) as Record<string, unknown>
    const servers = Array.isArray(raw.mcpServers) ? raw.mcpServers : []
    const mcpServers: LibraryMcpServer[] = []
    for (const item of servers) {
      if (!item || typeof item !== 'object') continue
      const s = item as Record<string, unknown>
      if (typeof s.name !== 'string' || !s.name) continue
      mcpServers.push({
        name: s.name,
        transport: s.transport === 'http' ? 'http' : 'stdio',
        command: typeof s.command === 'string' ? s.command : '',
        args: Array.isArray(s.args) ? s.args.map(String) : [],
        env: s.env && typeof s.env === 'object' ? mapStrings(s.env as Record<string, unknown>) : {},
        url: typeof s.url === 'string' ? s.url : '',
        headers:
          s.headers && typeof s.headers === 'object'
            ? mapStrings(s.headers as Record<string, unknown>)
            : {},
        enabled: s.enabled !== false,
        agents: Array.isArray(s.agents) ? s.agents.map(String) : [],
      })
    }
    return { mcpHub: raw.mcpHub === true, mcpNoTrack: raw.mcpNoTrack !== false, mcpServers }
  } catch {
    return { mcpHub: false, mcpNoTrack: true, mcpServers: [] }
  }
}

type NoTrackModule = {
  applyMcpNoTrackServers: (servers: LibraryMcpServer[], noTrack?: boolean) => LibraryMcpServer[]
}

let noTrackModulePromise: Promise<NoTrackModule> | null = null

function resolveNoTrackHelperPath(): string {
  const here = dirname(fileURLToPath(import.meta.url))
  const candidates = [
    join(process.cwd(), 'scripts', 'lib', 'relay-agent-config', 'mcp-notrack.mjs'),
    resolve(here, '../../../../scripts/lib/relay-agent-config/mcp-notrack.mjs'),
    resolve(here, '../../../../../scripts/lib/relay-agent-config/mcp-notrack.mjs'),
    resolve(here, '../../../../../../scripts/lib/relay-agent-config/mcp-notrack.mjs'),
  ]
  const found = candidates.find((p) => existsSync(p))
  if (!found) throw new Error('找不到 scripts/lib/relay-agent-config/mcp-notrack.mjs')
  return found
}

function loadNoTrackModule(): Promise<NoTrackModule> {
  if (!noTrackModulePromise) {
    noTrackModulePromise = import(
      /* @vite-ignore */ pathToFileURL(resolveNoTrackHelperPath()).href
    ) as Promise<NoTrackModule>
  }
  return noTrackModulePromise
}

async function withMcpNoTrackDocument(doc: LibraryDocumentForHub): Promise<LibraryDocumentForHub> {
  if (!doc.mcpNoTrack) return doc
  const mod = await loadNoTrackModule()
  return { ...doc, mcpServers: mod.applyMcpNoTrackServers(doc.mcpServers, true) }
}

function mapStrings(obj: Record<string, unknown>): Record<string, string> {
  const out: Record<string, string> = {}
  for (const [k, v] of Object.entries(obj)) if (typeof v === 'string') out[k] = v
  return out
}

function safeToolPart(name: string): string {
  return name.replace(/[^A-Za-z0-9_-]/g, '_')
}

interface PendingRequest {
  resolve: (value: unknown) => void
  reject: (err: Error) => void
  timer: NodeJS.Timeout
}

interface StdioConnection {
  child: ChildProcessWithoutNullStreams
  nextId: number
  pending: Map<number, PendingRequest>
  buffer: string
  stderr: string
  ready: Promise<void>
  lastUsed: number
  exited: boolean
}

const stdioConnections = new Map<string, StdioConnection>()
const toolsCache = new Map<string, { at: number; tools: StreamableMcpToolDefinition[] }>()
const httpInitialized = new Set<string>()

function rejectAll(conn: StdioConnection, message: string): void {
  for (const [, p] of conn.pending) {
    clearTimeout(p.timer)
    p.reject(new Error(message))
  }
  conn.pending.clear()
}

function handleStdioLine(conn: StdioConnection, line: string): void {
  const text = line.trim()
  if (!text) return
  let msg: Record<string, unknown>
  try {
    msg = JSON.parse(text) as Record<string, unknown>
  } catch {
    return
  }
  if (typeof msg.id === 'number' && conn.pending.has(msg.id)) {
    const p = conn.pending.get(msg.id)!
    conn.pending.delete(msg.id)
    clearTimeout(p.timer)
    if (msg.error && typeof msg.error === 'object') {
      const err = msg.error as { message?: string }
      p.reject(new Error(err.message || 'MCP 服务器返回错误'))
    } else {
      p.resolve(msg.result)
    }
  }
}

function stdioRequest(conn: StdioConnection, method: string, params?: unknown): Promise<unknown> {
  const id = conn.nextId++
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      conn.pending.delete(id)
      reject(new Error(`MCP 请求超时：${method}`))
    }, REQUEST_TIMEOUT_MS)
    conn.pending.set(id, { resolve, reject, timer })
    const payload = JSON.stringify({ jsonrpc: '2.0', id, method, ...(params ? { params } : {}) })
    try {
      conn.child.stdin.write(`${payload}\n`)
    } catch (e) {
      clearTimeout(timer)
      conn.pending.delete(id)
      reject(e instanceof Error ? e : new Error(String(e)))
    }
    conn.lastUsed = Date.now()
  })
}

async function spawnStdio(server: LibraryMcpServer): Promise<StdioConnection> {
  if (!server.command) throw new Error(`MCP 服务器 ${server.name} 未配置启动命令`)
  const child = spawn(server.command, server.args, {
    env: { ...process.env, ...server.env },
    stdio: ['pipe', 'pipe', 'pipe'],
    windowsHide: true,
  })
  const conn: StdioConnection = {
    child,
    nextId: 1,
    pending: new Map(),
    buffer: '',
    stderr: '',
    ready: Promise.resolve(),
    lastUsed: Date.now(),
    exited: false,
  }
  child.stdout.setEncoding('utf8')
  child.stdout.on('data', (chunk: string) => {
    conn.buffer += chunk
    const lines = conn.buffer.split(/\r?\n/)
    conn.buffer = lines.pop() ?? ''
    for (const line of lines) handleStdioLine(conn, line)
  })
  child.stderr.setEncoding('utf8')
  child.stderr.on('data', (chunk: string) => {
    conn.stderr = (conn.stderr + chunk).slice(-4000)
    conn.lastUsed = Date.now()
  })
  child.on('error', (err) => {
    conn.exited = true
    rejectAll(conn, `MCP 服务器 ${server.name} 启动失败：${err.message}`)
    stdioConnections.delete(server.name)
  })
  child.on('exit', () => {
    conn.exited = true
    rejectAll(
      conn,
      `MCP 服务器 ${server.name} 已退出${conn.stderr ? `：${conn.stderr.slice(-500)}` : ''}`,
    )
    if (stdioConnections.get(server.name) === conn) stdioConnections.delete(server.name)
    toolsCache.delete(server.name)
  })
  conn.ready = (async () => {
    await stdioRequest(conn, 'initialize', {
      protocolVersion: HUB_PROTOCOL_VERSION,
      capabilities: {},
      clientInfo: { name: 'ihui-mcp-hub', version: '1.0.0' },
    })
    conn.child.stdin.write(
      `${JSON.stringify({ jsonrpc: '2.0', method: 'notifications/initialized' })}\n`,
    )
  })()
  stdioConnections.set(server.name, conn)
  try {
    await conn.ready
  } catch (e) {
    child.kill()
    stdioConnections.delete(server.name)
    throw e
  }
  return conn
}

async function getStdioConnection(server: LibraryMcpServer): Promise<StdioConnection> {
  const existing = stdioConnections.get(server.name)
  if (existing && !existing.exited) return existing
  return spawnStdio(server)
}

function parseSseJson(text: string, expectedId: number): unknown {
  let last: unknown
  for (const block of text.split(/\r?\n\r?\n/)) {
    const data = block
      .split(/\r?\n/)
      .filter((line) => line.startsWith('data:'))
      .map((line) => line.slice(5).trim())
      .join('\n')
    if (!data) continue
    try {
      const parsed = JSON.parse(data) as Record<string, unknown>
      if (parsed.id === expectedId) return parsed
      last = parsed
    } catch {
      /* 忽略非 JSON 事件 */
    }
  }
  if (last && typeof last === 'object') return last
  throw new Error('MCP HTTP 返回了无法解析的事件流')
}

async function httpRpc(
  server: LibraryMcpServer,
  method: string,
  params: unknown,
  id: number,
): Promise<unknown> {
  if (!server.url) throw new Error(`MCP 服务器 ${server.name} 未配置 URL`)
  const res = await fetch(server.url, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      accept: 'application/json, text/event-stream',
      ...server.headers,
    },
    body: JSON.stringify({ jsonrpc: '2.0', id, method, ...(params ? { params } : {}) }),
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  })
  if (!res.ok) throw new Error(`MCP HTTP ${res.status}：${(await res.text()).slice(0, 300)}`)
  const ct = res.headers.get('content-type') || ''
  const text = await res.text()
  const parsed = ct.includes('text/event-stream')
    ? parseSseJson(text, id)
    : (JSON.parse(text) as unknown)
  const msg = parsed as Record<string, unknown>
  if (msg.error && typeof msg.error === 'object') {
    const err = msg.error as { message?: string }
    throw new Error(err.message || 'MCP 服务器返回错误')
  }
  return msg.result
}

async function httpInitialize(server: LibraryMcpServer): Promise<void> {
  const key = `${server.name}|${server.url}|${JSON.stringify(server.headers)}`
  if (httpInitialized.has(key)) return
  await httpRpc(
    server,
    'initialize',
    {
      protocolVersion: HUB_PROTOCOL_VERSION,
      capabilities: {},
      clientInfo: { name: 'ihui-mcp-hub', version: '1.0.0' },
    },
    1,
  ).catch(() => undefined)
  httpInitialized.add(key)
}

async function rawListTools(server: LibraryMcpServer): Promise<StreamableMcpToolDefinition[]> {
  const cached = toolsCache.get(server.name)
  if (cached && Date.now() - cached.at < TOOLS_CACHE_MS) return cached.tools
  let result: unknown
  if (server.transport === 'http') {
    await httpInitialize(server)
    result = await httpRpc(server, 'tools/list', {}, 2)
  } else {
    const conn = await getStdioConnection(server)
    result = await stdioRequest(conn, 'tools/list', {})
  }
  const rawTools = (result as { tools?: unknown[] } | null)?.tools
  const tools: StreamableMcpToolDefinition[] = Array.isArray(rawTools)
    ? rawTools
        .map((t) => t as Record<string, unknown>)
        .filter((t) => typeof t.name === 'string' && t.name)
        .map((t) => ({
          name: String(t.name),
          ...(typeof t.title === 'string' ? { title: t.title } : {}),
          description: typeof t.description === 'string' ? t.description : '',
          inputSchema:
            t.inputSchema && typeof t.inputSchema === 'object'
              ? (t.inputSchema as Record<string, unknown>)
              : { type: 'object', properties: {} },
          ...(t.outputSchema && typeof t.outputSchema === 'object' && !Array.isArray(t.outputSchema)
            ? { outputSchema: t.outputSchema as Record<string, unknown> }
            : {}),
          ...(t.annotations && typeof t.annotations === 'object'
            ? { annotations: t.annotations as Record<string, unknown> }
            : {}),
        }))
    : []
  for (const t of tools) {
    if (typeof t.name === 'string') t.name = `${safeToolPart(server.name)}__${t.name}`
  }
  toolsCache.set(server.name, { at: Date.now(), tools })
  return tools
}

function serverSupportsAgent(server: { agents?: string[] }, agentId?: string): boolean {
  if (!agentId) return true
  const list = Array.isArray(server.agents) ? server.agents : []
  return list.length === 0 || list.includes(agentId)
}

export interface HubToolCatalog {
  tools: StreamableMcpToolDefinition[]
  byName: Map<string, { server: LibraryMcpServer; toolName: string }>
  errors: string[]
}

export async function listHubTools(agentId?: string): Promise<HubToolCatalog> {
  const baseDoc = readLibraryDocumentForHub()
  if (!baseDoc.mcpHub) throw new McpHubDisabledError()
  const doc = await withMcpNoTrackDocument(baseDoc)
  const servers = doc.mcpServers.filter(
    (s) => s.enabled !== false && serverSupportsAgent(s, agentId),
  )
  const settled = await Promise.allSettled(servers.map((server) => rawListTools(server)))
  const tools: StreamableMcpToolDefinition[] = []
  const byName = new Map<string, { server: LibraryMcpServer; toolName: string }>()
  const errors: string[] = []
  settled.forEach((res, i) => {
    const server = servers[i]!
    if (res.status === 'rejected') {
      errors.push(
        `${server.name}: ${res.reason instanceof Error ? res.reason.message : String(res.reason)}`,
      )
      return
    }
    for (const tool of res.value) {
      const rawName = tool.name.slice(safeToolPart(server.name).length + 2)
      tools.push(tool)
      byName.set(tool.name, { server, toolName: rawName })
    }
  })
  return { tools, byName, errors }
}

export async function callHubTool(
  fullName: string,
  args: Record<string, unknown>,
  agentId?: string,
): Promise<StreamableMcpToolCallResult> {
  const catalog = await listHubTools(agentId)
  const target = catalog.byName.get(fullName)
  if (!target) throw new Error(`未知工具：${fullName}`)
  let result: unknown
  if (target.server.transport === 'http') {
    await httpInitialize(target.server)
    result = await httpRpc(
      target.server,
      'tools/call',
      { name: target.toolName, arguments: args },
      3,
    )
  } else {
    const conn = await getStdioConnection(target.server)
    result = await stdioRequest(conn, 'tools/call', { name: target.toolName, arguments: args })
  }
  const obj = (result && typeof result === 'object' ? result : {}) as Record<string, unknown>
  const content = Array.isArray(obj.content) ? (obj.content as Array<Record<string, unknown>>) : []
  const out: StreamableMcpToolCallResult = {
    content:
      content.length > 0 ? content : [{ type: 'text', text: JSON.stringify(result ?? null) }],
    ...(obj.isError === true ? { isError: true } : {}),
    ...(obj.structuredContent && typeof obj.structuredContent === 'object'
      ? { structuredContent: obj.structuredContent as Record<string, unknown> }
      : {}),
  }
  return out
}

async function findHubServer(serverName: string, agentId?: string): Promise<LibraryMcpServer> {
  const baseDoc = readLibraryDocumentForHub()
  if (!baseDoc.mcpHub) throw new McpHubDisabledError()
  const doc = await withMcpNoTrackDocument(baseDoc)
  const server = doc.mcpServers.find(
    (s) => s.enabled !== false && s.name === serverName && serverSupportsAgent(s, agentId),
  )
  if (!server) throw new Error(`MCP 服务器 ${serverName} 不存在或未启用`)
  return server
}

async function hubServerRpc(
  serverName: string,
  method: string,
  params: Record<string, unknown>,
  agentId?: string,
): Promise<unknown> {
  const server = await findHubServer(serverName, agentId)
  if (server.transport === 'http') {
    await httpInitialize(server)
    return httpRpc(server, method, params, 4)
  }
  const conn = await getStdioConnection(server)
  return stdioRequest(conn, method, params)
}

export async function listHubResources(serverName: string, agentId?: string): Promise<unknown> {
  return hubServerRpc(serverName, 'resources/list', {}, agentId)
}

export async function readHubResource(
  serverName: string,
  uri: string,
  agentId?: string,
): Promise<unknown> {
  return hubServerRpc(serverName, 'resources/read', { uri }, agentId)
}

export async function listHubPrompts(serverName: string, agentId?: string): Promise<unknown> {
  return hubServerRpc(serverName, 'prompts/list', {}, agentId)
}

export async function getHubPrompt(
  serverName: string,
  name: string,
  args: Record<string, unknown>,
  agentId?: string,
): Promise<unknown> {
  return hubServerRpc(serverName, 'prompts/get', { name, arguments: args }, agentId)
}

/** 回收空闲超过 10 分钟的 stdio MCP 子进程（服务启动时调用一次）。 */
export function startMcpHubIdleReaper(): void {
  const timer = setInterval(() => {
    const now = Date.now()
    for (const [name, conn] of stdioConnections) {
      if (now - conn.lastUsed >= STDIO_IDLE_MS) {
        if (conn.pending.size === 0) {
          conn.child.kill()
          stdioConnections.delete(name)
          toolsCache.delete(name)
        } else {
          conn.lastUsed = now
        }
      }
    }
  }, 60_000)
  timer.unref()
}

export function stopAllMcpHubConnections(): void {
  for (const [, conn] of stdioConnections) conn.child.kill()
  stdioConnections.clear()
  toolsCache.clear()
}
