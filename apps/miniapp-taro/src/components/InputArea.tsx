// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import './InputArea.css'

import { useI18n, useTt } from '@/i18n'

import { View, Text, ScrollView, Image, Video } from '@tarojs/components'
import { FocusTextarea as Textarea } from '@/components/FocusField'

import Taro from '@tarojs/taro'

import { useState, useCallback, useEffect } from 'react'

import { useUiField } from '@/lib/ui-field-registry'

import type { CSSProperties, ReactNode } from 'react'

import voiceRecorder from '@/utils/voice-recorder'

import {
  cn,
  GEOMETRY_PX,
  ICON_SIZES,
  rnSpacing,
  rnType,
  taroGeometry,
  taroType,
} from '@ihui/design-tokens'
import { MASTER_COMPOSER_SPEC } from '@ihui/shared/ui/master-composer-spec'

// 输入区几何唯一源 @ihui/shared/ui/input-area-spec(与 RN 端同档);本文件只做 rpx 换算。
import {
  INPUT_AREA_DOC_NAME_STRIP_PX,
  INPUT_AREA_INPUT_MAX_HEIGHT_PX,
  INPUT_AREA_INPUT_MIN_HEIGHT_PX,
  INPUT_AREA_THUMB_PX,
  INPUT_AREA_CONTROL_GLYPH_PX,
  INPUT_AREA_THUMB_GLYPH_PX,
  INPUT_AREA_CONTAINER_PADDING_X_PX,
  INPUT_AREA_INPUT_FONT_PX,
  INPUT_AREA_CONTROL_RIGHT_PX,
  INPUT_AREA_COUNTER_BOTTOM_PX,
} from '@ihui/shared/ui/input-area-spec'

// 小程序 InputArea 自身变体专属几何（RN 无同一元素，不再挂跨端 spec 单端档）：
const INPUT_AREA_FANGDA_TOP_PX = rnSpacing['xs-loose']
const INPUT_AREA_VOICE_BTN_GAP_PX = rnSpacing['sm-loose']
const INPUT_AREA_INPUT_PADDING_X_PX = rnSpacing.md
const INPUT_AREA_ATTACHMENT_BADGE_LINE_PX = INPUT_AREA_DOC_NAME_STRIP_PX
const INPUT_AREA_AI_HOME_OVERLAY_TOP_PX = rnSpacing['5xl']
const INPUT_AREA_AI_HOME_OVERLAY_BOTTOM_WITH_PANEL_PX = INPUT_AREA_INPUT_MAX_HEIGHT_PX
const INPUT_AREA_AI_HOME_SEND_ICON_MARGIN_PX = rnSpacing['sm-loose']
const INPUT_AREA_AI_HOME_INLINE_GAP_PX = rnSpacing['xs-loose']
const INPUT_AREA_ATTACHMENT_CLOSE_GLYPH_PX = ICON_SIZES.xs
const INPUT_AREA_EXPAND_BTN_BOX_PX = GEOMETRY_PX.controlBox
const INPUT_AREA_ATTACHMENT_BADGE_FONT_PX = rnType.label.size
const INPUT_AREA_GLYPH_MD_PX = ICON_SIZES.xl
const INPUT_AREA_AI_HOME_EXPAND_GLYPH_PX = ICON_SIZES['2xl']

// O81 票⑤(2026-09-26):本组件原先把 9 个 UI 图标位指向 aizhs.top 的 CDN 位图。
// 位图不能随主题反色、不跟字号缩放、描边粗细与 RN 端不一致,且违反 AGENTS §4
// 「UI 图标一律用矢量图标库」,故按"矢量优先"逐个换成与 RN 端**同一个 lucide 字形**
// (`<LineIcon name="…">`,CSS mask 渲染 ⇒ 随 token 换色)。字形名对照见交付报告。
import LineIcon from '@/components/LineIcon'

import { rpx, toUnit } from '@/utils/rpx'

// 聚焦态描边:ai-home 的描边画在外层 .search-box-bor 容器上 ⇒ hook 文档的 WRAP 形态②
// (handlers 留 Textarea,focusStyle 铺容器);取色只有 use-field-focus 那一处。
import { useFieldFocus } from '@/hooks/use-field-focus'
import { Button } from '@ihui/ui-native'

/**
 * 几何档 → 本平台数值的唯一换算点(形状同 `components/IntelligentAssistant.tsx`):
 * spec 只存逻辑 px,2 倍 rpx 换算只发生在这一处。
 */

export interface InputFileItem {
  imgUrl: string
  fileType?: 'image' | 'document' | 'video' | 'audio' | 'file'
  filename?: string
  video_url?: string
}

interface InputAreaProps {
  /** 受控值(必填,父组件管理) */
  value: string
  /** 输入回调(替代内部 text state) */
  onInput?: (text: string) => void
  placeholder?: string
  onSend?: (text: string) => void
  onVoicePress?: () => void
  onVoiceRelease?: (filePath: string) => void
  /** 麦克风短按(切到实时语音模式)回调:与 RN 端 onMicPress 同名同义;不传则只做本端模式切换 */
  onMicPress?: () => void
  /** 添加文件/图片(对齐 RN 端同名 prop:选文件由调用方负责,组件只发起点按) */
  onImageAdd?: () => void
  onRemoveImage?: (index: number) => void
  imgsList?: InputFileItem[]
  /** 仅禁用发送按钮,不禁用 textarea */
  disabled?: boolean
  /** 文本为空时仍允许发送(如仅带图片/附件时),与 RN 端同名 prop 同义 */
  extraCanSend?: boolean
  maxLength?: number
  autoFocus?: boolean
  /** 样式变体:'default'(旧)/ 'ai-home'(首页专用,对齐原项目 .input-area) */
  variant?: 'default' | 'ai-home'
  onFocus?: () => void
  onBlur?: () => void
  /** 点击输入区回调(触屏按到输入框即触发),与 RN 端同名 prop 同义 */
  onInputClick?: () => void
  onKeyboardHeightChange?: (height: number) => void

