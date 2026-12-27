// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
/**
 * 总管 AI 输入卡（跨端唯一实现，2026-12-18）。
 *
 * 李总要求 Web 与 RN 真正共用一个组件，不允许 Web 一份 DOM/CSS、RN 再写一份原生视图。
 * 本组件用 React Native 原语写一份：
 * - RN 原生渲染（react-native）；
 * - Web 经 react-native-web 渲染（next.config.ts 已 alias react-native -> react-native-web）。
 *
 * 同一份源码负责：外壳/描边/圆角/聚焦辉光、顶部拖拽手柄、3 行文本区（最多 320px）、
 * 清除钮与字符计数、底部工具条（+ / 语音 / 模型槽 / 发送·停止）、
 * 按住说话录音态（实时波形 + 计时 + 转写中，单行无底排占位）、Web 端 Enter 发送（IME 组合态保护）。
 *
 * 两端宿主只做薄壳注入能力：
 * - RN `MasterInputSlot` 注入按住说话与 AddPanel；
 * - Web `web-master-composer` 注入附件上传/拖贴、实时语音弹层与总管发送。
 * 所有可见几何、文案、图标、交互状态都在这一个文件里，禁止在宿主里再画第二套输入卡。
 */
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import {
  Animated,
  Keyboard,
  PanResponder,
  Platform,
  Text,
  View,
  type StyleProp,
  type TextInput,
  type TextStyle,
  type ViewStyle,
} from 'react-native'
import { AudioLines, Brush, Plus, Repeat, Send, Square } from 'lucide-react-native'
import { ICON_SIZES, withAlpha, getRnTokens } from '@ihui/design-tokens'
import {
  isCompositionEndPress,
  noteCompositionEnd,
  noteCompositionStart,
  noteKeyDown,
  noteKeyUp,
  shouldSubmitOnEnter,
  INITIAL_COMPOSITION_LATCH,
  type CompositionLatch,
} from '@ihui/shared/chat/enter-submit'
import { MASTER_COMPOSER_SPEC } from '@ihui/shared/ui/master-composer-spec'
import { Button, Loading, Tappable, useSendPlaneMotion } from '@ihui/ui-native'
import { InputShellProvider, TextField } from './TextField'
import { VoiceWaveform, type VoiceWaveformLevel } from './VoiceWaveform'
import {
  MASTER_COMPOSER_DEFAULT_INPUT_HEIGHT as DEFAULT_INPUT_HEIGHT,
  masterComposerStyles as styles,
} from './master-composer-styles'

const SPEC = MASTER_COMPOSER_SPEC

interface MasterComposerProps {
  value: string
  onChangeText: (text: string) => void
  placeholder?: string
  colorScheme?: 'light' | 'dark'
  /** 不可输入（禁用发送与输入） */
  disabled?: boolean
  /** 流式回答中：发送钮切发送/停止簇（有草稿时显示发送，走队列跟进） */
  loading?: boolean
  sendBlocked?: boolean
  autoFocus?: boolean
  /** Web 桌面端沿用 focusOnMount：挂载后自动聚焦 */
  focusOnMount?: boolean
  onFocus?: () => void
  onBlur?: () => void
  /** 提交正文（已 trim）；返回 false 表示未发送，宿主保留草稿 */
  onSubmit: (text: string) => void | boolean | Promise<void | boolean>
  onStop?: () => void
  /** 流式态且草稿非空时显示发送钮（排队等本轮结束后发送，不打断当前回复）；返回 false 时保留草稿 */
  onQueueFollowUp?: () => void | boolean | Promise<void | boolean>
  sendLabel?: string
  stopLabel?: string
  clearLabel?: string
  charCountLabel?: (count: number) => string

  /** 左侧「+」；不传不渲染 */
  onPlusPress?: () => void
  plusActive?: boolean
  plusDisabled?: boolean
  plusLabel?: string

