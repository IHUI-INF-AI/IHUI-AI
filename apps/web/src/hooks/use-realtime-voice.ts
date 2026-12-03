// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * 实时语音对话 hook(web 端) —— 把 `VoiceStreamClient` 接上「麦克风采集 / 分句播放 / 打断」。
 *
 * 立因(观察):仓里 web 侧已有的是三件**分步**能力 —— `voice-input.tsx` 是 MediaRecorder
 * 整段录音后打 `/api/voice/stt`(语音输入,不是对话);`voice-stream-speaker.tsx` 是回复
 * 完成后流式朗读(TTS);`voice-record.tsx` 只是录音文件管理。**没有任何一处把
 * 「音频上行 → 服务端编排 → 分句音频下发」连成一轮**,所以 web 上也做不到
 * 「说一句、马上就有人接话、随时能打断」。
 *
 * 本 hook 只做三件事,不新增播放栈、不动既有朗读链路:
 *   ① 采集:getUserMedia → AudioContext(16000Hz) → ScriptProcessor 取 Float32 →
 *      Int16LE,按 100ms(1600 样本 = 3200 字节)组帧上行。
 *   ② 播放:服务端逐段下发 mp3 → decodeAudioData → 按到达顺序排队播(段间自然衔接,
 *      不重排、不丢段)。
 *   ③ 打断:立即停掉所有在播源并清队,再向服务端发 interrupt —— 先静音再说话,
 *      避免"服务端还在推、客户端已经停了"的那半秒空转。
 *
 * 另外提供一个**不依赖麦克风**的入口 `feedAudioBlob`(上传一段音频按 100ms 实时喂):
 * 本机没有可用的录音环境时,用它验证整条链路与首响指标,不假装"已经测过真麦克风"。
 */
import * as React from 'react'
import {
  VoiceStreamClient,
  type VoiceStreamEvent,
  type VoiceTurnMetrics,
} from '@ihui/api-client'
import { getStreamBaseUrl } from '@/lib/api'
import { useAuthStore } from '@/stores/auth'

/** 采集/播放状态(UI 只需这五态) */
export type RealtimeVoiceState = 'idle' | 'connecting' | 'listening' | 'thinking' | 'speaking' | 'error'

export interface RealtimeVoiceApi {
  state: RealtimeVoiceState
  /** 本轮用户话语转写(服务端 stt 事件) */
  transcript: string
  /** 本轮助手回复全文(服务端 final 事件) */
  reply: string
  /** 最近一轮实测指标(含 firstAudioMs) */
  metrics: VoiceTurnMetrics | null
  errorText: string
  /** 开始(建连 + 开麦 + start) */
  start: () => Promise<void>
  /** 结束(收尾会话;不销毁 hook,可再次 start) */
  stop: () => void
  /** 打断当前回复(先静音再通知服务端) */
  interrupt: () => void
  /** 提交当前缓冲(麦克风模式下由静音自动提交,手动模式用这个) */
  commit: () => void
  /** 无麦克风自测:把一段音频按 100ms 实时喂进去,走完整条链路 */
  feedAudioBlob: (blob: Blob) => Promise<void>
}

const TARGET_SAMPLE_RATE = 16000
const FRAME_SAMPLES = 1600 // 100ms @16k
const FRAME_BYTES = FRAME_SAMPLES * 2

export function floatToPcm16(input: ArrayLike<number>): Int16Array {
  const out = new Int16Array(input.length)
  for (let i = 0; i < input.length; i += 1) {
    const s = Math.max(-1, Math.min(1, input[i] ?? 0))
    out[i] = s < 0 ? s * 0x8000 : s * 0x7fff
  }
  return out
}

