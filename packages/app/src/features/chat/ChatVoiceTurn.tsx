// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 实时语音回合共享层（块 6，契约见同目录 CONTRACTS.md）。
 *
 * 零平台 API：不申请麦克风权限、不调录音 / 播报 / 音频模块、不做手势识别。
 * 录音、播报、取消、重试、关闭全部经 props 回传；本文件只按 phase 决定
 * 波形、计时、转写区与按钮禁用态的显隐。
 *
 * phase 显隐口径：
 * - listening：显示波形与计时（elapsedMs）；
 * - processing：按住入口禁用并显示"思考中"，转写区保留；
 * - speaking：按住入口禁用，转写区保留；
 * - error：显示 errorMessage 与重试入口；
 * - idle：波浪 / 计时 / 转写区都不出现。
 */
import { useMemo, useState } from 'react'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import {
  ICON_SIZES,
  FONT_WEIGHTS,
  rnRadius,
  rnSpacing,
  rnType,
  rnControlHeight,
  rnRadiusFor,
} from '@ihui/design-tokens'
import type { TFunction } from '@ihui/types'

import { getTokens, type AppThemeTokens } from '../../theme/tokens'

import {
  buttonAppearance,
  AppModal,
  DIALOG_HEIGHT_RATIOS,
  Button,
  Tappable,
  useDialogMaxHeightStyle,
} from '@ihui/ui-native'
import { X as CloseIcon } from 'lucide-react-native'
export type ChatVoicePhase = 'idle' | 'listening' | 'processing' | 'speaking' | 'error'

export interface ChatVoiceTurnProps {
  t: TFunction
  colorScheme?: 'light' | 'dark'
  phase: ChatVoicePhase
  /** 录音时长(ms)，仅展示 */
  elapsedMs?: number
  /** 0..1 音量，仅展示 */
  level?: number
  /** 识别文本；不传不渲染 */
  transcript?: string
  errorMessage?: string
  disabled?: boolean

  onPressIn: () => void
  onPressOut: () => void
  onCancel?: () => void
  onRetry?: () => void
  onClose?: () => void
}

/** 毫秒 → m:ss；纯算术，不读平台时间。 */
function formatElapsed(elapsedMs: number): string {
  const totalSeconds = Math.max(0, Math.floor(elapsedMs / 1000))
  const minutes = Math.floor(totalSeconds / 60)
  const seconds = totalSeconds % 60
  return `${minutes}:${String(seconds).padStart(2, '0')}`
}

/** 波形条系数（固定形状，只随 level 缩放，不做动画）。 */
const WAVE_FACTORS: readonly number[] = [0.35, 0.6, 1, 0.55, 0.85]

function waveHeights(level: number | undefined): number[] {
  const clamped = Math.max(0, Math.min(1, level ?? 0))
  return WAVE_FACTORS.map((factor) => Math.round(4 + factor * clamped * 20))
}

