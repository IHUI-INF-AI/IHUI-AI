// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 「AI 总管」共享屏的空态、通知条与输入区（2026-12-10 O76 第三十二刀），从屏内原样抽出。
 *
 * 三块都是"看得见但不算事"的部位：空态说人话、通知条只报当前一句、
 * 输入区收语音/连续对话/发送。状态全部由屏本体持有，这里只画与回传。
 */
import { Text, View } from 'react-native'
import { ChevronRight, FileText, LoaderCircle, Mic, Repeat, Send } from 'lucide-react-native'
import { getTokens } from '../../theme/tokens'
import type { createMasterStyles } from './master-styles'

import { Button, FadeSlideIn, Input, Tappable } from '@ihui/ui-native'
import { ICON_SIZES } from '@ihui/design-tokens'
type ScreenStyles = ReturnType<typeof createMasterStyles>

export function MasterEmptyState({
  styles,
  restoring,
  welcomeLines,
  originLabel,
}: {
  styles: ScreenStyles
  restoring: boolean
  welcomeLines: string[]
  originLabel: string | null
}) {
  return (
    <View style={styles.welcome}>
      {/* 2026-12-12 美化细化:欢迎语逐行浮入(70ms 递减 stagger),让"第一次见面"有呼吸感 */}
      {restoring ? (
        <FadeSlideIn delay={80}>
          <Text style={styles.welcomeLine}>正在读回上次的对话…</Text>
        </FadeSlideIn>
      ) : (
        welcomeLines.map((line, index) => (
          <FadeSlideIn key={`${index}-${line}`} delay={80 + index * 70}>
            <Text style={styles.welcomeLine}>{line}</Text>
          </FadeSlideIn>
        ))
      )}
      {originLabel ? (
        <FadeSlideIn delay={80 + welcomeLines.length * 70}>
          <Text style={styles.welcomeHint}>
            我看见你在「{originLabel}」页,点下方「接着这页聊」我就能直接看这一页。
          </Text>
        </FadeSlideIn>
      ) : null}
    </View>
  )
}

export function MasterNoticeBars({
  styles,
  mode,
  errorText,
  originLabel,
  onUseOrigin,
  artifactsCount,
  artifactsLabel,
  onOpenArtifacts,
  voiceErrorText,
  voiceStatusText,
}: {
  styles: ScreenStyles
  mode: 'light' | 'dark'
  errorText?: string
  originLabel: string | null
  onUseOrigin: () => void
  artifactsCount: number
  artifactsLabel: string
  onOpenArtifacts?: () => void
  voiceErrorText: string
  voiceStatusText: string
}) {
  const tk = getTokens(mode)
  return (
    <>
      {errorText ? (
        <View style={styles.errorBar}>
          <Text style={styles.errorBarText}>{errorText}</Text>
        </View>
      ) : null}

      {originLabel ? (
        <Tappable
          style={styles.originBar}
          onPress={onUseOrigin}
          accessibilityRole="button"
          accessibilityLabel={`接着${originLabel}聊`}
        >
          <Text style={styles.originBarText} numberOfLines={1}>
            接着「{originLabel}」聊
          </Text>
        </Tappable>
      ) : null}

      {onOpenArtifacts && artifactsCount > 0 ? (
        <Tappable
          style={styles.artifactsBar}
          onPress={onOpenArtifacts}
          accessibilityRole="button"
          accessibilityLabel={`看本次对话的${artifactsCount}个产物`}
        >
          <FileText size={ICON_SIZES.sm} color={tk.brandAccent.deep} />
          <Text style={styles.artifactsBarText} numberOfLines={1}>
            {artifactsLabel} {artifactsCount}
          </Text>
          <ChevronRight size={ICON_SIZES.sm} color={tk.text.secondary} />
        </Tappable>
      ) : null}

      {voiceErrorText ? (
        <View style={styles.errorBar}>
          <Text style={styles.errorBarText}>{voiceErrorText}</Text>
        </View>
      ) : voiceStatusText ? (
        <View style={styles.voiceStatusBar}>
          <Text style={styles.voiceStatusText} numberOfLines={1}>
            {voiceStatusText}
          </Text>
        </View>
      ) : null}
    </>
  )
}

export function MasterComposer({
  styles,
  tk,
  draft,
  setDraft,
  placeholder,
  sendLabel,
  canSend,
  sending,
  inputFocused,
  setInputFocused,
  onSubmit,
  onVoiceToggle,
  voiceBusy,
  voiceRecording,
  voiceLabel,
  onVoiceHandsFreeToggle,
  voiceHandsFree,
  voiceHandsFreeLabel,
}: {
  styles: ScreenStyles
  tk: ReturnType<typeof getTokens>
  draft: string
  setDraft: (text: string) => void
  placeholder: string
  sendLabel: string
  canSend: boolean
  sending: boolean
  inputFocused: boolean
  setInputFocused: (value: boolean) => void
  onSubmit: () => void
  onVoiceToggle?: () => void
  voiceBusy: boolean
  voiceRecording: boolean
  voiceLabel: string
  onVoiceHandsFreeToggle?: () => void
  voiceHandsFree: boolean
  voiceHandsFreeLabel: string
}) {
  return (
    <View style={styles.composer}>
      {onVoiceToggle ? (
        <Button
          variant="outline"
          size="md"
          className="px-0"
          style={[styles.voiceButton, voiceRecording ? styles.voiceButtonActive : null]}
          onPress={onVoiceToggle}
          disabled={sending || voiceBusy}
          accessibilityLabel={
            voiceRecording ? '停止录音并转写' : voiceBusy ? '正在转写' : voiceLabel
          }
        >
          {voiceBusy ? (
            <LoaderCircle size={ICON_SIZES.md} color={tk.text.secondary} />
          ) : (
            <Mic
              size={ICON_SIZES.md}
              color={voiceRecording ? tk.brand.ctaForeground : tk.text.secondary}
            />
          )}
        </Button>
      ) : null}
      {onVoiceHandsFreeToggle ? (
        <Button
          variant="outline"
          size="md"
          className="px-0"
          style={[styles.voiceButton, voiceHandsFree ? styles.voiceButtonHandsFree : null]}
          onPress={onVoiceHandsFreeToggle}
          disabled={voiceBusy}
          accessibilityState={{ selected: voiceHandsFree }}
          accessibilityLabel={voiceHandsFree ? `退出${voiceHandsFreeLabel}` : voiceHandsFreeLabel}
        >
          <Repeat
            size={ICON_SIZES.md}
            color={voiceHandsFree ? tk.brand.ctaForeground : tk.text.secondary}
          />
        </Button>
      ) : null}
      <Input
        plain
        style={[styles.input, inputFocused ? styles.inputFocused : null]}
        value={draft}
        onChangeText={setDraft}
        onFocus={() => setInputFocused(true)}
        onBlur={() => setInputFocused(false)}
        placeholder={placeholder}
        placeholderTextColor={tk.text.secondary}
        multiline
        editable={!sending}
        accessibilityLabel={placeholder}
      />
      <Button
        variant="default"
        size="md"
        className="px-0"
        style={[styles.sendButton, canSend ? null : styles.sendButtonDisabled]}
        onPress={onSubmit}
        disabled={!canSend}
        accessibilityLabel={sendLabel}
      >
        <Send size={ICON_SIZES.md} color={tk.brand.ctaForeground} />
      </Button>
    </View>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
