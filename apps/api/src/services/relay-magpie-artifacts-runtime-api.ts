/**
 * Artifacts 页面运行时 HTTP 接口（2026-12-23 第 302 批）。
 *
 * - POST /a/<ref>/_api/db      页面数据面（get/query/set/update/delete，令牌 + db 能力）
 * - POST /a/<ref>/_api/publish 页面自发布（html 或 files，base 版本冲突检测）
 * - POST /a/<ref>/_api/meta    批量查制品标题
 * - POST /a/<ref>/_api/search  页面搜索制品（需声明 artifact.search: true）
 * - POST /a/<ref>/_api/upload  上传资产（raw body + type）
 * - POST /a/<ref>/_api/assets  列出/删除资产
 * - GET  /_blob/<id>           公开只读资产回放
 * 仅回环 Host 可调用；令牌只出现在导航打开的 HTML 中；所有写操作复用 301 批存储与数据面。
 */
import { createReadStream, promises as fs } from 'node:fs'
import type { FastifyReply, FastifyRequest } from 'fastify'
import {
  ArtifactError,
  ARTIFACT_ID_LEN,
  type ArtifactFileEdit,
  artifactChangedBetween,
  artifactData,
  artifactFileSha,
  artifactReadsTargets,
  checkArtifactPublishContentType,
  cleanArtifactPath,
  listArtifactMetas,
  parseArtifactRef,
  publishArtifact,
  readArtifactDataRev,
  readArtifactMeta,
} from './relay-magpie-artifacts.js'
import { subscribeArtifactEvents } from './relay-magpie-artifacts-events.js'
import { handleArtifactComments } from './relay-magpie-artifacts-shell-api.js'
import { handleArtifactFiles } from './relay-magpie-artifacts-files-api.js'
import { handleArtifactPageMcp } from './relay-magpie-artifacts-page-mcp-api.js'
import { handleArtifactDictation } from './relay-magpie-artifacts-dictation-api.js'
import { handleArtifactTts } from './relay-magpie-artifacts-tts-api.js'
import { handleArtifactSample } from './relay-magpie-artifacts-sample-api.js'
import { handleArtifactCall } from './relay-magpie-artifacts-call-api.js'
import { handleArtifactDesktop } from './relay-magpie-artifacts-desktop-api.js'
import { invokeArtifactEndpoint } from './relay-magpie-artifacts-endpoints.js'
import {
  cancelSessionRun,
  markSessionMessageStopped,
  processRunIdentity,
  runSessionTurn,
  sessionAppend,
  sessionHistory,
  sessionMessages,
  sessionModel,
  sessionTurns,
  watchSession,
} from './relay-magpie-artifacts-session.js'
import {
  deleteServerFile,
  getServerState,
  putServerFile,
  readServerSeq,
  syncServerOps,
  watchServerSeq,
} from './relay-magpie-artifacts-server.js'
import {
  ARTIFACT_TELEMETRY_BODY_MAX,
  artifactTelemetryRateAllow,
  recordArtifactTelemetry,
} from './relay-magpie-artifacts-telemetry.js'
import {
  ARTIFACT_MAX_API_BODY,
  ARTIFACT_MAX_ASSET,
  ARTIFACT_UPLOAD_MOST,
  ArtifactRuntimeError,
  allowArtifactUpload,
  deleteArtifactAsset,
  listArtifactAssets,
  openArtifactAsset,
  uploadArtifactAsset,
  verifyArtifactPageToken,
} from './relay-magpie-artifacts-runtime.js'

interface ParsedRef {
  id: string
  version: number
}

function parseRefSegment(seg: string): ParsedRef | null {
  const m = /^([a-z2-7]{26})(?:@(\d+))?$/.exec(seg)
  if (!m) return null
  let version = 0
  if (m[2]) {
    const n = Number(m[2])
    if (!Number.isInteger(n) || n < 1) return null
    version = n
  }
  return { id: m[1]!, version }
}

export function artifactRuntimeFor(request: FastifyRequest): boolean {
  const mode = String(request.headers['sec-fetch-mode'] ?? '').toLowerCase()
  return mode === '' || mode === 'navigate'
}

function loopbackRequest(request: FastifyRequest): boolean {
  const h = (request.hostname || '').toLowerCase().replace(/^\[|\]$/g, '')
  return h === 'localhost' || h === '127.0.0.1' || h === '::1'
}

export function apiError(reply: FastifyReply, e: unknown) {
  let status = 500
  let code = 'unavailable'
  let message = 'artifact runtime failed'
  let extra: Record<string, unknown> = {}
  if (e instanceof ArtifactRuntimeError) {
    status = e.status
    code = e.code
    message = e.message
    extra = e.extra
  } else if (e instanceof ArtifactError) {
    code = e.code
    message = e.message
    if (e.extra) extra = e.extra
    if (e.code === 'not_found') status = 404
    else if (e.code === 'conflict' || e.code === 'aborted') status = 409
    else if (e.code === 'too_large') status = 413
    else if (e.code === 'no_db' || e.code === 'forbidden') status = 403
    else status = 400
  }
  return reply
    .status(status)
    .header('Content-Type', 'application/json; charset=utf-8')
    .header('Access-Control-Allow-Origin', '*')
    .header('Cache-Control', 'no-store')
    .header('X-Content-Type-Options', 'nosniff')
    .send(JSON.stringify({ error: { code, message, ...extra } }))
}

export async function openRuntime(
  request: FastifyRequest,
  refSeg: string,
  token: string,
  caps: string[],
): Promise<{ id: string; n: number; capabilities: Record<string, Record<string, unknown>> }> {
  if (!loopbackRequest(request)) {
    throw new ArtifactRuntimeError(
      'revoked',
      "an artifact's data is reached from this computer only",
      403,
    )
  }
  const ref = parseRefSegment(refSeg)
  if (!ref) throw new ArtifactRuntimeError('not_granted', 'no such artifact here', 404)
  if (!(await verifyArtifactPageToken(ref.id, token))) {
    throw new ArtifactRuntimeError('not_granted', "this isn't the artifact's own page", 403)
  }
  let meta
  try {
    meta = await readArtifactMeta(ref.id)
  } catch {
    throw new ArtifactRuntimeError('revoked', 'the artifact is gone', 404)
  }
  const n = ref.version || meta.versions[meta.versions.length - 1]!.n
  const version = meta.versions.find((v) => v.n === n)
  if (!version) throw new ArtifactRuntimeError('revoked', 'no such version', 404)
  const declared = version.capabilities ?? {}
  if (!caps.some((c) => Object.prototype.hasOwnProperty.call(declared, c))) {
    throw new ArtifactRuntimeError(
      'not_granted',
      `this version of the page doesn't declare ${caps.join(' or ')}`,
      403,
    )
  }
  return { id: ref.id, n, capabilities: declared }
}

