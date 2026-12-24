/**
 * Magpie Artifacts `dictation` HTTP 入口（2026-12-23 第 318 批）。
 *
 * POST /a/<ref>/_api/dictation 只接受本机回环与外壳令牌：
 * - 请求体为浏览器 MediaRecorder 的音频（audio/webm、audio/ogg、audio/mp4、audio/wav），1 字节到 8 MiB；
 * - 令牌走 X-Magpie-Token，版本走 X-Magpie-Version，可选语言走 X-Magpie-Language（如 es、es-MX）；
 * - 复用既有 gemini-transcribe（免费 Gemini 主路 + 本机 faster-whisper 兜底），返回 {"text"}；
 * - 每制品每分钟最多 120 段，超限返回 429 与 Retry-After: 10。
 */
import type { FastifyReply, FastifyRequest } from 'fastify'
import { transcribeWithGemini, TranscribeError } from './gemini-transcribe.js'
import { parseArtifactRef, readArtifactMeta } from './relay-magpie-artifacts.js'
import { verifyArtifactShellToken } from './relay-magpie-artifacts-runtime.js'

export const ARTIFACT_DICTATION_MOST = 120
export const ARTIFACT_DICTATION_AUDIO = 8 << 20
const DICTATION_LANG = /^[A-Za-z]{2,3}(-[A-Za-z0-9]{1,8}){0,4}$/

export class ArtifactDictationError extends Error {
  readonly status: number
  readonly code: string
  readonly retryAfter?: number
  constructor(status: number, code: string, message: string, retryAfter?: number) {
    super(message)
    this.name = 'ArtifactDictationError'
    this.status = status
    this.code = code
    this.retryAfter = retryAfter
  }
}

const pieces = new Map<string, number[]>()

export function allowArtifactDictation(artifactId: string, now = Date.now()): boolean {
  const cutoff = now - 60_000
  const recent = (pieces.get(artifactId) ?? []).filter((t) => t > cutoff)
  if (recent.length >= ARTIFACT_DICTATION_MOST) {
    pieces.set(artifactId, recent)
    return false
  }
  recent.push(now)
  pieces.set(artifactId, recent)
  return true
}

export function resetArtifactDictationLimiter(): void {
  pieces.clear()
}

function loopback(request: FastifyRequest): boolean {
  const h = (request.hostname || '').toLowerCase().replace(/^\[|\]$/g, '')
  return h === 'localhost' || h === '127.0.0.1' || h === '::1'
}

function headerOf(request: FastifyRequest, name: string): string {
  const raw = request.headers[name]
  return Array.isArray(raw) ? (raw[0] ?? '') : (raw ?? '')
}

function errorReply(reply: FastifyReply, e: unknown) {
  let status = 503
  let code = 'unavailable'
  let message = 'dictation failed'
  let retryAfter: number | undefined
  if (e instanceof ArtifactDictationError) {
    status = e.status
    code = e.code
    message = e.message
    retryAfter = e.retryAfter
  }
  if (retryAfter) reply.header('Retry-After', String(retryAfter))
  return reply
    .status(status)
    .header('Content-Type', 'application/json; charset=utf-8')
    .header('Cache-Control', 'no-store')
    .header('X-Content-Type-Options', 'nosniff')
    .send(JSON.stringify({ error: { code, message } }))
}

export async function handleArtifactDictation(
  request: FastifyRequest,
  reply: FastifyReply,
  refSeg: string,
) {
  try {
    if (!loopback(request)) {
      throw new ArtifactDictationError(
        403,
        'unavailable',
        'an artifact takes dictation on this computer only',
      )
    }
    const ref = parseArtifactRef(refSeg)
    if (!ref) throw new ArtifactDictationError(404, 'unavailable', 'no such artifact here')
    let meta
    try {
      meta = await readArtifactMeta(ref.id)
    } catch {
      throw new ArtifactDictationError(404, 'unavailable', 'the artifact is gone')
    }
    const token = headerOf(request, 'x-magpie-token')
    if (!(await verifyArtifactShellToken(ref.id, token))) {
      throw new ArtifactDictationError(
        403,
        'not_granted',
        "only the viewer's shell takes dictation",
      )
    }
    const askedVersion = Number(headerOf(request, 'x-magpie-version'))
    const n =
      Number.isInteger(askedVersion) && askedVersion > 0
        ? askedVersion
        : (meta.versions[meta.versions.length - 1]?.n ?? 0)
    const version = meta.versions.find((v) => v.n === n)
    const declared =
      !!version?.capabilities &&
      (Object.prototype.hasOwnProperty.call(version.capabilities, 'dictation') ||
        Object.prototype.hasOwnProperty.call(version.capabilities, 'call'))
    if (!declared) {
      throw new ArtifactDictationError(
        403,
        'not_granted',
        "this version of the page doesn't declare dictation or call",
      )
    }
    const ctype = (headerOf(request, 'content-type').split(';')[0] ?? '').trim().toLowerCase()
    if (!['audio/webm', 'audio/ogg', 'audio/mp4', 'audio/wav'].includes(ctype)) {
      throw new ArtifactDictationError(
        400,
        'invalid_argument',
        'a piece of dictation is audio/webm, audio/ogg, audio/mp4 or audio/wav',
      )
    }
    const lang = headerOf(request, 'x-magpie-language').trim()
    if (lang && !DICTATION_LANG.test(lang)) {
      throw new ArtifactDictationError(
        400,
        'invalid_argument',
        'language is a two-letter language, optionally with a region (es, es-MX)',
      )
    }
    const audio = Buffer.isBuffer(request.body)
      ? request.body
      : typeof request.body === 'string'
        ? Buffer.from(request.body, 'utf8')
        : Buffer.alloc(0)
    if (audio.length === 0 || audio.length > ARTIFACT_DICTATION_AUDIO) {
      throw new ArtifactDictationError(
        400,
        'invalid_argument',
        `a piece of dictation is 1 byte to ${ARTIFACT_DICTATION_AUDIO >> 20} MiB`,
      )
    }
    if (!allowArtifactDictation(ref.id)) {
      throw new ArtifactDictationError(
        429,
        'rate_limited',
        `a page takes at most ${ARTIFACT_DICTATION_MOST} pieces of dictation a minute`,
        10,
      )
    }
    const model = process.env.RELAY_MAGPIE_DICTATION_MODEL || 'gemini-transcribe-1'
    const out = await transcribeWithGemini({
      model,
      audioBase64: audio.toString('base64'),
      language: lang ? lang.split('-')[0]!.toLowerCase() : undefined,
      timeoutMs: 120_000,
    })
    return reply
      .header('Content-Type', 'application/json; charset=utf-8')
      .header('Cache-Control', 'no-store')
      .header('X-Content-Type-Options', 'nosniff')
      .send(JSON.stringify({ text: out.text ?? '' }))
  } catch (e) {
    if (e instanceof TranscribeError) {
      if (e.status === 400 || e.status === 413) {
        return errorReply(reply, new ArtifactDictationError(400, 'invalid_argument', e.message))
      }
      return errorReply(
        reply,
        new ArtifactDictationError(
          503,
          'unavailable',
          'dictation needs a speech-to-text model (configure gemini-transcribe or local whisper)',
        ),
      )
    }
    return errorReply(reply, e)
  }
}
