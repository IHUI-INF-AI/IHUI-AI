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
import * as Speech from 'expo-speech'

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
    void Speech.stop()
  }, [])

  const speak = useCallback(async (messageId: string, text: string) => {
    const trimmed = String(text ?? '').trim()
    if (!trimmed) return
    const mine = ++seqRef.current
    setSpeakingId(messageId)
    try {
      // 先打断上一条：系统 TTS 会排队，不 stop 会两条叠着读。
      await Speech.stop()
      if (mine !== seqRef.current) return
      Speech.speak(trimmed.slice(0, MAX_SPEAK_CHARS), {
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
      void Speech.stop()
    },
    [],
  )

  return { speakingId, speak, stop }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
