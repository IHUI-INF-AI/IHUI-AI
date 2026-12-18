// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * SearchInput 搜索输入框 —— 全项目(Web / 浏览器扩展 / RN / 共享屏)唯一搜索框组件与唯一样式。
 *
 * 单一真相源:任何页面都不得再自建 search input 或第二套搜索框样式;
 * Web/扩展经 react-native-web 承载(适配壳 SearchInputWeb.tsx),RN/共享屏直接消费本文件。
 * 视觉:40 高 / control 圆角 / 1px stroke.default 描边 / surface.inputBg 底,
 * 内置放大镜 + 清空钮 + 语音切换(可选),聚焦描边走 useWrapFocus。
 * 图标按钮走 @ihui/ui-native 的 Tappable + 内联 token 几何(不依赖 NativeWind className),
 * 这样 Web/扩展在没有 NativeWind 的 DOM 环境也能拿到同一套尺寸与配色。
 *
 * 结构:
 * - 左侧:搜索图标(color text.tertiary)
 * - 中间:TextInput flex 1,fontSize 14,color text.primary,placeholderTextColor text.tertiary
 * - 右侧:清除按钮(有值时显示)+ 语音切换按钮(可选)
 *
 * Props:
 * - value:受控值
 * - onChangeText:输入变化回调
 * - placeholder:占位文字
 * - onSubmit?:提交(回车)回调
 * - onFocus?:聚焦回调
 * - onBlur?:失焦回调
 * - autoFocus?:是否自动聚焦
 * - onVoiceStart?:长按开始语音回调(待接后端/原生录音/STT)
 * - onVoiceEnd?:松开结束语音回调(待接后端/原生录音/STT)
 * - voiceText?:语音识别结果(由父组件在识别完成后注入,自动回填 onChangeText)
 * - onVoiceToggle?:语音/键盘模式切换回调(isVoice:boolean)
 * - voiceEnabled?:是否启用语音入口(默认 true)
 * - maxLength?:最大输入长度
 */
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ComponentRef,
  type ReactNode,
  type Ref,
} from 'react'
import {
  Platform,
  StyleSheet,
  Text,
  TextInput,
  View,
  type NativeSyntheticEvent,
  type StyleProp,
  type TextInputSubmitEditingEventData,
  type TextStyle,
  type ViewStyle,
} from 'react-native'
import {
  ICON_SIZES,
  STROKE_WIDTH,
  rnType,
  getRnTokens,
  rnRadiusFor,
  rnSpacing,
  rnControlHeight,
} from '@ihui/design-tokens'
import { Tappable } from '@ihui/ui-native/tappable'
import { useWrapFocus } from '../hooks/use-wrap-focus'
import { Search, Mic, Keyboard, X } from 'lucide-react-native'

/** 跨端输入框实例句柄:RN 为 TextInput 类实例,小程序为 rn-compat 的命令式句柄。 */
export type SearchInputRef = ComponentRef<typeof TextInput>

