// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
// i18n-content-exempt-file: 多语言常量数据定义(label/title/description等选项值,内容体系定为中文单语,产品决策2026-11-15) until 2027-05-31

/**
 * BottomActionBar 底部操作栏 (mobile-rn 端)
 *
 * 单一入口(2026-12-17 收口):
 * - 聊天输入模式(prompt / variant='ai-home' / inputAreaProps):委托 chat/ChatInputBar,
 *   全仓只有这一份聊天输入栏实现(原文件内第二份旧实现已删除,避免两套 UI 漂移);
 * - 旧 API:actions 简单按钮列表(LabelButton / IconButton)。
 */
import { StyleSheet, Text, View, type TextStyle, type ViewStyle } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { Button, Loading } from '@ihui/ui-native'
import { ICON_SIZES, rnSpacing, FONT_WEIGHTS } from '@ihui/design-tokens'
import { BOTTOM_ACTION_BAR_TEXT_FONT_PX } from '@ihui/shared/ui/bottom-action-bar-spec'
import { tokens } from '../theme/active-tokens'
import type { InputAreaProps } from './InputArea'
import { ChatInputBar } from './chat/ChatInputBar'

// ── 兼容旧 API:简单按钮列表 ──

export interface BottomActionBarAction {
  key: string
  label?: string
  icon?: string
  primary?: boolean
  onPress: () => void
  disabled?: boolean
  loading?: boolean
}

/** 图标按钮组点击来源(对齐 Uniapp handleIconClick(type):camera/album/file/wxfile) */
export type BottomActionBarIconType = 'camera' | 'album' | 'file' | 'wxfile'

// ── 新 API:25+ 事件回调 + 状态(契约由 chat/ChatInputBar 消费) ──

export interface BottomActionBarProps {
  /** 兼容旧 API:简单按钮列表。提供时渲染 LabelButton/IconButton 行 */
  actions?: ReadonlyArray<BottomActionBarAction>
  /** 新 API:聊天输入模式。提供 prompt(含空串)时切换到完整聊天输入 UI */
  prompt?: string
  onPromptChange?: (text: string) => void
  onSend?: () => void

  // ── 25+ 事件回调(全部可选,对齐 Uniapp BottomActionBar.vue emit) ──
  onToggleVoiceInput?: () => void
  onRemoveImage?: (index: number) => void
  onStartLongPress?: () => void
  onEndLongPress?: () => void
  /**
   * 录音中(2026-10-16 录音消息):输入行覆盖录音态(黑白波形 + 时长 + 「松开结束」)。
   * 覆盖层 pointerEvents="none",触摸仍穿到麦克风钮,onPressOut 正常收尾。
   */
  recording?: boolean
  /** 录音时长(秒,录音态覆盖层显示) */
  recordingDuration?: number
  onInputFocus?: () => void
  onInputBlur?: () => void
  onInputClick?: () => void
  onFunctionHandle?: () => void
  /** 添加附件回调(📁 按钮;不传时降级为占位提示 Alert) */
  onAddFile?: () => void
  onIconClick?: (type: BottomActionBarIconType) => void
  onShowModelConfig?: () => void
  onModelConfigChange?: (config: unknown) => void
  /** 放大输入(旧回调;该能力已由 InputArea 输入卡右上角全屏编辑钮统一承载,字段仅保留契约兼容) */
  onFangda?: () => void
  /** 手动压缩上下文回调(✂ 图标按钮,渲染在辅助按钮行;未传时不渲染) */
  onCompactContext?: () => void
  /** 压缩请求进行中(按钮切 loading 态并禁用,防重复点击) */
  compactContextLoading?: boolean
  /** 输入行内「+」按钮回调(对齐 Uniapp InputArea search-box2:functionHandle → isShowIcon 切换。
   *  提供后在发送按钮左侧渲染「+」;未提供时不渲染。滑出区(辅助行 + 图标按钮组)由 isShowIcon 驱动) */
  onPlusToggle?: () => void
  /** 「+」按钮激活态(与 isShowIcon 同源:滑出区展开时高亮 + 旋转 45°,对齐 Uniapp rotate-icon) */
  plusActive?: boolean
  onShowModelList?: () => void
  /** 「我的创作」入口回调(2026-10-18:原输入框上方模型类型行第 8 项「素材」移入「+」面板
   *  主入口行 heroItem;提供时 AddPanel 渲染主入口,未提供时面板与旧版完全一致) */
  onShowMyCreation?: () => void

