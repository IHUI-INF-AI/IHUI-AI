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

import { useMemo } from 'react'
import { FlatList, ScrollView, Text, View } from 'react-native'
import { MoreHorizontal, Plus } from 'lucide-react-native'
import { BackChevron } from '../../components/BackChevron'
import { getTokens } from '../../theme/tokens'
import { PageShell } from '../../components/PageShell'
import { BrandHero } from '../../components/BrandHero'
import { createMasterStyles } from './master-styles'
import { DEFAULT_WELCOME } from './master-screen-chrome'
import { MasterPulseStatusRow } from './master-pulse-status-row'
import { MasterMessageRow } from './master-screen-items'
import { MasterComposer, MasterEmptyState, MasterNoticeBars } from './master-screen-body'
import { MasterScreenOverlays } from './master-screen-overlays'
import { useMasterScreenUi } from './use-master-screen-ui'
import type { SharedMasterScreenProps } from './master-screen-types'

import { Button, KeyboardAware } from '@ihui/ui-native'
import { rnSpacing } from '@ihui/design-tokens'
import { NAVBAR_ACTION_GLYPH_PX } from '@ihui/shared/ui/navbar-spec'
export type {
  MasterAgentSummary,
  MasterChatMessage,
  MasterComposerSlotState,
  MasterSessionSummary,
  SharedMasterScreenProps,
} from './master-screen-types'

export function MasterScreen(props: SharedMasterScreenProps) {
  const {
    colorScheme,
    masterName = '总管',
    messages,
    sending,
    errorText,
    onStop,
    onInterruptAndSend,
    onNewSession,
    onBack,
    welcomeLines = DEFAULT_WELCOME,
    starterPrompts,
    placeholder = '跟总管说点什么…',
    sendLabel = '发送',
    renderComposer,
    newSessionLabel = '新对话',
    listBottomInset = 0,
    restoring = false,
    artifactsCount = 0,
    artifactsLabel = '产物',
    onOpenArtifacts,
    memoryNotice = null,
    onDismissMemoryNotice,
    onUndoMemoryNotice,
    onVoiceToggle,
    voiceBusy = false,
    voiceRecording = false,
    voiceLabel = '语音输入',
    voiceErrorText = '',
    onVoiceHandsFreeToggle,
    voiceHandsFree = false,
    voiceHandsFreeLabel = '连续对话',
    voiceStatusText = '',
    onSpeakMessage,
    speakingMessageId = null,
    onStopSpeak,
    speakLabel = '朗读',
    stopSpeakLabel = '停止朗读',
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
    onDelegateToMaster,
    delegateLabel,
  } = props

  const mode = colorScheme ?? 'light'
  const tk = useMemo(() => getTokens(mode), [mode])
  const styles = useMemo(() => createMasterStyles(tk), [tk])
  const ui = useMasterScreenUi(props)

  return (
    <PageShell
      header={
        <PageShell.Header>
          {onBack ? <BackChevron colorScheme={mode} onPress={onBack} /> : null}
          <Text numberOfLines={1}>{masterName}</Text>
          {/* 页头收敛(2026-12-10):只留「新对话」一个主操作 + 「⋯」溢出菜单。
              低频入口(智能体/任务/待确认/历史)收进底部菜单,标题行不再挤 5 个按钮。 */}
          {/* 2026-12-17 李总真机再报「总管文字没居中」:页头右侧只保留两枚纯图标动作,
              标题不再被右槽占位挤离屏幕中心。 */}
          {/* 2026-12-17 最优形态:BrandHero 不承载动态状态(副标题本就是页面说明位),
              运行三态改由卡片下方独立状态行承载,可点按重试。 */}
          {/* 2026-12-17 顶栏按钮统一纯图标(李总真机定规):「新对话」去文字只留 24dp 加号(复用顶栏动作图标共享规格 NAVBAR_ACTION_GLYPH_PX),
              文案由 accessibilityLabel(newSessionLabel) 承担;图标盒 36×36 走 headerIconAction。 */}
          <Button
            variant="icon-muted"
            size="icon-lg"

            onPress={onNewSession}

            accessibilityLabel={newSessionLabel}
          >
            <Plus size={NAVBAR_ACTION_GLYPH_PX} color={tk.text.primary} strokeWidth={2} />
          </Button>
          <Button
            variant="icon-muted"
            size="icon-lg"

            onPress={() => ui.setMoreOpen(true)}

            accessibilityLabel="更多"
          >
            <MoreHorizontal size={NAVBAR_ACTION_GLYPH_PX} color={tk.text.primary} strokeWidth={2} />
          </Button>
        </PageShell.Header>
      }
    >
      <BrandHero
        colorScheme={colorScheme}
        eyebrow="IHUI AI"
        title={masterName}
        style={{ marginBottom: rnSpacing.sm }}
        testID="master-hero"
      />
      {pulse ? (
        <MasterPulseStatusRow
          tk={tk}
          pulse={pulse}
          onPress={onRefreshTodayBoard ?? pulse.refresh}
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
              onPickStarter={ui.setDraft}
              originLabel={ui.originLabel}
              tk={tk}
              pulse={pulse}
              todaySchedule={todaySchedule}
              todayScheduleLoading={todayScheduleLoading}
              onRefreshTodayBoard={onRefreshTodayBoard}
              todayBoardRefreshing={todayBoardRefreshing}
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
              inputFocused: ui.inputFocused,
              setInputFocused: ui.setInputFocused,
              onSubmit: ui.submit,
              onStop,
              interruptAndSend: onInterruptAndSend ? ui.interruptAndSend : undefined,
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
            styles={styles}
            tk={tk}
            draft={ui.draft}
            setDraft={ui.setDraft}
            placeholder={placeholder}
            sendLabel={sendLabel}
            canSend={ui.canSend}
            sending={sending}
            inputFocused={ui.inputFocused}
            setInputFocused={ui.setInputFocused}
            onSubmit={ui.submit}
            onVoiceToggle={onVoiceToggle}
            voiceBusy={voiceBusy}
            voiceRecording={voiceRecording}
            voiceLabel={voiceLabel}
            onVoiceHandsFreeToggle={onVoiceHandsFreeToggle}
            voiceHandsFree={voiceHandsFree}
            voiceHandsFreeLabel={voiceHandsFreeLabel}
          />
        )}

        <MasterScreenOverlays ui={ui} screen={props} styles={styles as never} tk={tk} mode={mode} />
      </KeyboardAware>
    </PageShell>
  )
}

export default MasterScreen
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
