// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useI18n } from '@/i18n'

import { View, Text, ScrollView, Image, Video } from '@tarojs/components'
import { FocusTextarea as Textarea } from '@/components/FocusField'

import Taro from '@tarojs/taro'

import { useState, useCallback, useEffect } from 'react'

import { useUiField } from '@/lib/ui-field-registry'

import type { CSSProperties, ReactNode } from 'react'

import voiceRecorder from '@/utils/voice-recorder'

import { cn, rnRadiusFor, taroGeometry, taroType } from '@ihui/design-tokens'

// 放大钮内缩 / 语音钮间距 —— 唯一源在 @ihui/shared/ui/input-area-spec(与 RN 端同档);
// 本文件只做 rpx 换算。两侧的同族裸 6 必须同枚提交进 spec,漏一侧就是台账 +1(上一轮的 23→24)。
import {
  INPUT_AREA_FANGDA_TOP_PX,
  INPUT_AREA_VOICE_BTN_GAP_PX,
  INPUT_AREA_DOC_NAME_STRIP_PX,
  INPUT_AREA_EXPAND_BTN_BOX_PX,
  INPUT_AREA_AI_HOME_OVERLAY_TOP_PX,
  INPUT_AREA_AI_HOME_OVERLAY_BOTTOM_WITH_PANEL_PX,
  INPUT_AREA_AI_HOME_SEND_ICON_MARGIN_PX,
  INPUT_AREA_AI_HOME_INPUT_MAX_HEIGHT_PX,
  INPUT_AREA_INPUT_MAX_HEIGHT_PX,
  INPUT_AREA_INPUT_MIN_HEIGHT_PX,
  INPUT_AREA_AI_HOME_INLINE_GAP_PX,
  INPUT_AREA_AI_HOME_EMOJI_PANEL_H_PX,
  INPUT_AREA_AI_HOME_EMOJI_CELL_PX,
  INPUT_AREA_AI_HOME_VOICE_BTN_W_PX,
  INPUT_AREA_ATTACHMENT_BADGE_FONT_PX,
  INPUT_AREA_ATTACHMENT_BADGE_LINE_PX,
  INPUT_AREA_VIDEO_THUMB_W_PX,
  INPUT_AREA_VIDEO_THUMB_H_PX,
  INPUT_AREA_GLYPH_MD_PX,
  INPUT_AREA_CONTROL_GLYPH_PX,
  INPUT_AREA_AI_HOME_EXPAND_GLYPH_PX,
  INPUT_AREA_THUMB_GLYPH_PX,
  INPUT_AREA_ATTACHMENT_CLOSE_GLYPH_PX,
} from '@ihui/shared/ui/input-area-spec'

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

  // 全屏放大样式(对齐原项目 .input_area_active:top:120rpx bottom:112rpx)
  // 放大态 + isShowIcon 时底偏移走 spec(=292rpx);基础那支 rpx(112) 留在端内做字面量 ——
  // 56 这一档两端共享(RN 折叠 FAB 盒同为 56),收编它会把共用档变成"仅 RN 档",台账不减反增。
  const fangdaStyle: CSSProperties = isFangdaActive
    ? {
        position: 'fixed',
        top: toUnit(INPUT_AREA_AI_HOME_OVERLAY_TOP_PX),
        left: 0,
        right: 0,
        // 放大浮层距底:基础档 112rpx(=56)只在小程序这一侧(本组件 fixed 全屏浮层;RN 走 Modal 无此层)
        // ⇒ 台账里它是 A 组「仅小程序 56」,属"另一端无此元素"。故意不收进表:56 不是
        // design-tokens 间距档成员,收编只能新造一枚只服务单端的常量(那是单端档的另一种形态)。
        bottom: isShowIcon ? toUnit(INPUT_AREA_AI_HOME_OVERLAY_BOTTOM_WITH_PANEL_PX) : rpx(112),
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
    setMode((m) => (m === 'text' ? 'voice' : 'text'))
    setShowEmoji(false)
  }, [])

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
            padding: `${rpx(10)} ${rpx(20)} ${rpx(20)}`,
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
                      size="auto"
                      variant="bare"
                      ariaRole="button"
                      ariaLabel={t('chat.imageDelete')}
                      className="imgs-list-close"
                      style={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}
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
                          width: toUnit(INPUT_AREA_VIDEO_THUMB_W_PX),
                          height: toUnit(INPUT_AREA_VIDEO_THUMB_H_PX),
                        }}
                      >
                        <Video
                          src={item.video_url || ''}
                          poster={item.imgUrl}
                          showCenterPlayBtn={false}
                          showPlayBtn={false}
                          enableProgressGesture={false}
                          controls={false}
                          autoplay={false}
                          showFullscreenBtn={false}
                          objectFit="contain"
                          style={{
                            width: toUnit(INPUT_AREA_VIDEO_THUMB_W_PX),
                            height: toUnit(INPUT_AREA_VIDEO_THUMB_H_PX),
                            borderRadius: rnRadiusFor.card,
                          }}
                        />
                      </View>
                    ) : item.fileType === 'document' ? (
                      /* 文档缩略占位:与 RN `thumbDoc` 里的 lucide FileText 同字形、
                         同墨迹档(INPUT_AREA_THUMB_GLYPH_PX),占位盒仍是 .imgs-list-item-img 类臂 */
                      <View
                        className="imgs-list-item-img"
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                        }}
                      >
                        <LineIcon name="file-text" size={toUnit(INPUT_AREA_THUMB_GLYPH_PX)} />
                      </View>
                    ) : (
                      <Image src={item.imgUrl} className="imgs-list-item-img" mode="heightFix" />
                    )}
                    {/* 附件类型角标:文档/视频(对齐 messageInput.document/video) */}
                    {item.fileType === 'document' || item.fileType === 'video' ? (
                      <View
                        style={{
                          position: 'absolute',
                          right: 0,
                          bottom: 0,
                          padding: `${rpx(2)} ${rpx(10)}`,
                          fontSize: toUnit(INPUT_AREA_ATTACHMENT_BADGE_FONT_PX),
                          lineHeight: toUnit(INPUT_AREA_ATTACHMENT_BADGE_LINE_PX),
                          background: 'var(--color-scrim)',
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
                style={{
                  height: toUnit(INPUT_AREA_AI_HOME_EMOJI_PANEL_H_PX),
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
                      size="auto"
                      variant="bare"
                      key={i}
                      className="flex items-center justify-center"
                      // 字级 rpx(32) 留在端内:16 这一档两端共享(RN 图标墨迹同为 16),
                      // 收进表会把共用档变成"仅 RN 档"(台账不减反增)
                      style={{
                        width: toUnit(INPUT_AREA_AI_HOME_EMOJI_CELL_PX),
                        height: toUnit(INPUT_AREA_AI_HOME_EMOJI_CELL_PX),
                        fontSize: taroType.title.fontSize,
                      }}
                      onClick={() => handleEmojiPick(e)}
                      hoverClass="opacity-60"
                    >
                      <Text>{e}</Text>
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
                size="auto"
                variant="bare"
                ariaRole="button"
                ariaLabel={t('aiMultimodal.audioMode')}
                className={cn('search-box1', mode === 'voice' ? 'active' : '')}
                style={{
                  width: toUnit(INPUT_AREA_AI_HOME_VOICE_BTN_W_PX),
                  // 高度收敛到 48rpx(=24):RN 删除框内放大钮后,原 22 档失去对端出处;
                  // 24 是两端共用档(design-tokens 间距档 rnSpacing.2xl),不再单独占一档。
                  height: rpx(48),
                  display: 'flex',
                  alignItems: 'center',
                  flex: 'none',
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
                    maxHeight: isFangdaActive
                      ? 'none'
                      : toUnit(INPUT_AREA_AI_HOME_INPUT_MAX_HEIGHT_PX),
                    padding: textareaPadding,
                    // 字号 36rpx(=18)与行高 40rpx(=20)留在端内:两档都两端共享(RN 框外发送钮
                    // 字形/删除角标盒取 18,图标墨迹取 20),把小程序这一侧收进表会把共用档翻成
                    // "仅 RN 档"(台账 23→24 那一型);ai-home 18 与 RN 卡片 14 的字号分叉待裁决
                    fontSize: taroType.subtitle.fontSize,
                    color: 'var(--color-foreground)',
                    lineHeight: rpx(40),
                    flex: 1,
                    // 同语音钮高度:22 档收敛到两端共用 24(48rpx)
                    minHeight: rpx(48),
                  } as CSSProperties
                }
                value={value}
                placeholder={placeholder || t('messageInput.placeholder')}
                placeholderStyle={`color: var(--color-muted-foreground); font-size: ${taroType.subtitle.fontSize};`}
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
                      size="auto"
                      variant="bare"
                      ariaRole="button"
                      ariaLabel={t('ai.pane.elementPack.imagePreview.zoomIn')}
                      className="search-box3-img flex items-center justify-center"
                      hoverClass="opacity-60"
                      style={{
                        width: toUnit(INPUT_AREA_AI_HOME_EXPAND_GLYPH_PX),
                        height: toUnit(INPUT_AREA_AI_HOME_EXPAND_GLYPH_PX),
                      }}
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
                      size="auto"
                      variant="bare"
                      ariaRole="button"
                      ariaLabel={t('ai.pane.elementPack.imagePreview.zoomOut')}
                      className="search-box3-img flex items-center justify-center"
                      hoverClass="opacity-60"
                      style={{
                        width: toUnit(INPUT_AREA_AI_HOME_EXPAND_GLYPH_PX),
                        height: toUnit(INPUT_AREA_AI_HOME_EXPAND_GLYPH_PX),
                      }}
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
                  // right: 6rpx(=3)—— 本处是"3"在小程序侧的唯一出处;RN 侧的 3 是波形条 gap / width,
                  // 不同元素巧合同值。若本处改指具名档,小程序侧 3 消失 ⇒ 台账当场多一条「仅 RN 3」
                  // 假分叉(同类机制见 INPUT_AREA_VOICE_BTN_GAP_PX 的注),故留端内并在此留痕。
                  right: rpx(6),
                  bottom: 'calc(50% - 26rpx)',
                  display: 'flex',
                  justifyContent: 'space-around',
                  alignItems: 'center',
                  zIndex: 2,
                }}
              >
                {/* 附件按钮 search-box2:controlBox 32px→64rpx(sm 档),默认可见,isShowIcon 只控制旋转 */}
                <Button
                  size="auto"
                  variant="bare"
                  ariaRole="button"
                  ariaLabel={t('a11y.addAttachment')}
                  className="search-box2"
                  style={{
                    width: rpx(taroGeometry.controlBox),
                    height: rpx(taroGeometry.controlBox),
                  }}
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
                      size="auto"
                      variant="bare"
                      ariaRole="button"
                      ariaLabel={t('common.clear')}
                      className="search-box3-img flex items-center justify-center"
                      hoverClass="opacity-60"
                      style={{
                        width: toUnit(INPUT_AREA_CONTROL_GLYPH_PX),
                        height: toUnit(INPUT_AREA_CONTROL_GLYPH_PX),
                        marginRight: toUnit(INPUT_AREA_AI_HOME_INLINE_GAP_PX),
                      }}
                      onClick={handleClear}
                    >
                      <LineIcon name="x" size={toUnit(INPUT_AREA_CONTROL_GLYPH_PX)} />
                    </Button>
                  ) : null}

                  {/* 发送按钮:与 RN `<Send>`、web 发送钮同一组档 —— 方块 `GEOMETRY_PX.controlBox`(32)
                      实底 cta + 配对前景,墨迹 `controlGlyph`(14)。此前本端是 25 的裸图标 + 品牌绿前景,
                      而 RN/web 是 32 黑底白字方块的同一枚控件,即"两端还是不一样"里最显眼的一格。 */}
                  <Button
                    size="auto"
                    variant="bare"
                    ariaRole="button"
                    ariaLabel={t('chat.send')}
                    className="flex items-center justify-center ml-sm rounded-md bg-cta text-cta-foreground"
                    style={{
                      width: rpx(taroGeometry.controlBox),
                      height: rpx(taroGeometry.controlBox),
                    }}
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
                size="auto"
                variant="bare"
                key={i}
                className="flex items-center justify-center text-display"
                onClick={() => handleEmojiPick(e)}
                hoverClass="opacity-60"
                style={{ width: rpx(80), height: rpx(80) }}
              >
                <Text>{e}</Text>
              </Button>
            ))}
          </View>
        </ScrollView>
      ) : null}

      <View className="flex items-center w-full">
        <View className="flex items-center mr-sm flex-shrink-0">
          {/* 在 weapp 端为死样式(:active 伪类对 View 不生效),改用 hoverClass 按压反馈 */}
          <Button
            size="auto"
            variant="bare"
            ariaRole="button"
            ariaLabel={t(mode === 'text' ? 'aiMultimodal.audioMode' : 'aiMultimodal.textMode')}
            className={`  flex items-center justify-center rounded-md ${mode === 'voice' ? 'text-primary' : 'text-muted-foreground'}`}
            onClick={toggleMode}
            hoverClass="opacity-60"
            style={{ width: rpx(72), height: rpx(72) }}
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
            className="flex-1 bg-muted rounded-md px-md py-sm flex items-center"
            // 输入行最小高 = INPUT_AREA_INPUT_MIN_HEIGHT_PX(48) —— 与 RN 卡片输入行 MIN_INPUT_HEIGHT
            // 同一枚档。收编前 className 写 `min-h-10`(=40,Tailwind 刻度),两端同元素差 8px;
            // 且 `min-h-*` 不在几何维的刻度档正则里 ⇒ 该值此前根本没进读数面(门 128 读成"仅 RN 档 48")。
            style={{ minHeight: toUnit(INPUT_AREA_INPUT_MIN_HEIGHT_PX) }}
          >
            <Textarea
              className="w-full text-body text-foreground dark:text-muted-foreground bg-transparent"
              // 默认变体输入框上限 = INPUT_AREA_INPUT_MAX_HEIGHT_PX(148 = 6 行),
              // 与 RN 卡片式 MAX_INPUT_HEIGHT 同一枚档;收编前写 rpx(240)=120 是漏侧漂移(详见 import 注)。
              style={{
                minHeight: rpx(40),
                maxHeight: toUnit(INPUT_AREA_INPUT_MAX_HEIGHT_PX),
                width: '100%',
              }}
              value={value}
              placeholder={placeholder || t('messageInput.placeholder')}
              placeholderStyle={`color: var(--color-muted-foreground); font-size: ${taroType.body.fontSize};`}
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
              size="auto"
              variant="bare"
              ariaRole="button"
              ariaLabel={t('common.actions')}
              className={`  flex items-center justify-center rounded-md ${showEmoji ? 'text-primary' : 'text-muted-foreground'}`}
              hoverClass="opacity-60"
              onClick={toggleEmoji}
              style={{ minWidth: rpx(80), minHeight: rpx(80) }}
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
              size="auto"
              variant="bare"
              ariaRole="button"
              ariaLabel={t('a11y.addAttachment')}
              className="flex items-center justify-center rounded-md text-muted-foreground"
              onClick={handleUploadToggle}
              hoverClass="opacity-60"
              style={{ width: rpx(72), height: rpx(72) }}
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
            size="auto"
            variant="bare"
            className={`ml-sm px-lg  leading-9 rounded-md text-body flex-shrink-0 ${canSend ? 'bg-cta text-cta-foreground' : 'bg-muted text-muted-foreground'}`}
            onClick={handleSend}
            hoverClass="opacity-60"
            style={{ height: rpx(72) }}
          >
            <Text>{t('messageInput.send')}</Text>
          </Button>
        ) : null}
      </View>
    </View>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
