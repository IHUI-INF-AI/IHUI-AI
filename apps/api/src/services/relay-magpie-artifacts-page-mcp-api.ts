/**
 * Magpie Artifacts `mcp` HTTP 入口（2026-12-23 第 315 批）。
 *
 * POST /a/<ref>/_api/mcp 只接受本机回环请求与外壳令牌：
 * - {op:"list"} 返回 {servers, manifest, off?}；
 * - {op:"list_resources"|"list_prompts", server} 返回该服务器资源/提示清单；
 * - {op:"read_resource", server, uri} 与 {op:"get_prompt", server, prompt, input?} 返回读取结果；
 * - {op:"describe", server, tool} 返回工具 schema 与注解；
 * - {op:"call", server, tool, input, watch?} 返回 {result, annotations?}；
 * - 除 list 外必须带 {allowed}：查看器外壳带上其按清单范围批准的授权，服务端复核工具/资源/提示是否在授权内；
 *   缺少 allowed、形状非法或范围不足一律拒绝（不足返回 approval_required）；
 * - 错误体 {error:{code,message,server?,...}}，状态码按错误类型映射。
 */
import type { FastifyReply, FastifyRequest } from 'fastify'
import {
  ArtifactPageMcpError,
  callArtifactPageMcp,
  describeArtifactPageMcp,
  getArtifactPagePrompt,
  listArtifactPageMcp,
  listArtifactPagePrompts,
  listArtifactPageResources,
  readArtifactPageResource,
} from './relay-magpie-artifacts-page-mcp.js'
import {
  artifactMcpServerOf,
  readArtifactMcpManifest,
  type ArtifactMcpServer,
} from './relay-magpie-artifacts-mcp-manifest.js'
import { parseArtifactRef, readArtifactMeta } from './relay-magpie-artifacts.js'
import { verifyArtifactShellToken } from './relay-magpie-artifacts-runtime.js'

function loopback(request: FastifyRequest): boolean {
  const h = (request.hostname || '').toLowerCase().replace(/^\[|\]$/g, '')
  return h === 'localhost' || h === '127.0.0.1' || h === '::1'
}

function parseBody(request: FastifyRequest): Record<string, unknown> {
  const raw = Buffer.isBuffer(request.body)
    ? request.body
    : typeof request.body === 'string'
      ? Buffer.from(request.body, 'utf8')
      : Buffer.alloc(0)
  if (raw.length > (1 << 20) + (32 << 10)) {
    throw new ArtifactPageMcpError(
      'bad_request',
      'a call is a JSON object, its input at most 1 MiB',
    )
  }
  try {
    const parsed = JSON.parse(raw.toString('utf8')) as unknown
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      throw new Error('not an object')
    }
    return parsed as Record<string, unknown>
  } catch {
    throw new ArtifactPageMcpError(
      'bad_request',
      'a call is a JSON object, its input at most 1 MiB',
    )
  }
}

function errorReply(reply: FastifyReply, e: unknown) {
  let status = 500
  let code = 'unavailable'
  let message = 'mcp failed'
  let server: string | undefined
  let extra: Record<string, unknown> = {}
  if (e instanceof ArtifactPageMcpError) {
    status = e.status
    code = e.code
    message = e.message
    server = e.server
    extra = e.extra ?? {}
  }
  const error: Record<string, unknown> = { code, message }
  if (server) error.server = server
  Object.assign(error, extra)
  return reply
    .status(status)
    .header('Content-Type', 'application/json; charset=utf-8')
    .header('Cache-Control', 'no-store')
    .header('X-Content-Type-Options', 'nosniff')
    .send(JSON.stringify({ error }))
}

function checkAllowed(
  raw: unknown,
  op: string,
  server: string,
  decl: ArtifactMcpServer | undefined,
  tool?: string,
): void {
  if (raw === undefined || raw === null) {
    throw new ArtifactPageMcpError(
      'approval_required',
      "the viewer hasn't allowed " + server + ' for this page',
      403,
      server,
      { retryable: true },
    )
  }
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    throw new ArtifactPageMcpError('bad_request', 'allowed must be a scope object', 400, server)
  }
  const a = raw as Record<string, unknown>
  const deny = (what: string) => {
    throw new ArtifactPageMcpError(
      'approval_required',
      "the viewer hasn't allowed " + what + ' for this page',
      403,
      server,
      { retryable: true },
    )
  }
  const expectedArtifact = decl?.kind === 'artifact'
  const allowedKind = a.kind === 'artifact' ? 'artifact' : 'connector'
  if ((allowedKind === 'artifact') !== expectedArtifact) {
    deny(server)
  }
  if (expectedArtifact) {
    const expectedTarget = decl?.artifact || decl?.server || server
    if (a.artifact !== expectedTarget) deny(server)
  } else if (typeof a.artifact === 'string' && a.artifact !== '') {
    deny(server)
  }
  if (op === 'call' || op === 'describe') {
    if (tool && (!Array.isArray(a.tools) || !a.tools.includes(tool))) {
      deny(server + "'s " + tool)
    }
  } else if (op === 'list_resources' || op === 'read_resource') {
    if (a.resources !== true) deny(server + "'s resources")
  } else if (op === 'list_prompts' || op === 'get_prompt') {
    if (a.prompts !== true) deny(server + "'s prompts")
  }
}

