// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * Gemini Transcribe 语音转写（2026-12-18 立）。
 *
 * 链路：账号池（ai_relay_key_pool · provider_code='gemini'）取解密后的 key →
 * 经出站代理（PROXY_URL / proxiedFetch）调用谷歌原生
 * `POST /v1beta/models/gemini-transcribe-1:generateContent`（inlineData 传音频）→
 * 取 `audioTranscription.text`（缺省退化到 `text`）。
 *
 * 免费档限流：30 RPM / 100,000 TPM / 300 RPD。额度耗尽（429）、账号池无可用 key、
 * 上游 5xx 或网络故障时，自动回落到本机 ai-service 的 faster-whisper（零成本、不限量），
 * 保证对外入口不因免费额度中断；用户输入本身不合法（空音频、过大）不回落。
 */
import { and, desc, eq } from 'drizzle-orm'
import { aiRelayKeyPool } from '@ihui/database'
import { dbRead } from '../db/index.js'
import { config } from '../config/index.js'
import { decryptJSON, type EncryptedPayload } from '../utils/crypto.js'
import { fetchWithinDeadline } from '../utils/fetch-deadline.js'
import { isProxiedUrl, proxiedFetch } from '../utils/proxy-dispatcher.js'

/** 谷歌原生 Gemini 接口根地址（v1beta，非 OpenAI 兼容路径）。 */
const GEMINI_NATIVE_BASE = 'https://generativelanguage.googleapis.com/v1beta'
/** Gemini inlineData 单请求上限约 20MB（含 base64 膨胀）；原始音频控制在 14MB 以内。 */
const MAX_INLINE_AUDIO_BYTES = 14 * 1024 * 1024
const DEFAULT_TIMEOUT_MS = 120_000
const MAX_KEYS_TO_TRY = 10

interface GeminiTranscribeInput {
  model: string
  audioBase64?: string
  audioUrl?: string
  language?: string
  timeoutMs?: number
}

export interface TranscribeResult {
  text: string
  language?: string
  /** 实际出结果的引擎：gemini=谷歌转写、local-whisper=本机 Whisper 回落。 */
  engine: 'gemini' | 'local-whisper'
}

/** 带分类的转写错误：fallbackable=false 表示输入问题，直接返回给调用方，不浪费本地推理。 */
export class TranscribeError extends Error {
  readonly status: number
  readonly fallbackable: boolean
  readonly upstreamStatus?: number

  constructor(message: string, status: number, fallbackable: boolean, upstreamStatus?: number) {
    super(message)
    this.name = 'TranscribeError'
    this.status = status
    this.fallbackable = fallbackable
    this.upstreamStatus = upstreamStatus
  }
}

interface ResolvedAudio {
  bytes: Buffer
  mime: string
  filename: string
}

interface GeminiPart {
  text?: string
  audioTranscription?: { text?: string; languageCode?: string }
}

interface GeminiResponse {
  candidates?: Array<{ content?: { parts?: GeminiPart[] } }>
  error?: { message?: string; status?: string }
}

interface WhisperResponse {
  text?: string
  stub?: boolean
  model?: string
  detail?: string
}

async function outboundFetch(
  url: string,
  init: { method?: string; headers?: Record<string, string>; body?: string },
  timeoutMs: number,
): Promise<Response> {
  if (isProxiedUrl(url)) {
    return proxiedFetch(url, { ...init, timeoutMs })
  }
  return fetchWithinDeadline(url, init, { timeoutMs, label: 'gemini-transcribe 出站请求' })
}

function sniffAudioMime(bytes: Buffer, declared?: string): string {
  const d = (declared ?? '').split(';')[0]?.trim().toLowerCase() ?? ''
  if (d.startsWith('audio/')) return d
  if (bytes.length >= 12) {
    const riff = bytes.subarray(0, 4).toString('latin1')
    const wave = bytes.subarray(8, 12).toString('latin1')
    if (riff === 'RIFF' && wave === 'WAVE') return 'audio/wav'
    if (bytes.subarray(0, 4).toString('latin1') === 'OggS') return 'audio/ogg'
    if (bytes.subarray(0, 4).toString('latin1') === 'fLaC') return 'audio/flac'
    if (bytes.subarray(4, 8).toString('latin1') === 'ftyp') return 'audio/mp4'
  }
  const b0 = bytes[0] ?? 0
  const b1 = bytes[1] ?? 0
  if ((b0 === 0x49 && b1 === 0x44) /* "ID" */ || (b0 === 0xff && (b1 & 0xe0) === 0xe0)) {
    return 'audio/mpeg'
  }
  return 'audio/wav'
}

