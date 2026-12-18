// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 总管 / 智能体单聊的 RN 输入区装配点（2026-12-17）。
 *
 * 李总真机指出：总管页底部是共享层自绘的四格输入行（麦克风/连续对话/输入框/发送），
 * 不是项目唯一统一的 AI 输入卡。本文件把这两屏的输入区统一换成首页那张
 * `InputDock + InputArea`（showVoiceMic 大输入框分支）。
 *
 * 2026-12-17 再修：总管页语音改成微信/豆包同款的「按住说话，松手即发送」：
 * - 空闲态按钮显示「按住说话」；按下立即录音，松手结束录音、转写并自动发送；
 * - 录音态/转写态输入卡收成单行：只留实时波形 + 「松开发送」 + 计时（或转写中），
 *   整条底部工具栏移出文档流不再占高度；发送箭头隐藏，麦克风按钮透明挂载以接住松手事件；
 *   不再出现「结束语音」按钮或底部空排。
 * 子智能体单聊没有总管这条自动发送链路，保持纯图标长按录音并回填草稿。
 */
import { useState, type ReactNode } from 'react'
import { History, Plus as PlusIcon, X } from 'lucide-react-native'
import type { MasterComposerSlotState } from '@ihui/rn-app'
import { ICON_SIZES } from '@ihui/design-tokens'
import { useI18n } from '../../i18n'
import { tokens } from '../../theme/active-tokens'
import { AddPanel, type AddPanelItem } from '../AddPanel'
import { InputArea } from '../InputArea'
import { InputDock } from '../InputDock'
import type { VoiceWaveformLevel } from '../VoiceWaveform'

export interface MasterInputSlotProps {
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
  /** 录音时长（秒），透传给统一输入卡的录音态显示 */
  voiceDuration?: number
  /** 录音实时音量（0..1 的 Animated.Value），透传给统一输入卡的波形组件 */
  voiceLevel?: VoiceWaveformLevel
  /** 左侧「+」回调（对齐 web 工具条；总管页用于新对话等快捷动作） */
  onPlusToggle?: () => void
  /** 「+」激活态 */
  plusActive?: boolean
  /** 工具条模型位自定义节点（对齐 web 的 modelSlot；总管页放 MasterTierPicker） */
  modelSlot?: ReactNode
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
}: MasterInputSlotProps) {
  const { t } = useI18n()
  const [plusOpen, setPlusOpen] = useState(false)
  const onMicPress = state.onVoiceToggle
  const holdLabel = t('ai.inputArea.holdToSpeak')
  const releaseLabel = t('ai.inputArea.releaseToSend')
  const externalPlus = onPlusToggle !== undefined
  const panelItems: AddPanelItem[] = []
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
        <InputArea
          value={state.draft}
          onChangeText={state.setDraft}
          placeholder={state.placeholder}
          onSubmit={(text) => state.onSubmit(text)}
          disabled={state.sending}
          loading={state.sending}
          onStop={state.onStop}
          onInterruptAndSend={state.interruptAndSend}
          sendLabel={state.sendLabel}
          showVoiceMic
          transparentBackground
          voiceRecording={state.voiceRecording}
          voiceTranscribing={state.voiceBusy}
          voiceDuration={voiceDuration}
          voiceLevel={voiceLevel}
          voiceRecordingLabel={holdToTalk ? releaseLabel : undefined}
          onMicPress={holdToTalk ? undefined : onMicPress}
          micLabel={holdToTalk ? holdLabel : undefined}
          micHoldToTalk={holdToTalk}
          micIconOnly={holdToTalk}
          micAccessibilityLabel={holdToTalk ? holdLabel : undefined}
          micActive={state.voiceRecording}
          onPlusToggle={showPanel ? () => setPlusOpen((open) => !open) : onPlusToggle}
          plusActive={externalPlus ? plusActive : plusOpen}
          modelSlot={modelSlot}
          onVoiceStart={onVoiceStart}
          onVoiceEnd={onVoiceEnd}
          onFocus={() => state.setInputFocused(true)}
          onBlur={() => state.setInputFocused(false)}
        />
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
