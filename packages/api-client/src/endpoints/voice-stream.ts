// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 实时语音流式会话客户端(三端共用) —— 对应主 API `GET /ws/voice/stream`。
 *
 * 为什么不用包内的 `WebSocketClient`:它只发文本帧(`send(data: string)`)，
 * 而语音链路的输入是**二进制 PCM 帧**。这里单独写一个轻客户端，
 * 只做"连 / 发音频 / 收事件与音频块 / 断"，重连交给调用方按业务决定
 * (语音会话不适合无脑重连:重连即新会话,上下文要重建)。
 *
 * 协议(与 ai-service `routers/voice_stream.py`、主 API `plugins/ws-voice-stream.ts` 一致):
 *   上行文本: {type:'start',threadId?,sttLanguage?,ttsVoice?,autoCommit?,customInstructions?,modelSpeed?,speculativeDesktop?} /
 *             {type:'text',text}(文字回合:跳过转写,直接生成并语音回复) /
 *             {type:'screen_frame',image,displayIndex?,changedRatio?,displayCount?}(持续看屏变化帧,仅看屏开启时) /
 *             {type:'ping'}(连接打开后每 10 秒一次,探测被代理/运营商静默黑洞的连接) /
 *             commit / interrupt / close(可带 keepScreenContinuity 保留显式后台看屏续接)
 *   上行二进制: PCM 16kHz 单声道 16bit 小端,建议 20ms 一帧(640 字节;服务端按实际字节兼容旧 50/100ms 帧)
 *   下行文本: ready / started / pong / frame / stt / final / segment_start / segment_end /
 *             turn_end / interrupted / closed / error / screen_watch(持续看屏状态与当前前台窗口)
 *   下行二进制: 逐段音频块(piper 出 WAV / edge-tts 出 MP3,按 audio/* 解码)
 *
 * 关键指标:`turn_end.metrics.firstAudioMs` = commit → 第一段音频下发的毫秒数,
 * 由服务端实测,客户端不估算。
 */

/** 下行二进制音频块(每块是完整一段音频(piper WAV / edge-tts MP3),按 audio/* 解码) */
interface VoiceAudioChunk {
  /** 段序号(与 segment_start 的 index 对齐) */
  index: number
  /** 音频字节(piper WAV 或 edge-tts MP3) */
  data: Uint8Array
}

/** 一轮结束时的实测指标 */
export interface VoiceTurnMetrics {
  /** commit → 转写完成 */
  sttMs: number
  /** commit → 引擎回复完成 */
  engineMs: number
  /** commit → 第一段音频下发(首响),null 表示本轮没有音频 */
  firstAudioMs: number | null
  /** commit → 本轮全部结束 */
  totalMs: number
  /** 实际下发的音频段数 */
  segments: number
  /** 本轮累计通过审计的音频帧数 */
  frames: number
}

/** 服务端下发的帧审计结果(只有被拒时才推送,通过是静默的) */
interface VoiceFrameVerdict {
  seq: number | null
  verdict: string
  reason: string
}

export type VoiceStreamEvent =
  | { type: 'ready'; sessionId: string; sampleRate: number; frameMs: number; frameBytes: number }
  | { type: 'started'; threadId: string }
  | { type: 'frame'; verdict: VoiceFrameVerdict }
  | { type: 'stt'; text: string; sttMs: number; note?: string }
  | { type: 'final'; text: string; engineMs: number }
  | { type: 'segment_start'; index: number; text: string }
  | { type: 'segment_end'; index: number }
  | { type: 'turn_end'; metrics: VoiceTurnMetrics }
  | { type: 'interrupted'; reason: string }
  | {
      type: 'screen_watch'
      enabled: boolean
      focusWindow?: string
      reason?: string
      message?: string
    }
  | {
      type: 'background_action'
      enabled?: boolean
      state?: string
      action?: string
      message?: string
    }
  | { type: 'closed'; sessionId: string; reason?: 'transport' }
  | { type: 'error'; stage: string; message: string }

/** 浏览器/RN 通用 WebSocket 的最小形状(只取本客户端用到的成员) */
interface VoiceSocketLike {
  readyState: number
  binaryType?: string
  send(data: string | ArrayBuffer | Uint8Array): void
  close(code?: number, reason?: string): void
  onopen: ((ev: unknown) => void) | null
  onmessage: ((ev: { data: unknown }) => void) | null
  onclose: ((ev: unknown) => void) | null
  onerror: ((ev: unknown) => void) | null
}

interface VoiceStreamOptions {
  /** API 基址(如 https://api.aizhs.top 或 http://localhost:8802) */
  baseUrl: string
  /** 取当前 access token(每次建连调用一次,不抄快照) */
  tokenProvider: () => string | null
  /** WebSocket 工厂(测试/特殊宿主注入;不传用全局 WebSocket) */
  webSocketFactory?: (url: string) => VoiceSocketLike
  /** 建连超时(毫秒,默认 10 秒;<=0 关闭超时) */
  connectTimeoutMs?: number
  /** 心跳探测周期(毫秒,默认 10 秒;<=0 关闭心跳) */
  heartbeatIntervalMs?: number
  /** 心跳应答超时(毫秒,默认 10 秒;<=0 关闭心跳) */
  heartbeatTimeoutMs?: number
}

type VoiceStreamStatus = 'idle' | 'connecting' | 'open' | 'closed' | 'error'
const DEFAULT_CONNECT_TIMEOUT_MS = 10_000
/** 心跳探测周期:连接打开后每 10 秒发一次 ping。 */
export const VOICE_HEARTBEAT_INTERVAL_MS = 10_000
/** 心跳应答超时:ping 发出后 10 秒内没收到服务端任何下行帧即判定连接已死。 */
export const VOICE_HEARTBEAT_TIMEOUT_MS = 10_000

function buildVoiceWsUrl(baseUrl: string, token: string): string {
  // 生产 Web/远端桌面的流基址约定是空串(同源),而 WebSocket 地址必须是绝对 URL:
  // 空串直接 new URL('') 会抛 Invalid URL,在真正建 WebSocket 之前就被上层误报为
  // 「提交的信息有误」。空串时按当前页面 origin 补全,非浏览器宿主仍缺地址则显式报错。
  const locationOrigin = (globalThis as { location?: { origin?: string } }).location?.origin
  const absoluteBase = baseUrl.trim() || (typeof locationOrigin === 'string' ? locationOrigin : '')
  if (!absoluteBase) throw new Error('语音连接缺少服务地址')
  const url = new URL(absoluteBase)
  const proto = url.protocol === 'https:' ? 'wss:' : 'ws:'
  return `${proto}//${url.host}/ws/voice/stream?token=${encodeURIComponent(token)}`
}

function isVoiceEvent(value: unknown): value is VoiceStreamEvent {
  return (
    typeof value === 'object' &&
    value !== null &&
    typeof (value as { type?: unknown }).type === 'string'
  )
}

export class VoiceStreamClient {
  private socket: VoiceSocketLike | null = null
  private readonly listeners = new Set<(ev: VoiceStreamEvent) => void>()
  private readonly audioListeners = new Set<(chunk: VoiceAudioChunk) => void>()
  private status: VoiceStreamStatus = 'idle'
  private sessionId = ''
  /** 服务端 started 事件回执的对话线程标识;断线重连时带回 start 帧以接续上下文 */
  private threadId = ''
  private currentIndex = 0
  /** 服务端已主动下发 closed 时不再重复补发;本地 close 也不伪造服务端关闭事件。 */
  private closedDelivered = false
  private closingLocally = false
  private heartbeatTimer: ReturnType<typeof setInterval> | null = null
  private heartbeatDeadlineTimer: ReturnType<typeof setTimeout> | null = null

  constructor(private readonly options: VoiceStreamOptions) {}

  getStatus(): VoiceStreamStatus {
    return this.status
  }

  getSessionId(): string {
    return this.sessionId
  }

  /** 当前会话的对话线程标识(空串表示服务端尚未回执 started) */
  getThreadId(): string {
    return this.threadId
  }

  /** 订阅事件,返回退订函数 */
  onEvent(handler: (ev: VoiceStreamEvent) => void): () => void {
    this.listeners.add(handler)
    return () => this.listeners.delete(handler)
  }

  /** 订阅音频块(每块是一整段音频(WAV 或 MP3)) */
  onAudio(handler: (chunk: VoiceAudioChunk) => void): () => void {
    this.audioListeners.add(handler)
    return () => this.audioListeners.delete(handler)
  }

  /** 建连(不自动重连:语音会话重连即新会话,由调用方决定) */
  connect(): Promise<void> {
    if (this.socket) {
      throw new Error('语音连接已存在,先 close 再 connect')
    }
    this.closedDelivered = false
    this.closingLocally = false
    const token = this.options.tokenProvider()
    if (!token) {
      this.status = 'error'
      return Promise.reject(new Error('缺少登录凭据'))
    }
    const factory =
      this.options.webSocketFactory ??
      ((url: string) => new WebSocket(url) as unknown as VoiceSocketLike)
    const socket = factory(buildVoiceWsUrl(this.options.baseUrl, token))
    try {
      socket.binaryType = 'arraybuffer'
    } catch {
      /* 某些宿主只读,忽略 */
    }
    this.socket = socket
    this.status = 'connecting'
    const timeoutMs = this.options.connectTimeoutMs ?? DEFAULT_CONNECT_TIMEOUT_MS
    return new Promise<void>((resolve, reject) => {
      let settled = false
      let opened = false
      let timer: ReturnType<typeof setTimeout> | null = null
      const clearTimer = () => {
        if (timer !== null) {
          clearTimeout(timer)
          timer = null
        }
      }
      if (timeoutMs > 0) {
        timer = setTimeout(() => {
          timer = null
          if (settled) return
          settled = true
          this.status = 'error'
          this.closingLocally = true
          if (this.socket === socket) this.socket = null
          try {
            socket.close(1000, 'connect timeout')
          } catch {
            /* 已关闭 */
          }
          reject(new Error('语音连接超时'))
        }, timeoutMs)
      }
      socket.onopen = () => {
        clearTimer()
        if (settled) return
        opened = true
        this.status = 'open'
        settled = true
        this.startHeartbeat(socket)
        resolve()
      }
      socket.onerror = () => {
        clearTimer()
        this.status = 'error'
        if (!settled) {
          settled = true
          reject(new Error('语音连接失败'))
        }
      }
      socket.onclose = () => {
        clearTimer()
        const current = this.socket === socket
        if (current) {
          this.stopHeartbeat()
          this.socket = null
        }
        if (!settled) {
          settled = true
          this.status = 'closed'
          reject(new Error('语音连接已关闭'))
          return
        }
        if (current && this.status !== 'error') this.status = 'closed'
        // 连上后对端异常断开/网络掉线时补发一次 closed,让上层清理会话与看屏状态;
        // 服务端已经下发过 closed 或本地主动 close 时不重复补发。
        if (current && opened && !this.closedDelivered && !this.closingLocally) {
          this.closedDelivered = true
          const event: VoiceStreamEvent = {
            type: 'closed',
            sessionId: this.sessionId,
            reason: 'transport',
          }
          for (const listener of this.listeners) listener(event)
        }
      }
      socket.onmessage = (ev: { data: unknown }) => this.handleMessage(ev.data)
    })
  }

  /** 打开连接后启动心跳:定期发 ping;任一服务端下行帧都会清掉超时计时。 */
  private startHeartbeat(socket: VoiceSocketLike): void {
    this.stopHeartbeat()
    const intervalMs = this.options.heartbeatIntervalMs ?? VOICE_HEARTBEAT_INTERVAL_MS
    const timeoutMs = this.options.heartbeatTimeoutMs ?? VOICE_HEARTBEAT_TIMEOUT_MS
    if (intervalMs <= 0 || timeoutMs <= 0) return
    this.heartbeatTimer = setInterval(() => {
      if (this.socket !== socket || socket.readyState !== 1) return
      if (this.heartbeatDeadlineTimer !== null) return
      this.sendJson({ type: 'ping' })
      this.heartbeatDeadlineTimer = setTimeout(() => {
        this.heartbeatDeadlineTimer = null
        if (this.socket !== socket) return
        this.failTransport(socket)
      }, timeoutMs)
    }, intervalMs)
  }

  private clearHeartbeatDeadline(): void {
    if (this.heartbeatDeadlineTimer !== null) {
      clearTimeout(this.heartbeatDeadlineTimer)
      this.heartbeatDeadlineTimer = null
    }
  }

  private stopHeartbeat(): void {
    if (this.heartbeatTimer !== null) {
      clearInterval(this.heartbeatTimer)
      this.heartbeatTimer = null
    }
    this.clearHeartbeatDeadline()
  }

  /** 心跳超时:静默黑洞不会回调底层 onclose,主动判死并补发一次 transport closed,交给上层重连。 */
  private failTransport(socket: VoiceSocketLike): void {
    if (this.socket !== socket) return
    this.stopHeartbeat()
    this.socket = null
    this.status = 'closed'
    try {
      socket.close(4000, 'heartbeat timeout')
    } catch {
      /* 已关闭 */
    }
    if (!this.closedDelivered && !this.closingLocally) {
      this.closedDelivered = true
      const event: VoiceStreamEvent = {
        type: 'closed',
        sessionId: this.sessionId,
        reason: 'transport',
      }
      for (const listener of this.listeners) listener(event)
    }
  }

  private handleMessage(data: unknown): void {
    this.clearHeartbeatDeadline()
    if (typeof data === 'string') {
      try {
        const parsed: unknown = JSON.parse(data)
        if (isVoiceEvent(parsed)) {
          if (parsed.type === 'ready') this.sessionId = parsed.sessionId
          if (parsed.type === 'started' && typeof parsed.threadId === 'string') {
            this.threadId = parsed.threadId
          }
          if (parsed.type === 'segment_start') this.currentIndex = parsed.index
          if (parsed.type === 'closed') {
            this.closedDelivered = true
            this.stopHeartbeat()
          }
          for (const listener of this.listeners) listener(parsed)
        }
      } catch {
        /* 非 JSON 文本帧:忽略(协议里不存在这类帧) */
      }
      return
    }
    let bytes: Uint8Array | null = null
    if (data instanceof ArrayBuffer) bytes = new Uint8Array(data)
    else if (typeof Blob !== 'undefined' && data instanceof Blob) {
      void data.arrayBuffer().then((buf) => {
        for (const listener of this.audioListeners)
          listener({ index: this.currentIndex, data: new Uint8Array(buf) })
      })
      return
    } else if (ArrayBuffer.isView(data))
      bytes = new Uint8Array(data.buffer, data.byteOffset, data.byteLength)
    if (bytes) {
      for (const listener of this.audioListeners)
        listener({ index: this.currentIndex, data: bytes })
    }
  }

  /** 开始一场会话(必须在 connect 成功后调用) */
  start(
    input: {
      threadId?: string
      sttLanguage?: string
      ttsVoice?: string
      autoCommit?: boolean
      /** 本机长期自定义指令(仅作为偏好补充,服务端截断到 1200 字并禁止覆盖安全规则) */
      customInstructions?: string
      /** 本机模型速度档（default / fastest，fastest 让实时语音选快档模型） */
      modelSpeed?: 'default' | 'fastest'
      /** 看屏续接令牌：同一场看屏会话跨重连沿用，服务端只据此短时续接文字摘要 */
      continuityId?: string
      /** 意图先行运行时：说话中识别到可逆口令就先行动作，最终一致提交、不一致回滚 */
      speculativeDesktop?: boolean
    } = {},
  ): void {
    this.sendJson({ type: 'start', ...input })
  }

  /** 发一帧 PCM(16kHz mono s16le);建议每 100ms 一帧 */
  sendAudio(pcm: Uint8Array | ArrayBuffer): void {
    if (!this.socket || this.socket.readyState !== 1) return
    this.socket.send(pcm)
  }

  /** 发一轮文字输入:会话内语音/文字切换,服务端跳过转写直接生成并语音回复 */
  sendTextTurn(text: string): boolean {
    const trimmed = text.trim()
    if (!trimmed) return false
    if (!this.socket || this.socket.readyState !== 1) return false
    this.sendJson({ type: 'text', text: trimmed })
    return true
  }

  /**
   * 重连后恢复用户断线前已开启的持续看屏:服务端幂等,仅连接 open 时发送。
   * 第八十批:同时携带后台主动动作的显式授权与条件(默认关闭;条件为空时强制关闭)。
   */
  startScreenWatch(
    continuityId?: string,
    backgroundAction?: { enabled: boolean; goal: string },
  ): boolean {
    if (!this.socket || this.socket.readyState !== 1) return false
    const id = typeof continuityId === 'string' ? continuityId.trim() : ''
    const payload: Record<string, unknown> = { type: 'watch_start' }
    if (id && id.length <= 64) payload.continuityId = id
    if (backgroundAction) {
      const goal =
        typeof backgroundAction.goal === 'string'
          ? backgroundAction.goal.trim().slice(0, 200)
          : ''
      const enabled = backgroundAction.enabled === true && goal.length > 0
      payload.backgroundActionEnabled = enabled
      payload.backgroundActionGoal = enabled ? goal : ''
    }
    this.sendJson(payload)
    return true
  }

  /** 发一帧持续看屏变化画面(PNG/JPEG/H.264 data URL);桌面帧门控后低频调用,空/超限/非图片返回 false */
  sendScreenFrame(input: {
    image: string
    displayIndex?: number
    changedRatio?: number
    /** 桌面壳回执的活动显示器总数;仅正整数时随帧上送,供服务端裁剪已拔掉的旧屏摘要 */
    displayCount?: number
    /** H.264 硬件视频帧的关键帧标记,服务端据此重置单屏解码器 */
    keyframe?: boolean
  }): boolean {
    const image = typeof input.image === 'string' ? input.image : ''
    const isH264 = image.startsWith('data:video/h264;base64,')
    if (
      !isH264 &&
      !image.startsWith('data:image/png;base64,') &&
      !image.startsWith('data:image/jpeg;base64,')
    ) {
      return false
    }
    if (image.length > 5_000_000) return false
    if (!this.socket || this.socket.readyState !== 1) return false
    const displayIndex =
      typeof input.displayIndex === 'number' && Number.isInteger(input.displayIndex)
        ? input.displayIndex
        : 0
    const ratio =
      typeof input.changedRatio === 'number' && Number.isFinite(input.changedRatio)
        ? input.changedRatio
        : 0
    const displayCount =
      typeof input.displayCount === 'number' &&
      Number.isInteger(input.displayCount) &&
      input.displayCount > 0
        ? Math.min(input.displayCount, 16)
        : undefined
    this.sendJson({
      type: 'screen_frame',
      image,
      displayIndex: Math.max(0, Math.min(displayIndex, 15)),
      changedRatio: Math.max(0, Math.min(ratio, 1)),
      ...(displayCount !== undefined ? { displayCount } : {}),
      ...(isH264 && typeof input.keyframe === 'boolean'
        ? { keyframe: input.keyframe }
        : {}),
    })
    return true
  }

  /** 说完了,提交当前缓冲 */
  commit(): void {
    this.sendJson({ type: 'commit' })
  }

  /** 打断当前回复 */
  interrupt(): void {
    this.sendJson({ type: 'interrupt' })
  }

  /** 正常收尾;显式后台看屏仍开启时传 keepScreenContinuity 让服务端保留同一续接令牌的文字摘要 */
  close(options: { keepScreenContinuity?: boolean } = {}): void {
    this.closingLocally = true
    this.stopHeartbeat()
    this.sendJson({
      type: 'close',
      ...(options.keepScreenContinuity === true ? { keepScreenContinuity: true } : {}),
    })
    try {
      this.socket?.close(1000, 'client close')
    } catch {
      /* 已关闭 */
    }
    this.socket = null
    this.status = 'closed'
  }

  private sendJson(payload: Record<string, unknown>): void {
    if (!this.socket || this.socket.readyState !== 1) return
    this.socket.send(JSON.stringify(payload))
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