function extForMime(mime: string): string {
  switch (mime) {
    case 'audio/mpeg':
      return 'mp3'
    case 'audio/ogg':
    case 'audio/opus':
      return 'ogg'
    case 'audio/mp4':
    case 'audio/m4a':
    case 'audio/x-m4a':
      return 'm4a'
    case 'audio/flac':
      return 'flac'
    case 'audio/webm':
      return 'webm'
    case 'audio/aac':
      return 'aac'
    case 'audio/aiff':
      return 'aiff'
    default:
      return 'wav'
  }
}

async function resolveAudio(
  input: GeminiTranscribeInput,
  timeoutMs: number,
): Promise<ResolvedAudio> {
  if (input.audioBase64 && input.audioBase64.trim()) {
    const raw = input.audioBase64.trim()
    let b64 = raw
    let declaredMime: string | undefined
    if (raw.startsWith('data:')) {
      const comma = raw.indexOf(',')
      if (comma < 0) throw new TranscribeError('音频 data URL 格式不正确', 400, false)
      declaredMime = raw.slice(5, comma).split(';')[0] || undefined
      b64 = raw.slice(comma + 1)
    }
    b64 = b64.replace(/\s+/g, '')
    const bytes = Buffer.from(b64, 'base64')
    if (bytes.length === 0) throw new TranscribeError('音频内容为空', 400, false)
    if (bytes.length > MAX_INLINE_AUDIO_BYTES) {
      throw new TranscribeError('音频过大（超过 14MB），请压缩或分段后再试', 413, false)
    }
    const mime = sniffAudioMime(bytes, declaredMime)
    return { bytes, mime, filename: `audio.${extForMime(mime)}` }
  }

  if (input.audioUrl) {
    const resp = await outboundFetch(input.audioUrl, { method: 'GET' }, timeoutMs)
    if (!resp.ok) {
      await resp.body?.cancel().catch(() => {})
      throw new TranscribeError(`音频下载失败（HTTP ${resp.status}）`, 502, true)
    }
    const declaredLength = Number(resp.headers.get('content-length') ?? '')
    if (Number.isFinite(declaredLength) && declaredLength > MAX_INLINE_AUDIO_BYTES) {
      await resp.body?.cancel().catch(() => {})
      throw new TranscribeError('音频过大（超过 14MB），请压缩或分段后再试', 413, false)
    }
    const buf = Buffer.from(await resp.arrayBuffer())
    if (buf.length === 0) throw new TranscribeError('音频内容为空', 400, false)
    if (buf.length > MAX_INLINE_AUDIO_BYTES) {
      throw new TranscribeError('音频过大（超过 14MB），请压缩或分段后再试', 413, false)
    }
    const contentType = resp.headers.get('content-type') ?? undefined
    const mime = sniffAudioMime(buf, contentType)
    return { bytes: buf, mime, filename: `audio.${extForMime(mime)}` }
  }

  throw new TranscribeError('缺少音频内容', 400, false)
}

export async function loadGeminiKeys(): Promise<string[]> {
  const rows = await dbRead
    .select({ apiKeyEnc: aiRelayKeyPool.apiKeyEnc })
    .from(aiRelayKeyPool)
    .where(
      and(
        eq(aiRelayKeyPool.providerCode, 'gemini'),
        eq(aiRelayKeyPool.isEnabled, true),
        eq(aiRelayKeyPool.tempUnschedulable, false),
      ),
    )
    .orderBy(desc(aiRelayKeyPool.weight), desc(aiRelayKeyPool.priority))
    .limit(MAX_KEYS_TO_TRY)

  const keys: string[] = []
  for (const row of rows) {
    try {
      const raw = row.apiKeyEnc
      const payload = (typeof raw === 'string' ? JSON.parse(raw) : raw) as EncryptedPayload
      const plain = decryptJSON(payload)
      const key = typeof plain === 'string' ? plain : String(plain ?? '')
      if (key.trim()) keys.push(key.trim())
    } catch {
      // 坏 key 跳过：还有其它可用 key 时不影响调度，全坏会走本地 Whisper 回落
    }
  }
  return keys
}

