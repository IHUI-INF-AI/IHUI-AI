/**
 * Magpie Artifacts `tts` HTTP 入口（2026-12-23 第 320 批）。
 *
 * POST /a/<ref>/_api/tts 只接受本机回环与外壳令牌（JSON：{t, text, voice, language?, version}）：
 * - 文本先按 Markdown 去格式，1 到 2000 字符；voice 为 buttery / airy / glassy / rounded；
 * - 复用本仓免费 edge-tts 通道（ai-service /api/voice/tts，零 key 零成本），不接付费 TTS 兜底；
 * - 每制品每分钟最多 60 行，超限返回 429 与 Retry-After: 10。
 */
import type { FastifyReply, FastifyRequest } from 'fastify'
import { aiServiceFetch } from '../utils/ai-service-fetch.js'
import { parseArtifactRef, readArtifactMeta } from './relay-magpie-artifacts.js'
import { verifyArtifactShellToken } from './relay-magpie-artifacts-runtime.js'

export const ARTIFACT_TTS_MOST = 60
export const ARTIFACT_TTS_TEXT = 2000
const TTS_LANG = /^[A-Za-z]{2,3}(-[A-Za-z0-9]{1,8}){0,4}$/
const TTS_VOICES = ['buttery', 'airy', 'glassy', 'rounded'] as const

export class ArtifactTtsError extends Error {
  readonly status: number
  readonly code: string
  readonly retryAfter?: number
  constructor(status: number, code: string, message: string, retryAfter?: number) {
    super(message)
    this.name = 'ArtifactTtsError'
    this.status = status
    this.code = code
    this.retryAfter = retryAfter
  }
}

const lines = new Map<string, number[]>()

export function allowArtifactTts(artifactId: string, now = Date.now()): boolean {
  const cutoff = now - 60_000
  const recent = (lines.get(artifactId) ?? []).filter((t) => t > cutoff)
  if (recent.length >= ARTIFACT_TTS_MOST) {
    lines.set(artifactId, recent)
    return false
  }
  recent.push(now)
  lines.set(artifactId, recent)
  return true
}

export function resetArtifactTtsLimiter(): void {
  lines.clear()
}