function bodyBuffer(request: FastifyRequest): Buffer {
  const b = request.body
  if (Buffer.isBuffer(b)) return b
  if (typeof b === 'string') return Buffer.from(b, 'utf8')
  if (b && typeof b === 'object') return Buffer.from(JSON.stringify(b), 'utf8')
  return Buffer.alloc(0)
}

export function parseBody(request: FastifyRequest): Record<string, unknown> {
  const raw = bodyBuffer(request)
  if (raw.length > ARTIFACT_MAX_API_BODY) {
    throw new ArtifactRuntimeError('invalid_argument', 'a call is at most 1 MiB', 413)
  }
  try {
    const parsed = JSON.parse(raw.toString('utf8')) as unknown
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      throw new ArtifactRuntimeError('transform_error', 'the call must be a JSON object', 400)
    }
    return parsed as Record<string, unknown>
  } catch (e) {
    if (e instanceof ArtifactRuntimeError) throw e
    throw new ArtifactRuntimeError(
      'transform_error',
      `the call isn't JSON: ${(e as Error).message}`,
      400,
    )
  }
}

export function strField(v: unknown): string {
  return typeof v === 'string' ? v : ''
}

function clipUtf8(text: string, maxBytes: number): string {
  if (Buffer.byteLength(text, 'utf8') <= maxBytes) return text
  let out = ''
  for (const ch of text) {
    if (Buffer.byteLength(out + ch, 'utf8') > maxBytes) break
    out += ch
  }
  return out
}

async function handleArtifactTelemetry(
  request: FastifyRequest,
  reply: FastifyReply,
  refSeg: string,
) {
  reply
    .header('Access-Control-Allow-Origin', '*')
    .header('Cache-Control', 'no-store')
    .header('Content-Type', 'application/json; charset=utf-8')
  if (!loopbackRequest(request)) {
    throw new ArtifactRuntimeError('unavailable', 'telemetry runs on this computer only', 403)
  }
  const ref = parseRefSegment(refSeg)
  if (!ref || refSeg.includes('/')) {
    throw new ArtifactRuntimeError('not_found', 'no such artifact here', 404)
  }
  const raw = bodyBuffer(request)
  if (raw.length > ARTIFACT_TELEMETRY_BODY_MAX) {
    throw new ArtifactRuntimeError('invalid_argument', 'telemetry payload too large', 413)
  }
  let parsed: unknown
  try {
    parsed = JSON.parse(raw.toString('utf8'))
  } catch {
    throw new ArtifactRuntimeError('invalid_argument', 'invalid JSON', 400)
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new ArtifactRuntimeError(
      'invalid_argument',
      'telemetry payload must be a JSON object',
      400,
    )
  }
  const body = parsed as Record<string, unknown>
  const token = strField(body.t)
  if (!(await verifyArtifactPageToken(ref.id, token))) {
    throw new ArtifactRuntimeError('not_granted', 'invalid page token', 403)
  }
  if (!(await artifactTelemetryRateAllow(ref.id))) {
    return reply.status(429).send(JSON.stringify({ recorded: false }))
  }
  const rawKind = strField(body.kind).trim()
  const kind: 'error' | 'unhandledrejection' | 'capability' =
    rawKind === 'error' || rawKind === 'unhandledrejection' || rawKind === 'capability'
      ? rawKind
      : 'error'
  const message = clipUtf8(strField(body.message).trim(), 1000)
  if (!message) return reply.status(200).send(JSON.stringify({ recorded: false }))
  const source = clipUtf8(strField(body.source).trim(), 300)
  const line = typeof body.line === 'number' && body.line > 0 ? Math.floor(body.line) : 0
  const col = typeof body.col === 'number' && body.col > 0 ? Math.floor(body.col) : 0
  const payloadVer = typeof body.version === 'number' ? Math.floor(body.version) : 0
  const version = payloadVer > 0 ? payloadVer : ref.version
  await recordArtifactTelemetry(ref.id, {
    kind,
    message,
    ...(source ? { source } : {}),
    ...(line > 0 ? { line } : {}),
    ...(col > 0 ? { col } : {}),
    ...(version > 0 ? { version } : {}),
    at: new Date().toISOString(),
  })
  return reply.status(200).send(JSON.stringify({ recorded: true }))
}

export function runtimeDoc(
  row: Record<string, unknown>,
  path: string,
  meta?: { version?: number; updated?: number },
): Record<string, unknown> {
  const data: Record<string, unknown> = { ...row }
  delete data.id
  return {
    id: String(row.id ?? ''),
    path,
    data,
    version: meta?.version ?? 1,
    updated: meta?.updated ?? 0,
  }
}

function readsTargetOf(
  open: { capabilities: Record<string, Record<string, unknown>> },
  alias: string,
) {
  const raw = artifactReadsTargets(open.capabilities.reads).get(alias)
  const ref = raw ? parseArtifactRef(raw) : null
  if (!ref) {
    throw new ArtifactRuntimeError(
      'not_granted',
      `reads alias ${JSON.stringify(alias)} is not declared or does not resolve to an artifact`,
      403,
    )
  }
  return ref.id
}

async function resolveReadsTarget(
  open: { capabilities: Record<string, Record<string, unknown>> },
  alias: string,
): Promise<string> {
  const targetId = readsTargetOf(open, alias)
  let meta
  try {
    meta = await readArtifactMeta(targetId)
  } catch {
    throw new ArtifactRuntimeError('unavailable', 'the target artifact does not exist', 404)
  }
  const latest = meta.versions[meta.versions.length - 1]
  if (!latest?.capabilities?.db) {
    throw new ArtifactRuntimeError('not_granted', 'the target artifact does not declare db', 403)
  }
  return targetId
}