export interface SearchInputProps {
  value: string
  onChangeText: (text: string) => void
  placeholder?: string
  /** 读屏名称；缺省用 placeholder，纯图标/无占位场景必须显式传。 */
  accessibilityLabel?: string
  onSubmit?: () => void
  onFocus?: () => void
  onBlur?: () => void
  autoFocus?: boolean
  /** 长按开始语音回调(待接后端/原生录音) */
  onVoiceStart?: () => void
  /** 松开结束语音回调(待接后端/原生录音) */
  onVoiceEnd?: () => void
  /** 语音识别结果(父组件在后端/原生识别完成后注入,自动回填 value) */
  voiceText?: string
  /** 语音/键盘模式切换回调 */
  onVoiceToggle?: (isVoice: boolean) => void
  /** 是否启用语音入口 */
  voiceEnabled?: boolean
  /** 明暗模式(默认 light,决定输入井配色取哪套 RN token) */
  colorScheme?: 'light' | 'dark'
  /** 容器样式覆盖(共享屏可用它做更高一档的搜索井;聚焦描边仍由 useWrapFocus 最后覆盖) */
  containerStyle?: StyleProp<ViewStyle>
  /**
   * 转发到内部 TextInput 的 ref —— 供"打开弹层即聚焦"这类既有场景使用。
   * 不设这一位会逼调用方回退到手搓搜索井,所以它是本出口的必备能力位,不是可选项。
   */
  inputRef?: Ref<SearchInputRef>
  /** 测试标识(挂在输入本体上,与旧 TextField 的 testID 语义一致) */
  testID?: string
  /** 最大输入长度(Web 适配壳透传旧 maxLength) */
  maxLength?: number
  /** 清空按钮的无障碍名称(默认「清除」;Web 适配壳透传旧 clearAriaLabel) */
  clearAriaLabel?: string
  /** 清空按钮的测试标识(挂在清空按钮本体上) */
  clearTestID?: string
  /** 禁用态(不可输入、整井降不透明度;Web 适配壳透传旧 disabled) */
  disabled?: boolean
  /**
   * 放大镜点击回调。默认放大镜是纯图标;传了它就变成"立即重查"入口
   * (社区页等既有屏的交互,不能因为收编搜索框而丢掉)。
   */
  onSearchIconPress?: () => void
  /**
   * 尾随入口槽:语音/图片等业务按钮,渲染在清除与语音切换之后。
   * 内置语音切换不够用时的唯一扩展位 —— 禁止再回屏内手搓第二套搜索井。
   */
  trailingSlot?: ReactNode
}

const CONTAINER_HEIGHT = 40
const CONTAINER_PADDING_HORIZONTAL = rnSpacing.md
const CONTAINER_GAP = rnSpacing.sm
const INPUT_FONT_SIZE = rnType.body.size
const CLEAR_BUTTON_HIT_SLOP = { top: 8, bottom: 8, left: 8, right: 8 } as const
const VOICE_TOGGLE_HIT_SLOP = { top: 8, bottom: 8, left: 8, right: 8 } as const
const SEARCH_ICON_HIT_SLOP = { top: 8, bottom: 8, left: 4, right: 8 } as const
const VOICE_LONG_PRESS_DELAY = 500
const VOICE_IDLE_TEXT = '按住说话'
const VOICE_RECORDING_TEXT = '松开结束'

// react-native-web 的原子 class 在 Next 服务端/客户端之间可能拿不到同名样式表
// (SSR 出类名、客户端无规则),关键几何量以普通对象内联兜底;RN 端仍走 StyleSheet。
const WEB_CONTAINER_GEOMETRY: ViewStyle = {
  display: 'flex',
  flexDirection: 'row',
  alignItems: 'center',
  height: CONTAINER_HEIGHT,
  paddingHorizontal: CONTAINER_PADDING_HORIZONTAL,
  borderRadius: rnRadiusFor.control,
  borderWidth: STROKE_WIDTH.base,
  // web 端几何兜底对象排在主题色之前合并;基础色显式写 transparent,实际描边由调用点主题色覆盖。
  borderColor: 'transparent',
  gap: CONTAINER_GAP,
}
const WEB_INPUT_STYLE: TextStyle = {
  flex: 1,
  fontSize: INPUT_FONT_SIZE,
  paddingVertical: 0,
  margin: 0,
  // web/react-native-web:浏览器默认会给 input 画一圈 focus outline,叠在输入井描边上
  // 变成双层黑框。聚焦反馈统一由外层容器(useWrapFocus)承担,输入本体不再自绘。
  outlineStyle: 'none',
} as unknown as TextStyle
const WEB_VOICE_BUTTON_GEOMETRY: ViewStyle = {
  width: rnControlHeight.compact,
  height: rnControlHeight.compact,
  alignItems: 'center',
  justifyContent: 'center',
}

