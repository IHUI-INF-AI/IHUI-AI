// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 会话屏底部输入条的**装配点**(2026-12-05 重写)。
//
// 改造前:透传 BottomActionBar 聊天分支 —— 模型条独立一行 + 输入行 + 悬浮「/」FAB
// + 悬浮语音笔记块,与首页那张输入卡是两张脸。
// 改造后:直接渲染**首页同一张** `InputArea`(variant 走 showVoiceMic 的大输入框分支),
// 模型选择/配置、`+`、语音、语音笔记全部收进卡内工具条;`+` 打开共享 AddPanel,
// 低频能力(本地附件 / ƒ 函数 / 放大 / 压缩上下文 / 斜杠命令)进面板。
//
// ChatScreen 的入参契约(`BottomActionBarProps`)保持不变 —— 它不用改一行就能换皮。

import { useMemo, useState } from 'react'
import { StyleSheet, View } from 'react-native'
import {
  Camera,
  Folder,
  Image as ImageIcon,
  Library,
  MessageCircle,
  Mic,
  Palette,
  PenLine,
  Scissors,
  Slash,
  SquareFunction,
} from 'lucide-react-native'
import type {
  BottomActionBarIconType,
  BottomActionBarProps,
} from '../../components/BottomActionBar'
import { AddPanel, type AddPanelItem } from '../../components/AddPanel'
import { InputArea, type InputImageItem } from '../../components/InputArea'
import { InputDock } from '../../components/InputDock'
import { VoiceNote } from './VoiceNote'
import { OptionChip } from '@ihui/ui-native'
import { ICON_SIZES, FONT_WEIGHTS, rnSpacing } from '@ihui/design-tokens'
import { BOTTOM_ACTION_BAR_CHIP_FONT_PX } from '@ihui/shared/ui/bottom-action-bar-spec'
import { tokens } from '../../theme/active-tokens'
import { useI18n } from '../../i18n'
import {
  matchSlashCommands,
  resolveSlashCommands,
  type SlashCommand,
} from '../../lib/slash-commands'
import { SlashCommandPalette } from './SlashCommandPalette'

interface ChatInputBarProps extends BottomActionBarProps {
  /** 点「/」入口(上层可用于埋点/自行开面板;组件内同时自开 palette) */
  onOpenSlashCommands?: () => void
  /** palette 选中命令回调(真实动作由上层按 cmd.id 接线) */
  onSlashCommand?: (cmd: SlashCommand) => void
  /** D43 票③ RN 会话屏挂载位:语音笔记按 Web 信息架构收进「+」面板,
   *  不再常驻输入框工具条(与 Web 底栏保持「+ / 实时语音 / 模型 / 发送」同序同图标)。 */
  voiceNoteConversationId?: string | null
  /** 语音笔记「插入对话」出口(追加到当前草稿) */
  onVoiceNoteInsert?: (text: string) => void
  /** 录音转写中:与首页共用同一张输入卡的忙碌态,缺省 false */
  voiceTranscribing?: boolean
  /** 清除当前模型(回到自动):与首页同一条交互 */
  onClearModel?: () => void
  /** 进入会话即聚焦输入框 */
  autoFocus?: boolean
  /** 键盘高度透出(px,0=收起) */
  onKeyboardHeightChange?: (height: number) => void
  /** 2026-12-23:作业拍照批改快捷提示词 —— 有图直发，无图先选图再自动上传发送(与 Web 同源) */
  onQuickMarkingPrompt?: () => void
  /** 快捷批改正在选图/上传时禁用按钮 */
  quickMarkingBusy?: boolean
}

/** 图标按钮组清单(相机/相册/本地文件/微信文件):输入栏「+」面板唯一一份,不另抄。 */
const ICON_GROUP_ITEMS: ReadonlyArray<{
  type: BottomActionBarIconType
  label: string
  Icon: typeof Camera
}> = [
  { type: 'camera', label: 'bab.camera', Icon: Camera },
  { type: 'album', label: 'bab.album', Icon: ImageIcon },
  { type: 'file', label: 'bab.localFile', Icon: Folder },
  { type: 'wxfile', label: 'bab.wxFile', Icon: MessageCircle },
]