async function handleReads(request: FastifyRequest, reply: FastifyReply, refSeg: string) {
  const body = parseBody(request)
  const open = await openRuntime(request, refSeg, strField(body.t), ['reads'])
  const alias = strField(body.alias)
  const targetId = await resolveReadsTarget(open, alias)
  const op = strField(body.op)
  let out: unknown
  if (op === 'get') {
    const path = strField(body.path)
    const info = (await artifactData(targetId, 'meta')) as {
      docs?: Record<string, { version?: number; updated?: number }>
    }
    try {
      const row = (await artifactData(targetId, 'get', { path })) as Record<string, unknown>
      out = { doc: runtimeDoc(row, path, info.docs?.[path]) }
    } catch (e) {
      if (e instanceof ArtifactError && e.code === 'not_found') out = { doc: null }
      else throw e
    }
  } else if (op === 'query') {
    const info = (await artifactData(targetId, 'meta')) as {
      docs?: Record<string, { version?: number; updated?: number }>
    }
    const collection = strField(body.collection)
    const where = Array.isArray(body.where) ? body.where : []
    const orderBy = strField(body.orderBy)
    const desc = body.desc === true
    const limitRaw = Number(body.limit ?? 0)
    const limit = Number.isInteger(limitRaw) && limitRaw > 0 ? Math.min(limitRaw, 1000) : 100
    const rows = (await artifactData(targetId, 'query', {
      path: collection,
      where,
      order_by: orderBy,
      desc,
      limit,
    })) as Array<Record<string, unknown>>
    out = {
      docs: rows.map((row) => {
        const path = `${collection}/${String(row.id ?? '')}`
        return runtimeDoc(row, path, info.docs?.[path])
      }),
      partial: limit > 0 && rows.length >= limit,
    }
  } else {
    throw new ArtifactRuntimeError(
      'invalid_argument',
      `reads is read-only: ${JSON.stringify(op)} is not supported`,
      400,
    )
  }
  return reply
    .header('Content-Type', 'application/json; charset=utf-8')
    .header('Access-Control-Allow-Origin', '*')
    .header('Cache-Control', 'no-store')
    .header('X-Content-Type-Options', 'nosniff')
    .send(JSON.stringify(out))
}

async function handleEndpoints(request: FastifyRequest, reply: FastifyReply, refSeg: string) {
  const body = parseBody(request)
  const open = await openRuntime(request, refSeg, strField(body.t), ['endpoints'])
  const res = await invokeArtifactEndpoint(open.id, open.n, {
    method: body.method,
    path: body.path,
    query: body.query,
    headers: body.headers,
    body: body.body,
    bodyBase64: body.bodyBase64,
    formFields: body.formFields,
    formFiles: body.formFiles,
  })
  return reply
    .header('Content-Type', 'application/json; charset=utf-8')
    .header('Access-Control-Allow-Origin', '*')
    .header('Cache-Control', 'no-store')
    .header('X-Content-Type-Options', 'nosniff')
    .send(JSON.stringify(res))
}

async function handleSession(request: FastifyRequest, reply: FastifyReply, refSeg: string) {
  const body = parseBody(request)
  const open = await openRuntime(request, refSeg, strField(body.t), ['session'])
  const cfgRaw = open.capabilities.session
  const cfg =
    cfgRaw && typeof cfgRaw === 'object' && !Array.isArray(cfgRaw)
      ? (cfgRaw as Record<string, unknown>)
      : {}
  const fallbackModel = strField(cfg.model)
  const system = strField(cfg.system)
  const op = strField(body.op)
  const thread = strField(body.thread)
  let out: unknown
  if (op === 'list') {
    out = { messages: await sessionMessages(open.id, thread) }
  } else if (op === 'warm') {
    const model = await sessionModel(strField(body.modelTier), strField(body.model), fallbackModel)
    if (!model) {
      throw new ArtifactRuntimeError('unavailable', 'no model provider is configured', 503)
    }
    out = { ok: true, model }
  } else if (op === 'stop') {
    const msgId = strField(body.id)
    let stopped = cancelSessionRun(open.id, thread, msgId)
    if (!stopped) stopped = await markSessionMessageStopped(open.id, msgId)
    out = { stopped }
  } else if (op === 'send') {
    const text = strField(body.text).trim()
    if (!text) {
      throw new ArtifactRuntimeError('invalid_argument', 'message text cannot be empty', 400)
    }
    if (Buffer.byteLength(text, 'utf8') > 64 << 10) {
      throw new ArtifactRuntimeError('invalid_argument', 'message text is too large', 400)
    }
    const sample = await import('./relay-magpie-artifacts-sample-api.js')
    if (!(await sample.allowArtifactSample(open.id))) {
      throw new ArtifactRuntimeError(
        'rate_limited',
        `a page asks at most ${sample.ARTIFACT_SAMPLE_MOST} times a minute`,
        429,
      )
    }
    const model = await sessionModel(strField(body.modelTier), strField(body.model), fallbackModel)
    if (!model) {
      throw new ArtifactRuntimeError('unavailable', 'no model provider is configured', 503)
    }
    const userMessage = await sessionAppend(open.id, {
      thread,
      role: 'user',
      text,
      status: 'done',
    })
    const assistantMessage = await sessionAppend(open.id, {
      thread,
      role: 'assistant',
      text: '',
      status: 'streaming',
      by: processRunIdentity(),
    })
    const all = await sessionMessages(open.id, thread)
    const history = sessionHistory(all, assistantMessage.id)
    void runSessionTurn({
      id: open.id,
      thread,
      msgId: assistantMessage.id,
      model,
      system,
      messages: sessionTurns(history),
    }).catch(() => {})
    out = {
      id: assistantMessage.id,
      userMessage,
      assistantMessage,
    }
  } else {
    throw new ArtifactRuntimeError('invalid_argument', 'unknown session op', 400)
  }
  return reply
    .header('Content-Type', 'application/json; charset=utf-8')
    .header('Access-Control-Allow-Origin', '*')
    .header('Cache-Control', 'no-store')
    .header('X-Content-Type-Options', 'nosniff')
    .send(JSON.stringify(out))
}

export async function serveArtifactSessionEvents(request: FastifyRequest, reply: FastifyReply) {
  try {
    const params = request.params as { ref?: string }
    const query = request.query as { t?: string; thread?: string }
    const open = await openRuntime(request, params.ref ?? '', strField(query.t), ['session'])
    const thread = strField(query.thread)
    reply.hijack()
    const raw = reply.raw
    raw.writeHead(200, {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-store',
      Connection: 'keep-alive',
      'X-Accel-Buffering': 'no',
      'X-Content-Type-Options': 'nosniff',
      'Access-Control-Allow-Origin': '*',
    })
    raw.write('retry: 2000\n: session\n\n')
    let closed = false
    let unsubscribe = () => {}
    const beat: { timer?: ReturnType<typeof setInterval> } = {}
    const cleanup = () => {
      if (closed) return
      closed = true
      if (beat.timer) clearInterval(beat.timer)
      unsubscribe()
      try {
        raw.end()
      } catch {
        // 连接已断开
      }
    }
    const send = (event: unknown) => {
      if (closed) return
      try {
        raw.write(`data: ${JSON.stringify(event)}\n\n`)
      } catch {
        cleanup()
      }
    }
    const pushSnapshot = async () => {
      try {
        send({ messages: await sessionMessages(open.id, thread) })
      } catch (e) {
        send({
          messages: [],
          problem: e instanceof ArtifactRuntimeError ? e.code : 'unavailable',
        })
      }
    }
    let pushing = false
    unsubscribe = watchSession(open.id, () => {
      if (pushing) return
      pushing = true
      void pushSnapshot().finally(() => {
        pushing = false
      })
    })
    beat.timer = setInterval(() => {
      if (closed) return
      try {
        raw.write(': beat\n\n')
      } catch {
        cleanup()
      }
    }, 15000)
    request.raw.on('close', cleanup)
    reply.raw.on('close', cleanup)
    raw.on('error', cleanup)
    await pushSnapshot()
  } catch (e) {
    return apiError(reply, e)
  }
}