export function ChatVoiceTurn({
  t,
  colorScheme = 'light',
  phase,
  elapsedMs,
  level,
  transcript,
  errorMessage,
  disabled = false,
  onPressIn,
  onPressOut,
  onCancel,
  onRetry,
  onClose,
}: ChatVoiceTurnProps) {
  const tokens = useMemo(() => getTokens(colorScheme), [colorScheme])
  const styles = useMemo(() => createStyles(tokens), [tokens])
  const [pressed, setPressed] = useState(false)

  const busy = phase === 'processing' || phase === 'speaking'
  /** 按下态整块翻面(底→品牌实底、字→品牌前景):只翻底不翻字时,亮色主题下
   *  `text.primary`(#0A0A0A) 压在 `surface.dark`(#262626) 上只有 1.31 对比度。 */
  const pressedOn = pressed && !busy && !disabled
  const showWave = phase === 'listening'
  const showTimer = phase === 'listening' && typeof elapsedMs === 'number'
  const showTranscript = typeof transcript === 'string' && transcript !== '' && phase !== 'idle'
  const statusText =
    phase === 'processing'
      ? t('chat.thinking')
      : phase === 'error'
        ? (errorMessage ?? t('common.error'))
        : phase === 'speaking'
          ? t('chat.voice')
          : null

  return (
    <View style={styles.root}>
      {showWave ? (
        <View style={styles.waveRow}>
          {waveHeights(level).map((height, index) => (
            <View key={index} style={[styles.waveBar, { height }]} />
          ))}
        </View>
      ) : null}

      {showTimer ? <Text style={styles.timer}>{formatElapsed(elapsedMs ?? 0)}</Text> : null}

      {statusText ? <Text style={styles.status}>{statusText}</Text> : null}

      {showTranscript ? (
        <Text style={styles.transcript} numberOfLines={4}>
          {transcript}
        </Text>
      ) : null}

      {/* pressable-exempt: 按住说话:onPressIn 里自持 setPressed 画自己的按压态 */}
      <Pressable
        onPressIn={() => {
          setPressed(true)
          onPressIn()
        }}
        onPressOut={() => {
          setPressed(false)
          onPressOut()
        }}
        disabled={disabled || busy}
        accessibilityRole="button"
        accessibilityState={{ disabled: disabled || busy }}
      >
        <View
          style={[
            styles.talkButton,
            pressedOn ? styles.talkButtonPressed : null,
            disabled || busy ? styles.talkButtonDisabled : null,
          ]}
        >
          <Text style={[styles.talkGlyph, pressedOn ? styles.talkTextPressed : null]}>{'◉'}</Text>
          <Text style={[styles.talkText, pressedOn ? styles.talkTextPressed : null]}>
            {phase === 'processing' ? t('chat.thinking') : t('voice.holdToTalk')}
          </Text>
        </View>
      </Pressable>

      <View style={styles.actions}>
        {onCancel && phase === 'listening' ? (
          <Button style={styles.actionButton} onPress={onCancel}>
            <Text style={styles.actionText}>{t('common.cancel')}</Text>
          </Button>
        ) : null}

        {onRetry && phase === 'error' ? (
          <Button style={styles.actionButton} onPress={onRetry}>
            <Text style={styles.actionText}>{t('common.retry')}</Text>
          </Button>
        ) : null}

        {onClose ? (
          <Button style={styles.actionButton} onPress={onClose}>
            <Text style={styles.actionText}>{t('common.close')}</Text>
          </Button>
        ) : null}
      </View>
    </View>
  )
}

export interface ChatVoicePanelProps {
  t: TFunction
  colorScheme?: 'light' | 'dark'
  open: boolean
  /** 仅展示的选项文案，选择回传 key */
  tones?: readonly { key: string; label: string }[]
  activeTone?: string
  onToneChange?: (key: string) => void
  onConfirm: () => void
  onClose: () => void
}

export function ChatVoicePanel({
  t,
  colorScheme = 'light',
  open,
  tones = [],
  activeTone,
  onToneChange,
  onConfirm,
  onClose,
}: ChatVoicePanelProps) {
  const tokens = useMemo(() => getTokens(colorScheme), [colorScheme])
  const styles = useMemo(() => createStyles(tokens), [tokens])
  // 面板限高走统一比例档,不在 StyleSheet 里写裸百分比
  const panelMaxStyle = useDialogMaxHeightStyle(DIALOG_HEIGHT_RATIOS.standard)

  if (!open) return null

  return (
    <AppModal visible variant="fade" onRequestClose={onClose}>
      <Pressable
        accessibilityRole="button"
        style={styles.overlay}
        onPress={onClose}
        accessibilityViewIsModal
        onAccessibilityEscape={onClose}
      >
        <Pressable
          accessibilityRole="button"
          style={[styles.panel, panelMaxStyle]}
          onPress={(event) => event.stopPropagation()}
        >
          <View style={styles.panelHeader}>
            <Text style={styles.panelTitle}>{t('chat.menuToVoice')}</Text>
            <Tappable
              style={styles.closeButton}
              hitSlop={8}
              onPress={onClose}
              accessibilityRole="button"
              accessibilityLabel={t('common.close')}
            >
              <CloseIcon size={ICON_SIZES.md} color={tokens.text.medium} />
            </Tappable>
          </View>

          <View style={styles.tones}>
            {tones.map((tone) => {
              const active = tone.key === activeTone
              return (
                <Tappable
                  key={tone.key}
                  style={[styles.toneButton, active ? styles.toneButtonActive : null]}
                  onPress={onToneChange ? () => onToneChange(tone.key) : undefined}
                  accessibilityRole="button"
                  accessibilityState={{ selected: active }}
                >
                  <Text style={[styles.toneText, active ? styles.toneButtonActiveText : null]}>
                    {tone.label}
                  </Text>
                </Tappable>
              )
            })}
          </View>

          <Button style={styles.confirmButton} onPress={onConfirm}>
            <Text style={styles.confirmText}>{t('common.confirm')}</Text>
          </Button>

          <Tappable style={styles.cancelButton} onPress={onClose} accessibilityRole="button">
            <Text style={styles.actionText}>{t('common.cancel')}</Text>
          </Tappable>
        </Pressable>
      </Pressable>
    </AppModal>
  )
}