async function callGemini(opts: {
  key: string
  model: string
  audio: ResolvedAudio
  timeoutMs: number
}): Promise<{ text: string; language?: string }> {
  const url = `${GEMINI_NATIVE_BASE}/models/${encodeURIComponent(opts.model)}:generateContent`
  const body = JSON.stringify({
    contents: [
      {
        role: 'user',
        parts: [
          { inlineData: { mimeType: opts.audio.mime, data: opts.audio.bytes.toString('base64') } },
        ],
      },
    ],
  })
  const resp = await outboundFetch(
    url,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': opts.key },
      body,
    },
    opts.timeoutMs,
  )
  const data = (await resp.json().catch(() => null)) as GeminiResponse | null
  if (!resp.ok) {
    const upstreamMsg = data?.error?.message ?? `HTTP ${resp.status}`
    const brief = upstreamMsg.length > 200 ? `${upstreamMsg.slice(0, 200)}…` : upstreamMsg
    throw new TranscribeError(
      `Gemini 转写失败（HTTP ${resp.status}）：${brief}`,
      resp.status === 429 ? 429 : 502,
      true,
      resp.status,
    )
  }

  let text = ''
  let languageCode = ''
  for (const cand of data?.candidates ?? []) {
    for (const part of cand.content?.parts ?? []) {
      const piece = part.audioTranscription?.text ?? part.text ?? ''
      if (piece) text += piece
      if (!languageCode && part.audioTranscription?.languageCode) {
        languageCode = part.audioTranscription.languageCode
      }
    }
    if (text) break
  }
  if (!text.trim()) throw new TranscribeError('Gemini 未返回转写结果', 502, true)
  return { text: text.trim(), language: languageCode || undefined }
}

async function callLocalWhisper(opts: {
  audio: ResolvedAudio
  language?: string
  timeoutMs: number
}): Promise<{ text: string }> {
  const form = new FormData()
  form.append(
    'file',
    new Blob([Uint8Array.from(opts.audio.bytes)], { type: opts.audio.mime }),
    opts.audio.filename,
  )
  if (opts.language) form.append('language', opts.language)
  const base = config.AI_SERVICE_URL.replace(/\/+$/, '')
  const resp = await fetchWithinDeadline(
    `${base}/api/voice/stt`,
    { method: 'POST', body: form },
    { timeoutMs: opts.timeoutMs, label: 'gemini-transcribe→本地 Whisper 回落' },
  )
  const data = (await resp.json().catch(() => null)) as WhisperResponse | null
  if (!resp.ok) throw new Error(data?.detail ?? `本地转写服务返回 HTTP ${resp.status}`)
  if (!data || data.stub || typeof data.text !== 'string' || !data.text.trim()) {
    throw new Error('本地 Whisper 未返回有效文本')
  }
  return { text: data.text.trim() }
}

/**
 * 用 Gemini 转写一段音频；失败时自动回落本机 Whisper。
 * 抛出的 TranscribeError.status 可直接作为 HTTP 状态码（400/413/502/503）。
 */
export async function transcribeWithGemini(
  input: GeminiTranscribeInput,
): Promise<TranscribeResult> {
  const timeoutMs = input.timeoutMs ?? DEFAULT_TIMEOUT_MS
  const audio = await resolveAudio(input, timeoutMs)

  let geminiError: TranscribeError | null = null
  try {
    const keys = await loadGeminiKeys()
    if (keys.length === 0) {
      geminiError = new TranscribeError('Gemini 账号池没有可用密钥', 503, true)
    } else {
      let lastError: unknown = null
      for (const key of keys) {
        try {
          const result = await callGemini({ key, model: input.model, audio, timeoutMs })
          return { ...result, engine: 'gemini' }
        } catch (e) {
          lastError = e
          if (e instanceof TranscribeError) {
            if (!e.fallbackable) throw e
            // 请求本身被上游判非法（400），换 key 无意义，直接走回落
            if (e.upstreamStatus === 400) break
          }
        }
      }
      geminiError =
        lastError instanceof TranscribeError
          ? lastError
          : new TranscribeError((lastError as Error)?.message ?? 'Gemini 转写失败', 502, true)
    }
  } catch (e) {
    if (e instanceof TranscribeError && !e.fallbackable) throw e
    geminiError =
      e instanceof TranscribeError
        ? e
        : new TranscribeError((e as Error)?.message ?? 'Gemini 转写失败', 502, true)
  }

  // 谷歌免费额度耗尽（300 次/天）或上游故障 → 本地 faster-whisper 兜底（零成本、不限量）
  try {
    const local = await callLocalWhisper({ audio, language: input.language, timeoutMs })
    return { text: local.text, language: input.language, engine: 'local-whisper' }
  } catch (e) {
    const first = geminiError?.message ?? 'Gemini 转写失败'
    const second = (e as Error)?.message ?? '本地 Whisper 转写失败'
    throw new TranscribeError(`Gemini 与本地语音转写均失败：${first}；${second}`, 502, false)
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
