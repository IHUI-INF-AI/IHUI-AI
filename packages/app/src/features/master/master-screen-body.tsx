// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 「AI 总管」共享屏的空态、通知条与输入区（2026-12-10 O76 第三十二刀），从屏内原样抽出。
 *
 * 三块都是"看得见但不算事"的部位：空态说人话、通知条只报当前一句、
 * 输入区收语音/连续对话/发送。状态全部由屏本体持有，这里只画与回传。
 */
import { useState } from 'react'
CloseButton,
import { Text, View } from 'react-native'
import {
  Activity,
  Bot,
  CheckCircle2,
  ChevronRight,
  FileText,
  LoaderCircle,
  Mic,
  Repeat,
  Send,
  ShieldCheck,
  Sparkles,
  Sunrise,
} from 'lucide-react-native'
import { getTokens } from '../../theme/tokens'
import type { createMasterStyles } from './master-styles'
import type { MasterMemoryDistilled } from './master-chat-types'
import { masterStatusLabel, type MasterPulseCounts } from '@ihui/shared'
import { MasterTodayBoard } from './master-today-board'

import { CloseButton, Button, FadeSlideIn, Input, Tappable } from '@ihui/ui-native'
import { ICON_SIZES } from '@ihui/design-tokens'
type ScreenStyles = ReturnType<typeof createMasterStyles>