export async function handleArtifactPageMcp(
  request: FastifyRequest,
  reply: FastifyReply,
  refSeg: string,
) {
  try {
    if (!loopback(request)) {
      throw new ArtifactPageMcpError(
        'not_granted',
        'MCP tools are reached from this computer only',
        403,
      )
    }
    const body = parseBody(request)
    const ref = parseArtifactRef(refSeg)
    if (!ref) throw new ArtifactPageMcpError('not_granted', 'no such artifact here', 403)
    const token = typeof body.t === 'string' ? body.t : ''
    if (!(await verifyArtifactShellToken(ref.id, token))) {
      throw new ArtifactPageMcpError(
        'not_granted',
        "MCP tools are called from the artifact's viewer shell",
        403,
      )
    }
    let meta
    try {
      meta = await readArtifactMeta(ref.id)
    } catch {
      throw new ArtifactPageMcpError('not_granted', 'the artifact is gone', 404)
    }
    const n = ref.version || meta.versions[meta.versions.length - 1]?.n || 0
    const version = meta.versions.find((v) => v.n === n)
    const manifest = readArtifactMcpManifest(version?.capabilities)
    if (!manifest) {
      throw new ArtifactPageMcpError(
        'not_granted',
        "this version of the page doesn't declare mcp",
        403,
      )
    }
    const hasFileCapability = (key: string): boolean =>
      !!version?.capabilities && Object.prototype.hasOwnProperty.call(version.capabilities, key)
    const hasAssets = hasFileCapability('assets')
    const hasFiles = hasFileCapability('files') && !!version?.filesDir
    const op = body.op
    if (op === 'list') {
      const out = await listArtifactPageMcp(manifest)
      const result: Record<string, unknown> = { ...out }
      if (hasAssets || hasFiles) result.fileArgs = true
      return reply
        .status(200)
        .header('Content-Type', 'application/json; charset=utf-8')
        .header('Cache-Control', 'no-store')
        .header('X-Content-Type-Options', 'nosniff')
        .send(JSON.stringify(result))
    }
    if (
      op === 'list_resources' ||
      op === 'read_resource' ||
      op === 'list_prompts' ||
      op === 'get_prompt'
    ) {
      const server = typeof body.server === 'string' ? body.server : ''
      if (!server) {
        throw new ArtifactPageMcpError('bad_request', 'server is a required string')
      }
      const decl = artifactMcpServerOf(manifest, server)
      checkAllowed(body.allowed, op, server, decl)
      let out: Record<string, unknown>
      if (op === 'list_resources') {
        out = await listArtifactPageResources(ref.id, manifest, server)
      } else if (op === 'read_resource') {
        out = await readArtifactPageResource(
          ref.id,
          manifest,
          server,
          typeof body.uri === 'string' ? body.uri : '',
        )
      } else if (op === 'list_prompts') {
        out = await listArtifactPagePrompts(ref.id, manifest, server)
      } else {
        out = await getArtifactPagePrompt(
          ref.id,
          manifest,
          server,
          typeof body.prompt === 'string' ? body.prompt : '',
          body.input,
        )
      }
      return reply
        .status(200)
        .header('Content-Type', 'application/json; charset=utf-8')
        .header('Cache-Control', 'no-store')
        .header('X-Content-Type-Options', 'nosniff')
        .send(JSON.stringify(out))
    }
    if (op !== 'describe' && op !== 'call') {
      throw new ArtifactPageMcpError('bad_request', 'op is list, describe or call')
    }
    const server = typeof body.server === 'string' ? body.server : ''
    const tool = typeof body.tool === 'string' ? body.tool : ''
    if (!server || !tool) {
      throw new ArtifactPageMcpError('bad_request', 'server and tool are required strings')
    }
    const decl = artifactMcpServerOf(manifest, server)
    checkAllowed(body.allowed, op, server, decl, tool)
    const out =
      op === 'describe'
        ? await describeArtifactPageMcp(manifest, server, tool)
        : await callArtifactPageMcp(
            ref.id,
            manifest,
            server,
            tool,
            body.input,
            body.watch === true,
            {
              hasAssets,
              filesDir: hasFiles ? version?.filesDir : undefined,
              filesAllowed: body.files === true,
            },
          )
    return reply
      .status(200)
      .header('Content-Type', 'application/json; charset=utf-8')
      .header('Cache-Control', 'no-store')
      .header('X-Content-Type-Options', 'nosniff')
      .send(JSON.stringify(out))
  } catch (e) {
    return errorReply(reply, e)
  }
}
