// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// i18n-content-exempt-file: 朗读失败提示由调用方按本端语言传入，本文件不内置展示文案

/**
 * 总管回复朗读（2026-12-09，小程序端）。
 *
 * 为什么走服务端：微信小程序没有系统语音合成的 JS 接口（`wx` 不提供 speak），
 * 端内能拿到的只有播放器。ai-service 已有免费的 edge-tts（零 key 零成本），
 * 于是链路固定为「POST /api/voice/tts 拿 mp3 字节 → 写进用户目录 → InnerAudioContext 播」。
 *
 * 与 STT 同一条域名口径：`AI_SERVICE_BASE_URL`（`TARO_APP_AI_SERVICE_BASE`，真机必须配）。
 * 请求必须带 Bearer：该端点在 ai-service 侧要登录（与 `/voice/stt` 的匿名策略不同）。
 */
import { toFriendlyOr } from '@ihui/shared/utils'
import { useCallback, useEffect, useRef, useState } from 'react'
import Taro from '@tarojs/taro'

import { AI_SERVICE_BASE_URL } from './api-config'
import { getToken } from './auth'

/** 与 ai-service 的 VOICE_WHITELIST 对齐的默认音色（晓晓，女声，中文）。 */
const DEFAULT_VOICE = 'zh-CN-XiaoxiaoNeural'
/** 服务端 MAX_TEXT_CHARS=2000；端内先截断，别让整段超长回复换回 400。 */
const MAX_SPEAK_CHARS = 2000
/** 临时 mp3 只留最近 3 个，避免把用户目录塞满。 */
const MAX_TEMP_FILES = 3

interface TtsPlaybackOptions {
  /** 正常播完（连续对话据此接回麦克风） */
  onEnded?: () => void
  /** 合成/播放失败（连续对话据此直接续听，不把整轮卡死） */
  onError?: (message: string) => void
}

export interface TtsSpeakOptions {
  /** edge-tts 白名单音色，缺省沿用 DEFAULT_VOICE */
  voice?: string
  /** edge-tts 语速，例如 +0% / +30% / -20% */
  rate?: string
}

interface TtsPlayback {
  /** 正在朗读的消息 id；null = 没在朗读 */
  speakingId: string | null
  speak: (messageId: string, text: string, speakOptions?: TtsSpeakOptions) => Promise<void>
  stop: () => void
}

export function useTtsPlayback(options: TtsPlaybackOptions = {}): TtsPlayback {
  const [speakingId, setSpeakingId] = useState<string | null>(null)
  const audioRef = useRef<Taro.InnerAudioContext | null>(null)
  /** 请求序号：快速点两条回复时，旧请求晚到的音频绝不能盖掉新的。 */
  const seqRef = useRef(0)
  const tempFilesRef = useRef<string[]>([])
  const optionsRef = useRef(options)
  optionsRef.current = options

  const stop = useCallback(() => {
    seqRef.current += 1
    setSpeakingId(null)
    const audio = audioRef.current
    if (audio) {
      try {
        audio.stop()
      } catch {
        // 播放器已销毁/未初始化时不值得报错
      }
    }
  }, [])

  const speak = useCallback(async (messageId: string, text: string, speakOptions?: TtsSpeakOptions) => {
    const trimmed = String(text ?? '').trim()
    if (!trimmed) return
    const token = getToken()
    if (!token) {
      optionsRef.current.onError?.('还没登录，朗读用不了')
      return
    }
    const mine = ++seqRef.current
    setSpeakingId(messageId)
    try {
      const res = await Taro.request<ArrayBuffer>({
        url: `${AI_SERVICE_BASE_URL}/api/voice/tts`,
        method: 'POST',
        data: {
          text: trimmed.slice(0, MAX_SPEAK_CHARS),
          voice: speakOptions?.voice || DEFAULT_VOICE,
          rate: speakOptions?.rate || '+0%',
        },
        header: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        responseType: 'arraybuffer',
        timeout: 30000,
      })
      if (mine !== seqRef.current) return
      if (res.statusCode !== 200 || !(res.data instanceof ArrayBuffer)) {
        throw new Error(`朗读合成失败（HTTP ${res.statusCode}）`)
      }
      const fs = Taro.getFileSystemManager()
      const filePath = `${Taro.env.USER_DATA_PATH}/tts-${Date.now()}-${mine}.mp3`
      await new Promise<void>((resolve, reject) => {
        fs.writeFile({
          filePath,
          data: res.data,
          success: () => resolve(),
          fail: (err) => reject(new Error(String(err?.errMsg ?? '写入临时音频失败'))),
        })
      })
      if (mine !== seqRef.current) return

      const audio = audioRef.current ?? (audioRef.current = Taro.createInnerAudioContext())
      audio.offEnded()
      audio.offError()
      audio.src = filePath
      audio.onEnded(() => {
        if (mine !== seqRef.current) return
        setSpeakingId(null)
        optionsRef.current.onEnded?.()
      })
      audio.onError(() => {
        if (mine !== seqRef.current) return
        setSpeakingId(null)
        optionsRef.current.onError?.('朗读播放失败')
      })
      audio.play()

      tempFilesRef.current.push(filePath)
      while (tempFilesRef.current.length > MAX_TEMP_FILES) {
        const old = tempFilesRef.current.shift()
        if (old) {
          try {
            fs.unlink({ filePath: old })
          } catch {
            // 清理失败不影响播放
          }
        }
      }
    } catch (e) {
      if (mine !== seqRef.current) return
      setSpeakingId(null)
      optionsRef.current.onError?.(toFriendlyOr(e, '朗读失败'))
    }
  }, [])

  useEffect(
    () => () => {
      seqRef.current += 1
      const audio = audioRef.current
      if (audio) {
        try {
          audio.stop()
          audio.destroy()
        } catch {
          // 页面卸载时的清理失败不阻塞
        }
        audioRef.current = null
      }
    },
    [],
  )

  return { speakingId, speak, stop }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
