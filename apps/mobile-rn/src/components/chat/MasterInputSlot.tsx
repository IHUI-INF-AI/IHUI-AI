// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
/**
 * 总管 / 智能体单聊的 RN 输入区装配点（2026-12-18 收成薄壳）。
 *
 * 输入卡本体已迁到跨端唯一共享组件 `@ihui/rn-app/components/MasterComposer`
 * （Web 经 react-native-web 渲染同一份源码，RN 原生渲染）；本文件只保留 RN 端
 * 必须自己完成的两件事：底部安全区停靠（InputDock）与 AddPanel 弹出面板，
 * 并把主题、按住说话、档位选择器等平台能力注入共享输入卡。
 */
import { useState, type ReactNode } from 'react'
import { StyleSheet, View } from 'react-native'
import { History, Paperclip, Plus as PlusIcon, X } from 'lucide-react-native'
import type { MasterComposerSlotState } from '@ihui/rn-app'
import { MasterComposer } from '@ihui/rn-app/components/MasterComposer'
import { ICON_SIZES, rnSpacing, rnSpacingFor } from '@ihui/design-tokens'
import { useTheme } from '../../context/ThemeContext'
import { useI18n } from '../../i18n'
import { tokens } from '../../theme/active-tokens'
import { useUiTextField } from '../../lib/use-ui-text-field'
import { AddPanel, type AddPanelItem } from '../AddPanel'
import { InputDock } from '../InputDock'
import { MasterAttachmentBar } from './MasterAttachmentBar'
import { masterAttachmentText as mat } from './master-attachment-text'
import type { MasterAttachmentItem } from '../../hooks/use-master-attachments'
import type { VoiceWaveformLevel } from '../VoiceWaveform'

interface MasterInputSlotProps {
  state: MasterComposerSlotState
  /**
   * 按住说话、松手即发送（总管页）：按下即录音，松手结束；输入卡自动隐藏发送钮。
   * 不传时保持原纯图标麦克风（子智能体单聊）。
   */
  holdToTalk?: boolean
  /** 长按/按住录音开始（不传则只支持点按开停） */
  onVoiceStart?: () => void
  /** 松手结束录音并转写（不传则只支持点按开停） */
  onVoiceEnd?: () => void
  /** 录音时长（秒），透传给共享输入卡的录音态显示 */
  voiceDuration?: number
  /** 录音实时音量（0..1 的 Animated.Value），透传给共享输入卡的波形组件 */
  voiceLevel?: VoiceWaveformLevel
  /** 左侧「+」回调（对齐 web 工具条；总管页用于新对话等快捷动作） */
  onPlusToggle?: () => void
  /** 「+」激活态 */
  plusActive?: boolean
  /** 工具条模型位自定义节点（对齐 web 的 modelSlot；总管页放 MasterTierPicker） */
  modelSlot?: ReactNode
  /** 已选附件队列（对齐 Web 输入卡上方附件条） */
  attachmentItems?: readonly MasterAttachmentItem[]
  /** 「+」面板里的附件入口；不传不显示 */
  onAttachPress?: () => void
  /** 附件重试/移除回调 */
  onRetryAttachment?: (id: string) => void
  onRemoveAttachment?: (id: string) => void
  /** 附件上传中/失败时阻断发送 */
  sendBlocked?: boolean
  /** 卡片下方免责声明（对齐 Web） */
  disclaimer?: string
}

