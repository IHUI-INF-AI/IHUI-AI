// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 「AI 总管」共享屏的空态、通知条与输入区（2026-12-10 O76 第三十二刀），从屏内原样抽出。
 *
 * 三块都是「看得见但不算事」的部位：空态说人话、通知条只报当前一句、
 * 输入区收语音/连续对话/发送。状态全部由屏本体持有，这里只画与回传。
 */
import { useState } from 'react'
import { Text, View } from 'react-native'
import {
  Activity,
  Bot,
  CheckCircle2,
  ChevronRight,
  FileText,
  ShieldCheck,
  Sparkles,
  Sunrise,
} from 'lucide-react-native'
import { getTokens } from '../../theme/tokens'
import type { createMasterStyles } from './master-styles'
import type { MasterMemoryDistilled } from './master-chat-types'
import type { MasterUndoChange } from '@ihui/shared/master/chat'
import { MasterUndoBar } from './master-undo-bar'
import {
  MASTER_STARTER_ROLE_LABEL_KEYS,
  MASTER_STARTER_ROLES,
  masterStatusLabel,
  type MasterPulseCounts,
  type MasterStarterPromptItem,
  type MasterStarterRole,
} from '@ihui/shared'
import { MasterTodayBoard } from './master-today-board'
import { MasterCapabilityMap } from './master-capability-map'

import { CloseButton, Button, FadeSlideIn, OptionChip, QuickActionButton, Tappable } from '@ihui/ui-native'
import { ICON_SIZES } from '@ihui/design-tokens'
import { ErrorToast } from '../../components/ErrorToast'
import { MasterComposer as SharedMasterComposer } from '../../components/MasterComposer'
import { useMasterT } from './master-i18n'
type ScreenStyles = ReturnType<typeof createMasterStyles>