export function ChatInputBar(props: ChatInputBarProps) {
  const { t } = useI18n()
  const [paletteVisible, setPaletteVisible] = useState(false)
  // palette 查询词:初始 '',打开瞬间用输入框当前文本播种(输入框文本即过滤词)。
  const [query, setQuery] = useState('')
  /** 语音笔记面板:+ 面板项只负责拉起,面板本体仍由唯一 VoiceNote 组件承载 */
  const [voiceNoteVisible, setVoiceNoteVisible] = useState(false)

  // 命令表:注册表只登记 i18n 键,本地化在装配点做一次(文案要打在本地化面上,
  // 否则中文用户按「总结」筛不出 /summary)。
  const commands = useMemo(() => resolveSlashCommands(t), [t])
  const candidates: readonly SlashCommand[] = query.startsWith('/')
    ? matchSlashCommands(query, commands)
    : commands

  const { prompt, inputAreaProps, onPromptChange, onSend } = props
  const value = inputAreaProps?.value ?? prompt ?? ''
  const onChangeText = inputAreaProps?.onChangeText ?? onPromptChange
  const placeholder = inputAreaProps?.placeholder ?? props.placeholder ?? t('chat.inputPlaceholder')
  const disabled = inputAreaProps?.disabled ?? props.disabled ?? false
  // 发送:inputAreaProps.onSubmit 优先(与旧 BottomActionBar 契约同义),否则回落到扁平 onSend
  const handleSubmit = (text: string): void => {
    if (inputAreaProps?.onSubmit) {
      inputAreaProps.onSubmit(text)
    } else {
      onSend?.()
    }
  }
  // 模型钮长按:旧契约 onModelConfigChange 优先,未传时沿用 onShowModelConfig(打开参数配置)
  const handleModelLongPress =
    props.onModelConfigChange !== undefined
      ? () => props.onModelConfigChange?.({ trigger: 'model-name-longpress' })
      : props.onShowModelConfig
  const panelVisible = props.plusActive === true || props.isShowIcon === true

  const openPalette = () => {
    setQuery(value)
    setPaletteVisible(true)
    props.onOpenSlashCommands?.()
  }

  // 图标组(相机/相册/本地文件/微信文件):清单定义在本文件顶部,单一真相源
  const iconItems: AddPanelItem[] = ICON_GROUP_ITEMS.map((item) => ({
    key: item.type,
    label: t(item.label),
    icon: <item.Icon size={ICON_SIZES['2xl']} color={tokens.text.secondary} />,
    onPress: () => props.onIconClick?.(item.type),
  }))

  // 低频能力:原先散在输入条上方的辅助行,现在全进「+」面板(一步可达,不再挤输入卡)
  const extraItems: AddPanelItem[] = []
  // 回答风格(2026-12-22 李总拍板):入口从隐藏长按挪到「+」面板第一层,人人可用
  const openAnswerStyle = props.onShowModelConfig
  if (openAnswerStyle !== undefined) {
    extraItems.push({
      key: 'answer-style',
      label: t('chat.sampling.trigger'),
      icon: <Palette size={ICON_SIZES['2xl']} color={tokens.text.secondary} />,
      onPress: openAnswerStyle,
    })
  }
  if (props.onAddFile !== undefined) {
    extraItems.push({
      key: 'add-file',
      label: t('messageInput.addFile'),
      icon: <Folder size={ICON_SIZES['2xl']} color={tokens.text.secondary} />,
      onPress: props.onAddFile,
    })
  }
  if (props.onFunctionHandle !== undefined) {
    extraItems.push({
      key: 'function',
      label: t('chat.fnTitle'),
      icon: <SquareFunction size={ICON_SIZES['2xl']} color={tokens.text.secondary} />,
      onPress: props.onFunctionHandle,
    })
  }
  if (props.onCompactContext !== undefined) {
    extraItems.push({
      key: 'compact',
      label: t('messageInput.compactButton'),
      icon: <Scissors size={ICON_SIZES['2xl']} color={tokens.text.secondary} />,
      onPress: props.onCompactContext,
      disabled: props.compactContextLoading === true,
    })
  }
  extraItems.push({
    key: 'slash',
    label: t('slashCmd.paletteTitle'),
    icon: <Slash size={ICON_SIZES['2xl']} color={tokens.text.secondary} />,
    onPress: openPalette,
  })
  if (props.onVoiceNoteInsert !== undefined) {
    extraItems.push({
      key: 'voice-note',
      label: t('chat.voiceNote.title'),
      icon: <Mic size={ICON_SIZES['2xl']} color={tokens.text.secondary} />,
      onPress: () => setVoiceNoteVisible(true),
    })
  }

  const images: InputImageItem[] | undefined = props.images?.map((url, index) => ({
    id: `chat-img-${index}`,
    url,
    type: 'image' as const,
  }))

  const hasToggles = (props.toggleButtons?.length ?? 0) > 0

  return (
    <>
      {hasToggles ? (
        <View style={styles.toggleRow}>
          {props.toggleButtons?.map((btn) => (
            <OptionChip
              key={btn.key}
              selected={btn.active === true}
              role="button"
              onPress={() => {
                btn.onToggle?.()
                props.onToggle?.(btn)
              }}
              hitSlop={4}
              accessibilityLabel={btn.label}
              label={btn.label}
              variant="solid"
              bordered={false}
              palette={{
                activeBg: tokens.brand.cta,
                activeBorder: 'transparent',
                activeText: tokens.brand.ctaForeground,
                activeWeight: FONT_WEIGHTS.medium,
                inactiveBg: tokens.surface.muted,
                inactiveBorder: 'transparent',
                inactiveText: tokens.text.secondary,
                inactiveWeight: FONT_WEIGHTS.medium,
              }}
              style={styles.toggleChip}
              textStyle={styles.toggleChipText}
            />
          ))}
        </View>
      ) : null}
      {props.onQuickMarkingPrompt !== undefined && props.isLoading !== true ? (
        <View style={styles.quickPromptRow}>
          <OptionChip
            role="button"
            variant="outline"
            selected={false}
            onPress={props.onQuickMarkingPrompt}
            disabled={props.quickMarkingBusy === true}
            leading={<PenLine size={ICON_SIZES.md} color={tokens.text.secondary} />}
            label={t('eduMarking.chatQuickPrompt')}
            accessibilityLabel={`${t('eduMarking.chatQuickPrompt')} · ${t('eduMarking.chatQuickPromptHint')}`}
            testID="ai-marking-quick-prompt"
            style={styles.quickPromptChip}
            textStyle={styles.quickPromptChipText}
          />
        </View>
      ) : null}
      <InputDock>
        <InputArea
          value={value}
          onChangeText={(text) => onChangeText?.(text)}
          placeholder={placeholder}
          onSubmit={handleSubmit}
          disabled={disabled}
          loading={props.isLoading === true}
          onStop={props.onStop}
          onInterruptAndSend={props.onInterruptAndSend}
          onSteer={props.onSteer}
          stopLabel={t('chat.stop')}
          sendLabel={t('chat.send')}
          autoFocus={props.autoFocus}
          variant={props.variant}
          onFocus={props.onInputFocus}
          onBlur={props.onInputBlur}
          onInputClick={props.onInputClick}
          onKeyboardHeightChange={props.onKeyboardHeightChange}
          images={images}
          onImageRemove={props.onRemoveImage}
          showVoiceMic
          // 对齐 Web 底栏右侧 RealtimeVoiceButton:32×32 + AudioLines 波形纯图标
          micLabel={t('uiText.realtimeVoiceChat')}
          micIconOnly
          transparentBackground
          voiceRecording={props.recording}
          voiceTranscribing={props.voiceTranscribing}
          voiceDuration={props.recordingDuration}
          onVoiceStart={props.onStartLongPress}
          onVoiceEnd={props.onEndLongPress}
          // 主对话屏的短按语义是「切实时语音对话模式」,不是录音转写:分开走两个回调
          onMicPress={props.onToggleVoiceInput}
          micActive={props.voiceInputEnabled}
          selectedModelName={props.modelName}
          onOpenModelSelect={props.onShowModelList}
          onOpenModelConfig={handleModelLongPress}
          onClearModel={props.onClearModel}
          onPlusToggle={props.onPlusToggle}
          plusActive={props.plusActive ?? props.isShowIcon}
        />
      </InputDock>
      <AddPanel
        visible={panelVisible}
        onClose={() => props.onPlusToggle?.()}
        heroItem={
          props.onShowMyCreation !== undefined
            ? {
                key: 'my-creation',
                label: t('common.myCreation'),
                subtitle: t('common.myCreationSubtitle'),
                icon: <Library size={ICON_SIZES['2xl']} color={tokens.text.secondary} />,
                onPress: props.onShowMyCreation,
              }
            : undefined
        }
        items={[...iconItems, ...extraItems]}
      />
      {props.onVoiceNoteInsert !== undefined ? (
        <VoiceNote
          conversationId={props.voiceNoteConversationId ?? null}
          onInsert={props.onVoiceNoteInsert}
          visible={voiceNoteVisible}
          onClose={() => setVoiceNoteVisible(false)}
          hideTrigger
        />
      ) : null}
      <SlashCommandPalette
        visible={paletteVisible}
        query={query}
        commands={candidates}
        t={t}
        onSelect={(cmd) => {
          setPaletteVisible(false)
          props.onSlashCommand?.(cmd)
        }}
        onClose={() => setPaletteVisible(false)}
      />
    </>
  )
}

const styles = StyleSheet.create({
  toggleRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: rnSpacing.xs,
    paddingHorizontal: rnSpacing.md,
    paddingBottom: rnSpacing.sm,
  },
  toggleChip: {
    paddingHorizontal: rnSpacing.sm,
    paddingVertical: rnSpacing.xs,
  },
  toggleChipText: {
    fontSize: BOTTOM_ACTION_BAR_CHIP_FONT_PX,
  },
  quickPromptRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: rnSpacing.md,
    paddingBottom: rnSpacing.sm,
  },
  quickPromptChip: {
    paddingHorizontal: rnSpacing.sm,
    paddingVertical: rnSpacing.xs,
  },
  quickPromptChipText: {
    fontSize: BOTTOM_ACTION_BAR_CHIP_FONT_PX,
  },
})

// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
