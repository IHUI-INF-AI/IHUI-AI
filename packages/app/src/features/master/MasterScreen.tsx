// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 「AI 总管」跨端共享屏(2026-12-04 立)。
 *
 * 为什么下沉到这里:web 端已有完整总管(`components/master/*` + ai-service
 * `master_chat.py`),RN 与小程序此前完全没有入口 —— 三端一致是项目硬约束,
 * 而各写一份必然漂移。本屏只做渲染,数据/鉴权/会话 ID 由各宿主注入:
 * 两条端只是同一个屏的两个接线口,状态层见同目录 use-master-chat.ts。
 *
 * 刻意不做流式:RN/小程序的 SSE 能力参差,先用一次性回复把"能问、能答、
 * 能翻历史、能删会话"这条主链跑通;流式是增强不是前提。
 *
 * 2026-12-10 O76 第三十二刀：类型 / 页头小件 / 列表行 / 抽屉 / 确认弹层 /
 * 空态与输入区 / 本地状态各自成文件，本文件只留骨架与接线。
 */

import { useMemo, useState } from 'react'
import { FlatList, ScrollView, View } from 'react-native'
import { MoreHorizontal, Plus } from 'lucide-react-native'
import { HeaderIconButton } from '../../components/HeaderIconButton'
import { getTokens } from '../../theme/tokens'
import { PageShell } from '../../components/PageShell'
import { createMasterStyles } from './master-styles'
import { defaultWelcomeLines } from './master-screen-chrome'
import { useMasterT } from './master-i18n'
import { MasterPulseStatusRow } from './master-pulse-status-row'
import { MasterActivitySheet } from './MasterActivitySheet'
import { MasterMessageRow } from './master-screen-items'
import { MasterComposer, MasterEmptyState, MasterNoticeBars } from './master-screen-body'
import { MasterScreenOverlays } from './master-screen-overlays'
import { useMasterScreenUi } from './use-master-screen-ui'
import type { SharedMasterScreenProps } from './master-screen-types'

import { KeyboardAware } from '@ihui/ui-native'
import { rnSpacing } from '@ihui/design-tokens'
export type {
  MasterAgentSummary,
  MasterChatMessage,
  MasterComposerSlotState,
  MasterSessionSummary,
} from './master-screen-types'