async function handleServer(request: FastifyRequest, reply: FastifyReply, refSeg: string) {
  const body = parseBody(request)
  const open = await openRuntime(request, refSeg, strField(body.t), ['server'])
  const op = strField(body.op) || 'get'
  const sinceRaw = Number(body.sinceSeq ?? 0)
  const sinceSeq = Number.isFinite(sinceRaw) && sinceRaw > 0 ? Math.floor(sinceRaw) : 0
  let out: unknown
  if (op === 'get' || op === 'sync') {
    out = await getServerState(open.id, open.n, sinceSeq)
  } else if (op === 'push') {
    out = await syncServerOps(open.id, open.n, sinceSeq, body.ops, { id: 'owner' })
  } else if (op === 'file_put') {
    const file = await putServerFile(open.id, open.n, body.name, body.contentType, body.text)
    out = { file }
  } else if (op === 'file_delete') {
    out = { deleted: await deleteServerFile(open.id, open.n, body.name) }
  } else {
    throw new ArtifactRuntimeError(
      'invalid_argument',
      `${JSON.stringify(op)} isn't a server call`,
      400,
    )
  }
  return reply
    .header('Content-Type', 'application/json; charset=utf-8')
    .header('Access-Control-Allow-Origin', '*')
    .header('Cache-Control', 'no-store')
    .header('X-Content-Type-Options', 'nosniff')
    .send(JSON.stringify(out))
}

export async function serveArtifactServerEvents(request: FastifyRequest, reply: FastifyReply) {
  try {
    const params = request.params as { ref?: string }
    const query = request.query as { t?: string }
    const open = await openRuntime(request, params.ref ?? '', strField(query.t), ['server'])
    reply.hijack()
    const raw = reply.raw
    raw.writeHead(200, {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-store',
      Connection: 'keep-alive',
      'X-Accel-Buffering': 'no',
      'X-Content-Type-Options': 'nosniff',
      'Access-Control-Allow-Origin': '*',
    })
    raw.write('retry: 2000\n: server\n\n')
    let closed = false
    let unsubscribe = () => {}
    const beat: { timer?: ReturnType<typeof setInterval> } = {}
    const cleanup = () => {
      if (closed) return
      closed = true
      if (beat.timer) clearInterval(beat.timer)
      unsubscribe()
      try {
        raw.end()
      } catch {
        // 连接已断开
      }
    }
    const send = (event: unknown) => {
      if (closed) return
      try {
        raw.write(`data: ${JSON.stringify(event)}\n\n`)
      } catch {
        cleanup()
      }
    }
    unsubscribe = watchServerSeq(open.id, (seq) => send({ seq }))
    beat.timer = setInterval(() => {
      if (closed) return
      try {
        raw.write(': ping\n\n')
      } catch {
        cleanup()
      }
    }, 15000)
    request.raw.on('close', cleanup)
    reply.raw.on('close', cleanup)
    raw.on('error', cleanup)
    send({ seq: await readServerSeq(open.id) })
  } catch (e) {
    return apiError(reply, e)
  }
}

async function handleDb(request: FastifyRequest, reply: FastifyReply, refSeg: string) {
  const body = parseBody(request)
  const open = await openRuntime(request, refSeg, strField(body.t), ['db'])
  const op = strField(body.op)
  const id = open.id
  let out: unknown = {}
  let docMeta: Record<string, { version?: number; updated?: number }> = {}
  if (op === 'get' || op === 'query') {
    const info = (await artifactData(id, 'meta')) as {
      docs?: Record<string, { version?: number; updated?: number }>
    }
    docMeta = info.docs ?? {}
  }
  if (op === 'get') {
    const path = strField(body.path)
    try {
      const res = (await artifactData(id, 'get', { path })) as Record<string, unknown>
      out = { doc: runtimeDoc(res, path, docMeta[path]) }
    } catch (e) {
      if (e instanceof ArtifactError && e.code === 'not_found') out = { doc: null }
      else throw e
    }
  } else if (op === 'query') {
    const collection = strField(body.collection)
    const where = Array.isArray(body.where) ? body.where : []
    const orderBy = strField(body.orderBy)
    const desc = body.desc === true
    const startAfter = strField(body.startAfter)
    const limitRaw = Number(body.limit ?? 0)
    const limit = Number.isInteger(limitRaw) && limitRaw > 0 ? Math.min(limitRaw, 1000) : 100
    const rows = (await artifactData(id, 'query', {
      path: collection,
      where,
      order_by: orderBy,
      desc,
      limit,
      ...(startAfter ? { start_after: startAfter } : {}),
    })) as Array<{ id: string } & Record<string, unknown>>
    out = {
      docs: rows.map((row) =>
        runtimeDoc(row, `${collection}/${row.id}`, docMeta[`${collection}/${row.id}`]),
      ),
    }
  } else if (op === 'count') {
    const outCount = (await artifactData(id, 'count', {
      path: strField(body.collection),
      where: Array.isArray(body.where) ? body.where : [],
    })) as { count?: number }
    out = { count: Number(outCount.count) || 0 }
  } else if (op === 'batch' || op === 'commit_tx') {
    const ops = Array.isArray(body.ops) ? body.ops : []
    const reads = Array.isArray(body.reads) ? body.reads : []
    await artifactData(id, op, op === 'commit_tx' ? { reads, ops } : { ops })
    out = {}
  } else if (op === 'acquire') {
    out = await artifactData(id, 'acquire', {
      path: strField(body.path),
      holder: body.holder,
      ttlMs: body.ttlMs,
      data: body.data,
    })
  } else if (op === 'set' || op === 'update' || op === 'delete') {
    out = await artifactData(id, op, {
      path: strField(body.path),
      data: body.data as Record<string, unknown>,
    })
    out = {}
  } else {
    throw new ArtifactRuntimeError(
      'capability_removed',
      `${JSON.stringify(op)} isn't a store call`,
      400,
    )
  }
  return reply
    .header('Content-Type', 'application/json; charset=utf-8')
    .header('Access-Control-Allow-Origin', '*')
    .header('Cache-Control', 'no-store')
    .header('X-Content-Type-Options', 'nosniff')
    .send(JSON.stringify(out))
}

