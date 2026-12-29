// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/** 语音输入组件(mobile-rn)— expo-audio 真实录音 + ai-service faster-whisper 转文字。
 *
 * 2026-07-28 修复 bug:原实现只返回音频 URI,没调用 STT 转文字。
 * 现在改为:录音停止 → 上传到 ai-service /api/voice/stt → 返回转写文字。
 *
 * 对齐历史 Uniapp VoiceInput/index.vue 补全(不破坏现有录音/STT):
 * - 清除按钮(清除最近一次语音结果:onChange?.('') 回传)
 *
 * 2026-11-04 门 285 审计返工:图片弹出层(onImageSelected/showImagePicker)全站 0 调用方,
 * 属死腿;按「死腿不得挂平台档」删声明与整段 UI,不再保留平台分叉。
 * - 50 线语音动画 → 简化 12 条波形条(单 Animated 循环 + 相位错峰)
 *
 * 共享类型 VoiceInputMinimalProps 已下沉到 @ihui/types,
 * 本地 Props extends Minimal 并追加 aiServiceUrl/language + 清除扩展。
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Animated, StyleSheet, Text, View, type TextStyle, type ViewStyle } from 'react-native'
import {
  AudioModule,
  RecordingPresets,
  setAudioModeAsync,
  useAudioRecorder,
} from '@/platform/audio'
import { tokens } from '../theme/active-tokens'
import { useI18n } from '../i18n'
import { formatShortDuration } from '@ihui/shared/utils'
import { VOICE_INPUT_RECORD_ROW_GAP_PX } from '@ihui/shared/ui/voice-input-spec'
import { VOICE_STT_BASE_URL, voiceSttFromFileUri } from '../lib/voice-stt'
import { getToken } from '../lib/token'
import type { VoiceInputMinimalProps } from '@ihui/types'

import { ICON_SIZES, rnRadiusFor, rnSpacing, rnType } from '@ihui/design-tokens'
import { Button } from '@ihui/ui-native'
import { X as CloseIcon } from 'lucide-react-native'

interface VoiceInputProps extends VoiceInputMinimalProps {
  /** STT 基址(缺省 VOICE_STT_BASE_URL = API_BASE_URL 同源反代;旧值 localhost:8803 已废) */
  aiServiceUrl?: string
  /** 语言提示(默认 zh) */
  language?: string
}

const RECORD_MAX_SECONDS = 60
const WAVE_BAR_COUNT = 12
const WAVE_MIN = 6
const WAVE_MAX = 28
const WAVE_SAMPLES = [0, 0.25, 0.5, 0.75, 1]

