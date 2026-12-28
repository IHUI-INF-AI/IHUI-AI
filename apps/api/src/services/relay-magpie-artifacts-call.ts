// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * Magpie Artifacts call 能力（2026-12-23 第 363 批，对标 internal/artifact 的 call 声明与
 * internal/gateway/artifacts_call.go）。
 *
 * 全双工语音会话服务端：会话状态保存在本机进程内，页面经查看器外壳令牌调用 start / turn /
 * toolResult / config / end。每轮模型调用都复用 sample 的模型目录、每分钟额度、并发队列
 * 与统一 forwardToChannel 转发；回复音频复用现有零付费 edge-tts 通道（无音频不影响文本回复）。
 */
import { randomBytes } from 'node:crypto'
import { aiServiceFetch } from '../utils/ai-service-fetch.js'
import { forwardToChannel } from './relay-upstream-forwarder.js'
import {
  ARTIFACT_SAMPLE_TOKENS,
  acquireArtifactSampleSlot,
  allowArtifactSample,
  chooseSampleModel,
  loadSampleModels,
} from './relay-magpie-artifacts-sample-api.js'
import { edgeVoiceFor, plainOfArtifactMarkdown } from './relay-magpie-artifacts-tts-api.js'
import { CALL_LANG_RE, CALL_VOICES } from './relay-magpie-artifacts-call-config.js'

export const CALL_MAX_SESSIONS = 4
export const CALL_MAX_PROMPT = 32768
export const CALL_MAX_TOOLS = 16
export const CALL_MAX_TEXT = 32768
export const CALL_MAX_TOOL_RESULT = 32768
export const CALL_MAX_FRAME_B64 = 8 << 20
export const CALL_MAX_HISTORY_CHARS = 64 << 10
export const CALL_MAX_AUDIO_TEXT = 2000
/** 单次通话最长时长与结束前预警窗口（对标上游 callMaxDuration / callClosingLead）。 */
export const CALL_MAX_DURATION_MS = 30 * 60 * 1000
export const CALL_CLOSING_LEAD_MS = 60 * 1000

/** 通话时限检查结果：warn 表示该发一次 closing，expired 表示已到时限。 */
export interface CallClosingState {
  warn: boolean
  expired: boolean
  remainingMs: number
}

/** 对标上游 callSession.closingCheck：剩余不足预警窗口时只提醒一次，到点即过期。 */
export function callClosingState(
  createdAt: number,
  nowMs: number,
  closingSent: boolean,
): CallClosingState {
  if (!createdAt || CALL_MAX_DURATION_MS <= 0)
    return { warn: false, expired: false, remainingMs: 0 }
  const remainingMs = CALL_MAX_DURATION_MS - (nowMs - createdAt)
  if (remainingMs <= 0) return { warn: false, expired: true, remainingMs: 0 }
  if (CALL_CLOSING_LEAD_MS > 0 && remainingMs <= CALL_CLOSING_LEAD_MS && !closingSent) {
    return { warn: true, expired: false, remainingMs }
  }
  return { warn: false, expired: false, remainingMs }
}

const CALL_EDGE_RE = /^[A-Za-z]{2,3}-[A-Za-z]{2,4}-[A-Za-z0-9]+Neural$/
const CALL_FRAME_MIME = ['image/jpeg', 'image/png', 'image/webp']

export class ArtifactCallError extends Error {
  readonly status: number
  readonly code: string
  constructor(status: number, code: string, message: string) {
    super(message)
    this.name = 'ArtifactCallError'
    this.status = status
    this.code = code
  }
}

export interface CallToolDef {
  name: string
  description: string
  inputSchema: Record<string, unknown>
}

export interface CallToolCall {
  id: string
  name: string
  input: Record<string, unknown>
}

export interface CallTurnReply {
  userText?: string
  replyText?: string
  toolCalls?: CallToolCall[]
  audioBase64?: string
  audioMime?: string
}

interface CallImage {
  mime: string
  data: string
}

type CallMessage =
  | { role: 'user'; text: string; image?: CallImage; note?: boolean }
  | {
      role: 'assistant'
      text: string
      toolCalls?: CallToolCall[]
    }
  | { role: 'tool'; toolCallId: string; name: string; content: string }

interface CallSession {
  id: string
  artifactId: string
  prompt: string
  voice: string
  language: string
  speed: number
  model: string
  canShare: boolean
  noTools: boolean
  tools: CallToolDef[]
  messages: CallMessage[]
  pendingTools: string[]
  createdAt: number
  lastAt: number
}

const sessions = new Map<string, CallSession>()

export function resetArtifactCallState(): void {
  sessions.clear()
}

