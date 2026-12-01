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
import {
  Animated,
  Pressable,
  StyleSheet,
  Text,
  View,
  type TextStyle,
  type ViewStyle,
} from 'react-native'
import {
  AudioModule,
  RecordingPresets,
  setAudioModeAsync,
  useAudioRecorder,
} from '@/platform/audio'
import { tokens } from '../theme/active-tokens'
import { useI18n } from '../i18n'
import { formatShortDuration } from '@ihui/shared/utils'
import {
  VOICE_INPUT_BTN_MIN_HEIGHT_PX,
  VOICE_INPUT_RECORD_ROW_GAP_PX,
} from '@ihui/shared/ui/voice-input-spec'
import { voiceSttFromReactNative } from '@ihui/api-client'
import { getToken } from '../lib/token'
import type { VoiceInputMinimalProps } from '@ihui/types'

import {
  ELEVATION_STEPS,
  rnRadiusFor,
  rnSpacing,
  rnType,
  rnControlHeight,
  FONT_WEIGHTS,
} from '@ihui/design-tokens'
import { Tappable } from '@ihui/ui-native'

export interface VoiceInputProps extends VoiceInputMinimalProps {
  /** ai-service URL(默认 http://localhost:8803) */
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
  aiServiceUrl = 'http://localhost:8803',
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
  const recorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY!)

  // 2026-11-30 真机:原实现挂载即 requestRecordingPermissionsAsync,进 AI 助手页
  // 还没碰麦克风就弹系统授权框,把整页盖住。改为首次按住时才申请:
  // 权限与 audio mode 都放到 handleLongPress 里,静默页面不再触发系统弹窗。
  const ensurePermission = useCallback(async (): Promise<boolean> => {
    if (permissionRef.current) return true
    try {
      const status = await AudioModule.requestRecordingPermissionsAsync()
      permissionRef.current = status.granted
      if (status.granted) {
        await setAudioModeAsync({ playsInSilentMode: true, allowsRecording: true })
      }
    } catch {
      permissionRef.current = false
    }
    return permissionRef.current
  }, [])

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
      const text = await voiceSttFromReactNative(uri, {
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
    void (async () => {
      // 首次按住才申请权限;拒绝则静默返回,不再伪造一段空转写。
      if (!(await ensurePermission())) return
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
  }, [disabled, ensurePermission, recorder, onComplete])

  const handlePressOut = useCallback(() => {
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
      <Pressable
        onLongPress={handleLongPress}
        onPressOut={handlePressOut}
        delayLongPress={300}
        disabled={disabled || transcribing}
        style={[
          styles.voiceBtn,
          recording ? styles.voiceBtnRecording : null,
          transcribing ? styles.voiceBtnTranscribing : null,
          disabled || transcribing ? styles.voiceBtnDisabled : null,
        ]}
        accessibilityLabel={t('chat.voice')}
        accessibilityRole="button"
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
      </Pressable>

      {/* 清除按钮(有结果时显示,对齐原版 clearIcon) */}
      {lastResult !== '' ? (
        <Tappable
          style={styles.clearBtn}
          onPress={handleClear}
          hitSlop={6}
          accessibilityRole="button"
          accessibilityLabel={t('voice.clearResult')}
        >
          <Text style={styles.clearIcon} allowFontScaling={false}>
            {'×'}
          </Text>
        </Tappable>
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
  mask: {
    ...StyleSheet.absoluteFill,
    zIndex: 5,
  } as ViewStyle,
  imageToggleBtn: {
    width: 32,
    height: 32,
    // 角色档 control(图标按钮)→ sm(4)
    borderRadius: rnRadiusFor.control,
    borderWidth: 1,
    borderColor: tokens.border.light,
    backgroundColor: tokens.surface.card,
    alignItems: 'center',
    justifyContent: 'center',
  } as ViewStyle,
  imageToggleIcon: {
    fontSize: rnType.subtitle.size,
    lineHeight: rnType.strong.lineHeight,
    color: tokens.text.secondary,
  } as TextStyle,
  voiceBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    // 角色档 control(按住说话 = 按钮)→ sm(4)
    borderRadius: rnRadiusFor.control,
    // 最小高唯一源在 @ihui/shared/ui/voice-input-spec(与小程序端同档,两端同挂 40)。
    // 横向 `rnSpacing.md`=12 与纵向 `rnSpacing.sm`=8 **保留本端写法**:它们是"同元素两端不同值"
    // (小程序 16 / 12),本轮不硬统一 —— 值集合口径下取同值会拆掉另一端某值的唯一来源,
    // 当场多出一条"仅一端档"假分叉。待判据升级到"元素×键→值"后收口。
    paddingHorizontal: rnSpacing.md,
    paddingVertical: rnSpacing.sm,
    minHeight: VOICE_INPUT_BTN_MIN_HEIGHT_PX,
    backgroundColor: tokens.surface.muted,
  } as ViewStyle,
  voiceBtnRecording: {
    backgroundColor: tokens.danger.light,
  } as ViewStyle,
  voiceBtnTranscribing: {
    backgroundColor: tokens.surface.muted,
  } as ViewStyle,
  voiceBtnDisabled: {
    opacity: 0.4,
  } as ViewStyle,
  waveRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: rnSpacing['2xs'],
  } as ViewStyle,
  bar: {
    // 与小程序 w-1(4)同值;角色档 tiny(波形条 = 极小元素)对 4px 仍按非胶囊处理
    width: 4,
    borderRadius: rnRadiusFor.tiny,
    backgroundColor: tokens.danger.DEFAULT,
  } as ViewStyle,
  recordingText: {
    // 录音行内间距唯一源在 @ihui/shared/ui/voice-input-spec(与小程序端同档)
    marginLeft: VOICE_INPUT_RECORD_ROW_GAP_PX,
    // 与小程序 text-sm(14)同档
    fontSize: rnType.body.size,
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
  clearBtn: {
    width: 24,
    height: rnControlHeight.mini,
    // 24×24 正方盒 + 半径 = 半边 ⇒ 几何真圆(§4:靠量出来的形状,不靠标记)。
    // 旧写法取的是档值并挂了一句已废除的圆角豁免注释(写标记本身由守门 77 B8 判红);
    // 换成同一作用域内的 size / 2 表达式后,守门 150 的 C6 按盒形直接判它出角色档射程,无需任何自述。
    borderRadius: 24 / 2,
    backgroundColor: tokens.surface.muted,
    alignItems: 'center',
    justifyContent: 'center',
  } as ViewStyle,
  clearIcon: {
    fontSize: rnType.title.size,
    lineHeight: rnType.bodySm.lineHeight,
    color: tokens.text.secondary,
    fontWeight: FONT_WEIGHTS.semibold,
  } as TextStyle,
  imagePopup: {
    position: 'absolute',
    bottom: '110%',
    left: 0,
    flexDirection: 'row',
    gap: rnSpacing.xs,
    padding: rnSpacing.sm,
    // 角色档 popover(贴锚点的轻量浮层,不是弹窗体也不是卡片)→ md(6)
    borderRadius: rnRadiusFor.popover,
    borderWidth: 1,
    borderColor: tokens.border.light,
    backgroundColor: tokens.surface.card,
    zIndex: 10,
    // 投影:语音输入浮条 → 档位 md(原 4/.12/8 + elevation 4)
    ...ELEVATION_STEPS.md,
  } as ViewStyle,
  popupItem: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: rnSpacing['sm-loose'],
    paddingVertical: rnSpacing['xs-loose'],
  } as ViewStyle,
  popupEmoji: {
    fontSize: rnType.heading.size,
    lineHeight: rnType.title.lineHeight,
  } as TextStyle,
  popupLabel: {
    fontSize: rnType.caption.size,
    color: tokens.text.secondary,
    marginTop: rnSpacing['2xs'],
  } as TextStyle,
})

export default VoiceInput
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
