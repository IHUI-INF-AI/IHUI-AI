/**
 * Artifacts 页面 `mcp` 服务端接口（2026-12-23 第 315 批）。
 *
 * - list 返回清单中确实在 Library 中启用的服务器及其列出的工具（不带 schema）与清单本身；
 * - describe 返回单个工具的 schema 与注解；
 * - call 按 Library 服务器名与原始工具名调用，复用 relay-mcp-hub 的连接与缓存；
 * - 每个制品每分钟最多 300 次调用；只在服务端检查清单、开关与速率；
 * - call 的输入按上游契约解析 `{"$file": ...}`：可读本制品资源（assets）或经外壳同意后读项目文件（files），默认按内容是否 UTF-8 文本选择编码。
 */
import * as fs from 'node:fs/promises'
import { mimeOfFile } from '@ihui/shared/utils/file-mime'
import {
  callHubTool,
  getHubPrompt,
  listHubPrompts,
  listHubResources,
  listHubTools,
  McpHubDisabledError,
  readHubResource,
  readLibraryDocumentForHub,
} from './relay-mcp-hub.js'
import {
  artifactMcpAllServers,
  artifactMcpAllows,
  artifactMcpAllowsPrompts,
  artifactMcpAllowsResources,
  artifactMcpServerOf,
  type ArtifactMcpManifest,
  type ArtifactMcpServer,
} from './relay-magpie-artifacts-mcp-manifest.js'
import { ArtifactFilesError, runArtifactFilesOp } from './relay-magpie-artifacts-files.js'
import {
  endpointConfigOfVersion,
  invokeArtifactEndpoint,
  matchEndpointPath,
} from './relay-magpie-artifacts-endpoints.js'
import { readArtifactMeta } from './relay-magpie-artifacts.js'
import { openArtifactAsset } from './relay-magpie-artifacts-runtime.js'

export const ARTIFACT_PAGE_MCP_RATE_MAX = 300
export const ARTIFACT_PAGE_MCP_INPUT_MAX = 1 << 20
export const ARTIFACT_PAGE_MCP_FILE_MAX = 10 << 20
export const ARTIFACT_PAGE_MCP_FILES_CONSENT = 'files_consent_required'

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
  outputSchema?: Record<string, unknown>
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
      ...(tool.outputSchema && typeof tool.outputSchema === 'object'
        ? { outputSchema: tool.outputSchema as Record<string, unknown> }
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
    ...(withSchema ? { inputSchema: tool.inputSchema ?? { type: 'object' } } : {}),
    ...(withSchema && tool.outputSchema ? { outputSchema: tool.outputSchema } : {}),
  }
}

interface ArtifactEndpointTool {
  info: McpToolInfo
  method: string
  path: string
}

interface ResolvedArtifactServer {
  targetId: string
  version: number
  cfg: ReturnType<typeof endpointConfigOfVersion>
  tools: ArtifactEndpointTool[]
}

function artifactEndpointToolName(method: string, epPath: string, opSpec: unknown): string {
  const op =
    opSpec && typeof opSpec === 'object' && !Array.isArray(opSpec)
      ? (opSpec as Record<string, unknown>)
      : {}
  if (typeof op.operationId === 'string' && op.operationId !== '') {
    return op.operationId.replace(/[^A-Za-z0-9_-]/g, '_')
  }
  let slug = epPath.replace(/^\/+|\/+$/g, '')
  if (!slug) slug = 'root'
  slug = slug.replace(/[^A-Za-z0-9_-]/g, '_')
  return `${method.toLowerCase()}_${slug}`
}

