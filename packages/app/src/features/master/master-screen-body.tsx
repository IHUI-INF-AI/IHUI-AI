// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠



/**
 * 「AI 总管」共享屏的空态、通知条与输入区（2026-12-10 O76 第三十二刀），从屏内原样抽出。
 *
 * 三块都是"看得见但不算事"的部位：空态说人话、通知条只报当前一句、
 * 输入区收语音/连续对话/发送。状态全部由屏本体持有，这里只画与回传。
 */
import { Text, TouchableOpacity, View } from 'react-native'
import { ChevronRight, FileText, LoaderCircle, Mic, Repeat, Send } from 'lucide-react-native'
import { getTokens } from '../../theme/tokens'
import type { createMasterStyles } from './master-styles'

import { Input } from '@ihui/ui-native'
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
      {restoring ? (
        <Text style={styles.welcomeLine}>正在读回上次的对话…</Text>
      ) : (
        welcomeLines.map((line) => (
          <Text key={line} style={styles.welcomeLine}>
            {line}
          </Text>
        ))
      )}
      {originLabel ? (
        <Text style={styles.welcomeHint}>
          我看见你在「{originLabel}」页,点下方「接着这页聊」我就能直接看这一页。
        </Text>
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
          <TouchableOpacity
            activeOpacity={0.6}
            style={styles.originBar}
            onPress={onUseOrigin}
            accessibilityRole="button"
            accessibilityLabel={`接着${originLabel}聊`}
          >
            <Text style={styles.originBarText} numberOfLines={1}>
              接着「{originLabel}」聊
            </Text>
          </TouchableOpacity>
        ) : null}

        {onOpenArtifacts && artifactsCount > 0 ? (
          <TouchableOpacity
            activeOpacity={0.6}
            style={styles.artifactsBar}
            onPress={onOpenArtifacts}
            accessibilityRole="button"
            accessibilityLabel={`看本次对话的${artifactsCount}个产物`}
          >
            <FileText size={13} color={tk.brandAccent.deep} />
            <Text style={styles.artifactsBarText} numberOfLines={1}>
              {artifactsLabel} {artifactsCount}
            </Text>
            <ChevronRight size={13} color={tk.text.tertiary} />
          </TouchableOpacity>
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
            <TouchableOpacity
              activeOpacity={0.6}
              style={[styles.voiceButton, voiceRecording ? styles.voiceButtonActive : null]}
              onPress={onVoiceToggle}
              disabled={sending || voiceBusy}
              accessibilityRole="button"
              accessibilityLabel={
                voiceRecording ? '停止录音并转写' : voiceBusy ? '正在转写' : voiceLabel
              }
            >
              {voiceBusy ? (
                <LoaderCircle size={16} color={tk.text.secondary} />
              ) : (
                <Mic
                  size={16}
                  color={voiceRecording ? tk.brand.ctaForeground : tk.text.secondary}
                />
              )}
            </TouchableOpacity>
          ) : null}
          {onVoiceHandsFreeToggle ? (
            <TouchableOpacity
              activeOpacity={0.6}
              style={[styles.voiceButton, voiceHandsFree ? styles.voiceButtonHandsFree : null]}
              onPress={onVoiceHandsFreeToggle}
              disabled={voiceBusy}
              accessibilityRole="button"
              accessibilityState={{ selected: voiceHandsFree }}
              accessibilityLabel={
                voiceHandsFree ? `退出${voiceHandsFreeLabel}` : voiceHandsFreeLabel
              }
            >
              <Repeat
                size={15}
                color={voiceHandsFree ? tk.brand.ctaForeground : tk.text.secondary}
              />
            </TouchableOpacity>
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
          <TouchableOpacity
            activeOpacity={0.6}
            style={[styles.sendButton, canSend ? null : styles.sendButtonDisabled]}
            onPress={onSubmit}
            disabled={!canSend}
            accessibilityRole="button"
            accessibilityLabel={sendLabel}
          >
            <Send size={16} color={tk.brand.ctaForeground} />
          </TouchableOpacity>
        </View>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