function createStyles(tokens: AppThemeTokens) {
  return StyleSheet.create({
    root: {
      gap: rnSpacing.md,
      padding: rnSpacing.md,
      borderRadius: rnRadiusFor.panel,
      backgroundColor: tokens.surface.card,
    },
    waveRow: {
      flexDirection: 'row',
      alignItems: 'flex-end',
      justifyContent: 'center',
      gap: rnSpacing.xs,
      height: 28,
    },
    waveBar: {
      width: 4,
      borderRadius: rnRadius.md,
      backgroundColor: tokens.brandAccent.deep,
    },
    timer: {
      textAlign: 'center',
      fontSize: rnType.bodySm.size,
      lineHeight: rnType.bodySm.lineHeight,
      color: tokens.text.secondary,
    },
    status: {
      textAlign: 'center',
      fontSize: rnType.bodySm.size,
      color: tokens.text.secondary,
    },
    transcript: {
      fontSize: rnType.body.size,
      color: tokens.text.primary,
    },
    talkButton: {
      ...buttonAppearance(tokens, 'tertiary', 'touch'),
      gap: rnSpacing.sm,
    },
    /**
     * 按下态底取品牌实底(亮 #000 / 暗 #FFF),不再用 `surface.dark`:
     * 后者在亮色主题下是 #262626,与常态 muted 底的差别用户看不出来,却把压在上面的
     * `text.primary` 从 18.16 打到 1.31(近黑压近黑)。换品牌实底后配套 `talkTextPressed` 翻字。
     */
    talkButtonPressed: {
      backgroundColor: tokens.brand.cta,
      // 按下态的配套前景色(兄弟键 talkTextPressed 逐字同值):写进同一块是为了让 R3 能看见配对
      color: tokens.brand.ctaForeground,
    },
    /** 与 talkButtonPressed 配套的字色:两处文字共用一档,避免只翻一处留下半黑半白。 */
    talkTextPressed: {
      color: tokens.brand.ctaForeground,
    },
    talkButtonDisabled: {
      opacity: 0.6,
    },
    talkGlyph: {
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      color: tokens.text.primary,
    },
    talkText: {
      fontSize: rnType.body.size,
      color: tokens.text.primary,
    },
    actions: {
      flexDirection: 'row',
      justifyContent: 'center',
      gap: rnSpacing.sm,
    },
    actionButton: {
      paddingHorizontal: rnSpacing.md,
      paddingVertical: rnSpacing.xs,
      borderRadius: rnRadiusFor.control,
      backgroundColor: tokens.surface.muted,
    },
    actionText: {
      fontSize: rnType.bodySm.size,
      lineHeight: rnType.bodySm.lineHeight,
      color: tokens.text.secondary,
    },
    overlay: {
      flex: 1,
      backgroundColor: tokens.overlay.modal,
      alignItems: 'center',
      justifyContent: 'center',
    },
    panel: {
      width: '88%',
      padding: rnSpacing.lg,
      borderRadius: rnRadiusFor.panel,
      backgroundColor: tokens.surface.card,
      gap: rnSpacing.md,
    },
    panelHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    panelTitle: {
      fontSize: rnType.title.size,
      lineHeight: rnType.title.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tokens.text.primary,
    },
    closeButton: {
      width: rnControlHeight.compact,
      height: rnControlHeight.compact,
      alignItems: 'center',
      justifyContent: 'center',
    },
    tones: {
      gap: rnSpacing.sm,
    },
    toneButton: {
      alignItems: 'center',
      paddingVertical: rnSpacing.md,
      borderRadius: rnRadiusFor.control,
      backgroundColor: tokens.surface.muted,
    },
    toneButtonActive: {
      backgroundColor: tokens.brand.cta,
    },
    toneText: {
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      color: tokens.text.primary,
    },
    toneButtonActiveText: {
      color: tokens.brand.ctaForeground,
    },
    confirmButton: {
      alignItems: 'center',
      paddingVertical: rnSpacing.md,
      borderRadius: rnRadiusFor.control,
      backgroundColor: tokens.brand.cta,
    },
    confirmText: {
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tokens.brand.ctaForeground,
    },
    cancelButton: {
      alignItems: 'center',
      paddingVertical: rnSpacing.sm,
    },
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