function publishAllowed(caps: Record<string, Record<string, unknown>>): boolean {
  for (const key of ['artifact', 'self']) {
    const c = caps[key]
    if (c && typeof c === 'object' && c.publish === false) return false
  }
  return true
}

function parseRuntimeEdits(raw: unknown): ArtifactFileEdit[] {
  if (!Array.isArray(raw)) {
    throw new ArtifactRuntimeError('invalid_content', 'edits must be an array', 400)
  }
  if (!raw.length) {
    throw new ArtifactRuntimeError('invalid_content', 'edits cannot be empty', 400)
  }
  if (raw.length > 100) {
    throw new ArtifactRuntimeError('invalid_content', 'at most 100 edits per call', 400)
  }
  return raw.map((item, i) => {
    if (!item || typeof item !== 'object' || Array.isArray(item)) {
      throw new ArtifactRuntimeError('invalid_content', `edit ${i} must be an object`, 400)
    }
    const o = item as Record<string, unknown>
    const oldStr =
      typeof o.old_str === 'string' ? o.old_str : typeof o.oldStr === 'string' ? o.oldStr : ''
    if (!oldStr) {
      throw new ArtifactRuntimeError('invalid_content', `edit ${i}: old_str cannot be empty`, 400)
    }
    const newStr = typeof o.new_str === 'string' ? o.new_str : o.newStr
    if (typeof newStr !== 'string') {
      throw new ArtifactRuntimeError('invalid_content', `edit ${i}: new_str must be a string`, 400)
    }
    if (o.path !== undefined && typeof o.path !== 'string') {
      throw new ArtifactRuntimeError('invalid_content', `edit ${i}: path must be a string`, 400)
    }
    const replaceAll = o.replace_all !== undefined ? o.replace_all : o.replaceAll
    if (replaceAll !== undefined && typeof replaceAll !== 'boolean') {
      throw new ArtifactRuntimeError(
        'invalid_content',
        `edit ${i}: replace_all must be a boolean`,
        400,
      )
    }
    return {
      ...(typeof o.path === 'string' && o.path.trim() ? { path: o.path } : {}),
      oldStr,
      newStr,
      ...(replaceAll === true ? { replaceAll: true } : {}),
    }
  })
}

async function handlePublish(request: FastifyRequest, reply: FastifyReply, refSeg: string) {
  const body = parseBody(request)
  const open = await openRuntime(request, refSeg, strField(body.t), ['artifact', 'self'])
  if (!publishAllowed(open.capabilities)) {
    throw new ArtifactRuntimeError('not_granted', 'the artifact declares publish: false', 403)
  }
  const meta = await readArtifactMeta(open.id)
  const latest = meta.versions[meta.versions.length - 1]!.n
  const invalid = (message: string): never => {
    throw new ArtifactRuntimeError('invalid_content', message, 400)
  }
  let base = 0
  if (body.base !== undefined && body.base !== null) {
    base = Number(body.base)
    if (!Number.isInteger(base) || base < 1) invalid('publish needs the version it is based on')
  }
  if (body.label !== undefined && body.label !== null && typeof body.label !== 'string') {
    throw new ArtifactRuntimeError('invalid_content', 'label must be a string', 400)
  }
  const label = typeof body.label === 'string' ? body.label : undefined
  const edits = body.edits !== undefined ? parseRuntimeEdits(body.edits) : []
  let html: string | undefined
  const files: Record<
    string,
    { text?: string; base64?: string; remove?: boolean; contentType?: string } | null
  > = {}
  const ifMatch: Record<string, string | null> = {}
  const submitted = new Map<string, boolean>()
  let every = false
  if (edits.length > 0) {
    if (
      (body.html !== undefined && body.html !== null) ||
      (body.files !== undefined && body.files !== null)
    ) {
      throw new ArtifactRuntimeError('invalid_content', 'give edits or html/files, not both', 400)
    }
    if (base < 1) invalid('publish needs the version it is based on')
  } else if (body.html !== undefined && body.html !== null) {
    if (body.files !== undefined && body.files !== null) {
      throw new ArtifactRuntimeError('invalid_content', 'publish takes html, files, or edits', 400)
    }
    if (base < 1) invalid('publish needs the version it is based on')
    if (typeof body.html !== 'string' || !/^\s*<!doctype\s+html/i.test(body.html)) {
      throw new ArtifactRuntimeError(
        'invalid_content',
        'publish(html) needs a whole document starting with <!doctype',
        400,
      )
    }
    html = body.html
  } else if (body.files && typeof body.files === 'object' && !Array.isArray(body.files)) {
    const rawEntries = Object.entries(body.files as Record<string, unknown>)
    if (!rawEntries.length) invalid('name the files that changed')
    for (const [rawPath, rawEntry] of rawEntries) {
      const entry =
        rawEntry && typeof rawEntry === 'object' && !Array.isArray(rawEntry)
          ? (rawEntry as Record<string, unknown>)
          : null
      const goneNull = rawEntry === null
      if (!goneNull && !entry) invalid(`${rawPath}: unsupported file entry`)
      const gone = goneNull || entry!.delete === true
      const isPage = rawPath === 'index.html' || rawPath === './index.html'
      let key = 'index.html'
      if (!isPage) {
        try {
          key = cleanArtifactPath(rawPath)
        } catch (e) {
          invalid(e instanceof Error ? e.message : `${rawPath}: unsupported file path`)
        }
      }
      if (isPage && gone) invalid(`${rawPath} is the page: it can't be deleted`)
      if (entry && Object.prototype.hasOwnProperty.call(entry, 'ifMatch')) {
        const want = entry.ifMatch
        if (want !== null && typeof want !== 'string') {
          invalid(`${rawPath}: ifMatch is a sha256 or null`)
        }
        ifMatch[key] = want as string | null
      }
      const e = entry ?? {}
      if (e.text !== undefined && typeof e.text !== 'string') {
        invalid(`${rawPath}: its text is a string`)
      }
      let contentType: string | undefined
      if (e.contentType !== undefined) {
        if (typeof e.contentType !== 'string') invalid(`${rawPath}: contentType is a string`)
        contentType = e.contentType as string
        try {
          checkArtifactPublishContentType(rawPath, contentType, !gone && e.text !== undefined)
        } catch (err) {
          invalid(err instanceof Error ? err.message : `${rawPath}: invalid contentType`)
        }
      }
      if (gone) {
        files[key] = null
        submitted.set(key, true)
        continue
      }
      if (e.text !== undefined && e.base64 !== undefined) {
        invalid(`${rawPath}: its content is text or bytes, not both`)
      }
      if (e.base64 !== undefined) {
        if (typeof e.base64 !== 'string') invalid(`${rawPath}: its bytes don't read`)
        const compact = (e.base64 as string).replace(/[\r\n]/g, '')
        if (
          compact.length % 4 !== 0 ||
          !/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(compact)
        ) {
          invalid(`${rawPath}: its bytes don't read`)
        }
      }
      if (e.text !== undefined) {
        const text = e.text as string
        if (isPage) {
          if (!/^\s*<!doctype\s+html/i.test(text)) {
            invalid('index.html must be a whole document starting with <!doctype')
          }
          html = text
          submitted.set(key, false)
        } else {
          files[key] = { text, ...(contentType !== undefined ? { contentType } : {}) }
          submitted.set(key, false)
        }
        continue
      }
      if (e.base64 !== undefined) {
        if (isPage) invalid('index.html must be published as text')
        files[key] = {
          base64: e.base64 as string,
          ...(contentType !== undefined ? { contentType } : {}),
        }
        submitted.set(key, false)
        continue
      }
      invalid(`${rawPath}: give its content, or null to delete it`)
    }
    every = rawEntries.length > 0 && Object.keys(ifMatch).length === rawEntries.length
    if (base === 0 && Object.keys(ifMatch).length === 0) base = latest
  } else {
    throw new ArtifactRuntimeError(
      'invalid_content',
      'publish takes html, files by path, or edits',
      400,
    )
  }
  let res
  try {
    res = await publishArtifact(
      {
        id: open.id,
        ...(!every && base > 0 ? { version: base } : {}),
        html,
        files: Object.keys(files).length ? files : undefined,
        edits: edits.length ? edits : undefined,
        ...(Object.keys(ifMatch).length ? { ifMatch } : {}),
        ...(label !== undefined ? { label } : {}),
      },
      { agent: 'page' },
    )
  } catch (e) {
    if (e instanceof ArtifactError && e.extra?.fileConflict === true) {
      const live = Number(e.extra.live)
      const extra: Record<string, unknown> = { live, paths: e.extra.paths }
      if (every) extra.changed = await artifactChangedBetween(open.id, base, live)
      throw new ArtifactRuntimeError('conflict', e.message, 409, extra)
    }
    throw e
  }
  const out: Record<string, unknown> = { version: res.version.n }
  if (Object.keys(ifMatch).length > 0) {
    const shas: Record<string, string> = {}
    for (const [path, deleted] of [...submitted.entries()].sort(([a], [b]) => a.localeCompare(b))) {
      if (deleted) continue
      const sha = await artifactFileSha(open.id, res.version.n, path)
      if (sha) shas[path] = sha
    }
    out.shas = shas
  }
  if (every) out.changed = await artifactChangedBetween(open.id, base, res.version.n - 1)
  return reply
    .header('Content-Type', 'application/json; charset=utf-8')
    .header('Access-Control-Allow-Origin', '*')
    .header('Cache-Control', 'no-store')
    .header('X-Content-Type-Options', 'nosniff')
    .send(JSON.stringify(out))
}