async function resolveArtifactServerEndpoints(
  decl: ArtifactMcpServer,
  schemas: boolean,
): Promise<ResolvedArtifactServer | null> {
  const targetId = decl.artifact || decl.server
  let meta
  try {
    meta = await readArtifactMeta(targetId)
  } catch {
    return null
  }
  const version = meta.versions[meta.versions.length - 1]
  if (!version || !version.capabilities?.endpoints) return null
  let cfg: ReturnType<typeof endpointConfigOfVersion>
  try {
    cfg = endpointConfigOfVersion(version)
  } catch {
    return null
  }
  const out: ResolvedArtifactServer = { targetId, version: version.n, cfg, tools: [] }
  const named = new Set<string>()
  for (const epPath of Object.keys(cfg.paths).sort()) {
    const ops = cfg.paths[epPath] ?? {}
    for (const methodKey of Object.keys(ops).sort()) {
      const rawOp = ops[methodKey]
      const method = methodKey.toUpperCase()
      const name = artifactEndpointToolName(method, epPath, rawOp)
      if (named.has(name) || !decl.tools.includes(name)) continue
      named.add(name)
      const op =
        rawOp && typeof rawOp === 'object' && !Array.isArray(rawOp)
          ? (rawOp as Record<string, unknown>)
          : {}
      const summary = typeof op.summary === 'string' ? op.summary : ''
      const desc = typeof op.description === 'string' ? op.description : ''
      const description = summary || desc || `${method} ${epPath}`
      const info: McpToolInfo = {
        name,
        description,
        annotations: { readOnlyHint: method === 'GET' },
        ...(schemas
          ? {
              inputSchema: {
                type: 'object',
                properties: { params: { type: 'object' }, query: { type: 'object' }, body: {} },
              },
            }
          : {}),
      }
      out.tools.push({ info, method, path: epPath })
    }
  }
  return out
}

function endpointText(v: unknown): string | undefined {
  if (typeof v === 'string') return v
  if (typeof v === 'number') return String(v)
  if (typeof v === 'boolean') return v ? 'true' : 'false'
  return undefined
}