export function MasterScreen(props: SharedMasterScreenProps) {
  const {
    colorScheme,
    masterName: masterNameProp,
    messages,
    resolveImageUrl,
    sending,
    errorText,
    onStop,
    onQueueFollowUp,
    onNewSession,
    onBack,
    welcomeLines: welcomeLinesProp,
    starterPrompts,
    starterRole,
    onChangeStarterRole,
    placeholder: placeholderProp,
    sendLabel: sendLabelProp,
    renderComposer,
    newSessionLabel: newSessionLabelProp,
    listBottomInset = 0,
    restoring = false,
    artifactsCount = 0,
    artifactsLabel: artifactsLabelProp,
    onOpenArtifacts,
    memoryNotice = null,
    onDismissMemoryNotice,
    onUndoMemoryNotice,
    undoChanges,
    undoManual,
    undoing = false,
    onUndoLatest,
    onOpenUndoManual,
    onVoiceToggle,
    voiceBusy = false,
    voiceRecording = false,
    voiceLabel: voiceLabelProp,
    voiceErrorText = '',
    onVoiceHandsFreeToggle,
    voiceHandsFree = false,
    voiceHandsFreeLabel: voiceHandsFreeLabelProp,
    voiceStatusText = '',
    onSpeakMessage,
    onCopyMessage,
    onOpenAgentChat,
    speakingMessageId = null,
    onStopSpeak,
    speakLabel: speakLabelProp,
    stopSpeakLabel: stopSpeakLabelProp,
    pulse,
    todaySchedule,
    todayScheduleLoading,
    onRefreshTodayBoard,
    todayBoardRefreshing,
    morningBrief,
    onDismissMorningBrief,
    nudge,
    onDismissNudge,
    sessionTasks,
    onOpenTasks,
    onOpenApprovals,
    onFollowupRun,
    onRetryRun,
    onDelegateToMaster,
    delegateLabel,
  } = props

  const t = useMasterT()
  const masterName = masterNameProp ?? t('master.screen.masterName')
  const welcomeLines = welcomeLinesProp ?? defaultWelcomeLines(t)
  const placeholder = placeholderProp ?? t('master.screen.placeholder')
  const sendLabel = sendLabelProp ?? t('master.screen.send')
  const newSessionLabel = newSessionLabelProp ?? t('master.screen.newSession')
  const artifactsLabel = artifactsLabelProp ?? t('master.screen.artifacts')
  const voiceLabel = voiceLabelProp ?? t('master.screen.voiceInput')
  const voiceHandsFreeLabel = voiceHandsFreeLabelProp ?? t('master.screen.voiceHandsFree')
  const speakLabel = speakLabelProp ?? t('master.screen.speak')
  const stopSpeakLabel = stopSpeakLabelProp ?? t('master.screen.stopSpeak')
  const mode = colorScheme ?? 'light'
  const tk = useMemo(() => getTokens(mode), [mode])
  const styles = useMemo(() => createMasterStyles(tk), [tk])
  const ui = useMasterScreenUi(props)
  const [activityOpen, setActivityOpen] = useState(false)

  return (
    <PageShell
      onBack={onBack ? onBack : undefined}
      title={masterName}
      actions={[
        <HeaderIconButton
          icon={Plus}
          onPress={onNewSession}
          accessibilityLabel={newSessionLabel}
          colorScheme={mode}
        />,
        <HeaderIconButton
          icon={MoreHorizontal}
          onPress={() => ui.setMoreOpen(true)}
          accessibilityLabel={t('master.screen.moreA11y')}
          colorScheme={mode}
        />,
      ]}
      colorScheme={mode}
    >
      {pulse ? (
        <MasterPulseStatusRow
          tk={tk}
          pulse={pulse}
          onPress={onRefreshTodayBoard ?? pulse.refresh}
          onOpenActivity={() => setActivityOpen(true)}
        />
      ) : null}
      <KeyboardAware style={styles.container}>
        {messages.length === 0 ? (
          <ScrollView
            style={styles.emptyHost}
            contentContainerStyle={styles.emptyScrollContent}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            <MasterEmptyState
              styles={styles}
              restoring={restoring}
              welcomeLines={welcomeLines}
              starterPrompts={starterPrompts}
              starterRole={starterRole}
              onChangeStarterRole={onChangeStarterRole}
              onPickStarter={ui.setDraft}
              originLabel={ui.originLabel}
              tk={tk}
              pulse={pulse}
              todaySchedule={todaySchedule}
              todayScheduleLoading={todayScheduleLoading}
              onRefreshTodayBoard={onRefreshTodayBoard}
              todayBoardRefreshing={todayBoardRefreshing}
              onOpenApprovals={onOpenApprovals}
            />
          </ScrollView>
        ) : (
          <FlatList
            style={styles.list}
            contentContainerStyle={[
              styles.listContent,
              { paddingBottom: listBottomInset + rnSpacing.md },
            ]}
            data={messages}
            keyExtractor={(m) => m.id}
            renderItem={({ item }) => (
              <MasterMessageRow
                item={item}
                styles={styles}
                tk={tk}
                speaking={speakingMessageId === item.id}
                speakLabel={speakLabel}
                stopSpeakLabel={stopSpeakLabel}
                onSpeak={onSpeakMessage}
                onStopSpeak={onStopSpeak}
                onCopy={onCopyMessage}
                onOpenAgentChat={onOpenAgentChat}
                resolveImageUrl={resolveImageUrl}
              />
            )}
            keyboardShouldPersistTaps="handled"
          />
        )}

        <MasterNoticeBars
          styles={styles}
          mode={mode}
          errorText={errorText}
          originLabel={ui.originLabel}
          onUseOrigin={ui.useOrigin}
          artifactsCount={artifactsCount}
          artifactsLabel={artifactsLabel}
          onOpenArtifacts={onOpenArtifacts}
          memoryNotice={memoryNotice}
          onDismissMemoryNotice={onDismissMemoryNotice}
          onUndoMemoryNotice={onUndoMemoryNotice}
          undoChanges={undoChanges}
          undoManual={undoManual}
          undoing={undoing}
          onUndoLatest={onUndoLatest}
          onOpenUndoManual={onOpenUndoManual}
          voiceErrorText={voiceErrorText}
          voiceStatusText={voiceRecording || voiceBusy ? '' : voiceStatusText}
          morningBrief={morningBrief}
          onDismissMorningBrief={onDismissMorningBrief}
          nudge={nudge}
          onDismissNudge={onDismissNudge}
          sessionTasks={sessionTasks}
          onOpenSessionTasks={onOpenTasks}
          onDelegateToMaster={onDelegateToMaster}
          delegateLabel={delegateLabel}
        />

        {renderComposer ? (
          <View style={styles.composerSlot}>
            {renderComposer({
              draft: ui.draft,
              setDraft: ui.setDraft,
              placeholder,
              sendLabel,
              canSend: ui.canSend,
              sending,
              onSubmit: ui.submit,
              onStop,
              queueFollowUp: onQueueFollowUp ? ui.queueFollowUp : undefined,
              onNewSession,
              onToggleHistory: ui.toggleHistory,
              onVoiceToggle,
              voiceBusy,
              voiceRecording,
              voiceLabel,
              onVoiceHandsFreeToggle,
              voiceHandsFree,
              voiceHandsFreeLabel,
              voiceStatusText,
            })}
          </View>
        ) : (
          <MasterComposer
            colorScheme={mode}
            styles={styles}
            tk={tk}
            draft={ui.draft}
            setDraft={ui.setDraft}
            placeholder={placeholder}
            sendLabel={sendLabel}
            canSend={ui.canSend}
            sending={sending}
            onSubmit={ui.submit}
            onVoiceToggle={onVoiceToggle}
            voiceBusy={voiceBusy}
            voiceRecording={voiceRecording}
            voiceLabel={voiceLabel}
            onVoiceHandsFreeToggle={onVoiceHandsFreeToggle}
            voiceHandsFree={voiceHandsFree}
            voiceHandsFreeLabel={voiceHandsFreeLabel}
            onStop={onStop}
          />
        )}

        <MasterScreenOverlays ui={ui} screen={props} styles={styles as never} tk={tk} mode={mode} />
        <MasterActivitySheet
          open={activityOpen}
          onClose={() => setActivityOpen(false)}
          styles={styles}
          tk={tk}
          pulse={pulse}
          onOpenTasks={onOpenTasks}
          onOpenApprovals={onOpenApprovals}
          onFollowupRun={
            onFollowupRun
              ? (run, kind, revisedGoal) => {
                  setActivityOpen(false)
                  onFollowupRun(run, kind, revisedGoal)
                }
              : undefined
          }
          onRetryRun={
            onRetryRun
              ? async (runId, reassignTo) => {
                  await onRetryRun(runId, reassignTo)
                }
              : undefined
          }
        />
      </KeyboardAware>
    </PageShell>
  )
}

export default MasterScreen
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