  /** 语音按钮：hold = 按住说话（RN 总管），tap = 点按触发（Web 实时语音） */
  voiceMode?: 'tap' | 'hold'
  onVoicePress?: () => void
  onVoiceStart?: () => void
  onVoiceEnd?: () => void
  voiceRecording?: boolean
  voiceTranscribing?: boolean
  voiceDuration?: number
  voiceLevel?: VoiceWaveformLevel
  voiceRecordingLabel?: string
  voiceTranscribingLabel?: string
  voiceActive?: boolean
  voiceDisabled?: boolean
  voiceAccessibilityLabel?: string
  /** 仅 tap / hold 按钮是否显示图标+文字（默认纯图标，对齐 Web 基准） */
  voiceIconOnly?: boolean
  voiceLabel?: string
  /** 是否渲染语音按钮（部分宿主仅需连续对话/文字输入时可关闭，默认渲染） */
  showVoice?: boolean
  /** 连续对话开关；不传不渲染。开启后按钮读法切为退出文案 */
  onVoiceHandsFreeToggle?: () => void
  voiceHandsFree?: boolean
  voiceHandsFreeLabel?: string
  voiceHandsFreeExitLabel?: string
  voiceHandsFreeDisabled?: boolean
  /** 仅连续对话按钮是否纯图标（默认 true，无障碍读法取开启/退出文案） */
  voiceHandsFreeIconOnly?: boolean

  /** 工具条模型位（总管页放共享 MasterTierPicker） */
  modelSlot?: ReactNode
  /** 卡片上方插槽（如 Web 附件条） */
  headerSlot?: ReactNode
  /** 卡片下方免责声明 */
  disclaimer?: string
  /** 卡片下方附加内容（如 Web 附加工具条） */
  footerSlot?: ReactNode
  testID?: string
  inputTestID?: string
  /** RN 宿主注册输入框给自动化注册表时使用（Web 不传） */
  inputRef?: React.RefObject<TextInput | null>
}

function formatDuration(seconds: number): string {
  const total = Math.max(0, Math.floor(seconds))
  const m = Math.floor(total / 60)
  const s = total % 60
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
}

