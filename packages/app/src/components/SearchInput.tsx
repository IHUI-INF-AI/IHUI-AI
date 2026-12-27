// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * SearchInput 搜索框(RN / 共享屏原生实现)—— 全项目搜索框契约的 RN 侧唯一实现。
 *
 * 单一真相源(2026-12-20 Web 原生红线):
 *   - Web/扩展走 packages/ui-react/src/components/search-input.tsx(纯 DOM + Tailwind,
 *     严禁再经 react-native-web 转出本文件);RN/共享屏直接消费本文件;
 *   - 两端共享同一份视觉与交互契约,禁止任何页面再自建 search input、第二套搜索框样式或第二套搜索弹层。
 *
 * 交互(2026-12-18 李总定档):页面里只露一条 40 高搜索条 —— 放大镜 + 当前词/占位词 + 清除 + 语音 + trailingSlot;
 * 点这条搜索条 → 从屏幕顶部滑下搜索面板(Sheet side="top" + 透明遮罩),面板内是同一个输入井,
 * 井下可挂 panelExtra(历史/热门/联想等);点面板外、上滑、右侧关闭钮任一即收起。
 * 透明遮罩是有意的:面板滑下时下方列表还要看得见,边输边看过滤结果。
 * 视觉:常驻触发条 40 高 / control 圆角 / 1px line.container 描边;面板内输入行为无框大字号,聚焦记账仍走 useWrapFocus。
 * 图标按钮一律走 @ihui/ui-native 的 Button(variant="icon-muted" + 图标尺寸档),不再自绘 Tappable;
 * 这样 Web / 扩展 / RN 三端拿到的是同一枚按钮(命中盒、按压反馈、无障碍角色同源)。
 *
 * 面板内输入行结构(2026-12-19 第 12 轮定稿:无框、无填充、与卡片同底的大字号输入行):
 * - 左侧:搜索图标(color text.secondary,20);传了 onSearchIconPress 时它是"立即重查"入口
 * - 中间:TextInput flex 1,fontSize 17,color text.primary,placeholderTextColor text.tertiary
 * - 右侧:清除按钮(有值时显示)+ 语音切换按钮(可选)+ trailingSlot + 「取消」文字钮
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
  FONT_WEIGHTS,
  ICON_SIZES,
  STROKE_WIDTH,
  TYPE_TRACKING,
  rnType,
  getRnTokens,
  rnRadiusFor,
  rnSpacing,
  rnControlHeight,
} from '@ihui/design-tokens'
import { Button } from '@ihui/ui-native'
import { Tappable } from '@ihui/ui-native/tappable'
import { Sheet } from '@ihui/ui-native/sheet'
import { useWrapFocus } from '../hooks/use-wrap-focus'
import { Search, Mic, Keyboard, X } from 'lucide-react-native'

/** 跨端输入框实例句柄:RN 为 TextInput 类实例,小程序为 rn-compat 的命令式句柄。 */
type SearchInputRef = ComponentRef<typeof TextInput>

interface SearchInputProps {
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
  /**
   * 搜索面板内、输入井下方的追加内容(历史/热门/联想等)。
   * 搜索下拉不再由页面自建浮层承载 —— 唯一落点就是这里,跟着同一个下滑面板开合。
   */
  panelExtra?: ReactNode
  /**
   * 面板底部键盘提示(仅 Web/扩展渲染)。默认「↑↓ 选择 · Enter 搜索 · Esc 关闭」。
   * 列表里一个可点的词都没有时,↑↓ 什么也不会发生 —— 调用方据此改成「Enter 搜索 · Esc 关闭」,
   * 提示只写此刻真按得动的键(2026-12-18)。
   */
  panelHint?: string
  /** 面板开合(受控,可选)。不传则组件自管;要程序化打开就传它,别自己去点 DOM。 */
  open?: boolean
  /** 面板开合回调(关闭键/遮罩/上滑关闭都会回调 false) */
  onOpenChange?: (open: boolean) => void
  /**
   * 不渲染页面内那条触发条,只留搜索面板(由外部按钮控制 open)。
   * 顶栏搜索按钮这类"按钮 + 弹窗"入口用它:入口只有一个按钮,不允许出现第二个搜索框壳。
   */
  hideTrigger?: boolean
  /**
   * 内联输入模式:直接渲染搜索输入井(不渲染常驻触发条与顶部浮层),
   * 供弹窗/面板内即时筛选使用;外观、清除钮与无障碍契约仍与本组件同源。
   */
  inline?: boolean
}