  // ── 开关状态 ──
  voiceInputEnabled?: boolean

  // ── UI 扩展(功能对齐所需) ──
  /** 图片预览列表(绑定 onRemoveImage)*/
  images?: ReadonlyArray<string>
  /** 当前模型名(显示在模型信息条)*/
  modelName?: string
  /** 加载中(发送按钮 loading)*/
  isLoading?: boolean
  /** 停止回调(2026-12-05):流式中发送钮切换为停止钮;不传时按 isLoading 只显示 spinner 语义 */
  onStop?: () => void
  /** 显示图标按钮组(相机/相册/文件)*/
  isShowIcon?: boolean
  /** 输入框占位文案(小程序端同名 prop 的 RN 落点;未传时沿用 chat.inputPlaceholder) */
  placeholder?: string
  /** 纯禁用态(禁输入 + 禁发送,不切发送中字形;与 isLoading 相互独立) */
  disabled?: boolean

  // ── 与小程序端同名的布局/扩展项(2026-11-04 门285 收口:两端同键同义) ──
  /** 样式变体:'default'(单行按钮组)/ 'ai-home'(首页专用聊天输入布局,对齐小程序端同名 prop) */
  variant?: 'default' | 'ai-home'
  /** 功能切换组(深度思考/联网/知识库/永久记忆),渲染在输入行上方 */
  toggleButtons?: ReadonlyArray<ToggleButtonItem>
  /** 功能切换组点击回调(与 item.onToggle 同时触发) */
  onToggle?: (item: ToggleButtonItem) => void
  /** 输入框透传覆盖项(对齐小程序端同名 prop):value/onInput/disabled/placeholder/onSend */
  inputAreaProps?: Partial<InputAreaProps>
}

/** 功能切换组单项(字形与小程序端 ToggleButtonItem 同构) */
export interface ToggleButtonItem {
  key: string
  label: string
  active?: boolean
  onToggle?: () => void
}

// ── 常量 ──

const CONTAINER_PADDING_HORIZONTAL = rnSpacing.md
const CONTAINER_PADDING_VERTICAL = rnSpacing.xs
const ROW_GAP = rnSpacing.md

/** 旧模式文字按钮字号:与输入框同一档,取共享源(原 15 不在 design-tokens 字号档上)。 */
const ACTION_BUTTON_FONT_SIZE = BOTTOM_ACTION_BAR_TEXT_FONT_PX
const ICON_BUTTON_SIZE = 44
const ICON_BUTTON_EMOJI_SIZE = 18
/** 字距不是尺寸(守门 128 因键名含 spacing 会把它计入读数),不进几何表,登记为读数噪音。 */
const LABEL_LETTER_SPACING = 0.2

const EMPTY_ACTIONS: ReadonlyArray<BottomActionBarAction> = []

export function BottomActionBar(props: BottomActionBarProps) {
  // 聊天输入模式统一委托 chat/ChatInputBar(单一实现)
  if (
    props.prompt !== undefined ||
    props.variant === 'ai-home' ||
    props.inputAreaProps !== undefined
  ) {
    return <ChatInputBar {...props} />
  }
  // 旧模式:简单按钮列表(actions)
  return <SimpleButtonBar actions={props.actions ?? EMPTY_ACTIONS} />
}

interface SimpleButtonBarProps {
  actions: ReadonlyArray<BottomActionBarAction>
}

function SimpleButtonBar({ actions }: SimpleButtonBarProps) {
  const insets = useSafeAreaInsets()

  return (
    <View
      style={[
        styles.container,
        styles.rowMode,
        { paddingBottom: CONTAINER_PADDING_VERTICAL + insets.bottom },
      ]}
    >
      {actions.map((action) => (
        <BottomActionBarItem key={action.key} action={action} />
      ))}
    </View>
  )
}

interface BottomActionBarItemProps {
  action: BottomActionBarAction
}

function BottomActionBarItem({ action }: BottomActionBarItemProps) {
  const isIconOnly = action.icon !== undefined && action.label === undefined

  if (isIconOnly) {
    return <IconButton action={action} />
  }
  return <LabelButton action={action} />
}