export function VoiceInput({
  onComplete,
  onChange,
  disabled = false,
  placeholder,
  aiServiceUrl = VOICE_STT_BASE_URL,
  language = 'zh',
}: VoiceInputProps) {
  const { t } = useI18n()
  const [recording, setRecording] = useState(false)
  const [transcribing, setTranscribing] = useState(false)
  const [duration, setDuration] = useState(0)
  const [lastResult, setLastResult] = useState('')
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null)
  const waveAnim = useRef(new Animated.Value(0)).current
  const recordingRef = useRef(false)
  const permissionRef = useRef(false)
  // 长按异步续体的代次:等授权/等 prepare 期间用户松开会推进代次,续体据此放弃开始
  const startEpochRef = useRef(0)
  const recorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY!)

  // 2026-12-16:原「挂载预请求麦克风权限」effect 已删 —— 打开分享页即弹系统授权窗。
  // 改为长按手势里按需请求(与 useVoiceRecorder/useChatInput 的懒补办同构)。

  // 卸载时停止录音
  useEffect(
    () => () => {
      if (recordingRef.current) {
        recordingRef.current = false
        void recorder.stop().catch(() => {})
      }
    },
    [recorder],
  )

  const finalize = useCallback(async () => {
    if (!recordingRef.current) return
    recordingRef.current = false
    setRecording(false)
    if (timerRef.current) {
      clearInterval(timerRef.current)
      timerRef.current = null
    }
    let uri = ''
    try {
      await recorder.stop()
      uri = recorder.uri ?? ''
    } catch {
      uri = ''
    }

    // 录音 URI → ai-service STT 转文字(2026-07-28 修复:原实现直接返回 URI)
    if (!uri) {
      setLastResult('')
      onChange?.('')
      onComplete?.('')
      return
    }

    setTranscribing(true)
    try {
      const text = await voiceSttFromFileUri(uri, {
        language,
        aiServiceUrl,
        token: getToken() ?? undefined,
      })
      setLastResult(text)
      onChange?.(text)
      onComplete?.(text)
    } catch {
      setLastResult('')
      onChange?.('')
      onComplete?.('')
    } finally {
      setTranscribing(false)
    }
  }, [onChange, onComplete, recorder, language, aiServiceUrl])

  // 计时器 + 波形动画
  useEffect(() => {
    if (!recording) return
    timerRef.current = setInterval(() => setDuration((d) => d + 1), 1000)
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(waveAnim, { toValue: 1, duration: 600, useNativeDriver: false }),
        Animated.timing(waveAnim, { toValue: 0, duration: 600, useNativeDriver: false }),
      ]),
    )
    loop.start()
    return () => {
      if (timerRef.current) {
        clearInterval(timerRef.current)
        timerRef.current = null
      }
      loop.stop()
    }
  }, [recording, waveAnim])

  // 达到上限自动结束
  useEffect(() => {
    if (recording && duration >= RECORD_MAX_SECONDS) void finalize()
  }, [recording, duration, finalize])

  const handleLongPress = useCallback(() => {
    if (disabled || recordingRef.current) return
    const epoch = ++startEpochRef.current
    void (async () => {
      // 授权懒补办:只在长按手势上请求(浏览器要求授权窗挂在手势上)
      if (!permissionRef.current) {
        try {
          const status = await AudioModule.requestRecordingPermissionsAsync()
          permissionRef.current = status.granted
          if (status.granted) {
            try {
              await setAudioModeAsync({ playsInSilentMode: true, allowsRecording: true })
            } catch {
              /* 音频模式配置失败不拦录音,prepareToRecordAsync 自己会报 */
            }
          }
        } catch {
          permissionRef.current = false
        }
      }
      // 授权等待期间用户已松开 ⇒ 不要凭空进入录音态
      if (epoch !== startEpochRef.current) return
      if (!permissionRef.current) {
        onComplete?.('')
        return
      }
      if (recordingRef.current) return
      recordingRef.current = true
      setRecording(true)
      setDuration(0)
      try {
        await recorder.prepareToRecordAsync()
        if (!recordingRef.current) {
          // 用户在 prepare 期间松开 → 直接停止
          try {
            await recorder.stop()
          } catch {
            /* ignore */
          }
          return
        }
        recorder.record()
      } catch {
        if (recordingRef.current) {
          recordingRef.current = false
          setRecording(false)
          onComplete?.('')
        }
      }
    })()
  }, [disabled, recorder, onComplete])

  const handlePressOut = useCallback(() => {
    // 推进代次:让仍在等授权/prepare 的长按续体放弃开始
    startEpochRef.current += 1
    if (!recordingRef.current) return
    void finalize()
  }, [finalize])

  // 清除最近一次语音结果(对齐 Uniapp clearSearch)
  const handleClear = useCallback(() => {
    setLastResult('')
    onChange?.('')
  }, [onChange])

  // 12 条波形(单 Animated 循环 + 相位错峰,替代原版 50 线)
  const bars = useMemo(
    () =>
      Array.from({ length: WAVE_BAR_COUNT }, (_, i) => {
        const phase = (i / WAVE_BAR_COUNT) * Math.PI * 2
        const heights = WAVE_SAMPLES.map(
          (s) => WAVE_MIN + ((1 + Math.sin(s * Math.PI * 2 + phase)) / 2) * (WAVE_MAX - WAVE_MIN),
        )
        return waveAnim.interpolate({ inputRange: WAVE_SAMPLES, outputRange: heights })
      }),
    [waveAnim],
  )

  return (
    <View style={styles.container}>
      {/* 语音按钮:长按录音,松开转写 */}
      <Button
        variant={recording ? 'destructive-soft' : 'tertiary'}
        size="default"
        onLongPress={handleLongPress}
        onPressOut={handlePressOut}
        delayLongPress={300}
        disabled={disabled || transcribing}
        accessibilityLabel={t('chat.voice')}
      >
        {recording ? (
          <View style={styles.waveRow}>
            {bars.map((h, i) => (
              <Animated.View key={i} style={[styles.bar, { height: h }]} />
            ))}
            <Text style={styles.recordingText}>
              {formatShortDuration(duration)}
              {t('voice.releaseEnd')}
            </Text>
          </View>
        ) : transcribing ? (
          <Text style={styles.transcribingText}>{t('voice.transcribing')}</Text>
        ) : (
          <Text style={styles.idleText}>{placeholder ?? t('voice.holdToTalk')}</Text>
        )}
      </Button>

      {/* 清除按钮(有结果时显示,对齐原版 clearIcon) */}
      {lastResult !== '' ? (
        <Button
          variant="tertiary"
          size="icon-xs"

          onPress={handleClear}
          hitSlop={6}

          accessibilityLabel={t('voice.clearResult')}
        >
          <CloseIcon size={ICON_SIZES.sm} color={tokens.text.secondary} />
        </Button>
      ) : null}
    </View>
  )
}

const styles = StyleSheet.create({
  container: {
    position: 'relative',
    flexDirection: 'row',
    alignItems: 'center',
    gap: rnSpacing.sm,
  } as ViewStyle,
  waveRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: rnSpacing['2xs'],
  } as ViewStyle,
  bar: {
    // 与小程序 w-1(4)同值;角色档 tiny(波形条 = 极小元素)对 4px 仍按非胶囊处理
    width: rnSpacing.xs,
    borderRadius: rnRadiusFor.tiny,
    backgroundColor: tokens.danger.DEFAULT,
  } as ViewStyle,
  recordingText: {
    // 录音行内间距唯一源在 @ihui/shared/ui/voice-input-spec(与小程序端同档)
    marginLeft: VOICE_INPUT_RECORD_ROW_GAP_PX,
    // 与小程序 text-sm(14)同档
    fontSize: rnType.body.size,
    lineHeight: rnType.body.lineHeight,
    color: tokens.danger.deepText,
  } as TextStyle,
  transcribingText: {
    fontSize: rnType.body.size,
    color: tokens.text.secondary,
  } as TextStyle,
  idleText: {
    fontSize: rnType.body.size,
    color: tokens.text.secondary,
  } as TextStyle,
})

export default VoiceInput
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