function metaRefId(ref: string): string | null {
  const direct = parseArtifactRef(ref)
  if (direct) return direct.id
  const m = new RegExp(`(?:^|[^a-z2-7])([a-z2-7]{${ARTIFACT_ID_LEN}})(?:$|[^a-z2-7])`).exec(ref)
  return m ? m[1]! : null
}

function runtimeArtifactSearchAllowed(caps: Record<string, Record<string, unknown>>): boolean {
  for (const name of ['artifact', 'self']) {
    const cfg = caps[name]
    if (cfg && typeof cfg === 'object' && !Array.isArray(cfg) && cfg.search === true) return true
  }
  return false
}

async function handleArtifactSearch(request: FastifyRequest, reply: FastifyReply, refSeg: string) {
  const body = parseBody(request)
  const open = await openRuntime(request, refSeg, strField(body.t), ['artifact', 'self'])
  if (!runtimeArtifactSearchAllowed(open.capabilities)) {
    throw new ArtifactRuntimeError(
      'not_granted',
      "this version of the page doesn't declare {artifact: {search: true}}",
      403,
    )
  }
  const query = strField(body.query)
  if (Buffer.byteLength(query, 'utf8') > 100) {
    return reply
      .header('Content-Type', 'application/json; charset=utf-8')
      .header('Access-Control-Allow-Origin', '*')
      .header('Cache-Control', 'no-store')
      .header('X-Content-Type-Options', 'nosniff')
      .send(JSON.stringify({ entries: [] }))
  }
  const q = query.trim().toLowerCase()
  const { artifacts } = await listArtifactMetas()
  const matched: Array<{ id: string; title: string; type: null }> = []
  for (const it of artifacts) {
    const title = String(it.title ?? '').toLowerCase()
    const description = String(it.description ?? '').toLowerCase()
    const id = it.id.toLowerCase()
    if (q !== '' && !title.includes(q) && !description.includes(q) && !id.includes(q)) {
      continue
    }
    matched.push({ id: it.id, title: it.title, type: null })
  }
  const pageSize = 20
  const rawCursor = strField(body.cursor)
  let offset = 0
  if (rawCursor !== '') {
    const parsed = Number(rawCursor)
    if (/^[+-]?\d+$/.test(rawCursor) && Number.isSafeInteger(parsed) && parsed >= 0) offset = parsed
  }
  if (offset > matched.length) offset = matched.length
  const end = Math.min(offset + pageSize, matched.length)
  const entries = matched.slice(offset, end)
  const out: { entries: typeof entries; cursor?: string } = { entries }
  if (end < matched.length) out.cursor = String(end)
  return reply
    .header('Content-Type', 'application/json; charset=utf-8')
    .header('Access-Control-Allow-Origin', '*')
    .header('Cache-Control', 'no-store')
    .header('X-Content-Type-Options', 'nosniff')
    .send(JSON.stringify(out))
}

