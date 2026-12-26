/**
 * Magpie Artifacts 全双工通话 WebSocket（2026-12-25 第 526 批，对标上游
 * internal/gateway/artifacts_call_ws.go 的 pipeline 模式）。
 *
 * GET /a/<ref>/_api/call/ws：只接受本机回环与查看器外壳令牌，版本需声明 call。
 * 页面向 socket 持续发送 24 kHz 单声道 PCM16 二进制帧；零付费环境下使用服务端能量 VAD
 * 切句，复用既有听写（Gemini 免费转写或本机 Whisper 兜底）与通话模型管线逐轮回复，
 * 通过同一 socket 推送状态、文字、工具调用与语音事件。一个通话同时只允许一条语音 socket，
 * 断开后保留通话会话，页面可继续用 HTTP 打字。
 */
import { parseArtifactRef, readArtifactMeta } from './relay-magpie-artifacts.js'
import { verifyArtifactShellToken } from './relay-magpie-artifacts-runtime.js'
import { isArtifactLoopbackRequest } from './relay-magpie-artifacts-access.js'
import { subscribeArtifactEvents } from './relay-magpie-artifacts-events.js'
import { transcribeWithGemini } from './gemini-transcribe.js'
import { wavFromPcm } from './relay-magpie-artifacts-audio.js'
import {
  GeminiLiveBridge,
  resolveCallRealtimeTarget,
} from './relay-magpie-artifacts-call-realtime.js'
import { allowArtifactDictation } from './relay-magpie-artifacts-dictation-api.js'
import {
  ArtifactCallError,
  CALL_CLOSING_LEAD_MS,
  CALL_MAX_DURATION_MS,
  artifactCallInfo,
  callClosingState,
  configCall,
  endCall,
  startCall,
  toolResultCall,
  turnCall,
  type CallTurnReply,
} from './relay-magpie-artifacts-call.js'

const CALL_WS_MAX_INPUT_BYTES = 1 << 20
const CALL_WS_MAX_SPEECH_BYTES = 6 * 24000 * 2
const CALL_WS_MAX_TEXT_BYTES = 32 * 1024
const CALL_WS_PRE_ROLL_FRAMES = 6
const CALL_WS_SPEECH_RMS = 0.018
const CALL_WS_SILENCE_MS = 600
const CALL_WS_MAX_SPEECH_MS = 6000
const CALL_WS_FRAME_SAMPLES = 480
const CALL_WS_FRAME_BYTES = CALL_WS_FRAME_SAMPLES * 2
const CALL_WS_FRAME_MS = 20
const CALL_WS_RATE = 24000

export interface CallWsSocket {
  readyState?: number
  send(data: string | Buffer): void
  close(code?: number, reason?: string): void
  on(event: string, listener: (...args: unknown[]) => void): void
}

export interface CallWsRequest {
  headers: Record<string, unknown>
  hostname: string
  params: unknown
  query: unknown
}

type JsonRecord = Record<string, unknown>

const callSockets = new Map<string, CallWsSocket>()

export function resetArtifactCallSockets(): void {
  callSockets.clear()
}

function asRecord(v: unknown): JsonRecord {
  return v && typeof v === 'object' && !Array.isArray(v) ? (v as JsonRecord) : {}
}

function loopback(request: CallWsRequest): boolean {
  return isArtifactLoopbackRequest(request)
}

function headerOf(request: CallWsRequest, name: string): string {
  const raw = request.headers?.[name]
  if (typeof raw === 'string') return raw
  if (Array.isArray(raw)) return raw.filter((x): x is string => typeof x === 'string').join(', ')
  return ''
}

function toBuffer(raw: unknown): Buffer {
  if (Buffer.isBuffer(raw)) return raw
  if (raw instanceof ArrayBuffer) return Buffer.from(raw)
  if (ArrayBuffer.isView(raw)) {
    return Buffer.from(raw.buffer, raw.byteOffset, raw.byteLength)
  }
  if (Array.isArray(raw) && raw.every((x) => typeof x === 'number')) return Buffer.from(raw)
  return Buffer.from(String(raw), 'utf8')
}

function frameRms(frame: Buffer): number {
  let sum = 0
  const n = Math.floor(frame.length / 2)
  if (!n) return 0
  for (let i = 0; i < n; i++) {
    const v = frame.readInt16LE(i * 2) / 32768
    sum += v * v
  }
  return Math.sqrt(sum / n)
}