export function MasterEmptyState({
  styles,
  restoring,
  welcomeLines,
  starterPrompts,
  onPickStarter,
  originLabel,
  tk,
  pulse,
  todaySchedule,
  todayScheduleLoading,
  onRefreshTodayBoard,
  todayBoardRefreshing,
}: {
  styles: ScreenStyles
  restoring: boolean
  welcomeLines: string[]
  starterPrompts?: readonly string[]
  onPickStarter?: (text: string) => void
  originLabel: string | null
  tk: ReturnType<typeof getTokens>
  pulse?: MasterPulseCounts
  todaySchedule?: number | null
  todayScheduleLoading?: boolean
  onRefreshTodayBoard?: () => void
  todayBoardRefreshing?: boolean
}) {
  // 单聊等没有接总管三态/定时数据的宿主不画今日总账：四个全「—」的假面板只会误导。
  const hasTodayBoard =
    !!pulse || todaySchedule !== undefined || todayScheduleLoading === true || !!onRefreshTodayBoard
  return (
    <View style={styles.emptyStack}>
      {!restoring && hasTodayBoard ? (
        <FadeSlideIn delay={80}>
          <MasterTodayBoard
            tk={tk}
            pulse={pulse}
            todaySchedule={todaySchedule}
            todayScheduleLoading={todayScheduleLoading}
            onRefresh={onRefreshTodayBoard}
            refreshing={todayBoardRefreshing}
          />
        </FadeSlideIn>
      ) : null}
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
        {!restoring && starterPrompts && starterPrompts.length > 0 && onPickStarter ? (
          <FadeSlideIn delay={80 + welcomeLines.length * 70}>
            <View style={styles.starterBox}>
              <Text style={styles.starterHint}>不知道怎么说？点一句填进输入框，改完再发：</Text>
              {starterPrompts.map((text) => (
                <Tappable
                  key={text}
                  style={styles.starterItem}
                  onPress={() => onPickStarter(text)}
                  accessibilityRole="button"
                  accessibilityLabel={`填入示例：${text}`}
                >
                  <Text style={styles.starterText}>{text}</Text>
                </Tappable>
              ))}
            </View>
          </FadeSlideIn>
        ) : null}
      </View>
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
  memoryNotice,
  onDismissMemoryNotice,
  onUndoMemoryNotice,
  voiceErrorText,
  voiceStatusText,
  morningBrief,
  onDismissMorningBrief,
  nudge,
  onDismissNudge,
  sessionTasks,
  onOpenSessionTasks,
  onDelegateToMaster,
  delegateLabel = '交给总管派活',
}: {
  styles: ScreenStyles
  mode: 'light' | 'dark'
  errorText?: string
  originLabel: string | null
  onUseOrigin: () => void
  artifactsCount: number
  artifactsLabel: string
  onOpenArtifacts?: () => void
  memoryNotice?: MasterMemoryDistilled | null
  onDismissMemoryNotice?: () => void
  onUndoMemoryNotice?: () => Promise<{ ok: boolean; undone: number; error?: string }>
  voiceErrorText: string
  voiceStatusText: string
  morningBrief?: { title: string; detail: string } | null
  onDismissMorningBrief?: () => void
  nudge?: { tone: 'green' | 'red' | 'gold'; title: string; detail: string } | null
  onDismissNudge?: () => void
  sessionTasks?: { total: number; active: number; latestStatus: string | null } | null
  onOpenSessionTasks?: () => void
  onDelegateToMaster?: () => void
  delegateLabel?: string
}) {
  const tk = getTokens(mode)
  const [undoBusy, setUndoBusy] = useState(false)
  const [undoError, setUndoError] = useState('')
  const total = memoryNotice?.total ?? 0
  const added = memoryNotice?.added ?? 0
  const merged = memoryNotice?.merged ?? 0
  const addedIds = memoryNotice?.added_ids ?? []
  const canUndo = added > 0 && addedIds.length > 0 && !!onUndoMemoryNotice
  const nudgeColor =
    nudge?.tone === 'gold'
      ? tk.warning.amberText
      : nudge?.tone === 'red'
        ? tk.danger.deepText
        : tk.success.deepText
  const NudgeIcon =
    nudge?.tone === 'gold' ? ShieldCheck : nudge?.tone === 'red' ? Bot : CheckCircle2

  async function undoMemory() {
    if (undoBusy || !onUndoMemoryNotice) return
    setUndoBusy(true)
    setUndoError('')
    const result = await onUndoMemoryNotice()
    if (!result.ok) setUndoError(result.error || '撤销没成功，稍后再试')
    setUndoBusy(false)
  }
  // 没有任何可见通知时整块不渲染，避免空容器在滚动区与输入区之间多留一段空白。
  const hasNotices = !!(
    errorText ||
    onDelegateToMaster ||
    (sessionTasks && onOpenSessionTasks) ||
    nudge ||
    morningBrief ||
    originLabel ||
    (onOpenArtifacts && artifactsCount > 0) ||
    (memoryNotice && total > 0) ||
    voiceErrorText ||
    voiceStatusText
  )
  if (!hasNotices) return null
  return (
    <View style={styles.noticeStack}>
      {errorText ? (
        <View style={styles.errorBar}>
          <Text style={styles.errorBarText}>{errorText}</Text>
        </View>
      ) : null}

      {onDelegateToMaster ? (
        <Tappable
          style={styles.artifactsBar}
          onPress={onDelegateToMaster}
          accessibilityRole="button"
          accessibilityLabel={delegateLabel}
        >
          <Sparkles size={ICON_SIZES.sm} color={tk.brandAccent.deep} />
          <Text style={styles.artifactsBarText} numberOfLines={1}>
            {delegateLabel}
          </Text>
          <ChevronRight size={ICON_SIZES.sm} color={tk.text.secondary} />
        </Tappable>
      ) : null}

      {sessionTasks && onOpenSessionTasks ? (
        <Tappable
          style={styles.artifactsBar}
          onPress={onOpenSessionTasks}
          accessibilityRole="button"
          accessibilityLabel={`查看本会话${sessionTasks.total}个任务`}
        >
          <Activity size={ICON_SIZES.sm} color={tk.warning.amberText} />
          <Text style={styles.artifactsBarText} numberOfLines={1}>
            {sessionTasks.total} 个任务
            {sessionTasks.active > 0 ? ` · ${sessionTasks.active} 个在跑` : ''}
            {sessionTasks.latestStatus
              ? ` · 最新：${masterStatusLabel(sessionTasks.latestStatus)}`
              : ''}
          </Text>
          <ChevronRight size={ICON_SIZES.sm} color={tk.text.secondary} />
        </Tappable>
      ) : null}

      {nudge ? (
        <View style={styles.morningBriefBar} accessibilityLabel="总管留言">
          <NudgeIcon size={ICON_SIZES.md} color={nudgeColor} />
          <View style={styles.morningBriefBody}>
            <Text style={styles.morningBriefTitle} numberOfLines={1}>
              {nudge.title}
            </Text>
            <Text style={styles.morningBriefText}>{nudge.detail}</Text>
          </View>
          {onDismissNudge ? (
            <CloseButton
              size="3xs"
              onPress={onDismissNudge}
              hitSlop={8}
              accessibilityLabel="收起总管留言"
            />
          ) : null}
        </View>
      ) : null}

      {morningBrief ? (
        <View style={styles.morningBriefBar} accessibilityLabel="总管晨报">
          <Sunrise size={ICON_SIZES.md} color={tk.success.deepText} />
          <View style={styles.morningBriefBody}>
            <Text style={styles.morningBriefTitle} numberOfLines={1}>
              {morningBrief.title}
            </Text>
            <Text style={styles.morningBriefText}>{morningBrief.detail}</Text>
          </View>
          {onDismissMorningBrief ? (
            <CloseButton
              size="3xs"
              onPress={onDismissMorningBrief}
              hitSlop={8}
              accessibilityLabel="收起晨报"
            />
          ) : null}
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

      {memoryNotice && total > 0 ? (
        <View style={styles.memoryBar}>
          <Text style={styles.memoryBarText} numberOfLines={2}>
            {added > 0 ? `刚记住 ${added} 条长期记忆` : `已更新 ${merged} 条长期记忆`}
            {undoError ? ` · ${undoError}` : ''}
          </Text>
          {canUndo ? (
            <Button
              variant="ghost"
              size="mini"
              onPress={() => void undoMemory()}
              disabled={undoBusy}
              accessibilityLabel="撤销刚才记住的记忆"
            >
              {undoBusy ? '撤销中…' : '撤销'}
            </Button>
          ) : null}
          {onDismissMemoryNotice ? (
            <CloseButton
              size="3xs"
              onPress={onDismissMemoryNotice}
              hitSlop={8}
              accessibilityLabel="收起记忆提示"
            />
          ) : null}
        </View>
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
    </View>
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
        style={[styles.sendButton, canSend ? null : styles.sendButtonDisabled]}
        onPress={() => onSubmit()}
        disabled={!canSend}
        accessibilityLabel={sendLabel}
      >
        <Send size={ICON_SIZES.md} color={tk.brand.ctaForeground} />
      </Button>
    </View>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