export function MasterComposer({
  value,
  onChangeText,
  placeholder,
  colorScheme = 'light',
  disabled = false,
  loading = false,
  sendBlocked = false,
  autoFocus = false,
  focusOnMount = false,
  onFocus,
  onBlur,
  onSubmit,
  onStop,
  onQueueFollowUp,
  sendLabel = '发送',
  stopLabel = '停止',
  clearLabel = '清空输入',
  charCountLabel,
  onPlusPress,
  plusActive = false,
  plusDisabled = false,
  plusLabel,
  voiceMode = 'tap',
  onVoicePress,
  onVoiceStart,
  onVoiceEnd,
  voiceRecording = false,
  voiceTranscribing = false,
  voiceDuration = 0,
  voiceLevel,
  voiceRecordingLabel,
  voiceTranscribingLabel = '转写中…',
  voiceActive = false,
  voiceDisabled = false,
  voiceAccessibilityLabel,
  voiceIconOnly = true,
  voiceLabel,
  showVoice = true,
  onVoiceHandsFreeToggle,
  voiceHandsFree = false,
  voiceHandsFreeLabel,
  voiceHandsFreeExitLabel,
  voiceHandsFreeDisabled = false,
  voiceHandsFreeIconOnly = true,
  modelSlot,
  headerSlot,
  disclaimer,
  footerSlot,
  testID,
  inputTestID,
  inputRef: externalInputRef,
}: MasterComposerProps) {
  const tk = getRnTokens(colorScheme)
  const localInputRef = useRef<TextInput | null>(null)
  const inputRef = externalInputRef ?? localInputRef
  const [textFocused, setTextFocused] = useState(false)
  const [contentHeight, setContentHeight] = useState(DEFAULT_INPUT_HEIGHT)
  const [resizedHeight, setResizedHeight] = useState<number | null>(null)
  const maxInputHeight = SPEC.input.maxHeight
  const inputHeight = Math.min(
    Math.max(DEFAULT_INPUT_HEIGHT, resizedHeight ?? contentHeight),
    maxInputHeight,
  )

  useEffect(() => {
    if (value.length === 0) setContentHeight(DEFAULT_INPUT_HEIGHT)
  }, [value.length])

  useEffect(() => {
    if (!autoFocus && !focusOnMount) return
    const timer = setTimeout(() => {
      inputRef.current?.focus?.()
    }, 80)
    return () => clearTimeout(timer)
  }, [autoFocus, focusOnMount, inputRef])

  // 拖拽手柄：与 Web `role=separator` / RN 无障碍调节同源，上下拖改高，松手保留。
  const inputHeightRef = useRef(inputHeight)
  inputHeightRef.current = inputHeight
  const resizeStartHeightRef = useRef(DEFAULT_INPUT_HEIGHT)
  const clampHeight = useCallback(
    (height: number): number => {
      return Math.min(maxInputHeight, Math.max(DEFAULT_INPUT_HEIGHT, height))
    },
    [maxInputHeight],
  )
  const clampHeightRef = useRef(clampHeight)
  clampHeightRef.current = clampHeight
  const resizePanResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: (_evt, gesture) => Math.abs(gesture.dy) > 1,
      onPanResponderGrant: () => {
        resizeStartHeightRef.current = inputHeightRef.current
      },
      onPanResponderMove: (_evt, gesture) => {
        const next = clampHeightRef.current(resizeStartHeightRef.current - gesture.dy)
        setResizedHeight(next)
      },
      onPanResponderTerminationRequest: () => false,
    }),
  ).current

  const isSendBlocked = disabled || loading || sendBlocked
  const trimmed = value.trim()
  const canSend = trimmed.length > 0 && !isSendBlocked
  const sendPlaneMotion = useSendPlaneMotion(canSend)
  const hasDraft = trimmed.length > 0
  const voiceUiActive = voiceRecording || voiceTranscribing
  const sendLabelText = voiceAccessibilityLabel ?? voiceLabel ?? '语音输入'

  const submitNow = useCallback(
    (override?: string) => {
      const content = (override ?? value).trim()
      const blocked = disabled || loading || sendBlocked
      if (!content || blocked) return
      const result = onSubmit(content)
      if (result && typeof (result as Promise<unknown>).then === 'function') {
        void Promise.resolve(result).catch(() => {})
      }
    },
    [disabled, loading, onSubmit, sendBlocked, value],
  )

  const queueFollowUpNow = useCallback(() => {
    if (disabled || !hasDraft || !loading || sendBlocked || !onQueueFollowUp) return
    const result = onQueueFollowUp()
    if (result && typeof (result as Promise<unknown>).then === 'function') {
      void Promise.resolve(result).catch(() => {})
    }
  }, [disabled, hasDraft, loading, onQueueFollowUp, sendBlocked])

  // 流式态 Enter/键盘发送键 = 排队跟进(不占主操作位);空闲/禁用态 Enter 才走发送。
  const submitOrQueue = useCallback(() => {
    if (loading && hasDraft && onQueueFollowUp) {
      queueFollowUpNow()
      return
    }
    submitNow()
  }, [hasDraft, loading, onQueueFollowUp, queueFollowUpNow, submitNow])

  // Web 键盘：Enter 发送 / Shift+Enter 换行；IME 组合态复用共享 enter-submit 判据（四腿 + 收尾闩锁）。
  const valueRef = useRef(value)
  valueRef.current = value
  const submitRef = useRef(submitOrQueue)
  submitRef.current = submitOrQueue
  const latchRef = useRef<CompositionLatch>(INITIAL_COMPOSITION_LATCH)

  useEffect(() => {
    if (Platform.OS !== 'web') return
    const node = inputRef.current as unknown as HTMLElement | null
    if (!node || typeof node.addEventListener !== 'function') return
    const now = () => (typeof performance !== 'undefined' ? performance.now() : Date.now())
    const onCompositionStart = () => {
      latchRef.current = noteCompositionStart()
    }
    const onCompositionEnd = () => {
      latchRef.current = noteCompositionEnd(now())
    }
    const onKeyUp = () => {
      latchRef.current = noteKeyUp(latchRef.current)
    }
    const onKeyDown = (event: KeyboardEvent) => {
      const at = now()
      const latch = latchRef.current
      const justEnded = isCompositionEndPress(latch, at)
      const nativeComposing = event.isComposing === true || event.keyCode === 229
      const allowed = shouldSubmitOnEnter({
        key: event.key,
        shiftKey: event.shiftKey,
        defaultPrevented: event.defaultPrevented,
        localComposing: latch.active,
        nativeComposing,
        justEndedComposing: justEnded,
        imeKeyCode229: event.keyCode === 229,
        hasContent: valueRef.current.trim().length > 0,
      })
      latchRef.current = noteKeyDown(latch)
      if (!allowed) return
      event.preventDefault()
      submitRef.current()
    }
    node.addEventListener('compositionstart', onCompositionStart)
    node.addEventListener('compositionend', onCompositionEnd)
    node.addEventListener('keyup', onKeyUp)
    node.addEventListener('keydown', onKeyDown)
    return () => {
      node.removeEventListener('compositionstart', onCompositionStart)
      node.removeEventListener('compositionend', onCompositionEnd)
      node.removeEventListener('keyup', onKeyUp)
      node.removeEventListener('keydown', onKeyDown)
    }
  }, [inputRef])

  const inputStyle = useMemo<StyleProp<TextStyle>>(() => {
    const base: TextStyle = {
      paddingLeft: SPEC.input.padLeft,
      paddingRight: SPEC.input.padRight,
      paddingTop: SPEC.input.padTop,
      paddingBottom: SPEC.input.padBottom,
      fontSize: SPEC.input.fontSize,
      lineHeight: SPEC.input.lineHeight,
      includeFontPadding: false,
      color: tk.text.primary,
      backgroundColor: 'transparent',
    }
    if (Platform.OS === 'web') {
      return [
        base,
        {
          fontFamily: 'var(--font-sans)',
          resize: 'none',
          outlineStyle: 'none',
        } as unknown as TextStyle,
        { minHeight: inputHeight, maxHeight: maxInputHeight },
      ]
    }
    return [base, { height: inputHeight }]
  }, [inputHeight, maxInputHeight, tk.text.primary])

  const glowStyle = useMemo<ViewStyle | null>(() => {
    if (!textFocused) return null
    if (Platform.OS === 'web') {
      return {
        boxShadow: `0 0 8px ${tk.aiInputGlow.soft}, 0 0 22px -2px ${tk.aiInputGlow.strong}`,
      } as ViewStyle
    }
    return {
      boxShadow: [
        {
          offsetX: 0,
          offsetY: 0,
          blurRadius: 8,
          spreadDistance: 0,
          color: tk.aiInputGlow.soft,
        },
        {
          offsetX: 0,
          offsetY: 0,
          blurRadius: 22,
          spreadDistance: -2,
          color: tk.aiInputGlow.strong,
        },
      ],
    } as ViewStyle
  }, [textFocused, tk.aiInputGlow.soft, tk.aiInputGlow.strong])

  const rootStyle: StyleProp<ViewStyle> = [
    styles.shell,
    {
      borderWidth: SPEC.shell.borderWidth,
      borderColor: voiceUiActive ? tk.line.containerStrong : tk.line.container,
      backgroundColor: voiceUiActive ? tk.surface.muted : tk.surface.card,
    },
    voiceUiActive ? styles.shellVoice : null,
    glowStyle,
  ]

  const inputNode = (
    <TextField
      colorScheme={colorScheme}
      ref={inputRef}
      testID={inputTestID}
      style={inputStyle}
      value={value}
      onChangeText={onChangeText}
      autoFocus={autoFocus}
      onFocus={() => {
        setTextFocused(true)
        onFocus?.()
      }}
      onBlur={() => {
        setTextFocused(false)
        onBlur?.()
      }}
      onContentSizeChange={(e: { nativeEvent: { contentSize: { height: number } } }) => {
        setContentHeight(e.nativeEvent.contentSize.height)
      }}
      placeholder={placeholder}
      placeholderTextColor={withAlpha(tk.text.secondary, SPEC.input.placeholderOpacity)}
      multiline
      // 流式态键盘发送键 = 排队跟进(对齐 Web Enter 入队),不靠第二枚发送按钮;
      // 空闲态保持换行,发送由主操作位按钮承担。
      returnKeyType={loading && hasDraft && onQueueFollowUp ? 'send' : 'default'}
      submitBehavior={loading && hasDraft && onQueueFollowUp ? 'submit' : 'newline'}
      onSubmitEditing={loading && hasDraft && onQueueFollowUp ? queueFollowUpNow : undefined}
      textAlignVertical="top"
      editable={!disabled}
      accessibilityLabel={placeholder}
    />
  )

  const plusButton = onPlusPress ? (
    <Button
      variant={plusActive ? 'default' : 'icon-muted'}
      size="icon-sm"
      testID="master-composer-plus"
      onPress={onPlusPress}
      disabled={plusDisabled || disabled}
      hitSlop={4}
      accessibilityRole="button"
      accessibilityLabel={plusLabel ?? (plusActive ? '收起面板' : '展开面板')}
      accessibilityState={{ expanded: plusActive, disabled: plusDisabled || disabled }}
    >
      <View style={{ transform: [{ rotate: plusActive ? '45deg' : '0deg' }] }}>
        <Plus
          size={ICON_SIZES.md}
          color={plusActive ? tk.brand.ctaForeground : tk.text.secondary}
        />
      </View>
    </Button>
  ) : null

  const holdMode = voiceMode === 'hold'
  const voiceDisabledFinal = voiceDisabled || disabled || voiceTranscribing
  const voiceButton = (
    <Button
      variant={voiceActive ? 'default' : 'ghost'}
      size={voiceIconOnly ? 'icon-sm' : 'sm'}
      testID="master-composer-voice"
      onPress={holdMode ? undefined : onVoicePress}
      onPressIn={
        holdMode
          ? () => {
              if (voiceDisabledFinal) return
              if (Platform.OS !== 'web') Keyboard.dismiss()
              onVoiceStart?.()
            }
          : undefined
      }
      onPressOut={
        holdMode
          ? () => {
              onVoiceEnd?.()
            }
          : undefined
      }
      disabled={voiceDisabledFinal}
      hitSlop={4}
      style={voiceRecording ? styles.micHoldHidden : undefined}
      accessibilityRole="button"
      accessibilityState={{ selected: voiceActive }}
      accessibilityLabel={sendLabelText}
    >
      {voiceTranscribing ? (
        <Loading size={ICON_SIZES.md} color={tk.text.secondary} />
      ) : voiceIconOnly ? (
        <AudioLines
          size={ICON_SIZES.md}
          color={voiceActive ? tk.brand.ctaForeground : tk.text.secondary}
        />
      ) : (
        <View style={styles.micLabelContent}>
          <AudioLines
            size={ICON_SIZES.md}
            color={voiceActive ? tk.brand.ctaForeground : tk.text.primary}
          />
          <Text
            style={[
              styles.micLabelText,
              { color: voiceActive ? tk.brand.ctaForeground : tk.text.primary },
            ]}
            numberOfLines={1}
          >
            {voiceLabel}
          </Text>
        </View>
      )}
    </Button>
  )

  const handsFreeText = voiceHandsFree
    ? (voiceHandsFreeExitLabel ?? `退出${voiceHandsFreeLabel ?? ''}`)
    : voiceHandsFreeLabel
  const handsFreeButton = onVoiceHandsFreeToggle ? (
    <Button
      variant={voiceHandsFree ? 'default' : 'ghost'}
      size={voiceHandsFreeIconOnly ? 'icon-sm' : 'sm'}
      testID="master-composer-hands-free"
      onPress={onVoiceHandsFreeToggle}
      disabled={voiceHandsFreeDisabled}
      hitSlop={4}
      accessibilityRole="button"
      accessibilityState={{ selected: voiceHandsFree }}
      accessibilityLabel={handsFreeText}
    >
      {voiceHandsFreeIconOnly ? (
        <Repeat
          size={ICON_SIZES.md}
          color={voiceHandsFree ? tk.brand.ctaForeground : tk.text.secondary}
        />
      ) : (
        <View style={styles.micLabelContent}>
          <Repeat
            size={ICON_SIZES.md}
            color={voiceHandsFree ? tk.brand.ctaForeground : tk.text.primary}
          />
          <Text
            style={[
              styles.micLabelText,
              { color: voiceHandsFree ? tk.brand.ctaForeground : tk.text.primary },
            ]}
            numberOfLines={1}
          >
            {handsFreeText}
          </Text>
        </View>
      )}
    </Button>
  ) : null

  // 流式主操作位与主对话 InputArea 同一契约(见 MASTER_COMPOSER_STREAM_SLOTS):
  // 回复中主操作位只保留一枚停止钮(品牌 CTA),不再因草稿非空并排长出第二枚发送钮;
  // 跟进排队走键盘发送键(上方 inputNode 的 Enter/onSubmitEditing)与队列条。
  const streamingControllable = loading && onStop ? true : false
  const stopButtonNode = streamingControllable ? (
    <Button
      variant="default"
      size="sm"
      testID="master-composer-stop"
      style={styles.sendInShell}
      onPress={onStop}
      accessibilityRole="button"
      accessibilityLabel={stopLabel}
    >
      <Square size={ICON_SIZES.md} color={tk.brand.ctaForeground} fill={tk.brand.ctaForeground} />
    </Button>
  ) : null

  const sendButtonNode = (
    /* button-exempt: 发送钮走共享 Button 的品牌 CTA 默认变体，仅保留方形尺寸样式 */
    <Button
      variant="default"
      size="sm"
      testID="master-composer-send"
      style={styles.sendInShell}
      onPressIn={sendPlaneMotion.pressIn}
      onPressOut={sendPlaneMotion.pressOut}
      onPress={() => { sendPlaneMotion.launch(); submitNow() }}
      disabled={!canSend}
      accessibilityRole="button"
      accessibilityLabel={sendLabel}
    >
      {loading ? (
        <Loading size={ICON_SIZES.md} color={tk.brand.ctaForeground} />
      ) : (
        <Animated.View style={sendPlaneMotion.style}><Send size={ICON_SIZES.md} color={tk.brand.ctaForeground} /></Animated.View>
      )}
    </Button>
  )

  const sendInShellNode = streamingControllable ? stopButtonNode : sendButtonNode

  return (
    <View style={styles.root} testID={testID}>
      {headerSlot}
      <InputShellProvider>
        <View style={rootStyle}>
          {voiceUiActive ? null : (
            <View
              style={styles.expandHandleHit}
              {...resizePanResponder.panHandlers}
              accessible
              accessibilityRole="adjustable"
              accessibilityLabel="调整输入框高度"
              accessibilityActions={[
                { name: 'increment', label: '调高输入框' },
                { name: 'decrement', label: '调低输入框' },
              ]}
              onAccessibilityAction={(event) => {
                const action = event.nativeEvent.actionName
                if (action !== 'increment' && action !== 'decrement') return
                const step = SPEC.handle.dragStep
                setResizedHeight((height) =>
                  clampHeight(
                    (height ?? inputHeightRef.current) + (action === 'increment' ? step : -step),
                  ),
                )
              }}
            >
              <View
                pointerEvents="none"
                style={[
                  styles.expandHandle,
                  {
                    borderWidth: SPEC.handle.borderWidth,
                    borderColor: tk.line.container,
                    backgroundColor: tk.surface.card,
                  },
                ]}
              />
            </View>
          )}

          <View style={[styles.textRow, voiceUiActive ? styles.textRowVoice : null]}>
            {voiceUiActive ? (
              <View style={styles.voiceAreaInShell}>
                {voiceTranscribing ? (
                  <View style={styles.transcribingRow}>
                    <Loading size={ICON_SIZES.xl} color={tk.text.secondary} />
                    <Text style={[styles.voiceAreaText, { color: tk.text.secondary }]}>
                      {voiceTranscribingLabel}
                    </Text>
                  </View>
                ) : (
                  <View style={styles.voiceRecordingRow}>
                    <VoiceWaveform active level={voiceLevel} color={tk.text.primary} />
                    <View style={styles.voiceRecordingMeta}>
                      <Text
                        style={[styles.voiceRecordingText, { color: tk.text.primary }]}
                        numberOfLines={1}
                      >
                        {voiceRecordingLabel ?? '松开发送'}
                      </Text>
                      <Text
                        style={[styles.voiceRecordingTimer, { color: tk.text.secondary }]}
                        numberOfLines={1}
                      >
                        {formatDuration(voiceDuration)}
                      </Text>
                    </View>
                  </View>
                )}
              </View>
            ) : (
              <>
                {Platform.OS === 'web' ? (
                  <View style={styles.voiceTouchArea}>{inputNode}</View>
                ) : (
                  <Tappable
                    style={styles.voiceTouchArea}
                    delayLongPress={450}
                    onLongPress={
                      voiceMode === 'tap'
                        ? () => {
                            Keyboard.dismiss()
                            onVoiceStart?.()
                          }
                        : undefined
                    }
                    onPressOut={
                      voiceMode === 'tap'
                        ? () => {
                            if (voiceRecording || voiceTranscribing) onVoiceEnd?.()
                          }
                        : undefined
                    }
                    onPress={() => {
                      inputRef.current?.focus?.()
                    }}
                    accessibilityLabel={placeholder}
                  >
                    <View pointerEvents="none" style={styles.inputColumn}>
                      {inputNode}
                    </View>
                  </Tappable>
                )}
                {value.length > 0 ? (
                  /* button-exempt: 悬浮在输入框内的清除钮需与卡片同底色遮住正文，属浮层身份色 */
                  <Button
                    variant="icon-muted"
                    size="icon-3xs"
                    style={[
                      styles.clearInTextRow,
                      {
                        backgroundColor: tk.surface.card,
                        width: SPEC.input.clearButton,
                        height: SPEC.input.clearButton,
                      },
                    ]}
                    onPress={() => onChangeText('')}
                    disabled={disabled || loading}
                    hitSlop={4}
                    accessibilityRole="button"
                    accessibilityLabel={clearLabel}
                  >
                    <Brush size={ICON_SIZES.sm} color={tk.text.secondary} />
                  </Button>
                ) : null}
                {value.length > 0 ? (
                  <Text
                    style={[
                      styles.counterInTextRow,
                      {
                        backgroundColor: tk.surface.card,
                        color: withAlpha(tk.text.secondary, SPEC.input.counterOpacity),
                      },
                    ]}
                    numberOfLines={1}
                  >
                    {charCountLabel ? charCountLabel(value.length) : `${value.length} 字符`}
                  </Text>
                ) : null}
              </>
            )}
          </View>

          <View
            style={[
              voiceUiActive ? styles.toolbarRowVoiceHidden : styles.toolbarRow,
              voiceUiActive ? null : { borderColor: 'transparent' },
            ]}
            pointerEvents={voiceUiActive ? 'box-none' : 'auto'}
            accessibilityElementsHidden={voiceUiActive}
            importantForAccessibility={voiceUiActive ? 'no-hide-descendants' : 'auto'}
          >
            {voiceUiActive ? null : plusButton}
            {voiceUiActive ? null : <View style={styles.toolbarSpacer} />}
            {showVoice ? voiceButton : null}
            {voiceUiActive ? null : handsFreeButton}
            {voiceUiActive ? null : modelSlot ? (
              <View style={styles.modelSlot}>{modelSlot}</View>
            ) : null}
            {voiceUiActive ? null : sendInShellNode}
          </View>
        </View>
      </InputShellProvider>
      {disclaimer ? (
        <Text style={[styles.disclaimer, { color: tk.text.tertiary }]}>{disclaimer}</Text>
      ) : null}
      {footerSlot}
    </View>
  )
}
