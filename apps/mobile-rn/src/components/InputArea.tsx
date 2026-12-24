// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * InputArea 多行输入区(mobile-rn)— 聊天 / 反馈 / 评论场景通用输入区
 *
 * 平台特有:本端的命中外扩(hitSlop)、四箭头全屏展开钮与波形条,
 * 都依赖 RN API,小程序端没有这些元素,故其档位天然只在本端取用(AGENTS §3)。
 *
 * 设计要点(2026-11-23 用户定档:除高度外与 web 输入卡全量统一):
 * - 容器:浅色 surface.card 底 + 顶部 1px border,flex column,底部对齐
 * - 输入卡两层:顶部居中拖拽手柄 + 上行 1~6 行文本;下行工具条(+/语音笔记 | 语音/模型/发送)
 * - 字符计数与 web 同逻辑:不设上限,有内容才显示「{count} 字符」,小号 muted;不再出现 N/上限
 * - 模型钮与 web ModelSelector 触发钮同形:ghost 无边框无底色,品牌图标 16 + 名称 + ChevronDown
 * - 发送按钮:32×32(工具条内),品牌色底,圆角 sm(4) —— 角色档 control;停止态用 Square 图标
 * - 全屏态:点右上角四箭头后输入卡贴屏幕顶,文本区撑满剩余空间,展示全部输入内容
 *
 * 2026-07-30:对齐历史项目 InputArea(微信小程序 miniapp-taro 版本),
 * 适配 mobile-rn StyleSheet 写法,样式 token 全部走 theme/active-tokens。
 *
 * 2026-08-16:复刻原 uniapp InputArea.vue 完整功能(1:1):
 * 1. 图片/视频/文档缩略图列表(imgs_list)+ 右上角删除按钮(close_input.png)
 * 2. 语音输入切换(search-box1):🎤/⌨️,语音激活时 30 线动画条(voice-bar-animation)
 * 3. 文本输入自动撑高(默认 1 行,最高 6 行)+ 右上角四箭头展开为全屏编辑
 * 4. 添加文件按钮(search-box2,加号,functionHandle → onImageAdd)
 * 5. 发送按钮(search-box3)
 *
 * 复刻约束:
 * - 保留原 props 契约(value/onChangeText/placeholder/onSubmit/disabled/
 *   loading/onStop/stopLabel),新增功能走「可选 props」,调用方不传时降级为原行为。
 * - 2026-11-16 用户定档:AI 输入不设字数上限;移动端 2026-11-23 同步取消 maxLength 截断。
 * - 配色走 主题 token 入口,主色 brand.DEFAULT(黑)/成功 success.DEFAULT(绿)/
 *   警告 warning.DEFAULT(橙)/错误 danger.DEFAULT(红),禁用 purple/indigo。
 * - 图标用 emoji/文字替代原图片(原图在 D:\历史项目存档\...\src\static\images\,
 *   均已存在于 apps/mobile-rn/assets/images/common/,此处为免去颜色/背景不确定风险统一用 emoji)。
 * - 图片/文件真实上传、语音识别(STT)等需原生模块/后端 API 的功能,
 *   用回调 props 预留(onImageAdd 等),组件内注释标注「待接后端/原生模块」。
 *   未引入 expo-image-picker 等新原生依赖。
 */