async function handleMeta(request: FastifyRequest, reply: FastifyReply, refSeg: string) {
  const body = parseBody(request)
  await openRuntime(request, refSeg, strField(body.t), ['artifact', 'self'])
  const refs = Array.isArray(body.refs) ? body.refs.slice(0, 200).map(String) : []
  const artifacts: Record<string, { id: string; title: string; type: string | null }> = {}
  for (const r of refs) {
    const id = metaRefId(r)
    if (!id) {
      artifacts[r] = { id: '', title: '', type: null }
      continue
    }
    try {
      const meta = await readArtifactMeta(id)
      artifacts[r] = { id, title: meta.title, type: 'text/html' }
    } catch {
      artifacts[r] = { id: '', title: '', type: null }
    }
  }
  return reply
    .header('Content-Type', 'application/json; charset=utf-8')
    .header('Access-Control-Allow-Origin', '*')
    .header('Cache-Control', 'no-store')
    .header('X-Content-Type-Options', 'nosniff')
    .send(JSON.stringify({ artifacts }))
}

async function assetStoreOp<T>(fn: () => Promise<T>): Promise<T> {
  try {
    return await fn()
  } catch (e) {
    if (e instanceof ArtifactRuntimeError || e instanceof ArtifactError) throw e
    throw new ArtifactRuntimeError('store_unavailable', 'the artifact store is unavailable', 503)
  }
}

async function handleUpload(request: FastifyRequest, reply: FastifyReply, refSeg: string) {
  const q = request.query as { t?: string; type?: string }
  const open = await openRuntime(request, refSeg, strField(q.t), ['assets'])
  const raw = bodyBuffer(request)
  if (raw.length > ARTIFACT_MAX_ASSET) {
    throw new ArtifactRuntimeError(
      'too_large',
      `an asset is at most ${ARTIFACT_MAX_ASSET >> 20} MiB`,
      413,
    )
  }
  if (!(await allowArtifactUpload(open.id))) {
    throw new ArtifactRuntimeError(
      'rate_limited',
      `a page uploads at most ${ARTIFACT_UPLOAD_MOST} assets a minute`,
      429,
    )
  }
  const res = await assetStoreOp(() => uploadArtifactAsset(open.id, raw, strField(q.type)))
  return reply
    .header('Content-Type', 'application/json; charset=utf-8')
    .header('Access-Control-Allow-Origin', '*')
    .header('Cache-Control', 'no-store')
    .header('X-Content-Type-Options', 'nosniff')
    .send(
      JSON.stringify({
        id: res.asset.id,
        url: `/_blob/${res.asset.id}`,
        sizeBytes: res.asset.size,
        contentType: res.asset.contentType,
        createdAt: res.asset.created,
      }),
    )
}

async function handleAssets(request: FastifyRequest, reply: FastifyReply, refSeg: string) {
  const body = parseBody(request)
  const open = await openRuntime(request, refSeg, strField(body.t), ['assets'])
  const op = strField(body.op)
  let out: unknown
  if (op === 'list') {
    const listed = await assetStoreOp(() => listArtifactAssets(open.id))
    let offset = 0
    if (typeof body.cursor === 'string' && /^\d+$/.test(body.cursor.trim())) {
      offset = Number(body.cursor.trim())
    } else if (
      typeof body.cursor === 'number' &&
      Number.isInteger(body.cursor) &&
      body.cursor >= 0
    ) {
      offset = body.cursor
    }
    const total = listed.assets.length
    if (offset > total) offset = total
    const end = Math.min(offset + 100, total)
    const page = listed.assets.slice(offset, end)
    out = {
      assets: page.map((a) => ({
        id: a.id,
        url: `/_blob/${a.id}`,
        contentType: a.contentType,
        sizeBytes: a.size,
        createdAt: a.created,
      })),
      usage: {
        files: listed.usage.count,
        bytes: listed.usage.bytes,
        maxFiles: listed.usage.limit,
        maxBytes: listed.usage.bytesLimit,
        count: listed.usage.count,
        limit: listed.usage.limit,
        bytesLimit: listed.usage.bytesLimit,
      },
      ...(end < total ? { next: String(end) } : {}),
    }
  } else if (op === 'delete')
    out = await assetStoreOp(() => deleteArtifactAsset(open.id, strField(body.ref)))
  else
    throw new ArtifactRuntimeError(
      'invalid_request',
      `${JSON.stringify(op)} isn't list or delete`,
      400,
    )
  return reply
    .header('Content-Type', 'application/json; charset=utf-8')
    .header('Access-Control-Allow-Origin', '*')
    .header('Cache-Control', 'no-store')
    .header('X-Content-Type-Options', 'nosniff')
    .send(JSON.stringify(out))
}

export async function serveArtifactReadsEvents(request: FastifyRequest, reply: FastifyReply) {
  try {
    const params = request.params as { ref?: string }
    const query = request.query as { t?: string; alias?: string }
    const open = await openRuntime(request, params.ref ?? '', strField(query.t), ['reads'])
    const alias = strField(query.alias)
    const targetId = await resolveReadsTarget(open, alias)

    reply.hijack()
    const raw = reply.raw
    raw.writeHead(200, {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-store',
      Connection: 'keep-alive',
      'X-Accel-Buffering': 'no',
      'X-Content-Type-Options': 'nosniff',
      'Access-Control-Allow-Origin': '*',
    })
    raw.write('retry: 2000\n: reads\n\n')

    let closed = false
    let unsubscribe = () => {}
    let poll: ReturnType<typeof setInterval> | undefined
    let beat: ReturnType<typeof setInterval> | undefined
    const stop = () => {
      if (poll) clearInterval(poll)
      if (beat) clearInterval(beat)
      unsubscribe()
      poll = undefined
      beat = undefined
    }
    const end = () => {
      if (closed) return
      closed = true
      stop()
      try {
        raw.end()
      } catch {
        // 连接已断开
      }
    }
    const send = (event: unknown) => {
      if (closed) return
      try {
        raw.write(`data: ${JSON.stringify(event)}\n\n`)
      } catch {
        closed = true
        stop()
      }
    }
    unsubscribe = subscribeArtifactEvents(targetId, (event) => {
      if (event.comments || event.version !== undefined) return
      if (event.deleted) {
        send({
          alias,
          error: { code: 'unavailable', message: 'the target artifact was deleted' },
        })
        end()
        return
      }
      const payload: Record<string, unknown> = { alias }
      if (event.paths) payload.paths = event.paths
      send(payload)
    })

    let rev = await readArtifactDataRev(targetId)
    poll = setInterval(() => {
      if (closed) return
      void readArtifactMeta(targetId)
        .then(async () => {
          if (closed) return
          const next = await readArtifactDataRev(targetId)
          if (closed || next === rev) return
          rev = next
          send({ alias })
        })
        .catch(() => {
          send({
            alias,
            error: { code: 'unavailable', message: 'the target artifact was deleted' },
          })
          end()
        })
    }, 2000)
    beat = setInterval(() => {
      if (closed) return
      try {
        raw.write(': beat\n\n')
      } catch {
        closed = true
        stop()
      }
    }, 15000)
    const cleanup = () => {
      if (closed) return
      closed = true
      stop()
    }
    request.raw.on('close', cleanup)
    reply.raw.on('close', cleanup)
    raw.on('error', cleanup)
  } catch (e) {
    return apiError(reply, e)
  }
}

