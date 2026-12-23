/**
 * Magpie Artifacts call HTTP 入口（2026-12-23 第 363 批，对标上游 artifacts_call.go）。
 *
 * POST /a/<ref>/_api/call：只接受本机回环与查看器外壳令牌，版本需声明 call。
 * 操作：start / turn / toolResult / config / end；服务实现见 relay-magpie-artifacts-call.ts。
 */
import type { FastifyReply, FastifyRequest } from 'fastify'
import { parseArtifactRef, readArtifactMeta } from './relay-magpie-artifacts.js'
import { verifyArtifactShellToken } from './relay-magpie-artifacts-runtime.js'
import {
  ArtifactCallError,
  configCall,
  endCall,
  startCall,
  toolResultCall,
  turnCall,
} from './relay-magpie-artifacts-call.js'

const CALL_BODY_MAX = 12 << 20

function loopback(request: FastifyRequest): boolean {
  const h = (request.hostname || '').toLowerCase().replace(/^\[|\]$/g, '')
  return h === 'localhost' || h === '127.0.0.1' || h === '::1'
}

function parseBody(request: FastifyRequest): Record<string, unknown> {
  const raw = request.body
  if (Buffer.isBuffer(raw)) {
    if (raw.length > CALL_BODY_MAX) {
      throw new ArtifactCallError(400, 'invalid_argument', 'a call request is at most 12 MiB')
    }
    try {
      const j = JSON.parse(raw.toString('utf8')) as unknown
      if (!j || typeof j !== 'object' || Array.isArray(j)) throw new Error('not object')
      return j as Record<string, unknown>
    } catch {
      throw new ArtifactCallError(400, 'invalid_argument', 'a call request must be a JSON object')
    }
  }
  if (typeof raw === 'string') {
    if (raw.length > CALL_BODY_MAX) {
      throw new ArtifactCallError(400, 'invalid_argument', 'a call request is at most 12 MiB')
    }
    try {
      const j = JSON.parse(raw) as unknown
      if (!j || typeof j !== 'object' || Array.isArray(j)) throw new Error('not object')
      return j as Record<string, unknown>
    } catch {
      throw new ArtifactCallError(400, 'invalid_argument', 'a call request must be a JSON object')
    }
  }
  if (raw && typeof raw === 'object' && !Array.isArray(raw)) return raw as Record<string, unknown>
  throw new ArtifactCallError(400, 'invalid_argument', 'a call request must be a JSON object')
}

function errorReply(reply: FastifyReply, e: unknown) {
  let status = 503
  let code = 'unavailable'
  let message = 'call failed'
  if (e instanceof ArtifactCallError) {
    status = e.status
    code = e.code
    message = e.message
  } else if (e && typeof e === 'object') {
    const err = e as { status?: unknown; code?: unknown; message?: unknown }
    if (typeof err.status === 'number' && err.status >= 400 && err.status < 600) {
      status = err.status
    }
    if (typeof err.code === 'string' && err.code) code = err.code
    if (typeof err.message === 'string' && err.message) message = err.message
  }
  return reply
    .status(status)
    .header('Content-Type', 'application/json; charset=utf-8')
    .header('Cache-Control', 'no-store')
    .header('X-Content-Type-Options', 'nosniff')
    .send(JSON.stringify({ error: { code, message } }))
}

export async function handleArtifactCall(
  request: FastifyRequest,
  reply: FastifyReply,
  refSeg: string,
) {
  try {
    if (!loopback(request)) {
      throw new ArtifactCallError(403, 'unavailable', 'voice calls run on this computer only')
    }
    const ref = parseArtifactRef(refSeg)
    if (!ref) throw new ArtifactCallError(404, 'unavailable', 'no such artifact here')
    let meta
    try {
      meta = await readArtifactMeta(ref.id)
    } catch {
      throw new ArtifactCallError(404, 'unavailable', 'the artifact is gone')
    }
    const body = parseBody(request)
    const token = typeof body.t === 'string' ? body.t : ''
    if (!(await verifyArtifactShellToken(ref.id, token))) {
      throw new ArtifactCallError(403, 'not_granted', "only the viewer's shell starts a call")
    }
    const askedVersion = Number(body.version)
    const n =
      Number.isInteger(askedVersion) && askedVersion > 0
        ? askedVersion
        : (meta.versions[meta.versions.length - 1]?.n ?? 0)
    const version = meta.versions.find((v) => v.n === n)
    if (
      !version?.capabilities ||
      !Object.prototype.hasOwnProperty.call(version.capabilities, 'call')
    ) {
      throw new ArtifactCallError(
        403,
        'not_granted',
        "this version of the page doesn't declare call",
      )
    }
    const op = typeof body.op === 'string' ? body.op : ''
    let out: unknown
    if (op === 'start') out = await startCall(ref.id, version.capabilities.call, body)
    else if (op === 'turn') out = await turnCall(ref.id, body)
    else if (op === 'toolResult') out = await toolResultCall(ref.id, body)
    else if (op === 'config') out = configCall(ref.id, body)
    else if (op === 'end') out = endCall(ref.id, body)
    else throw new ArtifactCallError(400, 'invalid_argument', `unknown call op: ${op}`)
    return reply
      .header('Content-Type', 'application/json; charset=utf-8')
      .header('Cache-Control', 'no-store')
      .header('X-Content-Type-Options', 'nosniff')
      .send(JSON.stringify(out))
  } catch (e) {
    return errorReply(reply, e)
  }
}
