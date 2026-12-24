/**
 * Magpie Artifacts desktop HTTP 入口（2026-12-23 第 366 批，对标上游 artifacts_desktop.go）。
 *
 * POST /a/<ref>/_api/desktop：只接受本机回环 Host 与查看器外壳令牌，版本需声明 desktop；
 * 三层权限 default/app/full，仅查看器可通过单独 tier 字段改档。
 * GET  /a/<ref>/_api/desktop/events：同一鉴权下的 SSE 事件流（进程输出、退出等）。
 */
import type { FastifyReply, FastifyRequest } from 'fastify'
import { parseArtifactRef, readArtifactMeta } from './relay-magpie-artifacts.js'
import { verifyArtifactShellToken } from './relay-magpie-artifacts-runtime.js'
import {
  desktopStateHeld,
  handleDesktopCall,
  parseDesktopConfig,
  parseDesktopTier,
  readDesktopTier,
  requiredDesktopTier,
  desktopTierAllows,
  subscribeDesktopEvents,
  writeDesktopTier,
  type DesktopConfig,
  type DesktopResponse,
} from './relay-magpie-artifacts-desktop.js'

const DESKTOP_BODY_MAX = 4 << 20
const DESKTOP_WHERE =
  "the desktop is the computer's magpie runs on: only a browser on it, at its own address, can use it"
const DESKTOP_HEARTBEAT = 15_000

function loopback(request: FastifyRequest): boolean {
  const h = (request.hostname || '').toLowerCase().replace(/^\[|\]$/g, '')
  return h === 'localhost' || h === '127.0.0.1' || h === '::1'
}

function desktopErr(code: string, message: string): DesktopResponse {
  return { ok: false, error: { code, message } }
}

function sendJson(reply: FastifyReply, status: number, body: DesktopResponse) {
  return reply
    .status(status)
    .header('Content-Type', 'application/json; charset=utf-8')
    .header('Cache-Control', 'no-store')
    .header('X-Content-Type-Options', 'nosniff')
    .send(JSON.stringify(body))
}

function rawBody(request: FastifyRequest): Buffer {
  const b = request.body
  if (Buffer.isBuffer(b)) return b
  if (typeof b === 'string') return Buffer.from(b, 'utf8')
  if (b && typeof b === 'object') return Buffer.from(JSON.stringify(b), 'utf8')
  return Buffer.alloc(0)
}

interface ParsedDesktopBody {
  token: string
  version: number
  module: string
  method: string
  args: unknown[]
  tier: string
}

function parseDesktopBody(raw: Buffer): ParsedDesktopBody | DesktopResponse {
  if (raw.length > DESKTOP_BODY_MAX) {
    return desktopErr('EINVAL', 'desktop RPC body exceeds 4 MiB')
  }
  let parsed: unknown
  try {
    parsed = JSON.parse(raw.toString('utf8'))
  } catch (e) {
    return desktopErr('EINVAL', 'invalid JSON: ' + (e instanceof Error ? e.message : String(e)))
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return desktopErr('EINVAL', 'invalid JSON: the call must be a JSON object')
  }
  const b = parsed as Record<string, unknown>
  if (b.t !== undefined && typeof b.t !== 'string') {
    return desktopErr('EINVAL', 'invalid JSON: t must be a string')
  }
  if (b.tier !== undefined && typeof b.tier !== 'string') {
    return desktopErr('EINVAL', 'invalid JSON: tier must be a string')
  }
  if (b.module !== undefined && typeof b.module !== 'string') {
    return desktopErr('EINVAL', 'invalid JSON: module must be a string')
  }
  if (b.method !== undefined && typeof b.method !== 'string') {
    return desktopErr('EINVAL', 'invalid JSON: method must be a string')
  }
  if (b.args !== undefined && !Array.isArray(b.args)) {
    return desktopErr('EINVAL', 'invalid JSON: args must be an array')
  }
  const version =
    typeof b.version === 'number' && Number.isFinite(b.version) ? Math.floor(b.version) : 0
  return {
    token: typeof b.t === 'string' ? b.t : '',
    version,
    module: typeof b.module === 'string' ? b.module : '',
    method: typeof b.method === 'string' ? b.method : '',
    args: Array.isArray(b.args) ? b.args : [],
    tier: typeof b.tier === 'string' ? b.tier : '',
  }
}