function LabelButton({ action }: BottomActionBarItemProps) {
  const isPrimary = action.primary === true
  const isDisabled = action.disabled === true
  const isLoading = action.loading === true

  const handlePress = () => {
    if (!isDisabled && !isLoading) {
      action.onPress()
    }
  }

  const disabledStyle: ViewStyle = styles.buttonDisabled
  const labelStyle: TextStyle = isPrimary ? styles.primaryButtonLabel : styles.secondaryButtonLabel
  const content = isLoading ? (
    <Loading size={ICON_SIZES.xl} color={isPrimary ? tokens.surface.light : tokens.text.primary} />
  ) : (
    <Text style={labelStyle} numberOfLines={1}>
      {action.label}
    </Text>
  )

  // 次按钮是卡片色实底，收进 Button，底色仍用 secondaryButton。主按钮是黑白 CTA，留在原处。
  if (!isPrimary) {
    return (
      <Button
        variant="secondary"
        size="touch"
        onPress={handlePress}
        disabled={isDisabled || isLoading}
        accessibilityLabel={action.label}
        style={[styles.secondaryButton, (isDisabled || isLoading) && disabledStyle]}
      >
        {content}
      </Button>
    )
  }

  return (
    <Button
      variant="default"
      size="touch"
      onPress={handlePress}
      disabled={isDisabled || isLoading}
      accessibilityLabel={action.label}
      accessibilityState={{ disabled: isDisabled, busy: isLoading }}
      style={[styles.primaryButton, (isDisabled || isLoading) && disabledStyle]}
    >
      {content}
    </Button>
  )
}

function IconButton({ action }: BottomActionBarItemProps) {
  const isDisabled = action.disabled === true
  const isLoading = action.loading === true
  const icon = action.icon ?? ''

  const handlePress = () => {
    if (!isDisabled && !isLoading) {
      action.onPress()
    }
  }

  return (
    <Button
      variant="secondary"
      size="md"
      onPress={handlePress}
      disabled={isDisabled || isLoading}
      accessibilityLabel={action.label}
      style={[styles.iconButton, (isDisabled || isLoading) && styles.buttonDisabled]}
    >
      {isLoading ? (
        <Loading size={ICON_SIZES.xl} color={tokens.text.primary} />
      ) : (
        <Text style={styles.iconButtonEmoji} allowFontScaling={false}>
          {icon}
        </Text>
      )}
    </Button>
  )
}

// ── 样式 ──

const styles = StyleSheet.create({
  // ── 容器(共用) ──
  container: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    width: '100%',
    paddingHorizontal: CONTAINER_PADDING_HORIZONTAL,
    paddingTop: CONTAINER_PADDING_VERTICAL,
    backgroundColor: tokens.surface.card,
  } as ViewStyle,
  rowMode: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: ROW_GAP,
  } as ViewStyle,

  // ── 旧模式:按钮样式 ──
  primaryButton: {
    // 外观收编 R26:主按钮走 primary / touch(44)档,仅保留布局伸展。
    flex: 1,
  } as ViewStyle,
  primaryButtonLabel: {
    fontSize: ACTION_BUTTON_FONT_SIZE,
    lineHeight: ACTION_BUTTON_FONT_SIZE + 4,
    fontWeight: FONT_WEIGHTS.medium,
    letterSpacing: LABEL_LETTER_SPACING,
    color: tokens.brand.ctaForeground,
    textAlign: 'center',
  } as TextStyle,
  secondaryButton: {
    // 外观收编 R26:次按钮走 secondary / touch(44)档,仅保留布局伸展。
    flex: 1,
  } as ViewStyle,
  secondaryButtonLabel: {
    fontSize: ACTION_BUTTON_FONT_SIZE,
    lineHeight: ACTION_BUTTON_FONT_SIZE + 4,
    fontWeight: FONT_WEIGHTS.medium,
    letterSpacing: LABEL_LETTER_SPACING,
    color: tokens.text.primary,
    textAlign: 'center',
  } as TextStyle,
  iconButton: {
    width: ICON_BUTTON_SIZE,
    height: ICON_BUTTON_SIZE,
    alignItems: 'center',
    justifyContent: 'center',
  } as ViewStyle,
  iconButtonEmoji: {
    fontSize: ICON_BUTTON_EMOJI_SIZE,
    lineHeight: ICON_BUTTON_EMOJI_SIZE + 2,
    textAlign: 'center',
  } as TextStyle,
  buttonDisabled: {
    opacity: 0.5,
  } as ViewStyle,
})

export default BottomActionBar

// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
