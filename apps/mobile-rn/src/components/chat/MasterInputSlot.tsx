// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 总管 / 智能体单聊的 RN 输入区装配点（2026-12-17）。
 *
 * 李总真机指出：总管页底部是共享层自绘的四格输入行（麦克风/连续对话/输入框/发送），
 * 不是项目唯一统一的 AI 输入卡。本文件把这两屏的输入区统一换成首页那张
 * `InputDock + InputArea`（showVoiceMic 大输入框分支），「连续对话」沿用会话屏
 * 同一套卡外 chip 样式，不再在共享层维护第二张输入框外观。
 */
import { StyleSheet, Text, View } from 'react-native'
import { Repeat } from 'lucide-react-native'
import type { MasterComposerSlotState } from '@ihui/rn-app'
import { OptionChip } from '@ihui/ui-native'
import { FONT_WEIGHTS, ICON_SIZES, rnSpacing, rnSpacingFor } from '@ihui/design-tokens'
import { BOTTOM_ACTION_BAR_CHIP_FONT_PX } from '@ihui/shared/ui/bottom-action-bar-spec'
import { tokens } from '../../theme/active-tokens'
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
  const { onVoiceToggle, onVoiceHandsFreeToggle } = state
  const handsFreeLabel = state.voiceHandsFree
    ? `退出${state.voiceHandsFreeLabel}`
    : state.voiceHandsFreeLabel

  return (
    <>
      {onVoiceHandsFreeToggle ? (
        <View style={styles.toggleRow}>
          <OptionChip
            selected={state.voiceHandsFree}
            role="button"
            onPress={onVoiceHandsFreeToggle}
            disabled={state.voiceBusy}
            hitSlop={4}
            accessibilityLabel={handsFreeLabel}
            label={
              <>
                <Repeat
                  size={ICON_SIZES.sm}
                  color={state.voiceHandsFree ? tokens.brand.ctaForeground : tokens.text.secondary}
                />
                <Text
                  style={[
                    styles.toggleChipText,
                    state.voiceHandsFree ? styles.toggleChipTextActive : null,
                  ]}
                >
                  {handsFreeLabel}
                </Text>
              </>
            }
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
          />
        </View>
      ) : null}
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
          onMicPress={onVoiceToggle}
          micActive={state.voiceRecording}
          onVoiceStart={onVoiceStart}
          onVoiceEnd={onVoiceEnd}
          onFocus={() => state.setInputFocused(true)}
          onBlur={() => state.setInputFocused(false)}
        />
      </InputDock>
    </>
  )
}

const styles = StyleSheet.create({
  toggleRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: rnSpacing.xs,
    paddingHorizontal: rnSpacingFor.pagePadX,
    paddingBottom: rnSpacing.sm,
  },
  toggleChip: {
    paddingHorizontal: rnSpacing.sm,
    paddingVertical: rnSpacing.xs,
  },
  toggleChipText: {
    fontSize: BOTTOM_ACTION_BAR_CHIP_FONT_PX,
    color: tokens.text.secondary,
  },
  toggleChipTextActive: {
    color: tokens.brand.ctaForeground,
  },
})