export async function serveArtifactEvents(request: FastifyRequest, reply: FastifyReply) {
  try {
    const params = request.params as { ref?: string }
    const refSeg = params.ref ?? ''
    const query = request.query as { t?: string; v?: string }
    const open = await openRuntime(request, refSeg, strField(query.t), ['db', 'artifact', 'self'])
    const hasDb = Object.prototype.hasOwnProperty.call(open.capabilities, 'db')
    const hasVersion = Boolean(open.capabilities.artifact || open.capabilities.self)
    const askedVersion = Number(query.v)
    const follow =
      hasVersion && !refSeg.includes('@') && Number.isInteger(askedVersion) && askedVersion > 0

    reply.hijack()
    const raw = reply.raw
    raw.writeHead(200, {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-store',
      Connection: 'keep-alive',
      'X-Accel-Buffering': 'no',
      'X-Content-Type-Options': 'nosniff',
      'Access-Control-Allow-Origin': '*',
    })
    raw.write(': connected\n\n')

    let closed = false
    const send = (event: unknown) => {
      if (closed) return
      try {
        raw.write(`data: ${JSON.stringify(event)}\n\n`)
      } catch {
        closed = true
      }
    }
    const unsubscribe = subscribeArtifactEvents(open.id, (event) => {
      if (event.version !== undefined) {
        if (follow) send({ version: event.version })
        return
      }
      if (event.deleted) {
        if (hasDb) send({})
        closed = true
        try {
          raw.end()
        } catch {
          // 连接已断开
        }
        return
      }
      if (!hasDb) return
      if (event.paths) send({ paths: event.paths })
      else send({})
    })
    try {
      const meta = await readArtifactMeta(open.id)
      const latest = meta.versions[meta.versions.length - 1]?.n ?? 0
      if (follow && latest > askedVersion) send({ version: latest })
    } catch {
      // 制品已被删除时保持连接，等待页面自行离开
    }

    let rev = await readArtifactDataRev(open.id)
    const poll = setInterval(() => {
      if (closed) return
      void readArtifactDataRev(open.id)
        .then((next) => {
          if (closed || next === rev) return
          rev = next
          if (hasDb) send({})
        })
        .catch(() => {})
    }, 2000)
    const beat = setInterval(() => {
      if (closed) return
      try {
        raw.write(': ping\n\n')
      } catch {
        closed = true
      }
    }, 15000)
    const cleanup = () => {
      if (closed) {
        clearInterval(poll)
        clearInterval(beat)
        unsubscribe()
        return
      }
      closed = true
      clearInterval(poll)
      clearInterval(beat)
      unsubscribe()
    }
    request.raw.on('close', cleanup)
    reply.raw.on('close', cleanup)
    raw.on('error', cleanup)
  } catch (e) {
    return apiError(reply, e)
  }
}

export async function handleArtifactRuntimePost(request: FastifyRequest, reply: FastifyReply) {
  try {
    const params = request.params as { ref?: string; call?: string }
    const refSeg = params.ref ?? ''
    const call = params.call ?? ''
    if (call === 'db') return await handleDb(request, reply, refSeg)
    if (call === 'publish') return await handlePublish(request, reply, refSeg)
    if (call === 'meta') return await handleMeta(request, reply, refSeg)
    if (call === 'search') return await handleArtifactSearch(request, reply, refSeg)
    if (call === 'upload') return await handleUpload(request, reply, refSeg)
    if (call === 'assets') return await handleAssets(request, reply, refSeg)
    if (call === 'comments') return await handleArtifactComments(request, reply, refSeg)
    if (call === 'files') return await handleArtifactFiles(request, reply, refSeg)
    if (call === 'mcp') return await handleArtifactPageMcp(request, reply, refSeg)
    if (call === 'dictation') return await handleArtifactDictation(request, reply, refSeg)
    if (call === 'tts') return await handleArtifactTts(request, reply, refSeg)
    if (call === 'sample') return await handleArtifactSample(request, reply, refSeg)
    if (call === 'call') return await handleArtifactCall(request, reply, refSeg)
    if (call === 'desktop') return await handleArtifactDesktop(request, reply, refSeg)
    if (call === 'reads') return await handleReads(request, reply, refSeg)
    if (call === 'endpoints') return await handleEndpoints(request, reply, refSeg)
    if (call === 'server') return await handleServer(request, reply, refSeg)
    if (call === 'session') return await handleSession(request, reply, refSeg)
    if (call === 'telemetry') return await handleArtifactTelemetry(request, reply, refSeg)
    return apiError(reply, new ArtifactRuntimeError('not_found', 'no such runtime call', 404))
  } catch (e) {
    return apiError(reply, e)
  }
}

export const ARTIFACT_BLOB_CSP =
  "sandbox; default-src 'none'; img-src data:; style-src 'unsafe-inline'"

export async function serveArtifactBlob(request: FastifyRequest, reply: FastifyReply) {
  try {
    const id = String((request.params as { id?: string }).id ?? '')
    const found = await openArtifactAsset(id)
    if (!found) {
      return reply
        .status(404)
        .header('Content-Type', 'text/plain; charset=utf-8')
        .header('X-Content-Type-Options', 'nosniff')
        .send('no such asset')
    }
    const contentType = found.asset.contentType.startsWith('text/')
      ? `${found.asset.contentType}; charset=utf-8`
      : found.asset.contentType
    reply
      .header('Content-Type', contentType)
      .header('Content-Length', String(found.asset.size))
      .header('Content-Security-Policy', ARTIFACT_BLOB_CSP)
      .header('X-Content-Type-Options', 'nosniff')
      .header('Referrer-Policy', 'no-referrer')
      .header('Access-Control-Allow-Origin', '*')
      .header('Cache-Control', 'public, max-age=31536000, immutable')
      .header('ETag', `"blob-${found.asset.id}"`)
    if (request.headers['if-none-match'] === `"blob-${found.asset.id}"`) {
      return reply.status(304).send()
    }
    const st = await fs.stat(found.absolutePath)
    if (!st.isFile()) return reply.status(404).send('no such asset')
    return reply.status(200).send(createReadStream(found.absolutePath))
  } catch (e) {
    return apiError(reply, e)
  }
}