function callDeadlineTickMs(): number {
  const n = Number(process.env.MAGPIE_CALL_DEADLINE_TICK_MS ?? '')
  return Number.isFinite(n) && n >= 5 ? Math.min(n, 60_000) : 60_000
}

function callError(e: unknown): { code: string; message: string; close?: number } {
  if (e instanceof ArtifactCallError) {
    const close =
      e.code === 'not_granted' ? 4403 : e.code === 'ended' ? 4404 : e.status === 409 ? 4409 : 4000
    return { code: e.code, message: e.message, close }
  }
  if (e && typeof e === 'object') {
    const err = e as { code?: unknown; message?: unknown }
    return {
      code: typeof err.code === 'string' && err.code ? err.code : 'unavailable',
      message: typeof err.message === 'string' && err.message ? err.message : 'call failed',
      close: 4000,
    }
  }
  return { code: 'unavailable', message: 'call failed', close: 4000 }
}

/**
 * WebSocket 入口。鉴权失败发 error 帧后关闭；通话中每收到一段人声就串行听写并请求模型回复。
 */
export async function attachArtifactCallSocket(
  socket: CallWsSocket,
  request: CallWsRequest,
): Promise<void> {
  const queued: Array<{ raw: unknown; isBinary: unknown }> = []
  let messageSink: ((raw: unknown, isBinary?: unknown) => void) | null = null
  let earlyClosed = false
  socket.on('message', (raw: unknown, isBinary?: unknown) => {
    if (messageSink) messageSink(raw, isBinary)
    else queued.push({ raw, isBinary })
  })
  socket.on('close', () => {
    earlyClosed = true
  })
  socket.on('error', () => {
    earlyClosed = true
  })
  const send = (payload: JsonRecord): void => {
    try {
      if (socket.readyState === undefined || socket.readyState === 1) {
        socket.send(JSON.stringify(payload))
      }
    } catch {
      // 连接已断开
    }
  }
  const refuse = (code: string, message: string, closeCode = 4403): void => {
    send({ type: 'error', code, message })
    try {
      socket.close(closeCode, message.slice(0, 120))
    } catch {
      // 连接已断开
    }
  }

  try {
    if (!loopback(request)) {
      refuse('unavailable', 'voice calls run on this computer only')
      return
    }
    const params = asRecord(request.params)
    const query = asRecord(request.query)
    const ref = parseArtifactRef(String(params.ref ?? ''))
    if (!ref) {
      refuse('not_granted', 'no such artifact here', 4404)
      return
    }
    let meta
    try {
      meta = await readArtifactMeta(ref.id)
    } catch {
      refuse('not_granted', 'the artifact is gone', 4404)
      return
    }
    const token = String(query.t ?? headerOf(request, 'x-magpie-token') ?? '')
    if (!(await verifyArtifactShellToken(ref.id, token))) {
      refuse('not_granted', "only the viewer's shell opens a call socket")
      return
    }
    const askedVersion = Number(query.version)
    const n =
      Number.isInteger(askedVersion) && askedVersion > 0
        ? askedVersion
        : (meta.versions[meta.versions.length - 1]?.n ?? 0)
    const version = meta.versions.find((v) => v.n === n)
    if (
      !version?.capabilities ||
      !Object.prototype.hasOwnProperty.call(version.capabilities, 'call')
    ) {
      refuse('not_granted', "this version of the page doesn't declare call")
      return
    }
    const callCapabilities = version.capabilities.call
    const artifactId = ref.id
    const requestedCallId = typeof query.callId === 'string' ? query.callId : ''
    let callId = ''
    let closed = false
    let held = false
    let gen = 0
    let audioIn = Buffer.alloc(0)
    let preRoll: Buffer[] = []
    let speech: Buffer | null = null
    let speechMs = 0
    let silenceMs = 0
    let pendingFrame: { frameBase64: string; frameMime: string } | null = null
    let turnChain: Promise<void> = Promise.resolve()
    let timer: ReturnType<typeof setTimeout> | null = null
    let closingSent = false
    let unsubscribe = (): void => {}
    let live: GeminiLiveBridge | null = null
    let liveReady = false
    let liveConnecting = false

    const clearTimer = (): void => {
      if (timer) {
        clearTimeout(timer)
        timer = null
      }
    }

    const cleanup = (): void => {
      if (closed) return
      closed = true
      clearTimer()
      unsubscribe()
      if (live) {
        const current = live
        live = null
        liveReady = false
        current.close()
      }
      if (callId && callSockets.get(callId) === socket) callSockets.delete(callId)
    }

    const subscribeCallEvents = (): void => {
      unsubscribe = subscribeArtifactEvents(artifactId, (event) => {
        if (!event.deleted || closed) return
        cleanup()
        try {
          socket.close(4001, 'artifact deleted')
        } catch {
          // 连接已断开
        }
      })
    }

    const resetAudio = (): void => {
      audioIn = Buffer.alloc(0)
      preRoll = []
      speech = null
      speechMs = 0
      silenceMs = 0
    }

    const takeFrame = (): { frameBase64: string; frameMime: string } => {
      const f = pendingFrame
      pendingFrame = null
      return f ?? { frameBase64: '', frameMime: '' }
    }

    const emitReply = (reply: CallTurnReply): void => {
      if (closed) return
      if (reply.userText) send({ type: 'user', text: reply.userText })
      if (Array.isArray(reply.toolCalls) && reply.toolCalls.length) {
        for (const tc of reply.toolCalls) {
          send({ type: 'tool', id: tc.id, name: tc.name, input: tc.input })
        }
      }
      if (reply.replyText) {
        send({ type: 'replyText', text: reply.replyText })
        send({ type: 'reply', text: reply.replyText })
      }
      if (reply.audioBase64) {
        send({
          type: 'audio',
          audioBase64: reply.audioBase64,
          audioMime: reply.audioMime || 'audio/mpeg',
        })
      }
      if (Array.isArray(reply.toolCalls) && reply.toolCalls.length) {
        send({ type: 'state', state: 'thinking' })
      } else if (reply.audioBase64) {
        send({ type: 'state', state: 'speaking' })
      } else {
        send({ type: 'state', state: 'listening' })
      }
    }

    /**
     * 尝试把通话升级到上游 Gemini Live 实时模型（Realtime）；未配置、账号池无 key 或连接
     * 失败时保持既有本地管线（Gemini 听写 + 通话模型 + edge-tts），不阻断通话。
     */
    const activateRealtime = async (): Promise<'pipeline' | 'gemini-live'> => {
      if (closed || live || liveConnecting) return liveReady ? 'gemini-live' : 'pipeline'
      liveConnecting = true
      try {
        const target = await resolveCallRealtimeTarget()
        if (!target || closed) return 'pipeline'
        const bridge = new GeminiLiveBridge(target, {
          onReady: () => {
            if (live === bridge && !closed) liveReady = true
          },
          onAudio: (audioBase64, audioMime) => {
            if (closed || live !== bridge) return
            send({ type: 'audio', audioBase64, audioMime })
          },
          onInputText: (text) => {
            if (!closed && live === bridge && text) send({ type: 'user', text })
          },
          onOutputText: (text, final) => {
            if (closed || live !== bridge || !final || !text) return
            send({ type: 'replyText', text })
            send({ type: 'reply', text })
          },
          onState: (state) => {
            if (!closed && live === bridge) send({ type: 'state', state })
          },
          onError: (message) => {
            if (!closed && live === bridge && liveReady) {
              send({ type: 'error', code: 'unavailable', message })
            }
          },
          onClose: () => {
            if (live !== bridge) return
            live = null
            liveReady = false
            if (!closed) send({ type: 'state', state: 'listening' })
          },
        })
        live = bridge
        const ok = await bridge.connect()
        if (!ok || closed) {
          if (live === bridge) {
            live = null
            liveReady = false
          }
          return 'pipeline'
        }
        liveReady = true
        return 'gemini-live'
      } catch {
        live = null
        liveReady = false
        return 'pipeline'
      } finally {
        liveConnecting = false
      }
    }

    const performTurn = async (raw: JsonRecord, myGen: number): Promise<void> => {
      if (closed || myGen !== gen || !callId) return
      send({ type: 'state', state: 'thinking' })
      try {
        const reply = await turnCall(artifactId, { ...raw, callId })
        if (closed || myGen !== gen) return
        emitReply(reply)
      } catch (e) {
        if (closed || myGen !== gen) return
        const err = callError(e)
        send({ type: 'error', code: err.code, message: err.message })
        send({ type: 'state', state: 'listening' })
        if (err.code === 'ended') {
          cleanup()
          try {
            socket.close(4404, 'call ended')
          } catch {
            // 连接已断开
          }
        }
      }
    }

    const runTurn = (raw: JsonRecord, myGen: number): Promise<void> => {
      const task = (): Promise<void> => performTurn(raw, myGen)
      turnChain = turnChain.then(task, task)
      return turnChain
    }

    const flushSpeech = (): void => {
      if (!speech || speech.length === 0 || !callId) {
        speech = null
        speechMs = 0
        silenceMs = 0
        return
      }
      const pcm = speech.subarray(0, Math.min(speech.length, CALL_WS_MAX_SPEECH_BYTES))
      speech = null
      speechMs = 0
      silenceMs = 0
      const myGen = gen
      const frame = takeFrame()
      const task = async (): Promise<void> => {
        if (closed || myGen !== gen || !callId) return
        if (!allowArtifactDictation(artifactId)) {
          send({
            type: 'error',
            code: 'rate_limited',
            message: 'too many voice pieces in a minute',
          })
          return
        }
        const lang = artifactCallInfo(artifactId, callId)?.language || ''
        send({ type: 'state', state: 'thinking' })
        let text = ''
        try {
          const out = await transcribeWithGemini({
            model: process.env.RELAY_MAGPIE_DICTATION_MODEL || 'gemini-transcribe-1',
            audioBase64: wavFromPcm(pcm).toString('base64'),
            language: lang ? lang.split('-')[0]!.toLowerCase() : undefined,
            timeoutMs: 120_000,
          })
          text = (out.text ?? '').trim()
        } catch {
          if (!closed && myGen === gen) {
            send({
              type: 'error',
              code: 'unavailable',
              message:
                'dictation needs a speech-to-text model (configure gemini-transcribe or local whisper)',
            })
            send({ type: 'state', state: 'listening' })
          }
          return
        }
        if (!text || closed || myGen !== gen) return
        await performTurn(
          { text, frameBase64: frame.frameBase64, frameMime: frame.frameMime },
          myGen,
        )
      }
      turnChain = turnChain.then(task, task)
    }

    const onBinary = (raw: unknown): void => {
      if (closed || !callId || held) return
      const chunk = toBuffer(raw)
      if (!chunk.length) return
      if (liveReady && live) {
        live.sendAudio(chunk)
        return
      }
      if (liveConnecting) return
      if (audioIn.length + chunk.length > CALL_WS_MAX_INPUT_BYTES) resetAudio()
      audioIn = Buffer.concat([audioIn, chunk])
      while (audioIn.length >= CALL_WS_FRAME_BYTES) {
        const frame = audioIn.subarray(0, CALL_WS_FRAME_BYTES)
        audioIn = audioIn.subarray(CALL_WS_FRAME_BYTES)
        const rms = frameRms(frame)
        const voiced = rms >= CALL_WS_SPEECH_RMS
        if (!voiced) {
          silenceMs += CALL_WS_FRAME_MS
          if (speech) {
            speech = Buffer.concat([speech, frame])
            speechMs += CALL_WS_FRAME_MS
            if (silenceMs >= CALL_WS_SILENCE_MS || speechMs >= CALL_WS_MAX_SPEECH_MS) {
              flushSpeech()
            }
            continue
          }
          preRoll.push(Buffer.from(frame))
          if (preRoll.length > CALL_WS_PRE_ROLL_FRAMES) preRoll.shift()
          continue
        }
        if (!speech) {
          speech = Buffer.concat([...preRoll, frame])
          preRoll = []
          speechMs = CALL_WS_FRAME_MS
          silenceMs = 0
          send({ type: 'state', state: 'listening' })
        } else {
          speech = Buffer.concat([speech, frame])
          speechMs += CALL_WS_FRAME_MS
          silenceMs = 0
          if (speechMs >= CALL_WS_MAX_SPEECH_MS) flushSpeech()
        }
      }
    }

    const armCallDeadline = (): void => {
      clearTimer()
      if (closed || !callId) return
      const info = artifactCallInfo(artifactId, callId)
      if (!info) return
      const tick = (): void => {
        timer = null
        if (closed || !callId) return
        const current = artifactCallInfo(artifactId, callId)
        if (!current) return
        const state = callClosingState(current.createdAt, Date.now(), closingSent)
        if (state.expired) {
          send({ type: 'error', code: 'time_limit', message: 'call reached its time limit' })
          endCall(artifactId, { callId })
          cleanup()
          try {
            socket.close(4001, 'call time limit')
          } catch {
            // ignore
          }
          return
        }
        if (state.warn) {
          closingSent = true
          send({ type: 'closing', reason: 'time_limit', remainingMs: state.remainingMs })
        }
        const tickMs = callDeadlineTickMs()
        const delay = closingSent
          ? state.remainingMs
          : Math.max(0, state.remainingMs - CALL_CLOSING_LEAD_MS)
        timer = setTimeout(tick, Math.max(1, Math.min(delay, tickMs)))
        timer.unref?.()
      }
      const elapsed = Date.now() - info.createdAt
      const delay = Math.max(
        0,
        Math.min(
          CALL_MAX_DURATION_MS - elapsed - (CALL_CLOSING_LEAD_MS > 0 ? CALL_CLOSING_LEAD_MS : 0),
          callDeadlineTickMs(),
        ),
      )
      timer = setTimeout(tick, Math.max(1, delay))
      timer.unref?.()
    }

    const ensureCallSocket = (id: string): boolean => {
      const existing = callSockets.get(id)
      if (existing && existing !== socket) {
        refuse('busy', 'this call already has a voice socket', 4409)
        return false
      }
      callSockets.set(id, socket)
      if (!timer) armCallDeadline()
      return true
    }

    const onJson = (msg: JsonRecord): Promise<void> | void => {
      if (closed) return
      const type = typeof msg.type === 'string' ? msg.type : ''
      if (type === 'ping') {
        send({ type: 'pong' })
        return
      }
      if (type === 'start') {
        if (callId) {
          send({
            type: 'error',
            code: 'invalid_argument',
            message: 'this socket already has a call',
          })
          return
        }
        // 兼容先 HTTP start 再 WS attach 的外壳，以及直接 WS start 的客户端
        if (requestedCallId) {
          const info = artifactCallInfo(artifactId, requestedCallId)
          if (!info) {
            send({ type: 'error', code: 'ended', message: 'no active call' })
            return
          }
          callId = requestedCallId
          if (!ensureCallSocket(callId)) return
          subscribeCallEvents()
          return activateRealtime().then((mode) => {
            if (closed) return
            send({
              type: 'started',
              callId,
              canShare: info.canShare,
              mode,
              micRate: CALL_WS_RATE,
            })
            send({ type: 'state', state: 'listening' })
          })
        }
        return startCall(artifactId, callCapabilities, msg).then(
          async (started) => {
            if (closed) {
              endCall(artifactId, { callId: started.callId })
              return
            }
            callId = started.callId
            if (!ensureCallSocket(callId)) return
            subscribeCallEvents()
            const mode = await activateRealtime()
            if (closed) return
            send({
              type: 'started',
              callId,
              canShare: started.canShare,
              mode,
              micRate: CALL_WS_RATE,
            })
            const reply: CallTurnReply = {}
            if (started.userText) reply.userText = started.userText
            if (started.replyText) reply.replyText = started.replyText
            if (started.toolCalls) reply.toolCalls = started.toolCalls
            if (started.audioBase64) reply.audioBase64 = started.audioBase64
            if (started.audioMime) reply.audioMime = started.audioMime
            if (reply.replyText || reply.toolCalls?.length || reply.audioBase64) emitReply(reply)
            else send({ type: 'state', state: 'listening' })
          },
          (e) => {
            const err = callError(e)
            send({ type: 'error', code: err.code, message: err.message })
          },
        )
      }
      if (type === 'attach') {
        if (callId) return
        const id = typeof msg.callId === 'string' ? msg.callId : requestedCallId
        const info = id ? artifactCallInfo(artifactId, id) : null
        if (!info) {
          send({ type: 'error', code: 'ended', message: 'no active call' })
          return
        }
        callId = id
        if (!ensureCallSocket(callId)) return
        subscribeCallEvents()
        return activateRealtime().then((mode) => {
          if (closed) return
          send({
            type: 'attached',
            callId,
            canShare: info.canShare,
            mode,
            micRate: CALL_WS_RATE,
          })
          send({ type: 'state', state: 'listening' })
        })
      }
      if (!callId) {
        send({ type: 'error', code: 'ended', message: 'start or attach a call first' })
        return
      }
      if (type === 'end') {
        endCall(artifactId, { callId })
        send({ type: 'ended' })
        cleanup()
        try {
          socket.close(1000, 'call ended')
        } catch {
          // ignore
        }
        return
      }
      if (type === 'holdTurn') {
        held = true
        resetAudio()
        live?.interrupt()
        send({ type: 'state', state: 'listening', reason: 'held' })
        return
      }
      if (type === 'endTurn') {
        held = false
        send({ type: 'state', state: 'listening', reason: 'resumed' })
        return
      }
      if (type === 'interrupt' || type === 'cancel' || type === 'bargeIn') {
        gen++
        resetAudio()
        live?.interrupt()
        send({ type: 'state', state: 'listening', reason: 'interrupted' })
        return
      }
      if (type === 'commit') {
        if (!liveReady) flushSpeech()
        return
      }
      if (type === 'share' || type === 'frame') {
        const f = asRecord(msg.frame ?? msg)
        const b64 =
          typeof f.frameBase64 === 'string'
            ? f.frameBase64
            : typeof f.data === 'string'
              ? f.data
              : typeof msg.frameBase64 === 'string'
                ? msg.frameBase64
                : ''
        if (b64 && b64.length <= 8 << 20) {
          pendingFrame = {
            frameBase64: b64,
            frameMime: typeof f.frameMime === 'string' ? f.frameMime : 'image/jpeg',
          }
          send({ type: 'frame-ack' })
        }
        return
      }
      if (type === 'config') {
        const patch: JsonRecord = { callId }
        if (msg.language !== undefined) patch.language = msg.language
        if (msg.voice !== undefined) patch.voice = msg.voice
        if (msg.speed !== undefined) patch.speed = msg.speed
        try {
          configCall(artifactId, patch)
          send({ type: 'config-ok' })
        } catch (e) {
          const err = callError(e)
          send({ type: 'error', code: err.code, message: err.message })
        }
        return
      }
      if (type === 'toolResult') {
        const results = Array.isArray(msg.results) ? msg.results : msg.result ? [msg.result] : []
        return toolResultCall(artifactId, { callId, results }).then(
          (reply) => {
            if (!closed) emitReply(reply)
          },
          (e) => {
            const err = callError(e)
            send({ type: 'error', code: err.code, message: err.message })
          },
        )
      }
      if (type === 'note') {
        const text = typeof msg.text === 'string' ? msg.text : ''
        return turnCall(artifactId, { callId, text, note: true }).then(
          () => {
            send({ type: 'state', state: 'listening' })
          },
          (e) => {
            const err = callError(e)
            send({ type: 'error', code: err.code, message: err.message })
          },
        )
      }
      if (type === 'type' || type === 'text') {
        const text = typeof msg.text === 'string' ? msg.text : ''
        if (Buffer.byteLength(text, 'utf8') > CALL_WS_MAX_TEXT_BYTES) {
          send({ type: 'error', code: 'invalid_argument', message: 'text is at most 32 KB' })
          return
        }
        if (liveReady && live && text.trim()) {
          live.sendText(text)
          return
        }
        const frame = takeFrame()
        const raw: JsonRecord = {
          text,
          frameBase64: typeof msg.frameBase64 === 'string' ? msg.frameBase64 : frame.frameBase64,
          frameMime: typeof msg.frameMime === 'string' ? msg.frameMime : frame.frameMime,
        }
        return runTurn(raw, gen)
      }
      send({
        type: 'error',
        code: 'invalid_argument',
        message: `unknown call socket message: ${type}`,
      })
    }

    if (earlyClosed) {
      cleanup()
      return
    }
    const handleMessage = (raw: unknown, isBinary?: unknown): void => {
      if (closed) return
      if (isBinary === true) {
        onBinary(raw)
        return
      }
      if (typeof raw === 'string') {
        try {
          onJson(asRecord(JSON.parse(raw)))
        } catch {
          send({ type: 'error', code: 'invalid_argument', message: 'a call frame must be JSON' })
        }
        return
      }
      const buf = toBuffer(raw)
      // ws 库对文本帧也会给 Buffer（isBinary=false）；如果不像 JSON 则按音频处理
      const text = buf.toString('utf8')
      if (text.trimStart().startsWith('{')) {
        try {
          onJson(asRecord(JSON.parse(text)))
          return
        } catch {
          // fallthrough audio
        }
      }
      if (isBinary === false) {
        send({ type: 'error', code: 'invalid_argument', message: 'a call frame must be JSON' })
        return
      }
      onBinary(buf)
    }
    messageSink = handleMessage
    for (const item of queued.splice(0)) handleMessage(item.raw, item.isBinary)
    socket.on('close', cleanup)
    socket.on('error', cleanup)
  } catch (e) {
    const err = callError(e)
    refuse(err.code, err.message, err.close || 4403)
  }
}