export function MasterEmptyState({
  styles,
  restoring,
  welcomeLines,
  starterPrompts,
  starterRole,
  onChangeStarterRole,
  onPickStarter,
  originLabel,
  tk,
  pulse,
  todaySchedule,
  todayScheduleLoading,
  onRefreshTodayBoard,
  todayBoardRefreshing,
  onOpenApprovals,
}: {
  styles: ScreenStyles
  restoring: boolean
  welcomeLines: string[]
  starterPrompts?: readonly MasterStarterPromptItem[]
  starterRole?: MasterStarterRole
  onChangeStarterRole?: (role: MasterStarterRole) => void
  onPickStarter?: (text: string) => void
  originLabel: string | null
  tk: ReturnType<typeof getTokens>
  pulse?: MasterPulseCounts
  todaySchedule?: number | null
  todayScheduleLoading?: boolean
  onRefreshTodayBoard?: () => void
  todayBoardRefreshing?: boolean
  onOpenApprovals?: () => void
}) {
  const t = useMasterT()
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
            onOpenApprovals={onOpenApprovals}
          />
        </FadeSlideIn>
      ) : null}
      <View style={styles.welcome}>
        {/* 2026-12-12 美化细化:欢迎语逐行浮入(70ms 递减 stagger),让「第一次见面」有呼吸感 */}
        {restoring ? (
          <FadeSlideIn delay={80}>
            <Text style={styles.welcomeLine}>{t('master.body.restoring')}</Text>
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
              {t('master.body.originHint', { origin: originLabel })}
            </Text>
          </FadeSlideIn>
        ) : null}
        {!restoring && starterPrompts && starterPrompts.length > 0 && onPickStarter ? (
          <FadeSlideIn delay={80 + welcomeLines.length * 70}>
            <View style={styles.starterBox}>
              <Text style={styles.starterHint}>{t('master.body.starterHint')}</Text>
              {starterRole && onChangeStarterRole ? (
                <View
                  style={styles.starterRoleRow}
                  accessibilityLabel={t('master.starters.roleAria')}
                >
                  <Text style={styles.starterRoleLabel}>{t('master.starters.roleLabel')}</Text>
                  {MASTER_STARTER_ROLES.map((roleOption) => {
                    const active = starterRole === roleOption
                    const label = t(MASTER_STARTER_ROLE_LABEL_KEYS[roleOption])
                    return (
                      <OptionChip
                        key={roleOption}
                        role="radio"
                        selected={active}
                        variant="soft"
                        inactiveSurface="muted"
                        label={label}
                        accessibilityLabel={label}
                        onPress={() => onChangeStarterRole(roleOption)}
                      />
                    )
                  })}
                </View>
              ) : null}
              {starterPrompts.map((item, index) => (
                <QuickActionButton
                  key={item.prompt}
                  label={item.label}
                  fullWidth
                  testID={`master-starter-${index}`}
                  onPress={() => onPickStarter(item.prompt)}
                  accessibilityLabel={t('master.body.fillExampleA11y', { text: item.prompt })}
                />
              ))}
            </View>
          </FadeSlideIn>
        ) : null}
        {!restoring ? (
          <FadeSlideIn delay={80 + welcomeLines.length * 70 + 70}>
            <MasterCapabilityMap tk={tk} onPickPrompt={onPickStarter} />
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
  undoChanges,
  undoManual,
  undoing,
  onUndoLatest,
  onOpenUndoManual,
  voiceErrorText,
  voiceStatusText,
  morningBrief,
  onDismissMorningBrief,
  nudge,
  onDismissNudge,
  sessionTasks,
  onOpenSessionTasks,
  onDelegateToMaster,
  delegateLabel,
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
  undoChanges?: MasterUndoChange[]
  undoManual?: MasterUndoChange | null
  undoing?: boolean
  onUndoLatest?: (changeId?: string) => Promise<{ ok: boolean; message: string }>
  onOpenUndoManual?: (href: string) => void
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
  const t = useMasterT()
  const tk = getTokens(mode)
  const resolvedDelegateLabel = delegateLabel ?? t('master.body.delegate')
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
    if (!result.ok) setUndoError(result.error || t('master.body.undoFailed'))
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
    (undoChanges && undoChanges.length > 0) ||
    !!undoManual?.manual?.href ||
    voiceErrorText ||
    voiceStatusText
  )
  if (!hasNotices) return null
  return (
    <View style={styles.noticeStack}>
      <ErrorToast message={errorText} />

      {/* 撤回条（2026-12-30）：最近一条可撤回改动点一下还原；撤不了的最新一步给手动直达入口。 */}
      {((undoChanges && undoChanges.length > 0) || !!undoManual?.manual?.href) && onUndoLatest ? (
        <MasterUndoBar
          changes={undoChanges ?? []}
          manual={undoManual}
          undoing={undoing === true}
          onUndo={onUndoLatest}
          onOpenManual={onOpenUndoManual}
          tk={tk}
        />
      ) : null}

      {onDelegateToMaster ? (
        <Tappable
          style={styles.artifactsBar}
          onPress={onDelegateToMaster}
          accessibilityRole="button"
          accessibilityLabel={resolvedDelegateLabel}
        >
          <Sparkles size={ICON_SIZES.sm} color={tk.brandAccent.deep} />
          <Text style={styles.artifactsBarText} numberOfLines={1}>
            {resolvedDelegateLabel}
          </Text>
          <ChevronRight size={ICON_SIZES.sm} color={tk.text.secondary} />
        </Tappable>
      ) : null}

      {sessionTasks && onOpenSessionTasks ? (
        <Tappable
          style={styles.artifactsBar}
          onPress={onOpenSessionTasks}
          accessibilityRole="button"
          accessibilityLabel={t('master.body.sessionTasksA11y', { total: sessionTasks.total })}
        >
          <Activity size={ICON_SIZES.sm} color={tk.warning.amberText} />
          <Text style={styles.artifactsBarText} numberOfLines={1}>
            {t('master.body.taskCount', { total: sessionTasks.total })}
            {sessionTasks.active > 0
              ? t('master.body.taskActive', { active: sessionTasks.active })
              : ''}
            {sessionTasks.latestStatus
              ? t('master.body.taskLatest', {
                  status: masterStatusLabel(sessionTasks.latestStatus),
                })
              : ''}
          </Text>
          <ChevronRight size={ICON_SIZES.sm} color={tk.text.secondary} />
        </Tappable>
      ) : null}

      {nudge ? (
        <View style={styles.morningBriefBar} accessibilityLabel={t('master.body.nudgeA11y')}>
          <NudgeIcon size={ICON_SIZES.md} color={nudgeColor} />
          <View style={styles.morningBriefBody}>
            <Text style={styles.morningBriefTitle} numberOfLines={1}>
              {nudge.title}
            </Text>
            <Text style={styles.morningBriefText}>{nudge.detail}</Text>
          </View>
          {onDismissNudge ? (
            <CloseButton
              size="xs"
              onPress={onDismissNudge}
              hitSlop={8}
              accessibilityLabel={t('master.body.dismissNudgeA11y')}
            />
          ) : null}
        </View>
      ) : null}

      {morningBrief ? (
        <View style={styles.morningBriefBar} accessibilityLabel={t('master.body.morningBriefA11y')}>
          <Sunrise size={ICON_SIZES.md} color={tk.success.deepText} />
          <View style={styles.morningBriefBody}>
            <Text style={styles.morningBriefTitle} numberOfLines={1}>
              {morningBrief.title}
            </Text>
            <Text style={styles.morningBriefText}>{morningBrief.detail}</Text>
          </View>
          {onDismissMorningBrief ? (
            <CloseButton
              size="xs"
              onPress={onDismissMorningBrief}
              hitSlop={8}
              accessibilityLabel={t('master.body.dismissMorningBriefA11y')}
            />
          ) : null}
        </View>
      ) : null}

      {originLabel ? (
        <Tappable
          style={styles.originBar}
          onPress={onUseOrigin}
          accessibilityRole="button"
          accessibilityLabel={t('master.body.continueOriginA11y', { origin: originLabel })}
        >
          <Text style={styles.originBarText} numberOfLines={1}>
            {t('master.body.continueOrigin', { origin: originLabel })}
          </Text>
        </Tappable>
      ) : null}

      {onOpenArtifacts && artifactsCount > 0 ? (
        <Tappable
          style={styles.artifactsBar}
          onPress={onOpenArtifacts}
          accessibilityRole="button"
          accessibilityLabel={t('master.body.artifactsA11y', { count: artifactsCount })}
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
            {added > 0
              ? t('master.body.memoryAdded', { count: added })
              : t('master.body.memoryMerged', { count: merged })}
          </Text>
          {canUndo ? (
            <Button
              variant="ghost"
              size="xs"
              onPress={() => void undoMemory()}
              disabled={undoBusy}
              accessibilityLabel={t('master.body.undoMemoryA11y')}
            >
              {undoBusy ? t('master.body.undoing') : t('master.body.undo')}
            </Button>
          ) : null}
          {onDismissMemoryNotice ? (
            <CloseButton
              size="xs"
              onPress={onDismissMemoryNotice}
              hitSlop={8}
              accessibilityLabel={t('master.body.dismissMemoryA11y')}
            />
          ) : null}
        </View>
      ) : null}

      <ErrorToast message={undoError} />
      {voiceErrorText ? <ErrorToast message={voiceErrorText} /> : null}
      {voiceStatusText && !voiceErrorText ? (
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
  colorScheme,
  draft,
  setDraft,
  placeholder,
  sendLabel,
  canSend,
  sending,
  onSubmit,
  onStop,
  queueFollowUp,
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
  colorScheme?: 'light' | 'dark'
  draft: string
  setDraft: (text: string) => void
  placeholder: string
  sendLabel: string
  canSend: boolean
  sending: boolean
  onSubmit: () => void
  onStop?: () => void
  queueFollowUp?: () => void
  onVoiceToggle?: () => void
  voiceBusy: boolean
  voiceRecording: boolean
  voiceLabel: string
  onVoiceHandsFreeToggle?: () => void
  voiceHandsFree: boolean
  voiceHandsFreeLabel: string
}) {
  const t = useMasterT()
  const voiceA11yLabel = voiceRecording
    ? t('master.body.voiceStopA11y')
    : voiceBusy
      ? t('master.body.voiceBusyA11y')
      : voiceLabel
  return (
    <SharedMasterComposer
      value={draft}
      onChangeText={setDraft}
      placeholder={placeholder}
      colorScheme={colorScheme}
      disabled={sending}
      loading={sending}
      sendBlocked={!canSend}
      onSubmit={() => {
        onSubmit()
      }}
      onStop={onStop}
      onQueueFollowUp={queueFollowUp}
      sendLabel={sendLabel}
      showVoice={Boolean(onVoiceToggle)}
      voiceMode="tap"
      onVoicePress={onVoiceToggle}
      voiceRecording={voiceRecording}
      voiceTranscribing={voiceBusy && !voiceRecording}
      voiceDisabled={voiceBusy}
      voiceAccessibilityLabel={voiceA11yLabel}
      voiceIconOnly
      onVoiceHandsFreeToggle={onVoiceHandsFreeToggle}
      voiceHandsFree={voiceHandsFree}
      voiceHandsFreeLabel={voiceHandsFreeLabel}
      voiceHandsFreeExitLabel={t('master.body.voiceExitHandsFreeA11y', {
        label: voiceHandsFreeLabel,
      })}
      voiceHandsFreeDisabled={voiceBusy}
      voiceHandsFreeIconOnly
    />
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