  // ── 跨端对齐(门285 B2 存量收敛):以下 16 项对齐 mobile-rn/src/components/InputArea.tsx ──
  // 仅对齐类型契约,RN 同名项缺省即降级为原行为;组件内部暂未接线的保持可选,
  // 不破坏既有调用点。异名同义项(images/imgsList、onImageRemove/onRemoveImage、
  // onUpload/onImageAdd、onVoiceStart/onVoicePress、onVoiceEnd/onVoiceRelease、
  // onChangeText/onInput、onSubmit/onSend)见 .ihui-agent/tmp/xend-props/equiv-B2.json,
  // 不在此重复加 RN 名。
  /** 发送中:按钮显示 loading 态替代发送图标(RN loading) */
  loading?: boolean
  /** 停止回调:loading 时发送钮切换为停止钮(danger 色),用于流式对话中断(RN onStop) */
  onStop?: () => void
  /** 停止按钮文字,缺省「停止」(RN stopLabel) */
  stopLabel?: string
  /** 发送按钮可访问文案(i18n 注入);未提供回退 "send"(RN sendLabel) */
  sendLabel?: string
  /** 已选模型名(按钮上显示;未选时按钮显示「自动」兜底)(RN selectedModelName) */
  selectedModelName?: string | null
  /** 清除已选模型(按钮内「×」,selectedModelName 存在时显示)(RN onClearModel) */
  onClearModel?: () => void
  /** 模型选择触发钮回调;模型列表面板由调用方渲染(RN onOpenModelSelect) */
  onOpenModelSelect?: () => void
  /** 打开模型参数配置(按钮旁滑杆钮)(RN onOpenModelConfig) */
  onOpenModelConfig?: () => void
  /** 「+」按钮回调(底部滑出菜单;激活时旋转 45° + 品牌色高亮)(RN onPlusToggle) */
  onPlusToggle?: () => void
  /** 「+」按钮激活态(底部菜单展开时高亮 + 旋转 45°)(RN plusActive) */
  plusActive?: boolean
  /** 显示框内麦克风按钮(长按录音,松开转写);传入后渲染为「一个大输入框」(RN showVoiceMic) */
  showVoiceMic?: boolean
  /** 录音中(showVoiceMic=true 时生效)(RN voiceRecording) */
  voiceRecording?: boolean
  /** 转写中(showVoiceMic=true 时生效)(RN voiceTranscribing) */
  voiceTranscribing?: boolean
  /** 录音时长(秒,showVoiceMic=true 时生效)(RN voiceDuration) */
  voiceDuration?: number
  /** 透明底模式(停靠区容器让位,去 surface.card 底色与顶描边)(RN transparentBackground) */
  transparentBackground?: boolean
  /** 录音态提示后缀(缺省「松开结束」)(RN voiceRecordingLabel) */
  voiceRecordingLabel?: string
  /** 实时语音对话模式激活态(短按切换模式的视觉回执)(RN micActive) */
  micActive?: boolean
  /** 麦克风可访问文案(缺省「按住说出你的问题」)(RN micAccessibilityLabel) */
  micAccessibilityLabel?: string
  /** 语音按钮可见文案(传入后按钮显示「麦克风图标 + 文字」)(RN micLabel) */
  micLabel?: string
  /** 语音按钮激活态可见文案(缺省回落到 micLabel)(RN micActiveLabel) */
  micActiveLabel?: string
  /** 按住说话手势:按下即开始录音,松手结束并发送(RN micHoldToTalk) */
  micHoldToTalk?: boolean
  /** 录音实时音量 0..1(仅对齐跨端类型契约,小程序端暂未接线)(RN voiceLevel) */
  voiceLevel?: number
  /** 模型位自定义节点(对齐 web MessageInput / RN modelSlot)(RN modelSlot) */
  modelSlot?: ReactNode
  /** 语音按钮纯图标展示(保留 micLabel 作为无障碍文案)(RN micIconOnly) */
  micIconOnly?: boolean
}

const EMOJI_LIST = [
  '😀',
  '😁',
  '😂',
  '🤣',
  '😊',
  '😍',
  '🤔',
  '😎',
  '😴',
  '😭',
  '😡',
  '👍',
  '👎',
  '👏',
  '🙏',
  '💪',
  '❤️',
  '🔥',
  '✨',
  '🎉',
  '🎁',
  '🌟',
  '💯',
  '✅',
]

type Mode = 'text' | 'voice'

/**
 * InputArea 输入区(受控组件模式)
 *
 * 平台特有:本端的 ai-home 变体(三层嵌套 + fixed 全屏放大浮层 + 表情面板 + 原项目 rpx 复刻的
 * 图标盒)依赖 Taro/小程序 API,RN 端没有这些元素,故其几何档天然只在本端取用(AGENTS §3)。
 *
 * 两种 variant:
 * - 'default'(默认):Tailwind bg-muted 输入框,无发送按钮显式宽度
 * - 'ai-home'(首页专用):对齐原项目 .input-area:
 *   - padding 20rpx + padding-bottom calc(20rpx + env(safe-area-inset-bottom))
 *   - 输入框:bg #E6F3FA + 圆角 30rpx + 高度 80rpx + padding 0 30rpx + 字号 30rpx + 颜色 #333
 *   - 发送按钮:100rpx×100rpx + 圆角 30rpx + 居中显示发送图标
 */
