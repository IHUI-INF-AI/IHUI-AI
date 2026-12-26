/**
 * Artifacts 通话的 Gemini Live 上游实时链路（零付费：复用账号池里的 Gemini 免费 key）。
 *
 * 上游 magpie 的 call WebSocket 在存在 realtime 模型时把音频直接交给上游 Realtime 协议
 * （OpenAI Realtime / Gemini Live）；本模块补齐 Gemini Live 这一路，让通话支持原生
 * 双向语音流（音频直入、服务端 VAD、音频/文字流式返回、打断）。没有配置或连接失败时
 * call-ws 自动回落到既有零付费本地管线，不阻断通话。
 */
import WebSocket from 'ws'
import { loadGeminiKeys } from './gemini-transcribe.js'
import { createConnectProxyAgent, isSupportedProxyUrl } from './relay-connect-agent.js'
import { wavFromPcm } from './relay-magpie-artifacts-audio.js'
import { isProxiedUrl } from '../utils/proxy-dispatcher.js'

export const GEMINI_LIVE_DEFAULT_MODEL = 'gemini-2.5-flash-native-audio-latest'
export const GEMINI_LIVE_DEFAULT_VOICE = 'Puck'
const GEMINI_LIVE_WS_BASE =
  'wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContent'

export interface CallRealtimeTarget {
  model: string
  voice: string
  apiKey: string
  url: string
  proxyUrl: string
}

export interface CallRealtimeHandlers {
  onReady?: () => void
  onAudio?: (base64: string, mime: string) => void
  onInputText?: (text: string) => void
  onOutputText?: (text: string, final: boolean) => void
  onState?: (state: 'thinking' | 'speaking' | 'listening') => void
  onError?: (message: string) => void
  onClose?: () => void
}

export interface CallRealtimeSocketLike {
  readyState?: number
  send(data: string): void
  close(code?: number, reason?: string): void
  on(event: string, listener: (...args: unknown[]) => void): void
}

export type CallRealtimeSocketFactory = (
  url: string,
  options: { headers?: Record<string, string>; agent?: unknown },
) => CallRealtimeSocketLike

let socketFactoryForTest: CallRealtimeSocketFactory | null = null

/** 测试注入点：替换真实 `ws` 连接，验证协议解析与容错。 */
export function setCallRealtimeSocketFactoryForTest(
  factory: CallRealtimeSocketFactory | null,
): void {
  socketFactoryForTest = factory
}

/** 通话实时链路专用代理出口：`MAGPIE_CALL_REALTIME_PROXY` 独立生效，不要求同时配置 PROXY_URL。 */
export function callRealtimeProxyForUrl(url: string, env: NodeJS.ProcessEnv = process.env): string {
  const liveProxy = String(env.MAGPIE_CALL_REALTIME_PROXY ?? '').trim()
  if (liveProxy && isSupportedProxyUrl(liveProxy)) return liveProxy
  // 与 gemini-transcribe 共用同一套 egress 判据：命中白名单时回落到全局 PROXY_URL。
  if (isProxiedUrl(url)) {
    const appProxy = String(env.PROXY_URL ?? '').trim()
    if (appProxy && isSupportedProxyUrl(appProxy)) return appProxy
  }
  for (const name of ['HTTPS_PROXY', 'https_proxy', 'HTTP_PROXY', 'http_proxy']) {
    const value = String(env[name] ?? '').trim()
    if (value && isSupportedProxyUrl(value)) return value
  }
  return ''
}

function firstProxy(url: string, env: NodeJS.ProcessEnv): string {
  return callRealtimeProxyForUrl(url, env)
}

/**
 * 解析实时模型目标。`MAGPIE_CALL_REALTIME=off|0|false` 显式关闭；只有
 * `MAGPIE_CALL_REALTIME=gemini-live|auto` 或直接配置 `MAGPIE_CALL_REALTIME_MODEL`
 * 时才启用，避免在未配置的部署里额外请求上游。账号池没有 Gemini key 时返回 null 回落管线。
 */