/** 把一行 Markdown 还原为可朗读的纯文本（链接留文字、图片留替代文字、去修饰符与标签）。 */
export function plainOfArtifactMarkdown(input: string): string {
  return input
    .replace(/```[^\n]*\n?([\s\S]*?)```/g, '$1')
    .replace(/`([^`]*)`/g, '$1')
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/^\s{0,3}(?:#{1,6}|>|[-*+]|\d+[.)])\s+/gm, '')
    .replace(/[*_~]{1,3}([^*_~]+)[*_~]{1,3}/g, '$1')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

const EDGE_VOICES: Record<string, Record<string, string>> = {
  zh: {
    buttery: 'zh-CN-XiaoxiaoNeural',
    airy: 'zh-TW-HsiaoChenNeural',
    glassy: 'zh-CN-YunyangNeural',
    rounded: 'zh-CN-YunxiNeural',
  },
  en: {
    buttery: 'en-US-AriaNeural',
    airy: 'en-GB-SoniaNeural',
    glassy: 'en-US-GuyNeural',
    rounded: 'en-US-GuyNeural',
  },
  ja: {
    buttery: 'ja-JP-NanamiNeural',
    airy: 'ja-JP-NanamiNeural',
    glassy: 'ja-JP-NanamiNeural',
    rounded: 'ja-JP-NanamiNeural',
  },
  ko: {
    buttery: 'ko-KR-SunHiNeural',
    airy: 'ko-KR-SunHiNeural',
    glassy: 'ko-KR-SunHiNeural',
    rounded: 'ko-KR-SunHiNeural',
  },
}

/** 契约声音名 + 可选语言 → 免费 edge-tts 白名单声音。 */
export function edgeVoiceFor(voice: string, language?: string): string {
  const lang = (language || 'zh').split('-')[0]!.toLowerCase()
  const table = EDGE_VOICES[lang] ?? EDGE_VOICES.zh!
  return table[voice] ?? 'zh-CN-XiaoxiaoNeural'
}

function loopback(request: FastifyRequest): boolean {
  const h = (request.hostname || '').toLowerCase().replace(/^\[|\]$/g, '')
  return h === 'localhost' || h === '127.0.0.1' || h === '::1'
}

function errorReply(reply: FastifyReply, e: unknown) {
  let status = 503
  let code = 'unavailable'
  let message = 'tts failed'
  let retryAfter: number | undefined
  if (e instanceof ArtifactTtsError) {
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

type TtsBody = {
  t?: unknown
  text?: unknown
  voice?: unknown
  language?: unknown
  version?: unknown
}

function parseBody(request: FastifyRequest): TtsBody {
  const raw = request.body
  if (Buffer.isBuffer(raw)) {
    if (raw.length > 16 << 10)
      throw new ArtifactTtsError(
        400,
        'invalid_argument',
        'a line is a JSON object of at most 16 KiB',
      )
    try {
      const j = JSON.parse(raw.toString('utf8'))
      if (!j || typeof j !== 'object' || Array.isArray(j)) throw new Error('not object')
      return j as TtsBody
    } catch {
      throw new ArtifactTtsError(
        400,
        'invalid_argument',
        'a line is a JSON object of at most 16 KiB',
      )
    }
  }
  if (typeof raw === 'string') {
    if (raw.length > 16 << 10)
      throw new ArtifactTtsError(
        400,
        'invalid_argument',
        'a line is a JSON object of at most 16 KiB',
      )
    try {
      const j = JSON.parse(raw)
      if (!j || typeof j !== 'object' || Array.isArray(j)) throw new Error('not object')
      return j as TtsBody
    } catch {
      throw new ArtifactTtsError(
        400,
        'invalid_argument',
        'a line is a JSON object of at most 16 KiB',
      )
    }
  }
  if (raw && typeof raw === 'object' && !Array.isArray(raw)) return raw as TtsBody
  throw new ArtifactTtsError(400, 'invalid_argument', 'a line is a JSON object of at most 16 KiB')
}

export async function handleArtifactTts(
  request: FastifyRequest,
  reply: FastifyReply,
  refSeg: string,
) {
  try {
    if (!loopback(request)) {
      throw new ArtifactTtsError(
        403,
        'unavailable',
        'an artifact reads aloud on this computer only',
      )
    }
    const ref = parseArtifactRef(refSeg)
    if (!ref) throw new ArtifactTtsError(404, 'unavailable', 'no such artifact here')
    let meta
    try {
      meta = await readArtifactMeta(ref.id)
    } catch {
      throw new ArtifactTtsError(404, 'unavailable', 'the artifact is gone')
    }
    const c = parseBody(request)
    const token = typeof c.t === 'string' ? c.t : ''
    if (!(await verifyArtifactShellToken(ref.id, token))) {
      throw new ArtifactTtsError(403, 'not_granted', "only the viewer's shell reads a page aloud")
    }
    const askedVersion = Number(c.version)
    const n =
      Number.isInteger(askedVersion) && askedVersion > 0
        ? askedVersion
        : (meta.versions[meta.versions.length - 1]?.n ?? 0)
    const version = meta.versions.find((v) => v.n === n)
    if (
      !version?.capabilities ||
      !Object.prototype.hasOwnProperty.call(version.capabilities, 'tts')
    ) {
      throw new ArtifactTtsError(403, 'not_granted', "this version of the page doesn't declare tts")
    }
    const text = plainOfArtifactMarkdown(typeof c.text === 'string' ? c.text.trim() : '')
    const chars = Array.from(text).length
    if (chars === 0 || chars > ARTIFACT_TTS_TEXT) {
      throw new ArtifactTtsError(
        400,
        'invalid_argument',
        `a line is 1 to ${ARTIFACT_TTS_TEXT} characters`,
      )
    }
    const voice = typeof c.voice === 'string' && c.voice ? c.voice : 'buttery'
    if (!(TTS_VOICES as readonly string[]).includes(voice)) {
      throw new ArtifactTtsError(
        400,
        'invalid_argument',
        'voice is buttery, airy, glassy or rounded',
      )
    }
    const language = typeof c.language === 'string' ? c.language : ''
    if (language && !TTS_LANG.test(language)) {
      throw new ArtifactTtsError(
        400,
        'invalid_argument',
        'language is a BCP 47 tag such as en or pt-BR',
      )
    }
    if (!allowArtifactTts(ref.id)) {
      throw new ArtifactTtsError(
        429,
        'rate_limited',
        `a page reads at most ${ARTIFACT_TTS_MOST} lines a minute`,
        10,
      )
    }
    const edgeVoice = edgeVoiceFor(voice, language)
    let resp: Response
    try {
      resp = await aiServiceFetch(null, '/api/voice/tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text, voice: edgeVoice, rate: '+0%' }),
        timeoutMs: 60_000,
      })
    } catch {
      throw new ArtifactTtsError(
        503,
        'unavailable',
        'reading aloud needs the free edge-tts voice service',
      )
    }
    const ctype = (resp.headers.get('content-type') || '').split(';')[0]!.trim().toLowerCase()
    if (!resp.ok || !ctype.startsWith('audio/')) {
      throw new ArtifactTtsError(
        503,
        'unavailable',
        'reading aloud needs the free edge-tts voice service',
      )
    }
    const audio = Buffer.from(await resp.arrayBuffer())
    if (!audio.length) {
      throw new ArtifactTtsError(
        503,
        'unavailable',
        'reading aloud needs the free edge-tts voice service',
      )
    }
    return reply
      .header('Content-Type', ctype === 'audio/mpeg' ? 'audio/mpeg' : ctype)
      .header('Cache-Control', 'no-store')
      .header('X-Content-Type-Options', 'nosniff')
      .send(audio)
  } catch (e) {
    return errorReply(reply, e)
  }
}