export default function InputArea({
  value,
  placeholder,
  onInput,
  onSend,
  onVoicePress,
  onVoiceRelease,
  onMicPress,
  onImageAdd,
  disabled = false,
  extraCanSend = false,
  maxLength = 50000,
  autoFocus = false,
  variant = 'default',
  imgsList,
  onRemoveImage,
  onFocus,
  onBlur,
  onInputClick,
  onKeyboardHeightChange,
}: InputAreaProps) {
  const { t } = useI18n()
  const tt = useTt()
  const [mode, setMode] = useState<Mode>('text')
  const [showEmoji, setShowEmoji] = useState(false)
  const [recording, setRecording] = useState(false)
  const [isShowIcon, setIsShowIcon] = useState(false) // 加号旋转
  const [isFangdaActive, setIsFangdaActive] = useState(false) // 全屏放大
  const [inputBottom, setInputBottom] = useState(0) // 键盘高度(px)
  const [isamplify, setIsamplify] = useState(false) // 放大按钮阈值
  // ai-home 输入盒的运行时聚焦档(与 web .ai-input-shell 同档:灰描边 + 双层紫辉光,
  // 不换墨色;描边只换色不换宽 ⇒ 零布局跳动)
  const ff = useFieldFocus()
  const aiFocusGlowStyle = ff.focused
    ? {
        borderColor: 'var(--color-line-container)',
        // 豁免类别:输入框聚焦双层辉光(效果光,非层级投影;取 --color-ai-input-glow-* 单源 token)
        boxShadow:
          '0 0 8px 0 var(--color-ai-input-glow-soft), 0 0 22px -2px var(--color-ai-input-glow-strong)',
      }
    : undefined
  // AI 操控通道(2026-09-21):普通态与全屏放大态两个 Textarea 共用同一个 value + handleInput
  // 受控通道,故只登记一次(两个 id 指向同一真相源反而更含糊)。
  // 只有父组件真的给了 onInput 才登记 —— 没有它"填进去"改变不了任何状态,登记即假成功。
  // 发送按钮属对外发声,不交出 onPress。
  useUiField(
    onInput
      ? {
          kind: 'textarea',
          label: placeholder || t('messageInput.placeholder'),
          placeholder: placeholder || t('messageInput.placeholder'),
          ...(typeof maxLength === 'number' ? { maxLength } : {}),
          readValue: () => value,
          setValue: (next) => onInput(next),
        }
      : null,
  )

  // mount 时查询 .search-input 高度初始化 isamplify(对齐原项目 mounted 逻辑)
  useEffect(() => {
    const query = Taro.createSelectorQuery()
    query.select('.search-input').boundingClientRect()
    query.exec((res) => {
      const h = (res?.[0] as { height?: number })?.height || 0
      setIsamplify(h > 88)
    })
  }, [])

  const handleInput = useCallback(
    (e: { detail: { value?: string } }) => {
      const v = (e.detail.value || '').slice(0, maxLength)
      onInput?.(v)
      setTimeout(() => {
        const query = Taro.createSelectorQuery()
        query.select('.search-input').boundingClientRect()
        query.exec((res) => {
          const h = (res?.[0] as { height?: number })?.height || 0
          setIsamplify(h > 88)
        })
      }, 50)
    },
    [maxLength, onInput],
  )

  // 清空输入(仅清空,不触发发送)
  const handleClear = useCallback(() => {
    onInput?.('')
  }, [onInput])

  // 切换放大
  const toggleFangda = useCallback(() => {
    setIsFangdaActive((prev) => !prev)
  }, [])

  // 删除附件
  const handleRemoveImage = useCallback(
    (index: number) => {
      onRemoveImage?.(index)
    },
    [onRemoveImage],
  )

  // 加号旋转 + 通知调用方选文件(选文件由调用方负责,与 RN 端 onImageAdd 同契约)
  const handleUploadToggle = useCallback(() => {
    setIsShowIcon((v) => !v)
    onImageAdd?.()
  }, [onImageAdd])

  // 键盘高度自管(e.detail.height 单位为 px)
  const handleFocus = useCallback(
    (e?: { detail: { height?: number } }) => {
      const h = e?.detail?.height || 0
      if (h > 0) setInputBottom(h)
      ff.onFocus()
      onFocus?.()
    },
    [onFocus, ff],
  )

  const handleBlur = useCallback(() => {
    ff.onBlur()
    setTimeout(() => {
      setInputBottom(0)
      onBlur?.()
    }, 150)
  }, [onBlur, ff])

  const handleKeyboardHeightChange = useCallback(
    (e: { detail: { height: number } }) => {
      const h = e.detail.height || 0
      setInputBottom(h)
      onKeyboardHeightChange?.(h)
    },
    [onKeyboardHeightChange],
  )

  // 全屏放大样式(对齐原项目 .input_area_active:top/bottom 由共享 spec 统一档位决定):
  // 基础底偏移与顶偏移同取共享 48 档,展开加号面板时取共享可视上限 148 档;
  // 不再保留端内 112rpx 裸值,避免几何集合在两端再分叉。
  const fangdaStyle: CSSProperties = isFangdaActive
    ? {
        position: 'fixed',
        top: toUnit(INPUT_AREA_AI_HOME_OVERLAY_TOP_PX),
        left: 0,
        right: 0,
        bottom: isShowIcon
          ? toUnit(INPUT_AREA_AI_HOME_OVERLAY_BOTTOM_WITH_PANEL_PX)
          : toUnit(INPUT_AREA_AI_HOME_OVERLAY_TOP_PX),
        zIndex: 999,
        background: 'var(--color-card)',
        padding: '0',
      }
    : {}

  const handleSend = useCallback(() => {
    const v = value.trim()
    if ((!v && !extraCanSend) || disabled) return
    onSend?.(v)
    onInput?.('')
    setShowEmoji(false)
  }, [value, extraCanSend, disabled, onSend, onInput])

  const handleEmojiPick = useCallback(
    (emoji: string) => {
      onInput?.((value + emoji).slice(0, maxLength))
    },
    [value, maxLength, onInput],
  )

  const toggleMode = useCallback(() => {
    if (mode === 'text') onMicPress?.()
    setMode((m) => (m === 'text' ? 'voice' : 'text'))
    setShowEmoji(false)
  }, [mode, onMicPress])

  const toggleEmoji = useCallback(() => {
    setShowEmoji((s) => !s)
    Taro.hideKeyboard()
  }, [])

  const handleVoiceStart = useCallback(() => {
    if (disabled) return
    setRecording(true)
    voiceRecorder.init()
    voiceRecorder.startRecording()
    onVoicePress?.()
  }, [disabled, onVoicePress])

  const handleVoiceEnd = useCallback(async () => {
    if (!recording) return
    setRecording(false)
    const filePath = await voiceRecorder.stopRecording()
    onVoiceRelease?.(filePath)
  }, [recording, onVoiceRelease])

  const handleVoiceCancel = useCallback(() => {
    if (!recording) return
    setRecording(false)
    voiceRecorder.cancelRecording()
  }, [recording])

  const canSend = (value.trim().length > 0 || extraCanSend) && !disabled

  if (variant === 'ai-home') {
    // ===== ai-home 模式:三层嵌套,完全对齐原项目 InputArea.vue 结构 =====
    // .input-area > .input-area-back > .search-box.search-box-bor > .search-box-inner
    // search-box-inner 内:search-box1(语音) + textarea/voice-bar + 放大/缩小按钮 + 占位 search-right + 可见 search-right
    //
    // 动态 padding(对齐原项目 textareaPadding,非 iOS 分支):
    // - 放大态:由 CSS .textarea-input 控制,不设 padding
    // - 长文本(isamplify):12rpx 38rpx 82rpx 0(右侧 38rpx 放大按钮 + 底部 82rpx 图标组)
    // - 短文本:12rpx 134rpx 12rpx 44rpx(右侧 134rpx 图标组 + 左侧 44rpx 语音按钮)
    const textareaPadding = isFangdaActive
      ? '0'
      : isamplify
        ? '12rpx 38rpx 82rpx 0'
        : '12rpx 134rpx 12rpx 44rpx'

    return (
      <View
        className={cn(
          'input-area',
          isFangdaActive ? 'input-area-active' : '',
          isShowIcon && isFangdaActive ? 'textarea-input-isShowIcon' : '',
        )}
        style={
          {
            bottom: `${inputBottom}px`,
            paddingTop: rpx(12),
            paddingRight: toUnit(INPUT_AREA_CONTAINER_PADDING_X_PX),
            paddingBottom: rpx(20),
            paddingLeft: toUnit(INPUT_AREA_CONTAINER_PADDING_X_PX),
            top: 'auto',
            ...fangdaStyle,
          } as CSSProperties
        }
      >
        {/* 第二层:input-area-back 白底呼吸阴影(对齐原项目 .input-area-back inputAreaBackAnimation)
            放大态:对齐原项目 .input_area_back(仅 height:100%,移除 box-shadow + animation) */}
        <View
          className={isFangdaActive ? 'input-area-back input-area-active-bg' : 'input-area-back'}
          style={{
            width: '100%',
            ...(isFangdaActive ? { height: '100%', boxShadow: 'none', animation: 'none' } : {}),
          }}
        >
          {/* 第三层:search-box search-box-bor 紫色描边圆角容器(对齐原项目 .search-box.search_box_bor)
              语音模式背景色 #ECEDFC(对齐原项目 isVoiceAnimationActive 判断) */}
          <View
            className={cn(
              'search-box',
              'search-box-bor',
              isFangdaActive ? 'search-box-active' : '',
            )}
            style={{
              backgroundColor: mode === 'voice' ? 'var(--color-link-bg)' : 'var(--color-card)',
              ...(ff.focused ? aiFocusGlowStyle : null),
            }}
          >
            {/* 附件列表 imgs-list(对齐原项目 .imgs_list,横向滚动,底部 1px 灰线分隔) */}
            {imgsList && imgsList.length > 0 ? (
              <ScrollView scrollX className="imgs-list" style={{ flexBasis: '100%' }}>
                {imgsList.map((item, index) => (
                  <View key={`img-${index}-${item.imgUrl || index}`} className="imgs-list-item">
                    {/* 删除附件角标:圆形底色与命中盒仍由 .imgs-list-close 类臂负责,
                        里面的叉号换成与 RN `thumbClose` 同一个 lucide 字形(X ⇒ name="x")。 */}
                    <Button
                      size="icon-xs"
                      variant="ghost"
                      ariaRole="button"
                      ariaLabel={t('chat.imageDelete')}
                      className="imgs-list-close"
                      hoverClass="opacity-60"
                      onClick={() => handleRemoveImage(index)}
                    >
                      <LineIcon name="x" size={toUnit(INPUT_AREA_ATTACHMENT_CLOSE_GLYPH_PX)} />
                    </Button>
                    {item.fileType === 'document' && item.filename ? (
                      <View
                        style={{
                          position: 'absolute',
                          left: 0,
                          bottom: 0,
                          right: 0,
                          zIndex: 1,
                          overflow: 'hidden',
                          height: toUnit(INPUT_AREA_DOC_NAME_STRIP_PX),
                          display: 'flex',
                          alignItems: 'center',
                        }}
                      >
                        <View className="scroll-container">
                          <View className="scroll-content">
                            <Text>{item.filename}</Text>
                            <Text className="scroll-separator"> </Text>
                            <Text>{item.filename}</Text>
                          </View>
                        </View>
                      </View>
                    ) : null}
                    {item.fileType === 'video' || item.video_url ? (
                      <View
                        style={{
                          position: 'relative',
                          width: toUnit(INPUT_AREA_THUMB_PX),
                          height: toUnit(INPUT_AREA_THUMB_PX),
                        }}
                      >
                        <Video
                          className="input-area-thumb"
                          src={item.video_url || ''}
                          poster={item.imgUrl}
                          showCenterPlayBtn={false}
                          showPlayBtn={false}
                          enableProgressGesture={false}
                          controls={false}
                          autoplay={false}
                          showFullscreenBtn={false}
                          objectFit="cover"
                          style={{
                            width: toUnit(INPUT_AREA_THUMB_PX),
                            height: toUnit(INPUT_AREA_THUMB_PX),
                          }}
                        />
                      </View>
                    ) : item.fileType === 'document' ? (
                      /* 文档缩略占位:与 RN `thumbDoc` 里的 lucide FileText 同字形、
                         同墨迹档(INPUT_AREA_THUMB_GLYPH_PX),占位盒仍为 72×72 共享缩略盒 */
                      <View
                        className="imgs-list-item-img input-area-thumb"
                        style={{
                          width: toUnit(INPUT_AREA_THUMB_PX),
                          height: toUnit(INPUT_AREA_THUMB_PX),
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                        }}
                      >
                        <LineIcon name="file-text" size={toUnit(INPUT_AREA_THUMB_GLYPH_PX)} />
                      </View>
                    ) : (
                      <Image
                        src={item.imgUrl}
                        className="imgs-list-item-img input-area-thumb"
                        mode="aspectFill"
                        style={{
                          width: toUnit(INPUT_AREA_THUMB_PX),
                          height: toUnit(INPUT_AREA_THUMB_PX),
                        }}
                      />
                    )}
                    {/* 附件类型角标:文档/视频(对齐 messageInput.document/video) */}
                    {item.fileType === 'document' || item.fileType === 'video' ? (
                      <View
                        style={{
                          position: 'absolute',
                          right: 0,
                          bottom: 0,
                          padding: `0 ${rpx(12)}`,
                          fontSize: toUnit(INPUT_AREA_ATTACHMENT_BADGE_FONT_PX),
                          lineHeight: toUnit(INPUT_AREA_ATTACHMENT_BADGE_LINE_PX),
                          background: 'var(--color-neutral-800)',
                          color: 'var(--color-scrim-foreground)',
                          borderRadius: `${rpx(8)} 0 0 0`,
                        }}
                      >
                        <Text>
                          {item.fileType === 'document'
                            ? t('messageInput.document')
                            : t('messageInput.video')}
                        </Text>
                      </View>
                    ) : null}
                  </View>
                ))}
              </ScrollView>
            ) : null}

            {/* 表情面板(保留) */}
            {showEmoji ? (
              <ScrollView
                scrollY
                className="input-area-emoji-panel"
                style={{
                  marginBottom: toUnit(INPUT_AREA_AI_HOME_INLINE_GAP_PX),
                  flexBasis: '100%',
                }}
              >
                <View
                  className="flex flex-wrap"
                  style={{ padding: toUnit(INPUT_AREA_AI_HOME_INLINE_GAP_PX) }}
                >
                  {EMOJI_LIST.map((e, i) => (
                    <Button
                      size="icon"
                      variant="ghost"
                      key={i}
                      onClick={() => handleEmojiPick(e)}
                      hoverClass="opacity-60"
                    >
                      <Text className="text-title">{e}</Text>
                    </Button>
                  ))}
                </View>
              </ScrollView>
            ) : null}

            {/* 内层 search-box(语音/文字输入区,对齐原项目 .search-box.search-boxa) */}
            <View
              className="search-box-inner"
              style={{
                position: 'relative',
                display: 'flex',
                padding: 0,
                background: 'transparent',
                width: '100%',
                ...(isFangdaActive
                  ? { height: '100%', justifyContent: 'space-between', alignItems: 'flex-end' }
                  : {}),
              }}
            >
              {/* 语音切换按钮 search-box1:50rpx×48rpx */}
              <Button
                size="icon-xs"
                variant="ghost"
                ariaRole="button"
                ariaLabel={t('aiMultimodal.audioMode')}
                style={{
                  marginRight: mode === 'voice' ? '0' : toUnit(INPUT_AREA_VOICE_BTN_GAP_PX),
                }}
                onClick={toggleMode}
                hoverClass="opacity-60"
              >
                {/* 文字态 → 切到语音(lucide Mic)/ 语音态 → 切回文字(lucide Keyboard),
                    与 RN `voiceBtn` 那对 `<Mic size={20}/>` / `<Keyboard size={20}/>` 同字形同墨迹档 */}
                <LineIcon
                  className="search-box1-img"
                  name={mode === 'voice' ? 'keyboard' : 'mic'}
                  size={toUnit(INPUT_AREA_GLYPH_MD_PX)}
                />
              </Button>

              {/* textarea search-input(对齐原项目 textarea.search-input)
                  始终渲染:语音模式时通过 position:absolute + zIndex:-1 隐藏(对齐原项目 disabled 控制逻辑) */}
              <Textarea
                className={cn(
                  'search-input',
                  isFangdaActive ? 'textarea-input' : '',
                  !isamplify && !isFangdaActive ? 'textarea-int' : '',
                )}
                style={
                  {
                    position: mode === 'voice' ? 'absolute' : 'relative',
                    top: 0,
                    left: 0,
                    right: 0,
                    bottom: 0,
                    zIndex: mode === 'voice' ? -1 : 1,
                    maxHeight: isFangdaActive ? 'none' : toUnit(INPUT_AREA_INPUT_MAX_HEIGHT_PX),
                    padding: textareaPadding,
                    // 正文字号统一走共享 INPUT_AREA_INPUT_FONT_PX(14),行高取主输入卡共享档
                    // MASTER_COMPOSER_SPEC.input.lineHeight(19.25,与 Web/RN 同源),最小高 48 同共享档。
                    fontSize: toUnit(INPUT_AREA_INPUT_FONT_PX),
                    color: 'var(--color-foreground)',
                    lineHeight: toUnit(MASTER_COMPOSER_SPEC.input.lineHeight),
                    flex: 1,
                    minHeight: toUnit(INPUT_AREA_INPUT_MIN_HEIGHT_PX),
                  } as CSSProperties
                }
                value={value}
                placeholder={placeholder || t('messageInput.placeholder')}
                placeholderStyle={`color: var(--color-muted-foreground); font-size: ${toUnit(INPUT_AREA_INPUT_FONT_PX)};`}
                maxlength={maxLength}
                autoFocus={autoFocus}
                autoHeight
                onInput={handleInput}
                onConfirm={handleSend}
                confirmType="send"
                cursorSpacing={44}
                adjustPosition={false}
                disabled={mode === 'voice' || recording}
                onFocus={handleFocus}
                onBlur={handleBlur}
                onTouchStart={() => onInputClick?.()}
                onKeyboardHeightChange={handleKeyboardHeightChange}
              />
              {value.length > 0 ? (
                <Text
                  className="input-area-counter"
                  numberOfLines={1}
                  style={{
                    position: 'absolute',
                    right: toUnit(MASTER_COMPOSER_SPEC.input.counterRight),
                    bottom: toUnit(rnSpacing['2xs']),
                    paddingLeft: toUnit(rnSpacing.xs),
                    paddingRight: toUnit(rnSpacing.xs),
                    backgroundColor: 'var(--color-card)',
                    fontSize: taroType.badge.fontSize,
                    lineHeight: taroType.badge.lineHeight,
                    color: 'var(--color-muted-foreground)',
                    opacity: MASTER_COMPOSER_SPEC.input.counterOpacity,
                  }}
                >
                  {tt('charCount', '{count} 字符', { count: value.length })}
                </Text>
              ) : null}

              {/* 语音波形动画 voice-bar-animation(对齐原项目 v-if="isVoiceAnimationActive")
                  语音模式时渲染:30 根线,recording 时添加 line1~line30 类名触发动画 */}
              {mode === 'voice' ? (
                <View
                  style={{ flex: 1, display: 'flex', alignItems: 'center' }}
                  onTouchStart={handleVoiceStart}
                  onTouchEnd={handleVoiceEnd}
                  onTouchCancel={handleVoiceCancel}
                >
                  <View className="voice-bar-animation">
                    {Array.from({ length: 30 }).map((_, n) => (
                      <View key={n} className={cn('line', recording ? `line${n + 1}` : '')} />
                    ))}
                  </View>
                </View>
              ) : null}

              {/* 放大按钮(对齐原项目 isamplify && !isVoiceAnimationActive && !isFangdaActive)
                  位置:absolute right:0 top:12rpx 40×40 z-index:2,图标 48×48 widthFix */}
              {mode === 'text' && isamplify && !recording && !isFangdaActive ? (
                <View
                  className="search-right"
                  style={{
                    position: 'absolute',
                    justifyContent: 'flex-end',
                    right: 0,
                    top: toUnit(INPUT_AREA_FANGDA_TOP_PX),
                    width: toUnit(INPUT_AREA_EXPAND_BTN_BOX_PX),
                    height: toUnit(INPUT_AREA_EXPAND_BTN_BOX_PX),
                    zIndex: 2,
                  }}
                >
                  <View className="search-box3">
                    {/* 放大:与 RN 底部辅助行「放大」槽位同一个 lucide 字形(Maximize) */}
                    <Button
                      size="icon-xs"
                      variant="ghost"
                      ariaRole="button"
                      ariaLabel={t('ai.pane.elementPack.imagePreview.zoomIn')}
                      hoverClass="opacity-60"
                      onClick={toggleFangda}
                    >
                      <LineIcon name="maximize" size={toUnit(INPUT_AREA_AI_HOME_EXPAND_GLYPH_PX)} />
                    </Button>
                  </View>
                </View>
              ) : null}

              {/* 缩小按钮(对齐原项目 isFangdaActive,含 search_suo 类)
                  位置:absolute right:0 top:12rpx 40×40 z-index:2,图标 48×48 widthFix */}
              {mode === 'text' && isFangdaActive ? (
                <View
                  className="search-right search-suo"
                  style={{
                    position: 'absolute',
                    justifyContent: 'flex-end',
                    right: 0,
                    top: toUnit(INPUT_AREA_FANGDA_TOP_PX),
                    width: toUnit(INPUT_AREA_EXPAND_BTN_BOX_PX),
                    height: toUnit(INPUT_AREA_EXPAND_BTN_BOX_PX),
                    zIndex: 2,
                  }}
                >
                  <View className="search-box3">
                    {/* 缩小:Maximize 的成对档 lucide Minimize(登记表同名键 minimize) */}
                    <Button
                      size="icon-xs"
                      variant="ghost"
                      ariaRole="button"
                      ariaLabel={t('ai.pane.elementPack.imagePreview.zoomOut')}
                      hoverClass="opacity-60"
                      onClick={toggleFangda}
                    >
                      <LineIcon name="minimize" size={toUnit(INPUT_AREA_AI_HOME_EXPAND_GLYPH_PX)} />
                    </Button>
                  </View>
                </View>
              ) : null}

              {/* 占位 search-right(opacity:0 + pointerEvents:none):撑开 textarea 宽度避让右侧图标(对齐原项目 line 119-149) */}
              <View
                className="search-right"
                style={{ position: 'relative', opacity: 0, pointerEvents: 'none' }}
              >
                <View className="search-box2">
                  <LineIcon
                    className={cn('search-box2-img', isShowIcon ? 'rotate-icon' : '')}
                    name="plus"
                    size={toUnit(INPUT_AREA_CONTROL_GLYPH_PX)}
                  />
                </View>
                <View className="search-box3">
                  <LineIcon
                    className="search-box3-img"
                    name="send"
                    size={toUnit(INPUT_AREA_CONTROL_GLYPH_PX)}
                    color="var(--color-brand)"
                    style={{ marginLeft: toUnit(INPUT_AREA_AI_HOME_SEND_ICON_MARGIN_PX) }}
                  />
                </View>
              </View>

              {/* 可见 search-right:绝对定位 right:6rpx bottom:calc(50% - 26rpx) */}
              <View
                className="search-right"
                style={{
                  position: 'absolute',
                  // 统一到两端共用的 4(8rpx)档,替换原先只服务本端的 3(6rpx)。
                  right: rpx(8),
                  bottom: 'calc(50% - 26rpx)',
                  display: 'flex',
                  justifyContent: 'space-around',
                  alignItems: 'center',
                  zIndex: 2,
                }}
              >
                {/* 附件按钮 search-box2:controlBox 32px→64rpx(sm 档),默认可见,isShowIcon 只控制旋转 */}
                <Button
                  size="icon"
                  variant="ghost"
                  ariaRole="button"
                  ariaLabel={t('a11y.addAttachment')}
                  onClick={handleUploadToggle}
                  hoverClass="opacity-60"
                >
                  {/* 与 RN PlusButton 同槽同档:方块 `controlBox`(32)、墨迹 `controlGlyph`(14);
                      激活态两端同一对 cta 实底 + 配对前景(web 的触发钮是 ghost,取 RN 的激活形态,
                      因为两端的"展开面板"高亮此前一端有一端无)。 */}
                  <View
                    className={cn(
                      'ui-control flex items-center justify-center rounded-md',
                      isShowIcon ? 'bg-cta text-cta-foreground' : '',
                    )}
                    style={{
                      width: rpx(taroGeometry.controlBox),
                      height: rpx(taroGeometry.controlBox),
                    }}
                  >
                    <LineIcon
                      className={cn('search-box2-img', isShowIcon ? 'rotate-icon' : '')}
                      name="plus"
                      size={toUnit(INPUT_AREA_CONTROL_GLYPH_PX)}
                      color={isShowIcon ? 'var(--color-cta-foreground)' : undefined}
                    />
                  </View>
                </Button>

                {/* 清空 + 发送 search-box3 */}
                <View className="search-box3">
                  {/* 清空按钮:叉号与 RN 附件删除角标同字形(lucide X),盒仍是 50rpx 档 */}
                  {mode === 'text' && value.length > 0 ? (
                    <Button
                      size="icon-xs"
                      variant="ghost"
                      ariaRole="button"
                      ariaLabel={t('common.clear')}
                      hoverClass="opacity-60"
                      style={{ marginRight: toUnit(INPUT_AREA_AI_HOME_INLINE_GAP_PX) }}
                      onClick={handleClear}
                    >
                      <LineIcon name="x" size={toUnit(INPUT_AREA_CONTROL_GLYPH_PX)} />
                    </Button>
                  ) : null}

                  {/* 发送按钮:与 RN `<Send>`、web 发送钮同一组档 —— 方块 `GEOMETRY_PX.controlBox`(32)
                      实底 cta + 配对前景,墨迹 `controlGlyph`(14)。此前本端是 25 的裸图标 + 品牌绿前景,
                      而 RN/web 是 32 黑底白字方块的同一枚控件,即"两端还是不一样"里最显眼的一格。 */}
                  <Button
                    size="icon"
                    variant="default"
                    ariaRole="button"
                    ariaLabel={t('chat.send')}
                    className="ml-sm"
                    hoverClass="opacity-60"
                    onClick={handleSend}
                  >
                    <LineIcon
                      className="search-box3-img"
                      name="send"
                      size={toUnit(INPUT_AREA_CONTROL_GLYPH_PX)}
                      color="var(--color-cta-foreground)"
                    />
                  </Button>
                </View>
              </View>
            </View>
          </View>
        </View>
      </View>
    )
  }

  // ===== default 模式:兼容旧调用(适配父容器 column 布局,占满宽度)=====
  return (
    <View className="w-full">
      {showEmoji ? (
        <ScrollView scrollY className="h-[calc(var(--spacing-6xl)*3)] mb-sm">
          <View className="flex flex-wrap p-sm">
            {EMOJI_LIST.map((e, i) => (
              // 在 weapp 端为死样式(:active 伪类对 View 不生效),改用 hoverClass 按压反馈
              <Button
                size="icon-xl"
                variant="ghost"
                key={i}
                onClick={() => handleEmojiPick(e)}
                hoverClass="opacity-60"
              >
                <Text className="text-display">{e}</Text>
              </Button>
            ))}
          </View>
        </ScrollView>
      ) : null}

      <View className="flex items-center w-full">
        <View className="flex items-center mr-sm flex-shrink-0">
          {/* 在 weapp 端为死样式(:active 伪类对 View 不生效),改用 hoverClass 按压反馈 */}
          <Button
            size="icon-lg"
            variant="ghost"
            ariaRole="button"
            ariaLabel={t(mode === 'text' ? 'aiMultimodal.audioMode' : 'aiMultimodal.textMode')}
            className={mode === 'voice' ? 'text-primary' : 'text-muted-foreground'}
            onClick={toggleMode}
            hoverClass="opacity-60"
          >
            {/* 文字态 = 切到语音(Mic)/ 语音态 = 切回文字(Keyboard),与 RN 同一对字形;
                取色沿用本 View 上原有的 text-primary / text-muted-foreground 两态 */}
            <LineIcon
              name={mode === 'text' ? 'mic' : 'keyboard'}
              size={toUnit(INPUT_AREA_GLYPH_MD_PX)}
              color={mode === 'voice' ? 'var(--color-primary)' : 'var(--color-muted-foreground)'}
            />
          </Button>
        </View>

        {mode === 'text' ? (
          <View
            className="flex-1 bg-muted rounded-md py-sm flex items-center"
            // 输入行最小高 = INPUT_AREA_INPUT_MIN_HEIGHT_PX(48) —— 与 RN 卡片输入行 MIN_INPUT_HEIGHT
            // 同一枚档;横向内衬统一取 INPUT_AREA_INPUT_PADDING_X_PX(12,与 RN input 横距同档)。
            style={{
              position: 'relative',
              minHeight: toUnit(INPUT_AREA_INPUT_MIN_HEIGHT_PX),
              paddingLeft: toUnit(INPUT_AREA_INPUT_PADDING_X_PX),
              paddingRight: toUnit(INPUT_AREA_INPUT_PADDING_X_PX),
            }}
          >
            <Textarea
              className="w-full text-body text-foreground dark:text-muted-foreground bg-transparent"
              // 默认变体输入框上限 = INPUT_AREA_INPUT_MAX_HEIGHT_PX(148 = 6 行),
              // 与 RN 卡片式 MAX_INPUT_HEIGHT 同一枚档;收编前写 rpx(240)=120 是漏侧漂移(详见 import 注)。
              style={{
                maxHeight: toUnit(INPUT_AREA_INPUT_MAX_HEIGHT_PX),
                width: '100%',
              }}
              value={value}
              placeholder={placeholder || t('messageInput.placeholder')}
              placeholderStyle={`color: var(--color-muted-foreground); font-size: ${toUnit(INPUT_AREA_INPUT_FONT_PX)};`}
              maxlength={maxLength}
              autoFocus={autoFocus}
              autoHeight
              onInput={handleInput}
              onConfirm={handleSend}
              confirmType="send"
              cursorSpacing={20}
              adjustPosition
              disabled={recording}
              onFocus={handleFocus}
              onBlur={handleBlur}
              onTouchStart={() => onInputClick?.()}
              onKeyboardHeightChange={handleKeyboardHeightChange}
            />
            {value.length > 0 ? (
              <Text
                numberOfLines={1}
                style={{
                  position: 'absolute',
                  right: toUnit(INPUT_AREA_CONTROL_RIGHT_PX),
                  bottom: toUnit(INPUT_AREA_COUNTER_BOTTOM_PX),
                  fontSize: taroType.badge.fontSize,
                  lineHeight: taroType.badge.lineHeight,
                  color: 'var(--color-muted-foreground)',
                }}
              >
                {tt('charCount', '{count} 字符', { count: value.length })}
              </Text>
            ) : null}
          </View>
        ) : (
          <View
            className={`flex-1 min-h-4xl mx-sm rounded-md flex items-center justify-center text-body ${recording ? 'bg-[var(--color-danger-light)] text-destructive' : 'bg-muted text-foreground dark:text-muted-foreground'}`}
            onTouchStart={handleVoiceStart}
            onTouchEnd={handleVoiceEnd}
            onTouchCancel={handleVoiceCancel}
          >
            <Text>
              {recording ? t('ai.inputArea.releaseToSend') : t('ai.inputArea.holdToSpeak')}
            </Text>
          </View>
        )}

        <View className="flex items-center ml-sm flex-shrink-0">
          {mode === 'text' ? (
            // 开关钮载体 = 矢量(AGENTS §4「UI 图标一律用矢量图标库,禁止 emoji 充当图标」);命中盒 w-9 h-9 / 圆角档 rounded-md / 开合两态色档与原字符实现同档,墨迹取本文件既有具名档 ⇒ 不新增端内数字
            <Button
              size="icon-xl"
              variant="ghost"
              ariaRole="button"
              ariaLabel={t('common.actions')}
              className={showEmoji ? 'text-primary' : 'text-muted-foreground'}
              hoverClass="opacity-60"
              onClick={toggleEmoji}
            >
              <LineIcon
                name="smile"
                size={toUnit(INPUT_AREA_GLYPH_MD_PX)}
                color={showEmoji ? 'var(--color-primary)' : 'var(--color-muted-foreground)'}
              />
            </Button>
          ) : null}
          <View className="flex flex-col items-center ml-xs">
            {/* 在 weapp 端为死样式(:active 伪类对 View 不生效),改用 hoverClass 按压反馈 */}
            <Button
              size="icon-lg"
              variant="ghost"
              ariaRole="button"
              ariaLabel={t('a11y.addAttachment')}
              className="text-muted-foreground"
              onClick={handleUploadToggle}
              hoverClass="opacity-60"
            >
              {/* 与 RN `PlusButton`(附件槽位)同字形:lucide Plus */}
              <LineIcon name="plus" size={toUnit(INPUT_AREA_GLYPH_MD_PX)} />
            </Button>
            <Text className="text-badge text-muted-foreground leading-none mt-[4rpx]">
              {t('messageInput.addFile')}
            </Text>
          </View>
        </View>

        {mode === 'text' ? (
          // active:bg-primary 在 weapp 端为死样式(:active 伪类对 View 不生效),改用 hoverClass 按压反馈
          <Button
            size="default"
            variant={canSend ? 'default' : 'tertiary'}
            className="ml-sm flex-shrink-0"
            onClick={handleSend}
            hoverClass="opacity-60"
          >
            <Text>{t('messageInput.send')}</Text>
          </Button>
        ) : null}
      </View>
    </View>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