export async function resolveCallRealtimeTarget(
  env: NodeJS.ProcessEnv = process.env,
): Promise<CallRealtimeTarget | null> {
  const mode = String(env.MAGPIE_CALL_REALTIME ?? '')
    .trim()
    .toLowerCase()
  if (mode === 'off' || mode === '0' || mode === 'false') return null
  const configuredModel = String(env.MAGPIE_CALL_REALTIME_MODEL ?? '').trim()
  if (mode !== 'gemini-live' && mode !== 'auto' && !configuredModel) return null
  let keys: string[] = []
  try {
    keys = await loadGeminiKeys()
  } catch {
    return null
  }
  const apiKey = keys.find((key) => key.trim())
  if (!apiKey) return null
  const model = configuredModel || GEMINI_LIVE_DEFAULT_MODEL
  const voice = String(env.MAGPIE_CALL_REALTIME_VOICE ?? '').trim() || GEMINI_LIVE_DEFAULT_VOICE
  const url = `${GEMINI_LIVE_WS_BASE}?key=${encodeURIComponent(apiKey)}`
  return { model, voice, apiKey, url, proxyUrl: firstProxy(url, env) }
}

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {}
}

function parseJson(raw: unknown): Record<string, unknown> | null {
  try {
    const text = Buffer.isBuffer(raw)
      ? raw.toString('utf8')
      : raw instanceof ArrayBuffer
        ? Buffer.from(raw).toString('utf8')
        : typeof raw === 'string'
          ? raw
          : String(raw)
    return asRecord(JSON.parse(text))
  } catch {
    return null
  }
}

/** 一个 Gemini Live 会话的协议桥；发送 setup 后按服务端事件回调 call-ws。 */
export class GeminiLiveBridge {
  private socket: CallRealtimeSocketLike | null = null
  private ready = false
  private closed = false
  private pendingAudio: string[] = []
  private outputText = ''
  private audioChunks: Buffer[] = []
  private audioRate = 24000

  constructor(
    private readonly target: CallRealtimeTarget,
    private readonly handlers: CallRealtimeHandlers = {},
  ) {}

  isReady(): boolean {
    return this.ready && !this.closed
  }

  connect(): Promise<boolean> {
    return new Promise<boolean>((resolve) => {
      let settled = false
      const finish = (ok: boolean): void => {
        if (settled) return
        settled = true
        resolve(ok)
      }
      const timer = setTimeout(() => {
        if (!this.ready) {
          this.fail('realtime setup timed out')
          finish(false)
        }
      }, 8000)
      timer.unref?.()
      let socket: CallRealtimeSocketLike
      try {
        if (socketFactoryForTest) {
          socket = socketFactoryForTest(this.target.url, {})
        } else if (this.target.proxyUrl) {
          const agent = createConnectProxyAgent(this.target.proxyUrl, { secureTarget: true })
          socket = new WebSocket(this.target.url, {
            agent,
          }) as unknown as CallRealtimeSocketLike
        } else {
          socket = new WebSocket(this.target.url) as unknown as CallRealtimeSocketLike
        }
      } catch (e) {
        finish(false)
        this.handlers.onError?.(e instanceof Error ? e.message : String(e))
        return
      }
      this.socket = socket
      socket.on('open', () => {
        if (this.closed) return
        this.sendJson({
          setup: {
            model: `models/${this.target.model}`,
            generationConfig: {
              responseModalities: ['AUDIO'],
              speechConfig: {
                voiceConfig: { prebuiltVoiceConfig: { voiceName: this.target.voice } },
              },
            },
            inputAudioTranscription: {},
            outputAudioTranscription: {},
          },
        })
      })
      socket.on('message', (raw: unknown) => {
        if (this.closed) return
        if (this.onMessage(raw) && !settled) {
          clearTimeout(timer)
          finish(true)
        }
      })
      socket.on('error', (err: unknown) => {
        if (this.closed) return
        this.fail(err instanceof Error ? err.message : 'realtime socket error')
        clearTimeout(timer)
        finish(false)
      })
      socket.on('close', () => {
        if (this.closed) return
        this.closed = true
        this.ready = false
        clearTimeout(timer)
        finish(false)
        this.handlers.onClose?.()
      })
    })
  }

  private fail(message: string): void {
    if (this.closed) return
    this.closed = true
    this.ready = false
    try {
      this.socket?.close(1011, message.slice(0, 120))
    } catch {
      // ignore
    }
    this.handlers.onError?.(message)
    this.handlers.onClose?.()
  }