export function artifactCallActive(artifactId: string): number {
  let n = 0
  for (const s of sessions.values()) if (s.artifactId === artifactId) n++
  return n
}

/** 供语音 WebSocket 管线读取当前通话的语言等配置。 */
export function artifactCallInfo(
  artifactId: string,
  callId: string,
): { language: string; voice: string; speed: number; canShare: boolean; createdAt: number } | null {
  const s = sessions.get(callId)
  if (!s || s.artifactId !== artifactId) return null
  return {
    language: s.language,
    voice: s.voice,
    speed: s.speed,
    canShare: s.canShare,
    createdAt: s.createdAt,
  }
}

function langOk(v: string): boolean {
  return CALL_LANG_RE.test(v)
}

function asRecord(v: unknown): Record<string, unknown> {
  return v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : {}
}

function endOldest(artifactId: string): void {
  let oldest: CallSession | null = null
  for (const s of sessions.values()) {
    if (s.artifactId !== artifactId) continue
    if (!oldest || s.createdAt < oldest.createdAt) oldest = s
  }
  if (oldest) sessions.delete(oldest.id)
}

function validTools(raw: unknown): CallToolDef[] {
  if (raw === undefined) return []
  if (!Array.isArray(raw))
    throw new ArtifactCallError(400, 'invalid_argument', 'tools must be an array')
  if (raw.length > CALL_MAX_TOOLS) {
    throw new ArtifactCallError(400, 'invalid_argument', `at most ${CALL_MAX_TOOLS} tools per call`)
  }
  const out: CallToolDef[] = []
  const seen = new Set<string>()
  for (const t of raw) {
    const r = asRecord(t)
    if (
      typeof r.name !== 'string' ||
      !r.name.trim() ||
      r.name.length > 100 ||
      typeof r.description !== 'string' ||
      r.description.length > 4000 ||
      seen.has(r.name)
    ) {
      throw new ArtifactCallError(
        400,
        'invalid_argument',
        'each tool needs a unique name and description',
      )
    }
    seen.add(r.name)
    out.push({
      name: r.name,
      description: r.description,
      inputSchema: asRecord(r.inputSchema),
    })
  }
  return out
}

function callUtf8Bytes(text: string): number {
  return Buffer.byteLength(text, 'utf8')
}

function validFrame(v: unknown, mimeRaw: unknown): CallImage | undefined {
  if (v === undefined || v === null || v === '') return undefined
  if (typeof v !== 'string') {
    throw new ArtifactCallError(400, 'invalid_argument', 'frameBase64 must be a string')
  }
  if (v.length > CALL_MAX_FRAME_B64) {
    throw new ArtifactCallError(400, 'invalid_argument', 'a frame is at most 5 MiB')
  }
  const data = v.replace(/^data:[^,]*;base64,/, '')
  if (!/^[A-Za-z0-9+/_-]+={0,2}$/.test(data)) {
    throw new ArtifactCallError(400, 'invalid_argument', 'frameBase64 is not base64')
  }
  const mime =
    typeof mimeRaw === 'string' && CALL_FRAME_MIME.includes(mimeRaw) ? mimeRaw : 'image/jpeg'
  return { mime, data }
}

export function startCall(
  artifactId: string,
  cfgRaw: unknown,
  raw: Record<string, unknown>,
): Promise<
  {
    callId: string
    canShare: boolean
    maxDurationMs: number
    closingLeadMs: number
  } & CallTurnReply