export async function handleArtifactDesktop(
  request: FastifyRequest,
  reply: FastifyReply,
  refSeg: string,
) {
  reply.header('Cache-Control', 'no-store').header('X-Content-Type-Options', 'nosniff')
  if (!loopback(request)) {
    return sendJson(reply, 403, desktopErr('EPERM', DESKTOP_WHERE))
  }
  const ref = parseArtifactRef(refSeg)
  if (!ref) return sendJson(reply, 404, desktopErr('ENOENT', 'no such artifact'))
  const raw = rawBody(request)
  const body = parseDesktopBody(raw)
  if ('ok' in body) {
    if (!body.ok) {
      const status = body.error.message.includes('exceeds') ? 413 : 400
      return sendJson(reply, status, body)
    }
    return sendJson(reply, 400, body)
  }
  if (!(await verifyArtifactShellToken(ref.id, body.token))) {
    return sendJson(reply, 403, desktopErr('EPERM', 'only the viewer shell may call desktop RPCs'))
  }
  let meta
  try {
    meta = await readArtifactMeta(ref.id)
  } catch {
    return sendJson(reply, 404, desktopErr('ENOENT', 'artifact not found'))
  }
  const latest = meta.versions[meta.versions.length - 1]?.n ?? 0
  const n = body.version > 0 ? body.version : ref.version > 0 ? ref.version : latest
  const version = meta.versions.find((v) => v.n === n)
  if (
    !version?.capabilities ||
    !Object.prototype.hasOwnProperty.call(version.capabilities, 'desktop')
  ) {
    return sendJson(reply, 403, desktopErr('EPERM', 'this version does not declare desktop'))
  }
  const filesDir = typeof version.filesDir === 'string' ? version.filesDir : ''
  const cfg: DesktopConfig = parseDesktopConfig(version.capabilities.desktop)
  let tier = readDesktopTier(ref.id)

  if (body.tier) {
    const next = parseDesktopTier(body.tier)
    if (!next || body.module || body.method) {
      return sendJson(
        reply,
        400,
        desktopErr('EINVAL', 'tier must be default, app, or full, and sent alone'),
      )
    }
    try {
      if (!writeDesktopTier(ref.id, next)) {
        return sendJson(reply, 500, desktopErr('EIO', 'artifact metadata is gone'))
      }
    } catch (e) {
      return sendJson(reply, 500, desktopErr('EIO', e instanceof Error ? e.message : String(e)))
    }
    tier = next
    desktopStateHeld(ref.id, next)
    return sendJson(reply, 200, { ok: true, value: { tier: next } })
  }

  if (body.module === 'permissions') {
    if (body.method === 'state') {
      const need = typeof body.args[0] === 'string' ? (body.args[0] as string) : ''
      if (need) {
        const nt = parseDesktopTier(need)
        if (nt) {
          return sendJson(reply, 200, {
            ok: true,
            value: { tier, granted: desktopTierAllows(tier, nt) },
          })
        }
      }
      return sendJson(reply, 200, { ok: true, value: { tier } })
    }
    return sendJson(reply, 403, desktopErr('EPERM', 'only the viewer sets the desktop tier'))
  }

  const reqTier = requiredDesktopTier(body.module, body.method)
  if (!desktopTierAllows(tier, reqTier)) {
    return sendJson(
      reply,
      403,
      desktopErr(
        'EPERM',
        `${body.module}.${body.method} requires "${reqTier}" desktop permission tier (current: "${tier}")`,
      ),
    )
  }
  const known = [
    'os',
    'fs',
    'shell',
    'window',
    'notification',
    'dialog',
    'clipboard',
    'screen',
    'childProcess',
    'pty',
    'globalShortcut',
    'Menu',
    'app',
    'tray',
    'install',
  ]
  if (!known.includes(body.module)) {
    return sendJson(
      reply,
      400,
      desktopErr('EINVAL', `unknown desktop module ${JSON.stringify(body.module)}`),
    )
  }
  const out = await handleDesktopCall({
    id: ref.id,
    filesDir,
    tier,
    config: cfg,
    module: body.module,
    method: body.method,
    args: body.args,
  })
  return sendJson(reply, 200, out)
}

export async function serveArtifactDesktopEvents(request: FastifyRequest, reply: FastifyReply) {
  const refuse = (status: number, code: string, message: string) => {
    return reply
      .status(status)
      .header('Content-Type', 'application/json; charset=utf-8')
      .header('Cache-Control', 'no-store')
      .header('X-Content-Type-Options', 'nosniff')
      .send(JSON.stringify({ error: { code, message } }))
  }
  if (!loopback(request)) return refuse(403, 'unavailable', DESKTOP_WHERE)
  const params = request.params as { ref?: string }
  const ref = parseArtifactRef(strParam(params.ref))
  if (!ref) return refuse(404, 'not_found', 'no such artifact')
  const query = request.query as { t?: string }
  if (!(await verifyArtifactShellToken(ref.id, strParam(query.t)))) {
    return refuse(403, 'not_granted', 'shell token required')
  }
  let meta
  try {
    meta = await readArtifactMeta(ref.id)
  } catch {
    return refuse(404, 'not_found', 'artifact gone')
  }
  const latest = meta.versions[meta.versions.length - 1]?.n ?? 0
  const n = ref.version > 0 ? ref.version : latest
  const version = meta.versions.find((v) => v.n === n)
  if (
    !version?.capabilities ||
    !Object.prototype.hasOwnProperty.call(version.capabilities, 'desktop')
  ) {
    return refuse(403, 'not_granted', 'desktop not declared')
  }
  const cfg = parseDesktopConfig(version.capabilities.desktop)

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
  raw.write(': ok\n\n')

  let closed = false
  const unsubscribe = subscribeDesktopEvents(ref.id, cfg, (ev) => {
    if (closed) return
    try {
      raw.write(`data: ${JSON.stringify(ev)}\n\n`)
    } catch {
      closed = true
    }
  })
  const beat = setInterval(() => {
    if (closed) return
    try {
      raw.write(': ping\n\n')
    } catch {
      closed = true
    }
  }, DESKTOP_HEARTBEAT)
  if (typeof beat.unref === 'function') beat.unref()
  const cleanup = () => {
    if (closed) {
      clearInterval(beat)
      unsubscribe()
      return
    }
    closed = true
    clearInterval(beat)
    unsubscribe()
  }
  request.raw.on('close', cleanup)
  reply.raw.on('close', cleanup)
  raw.on('error', cleanup)
}

function strParam(v: unknown): string {
  return typeof v === 'string' ? v : ''
}
