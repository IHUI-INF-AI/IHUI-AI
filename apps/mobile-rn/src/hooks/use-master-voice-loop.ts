// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 总管的语音闭环（2026-12-10 O76 第三十三刀），从 mobile-rn 的 MasterScreen 原样抽出：
 * 点按录音、静音自动收尾、连续对话（说完自动发、答完自动听）、朗读回复。
 *
 * 为什么单独一层：这四条互相咬合的时序（录 → 转 → 发 → 读 → 再听）是宿主独有的，
 * 放在屏里会把"接线"和"时序"搅在一起；抽出来后屏只负责把 props 递给共享屏。
 */
import { useEffect, useRef, useState } from 'react'
import type { MasterChatMessage } from '@ihui/rn-app'
import { useVoiceRecorder } from './use-voice-recorder'
import { useTtsPlayback } from './use-tts-playback'

export function useMasterVoiceLoop(options: {
  send: (text: string) => void
  sending: boolean
  messages: MasterChatMessage[]
  t: (key: string) => string
}) {
  const { send, sending, messages, t } = options
  const [voiceError, setVoiceError] = useState('')
  /**
   * 连续对话（2026-12-09）：开启后说完一句自动转写发送、回答结束自动接着听。
   * 断句靠 useVoiceRecorder 的静音检测（说过话后闭口 1.2 秒即收尾）；
   * 没权限/转写被拒立刻退出连续模式，绝不无限重录。
   */
  const [handsFree, setHandsFree] = useState(false)
  const handsFreeRef = useRef(false)
  const voiceStartRef = useRef<() => void>(() => {})
  const stopHandsFree = () => {
    handsFreeRef.current = false
    setHandsFree(false)
  }
  const voice = useVoiceRecorder({
    autoStopOnSilenceMs: handsFree ? 1200 : 0,
    onComplete: (text) => {
      const trimmed = text.trim()
      if (trimmed) {
        setVoiceError('')
        send(trimmed)
        return
      }
      if (!handsFreeRef.current) return
      // 静音收尾/没说话：隔一瞬再开，别和转写的 finally 抢状态
      setTimeout(() => {
        if (handsFreeRef.current) voiceStartRef.current()
      }, 250)
    },
    onUnavailable: () => {
      stopHandsFree()
      setVoiceError(t('masterVoice.unavailable'))
    },
    onSttFailed: () => {
      stopHandsFree()
      setVoiceError(t('home.recordStartRetry'))
    },
  })
  voiceStartRef.current = () => voice.start()

  /**
   * 朗读回复（2026-12-09）：连续对话的最后一块 —— 回复读出来，读完自动接回麦克风。
   * 手动点某条回复的喇叭也走这里；不在连续模式时 onEnded 不接力续听。
   */
  const messagesRef = useRef(messages)
  messagesRef.current = messages
  const scheduleListen = (delay: number) => {
    setTimeout(() => {
      if (handsFreeRef.current) voiceStartRef.current()
    }, delay)
  }
  const tts = useTtsPlayback({
    onEnded: () => scheduleListen(250),
    onError: () => scheduleListen(250),
  })

  // 回答结束自动续听：只在 sending 由 true 落回 false 的那一下触发，避免和
  // 「点停 → 等转写」的中间态抢录音（那时 recording/transcribing 还没落定）。
  const prevSendingRef = useRef(sending)
  useEffect(() => {
    const wasSending = prevSendingRef.current
    prevSendingRef.current = sending
    if (!wasSending || sending || !handsFreeRef.current) return
    if (voice.recording || voice.transcribing) return
    const last = [...messagesRef.current]
      .reverse()
      .find((m) => m.role === 'assistant' && !m.error && m.content.trim())
    if (last) {
      // 连续对话：先把回复读出来，读完（或读失败）再由 tts 回调接回麦克风
      void tts.speak(last.id, last.content)
      return
    }
    const timer = setTimeout(() => {
      if (handsFreeRef.current) voiceStartRef.current()
    }, 300)
    return () => clearTimeout(timer)
  }, [sending, voice.recording, voice.transcribing, tts.speak])

  const toggleHandsFree = () => {
    if (handsFreeRef.current) {
      handsFreeRef.current = false
      setHandsFree(false)
      // 退出即停：正在录的半句不发送（退出是「别听了」，不是「把半句发出去」）；
      // 正在播回复也一起停掉，否则退出后还在念。
      if (voice.recording) void voice.cancel()
      tts.stop()
      return
    }
    handsFreeRef.current = true
    setHandsFree(true)
    setVoiceError('')
    voice.start()
  }

  return { voiceError, voice, handsFree, toggleHandsFree, tts }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