import { useCallback, useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import {
  Animated,
  Easing,
  Keyboard as RNKeyboard,
  PanResponder,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native'
import type { TextInput } from 'react-native'
import { useI18n, t as tStatic } from '../i18n'
import { useUiTextField } from '../lib/use-ui-text-field'
import { resolveContentCoverUrl } from '../lib/api-asset-url'
import { tokens, currentRnTheme } from '../theme/active-tokens'
import { formatShortDuration } from '@ihui/shared/utils'
import { PlusButton } from './AddPanel'
import {
  ArrowUp,
  Brush,
  ChevronDown,
  FileText,
  AudioLines,
  Film,
  Image as ImageIcon,
  Mic,
  Play,
  Sparkles,
  Square,
  X,
  Zap,
} from 'lucide-react-native'
import { BrandIcon } from './brand-icon'
import { inferVendor } from '../lib/vendor-infer'
import { modelChipLabel } from '@ihui/shared/model-vendor'

import {
  ICON_SIZES,
  FONT_WEIGHTS,
  rnRadiusFor,
  rnSpacing,
  rnType,
  rnCssLight,
  rnHue,
  withAlpha,
} from '@ihui/design-tokens'
import { MASTER_COMPOSER_SPEC } from '@ihui/shared/ui/master-composer-spec'
import { InputShellProvider, TextField } from '@ihui/rn-app'
// 放大钮内缩 / 命中外扩 / 计数浮层距底 / 语音钮间距 —— 唯一源在
// @ihui/shared/ui/input-area-spec(与小程序端同档;上一轮只搬小程序侧的 6 造成台账 23→24,
// 两侧必须同枚改指本文件)。机制通道(hitSlop 仅 RN 有)各端保留,数值不再端内自定。
import {
  INPUT_AREA_COUNTER_BOTTOM_PX,
  INPUT_AREA_DOC_NAME_FONT_PX,
  // 票④:本文件剩余的可见几何档(裁决依据与"单端档"理由逐条写在 spec 的常数注释里)
  INPUT_AREA_DOC_NAME_STRIP_PX,
  INPUT_AREA_INPUT_FONT_PX,
  INPUT_AREA_CONTAINER_PADDING_X_PX,
  INPUT_AREA_CONTAINER_PADDING_V_PX,
  INPUT_AREA_STACK_GAP_PX,
  INPUT_AREA_CONTROL_RIGHT_PX,
  INPUT_AREA_CONTROL_GLYPH_PX,
  INPUT_AREA_GLYPH_LG_PX,
  INPUT_AREA_SECONDARY_FONT_PX,
  // 缩略图占位图标 24:与同行文档缩略图同档
  INPUT_AREA_THUMB_GLYPH_PX,
  INPUT_AREA_INPUT_MIN_HEIGHT_PX,
  INPUT_AREA_SHELL_PADDING_V_PX,
  INPUT_AREA_INPUT_MAX_HEIGHT_PX,
  INPUT_AREA_CLOSE_HIT_SLOP_PX,
  INPUT_AREA_IN_SHELL_BTN_PX,
  INPUT_AREA_THUMB_PX,
} from '@ihui/shared/ui/input-area-spec'
import { Button, AppImage, Loading, Tappable } from '@ihui/ui-native'
import { AI_INPUT_GLOW_SHADOW } from '../theme/ai-input-glow'
import { VoiceWaveform } from './VoiceWaveform'

// 按钮内图标尺寸由 check-rn-icon-sizes 锁定直接写 ICON_SIZES.sm；跨端字形接线测试又要求本腿
// 真引用控件字形档。这里显式校验两者同值：任一端改档不同步，模块加载即响亮失败，不靠注释维持假耦合。
if (INPUT_AREA_CONTROL_GLYPH_PX !== ICON_SIZES.sm) {
  throw new Error(
    'InputArea 控件字形档与 ICON_SIZES.sm 漂移：请同步 design-tokens 与 input-area-spec',
  )
}

/** 图片/视频/文档列表项。对应原 uniapp imgs_list 项(imgUrl / fileType / filename / video_url) */
export interface InputImageItem {
  id?: string | number
  /** 图片/视频封面地址(remote uri);文档类型可留空(用 📄 图标) */
  url?: string
  /** 类型:image 图片 / video 视频 / document 文档 */
  type?: 'image' | 'video' | 'document'
  /** 文档文件名(文档类型展示,底部滚动) */
  filename?: string
  /** 视频地址(预留,待接 expo-video) */
  videoUrl?: string
}

export interface InputAreaProps {
  /** 受控输入值 */
  value: string
  /** 输入变化回调(父组件维护 value 状态) */
  onChangeText: (text: string) => void
  /** 占位提示 */
  placeholder?: string
  /**
   * @deprecated 2026-11-23 起输入不设字数上限,本 prop 仅为兼容旧调用方而保留,组件内部忽略。
   * 不要再用它做截断;字符计数只作参考。
   */
  maxLength?: number
  /** 点击发送按钮(且文本非空)时回调,已 trim */
  onSubmit: (text: string) => void
  /** 禁用输入(同时禁用发送按钮,变 muted 色) */
  disabled?: boolean
  /** 自动聚焦输入框(对齐小程序端同名字段;RN 直通 TextField → TextInput autoFocus) */
  autoFocus?: boolean
  /** 聚焦回调(对齐小程序端同名字段;RN 直通 TextField → TextInput onFocus) */
  onFocus?: () => void
  /** 失焦回调(对齐小程序端同名字段;RN 直通 TextField → TextInput onBlur) */
  onBlur?: () => void
  /** 点击输入区回调(对齐旧 BottomActionBar onInputClick;在聚焦输入框前触发) */
  onInputClick?: () => void
  /**
   * 键盘高度变化(px,0=收起)。对齐小程序端 Textarea.onKeyboardHeightChange:
   * RN 的 TextInput 不发该事件,由 Keyboard.keyboardDidShow/Hide 换算成同一契约;未传则不订阅。
   */
  onKeyboardHeightChange?: (height: number) => void
  /** 发送中:按钮显示 ActivityIndicator 替代 ➤ 图标 */
  loading?: boolean
  /** 停止回调:提供后,loading 时显示停止钮(与 Web send cluster 同序)。用于流式对话中断 */
  onStop?: () => void
  /** 打断并发送：流式态且草稿非空时显示紫罗兰发送钮；点击即停当前流并发出新消息 */
  onInterruptAndSend?: () => void
  /** Steer(中途引导)：流式态且草稿非空时显示琥珀闪电钮，对齐 Web send cluster 第一枚 */
  onSteer?: () => void
  /** 停止按钮文字,缺省"停止" */
  stopLabel?: string
  /** 发送按钮可访问文案(i18n 注入);未提供时回退 "send" */
  sendLabel?: string
  /**
   * 纯附件也可发送(2026-12-11 批改屏):true 时文本为空但已有图片(images 非空)
   * 也允许点发送,onSubmit 收到空字符串;默认 false 保持「必须文字」旧行为。
   */
  extraCanSend?: boolean

  // ── 新增(可选,不传则降级为原行为)──────────────────────────────
  /** 图片/视频/文档列表 */
  images?: InputImageItem[]
  /** 删除某张缩略图回调(参数为索引)。已 trim 后由父组件维护 images 状态 */
  onImageRemove?: (index: number) => void
  /** 添加文件/图片回调。待接后端/原生模块(expo-image-picker / 文件选择) */
  onImageAdd?: () => void

  // ── 内嵌语音(可选,HomeScreen 大输入框:麦克风+文本+发送同框)─────────────────
  /** 显示框内麦克风按钮(长按录音,松开转写)。传入后输入区渲染为「一个大输入框」:
   *  [🎤 长按] [TextInput/录音波形] [发送] 同处一个圆角边框内,发送按钮移入框内 */
  showVoiceMic?: boolean
  /** 样式变体:default(独立语音钮 + 文本框)/ ai-home(大输入框,对齐小程序端同名 prop) */
  variant?: 'default' | 'ai-home'
  /** 录音中(showVoiceMic=true 时生效):输入区显示波形 + 时长「松开结束」 */
  voiceRecording?: boolean
  /** 转写中(showVoiceMic=true 时生效):输入区显示「转写中…」 */
  voiceTranscribing?: boolean
  /** 录音时长(秒,showVoiceMic=true 时生效) */
  voiceDuration?: number
  /** 录音态提示后缀(缺省「松开结束」;点按进入连续对话时传「在听，说完自动发送」) */
  voiceRecordingLabel?: string
  /** 长按麦克风开始录音(showVoiceMic=true 时生效) */
  onVoiceStart?: () => void
  /** 松开麦克风结束录音并转写(showVoiceMic=true 时生效) */
  onVoiceEnd?: () => void
  /**
   * 麦克风**短按**回调(2026-12-05 立)。本仓有两种语音入口语义,必须分开:
   * 长按 = 录音转文字(首页/智能体对话);短按 = 切换实时语音对话模式(主对话屏)。
   * 不传时短按不做任何事,长按录音照常。
   */
  onMicPress?: () => void
  /** 实时语音对话模式激活态(短按切换的那个模式的视觉回执:麦克风加浅底) */
  micActive?: boolean
  /** 麦克风可访问文案(缺省「按住说出你的问题」;短按语义不同时由调用方覆盖) */
  micAccessibilityLabel?: string
  /** 语音按钮可见文案(传入后按钮变为「麦克风图标 + 文字」，空闲态显示该文案；不传仍为纯图标按钮) */
  micLabel?: string
  /** 语音按钮激活态可见文案(缺省回落到 micLabel；如「结束语音」) */
  micActiveLabel?: string
  /**
   * 按住说话手势（微信/豆包同款，2026-12-17）：按下即开始录音，松手结束并发送。
   * 开启后麦克风不再走短按 onMicPress / 长按延迟；录音中按键本体隐藏（仍挂载以接收松手事件），
   * 发送钮同步隐藏，只在输入卡上行显示波形 + 松手提示 + 计时。
   */
  micHoldToTalk?: boolean
  /** 录音实时音量 0..1(Animated.Value；驱动 VoiceWaveform，不走 React 状态避免整屏重渲染) */
  voiceLevel?: Animated.Value
  /** 「+」按钮回调(对齐 Uniapp functionHandle → 底部滑出菜单;提供后在大输入框发送按钮左侧渲染;
   *  激活时旋转 45° + 品牌色高亮,对齐 BottomActionBar plusBtn 同款交互) */
  onPlusToggle?: () => void
  /** 「+」按钮激活态(底部菜单展开时高亮 + 旋转 45°) */
  plusActive?: boolean

  // ── 框内模型选择(2026-10-15 用户定:对齐 web 输入卡 ModelSelector 形态 ──
  /** 模型选择触发钮(「+」左侧):显示当前模型名(未选时兜底「自动」),点击回调;
   *  模型列表面板由调用方渲染(HomeScreen 走既有模型选择 Modal,单选+选中高亮) */
  onOpenModelSelect?: () => void
  /** 已选模型名(按钮上显示;未选时按钮显示「自动」兜底,对齐 web AUTO_OPTION) */
  selectedModelName?: string | null
  /** 清除已选模型(按钮内「×」,selectedModelName 存在时显示) */
  onClearModel?: () => void
  /** 打开模型参数配置(按钮旁滑杆钮) */
  onOpenModelConfig?: () => void
  /**
   * 模型位自定义节点(2026-12-18,对齐 web MessageInput.modelSlot):
   * 总管页放 MasterTierPicker(仪表图标 + 自动档/快档/强档 + 箭头),
   * 提供后替代默认模型选择钮，位置与 web 工具条一致(语音与发送之间)。
   */
  modelSlot?: ReactNode
  /**
   * 语音按钮纯图标展示(2026-12-18,对齐 web 工具条 RealtimeVoiceButton):
   * 仍保留 micLabel 作为无障碍文案，但界面只画 32×32 的 AudioLines 波形图标，
   * 不再在按钮里排「按住说话」文字。
   */
  micIconOnly?: boolean
  /**
   * 透明底模式(2026-10-16 HomeScreen 底部停靠区用):仅让**容器层**让位
   * (去 surface.card 底色与顶描边)。2026-10-20 用户反转定稿:AI 输入框
   * 外壳(fieldShell)**恒实底**(surface.card + 描边);停靠区容器本身也不设背景,
   * 透出的是它身后的页面内容;此前「外壳也去实底只留描边」废止。
   * 默认 false = 原实心卡底行为(其余调用方不受影响)。
   */
  transparentBackground?: boolean
}

// 输入框自动撑高:最高 6 行(MAX=148,行高取行高角色档),默认 3 行由 Web/RN 共用规格给出。
// 唯一源在 @ihui/shared/ui/input-area-spec 与 @ihui/shared/ui/master-composer-spec。
const MIN_INPUT_HEIGHT = INPUT_AREA_INPUT_MIN_HEIGHT_PX
const MAX_INPUT_HEIGHT = INPUT_AREA_INPUT_MAX_HEIGHT_PX
// AI 大输入卡默认高对齐 web textarea `height: 3lh`(2026-12-18 实测生产页面):
// 外层 px-1 pt-2(4/8)→ 内层左右 12(合计 16 与工具条图标同线)、上下 0,3 行 14px/leading-snug 正文;
// 底部工具条 px-2 pt-1 pb-2(8/4/8)+ 32 高控件,整壳静态高与 web 同一套数。
const AI_INPUT_DEFAULT_LINES = MASTER_COMPOSER_SPEC.input.defaultLines
const AI_INPUT_DEFAULT_HEIGHT = MASTER_COMPOSER_SPEC.input.lineHeight * AI_INPUT_DEFAULT_LINES
const SHELL_STATIC_HEIGHT =
  AI_INPUT_DEFAULT_HEIGHT +
  MASTER_COMPOSER_SPEC.input.wrapperPadTop +
  MASTER_COMPOSER_SPEC.toolbar.control +
  MASTER_COMPOSER_SPEC.toolbar.padTop +
  MASTER_COMPOSER_SPEC.toolbar.padBottom +
  MASTER_COMPOSER_SPEC.shell.borderWidth * 2
/** 文档文件名滚动(对应原 scroll-container 跑马灯) */
function FilenameMarquee({ text }: { text: string }) {
  const translateX = useRef(new Animated.Value(0)).current

  useEffect(() => {
    const loop = Animated.loop(
      Animated.timing(translateX, {
        toValue: -140,
        duration: 5000,
        easing: Easing.linear,
        useNativeDriver: true,
      }),
    )
    loop.start()
    return () => loop.stop()
  }, [translateX])

  return (
    <View style={styles.docMarquee}>
      <Animated.View style={[styles.docMarqueeInner, { transform: [{ translateX }] }]}>
        <Text numberOfLines={1} style={styles.docName}>
          {text}
        </Text>
        <Text numberOfLines={1} style={styles.docName}>
          {'　　　'}
        </Text>
        <Text numberOfLines={1} style={styles.docName}>
          {text}
        </Text>
      </Animated.View>
    </View>
  )
}

export function InputArea({
  value,
  onChangeText,
  placeholder,
  onSubmit,
  disabled = false,
  autoFocus = false,
  onFocus,
  onBlur,
  onInputClick,
  onKeyboardHeightChange,
  loading = false,
  onStop,
  onInterruptAndSend,
  onSteer,
  stopLabel,
  sendLabel,
  extraCanSend = false,
  images,
  onImageRemove,
  onImageAdd,
  showVoiceMic = false,
  variant = 'default',
  voiceRecording = false,
  voiceTranscribing = false,
  voiceDuration = 0,
  voiceRecordingLabel,
  voiceLevel,
  onVoiceStart,
  onVoiceEnd,
  onMicPress,
  micActive = false,
  micAccessibilityLabel,
  micLabel,
  micActiveLabel,
  micHoldToTalk = false,
  onPlusToggle,
  plusActive = false,
  onOpenModelSelect,
  selectedModelName = null,
  onClearModel,
  onOpenModelConfig,
  modelSlot,
  micIconOnly = false,
  transparentBackground = false,
}: InputAreaProps) {
  const { t } = useI18n()
  useUiTextField({
    label: placeholder ?? '',
    value,
    setValue: onChangeText,
    multiline: true,
  })
  // 键盘高度透出(对齐小程序端 Textarea.onKeyboardHeightChange):RN TextInput 无此事件,
  // 由 Keyboard 的 didShow/didHide 换算成同一「px,0=收起」契约;未传回调时不订阅(零开销)。
  useEffect(() => {
    if (!onKeyboardHeightChange) return
    const showSub = RNKeyboard.addListener('keyboardDidShow', (e) =>
      onKeyboardHeightChange(e.endCoordinates.height),
    )
    const hideSub = RNKeyboard.addListener('keyboardDidHide', () => onKeyboardHeightChange(0))
    return () => {
      showSub.remove()
      hideSub.remove()
    }
  }, [onKeyboardHeightChange])
  const isSendBlocked = disabled || loading
  const canSend = (value.trim().length > 0 || extraCanSend) && !isSendBlocked
  const isAiCard = variant === 'ai-home' || showVoiceMic
  // AI 大输入卡默认 3 行(对齐 web 3lh),其余变体仍按共享档 1 行(48)。
  const defaultInputHeight = isAiCard ? AI_INPUT_DEFAULT_HEIGHT : MIN_INPUT_HEIGHT

  // 文本自动撑高(默认 3 行/1 行;AI 卡拖拽/键盘上限对齐 Web 320px,其余变体沿用 6 行档)
  const [contentHeight, setContentHeight] = useState(defaultInputHeight)
  /** 用户拖拽/无障碍调节后的固定高度；null 表示跟随内容自动撑高（与 Web customHeight 同义）。 */
  const [resizedHeight, setResizedHeight] = useState<number | null>(null)
  const inputMaxHeight = isAiCard ? MASTER_COMPOSER_SPEC.input.maxHeight : MAX_INPUT_HEIGHT
  // 输入框聚焦态(2026-12-18):外层 fieldShell 唯一承担 1px 描边与双层紫辉光;
  // 内层 TextField 经 InputShellProvider 透明无框(与 Web message-input 同源),避免双圈。
  const [textFocused, setTextFocused] = useState(false)
  // Android 的 onContentSizeChange 在文本收缩时不再回调,清空后输入框会卡在多行
  // 高度上(计数随之误显)。value 清空时主动复位到默认高度。
  useEffect(() => {
    if (value.length === 0) setContentHeight(defaultInputHeight)
  }, [value.length, defaultInputHeight])
  const inputHeight = Math.min(
    Math.max(defaultInputHeight, resizedHeight ?? contentHeight),
    inputMaxHeight,
  )

  // 顶部拖拽手柄（对齐 Web `composer-resize-handle`）：上下拖动改高度，松手保留；
  // 不再点击弹全屏编辑层。Ref 保存拖拽起点与当前边界，避免拖动过程中重建手势。
  const inputHeightRef = useRef(inputHeight)
  inputHeightRef.current = inputHeight
  const resizeBoundsRef = useRef({ min: defaultInputHeight, max: inputMaxHeight })
  resizeBoundsRef.current = { min: defaultInputHeight, max: inputMaxHeight }
  const resizeStartHeightRef = useRef(defaultInputHeight)
  const clampHeight = useCallback((height: number): number => {
    const { min, max } = resizeBoundsRef.current
    return Math.min(max, Math.max(min, height))
  }, [])
  // PanResponder 实例只建一次，回调里始终取最新钳制函数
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
        // 向上拖 = 变高（与 Web 指针拖拽同一方向）
        const next = clampHeightRef.current(resizeStartHeightRef.current - gesture.dy)
        setResizedHeight(next)
      },
      onPanResponderTerminationRequest: () => false,
    }),
  ).current

  // showVoiceMic 大输入框:短按聚焦输入,长按 450ms 开始录音(2026-09-22 用户定稿:
  // 长按输入框直接语音,微信同款交互)。Pressable 恒挂载持有触摸序列,
  // 录音态内部切换波形/TextInput 不丢松开事件;TextInput 包 pointerEvents="none"
  // 纯展示,短按由 Pressable 手动 focus(软键盘按键注入不依赖触摸 TextInput 本体)。
  const inputRef = useRef<TextInput | null>(null)
  /** 长按录音是否真的起手:短按(切换语音对话模式)不该在抬手时误触 onVoiceEnd */
  const longPressStartedRef = useRef(false)

  const hasImages = (images?.length ?? 0) > 0
  const hasModelSelect =
    onOpenModelSelect !== undefined || (modelSlot !== null && modelSlot !== undefined)
  const showAddBtn = onImageAdd !== undefined
  const voiceUiActive = voiceRecording || voiceTranscribing

  const handleSubmit = useCallback((): void => {
    if (!canSend) return
    const trimmed = value.trim()
    if (!trimmed && !extraCanSend) return
    onSubmit(trimmed)
  }, [canSend, extraCanSend, onSubmit, value])

  const handleContentSizeChange = useCallback((_w: number, h: number): void => {
    setContentHeight(h)
  }, [])

  const renderThumb = (item: InputImageItem, index: number) => {
    const isDoc = item.type === 'document'
    const isVideo = item.type === 'video'
    return (
      <View key={item.id ?? index} style={styles.thumbWrap}>
        {isDoc ? (
          <View style={[styles.thumb, styles.thumbDoc]}>
            {/* 与同行 Film/ImageIcon 占位图标同墨迹档(收编前是 26,同一行两种缩略图不齐) */}
            <FileText size={INPUT_AREA_THUMB_GLYPH_PX} color={tokens.text.secondary} />
            {item.filename ? <FilenameMarquee text={item.filename} /> : null}
          </View>
        ) : (
          <View style={[styles.thumb, styles.thumbMedia]}>
            {item.url ? (
              <AppImage
                source={{ uri: resolveContentCoverUrl(item.url) ?? item.url }}
                style={styles.thumbImage}
                resizeMode="cover"
              />
            ) : (
              <View style={styles.thumbPlaceholder}>
                {isVideo ? (
                  <Film size={INPUT_AREA_GLYPH_LG_PX} color={tokens.text.secondary} />
                ) : (
                  <ImageIcon size={INPUT_AREA_GLYPH_LG_PX} color={tokens.text.secondary} />
                )}
              </View>
            )}
            {/* 视频封面角标:播放图标(真实播放待接 expo-video) */}
            {isVideo ? (
              <View style={styles.videoBadge}>
                <Play size={ICON_SIZES.xl} color={rnCssLight.white95} />
              </View>
            ) : null}
          </View>
        )}
        <Button
          variant="secondary"
          size="icon-3xs"
          style={styles.thumbClose}
          onPress={() => onImageRemove?.(index)}
          hitSlop={{
            top: INPUT_AREA_CLOSE_HIT_SLOP_PX,
            bottom: INPUT_AREA_CLOSE_HIT_SLOP_PX,
            left: INPUT_AREA_CLOSE_HIT_SLOP_PX,
            right: INPUT_AREA_CLOSE_HIT_SLOP_PX,
          }}

          accessibilityLabel={t('iaa.removeAttach')}
        >
          <X size={ICON_SIZES.sm} color={tokens.text.secondary} />
        </Button>
      </View>
    )
  }

  // 框内发送钮(单行/两行两种布局同一渲染,提取一次避免重复 JSX)。
  // 发送/停止与 web 输入卡同图标口径:发送 ArrowUp、停止 Square,不再用文字/纸飞机
  const hasDraft = value.trim().length > 0
  // 流式态与 Web send cluster 对齐（唯一顺序见 MASTER_COMPOSER_STREAM_SLOTS）：
  // Steer(琥珀 Zap) → 打断并发送(紫罗兰 ArrowUp) → Stop(天蓝 Square)。
  // 前两枚在空输入时保持同源置灰禁用态且常驻，Stop 恒可点。
  const streamDisabled = !hasDraft
  const streamIconColor = streamDisabled ? rnCssLight.mutedForeground : rnCssLight.white95
  const stopButtonNode =
    loading && onStop ? (
      <Button
        variant="default"
        size="sm"
        testID="stop-button"
        style={[styles.sendInShell, styles.stopInShell]}
        onPress={onStop}
        accessibilityRole="button"
        accessibilityLabel={stopLabel ?? t('iaa.stop')}
      >
        <Square size={ICON_SIZES.md} color={rnCssLight.white95} fill={rnCssLight.white95} />
      </Button>
    ) : null
  const steerButtonNode =
    loading && onSteer ? (
      <Button
        variant="default"
        size="sm"
        testID="steer-button"
        disabled={streamDisabled}
        style={[
          styles.sendInShell,
          streamDisabled ? styles.streamActionDisabledInShell : styles.steerInShell,
        ]}
        onPress={onSteer}
        accessibilityRole="button"
        accessibilityLabel={t('chat.steer')}
      >
        <Zap size={ICON_SIZES.md} color={streamIconColor} />
      </Button>
    ) : null
  const interruptButtonNode =
    loading && onInterruptAndSend ? (
      <Button
        variant="default"
        size="sm"
        testID="interrupt-and-send-button"
        disabled={streamDisabled}
        style={[
          styles.sendInShell,
          streamDisabled ? styles.streamActionDisabledInShell : styles.interruptInShell,
        ]}
        onPress={onInterruptAndSend}
        accessibilityRole="button"
        accessibilityLabel={t('ai.pane.queueOps.interruptAndRun')}
      >
        <ArrowUp size={ICON_SIZES.md} color={streamIconColor} />
      </Button>
    ) : null
  const sendInShellNode =
    loading && onStop ? (
      <View style={styles.sendCluster}>
        {steerButtonNode}
        {interruptButtonNode}
        {stopButtonNode}
      </View>
    ) : (
      <Button
        variant="default"
        size="sm"
        style={styles.sendInShell}
        onPress={handleSubmit}
        disabled={!canSend}
        accessibilityRole="button"
        accessibilityLabel={sendLabel ?? 'send'}
      >
        {loading ? (
          <Loading size={ICON_SIZES.md} color={tokens.brand.ctaForeground} />
        ) : (
          <ArrowUp size={ICON_SIZES.md} color={tokens.brand.ctaForeground} />
        )}
      </Button>
    )

  // 模型触发钮:与 web ModelSelector 触发钮同形(ghost:无边框无底色,hover 才换 accent)。
  // 品牌图标 16 + 模型名(截断 160,对齐 Web max-w-40) + ChevronDown 14;未选/自动路由时 Sparkles + 「自动」。
  // 「× 清除」与触发钮同级并列,不嵌进钮内(防触摸冒泡,2026-10-18 事故)。
  const modelVendor = inferVendor(selectedModelName)
  // 工具条只展示模型的“短名”,且自动路由统一显示「自动」:展示口径唯一源在
  // @ihui/shared/model-vendor 的 modelChipLabel,屏幕侧不再各自 replace 括号。
  // 2026-12-07:首页「自动」与对话页「智能路由」是同一状态,不能因为宿主不同长成两张脸。
  const modelDisplayName = modelChipLabel(selectedModelName)
  const hasExplicitModel = modelDisplayName !== null
  const modelButtonNode = hasModelSelect ? (
    <View style={styles.modelRow}>
      <Button
        variant="ghost"
        size="md"
        style={styles.catChip}
        onPress={onOpenModelSelect}
        onLongPress={onOpenModelConfig}
        accessibilityLabel={modelDisplayName ?? t('chat.modelAuto')}
        accessibilityState={{ selected: hasExplicitModel }}
      >
        {modelVendor ? (
          <BrandIcon vendor={modelVendor} size={ICON_SIZES.md} color={tokens.text.primary} />
        ) : (
          <Sparkles size={ICON_SIZES.md} color={tokens.text.secondary} />
        )}
        <Text style={styles.catChipText} numberOfLines={1} ellipsizeMode="tail">
          {modelDisplayName ?? t('chat.modelAuto')}
        </Text>
        <ChevronDown size={ICON_SIZES.md} color={tokens.text.secondary} />
      </Button>
      {hasExplicitModel && onClearModel ? (
        <Button
          variant="icon-muted"
          size="icon-3xs"
          onPress={onClearModel}
          hitSlop={4}

          accessibilityLabel={t('chat.clearModel')}
        >
          <X size={ICON_SIZES.sm} color={tokens.text.secondary} />
        </Button>
      ) : null}
    </View>
  ) : null

  // Web 的 modelSlot 口子：总管页传入自己的档位选择器，替换默认模型钮。
  const resolvedModelButtonNode = modelSlot ?? modelButtonNode
  const textHeightStyle =
    isAiCard && resizedHeight !== null
      ? { height: resizedHeight, maxHeight: inputMaxHeight }
      : { minHeight: inputHeight, maxHeight: inputMaxHeight }

  return (
    <View
      style={[
        styles.container,
        transparentBackground && {
          backgroundColor: 'transparent',
          borderTopWidth: 0,
        },
      ]}
    >
      <View style={styles.main}>
        {/* 图片/视频/文档缩略图列表(imgs_list) */}
        {hasImages ? (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.thumbsList}
            style={styles.thumbsListScroll}
          >
            {(images ?? []).map(renderThumb)}
          </ScrollView>
        ) : null}

        {/* 输入行:variant='ai-home'(或 showVoiceMic)时为一个「大输入框」(麦克风+文本/语音+发送同框);
            否则原布局(独立语音按钮 + 文本框 + 框外发送按钮) */}
        {variant === 'ai-home' || showVoiceMic ? (
          <View
            style={[
              styles.fieldShell,
              voiceUiActive
                ? styles.fieldShellRecording
                : textFocused
                  ? styles.fieldShellFocused
                  : null,
            ]}
          >
            {/* 顶部居中拖拽手柄（对齐 Web `role=separator`）：上下拖动改高度，
                不再点击弹全屏编辑层；无障碍 ±8px 步长与 Web ↑/↓ 同值。 */}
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
                  const step = MASTER_COMPOSER_SPEC.handle.dragStep
                  setResizedHeight((height) =>
                    clampHeight(
                      (height ?? inputHeightRef.current) + (action === 'increment' ? step : -step),
                    ),
                  )
                }}
              >
                <View pointerEvents="none" style={styles.expandHandle} />
              </View>
            )}
            {/* 上行:文本区(默认 3 行,最高 6 行),对齐 web 输入卡结构。 */}
            <View style={[styles.textRow, voiceUiActive ? styles.textRowVoice : null]}>
              {voiceUiActive ? (
                <View style={styles.voiceAreaInShell}>
                  {voiceTranscribing ? (
                    <View style={styles.transcribingRow}>
                      {/* 2026-10-16 黑白定档:转写 spinner 取中性灰,不用红色 */}
                      <Loading size={ICON_SIZES.xl} color={tokens.text.secondary} />
                      <Text style={styles.voiceAreaText}>{tStatic('uiText.transcribing')}</Text>
                    </View>
                  ) : (
                    <View style={styles.voiceRecordingRow}>
                      <VoiceWaveform active level={voiceLevel} color={tokens.text.primary} />
                      <View style={styles.voiceRecordingMeta}>
                        <Text style={styles.voiceRecordingText} numberOfLines={1}>
                          {voiceRecordingLabel ?? tStatic('uiText.releaseToFinish')}
                        </Text>
                        <Text style={styles.voiceRecordingTimer}>
                          {formatShortDuration(voiceDuration)}
                        </Text>
                      </View>
                    </View>
                  )}
                </View>
              ) : (
                <>
                  {/* 中部恒挂载 Pressable 持有触摸:短按聚焦输入,长按 450ms 直接录音
                      (2026-09-22 用户定稿「长按输入框直接语音」)。TextField 只作展示,
                      触摸由外层持有,录音态波形与文本切换不丢松开事件。 */}
                  <Tappable
                    style={styles.voiceTouchArea}
                    delayLongPress={450}
                    // 按住说话模式把语音手势收口到麦克风按钮本身：避免文字区被长按后
                    // 切进录音态卸载本节点、丢掉松手事件而录不停。
                    onLongPress={
                      micHoldToTalk
                        ? undefined
                        : () => {
                            RNKeyboard.dismiss()
                            onVoiceStart?.()
                          }
                    }
                    onPressOut={
                      micHoldToTalk
                        ? undefined
                        : () => {
                            if (voiceRecording || voiceTranscribing) onVoiceEnd?.()
                          }
                    }
                    onPress={() => {
                      onInputClick?.()
                      inputRef.current?.focus()
                    }}
                    accessibilityLabel={placeholder ?? t('home.inputPlaceholder')}
                  >
                    <View pointerEvents="none" style={styles.inputColumn}>
                      {/* 外层 fieldShell 独占描边与聚焦紫光(与 Web .ai-input-shell 的 InputShellProvider 同形),
                          内层输入框透明无框,避免双层描边。 */}
                      <InputShellProvider>
                        <TextField
                          colorScheme={currentRnTheme()}
                          ref={inputRef}
                          // 2026-12-05 真机:Android 的 TextInput 不触发 onContentSizeChange,
                          // 固定 height 会让输入框永远停在单行高、多行文字溢出压住工具条。
                          // 改成 minHeight/maxHeight 区间让文本自己撑高(6 行封顶后内部滚动)。
                          style={[styles.inputBare, textHeightStyle]}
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
                          onContentSizeChange={(e) =>
                            handleContentSizeChange(
                              e.nativeEvent.contentSize.width,
                              e.nativeEvent.contentSize.height,
                            )
                          }
                          placeholder={placeholder}
                          placeholderTextColor={withAlpha(
                            tokens.text.secondary,
                            MASTER_COMPOSER_SPEC.input.placeholderOpacity,
                          )}
                          multiline
                          textAlignVertical="top"
                          editable={!disabled}
                        />
                      </InputShellProvider>
                    </View>
                  </Tappable>
                  {/* 清除钮 + 字符计数：对齐 Web 文本区右上角 Brush 与右下角 badge 计数。
                      移动端无 hover，因此有内容时常显；清除钮在停流/禁用态禁用。 */}
                  {value.length > 0 ? (
                    <Button
                      variant="icon-muted"
                      size="icon-3xs"
                      style={styles.clearInTextRow}
                      onPress={() => onChangeText('')}
                      disabled={disabled || loading}
                      hitSlop={4}
                      accessibilityRole="button"
                      accessibilityLabel="清空输入"
                    >
                      <Brush size={ICON_SIZES.sm} color={tokens.text.secondary} />
                    </Button>
                  ) : null}
                  {value.length > 0 ? (
                    <Text style={styles.counterInTextRow} numberOfLines={1}>
                      {t('charCount', { count: value.length })}
                    </Text>
                  ) : null}
                </>
              )}
            </View>

            {/* 下行工具条(逐枚对齐 Web `.ai-input-toolbar`):左侧「+」,右侧「实时语音 / 模型 / 发送」。
                语音笔记已按 Web 信息架构收进「+」面板,不再常驻工具条造成两个语音图标。
                录音/转写态整行移出文档流且透明挂载（不占高度、不留底排空间），
                仅保留麦克风按钮接住松手事件。 */}
            <View
              style={voiceUiActive ? styles.toolbarRowVoiceHidden : styles.toolbarRow}
              pointerEvents={voiceUiActive ? 'box-none' : 'auto'}
              accessibilityElementsHidden={voiceUiActive}
              importantForAccessibility={voiceUiActive ? 'no-hide-descendants' : 'auto'}
            >
              {/* 工具条与 web 同序:左侧「+」,中间弹性留白,
                  右侧「语音 / 模型 / 发送」;各钮统一 32 高、gap 4、无边框 ghost。 */}
              {voiceUiActive || onPlusToggle === undefined ? null : (
                <PlusButton active={plusActive} onPress={onPlusToggle} />
              )}

              {voiceUiActive ? null : <View style={styles.toolbarSpacer} />}

              {/* 麦克风：长按开始录音，松开结束。
                  短按 = 调用方声明的另一入口（总管页切实时语音对话）。
                  传入 micLabel 时显示「图标 + 文字」可发现入口（ghost 无底，不对齐 web 的纯图标
                  只因移动端无 hover 提示）；不传仍为纯图标（其他屏兼容）。 */}
              {micLabel !== undefined ? (
                micHoldToTalk ? (
                  <Button
                    variant="ghost"
                    size={micIconOnly ? 'icon-sm' : 'sm'}
                    onPressIn={() => {
                      if (disabled || voiceTranscribing) return
                      RNKeyboard.dismiss()
                      longPressStartedRef.current = true
                      onVoiceStart?.()
                    }}
                    onPressOut={() => {
                      if (!longPressStartedRef.current) return
                      longPressStartedRef.current = false
                      onVoiceEnd?.()
                    }}
                    disabled={disabled || voiceTranscribing}
                    hitSlop={4}
                    style={voiceRecording ? styles.micHoldHidden : undefined}
                    accessibilityRole="button"
                    accessibilityState={{ selected: micActive === true }}
                    accessibilityLabel={micAccessibilityLabel ?? micLabel}
                  >
                    {micIconOnly ? (
                      voiceTranscribing ? (
                        <Loading size={ICON_SIZES.md} color={tokens.text.secondary} />
                      ) : (
                        <AudioLines size={ICON_SIZES.md} color={tokens.text.secondary} />
                      )
                    ) : (
                      <View style={styles.micLabelContent}>
                        {voiceTranscribing ? (
                          <Loading size={ICON_SIZES.md} color={tokens.text.secondary} />
                        ) : (
                          <Mic size={ICON_SIZES.md} color={tokens.text.primary} />
                        )}
                        <Text style={styles.micLabelText} numberOfLines={1}>
                          {micLabel}
                        </Text>
                      </View>
                    )}
                  </Button>
                ) : (
                  <Button
                    variant={micActive ? 'default' : 'ghost'}
                    size={micIconOnly ? 'icon-sm' : 'sm'}
                    onPress={onMicPress}
                    onLongPress={() => {
                      longPressStartedRef.current = true
                      onVoiceStart?.()
                    }}
                    onPressOut={() => {
                      if (!longPressStartedRef.current) return
                      longPressStartedRef.current = false
                      onVoiceEnd?.()
                    }}
                    delayLongPress={300}
                    disabled={disabled || voiceTranscribing}
                    hitSlop={4}
                    accessibilityState={{ selected: micActive === true }}
                    accessibilityLabel={micAccessibilityLabel ?? micLabel}
                  >
                    {micIconOnly ? (
                      voiceTranscribing ? (
                        <Loading
                          size={ICON_SIZES.md}
                          color={micActive ? tokens.brand.ctaForeground : tokens.text.secondary}
                        />
                      ) : (
                        <AudioLines
                          size={ICON_SIZES.md}
                          color={micActive ? tokens.brand.ctaForeground : tokens.text.secondary}
                        />
                      )
                    ) : (
                      <View style={styles.micLabelContent}>
                        {voiceTranscribing ? (
                          <Loading
                            size={ICON_SIZES.md}
                            color={micActive ? tokens.brand.ctaForeground : tokens.text.secondary}
                          />
                        ) : (
                          <Mic
                            size={ICON_SIZES.md}
                            color={micActive ? tokens.brand.ctaForeground : tokens.text.primary}
                          />
                        )}
                        <Text
                          style={[
                            styles.micLabelText,
                            micActive ? styles.micLabelTextActive : null,
                          ]}
                          numberOfLines={1}
                        >
                          {micActive ? (micActiveLabel ?? micLabel) : micLabel}
                        </Text>
                      </View>
                    )}
                  </Button>
                )
              ) : (
                <Button
                  variant={micActive ? 'tertiary' : 'icon-muted'}
                  size="icon-sm"
                  onPress={onMicPress}
                  onLongPress={() => {
                    longPressStartedRef.current = true
                    onVoiceStart?.()
                  }}
                  onPressOut={() => {
                    if (!longPressStartedRef.current) return
                    longPressStartedRef.current = false
                    onVoiceEnd?.()
                  }}
                  delayLongPress={300}
                  disabled={disabled || voiceTranscribing}
                  hitSlop={4}
                  accessibilityState={{ selected: micActive === true }}
                  accessibilityLabel={micAccessibilityLabel ?? t('iaa.holdAsk')}
                >
                  {voiceTranscribing ? (
                    <Loading size={ICON_SIZES.md} color={tokens.text.secondary} />
                  ) : (
                    <AudioLines
                      size={ICON_SIZES.md}
                      color={voiceRecording ? tokens.text.primary : tokens.text.secondary}
                    />
                  )}
                </Button>
              )}

              {voiceUiActive ? null : resolvedModelButtonNode}
              {/* 字符计数已上移到文本行右上(见 textRow 分支):工具条这一行在
                  360 逻辑宽上放不下 7 个控件,留在这里会把发送键顶出屏幕 */}
              {/* 发送按钮(工具条右侧)。录音/转写中隐藏：按住说话松手即完成转写并发送，
                  此时再摆一枚发送箭头既误导又会占位。 */}
              {voiceUiActive ? null : sendInShellNode}
            </View>
          </View>
        ) : (
          <View style={styles.inputRow}>
            <View style={styles.inputColumn}>
              <TextField
                colorScheme={currentRnTheme()}
                // 同上一处:Android 不触发 onContentSizeChange,靠 minHeight/maxHeight 自然撑高
                style={[styles.input, { minHeight: inputHeight, maxHeight: MAX_INPUT_HEIGHT }]}
                value={value}
                onChangeText={onChangeText}
                autoFocus={autoFocus}
                onFocus={onFocus}
                onBlur={onBlur}
                onTouchStart={() => onInputClick?.()}
                onContentSizeChange={(e) =>
                  handleContentSizeChange(
                    e.nativeEvent.contentSize.width,
                    e.nativeEvent.contentSize.height,
                  )
                }
                placeholder={placeholder}
                placeholderTextColor={withAlpha(
                  tokens.text.secondary,
                  MASTER_COMPOSER_SPEC.input.placeholderOpacity,
                )}
                multiline
                textAlignVertical="top"
                editable={!disabled}
              />

              {/* 字符计数(有内容才出现,与 AI 卡同文案;不显示上限) */}
              {value.length > 0 ? (
                <Text style={styles.counterInlineAbsolute} numberOfLines={1}>
                  {t('charCount', { count: value.length })}
                </Text>
              ) : null}
            </View>

            {/* 添加文件按钮(search-box2,functionHandle;视觉统一走共享 PlusButton,
              点击回调 onImageAdd 由调用方注入——弹统一 AddPanel 或直接选图) */}
            {showAddBtn ? <PlusButton onPress={onImageAdd} label={t('iaa.addFile')} /> : null}
          </View>
        )}
      </View>

      {/* 发送按钮(search-box3,框外;showVoiceMic 时已移入大输入框内,不重复渲染)
          2026-12-10 真机:variant='ai-home' 与 showVoiceMic 共用同一条「大输入框」分支,
          它也在框内工具栏画了发送键(见上方 fieldShell 的 sendInShellNode),
          此处若只判 showVoiceMic 就会在 ai-home 屏(如 AI 作业批改)并排出现两个 ↑。
          守卫必须与分支条件同源:框内分支 = variant==='ai-home' || showVoiceMic。 */}
      {!showVoiceMic && variant !== 'ai-home' ? (
        loading && onStop ? (
          <Button
            variant="destructive"
            size="touch"
            style={styles.sendButton}
            onPress={onStop}
            accessibilityRole="button"
            accessibilityLabel={stopLabel ?? 'stop'}
          >
            <Square size={ICON_SIZES.md} color={tokens.brand.ctaForeground} />
          </Button>
        ) : (
          <Button
            variant="default"
            size="touch"
            style={styles.sendButton}
            onPress={handleSubmit}
            disabled={!canSend}
            accessibilityRole="button"
            accessibilityLabel={sendLabel ?? 'send'}
          >
            {loading ? (
              <Loading size={ICON_SIZES.md} color={tokens.brand.ctaForeground} />
            ) : (
              <ArrowUp size={ICON_SIZES.md} color={tokens.brand.ctaForeground} />
            )}
          </Button>
        )
      ) : null}
    </View>
  )
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    // 横向 10 = compact 定档(RN 原 12 vs 小程序 .input-area 左右 20rpx=10);纵向 8 是单端档,
    // 小程序那一处底部留白走 CSS calc(20rpx + safe-area),不具名 —— 依据见 spec 两条注释
    paddingHorizontal: INPUT_AREA_CONTAINER_PADDING_X_PX,
    paddingVertical: INPUT_AREA_CONTAINER_PADDING_V_PX,
    backgroundColor: tokens.surface.card,
  },
  main: {
    flex: 1,
    flexDirection: 'column',
  },
  // 缩略图列表
  thumbsListScroll: {
    flexGrow: 0,
  },
  thumbsList: {
    flexDirection: 'row',
    gap: INPUT_AREA_STACK_GAP_PX,
    paddingBottom: INPUT_AREA_STACK_GAP_PX,
    paddingTop: rnSpacing['2xs'],
    marginBottom: INPUT_AREA_STACK_GAP_PX,
  },
  thumbWrap: {
    position: 'relative',
    width: INPUT_AREA_THUMB_PX,
    height: INPUT_AREA_THUMB_PX,
  },
  thumb: {
    width: INPUT_AREA_THUMB_PX,
    height: INPUT_AREA_THUMB_PX,
    // 角色档 card(附件缩略图 = 媒体小卡片,不是正圆)→ lg(8)
    borderRadius: rnRadiusFor.card,
    overflow: 'hidden',
  },
  thumbDoc: {
    backgroundColor: tokens.surface.muted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  thumbMedia: {
    backgroundColor: tokens.surface.muted,
  },
  thumbImage: {
    width: '100%',
    height: '100%',
  },
  thumbPlaceholder: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  docMarquee: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: INPUT_AREA_DOC_NAME_STRIP_PX,
    overflow: 'hidden',
    backgroundColor: tokens.surface.muted,
    justifyContent: 'center',
  },
  docMarqueeInner: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  docName: {
    fontSize: INPUT_AREA_DOC_NAME_FONT_PX,
    color: tokens.text.primary,
  },
  thumbClose: {
    position: 'absolute',
    top: -6,
    right: -6,
  },
  videoBadge: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
    // 角标必须自带底:缩略图内容不可预知,原先无底时白色播放图标落在浅色封面上等于消失。
    backgroundColor: rnCssLight.black40,
  },
  // 输入行
  inputRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
  },
  // ── showVoiceMic 大输入框(默认 1 行,最高 6 行;上行文本 + 下行工具条)──
  fieldShell: {
    flexDirection: 'column',
    alignItems: 'stretch',
    // 与 web 输入卡同一套高度公式（3 行正文 57.75 + 上衬 8 + 工具条 44 + 上下描边 2）
    minHeight: SHELL_STATIC_HEIGHT,
    // 2026-10-15 用户定档:原 control(4) 实拍「圆角生硬」→ 收 panel(xl=12),
    // 与 web 输入壳 rounded-xl(message-input.tsx 'ai-input-shell')同档
    borderRadius: MASTER_COMPOSER_SPEC.shell.radius,
    borderWidth: MASTER_COMPOSER_SPEC.shell.borderWidth,
    // 2026-11-23 用户定档:与 web .ai-input-shell 同档 —— 常态 1px field 灰描边,
    // 聚焦只加双层紫辉光,不再换墨档/黑描边。1px 宽度恒占位,零布局跳动。
    borderColor: tokens.line.container,
    backgroundColor: tokens.surface.card,
    // web 外壳 padding 为 0:内边距由文本区(外层 px-1 pt-2 + 内层左右 12)和工具条(px-2 pt-1 pb-2)各自承担
  },
  textRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    position: 'relative',
    // 对齐 web 文本区包裹层 `px-1 pt-2`(4 / 8);RN 左侧由 inputBare 补 6dp,与外层合 10dp(+字形边距约 1dp)对齐首个 `icon-sm` 工具钮可见左缘;右侧仍补 12dp 对齐清除钮/字符计数/发送钮
    paddingHorizontal: MASTER_COMPOSER_SPEC.input.wrapperPadX,
    paddingTop: MASTER_COMPOSER_SPEC.input.wrapperPadTop,
  },
  // 录音/转写态单行紧凑排版:上 8 下沿用壳内衬 6,不预留工具条高度
  textRowVoice: {
    paddingBottom: INPUT_AREA_SHELL_PADDING_V_PX,
  },
  voiceTouchArea: {
    flex: 1,
  },
  toolbarRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: MASTER_COMPOSER_SPEC.toolbar.gap,
    // 对齐 web `.ai-input-toolbar`:`px-2 pb-2 pt-1` + 32 高按钮 = 44 高
    height:
      MASTER_COMPOSER_SPEC.toolbar.control +
      MASTER_COMPOSER_SPEC.toolbar.padTop +
      MASTER_COMPOSER_SPEC.toolbar.padBottom,
    paddingHorizontal: MASTER_COMPOSER_SPEC.toolbar.padX,
    paddingTop: MASTER_COMPOSER_SPEC.toolbar.padTop,
    paddingBottom: MASTER_COMPOSER_SPEC.toolbar.padBottom,
  },
  /** 录音/转写态：整条工具栏移出文档流、透明挂载；只留麦克风按钮接住松手事件，不再预留底排高度 */
  toolbarRowVoiceHidden: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    bottom: 0,
    marginTop: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    opacity: 0,
  },
  toolbarSpacer: {
    flex: 1,
  },
  /** 实时语音对话模式激活态:只换浅底,不改宽高(状态不改几何,门 212 同源口径) */
  // input-exempt: 组合输入壳内部布局，外层 fieldShell 独占边框/底色，内边距由共享 MASTER_COMPOSER_SPEC 定档
  inputBare: {
    // 对齐 web textarea:外层 `px-1 pt-2`(4/8)+ 内层左右 12(对应 web Textarea 自带 px-3),
    // 合计 16 与底部工具条首个图标同线;纵向由外层 pt-2 独占(web py-0),行高取 web `leading-snug`(19.25)。
    paddingLeft: MASTER_COMPOSER_SPEC.input.padLeft,
    paddingRight: MASTER_COMPOSER_SPEC.input.padRight,
    paddingTop: MASTER_COMPOSER_SPEC.input.padTop,
    paddingBottom: MASTER_COMPOSER_SPEC.input.padBottom,
    fontSize: MASTER_COMPOSER_SPEC.input.fontSize,
    lineHeight: MASTER_COMPOSER_SPEC.input.lineHeight,
    includeFontPadding: false,
    color: tokens.text.primary,
  },
  voiceAreaInShell: {
    flex: 1,
    minHeight: INPUT_AREA_INPUT_MIN_HEIGHT_PX,
    alignItems: 'center',
    justifyContent: 'center',
    gap: rnSpacing['2xs'],
  },
  /** 录音态：左侧实时声波 + 右侧两行状态（主文案 / 计时），一行内紧凑居中 */
  voiceRecordingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: rnSpacing.md,
  },
  voiceRecordingMeta: {
    flexShrink: 1,
    gap: rnSpacing['2xs'],
  },
  voiceRecordingText: {
    fontSize: rnType.bodySm.size,
    lineHeight: rnType.bodySm.lineHeight,
    fontWeight: FONT_WEIGHTS.medium,
    color: tokens.text.primary,
  },
  voiceRecordingTimer: {
    fontSize: rnType.label.size,
    lineHeight: rnType.label.lineHeight,
    fontWeight: FONT_WEIGHTS.medium,
    color: tokens.text.secondary,
    fontVariant: ['tabular-nums'],
  },
  transcribingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: INPUT_AREA_STACK_GAP_PX,
  },
  voiceAreaText: {
    fontSize: INPUT_AREA_SECONDARY_FONT_PX,
    color: tokens.text.secondary,
  },
  /** 带文字的麦克风按钮内容（仅传了 micLabel 的宿主渲染） */
  micLabelContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: rnSpacing.xs,
  },
  /** 按住说话录音中：按钮本体隐藏但仍挂载，保住当前触摸序列以接收松手事件 */
  micHoldHidden: {
    opacity: 0,
  },
  micLabelText: {
    fontSize: rnType.bodySm.size,
    lineHeight: rnType.bodySm.lineHeight,
    fontWeight: FONT_WEIGHTS.medium,
    color: tokens.text.primary,
  },
  micLabelTextActive: {
    color: tokens.brand.ctaForeground,
  },
  // 录音/转写态外壳:中性灰底 + 中性描边(亮 #EBEBEB / 暗 #262626,主题自适应)。
  // 2026-10-16 用户定档「简约黑白大气」:原 danger.light 红晕全部移除。
  fieldShellRecording: {
    minHeight: 0,
    justifyContent: 'center',
    backgroundColor: tokens.surface.muted,
    borderColor: tokens.line.containerStrong,
  },
  // 大输入框聚焦:描边与聚焦反馈只由外层 fieldShell 承担(叠双层紫辉光),
  // 内层 TextField 经 InputShellProvider 清零边框与底色,结构上杜绝双圈。
  fieldShellFocused: {
    borderColor: tokens.line.container,
    boxShadow: AI_INPUT_GLOW_SHADOW,
  },
  // 模型钮(工具条内:ghost 无边框无底色,与 web ModelSelector 触发钮同形)。
  // 2026-11-23 用户定档:对齐 web h-8 / rounded-md / px-2 / text-sm font-medium,未选中时
  // Sparkles +「自动」;32 高与加号/发送同档,截断 160(web max-w-40),不再套灰框。
  // 模型钮与「× 清除」同行(两者并列,× 不嵌进钮内 —— 防止点 × 冒泡出选择面板)
  modelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: rnSpacing.xs,
    // 工具条只有一行,模型组必须可压缩:固定件(加号/语音/发送)先占位,
    // 余量交给模型名;否则 360dp 真机发送键会被顶出屏幕(2026-12-06 真机实拍)。
    flexShrink: 1,
    minWidth: 0,
  },
  catChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: rnSpacing.xs,
    // 160 = Web 模型触发钮 max-w-40(160px)同值;语音笔记已移入 + 面板后
    // 工具条只余 加号/语音/模型/发送,360dp 宽仍放得下,常见模型名不必过早省略。
    maxWidth: 160,
    minWidth: 84,
    // 余量不足时允许模型钮先缩,内部 Text 省略;固定操作键不参与压缩。
    flexShrink: 1,
    height: INPUT_AREA_IN_SHELL_BTN_PX,
    paddingHorizontal: INPUT_AREA_STACK_GAP_PX,
  },
  catChipText: {
    // web 触发钮 text-sm(14) 同源档,取输入字号表;font-medium → 500
    fontSize: INPUT_AREA_INPUT_FONT_PX,
    fontWeight: FONT_WEIGHTS.medium,
    color: tokens.text.primary,
    flexShrink: 1,
  },
  // 顶部居中拖拽手柄(对齐 web 输入卡上沿的小横条):绝对定位不占布局高度,
  // 命中盒高度取 MASTER_COMPOSER_SPEC.handle.hitHeight;点按仍进全屏编辑。
  expandHandleHit: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: MASTER_COMPOSER_SPEC.handle.hitHeight,
    alignItems: 'center',
    justifyContent: 'flex-start',
    zIndex: 2,
  },
  expandHandle: {
    // 对齐 web `h-1.5 w-14 rounded-md border border-line-container bg-card`：
    // 56×6 的卡片色小横条，描边与卡片同源，压在卡片上沿正中。
    width: MASTER_COMPOSER_SPEC.handle.width,
    height: MASTER_COMPOSER_SPEC.handle.height,
    marginTop: -(MASTER_COMPOSER_SPEC.handle.height / 2),
    borderRadius: MASTER_COMPOSER_SPEC.handle.radius,
    borderWidth: MASTER_COMPOSER_SPEC.handle.borderWidth,
    borderColor: tokens.line.container,
    backgroundColor: tokens.surface.card,
  },
  sendInShell: {
    width: MASTER_COMPOSER_SPEC.toolbar.control,
    height: MASTER_COMPOSER_SPEC.toolbar.control,
    paddingHorizontal: 0,
  },
  /** 流式态 send cluster：与 Web 同序 Steer → 打断并发送 → 停止，同 gap-1、同 32 高。 */
  sendCluster: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: MASTER_COMPOSER_SPEC.toolbar.clusterGap,
  },
  /** 停止钮：对齐 Web bg-sky-500（#0ea5e9，rnHue.sky.dot 为其唯一同值源）天蓝底白图标（不取 destructive 红）。 */
  // button-exempt: 流式停止钮专属状态色（对齐 Web bg-sky-500），共享 Button 暂无 info 实底语义档
  stopInShell: {
    backgroundColor: rnHue.sky.dot,
  },
  /** 打断并发送：对齐 Web bg-violet-500（#8b5cf6），tokens.aiInputGlow.DEFAULT 为其同值源；不得用会被皮肤改成墨绿的 brandAccent.deep。 */
  // button-exempt: 流式打断并发送专属状态色（对齐 Web bg-violet-500），共享 Button 暂无该实底语义档
  interruptInShell: {
    backgroundColor: tokens.aiInputGlow.DEFAULT,
  },
  /** Steer(中途引导)：对齐 Web 琥珀底白图标（tokens.warning.amber = #f59e0b）。 */
  // button-exempt: 流式 Steer 专属状态色（对齐 Web bg-amber-500），共享 Button 暂无该实底语义档
  steerInShell: {
    backgroundColor: tokens.warning.amber,
  },
  /** 流式 Steer/打断并发送空草稿禁用态：对齐 Web bg-muted + 半透明前景。 */
  // button-exempt: 与 Web ICON_BUTTON_ACTION_DISABLED_CLASS 同源置灰态，需压过前两枚实底状态色
  streamActionDisabledInShell: {
    backgroundColor: rnCssLight.muted,
  },

  inputColumn: {
    // 2026-12-05 真机:不能写 flex:1 —— 在竖排父级里它的 flexBasis 归零,
    // 高度只由父级分配、不随内容长,TextField 撑高时只会溢出压住工具条。
    // 只伸缩不归零基准:宽度仍填满,高度交给内容(TextField 的 minHeight/maxHeight)。
    flexGrow: 1,
    flexShrink: 1,
    position: 'relative',
  },
  input: {
    fontSize: INPUT_AREA_INPUT_FONT_PX,
    color: tokens.text.primary,
  },
  // 字符计数(工具条内):与 web 同文案「N 字符」,空输入不渲染;10px muted,靠右不抢视觉
  counterInline: {
    fontSize: rnType.badge.size,
    lineHeight: rnType.badge.lineHeight,
    color: tokens.text.medium,
    marginRight: rnSpacing.xs,
    fontVariant: ['tabular-nums'],
  },
  // 清除钮（对齐 Web 文本区右上角 Brush，24 方钮、卡片底遮字）：移动端无 hover 常显。
  // button-exempt: 输入区绝对定位清除钮需用卡片底遮住下方文字，位置与遮字底色由输入区布局决定
  clearInTextRow: {
    position: 'absolute',
    right: MASTER_COMPOSER_SPEC.input.clearRight,
    top: MASTER_COMPOSER_SPEC.input.clearTop,
    width: MASTER_COMPOSER_SPEC.input.clearButton,
    height: MASTER_COMPOSER_SPEC.input.clearButton,
    backgroundColor: tokens.surface.card,
  },
  // 字符计数（对齐 Web 右下角 badge：10px、60% 墨色、卡片底，右侧避开滚动条）。
  counterInTextRow: {
    position: 'absolute',
    right: MASTER_COMPOSER_SPEC.input.counterRight,
    bottom: rnSpacing['2xs'],
    paddingHorizontal: rnSpacing.xs,
    borderRadius: rnRadiusFor.control,
    backgroundColor: tokens.surface.card,
    fontSize: rnType.badge.size,
    lineHeight: rnType.badge.lineHeight,
    color: withAlpha(tokens.text.secondary, MASTER_COMPOSER_SPEC.input.counterOpacity),
    fontVariant: ['tabular-nums'],
  },
  // 默认(非 AI 卡)输入区:计数仍贴右下角,格式与 AI 卡一致
  counterInlineAbsolute: {
    position: 'absolute',
    right: INPUT_AREA_CONTROL_RIGHT_PX,
    bottom: INPUT_AREA_COUNTER_BOTTOM_PX,
    fontSize: rnType.badge.size,
    lineHeight: rnType.badge.lineHeight,
    color: tokens.text.medium,
    fontVariant: ['tabular-nums'],
  },
  // 发送按钮(默认变体,框外)
  sendButton: {
    width: 44,
    // 角色档 control(按钮)→ sm(4)。44dp 边长的半数是 22,所以本档不是正圆;
    // 小程序端同位发送钮本就是 rounded-lg/rounded-md 一族,从未取过 12。
    // 同 sendInShell:主 CTA 实底走 brand.cta,不得取端内自造的 gray[900]
    marginLeft: INPUT_AREA_STACK_GAP_PX,
  },
})

export default InputArea
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
