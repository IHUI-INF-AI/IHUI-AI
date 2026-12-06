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

import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { Keyboard, StyleSheet, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { Folder, Library, Scissors, Slash, SquareFunction } from 'lucide-react-native'
import { ICON_GROUP_ITEMS, type BottomActionBarProps } from '../../components/BottomActionBar'
import { AddPanel, type AddPanelItem } from '../../components/AddPanel'
import { InputArea, type InputImageItem } from '../../components/InputArea'
import { tokens } from '../../theme/active-tokens'
import { rpx } from '../../utils/rpx'
import { useI18n } from '../../i18n'
import {
  matchSlashCommands,
  resolveSlashCommands,
  type SlashCommand,
} from '../../lib/slash-commands'
import { SlashCommandPalette } from './SlashCommandPalette'

export interface ChatInputBarProps extends BottomActionBarProps {
  /** 点「/」入口(上层可用于埋点/自行开面板;组件内同时自开 palette) */
  onOpenSlashCommands?: () => void
  /** palette 选中命令回调(真实动作由上层按 cmd.id 接线) */
  onSlashCommand?: (cmd: SlashCommand) => void
  /** D43 票③ RN 会话屏挂载位:调用方传入 <VoiceNote/>(触发钮+面板自含),
   *  渲染在输入卡工具条内、`+` 与发送之间;不传不渲染。 */
  voiceNoteNode?: ReactNode
  /** 录音转写中:与首页共用同一张输入卡的忙碌态,缺省 false */
  voiceTranscribing?: boolean
  /** 清除当前模型(回到自动):与首页同一条交互 */
  onClearModel?: () => void
  /** 进入会话即聚焦输入框 */
  autoFocus?: boolean
  /** 键盘高度透出(px,0=收起) */
  onKeyboardHeightChange?: (height: number) => void
}

const PANEL_ICON_SIZE = 24

export function ChatInputBar(props: ChatInputBarProps) {
  const { t } = useI18n()
  const insets = useSafeAreaInsets()
  const [paletteVisible, setPaletteVisible] = useState(false)
  // palette 查询词:初始 '',打开瞬间用输入框当前文本播种(输入框文本即过滤词)。
  const [query, setQuery] = useState('')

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
  // 2026-12-06 真机:键盘升起后 safe-area bottom 仍返回手势条高度,
  // 叠在 KeyboardAvoidingView 之上会把卡片底部连同发送键再压回键盘下面。
  const [keyboardVisible, setKeyboardVisible] = useState(false)
  useEffect(() => {
    const show = Keyboard.addListener('keyboardDidShow', () => setKeyboardVisible(true))
    const hide = Keyboard.addListener('keyboardDidHide', () => setKeyboardVisible(false))
    return () => {
      show.remove()
      hide.remove()
    }
  }, [])

  const openPalette = () => {
    setQuery(value)
    setPaletteVisible(true)
    props.onOpenSlashCommands?.()
  }

  // 图标组(相机/相册/本地文件/微信文件):清单与 BottomActionBar 同一份,不另抄
  const iconItems: AddPanelItem[] = ICON_GROUP_ITEMS.map((item) => ({
    key: item.type,
    label: t(item.label),
    icon: <item.Icon size={PANEL_ICON_SIZE} color={tokens.text.secondary} />,
    onPress: () => props.onIconClick?.(item.type),
  }))

  // 低频能力:原先散在输入条上方的辅助行,现在全进「+」面板(一步可达,不再挤输入卡)
  const extraItems: AddPanelItem[] = []
  if (props.onAddFile !== undefined) {
    extraItems.push({
      key: 'add-file',
      label: t('messageInput.addFile'),
      icon: <Folder size={PANEL_ICON_SIZE} color={tokens.text.secondary} />,
      onPress: props.onAddFile,
    })
  }
  if (props.onFunctionHandle !== undefined) {
    extraItems.push({
      key: 'function',
      label: t('chat.fnTitle'),
      icon: <SquareFunction size={PANEL_ICON_SIZE} color={tokens.text.secondary} />,
      onPress: props.onFunctionHandle,
    })
  }
  if (props.onCompactContext !== undefined) {
    extraItems.push({
      key: 'compact',
      label: t('messageInput.compactButton'),
      icon: <Scissors size={PANEL_ICON_SIZE} color={tokens.text.secondary} />,
      onPress: props.onCompactContext,
      disabled: props.compactContextLoading === true,
    })
  }
  extraItems.push({
    key: 'slash',
    label: t('slashCmd.paletteTitle'),
    icon: <Slash size={PANEL_ICON_SIZE} color={tokens.text.secondary} />,
    onPress: openPalette,
  })

  const images: InputImageItem[] | undefined = props.images?.map((url, index) => ({
    id: `chat-img-${index}`,
    url,
    type: 'image' as const,
  }))

  return (
    <View
      style={[
        styles.dock,
        { paddingBottom: keyboardVisible ? 0 : Math.max(insets.bottom, rpx(12)) },
      ]}
    >
      <InputArea
        value={value}
        onChangeText={(text) => onChangeText?.(text)}
        placeholder={placeholder}
        onSubmit={() => onSend?.()}
        disabled={disabled}
        loading={props.isLoading === true}
        onStop={props.onStop}
        stopLabel={t('chat.stop')}
        sendLabel={t('chat.send')}
        autoFocus={props.autoFocus}
        onFocus={props.onInputFocus}
        onBlur={props.onInputBlur}
        onKeyboardHeightChange={props.onKeyboardHeightChange}
        images={images}
        onImageRemove={props.onRemoveImage}
        showVoiceMic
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
        onOpenModelConfig={props.onShowModelConfig}
        onClearModel={props.onClearModel}
        onPlusToggle={props.onPlusToggle}
        plusActive={props.plusActive}
        voiceNoteNode={props.voiceNoteNode}
      />
      <AddPanel
        visible={props.plusActive === true}
        onClose={() => props.onPlusToggle?.()}
        heroItem={
          props.onShowMyCreation !== undefined
            ? {
                key: 'my-creation',
                label: t('common.myCreation'),
                subtitle: t('common.myCreationSubtitle'),
                icon: <Library size={PANEL_ICON_SIZE} color={tokens.text.secondary} />,
                onPress: props.onShowMyCreation,
              }
            : undefined
        }
        items={[...iconItems, ...extraItems]}
      />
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
    </View>
  )
}

const styles = StyleSheet.create({
  /** 停靠层:水平内距交给 InputArea 自己(10),这里只兜底部安全区。
   *  刻意不做 absolute —— 旧版贴底定位会把列表最后一条永久压在卡下。 */
  dock: {
    paddingTop: rpx(4),
  },
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
