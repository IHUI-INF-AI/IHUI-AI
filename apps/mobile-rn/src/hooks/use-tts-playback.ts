// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 总管回复朗读（2026-12-09，RN 端）。
 *
 * 为什么这里用系统 TTS 而不是服务端 mp3：
 * 1. 手机离线也能读（没有网络时 `voice_tts` 那条腿直接不可用，而连续对话的「读完续听」
 *    是整轮能不能继续的关键，不能押在外网上）；
 * 2. 免去「HTTP 拿 ArrayBuffer → 写临时文件 → expo-audio 播放」三段，全链路零失败点；
 * 3. expo-speech `~57.0.1` 是 SDK 57 版本表里的官方配套包，不引入额外原生模块。
 *
 * 与小程序共用同一组回调契约（`onEnded` / `onError` 由共享屏宿主接力续听）：
 * 小程序那条腿走服务端 edge-tts（音色统一、跨机型一致），RN 走系统音色 ——
 * 差别只写在各自实现里，共享屏与宿主逻辑一份。
 */
import { useCallback, useEffect, useRef, useState } from 'react'

type SpeechModule = typeof import('expo-speech')
/**
 * expo-speech 懒加载（2026-12-10）。
 *
 * 为什么不在顶层静态 import：旧构建的 APK 可能没把 expo-speech 原生模块编进去，
 * 顶层 import 会让整个 App 在启动时抛 `Cannot find native module 'ExpoSpeech'` 直接白屏。
 * 运行时 require + try/catch：模块缺失时只让朗读降级（走 onError 续听），不拖垮整端。
 */
let speechModule: SpeechModule | null | undefined
function getSpeech(): SpeechModule | null {
  if (speechModule !== undefined) return speechModule
  try {
    // require('expo-speech') 只能证明 JS 层模块在：真正的原生模块缺失时，
    // 它在 speak/stop 里是异步抛 `Cannot find native module 'ExpoSpeech'`，
    // 外面的 try/catch 抓不到异步异常，会冒成 Uncaught Error 红屏。
    // 这里先用 expo-modules-core 同步探测原生模块，缺失就直接降级。
    const core = require('expo-modules-core') as { requireNativeModule?: (name: string) => unknown }
    if (typeof core.requireNativeModule === 'function') {
      core.requireNativeModule('ExpoSpeech')
    }
    speechModule = require('expo-speech') as SpeechModule
  } catch {
    speechModule = null
  }
  return speechModule
}

/** 系统 TTS 单次上限（过长的回复分句会拖住整轮，截断比卡死好）。 */
const MAX_SPEAK_CHARS = 4000

export interface TtsPlaybackOptions {
  /** 正常播完（连续对话据此接回麦克风） */
  onEnded?: () => void
  /** 播报失败/被打断（连续对话同样续听，不把整轮卡死） */
  onError?: () => void
  /** 语言标签，默认跟随中文。 */
  language?: string
  /** 语速，1 为正常。 */
  rate?: number
}

export interface TtsPlayback {
  speakingId: string | null
  speak: (messageId: string, text: string) => Promise<void>
  stop: () => void
}

export function useTtsPlayback(options: TtsPlaybackOptions = {}): TtsPlayback {
  const [speakingId, setSpeakingId] = useState<string | null>(null)
  /** 请求序号：快速点两条回复时，旧回调绝不能把新朗读判成结束。 */
  const seqRef = useRef(0)
  const optionsRef = useRef(options)
  optionsRef.current = options

  const stop = useCallback(() => {
    seqRef.current += 1
    setSpeakingId(null)
    void getSpeech()?.stop()
  }, [])

  const speak = useCallback(async (messageId: string, text: string) => {
    const trimmed = String(text ?? '').trim()
    if (!trimmed) return
    const mine = ++seqRef.current
    setSpeakingId(messageId)
    const speech = getSpeech()
    if (!speech) {
      // 当前构建没有 expo-speech 原生模块：按"播报失败"处理，让连续对话照常续听。
      setSpeakingId(null)
      optionsRef.current.onError?.()
      return
    }
    try {
      // 先打断上一条：系统 TTS 会排队，不 stop 会两条叠着读。
      await speech.stop()
      if (mine !== seqRef.current) return
      speech.speak(trimmed.slice(0, MAX_SPEAK_CHARS), {
        language: optionsRef.current.language ?? 'zh-CN',
        rate: optionsRef.current.rate ?? 1,
        onDone: () => {
          if (mine !== seqRef.current) return
          setSpeakingId(null)
          optionsRef.current.onEnded?.()
        },
        onStopped: () => {
          if (mine !== seqRef.current) return
          setSpeakingId(null)
        },
        onError: () => {
          if (mine !== seqRef.current) return
          setSpeakingId(null)
          optionsRef.current.onError?.()
        },
      })
    } catch {
      if (mine !== seqRef.current) return
      setSpeakingId(null)
      optionsRef.current.onError?.()
    }
  }, [])

  useEffect(
    () => () => {
      seqRef.current += 1
      const speech = getSpeech()
      if (speech) void speech.stop()
    },
    [],
  )

  return { speakingId, speak, stop }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