> {
  const cfg = asRecord(cfgRaw)
  const prompt = raw.prompt
  if (typeof prompt !== 'string' || !prompt.trim()) {
    return Promise.reject(
      new ArtifactCallError(400, 'invalid_argument', 'start takes {prompt, ...options}'),
    )
  }
  if (callUtf8Bytes(prompt) > CALL_MAX_PROMPT) {
    return Promise.reject(new ArtifactCallError(400, 'invalid_argument', 'prompt is at most 32 KB'))
  }
  const voice = raw.voice ?? cfg.voice ?? 'buttery'
  if (typeof voice !== 'string' || !(CALL_VOICES as readonly string[]).includes(voice)) {
    return Promise.reject(
      new ArtifactCallError(
        400,
        'invalid_argument',
        'voice must be buttery, airy, glassy or rounded',
      ),
    )
  }
  const language = raw.language ?? cfg.language ?? ''
  if (typeof language !== 'string' || (language && !langOk(language))) {
    return Promise.reject(
      new ArtifactCallError(
        400,
        'invalid_argument',
        'language is a BCP 47 tag such as en or pt-BR',
      ),
    )
  }
  const model = raw.model ?? cfg.model ?? ''
  if (typeof model !== 'string' || model.length > 200) {
    return Promise.reject(new ArtifactCallError(400, 'invalid_argument', 'model must be a string'))
  }
  const speedRaw = Number(raw.speed)
  const speed =
    Number.isFinite(speedRaw) && speedRaw > 0 ? Math.min(4, Math.max(0.25, speedRaw)) : 1
  const noTools = raw.noTools === true
  const tools = noTools ? [] : validTools(raw.tools)
  const opening = raw.opening
  if (opening !== undefined && typeof opening !== 'string' && typeof opening !== 'boolean') {
    return Promise.reject(
      new ArtifactCallError(400, 'invalid_argument', 'opening must be a string or boolean'),
    )
  }

  while (artifactCallActive(artifactId) >= CALL_MAX_SESSIONS) endOldest(artifactId)
  const session: CallSession = {
    id: 'call_' + randomBytes(12).toString('hex'),
    artifactId,
    prompt,
    voice,
    language,
    speed,
    model,
    canShare: cfg.canShare === true,
    noTools,
    tools,
    messages: [],
    pendingTools: [],
    createdAt: Date.now(),
    lastAt: Date.now(),
  }
  sessions.set(session.id, session)

  const base = {
    callId: session.id,
    canShare: session.canShare,
    maxDurationMs: CALL_MAX_DURATION_MS,
    closingLeadMs: CALL_CLOSING_LEAD_MS,
  }
  if (typeof opening === 'string') {
    const text = opening.trim().slice(0, CALL_MAX_TEXT)
    if (!text) return Promise.resolve(base)
    session.messages.push({ role: 'assistant', text })
    return synthesize(session, text).then((audio) => ({ ...base, ...audio, replyText: text }))
  }
  if (opening === true) {
    return modelTurn(session, [
      {
        role: 'user',
        text: 'Begin the voice call with a short greeting and ask what the user needs.',
      },
    ]).then(
      (reply) => ({ ...base, ...reply }),
      (e) => {
        sessions.delete(session.id)
        throw e
      },
    )
  }
  return Promise.resolve(base)
}

function openCall(artifactId: string, raw: Record<string, unknown>): CallSession {
  const callId = raw.callId
  if (typeof callId !== 'string' || !callId) {
    throw new ArtifactCallError(400, 'invalid_argument', 'callId is required')
  }
  const s = sessions.get(callId)
  if (!s || s.artifactId !== artifactId) {
    throw new ArtifactCallError(404, 'ended', 'no active call')
  }
  s.lastAt = Date.now()
  return s
}

function edgeVoiceOf(session: CallSession): string {
  if ((CALL_VOICES as readonly string[]).includes(session.voice)) {
    return edgeVoiceFor(session.voice, session.language || undefined)
  }
  if (CALL_EDGE_RE.test(session.voice)) return session.voice
  return edgeVoiceFor('buttery', session.language || undefined)
}

function edgeRate(speed: number): string {
  const pct = Math.round((Math.min(2, Math.max(0.5, speed)) - 1) * 100)
  return `${pct >= 0 ? '+' : ''}${pct}%`
}

async function synthesize(
  session: CallSession,
  text: string,
): Promise<{ audioBase64?: string; audioMime?: string }> {
  const clean = plainOfArtifactMarkdown(text).slice(0, CALL_MAX_AUDIO_TEXT)
  if (!clean) return {}
  try {
    const resp = await aiServiceFetch(null, '/api/voice/tts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        text: clean,
        voice: edgeVoiceOf(session),
        rate: edgeRate(session.speed),
      }),
      timeoutMs: 60_000,
    })
    const ctype = (resp.headers.get('content-type') || '').split(';')[0]!.trim().toLowerCase()
    if (!resp.ok || !ctype.startsWith('audio/')) return {}
    const audio = Buffer.from(await resp.arrayBuffer())
    if (!audio.length) return {}
    return { audioBase64: audio.toString('base64'), audioMime: ctype || 'audio/mpeg' }
  } catch {
    return {}
  }
}