  private sendJson(payload: Record<string, unknown>): void {
    if (this.closed || !this.socket) return
    try {
      if (this.socket.readyState === undefined || this.socket.readyState === 1) {
        this.socket.send(JSON.stringify(payload))
      }
    } catch {
      // ignore
    }
  }

  private onMessage(raw: unknown): boolean {
    const msg = parseJson(raw)
    if (!msg) return false
    if (msg.setupComplete !== undefined) {
      this.ready = true
      this.handlers.onState?.('listening')
      this.handlers.onReady?.()
      for (const data of this.pendingAudio.splice(0)) this.sendAudioBase64(data)
      return true
    }
    if (msg.goAway !== undefined) {
      this.handlers.onError?.('realtime session is closing')
      return false
    }
    const serverContent = asRecord(msg.serverContent)
    if (Object.keys(serverContent).length > 0) {
      if (serverContent.interrupted === true) {
        this.outputText = ''
        this.audioChunks = []
        this.handlers.onState?.('listening')
      }
      const inputTranscription = asRecord(serverContent.inputTranscription)
      if (typeof inputTranscription.text === 'string' && inputTranscription.text) {
        this.handlers.onInputText?.(inputTranscription.text)
      }
      const outputTranscription = asRecord(serverContent.outputTranscription)
      if (typeof outputTranscription.text === 'string' && outputTranscription.text) {
        this.outputText += outputTranscription.text
      }
      const modelTurn = asRecord(serverContent.modelTurn)
      const parts = Array.isArray(modelTurn.parts) ? modelTurn.parts : []
      for (const rawPart of parts) {
        const part = asRecord(rawPart)
        if (typeof part.text === 'string' && part.text) {
          this.outputText += part.text
        }
        const inline = asRecord(part.inlineData)
        const data = typeof inline.data === 'string' ? inline.data : ''
        if (data) {
          const mime =
            typeof inline.mimeType === 'string' ? inline.mimeType : 'audio/pcm;rate=24000'
          if (mime.toLowerCase().startsWith('audio/')) {
            const rate = /rate=(\d+)/i.exec(mime)
            if (rate) this.audioRate = Number(rate[1]) || 24000
            this.audioChunks.push(Buffer.from(data, 'base64'))
            this.handlers.onState?.('speaking')
          }
        }
      }
      if (serverContent.turnComplete === true) {
        if (this.audioChunks.length > 0) {
          const pcm = Buffer.concat(this.audioChunks)
          this.audioChunks = []
          this.handlers.onAudio?.(wavFromPcm(pcm, this.audioRate).toString('base64'), 'audio/wav')
        }
        if (this.outputText) this.handlers.onOutputText?.(this.outputText, true)
        this.outputText = ''
        this.handlers.onState?.('listening')
      } else if (this.outputText) {
        this.handlers.onOutputText?.(this.outputText, false)
      }
      return false
    }
    if (msg.toolCall !== undefined) {
      // 页面通话的本地工具执行仍走管线；实时语音只负责对话，遇到工具调用回一条文本说明。
      this.handlers.onError?.('realtime tool call is not supported in this build')
      return false
    }
    if (msg.error) {
      const error = asRecord(msg.error)
      this.handlers.onError?.(
        typeof error.message === 'string' ? error.message : 'realtime upstream error',
      )
    }
    return false
  }

  private sendAudioBase64(data: string): void {
    this.sendJson({
      realtimeInput: {
        audio: { data, mimeType: 'audio/pcm;rate=24000' },
      },
    })
  }

  sendAudio(pcm: Buffer): void {
    if (this.closed || pcm.length === 0) return
    const data = pcm.toString('base64')
    if (!this.ready) {
      if (this.pendingAudio.length < 128) this.pendingAudio.push(data)
      return
    }
    this.sendAudioBase64(data)
  }

  sendText(text: string): void {
    const clean = String(text ?? '').trim()
    if (!clean || this.closed) return
    this.sendJson({
      clientContent: {
        turns: [{ role: 'user', parts: [{ text: clean }] }],
        turnComplete: true,
      },
    })
    this.handlers.onState?.('thinking')
  }

  interrupt(): void {
    this.outputText = ''
    this.audioChunks = []
    this.handlers.onState?.('listening')
  }

  close(): void {
    if (this.closed) return
    this.closed = true
    this.ready = false
    try {
      this.socket?.close(1000, 'call ended')
    } catch {
      // ignore
    }
  }
}
