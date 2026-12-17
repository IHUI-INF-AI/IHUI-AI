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
 * 2026-12-17 再修：原先在输入卡上方单独放一行「连续对话」chip，既占高度又没人看得懂。
 * 现在不再保留独立按钮：「连续对话」收进输入卡自己的麦克风短按语义 ——
 * 点一下麦克风直接开始免手语音对话（说完自动发送、答完自动接着听，再点一下退出），
 * 与主对话屏「短按麦克风切语音模式、长按按住说话」保持同一套交互；
 * 没有连续对话能力的宿主（如子智能体单聊）仍回落为原来的点按开停转写。
 */
import type { MasterComposerSlotState } from '@ihui/rn-app'
import { InputArea } from '../InputArea'
import { InputDock } from '../InputDock'

export interface MasterInputSlotProps {
  state: MasterComposerSlotState
  /** 长按录音开始（不传则只支持点按开停） */
  onVoiceStart?: () => void
  /** 长按松手结束（不传则只支持点按开停） */
  onVoiceEnd?: () => void
  /** 录音时长（秒），透传给统一输入卡的录音态显示 */
  voiceDuration?: number
}

export function MasterInputSlot({
  state,
  onVoiceStart,
  onVoiceEnd,
  voiceDuration,
}: MasterInputSlotProps) {
  const onMicPress = state.onVoiceHandsFreeToggle ?? state.onVoiceToggle
  const micLabel = state.onVoiceHandsFreeToggle
    ? state.voiceHandsFree
      ? `退出${state.voiceHandsFreeLabel}`
      : state.voiceLabel
    : undefined

  return (
    <InputDock>
      <InputArea
        value={state.draft}
        onChangeText={state.setDraft}
        placeholder={state.placeholder}
        onSubmit={(text) => state.onSubmit(text)}
        disabled={state.sending}
        loading={state.sending}
        sendLabel={state.sendLabel}
        showVoiceMic
        transparentBackground
        voiceRecording={state.voiceRecording}
        voiceTranscribing={state.voiceBusy}
        voiceDuration={voiceDuration}
        voiceRecordingLabel={state.voiceHandsFree ? state.voiceStatusText : undefined}
        onMicPress={onMicPress}
        micAccessibilityLabel={micLabel}
        micActive={state.voiceHandsFree || state.voiceRecording}
        onVoiceStart={onVoiceStart}
        onVoiceEnd={onVoiceEnd}
        onFocus={() => state.setInputFocused(true)}
        onBlur={() => state.setInputFocused(false)}
      />
    </InputDock>
  )
}