function openAiMessages(session: CallSession): Array<Record<string, unknown>> {
  let total = 0
  let imagesKept = 0
  const keep: Array<Record<string, unknown>> = []
  for (let i = session.messages.length - 1; i >= 0; i--) {
    const m = session.messages[i]!
    let withImage = false
    let cost = 0
    if (m.role === 'user') {
      withImage = !!m.image && imagesKept < 2
      cost = m.text.length + (withImage && m.image ? m.image.data.length : 0)
    } else if (m.role === 'assistant') {
      cost = m.text.length + JSON.stringify(m.toolCalls ?? []).length
    } else {
      cost = m.content.length
    }
    if (total + cost > CALL_MAX_HISTORY_CHARS && keep.length > 0) break
    total += cost
    if (m.role === 'user') {
      if (withImage && m.image) {
        imagesKept++
        keep.push({
          role: 'user',
          content: [
            { type: 'text', text: m.text },
            {
              type: 'image_url',
              image_url: { url: `data:${m.image.mime};base64,${m.image.data}` },
            },
          ],
        })
      } else {
        keep.push({ role: 'user', content: m.text })
      }
    } else if (m.role === 'assistant') {
      if (m.toolCalls?.length) {
        keep.push({
          role: 'assistant',
          content: m.text || null,
          tool_calls: m.toolCalls.map((tc) => ({
            id: tc.id,
            type: 'function',
            function: { name: tc.name, arguments: JSON.stringify(tc.input) },
          })),
        })
      } else {
        keep.push({ role: 'assistant', content: m.text })
      }
    } else {
      keep.push({ role: 'tool', tool_call_id: m.toolCallId, content: m.content })
    }
  }
  keep.reverse()
  return [{ role: 'system', content: session.prompt }, ...keep]
}

function openAiTools(session: CallSession): Array<Record<string, unknown>> {
  if (session.noTools || !session.tools.length) return []
  return session.tools.map((t) => ({
    type: 'function',
    function: {
      name: t.name,
      description: t.description,
      parameters:
        t.inputSchema && Object.keys(t.inputSchema).length
          ? t.inputSchema
          : { type: 'object', properties: {} },
    },
  }))
}

function parseToolCalls(message: Record<string, unknown>): CallToolCall[] {
  const rawCalls = Array.isArray(message.tool_calls)
    ? (message.tool_calls as Array<Record<string, unknown>>)
    : []
  const out: CallToolCall[] = []
  for (const call of rawCalls) {
    const fn = asRecord(call.function)
    let input: Record<string, unknown> = {}
    if (typeof fn.arguments === 'string') {
      try {
        const parsed = JSON.parse(fn.arguments)
        if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
          input = parsed as Record<string, unknown>
        }
      } catch {
        input = {}
      }
    }
    out.push({
      id: typeof call.id === 'string' && call.id ? call.id : `call_${out.length}`,
      name: typeof fn.name === 'string' ? fn.name : '',
      input,
    })
  }
  return out
}

function mapModelError(status: number | undefined): number {
  if (status === 429) return 429
  if (status === 413) return 413
  if (status === 400) return 400
  return 502
}

async function modelTurn(session: CallSession, extra?: CallMessage[]): Promise<CallTurnReply> {
  if (extra) session.messages.push(...extra)
  if (!(await allowArtifactSample(session.artifactId))) {
    throw new ArtifactCallError(
      429,
      'rate_limited',
      'this page has used its model turns for this minute',
    )
  }
  let release: (() => void) | undefined
  try {
    release = await acquireArtifactSampleSlot(session.artifactId)
  } catch {
    throw new ArtifactCallError(429, 'rate_limited', 'a model turn waited too long for its turn')
  }
  try {
    const models = await loadSampleModels()
    const pick = chooseSampleModel(models, undefined, session.model || undefined, new Set(), false)
    if (!pick) {
      throw new ArtifactCallError(
        503,
        'sampling_disabled',
        'magpie has no model to answer with: configure a model channel or RELAY_MAGPIE_SAMPLE_MODELS first',
      )
    }
    const tools = openAiTools(session)
    const signal = AbortSignal.timeout(5 * 60_000)
    let result: Awaited<ReturnType<typeof forwardToChannel>>
    try {
      result = await forwardToChannel({
        model: pick.model.id,
        endpoint: 'chat',
        stream: false,
        messages: openAiMessages(session) as unknown as { role: string; content?: unknown }[],
        maxTokens: ARTIFACT_SAMPLE_TOKENS,
        ...(tools.length ? { tools, toolChoice: 'auto' } : {}),
        caller: { agent: 'artifacts', name: 'artifacts' },
        signal,
      })
    } catch {
      throw new ArtifactCallError(502, 'upstream_error', 'the model gateway could not be reached')
    }
    if (result === null) {
      throw new ArtifactCallError(
        503,
        'sampling_disabled',
        'magpie has no model to answer with: configure a model channel or RELAY_MAGPIE_SAMPLE_MODELS first',
      )
    }
    if (!result.ok) {
      const msg = result.upstreamError || `the model gateway failed: ${result.reason}`
      throw new ArtifactCallError(mapModelError(result.lastHttpStatus), 'upstream_error', msg)
    }
    let json: Record<string, unknown>
    try {
      json = (await result.response.json()) as Record<string, unknown>
    } catch {
      throw new ArtifactCallError(502, 'upstream_error', 'the model answer was not JSON')
    }
    const choices = Array.isArray(json.choices)
      ? (json.choices as Array<Record<string, unknown>>)
      : []
    const choice = choices[0] ?? {}
    const message = asRecord(choice.message)
    let text = ''
    if (typeof message.content === 'string') text = message.content
    else if (Array.isArray(message.content)) {
      text = (message.content as Array<Record<string, unknown>>)
        .map((p) => (typeof p.text === 'string' ? p.text : ''))
        .join('')
    }
    const toolCalls = parseToolCalls(message)
    session.messages.push({ role: 'assistant', text, ...(toolCalls.length ? { toolCalls } : {}) })
    session.pendingTools = toolCalls.map((tc) => tc.id)
    const reply: CallTurnReply = {}
    if (text) reply.replyText = text
    if (toolCalls.length) reply.toolCalls = toolCalls
    if (text) Object.assign(reply, await synthesize(session, text))
    return reply
  } finally {
    try {
      release?.()
    } catch {
      // ignore release errors
    }
  }
}