const CONTAINER_HEIGHT = 40
/** 面板打开时挂在 body 上的标记:页面里所有搜索触发条据此让位(见 globals.css) */
const SEARCH_PANEL_OPEN_ATTR = 'data-search-panel-open'
const CONTAINER_PADDING_HORIZONTAL = rnSpacing.md
const CONTAINER_GAP = rnSpacing.sm
const INPUT_FONT_SIZE = rnType.body.size
// 顶部搜索面板 = 一张居中的独立小卡片(2026-12-18 李总定档:不要横跨整屏的通栏,要小一些的独立弹窗)
const PANEL_FLOATING_WIDTH = 520
// 面板内比常驻条更从容一档:高度 44、字号 17、放大镜 20,输入区是这张卡片唯一的主角
// (2026-12-19 第 12 轮:去掉灰底输入井,改成无框大字号输入行 —— 见 panelInputArea 注释)
const PANEL_ROW_HEIGHT = 44
const CLEAR_BUTTON_HIT_SLOP = { top: rnSpacing.sm, bottom: rnSpacing.sm, left: rnSpacing.sm, right: rnSpacing.sm} as const
const VOICE_TOGGLE_HIT_SLOP = { top: rnSpacing.sm, bottom: rnSpacing.sm, left: rnSpacing.sm, right: rnSpacing.sm} as const
const SEARCH_ICON_HIT_SLOP = { top: rnSpacing.sm, bottom: rnSpacing.sm, left: rnSpacing.xs, right: rnSpacing.sm} as const
const VOICE_LONG_PRESS_DELAY = 500
const VOICE_IDLE_TEXT = '按住说话'
const VOICE_RECORDING_TEXT = '松开结束'
const DEFAULT_PANEL_HINT = '↑↓ 选择 · Enter 搜索 · Esc 关闭'
const PANEL_HINT_SEPARATOR = ' · '

interface PanelHintSegment {
  /** 键帽上的键名(↑↓ / Enter / Esc) */
  key: string
  /** 键名后面的动作说明(选择 / 搜索 / 关闭) */
  label: string
}

/**
 * 面板底部的键盘提示渲染成「键帽 + 说明」小段:每一段第一个词是键名,其余是动作说明。
 * 拆不出来(调用方传了别的句子)返回 null,按整句原样渲染,不吞任何自定义提示(2026-12-19 美化)。
 */