function buildArtifactEndpointPath(
  cfg: ResolvedArtifactServer['cfg'],
  method: string,
  tmpl: string,
  param: (name: string) => string | undefined,
): string {
  const clean = tmpl.length > 1 && tmpl.endsWith('/') ? tmpl.slice(0, -1) : tmpl
  const segs = clean.replace(/^\//, '').split('/')
  for (let i = 0; i < segs.length; i++) {
    const seg = segs[i]!
    if (seg.length > 2 && seg.startsWith('{') && seg.endsWith('}')) {
      const name = seg.slice(1, -1)
      const v = param(name)
      if (v === undefined || v === '') {
        throw new ArtifactPageMcpError('bad_request', `${method} ${tmpl} needs ${name}`)
      }
      let plain = v
      try {
        plain = decodeURIComponent(v)
      } catch {
        // 非法转义按原值检查
      }
      if (/[/\\?#]/.test(v + plain) || plain === '.' || plain === '..') {
        throw new ArtifactPageMcpError(
          'bad_request',
          `${method} ${tmpl}: ${JSON.stringify(v)} can't be its ${name}`,
        )
      }
      segs[i] = v
    }
  }
  const p = '/' + segs.join('/')
  const match = matchEndpointPath(cfg.paths, method, p)
  if (!match.matched || match.template !== tmpl) {
    throw new ArtifactPageMcpError('bad_request', `${method} ${p} is another endpoint than ${tmpl}`)
  }
  return p
}

function asPlainInput(input: unknown): Record<string, unknown> {
  if (input === undefined || input === null) return {}
  if (typeof input !== 'object' || Array.isArray(input)) {
    throw new ArtifactPageMcpError('bad_request', "a tool's input is a JSON object")
  }
  return input as Record<string, unknown>
}

export async function listArtifactPageMcp(manifest: ArtifactMcpManifest): Promise<{
  servers: Record<string, unknown>[]
  manifest: Record<string, unknown>[]
  off?: string
}> {
  const snap = await catalogSnapshot()
  const servers: Record<string, unknown>[] = []
  const allDecls = artifactMcpAllServers(manifest)
  if (snap.on) {
    for (const entry of manifest.servers) {
      if (entry.kind === 'artifact') continue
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
    for (const entry of allDecls) {
      if (entry.kind !== 'artifact') continue
      const resolved = await resolveArtifactServerEndpoints(entry, false)
      if (!resolved) continue
      servers.push({
        server: entry.server,
        kind: 'artifact',
        authStatus: 'connected',
        tools: resolved.tools.map((t) => pageTool(t.info, false)),
      })
    }
  }
  const asked: Record<string, unknown>[] = []
  for (const decl of allDecls) {
    const item: Record<string, unknown> = { ...decl }
    if (decl.kind === 'artifact') {
      try {
        const meta = await readArtifactMeta(decl.artifact || decl.server)
        if (meta.title) item.title = meta.title
      } catch {
        // 目标尚未创建或不可读：仍把它写在清单里，调用时再报 server_not_connected
      }
    }
    asked.push(item)
  }
  return {
    servers,
    manifest: asked,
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
  const decl = artifactMcpServerOf(manifest, server)
  if (!artifactMcpAllows(manifest, server, tool)) {
    throw new ArtifactPageMcpError(
      'not_in_manifest',
      `${server}'s ${tool} isn't in the page's manifest`,
      403,
      server,
    )
  }
  if (decl?.kind === 'artifact') {
    const resolved = await resolveArtifactServerEndpoints(decl, true)
    if (!resolved) {
      throw new ArtifactPageMcpError(
        'server_not_connected',
        `target artifact ${decl.artifact || decl.server} is not found or does not declare endpoints`,
        404,
        server,
      )
    }
    const target = resolved.tools.find((t) => t.info.name === tool)
    if (!target) {
      throw new ArtifactPageMcpError(
        'bad_request',
        `${server} does not expose tool ${tool}`,
        400,
        server,
      )
    }
    return pageTool(target.info, true)
  }
  const { info } = await requireManifestTarget(manifest, server, tool)
  return pageTool(info, true)
}

async function requireManifestServer(
  manifest: ArtifactMcpManifest,
  server: string,
  kind?: 'resources' | 'prompts',
): Promise<{ snap: CatalogSnapshot; libName: string }> {
  const decl = artifactMcpServerOf(manifest, server)
  if (!decl) {
    throw new ArtifactPageMcpError(
      'not_in_manifest',
      `${server} isn't in the page's manifest`,
      403,
      server,
    )
  }
  if (kind && decl.kind === 'artifact') {
    throw new ArtifactPageMcpError(
      'not_in_manifest',
      `${server} is another artifact, which has tools only, no ${kind}`,
      403,
      server,
    )
  }
  if (
    (kind === 'resources' && !artifactMcpAllowsResources(manifest, server)) ||
    (kind === 'prompts' && !artifactMcpAllowsPrompts(manifest, server))
  ) {
    throw new ArtifactPageMcpError(
      'not_in_manifest',
      `the page's manifest doesn't say it uses ${server}'s ${kind}: declare "${kind}": true beside its tools`,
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
  return { snap, libName }
}

async function hubResourceCall(
  artifactId: string,
  server: string,
  label: string,
  run: () => Promise<unknown>,
): Promise<Record<string, unknown>> {
  checkArtifactPageMcpRate(artifactId)
  let result: unknown
  try {
    result = await run()
  } catch (e) {
    throw new ArtifactPageMcpError(
      'server_unavailable',
      `the MCP server ${server} couldn't run ${label}: ${e instanceof Error ? e.message : String(e)}`,
      502,
      server,
      { retryable: true },
    )
  }
  return { result: result === undefined ? {} : result }
}

export async function listArtifactPageResources(
  artifactId: string,
  manifest: ArtifactMcpManifest,
  server: string,
): Promise<Record<string, unknown>> {
  const { libName } = await requireManifestServer(manifest, server, 'resources')
  return hubResourceCall(artifactId, server, 'list_resources', () => listHubResources(libName, ''))
}

export async function readArtifactPageResource(
  artifactId: string,
  manifest: ArtifactMcpManifest,
  server: string,
  uri: string,
): Promise<Record<string, unknown>> {
  if (typeof uri !== 'string' || !uri) {
    throw new ArtifactPageMcpError('bad_request', 'server and uri are strings', 400, server)
  }
  const { libName } = await requireManifestServer(manifest, server, 'resources')
  return hubResourceCall(artifactId, server, 'read_resource', () =>
    readHubResource(libName, uri, ''),
  )
}

export async function listArtifactPagePrompts(
  artifactId: string,
  manifest: ArtifactMcpManifest,
  server: string,
): Promise<Record<string, unknown>> {
  const { libName } = await requireManifestServer(manifest, server, 'prompts')
  return hubResourceCall(artifactId, server, 'list_prompts', () => listHubPrompts(libName, ''))
}

export async function getArtifactPagePrompt(
  artifactId: string,
  manifest: ArtifactMcpManifest,
  server: string,
  prompt: string,
  input: unknown,
): Promise<Record<string, unknown>> {
  if (typeof prompt !== 'string' || !prompt) {
    throw new ArtifactPageMcpError('bad_request', 'server and prompt name are strings', 400, server)
  }
  let args: Record<string, unknown>
  if (input === undefined || input === null) args = {}
  else if (typeof input !== 'object' || Array.isArray(input)) {
    throw new ArtifactPageMcpError('bad_request', 'prompt arguments are a JSON object', 400, server)
  } else {
    args = input as Record<string, unknown>
  }
  if (Buffer.byteLength(JSON.stringify(args), 'utf8') > ARTIFACT_PAGE_MCP_INPUT_MAX) {
    throw new ArtifactPageMcpError('bad_request', 'prompt arguments are at most 1 MiB', 400, server)
  }
  const { libName } = await requireManifestServer(manifest, server, 'prompts')
  return hubResourceCall(artifactId, server, 'get_prompt', () =>
    getHubPrompt(libName, prompt, args, ''),
  )
}

export interface ArtifactPageMcpFileContext {
  hasAssets: boolean
  filesDir?: string
  filesAllowed?: boolean
  env?: NodeJS.ProcessEnv
}

function fileArgError(code: string, message: string, server: string, status = 400) {
  return new ArtifactPageMcpError(code, message, status, server)
}

function blobIdOf(raw: string): string {
  return raw.startsWith('/_blob/') ? raw.slice('/_blob/'.length) : raw
}

function isUtf8Text(data: Buffer): boolean {
  if (data.includes(0)) return false
  const decoded = data.toString('utf8')
  return Buffer.from(decoded, 'utf8').equals(data)
}

async function loadMcpFileArg(
  artifactId: string,
  ctx: ArtifactPageMcpFileContext,
  marker: unknown,
  server: string,
): Promise<unknown> {
  let assetId = ''
  let relPath = ''
  let encoding = ''
  if (typeof marker === 'string') {
    assetId = blobIdOf(marker)
  } else if (marker && typeof marker === 'object' && !Array.isArray(marker)) {
    const obj = marker as Record<string, unknown>
    if (typeof obj.asset === 'string') assetId = blobIdOf(obj.asset)
    if (typeof obj.assetId === 'string' && !assetId) assetId = blobIdOf(obj.assetId)
    if (typeof obj.path === 'string') relPath = obj.path
    if (typeof obj.encoding === 'string') encoding = obj.encoding
  } else {
    throw fileArgError(
      'bad_request',
      '$file takes an asset id or {asset | path, encoding?}',
      server,
    )
  }
  if ((assetId === '') === (relPath === '')) {
    throw fileArgError(
      'bad_request',
      '$file takes either an asset id or a project file path',
      server,
    )
  }
  if (encoding && encoding !== 'utf8' && encoding !== 'base64' && encoding !== 'dataUrl') {
    throw fileArgError('bad_request', '$file encoding is utf8, base64 or dataUrl', server)
  }
  let data: Buffer
  let contentType: string
  if (assetId) {
    if (!ctx.hasAssets) {
      throw fileArgError(
        'capability_disabled',
        'asset $file arguments require the assets capability',
        server,
        403,
      )
    }
    const opened = await openArtifactAsset(assetId, ctx.env)
    if (!opened || opened.artifactId !== artifactId) {
      throw fileArgError('bad_request', 'no such asset on this artifact', server)
    }
    if (opened.asset.size > ARTIFACT_PAGE_MCP_FILE_MAX) {
      throw fileArgError(
        'bad_request',
        `asset is over ${ARTIFACT_PAGE_MCP_FILE_MAX >> 20} MiB`,
        server,
      )
    }
    try {
      data = await fs.readFile(opened.absolutePath)
    } catch {
      throw fileArgError('upstream_error', "the asset couldn't be read", server, 502)
    }
    contentType = opened.asset.contentType || 'application/octet-stream'
  } else {
    if (!ctx.filesDir) {
      throw fileArgError(
        'capability_disabled',
        'project file $file arguments require the files capability',
        server,
        403,
      )
    }
    if (!ctx.filesAllowed) {
      throw fileArgError(
        ARTIFACT_PAGE_MCP_FILES_CONSENT,
        "the viewer hasn't allowed this page to read the project files",
        server,
        403,
      )
    }
    try {
      const out = await runArtifactFilesOp(ctx.filesDir, { op: 'read', path: relPath })
      const read = out.read
      if (!read) throw fileArgError('bad_request', "project file couldn't be read", server)
      if (read.size > ARTIFACT_PAGE_MCP_FILE_MAX) {
        throw fileArgError(
          'bad_request',
          `project file is over ${ARTIFACT_PAGE_MCP_FILE_MAX >> 20} MiB`,
          server,
        )
      }
      data = read.bytes
    } catch (e) {
      if (e instanceof ArtifactPageMcpError) throw e
      if (e instanceof ArtifactFilesError) {
        const msg = e.code === 'not_found' ? `no such project file: ${relPath}` : e.message
        throw fileArgError('bad_request', msg, server)
      }
      throw fileArgError('bad_request', "project file couldn't be read", server)
    }
    contentType = mimeOfFile(relPath)
  }
  if (!encoding) {
    const textual =
      (contentType.startsWith('text/') || contentType.startsWith('application/json')) &&
      isUtf8Text(data)
    encoding = textual ? 'utf8' : 'base64'
  }
  if (encoding === 'utf8') return data.toString('utf8')
  if (encoding === 'dataUrl') {
    const ct = contentType.split(';')[0]?.trim() || 'application/octet-stream'
    return `data:${ct};base64,${data.toString('base64')}`
  }
  return data.toString('base64')
}

export async function resolveArtifactPageMcpFileArgs(
  artifactId: string,
  rawInput: unknown,
  ctx: ArtifactPageMcpFileContext,
  server: string,
): Promise<unknown> {
  const walk = async (node: unknown, depth: number): Promise<unknown> => {
    if (depth > 64) throw fileArgError('bad_request', 'input nests too deep', server)
    if (Array.isArray(node)) {
      const out: unknown[] = []
      for (const item of node) out.push(await walk(item, depth + 1))
      return out
    }
    if (node && typeof node === 'object') {
      const rec = node as Record<string, unknown>
      const keys = Object.keys(rec)
      if (keys.length === 1 && keys[0] === '$file') {
        if (!ctx.hasAssets && !ctx.filesDir) {
          throw fileArgError(
            'capability_disabled',
            'file arguments need assets or files declared on this artifact',
            server,
            403,
          )
        }
        return loadMcpFileArg(artifactId, ctx, rec.$file, server)
      }
      const out: Record<string, unknown> = {}
      for (const key of keys) out[key] = await walk(rec[key], depth + 1)
      return out
    }
    return node
  }
  return walk(rawInput, 0)
}

async function callArtifactServerEndpoint(
  artifactId: string,
  decl: ArtifactMcpServer,
  server: string,
  tool: string,
  input: unknown,
  watch: boolean,
): Promise<Record<string, unknown>> {
  const resolved = await resolveArtifactServerEndpoints(decl, false)
  if (!resolved) {
    throw new ArtifactPageMcpError(
      'server_not_connected',
      `target artifact ${decl.artifact || decl.server} is not found or does not declare endpoints`,
      404,
      server,
    )
  }
  const target = resolved.tools.find((t) => t.info.name === tool)
  if (!target) {
    throw new ArtifactPageMcpError(
      'bad_request',
      `${server} does not expose tool ${tool}`,
      400,
      server,
    )
  }
  if (watch && target.method !== 'GET') {
    throw new ArtifactPageMcpError(
      'bad_request',
      `${tool} changes things (readOnlyHint false): call it with callTool, never watch it`,
      400,
      server,
    )
  }
  const inp = asPlainInput(input)
  if (Buffer.byteLength(JSON.stringify(inp), 'utf8') > ARTIFACT_PAGE_MCP_INPUT_MAX) {
    throw new ArtifactPageMcpError('bad_request', "a call's input is at most 1 MiB", 400, server)
  }
  const params: Record<string, unknown> = {}
  if (
    Object.prototype.hasOwnProperty.call(inp, 'params') &&
    inp.params &&
    typeof inp.params === 'object' &&
    !Array.isArray(inp.params)
  ) {
    Object.assign(params, inp.params as Record<string, unknown>)
  }
  let query: Record<string, string> | undefined
  if (
    Object.prototype.hasOwnProperty.call(inp, 'query') &&
    inp.query &&
    typeof inp.query === 'object' &&
    !Array.isArray(inp.query)
  ) {
    query = {}
    for (const [k, v] of Object.entries(inp.query as Record<string, unknown>)) {
      const text = endpointText(v)
      if (text === undefined) {
        throw new ArtifactPageMcpError(
          'bad_request',
          `query's ${k} is text, a number or true or false`,
          400,
          server,
        )
      }
      query[k] = text
    }
  }
  const targetPath = buildArtifactEndpointPath(resolved.cfg, target.method, target.path, (name) =>
    Object.prototype.hasOwnProperty.call(params, name)
      ? endpointText(params[name])
      : endpointText(inp[name]),
  )
  let body: unknown
  if (Object.prototype.hasOwnProperty.call(inp, 'body')) body = inp.body
  else if (target.method !== 'GET' && Object.keys(inp).length > 0) body = inp
  checkArtifactPageMcpRate(artifactId)
  let res
  try {
    res = await invokeArtifactEndpoint(resolved.targetId, resolved.version, {
      method: target.method,
      path: targetPath,
      ...(query && Object.keys(query).length ? { query } : {}),
      ...(body !== undefined ? { body } : {}),
    })
  } catch (e) {
    throw new ArtifactPageMcpError(
      'tool_error',
      `${target.method} ${target.path} failed: ${e instanceof Error ? e.message : String(e)}`,
      502,
      server,
    )
  }
  const out =
    res.body !== undefined ? res.body : res.bodyBase64 !== undefined ? res.bodyBase64 : null
  const text = JSON.stringify(out)
  return {
    annotations: target.info.annotations,
    result: {
      structuredContent: out,
      content: [{ type: 'text', text: text === undefined ? 'null' : text }],
      isError: res.status >= 400,
    },
  }
}

export async function callArtifactPageMcp(
  artifactId: string,
  manifest: ArtifactMcpManifest,
  server: string,
  tool: string,
  input: unknown,
  watch: boolean,
  files?: ArtifactPageMcpFileContext,
): Promise<Record<string, unknown>> {
  if (!artifactMcpAllows(manifest, server, tool)) {
    throw new ArtifactPageMcpError(
      'not_in_manifest',
      `${server}'s ${tool} isn't in the page's manifest`,
      403,
      server,
    )
  }
  const decl = artifactMcpServerOf(manifest, server)
  if (decl?.kind === 'artifact') {
    return callArtifactServerEndpoint(artifactId, decl, server, tool, input, watch)
  }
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
  const ctx: ArtifactPageMcpFileContext = files ?? { hasAssets: false }
  const resolved = json.includes('"$file"')
    ? await resolveArtifactPageMcpFileArgs(artifactId, args, ctx, server)
    : args
  checkArtifactPageMcpRate(artifactId)
  let result
  try {
    result = await callHubTool(fullName, resolved as Record<string, unknown>, '')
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