export function MasterInputSlot({
  state,
  holdToTalk = false,
  onVoiceStart,
  onVoiceEnd,
  voiceDuration,
  voiceLevel,
  onPlusToggle,
  plusActive = false,
  modelSlot,
  attachmentItems = [],
  onAttachPress,
  onRetryAttachment,
  onRemoveAttachment,
  sendBlocked = false,
  disclaimer,
}: MasterInputSlotProps) {
  const { resolvedTheme } = useTheme()
  const { locale, t } = useI18n()
  const [plusOpen, setPlusOpen] = useState(false)
  useUiTextField({
    label: state.placeholder,
    value: state.draft,
    setValue: state.setDraft,
    multiline: true,
    disabled: state.sending,
  })
  const holdLabel = t('ai.inputArea.holdToSpeak')
  const releaseLabel = t('ai.inputArea.releaseToSend')
  const externalPlus = onPlusToggle !== undefined
  const panelItems: AddPanelItem[] = []
  if (onAttachPress) {
    panelItems.push({
      key: 'attach',
      label: mat(locale, 'pick'),
      icon: <Paperclip size={ICON_SIZES['2xl']} color={tokens.text.secondary} />,
      onPress: () => {
        setPlusOpen(false)
        onAttachPress()
      },
    })
  }
  if (state.onToggleHistory) {
    panelItems.push({
      key: 'history',
      label: '历史对话',
      icon: <History size={ICON_SIZES['2xl']} color={tokens.text.secondary} />,
      onPress: () => state.onToggleHistory?.(),
    })
  }
  if (state.draft.length > 0) {
    panelItems.push({
      key: 'clear',
      label: '清空输入',
      icon: <X size={ICON_SIZES['2xl']} color={tokens.text.secondary} />,
      onPress: () => state.setDraft(''),
    })
  }
  const showPanel = !externalPlus && (state.onNewSession !== undefined || panelItems.length > 0)

  return (
    <>
      <InputDock>
        <View style={styles.composerWrap}>
          <MasterComposer
            colorScheme={resolvedTheme}
            value={state.draft}
            onChangeText={state.setDraft}
            placeholder={state.placeholder}
            onSubmit={state.onSubmit}
            disabled={state.sending}
            loading={state.sending}
            onStop={state.onStop}
            onInterruptAndSend={state.interruptAndSend}
            sendLabel={state.sendLabel}
            clearLabel="清空输入"
            onPlusPress={showPanel ? () => setPlusOpen((open) => !open) : onPlusToggle}
            plusActive={externalPlus ? plusActive : plusOpen}
            voiceMode={holdToTalk ? 'hold' : 'tap'}
            onVoicePress={holdToTalk ? undefined : state.onVoiceToggle}
            onVoiceStart={holdToTalk ? onVoiceStart : undefined}
            onVoiceEnd={holdToTalk ? onVoiceEnd : undefined}
            voiceRecording={state.voiceRecording}
            voiceTranscribing={state.voiceBusy}
            voiceDuration={voiceDuration ?? 0}
            voiceLevel={voiceLevel}
            voiceRecordingLabel={holdToTalk ? releaseLabel : undefined}
            voiceActive={state.voiceRecording}
            voiceAccessibilityLabel={holdToTalk ? holdLabel : undefined}
            voiceIconOnly
            modelSlot={modelSlot}
            headerSlot={
              attachmentItems.length > 0 ? (
                <MasterAttachmentBar
                  items={attachmentItems}
                  onRetry={(id) => onRetryAttachment?.(id)}
                  onRemove={(id) => onRemoveAttachment?.(id)}
                />
              ) : undefined
            }
            disclaimer={disclaimer}
            charCountLabel={(count) => t('charCount', { count })}
            sendBlocked={sendBlocked}
          />
        </View>
      </InputDock>
      {showPanel ? (
        <AddPanel
          visible={plusOpen}
          onClose={() => setPlusOpen(false)}
          title="添加"
          heroItem={
            state.onNewSession
              ? {
                  key: 'new-session',
                  label: '新对话',
                  subtitle: '当前对话会自动保留在历史记录里',
                  icon: <PlusIcon size={ICON_SIZES['2xl']} color={tokens.text.secondary} />,
                  onPress: () => state.onNewSession?.(),
                }
              : undefined
          }
          items={panelItems}
        />
      ) : null}
    </>
  )
}

const styles = StyleSheet.create({
  composerWrap: {
    paddingHorizontal: rnSpacingFor.pagePadX,
    paddingVertical: rnSpacing.sm,
  },
})