function parsePanelHint(hint: string): PanelHintSegment[] | null {
  const segments: PanelHintSegment[] = []
  for (const part of hint.split(PANEL_HINT_SEPARATOR)) {
    const match = /^(\S+)\s+(.+)$/.exec(part.trim())
    if (!match) return null
    const key = match[1]
    const label = match[2]
    if (!key || !label) return null
    segments.push({ key, label })
  }
  return segments.length > 0 ? segments : null
}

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
const WEB_PANEL_INPUT_AREA_GEOMETRY: ViewStyle = {
  display: 'flex',
  flexDirection: 'row',
  alignItems: 'center',
  height: PANEL_ROW_HEIGHT,
  paddingHorizontal: 0,
  borderWidth: 0,
  backgroundColor: 'transparent',
  gap: CONTAINER_GAP,
}
const WEB_INPUT_STYLE: TextStyle = {
  flex: 1,
  paddingVertical: 0,
  margin: 0,
  // web/react-native-web:浏览器默认会给 input 画一圈 focus outline,叠在输入井描边上
  // 变成双层黑框。聚焦反馈统一由外层容器(useWrapFocus)承担,输入本体不再自绘。
  outlineStyle: 'none',
  // 字号不在这里写死:常驻条 14(styles.input)与面板 17(styles.panelInput)各自定档,
  // 这个兜底对象排在最后,写死会像第 11 轮那样把面板的 17 又压回 14。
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
  // 清空钮的无障碍名默认「清空搜索」:只说「清除」时读屏不知道清的是哪个框,
  // 而全项目搜索框现在只有这一个,统一文案省得各页各写一份(显式传值仍可覆盖)。
  clearAriaLabel = '清空搜索',
  clearTestID,
  disabled = false,
  onSearchIconPress,
  trailingSlot,
  panelExtra,
  panelHint,
  open,
  onOpenChange,
  hideTrigger = false,
  inline = false,
}: SearchInputProps) {
  const tokens = getRnTokens(colorScheme)
  const [isVoiceMode, setIsVoiceMode] = useState(false)
  const [isRecording, setIsRecording] = useState(false)
  // 「取消」的悬停底色(仅 Web 会有 hover 事件,RN 上恒为 false 不落样式)
  const [closeHovered, setCloseHovered] = useState(false)
  const longPressTriggeredRef = useRef(false)
  const lastVoiceTextRef = useRef<string | undefined>(undefined)

  // 面板开合:默认自管;传 open 走受控(共享屏要程序化打开时用这一档)
  const [innerOpen, setInnerOpen] = useState(false)
  const panelOpen = open ?? innerOpen
  const setPanelOpen = useCallback(
    (next: boolean) => {
      if (open === undefined) setInnerOpen(next)
      onOpenChange?.(next)
    },
    [open, onOpenChange],
  )

  // 输入本体只在面板里:ref 要同时喂给面板内的 TextInput 与外部 inputRef
  const inputNodeRef = useRef<SearchInputRef | null>(null)
  const bindInputRef = useCallback(
    (node: SearchInputRef | null) => {
      inputNodeRef.current = node
      if (typeof inputRef === 'function') inputRef(node)
      else if (inputRef) (inputRef as { current: SearchInputRef | null }).current = node
    },
    [inputRef],
  )

  const ff = useWrapFocus(tokens, { onFocus, onBlur })

  // 面板里才有输入本体(RNW Modal 走 portal,晚于组件树挂载):开面板后等一拍再聚焦
  useEffect(() => {
    if (!panelOpen || inline) return
    const timer = setTimeout(() => inputNodeRef.current?.focus?.(), 60)
    return () => clearTimeout(timer)
  }, [panelOpen, inline])

  // Esc 关闭(Web/扩展):面板是独立浮层,按 Esc 收回是键盘用户的唯一退路。
  // RN 端没有物理 Esc,不挂这段(系统返回键由 Modal 的 onRequestClose 承担)。
  useEffect(() => {
    if (!panelOpen || inline || Platform.OS !== 'web' || typeof document === 'undefined') return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      event.preventDefault()
      setPanelOpen(false)
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [panelOpen, setPanelOpen, inline])

  // Esc 关闭后焦点回退(Web/扩展):面板是 Modal 浮层,收起时里面的输入框随之卸载,
  // 焦点会掉回 document.body —— 键盘用户按 Esc 收面板后得从页首重新 Tab 一大圈才能回到触发按钮。
  // 打开前记住当时的焦点元素,关闭后还给它(元素已卸载/被导航走就什么也不做)。
  const returnFocusRef = useRef<HTMLElement | null>(null)
  useEffect(() => {
    if (inline || Platform.OS !== 'web' || typeof document === 'undefined') return
    if (panelOpen) {
      const active = document.activeElement
      returnFocusRef.current =
        active instanceof HTMLElement && active !== document.body ? active : null
      return
    }
    const target = returnFocusRef.current
    returnFocusRef.current = null
    // 面板关掉时把悬停底色清掉:不然下次打开,「取消」会顶着一块没人在悬停的底色
    setCloseHovered(false)
    if (target && target.isConnected) target.focus?.()
  }, [panelOpen, inline])

  // 面板是全站唯一的顶部浮层:任何一个搜索框把它打开,页面上其他搜索条都得让位。
  // 只靠自己的 panelOpen 只能藏自己那一条 —— /search 这类"顶栏按钮 + 页内条"的页面
  // 会同时露出第二条,遮罩一压暗就成了背景里一条一模一样的搜索框(2026-12-18)。
  // 做法:打开时给 body 挂标记,触发条自带 data-search-trigger,由 globals.css 统一隐藏。
  useEffect(() => {
    if (!panelOpen || inline || Platform.OS !== 'web' || typeof document === 'undefined') return
    document.body.setAttribute(SEARCH_PANEL_OPEN_ATTR, '')
    return () => document.body.removeAttribute(SEARCH_PANEL_OPEN_ATTR)
  }, [panelOpen, inline])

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
  const hintSegments = parsePanelHint(panelHint ?? DEFAULT_PANEL_HINT)

  if (inline) {
    return (
      <View
        style={[
          styles.container,
          Platform.OS === 'web' ? WEB_CONTAINER_GEOMETRY : null,
          { backgroundColor: tokens.surface.inputBg, borderColor: tokens.line.container },
          containerStyle,
          disabled ? styles.disabled : null,
        ]}
      >
        {onSearchIconPress ? (
          <Button
            variant="icon-muted"
            size="icon-3xs"
            style={styles.iconButton}
            onPress={onSearchIconPress}
            hitSlop={SEARCH_ICON_HIT_SLOP}
            accessibilityLabel={accessibilityLabel ?? placeholder ?? '搜索'}
          >
            <Search size={ICON_SIZES.sm} color={tokens.text.secondary} />
          </Button>
        ) : (
          <Search size={ICON_SIZES.sm} color={tokens.text.secondary} />
        )}

        {/* input-exempt: SearchInput 组件本体,搜索框的统一供给方 */}
        <TextInput
          ref={bindInputRef}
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
          placeholderTextColor={tokens.text.tertiary}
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

        {showClear ? (
          <Button
            variant="icon-muted"
            size="icon-3xs"
            style={styles.iconButton}
            testID={clearTestID}
            onPress={handleClear}
            hitSlop={CLEAR_BUTTON_HIT_SLOP}
            accessibilityLabel={clearAriaLabel}
          >
            <X size={ICON_SIZES.sm} color={tokens.text.secondary} />
          </Button>
        ) : null}

        {trailingSlot}
      </View>
    )
  }

  return (
    <>
      {/*
        常驻搜索条:外观与面板内输入井同源(40 高 / control 圆角 / 1px line.container / inputBg),
        中间文字区就是"打开面板"的按钮 —— 全项目搜索入口只有这一个形状,没有第二种。
      */}
      {hideTrigger ? null : (
        <View
          style={[
            styles.container,
            Platform.OS === 'web' ? WEB_CONTAINER_GEOMETRY : null,
            { backgroundColor: tokens.surface.inputBg, borderColor: tokens.line.container },
            containerStyle,
            disabled ? styles.disabled : null,
            // 面板开着时这条让位:屏幕上只留面板里那一个搜索井,不出现两个一样的框
            panelOpen ? styles.triggerHidden : null,
          ]}
          // data-search-trigger:别的搜索框打开面板时,靠它把这一条也一起收起来
          {...(Platform.OS === 'web' ? ({ dataSet: { searchTrigger: '' } } as object) : null)}
        >
          {onSearchIconPress ? (
            <Button
              variant="icon-muted"
              size="icon-3xs"
              style={styles.iconButton}
              onPress={onSearchIconPress}
              hitSlop={SEARCH_ICON_HIT_SLOP}
              accessibilityLabel={accessibilityLabel ?? placeholder ?? '搜索'}
            >
              <Search size={ICON_SIZES.sm} color={tokens.text.secondary} />
            </Button>
          ) : null}

          <Tappable
            style={styles.triggerArea}
            onPress={() => setPanelOpen(true)}
            disabled={disabled}
            accessibilityRole="button"
            accessibilityLabel={accessibilityLabel ?? placeholder ?? '搜索'}
          >
            {onSearchIconPress ? null : (
              <Search size={ICON_SIZES.md} color={tokens.text.secondary} />
            )}
            <Text
              numberOfLines={1}
              style={[
                styles.triggerText,
                { color: value ? tokens.text.primary : tokens.text.secondary },
              ]}
            >
              {value || placeholder || ''}
            </Text>
          </Tappable>

          {showClear ? (
            <Button
              variant="icon-muted"
              size="icon-3xs"
              style={styles.iconButton}
              testID={clearTestID}
              onPress={handleClear}
              hitSlop={CLEAR_BUTTON_HIT_SLOP}
              accessibilityLabel={clearAriaLabel}
            >
              <X size={ICON_SIZES.sm} color={tokens.text.secondary} />
            </Button>
          ) : null}

          {voiceEnabled ? (
            <Button
              variant="icon-muted"
              size="icon-sm"
              style={[
                styles.voiceToggleButton,
                Platform.OS === 'web' ? WEB_VOICE_BUTTON_GEOMETRY : null,
              ]}
              onPress={() => {
                setPanelOpen(true)
                if (!isVoiceMode) handleToggleVoiceMode()
              }}
              hitSlop={VOICE_TOGGLE_HIT_SLOP}
              accessibilityLabel={isVoiceMode ? '切换键盘输入' : '切换语音输入'}
            >
              {isVoiceMode ? (
                <Keyboard size={ICON_SIZES.md} color={tokens.brand.DEFAULT} />
              ) : (
                <Mic size={ICON_SIZES.md} color={tokens.text.secondary} />
              )}
            </Button>
          ) : null}

          {trailingSlot}
        </View>
      )}

      {/*
        搜索面板:从顶部滑下的居中独立小卡片。
        遮罩用 dim(压暗外围):透明遮罩时卡片四周直接贴着页面,亮底/暗底都糊成"一圈白/一圈黑";
        压暗后外面是统一的一层暗,卡片自己浮起来才成立。0.4/0.6 的压暗仍能看见列表大致形态。
      */}
      <Sheet
        open={panelOpen}
        onOpenChange={setPanelOpen}
        side="top"
        scroll={false}
        contentGap={false}
        showHandle={false}
        overlay="dim"
        floatingWidth={PANEL_FLOATING_WIDTH}
        colorScheme={colorScheme}
      >
        <View style={styles.panelBody}>
          <View style={styles.panelRow}>
            <View
              style={[
                // 面板输入行(2026-12-19 第 12 轮重做):无描边、无底色、无圆角井,与卡片同底。
                // 第 11 轮的浅灰圆角井(亮 #EBEBEB/暗 #262626)被李总否掉「还是不好看」:
                // 卡片里再嵌一个灰块就是"里一圈",暗档更明显。这一轮去掉填充,靠 44 高让位、
                // 20 放大镜 + 17 大字 + 20 内容线把输入区立成主角(命令面板式),不再层层套框。
                styles.panelInputArea,
                Platform.OS === 'web' ? WEB_PANEL_INPUT_AREA_GEOMETRY : null,
                // containerStyle 只服务页面里的常驻触发条(页内布局/高度/占位);
                // 面板输入行是全端唯一视觉源,不接受页面覆盖 —— 否则 RN 页面传进来的
                // 40/48 高、底色、圆角、描边会把面板里的无框 17 号输入行又带偏成第二套样式。
                disabled ? styles.disabled : null,
              ]}
            >
              {onSearchIconPress ? (
                <Button
                  variant="icon-muted"
                  size="icon-xl"
                  style={styles.iconButton}
                  onPress={onSearchIconPress}
                  hitSlop={SEARCH_ICON_HIT_SLOP}
                  accessibilityLabel={accessibilityLabel ?? placeholder ?? '搜索'}
                >
                  <Search size={ICON_SIZES.xl} color={tokens.text.secondary} />
                </Button>
              ) : (
                <Search size={ICON_SIZES.xl} color={tokens.text.secondary} />
              )}

              {isVoiceMode ? (
                <Tappable
                  style={[
                    styles.voiceArea,
                    isRecording
                      ? {
                          backgroundColor: tokens.success.lightest,
                          borderWidth: STROKE_WIDTH.base,
                          borderColor: tokens.line.selected,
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
                  ref={bindInputRef}
                  testID={testID}
                  style={[
                    styles.input,
                    styles.panelInput,
                    { color: tokens.text.primary },
                    Platform.OS === 'web' ? WEB_INPUT_STYLE : null,
                  ]}
                  value={value}
                  onChangeText={onChangeText}
                  placeholder={placeholder}
                  maxLength={maxLength}
                  accessibilityLabel={accessibilityLabel ?? placeholder}
                  placeholderTextColor={tokens.text.tertiary}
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
                <Button
                  variant="icon-muted"
                  size="icon-sm"
                  style={styles.iconButton}
                  testID={clearTestID}
                  onPress={handleClear}
                  hitSlop={CLEAR_BUTTON_HIT_SLOP}
                  accessibilityLabel={clearAriaLabel}
                >
                  <X size={ICON_SIZES.md} color={tokens.text.secondary} />
                </Button>
              ) : null}

              {voiceEnabled ? (
                <Button
                  variant="icon-muted"
                  size="icon-sm"
                  style={[
                    styles.voiceToggleButton,
                    Platform.OS === 'web' ? WEB_VOICE_BUTTON_GEOMETRY : null,
                  ]}
                  onPress={handleToggleVoiceMode}
                  hitSlop={VOICE_TOGGLE_HIT_SLOP}
                  accessibilityLabel={isVoiceMode ? '切换键盘输入' : '切换语音输入'}
                >
                  {isVoiceMode ? (
                    <Keyboard size={ICON_SIZES.md} color={tokens.brand.DEFAULT} />
                  ) : (
                    <Mic size={ICON_SIZES.md} color={tokens.text.secondary} />
                  )}
                </Button>
              ) : null}

              {trailingSlot}
            </View>
            {/* button-exempt: 面板取消沿用既有 32 高布局与 Web 悬停浅底反馈，其余外观走 Button ghost/sm */}
            <Button
              variant="ghost"
              size="sm"
              style={[
                styles.panelClose,
                // Web hover 反馈:悬停时给一层浅底(按压反馈由 Button 的 active:opacity-60 承担)
                closeHovered && Platform.OS === 'web'
                  ? { backgroundColor: tokens.surface.muted }
                  : null,
              ]}
              onPress={() => setPanelOpen(false)}
              onHoverIn={() => setCloseHovered(true)}
              onHoverOut={() => setCloseHovered(false)}
              accessibilityLabel="关闭搜索"
            >
              <Text style={[styles.panelCloseText, { color: tokens.text.secondary }]}>取消</Text>
            </Button>
          </View>
          {/* 2026-12-19 李总:面板里不许有任何分割线 —— 原 panelDivider 发丝线已删。
              输入行与列表只靠留白 + 字号层级分层(能用间距分,不用线、不用底色块)。 */}
          {panelExtra ? <View style={styles.panelExtra}>{panelExtra}</View> : null}
          {/* 键盘提示:面板是浮层,Esc 能收、方向键能在列表里走 —— 只写真的能按的键。
              RN 端没有物理键盘,不渲染这段。 */}
          {panelExtra && Platform.OS === 'web' ? (
            <View style={styles.panelFooter}>
              {hintSegments ? (
                hintSegments.map((segment) => (
                  <View key={segment.key} style={styles.hintSegment}>
                    <View style={[styles.kbdCap, { backgroundColor: tokens.surface.bg }]}>
                      <Text style={[styles.kbdText, { color: tokens.text.secondary }]}>
                        {segment.key}
                      </Text>
                    </View>
                    <Text style={[styles.panelFooterText, { color: tokens.text.secondary }]}>
                      {segment.label}
                    </Text>
                  </View>
                ))
              ) : (
                <Text style={[styles.panelFooterText, { color: tokens.text.secondary }]}>
                  {panelHint ?? DEFAULT_PANEL_HINT}
                </Text>
              )}
            </View>
          ) : null}
        </View>
      </Sheet>
    </>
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
    // 实际描边一律由调用点注主题色(见渲染处 { borderColor: tokens.line.container })。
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
  // 常驻搜索条里的"打开面板"热区:整条中段,视觉与输入井一致,只是中间是文字不是输入框
  triggerArea: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'stretch',
    gap: CONTAINER_GAP,
  },
  triggerText: {
    flex: 1,
    fontSize: INPUT_FONT_SIZE,
  },
  // 面板开着时页面里的搜索条让位(占位保留,布局不跳),同时不吃指针事件
  triggerHidden: {
    opacity: 0,
    pointerEvents: 'none',
  },
  // 面板竖排容器:面板本身已是居中的固定宽小卡片,内容铺满它即可
  panelBody: {
    width: '100%',
    flexDirection: 'column',
    gap: 0,
  },
  // 列表与底栏:Sheet 浮空卡四周自留 16,这里统一补 4 —— 与输入行一起落在距卡片边 20 的内容线上
  // (标题、词条、清空、取消、底栏提示的左右边缘同一条线,2026-12-19 第 12 轮实测对齐)。
  panelExtra: {
    width: '100%',
    marginTop: rnSpacing['sm-loose'],
    paddingHorizontal: rnSpacing.xs,
  },
  panelFooter: {
    paddingTop: rnSpacing.sm,
    paddingHorizontal: rnSpacing.xs,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: rnSpacing.md,
  },
  hintSegment: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: rnSpacing.xs,
  },
  // 键帽:18 高小圆角浅底(tokens.surface.bg),与卡片底错开一档,像键盘上的那一颗键
  kbdCap: {
    minWidth: rnSpacing['2xs'] * 9,
    height: rnSpacing['2xs'] * 9,
    paddingHorizontal: rnSpacing.xs,
    borderRadius: rnRadiusFor.tiny,
    alignItems: 'center',
    justifyContent: 'center',
  },
  kbdText: {
    fontSize: rnType.badge.size,
    lineHeight: rnType.badge.lineHeight,
    fontWeight: FONT_WEIGHTS.medium,
  },
  panelFooterText: {
    fontSize: rnType.caption.size,
    letterSpacing: TYPE_TRACKING.field,
  },
  panelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: CONTAINER_GAP,
    // Sheet 浮空卡四周自留 16,这里再补 2 上/2 下 + 4 左右:输入行距卡片上沿 18、左右落 20 内容线
    paddingTop: rnSpacing['2xs'],
    paddingBottom: rnSpacing['2xs'],
    paddingHorizontal: rnSpacing.xs,
  },
  panelInputArea: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    // 无框无填充:输入区不再套灰底圆角井(2026-12-19 第 12 轮),与卡片同底;
    // 内距交给 panelRow 的 20 内容线,放大镜直接起点对齐列表标题。
    height: PANEL_ROW_HEIGHT,
    paddingHorizontal: 0,
    borderWidth: 0,
    backgroundColor: 'transparent',
    gap: CONTAINER_GAP,
  },
  panelInput: {
    fontSize: rnType.titleLg.size,
  },
  panelClose: {
    height: rnControlHeight.compact,
    minWidth: rnControlHeight.compact,
    alignItems: 'center',
    justifyContent: 'center',
    // 文字右缘对齐列表「清空」/底栏提示的 20 内容线;悬停底向外多留 4 作呼吸(仍距卡片边 16)
    paddingHorizontal: rnSpacing.xs,
    marginRight: -rnSpacing.xs,
    borderRadius: rnRadiusFor.control,
  },
  panelCloseText: {
    fontSize: rnType.body.size,
    fontWeight: FONT_WEIGHTS.medium,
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