export function SearchInput({
  value,
  onChangeText,
  placeholder,
  accessibilityLabel,
  onSubmit,
  onFocus,
  onBlur,
  autoFocus = false,
  onVoiceStart,
  onVoiceEnd,
  voiceText,
  onVoiceToggle,
  voiceEnabled = true,
  colorScheme = 'light',
  containerStyle,
  inputRef,
  testID,
  maxLength,
  clearAriaLabel = '清除',
  clearTestID,
  disabled = false,
  onSearchIconPress,
  trailingSlot,
}: SearchInputProps) {
  const tokens = getRnTokens(colorScheme)
  const [isVoiceMode, setIsVoiceMode] = useState(false)
  const [isRecording, setIsRecording] = useState(false)
  const longPressTriggeredRef = useRef(false)
  const lastVoiceTextRef = useRef<string | undefined>(undefined)

  const ff = useWrapFocus(tokens, { onFocus, onBlur })

  const handleSubmit = useCallback(
    (_e: NativeSyntheticEvent<TextInputSubmitEditingEventData>) => {
      onSubmit?.()
    },
    [onSubmit],
  )

  const handleClear = useCallback(() => {
    onChangeText('')
  }, [onChangeText])

  // 语音/键盘模式切换(对齐原 uniapp toggleVoiceInput)
  const handleToggleVoiceMode = useCallback(() => {
    setIsVoiceMode((prev) => {
      const next = !prev
      onVoiceToggle?.(next)
      return next
    })
  }, [onVoiceToggle])

  // 长按语音(对齐原 uniapp startLongPress / endLongPress)
  const handleVoicePressIn = useCallback(() => {
    longPressTriggeredRef.current = false
  }, [])

  const handleVoiceLongPress = useCallback(() => {
    longPressTriggeredRef.current = true
    setIsRecording(true)
    onVoiceStart?.()
  }, [onVoiceStart])

  const handleVoicePressOut = useCallback(() => {
    if (longPressTriggeredRef.current) {
      longPressTriggeredRef.current = false
      setIsRecording(false)
      onVoiceEnd?.()
    }
  }, [onVoiceEnd])

  // 识别结果注入:父组件识别完成回填 voiceText → 回填 onChangeText(对齐原 uniapp onStop → emit change)
  useEffect(() => {
    if (voiceText && voiceText.trim() && voiceText !== lastVoiceTextRef.current) {
      lastVoiceTextRef.current = voiceText
      onChangeText(voiceText)
    }
  }, [voiceText, onChangeText])

  const showClear = value.length > 0

  return (
    <View
      style={[
        styles.container,
        Platform.OS === 'web' ? WEB_CONTAINER_GEOMETRY : null,
        { backgroundColor: tokens.surface.inputBg, borderColor: tokens.stroke.default },
        containerStyle,
        disabled ? styles.disabled : null,
        // 聚焦描边走 WRAP 唯一实现 useWrapFocus(墨档:亮纯黑/暗纯白,换色不换宽)——
        // 它是 AGENTS §4「描边不得取墨档」唯一例外位的取值出口,本站点不再自己挑 brand 色值。
        ff.focusBorder,
      ]}
    >
      {onSearchIconPress ? (
        <Tappable
          style={styles.iconButton}
          onPress={onSearchIconPress}
          hitSlop={SEARCH_ICON_HIT_SLOP}
          accessibilityRole="button"
          accessibilityLabel={accessibilityLabel ?? placeholder ?? '搜索'}
        >
          <Search size={ICON_SIZES.sm} color={tokens.text.secondary} />
        </Tappable>
      ) : (
        <Search size={ICON_SIZES.md} color={tokens.text.secondary} />
      )}

      {isVoiceMode ? (
        <Tappable
          style={[
            styles.voiceArea,
            isRecording
              ? {
                  backgroundColor: tokens.success.lightest,
                  borderWidth: STROKE_WIDTH.base,
                  borderColor: tokens.stroke.selected,
                }
              : null,
          ]}
          onPressIn={handleVoicePressIn}
          onLongPress={handleVoiceLongPress}
          onPressOut={handleVoicePressOut}
          delayLongPress={VOICE_LONG_PRESS_DELAY}
          accessibilityRole="button"
          accessibilityLabel="按住说话"
        >
          <Text
            style={[
              styles.voiceAreaText,
              { color: isRecording ? tokens.success.deepText : tokens.text.secondary },
            ]}
          >
            {isRecording ? VOICE_RECORDING_TEXT : VOICE_IDLE_TEXT}
          </Text>
        </Tappable>
      ) : (
        /* input-exempt: SearchInput 组件本体,搜索框的统一供给方 */
        <TextInput
          ref={inputRef}
          testID={testID}
          style={[
            styles.input,
            { color: tokens.text.primary },
            Platform.OS === 'web' ? WEB_INPUT_STYLE : null,
          ]}
          value={value}
          onChangeText={onChangeText}
          placeholder={placeholder}
          maxLength={maxLength}
          accessibilityLabel={accessibilityLabel ?? placeholder}
          placeholderTextColor={tokens.text.secondary}
          onFocus={ff.onFocus}
          onBlur={ff.onBlur}
          onSubmitEditing={onSubmit ? handleSubmit : undefined}
          returnKeyType="search"
          editable={!disabled}
          autoFocus={autoFocus}
          autoCorrect={false}
          autoCapitalize="none"
          underlineColorAndroid="transparent"
        />
      )}

      {showClear ? (
        <Tappable
          style={styles.iconButton}
          testID={clearTestID}
          onPress={handleClear}
          hitSlop={CLEAR_BUTTON_HIT_SLOP}
          accessibilityRole="button"
          accessibilityLabel={clearAriaLabel}
        >
          <X size={ICON_SIZES.sm} color={tokens.text.secondary} />
        </Tappable>
      ) : null}

      {voiceEnabled ? (
        <Tappable
          style={[
            styles.voiceToggleButton,
            Platform.OS === 'web' ? WEB_VOICE_BUTTON_GEOMETRY : null,
          ]}
          onPress={handleToggleVoiceMode}
          hitSlop={VOICE_TOGGLE_HIT_SLOP}
          accessibilityRole="button"
          accessibilityLabel={isVoiceMode ? '切换键盘输入' : '切换语音输入'}
        >
          {isVoiceMode ? (
            <Keyboard size={ICON_SIZES.md} color={tokens.brand.DEFAULT} />
          ) : (
            <Mic size={ICON_SIZES.md} color={tokens.text.secondary} />
          )}
        </Tappable>
      ) : null}

      {trailingSlot}
    </View>
  )
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    height: CONTAINER_HEIGHT,
    paddingHorizontal: CONTAINER_PADDING_HORIZONTAL,
    borderRadius: rnRadiusFor.control,
    borderWidth: STROKE_WIDTH.base,
    // 基础色显式写 transparent:本对象在模块级(StyleSheet.create),拿不到组件内的 tokens;
    // 实际描边一律由调用点注主题色(见渲染处 { borderColor: tokens.stroke.default })。
    // 写死任何一侧的静态令牌都会在另一主题下露错色,所以这里只兜底"不落 RN 缺省黑"。
    borderColor: 'transparent',
    gap: CONTAINER_GAP,
  },
  input: {
    flex: 1,
    fontSize: INPUT_FONT_SIZE,
    paddingVertical: 0,
    margin: 0,
  },
  iconButton: {
    width: rnControlHeight.mini,
    height: rnControlHeight.mini,
    alignItems: 'center',
    justifyContent: 'center',
  },
  disabled: {
    opacity: 0.5,
  },
  voiceToggleButton: {
    width: rnControlHeight.compact,
    height: rnControlHeight.compact,
    alignItems: 'center',
    justifyContent: 'center',
  },
  voiceArea: {
    flex: 1,
    alignSelf: 'stretch',
    alignItems: 'center',
    justifyContent: 'center',
    // 与 input 同一槽位的语音态(按住说话),角色档同取 control
    borderRadius: rnRadiusFor.control,
  },
  voiceAreaText: {
    fontSize: INPUT_FONT_SIZE,
  },
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