export function useRealtimeVoice(options: { onTurnEnd?: (metrics: VoiceTurnMetrics) => void } = {}): RealtimeVoiceApi {
  const [state, setState] = React.useState<RealtimeVoiceState>('idle')
  const [transcript, setTranscript] = React.useState('')
  const [reply, setReply] = React.useState('')
  const [metrics, setMetrics] = React.useState<VoiceTurnMetrics | null>(null)
  const [errorText, setErrorText] = React.useState('')

  const clientRef = React.useRef<VoiceStreamClient | null>(null)
  const captureCtxRef = React.useRef<AudioContext | null>(null)
  const playCtxRef = React.useRef<AudioContext | null>(null)
  const streamRef = React.useRef<MediaStream | null>(null)
  const procRef = React.useRef<ScriptProcessorNode | null>(null)
  const pendingRef = React.useRef<Int16Array[]>([])
  const pendingSamplesRef = React.useRef(0)
  /** 播放队列:每段 mp3 解成 AudioBuffer 后按到达顺序接龙 */
  const playQueueRef = React.useRef<AudioBuffer[]>([])
  const playHeadRef = React.useRef(0)
  const sourcesRef = React.useRef<Set<AudioBufferSourceNode>>(new Set())
  const stoppedRef = React.useRef(false)

  const ensureCaptureCtx = React.useCallback((): AudioContext => {
    if (!captureCtxRef.current) {
      const Ctor = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
      captureCtxRef.current = new Ctor({ sampleRate: TARGET_SAMPLE_RATE })
    }
    return captureCtxRef.current
  }, [])

  const ensurePlayCtx = React.useCallback((): AudioContext => {
    if (!playCtxRef.current) {
      const Ctor = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
      playCtxRef.current = new Ctor()
    }
    return playCtxRef.current
  }, [])

  const sendFrame = React.useCallback((samples: Int16Array) => {
    const client = clientRef.current
    if (!client) return
    client.sendAudio(new Uint8Array(samples.buffer, samples.byteOffset, samples.byteLength))
  }, [])

  /** 把累积样本凑满 100ms 才发一帧(不足留着,不硬拆) */
  const enqueueSamples = React.useCallback(
    (samples: Int16Array) => {
      pendingRef.current.push(samples)
      pendingSamplesRef.current += samples.length
      while (pendingSamplesRef.current >= FRAME_SAMPLES) {
        const flat = new Int16Array(FRAME_SAMPLES)
        let filled = 0
        while (filled < FRAME_SAMPLES) {
          const head = pendingRef.current[0]
          if (!head) break
          const need = FRAME_SAMPLES - filled
          if (head.length <= need) {
            flat.set(head, filled)
            filled += head.length
            pendingRef.current.shift()
          } else {
            flat.set(head.subarray(0, need), filled)
            pendingRef.current[0] = head.subarray(need)
            filled += need
          }
        }
        pendingSamplesRef.current -= FRAME_SAMPLES
        sendFrame(flat)
      }
    },
    [sendFrame],
  )

  const stopAllAudio = React.useCallback(() => {
    for (const src of sourcesRef.current) {
      try {
        src.stop()
      } catch {
        /* 已停 */
      }
    }
    sourcesRef.current.clear()
    playQueueRef.current = []
    playHeadRef.current = 0
  }, [])

  const playNext = React.useCallback(() => {
    const ctx = playCtxRef.current
    if (!ctx) return
    const next = playQueueRef.current.shift()
    if (!next) {
      setState((prev) => (prev === 'speaking' ? 'listening' : prev))
      return
    }
    const src = ctx.createBufferSource()
    src.buffer = next
    src.connect(ctx.destination)
    const startAt = Math.max(ctx.currentTime + 0.02, playHeadRef.current)
    src.start(startAt)
    playHeadRef.current = startAt + next.duration
    sourcesRef.current.add(src)
    setState('speaking')
    src.onended = () => {
      sourcesRef.current.delete(src)
      if (playQueueRef.current.length > 0) playNext()
      else if (sourcesRef.current.size === 0) setState((prev) => (prev === 'speaking' ? 'listening' : prev))
    }
  }, [])

  const handleEvent = React.useCallback(
    (ev: VoiceStreamEvent) => {
      switch (ev.type) {
        case 'ready':
          setState('listening')
          break
        case 'stt':
          setTranscript(ev.text)
          setState(ev.text ? 'thinking' : 'listening')
          break
        case 'final':
          setReply(ev.text)
          break
        case 'turn_end':
          setMetrics(ev.metrics)
          options.onTurnEnd?.(ev.metrics)
          setState((prev) => (prev === 'speaking' ? prev : 'listening'))
          break
        case 'interrupted':
          // 服务端打断(用户又开口/提交了新一句)时,浏览器这边必须**立刻闭嘴**。
          // 2026-12-03:原先只把 state 改回 listening,已经收到的音频还在播 ——
          // 表现就是"我说了新的话,它还在念上一句",这是最刺耳的一种错。
          stopAllAudio()
          setState((prev) => (prev === 'listening' ? prev : 'listening'))
          break
        case 'error':
          setErrorText(ev.message)
          setState('error')
          break
        case 'closed':
          setState('idle')
          break
        default:
          break
      }
    },
    [options, stopAllAudio],
  )

  const start = React.useCallback(async () => {
    if (clientRef.current) return
    setErrorText('')
    setTranscript('')
    setReply('')
    setState('connecting')
    stoppedRef.current = false
    const token = useAuthStore.getState().token
    if (!token) {
      setErrorText('请先登录')
      setState('error')
      return
    }
    const client = new VoiceStreamClient({
      baseUrl: getStreamBaseUrl(),
      tokenProvider: () => useAuthStore.getState().token,
    })
    clientRef.current = client
    client.onEvent(handleEvent)
    client.onAudio((chunk) => {
      const ctx = ensurePlayCtx()
      // 浏览器自动播放策略:没被用户手势"解锁"过的 AudioContext 处于 suspended,
      // 解码照常但不出声,这里顺手唤一次。
      void ctx.resume().catch(() => undefined)
      const copy = new Uint8Array(chunk.data)
      void ctx
        .decodeAudioData(copy.buffer as ArrayBuffer)
        .then((buffer) => {
          if (stoppedRef.current) return
          playQueueRef.current.push(buffer)
          if (sourcesRef.current.size === 0) playNext()
        })
        .catch(() => {
          /* 单段解码失败:跳过,不阻断后续段 */
        })
    })
    try {
      await client.connect()
      client.start({ autoCommit: true })
    } catch (e) {
      setErrorText(e instanceof Error ? e.message : '连接失败')
      setState('error')
      clientRef.current = null
      return
    }
    // 开麦(失败则退回"仅自测"模式,不强行要求权限)
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true, autoGainControl: true },
      })
      streamRef.current = stream
      const ctx = ensureCaptureCtx()
      const source = ctx.createMediaStreamSource(stream)
      const proc = ctx.createScriptProcessor(1024, 1, 1)
      proc.onaudioprocess = (e: AudioProcessingEvent) => {
        if (stoppedRef.current) return
        enqueueSamples(floatToPcm16(e.inputBuffer.getChannelData(0)))
      }
      source.connect(proc)
      proc.connect(ctx.destination)
      procRef.current = proc
      setState('listening')
    } catch (e) {
      setErrorText(
        e instanceof Error && e.name === 'NotAllowedError'
          ? '麦克风权限被拒绝,可用「用音频文件测试」验证链路'
          : '麦克风不可用,可用「用音频文件测试」验证链路',
      )
      // 连接还在,允许走 feedAudioBlob 自测
      setState('listening')
    }
  }, [enqueueSamples, ensureCaptureCtx, ensurePlayCtx, handleEvent, playNext])

  const stop = React.useCallback(() => {
    stoppedRef.current = true
    clientRef.current?.close()
    clientRef.current = null
    procRef.current?.disconnect()
    procRef.current = null
    streamRef.current?.getTracks().forEach((t) => t.stop())
    streamRef.current = null
    stopAllAudio()
    pendingRef.current = []
    pendingSamplesRef.current = 0
    setState('idle')
  }, [stopAllAudio])

  const interrupt = React.useCallback(() => {
    stopAllAudio()
    clientRef.current?.interrupt()
    setState('listening')
  }, [stopAllAudio])

  const commit = React.useCallback(() => {
    clientRef.current?.commit()
  }, [])

  const feedAudioBlob = React.useCallback(
    async (blob: Blob) => {
      // 必须用 16k 的采集上下文解码:播放上下文的 sampleRate 通常是 44.1k,
      // 解出来直接喂服务端会把时长和音调全弄错。
      const ctx = ensureCaptureCtx()
      await ctx.resume()
      const buf = await blob.arrayBuffer()
      const decoded = await ctx.decodeAudioData(buf)
      const f32 = decoded.getChannelData(0)
      // 按 100ms 实时节拍喂,模拟真实说话(不能一次灌完:服务端 VAD 依赖帧间隔)
      for (let i = 0; i < f32.length; i += FRAME_SAMPLES) {
        if (stoppedRef.current) return
        const slice = f32.subarray(i, Math.min(i + FRAME_SAMPLES, f32.length))
        clientRef.current?.sendAudio(new Uint8Array(floatToPcm16(slice).buffer))
        // eslint-disable-next-line no-await-in-loop
        await new Promise((r) => setTimeout(r, 100))
      }
      clientRef.current?.commit()
    },
    [ensureCaptureCtx],
  )

  React.useEffect(() => {
    return () => {
      stoppedRef.current = true
      clientRef.current?.close()
      streamRef.current?.getTracks().forEach((t) => t.stop())
      void captureCtxRef.current?.close().catch(() => undefined)
      void playCtxRef.current?.close().catch(() => undefined)
    }
  }, [])

  return { state, transcript, reply, metrics, errorText, start, stop, interrupt, commit, feedAudioBlob }
}

export const REALTIME_VOICE_FRAME_BYTES = FRAME_BYTES
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