export async function turnCall(
  artifactId: string,
  raw: Record<string, unknown>,
): Promise<CallTurnReply> {
  const session = openCall(artifactId, raw)
  const text = typeof raw.text === 'string' ? raw.text : ''
  if (callUtf8Bytes(text) > CALL_MAX_TEXT) {
    throw new ArtifactCallError(400, 'invalid_argument', 'text is at most 32 KB')
  }
  const note = raw.note === true
  if (note) {
    if (!text) throw new ArtifactCallError(400, 'invalid_argument', 'note text cannot be empty')
    session.messages.push({ role: 'user', text, note: true })
    return {}
  }
  if (!text.trim()) {
    throw new ArtifactCallError(400, 'invalid_argument', 'turn text cannot be empty')
  }
  const image = validFrame(raw.frameBase64, raw.frameMime)
  const reply = await modelTurn(session, [{ role: 'user', text, ...(image ? { image } : {}) }])
  return { userText: text, ...reply }
}

export async function toolResultCall(
  artifactId: string,
  raw: Record<string, unknown>,
): Promise<CallTurnReply> {
  const session = openCall(artifactId, raw)
  const r = asRecord(Array.isArray(raw.results) ? raw.results[0] : raw.result)
  const id = typeof r.id === 'string' ? r.id : ''
  const content = typeof r.content === 'string' ? r.content : ''
  if (!id) throw new ArtifactCallError(400, 'invalid_argument', 'tool result id is required')
  if (callUtf8Bytes(content) > CALL_MAX_TOOL_RESULT) {
    throw new ArtifactCallError(400, 'invalid_argument', 'tool result is at most 32 KB')
  }
  const name = typeof r.name === 'string' ? r.name : ''
  session.messages.push({ role: 'tool', toolCallId: id, name, content })
  const i = session.pendingTools.indexOf(id)
  if (i >= 0) session.pendingTools.splice(i, 1)
  if (session.pendingTools.length > 0) return {}
  return await modelTurn(session)
}

export function configCall(
  artifactId: string,
  raw: Record<string, unknown>,
): Record<string, unknown> {
  const session = openCall(artifactId, raw)
  if (raw.language !== undefined) {
    if (typeof raw.language !== 'string' || (raw.language && !langOk(raw.language))) {
      throw new ArtifactCallError(400, 'invalid_argument', 'language is a BCP 47 tag')
    }
    session.language = raw.language
  }
  if (raw.voice !== undefined) {
    if (typeof raw.voice !== 'string' || !(CALL_VOICES as readonly string[]).includes(raw.voice)) {
      throw new ArtifactCallError(
        400,
        'invalid_argument',
        'voice must be buttery, airy, glassy or rounded',
      )
    }
    session.voice = raw.voice
  }
  if (raw.speed !== undefined) {
    const sp = Number(raw.speed)
    if (!Number.isFinite(sp) || sp <= 0) {
      throw new ArtifactCallError(400, 'invalid_argument', 'speed must be a positive number')
    }
    session.speed = Math.min(4, Math.max(0.25, sp))
  }
  return { ok: true }
}

export function endCall(artifactId: string, raw: Record<string, unknown>): Record<string, unknown> {
  const callId = typeof raw.callId === 'string' ? raw.callId : ''
  const s = sessions.get(callId)
  if (s && s.artifactId === artifactId) sessions.delete(callId)
  return { ok: true }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
