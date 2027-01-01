// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 「AI 总管」共享屏的浮层区（2026-12-10 O76 第三十二刀），从 MasterScreen 原样抽出：
 * 「⋯」菜单、历史对话、我的智能体、两条删除确认、编辑提示词抽屉、新建智能体抽屉。
 *
 * 一律画在屏的最上层，开关状态来自 use-master-screen-ui，数据来自宿主注入的 props。
 */
import { useState } from 'react'
import { reportFilterCounts } from '@ihui/shared/master'
import { MasterAgentEditorSheet } from './MasterAgentEditorSheet'
import { MasterAgentCreateSheet } from './MasterAgentCreateSheet'
import { MasterAgentsSheet } from './master-screen-agents-sheet'
import { MasterOpsHubSheet } from './MasterOpsHubSheet'
import { MasterHistorySheet } from './master-screen-history-sheet'
import { MasterMemorySheet } from './master-screen-memory-sheet'
import { MasterMoreSheet } from './master-screen-more-sheet'
import { MasterOperationLogSheet } from './MasterOperationLogSheet'
import { MasterPersonaSheet } from './master-screen-persona-sheet'
import { MasterReportsSheet } from './master-screen-reports-sheet'
import { MasterAgentDeleteConfirm } from './master-screen-confirm'
import type { SharedMasterScreenProps } from './master-screen-types'
import type { MasterScreenUi } from './use-master-screen-ui'
import type { createMasterStyles } from './master-styles'
import type { AppThemeTokens } from '../../theme/tokens'
import { useMasterT } from './master-i18n'

type ScreenStyles = ReturnType<typeof createMasterStyles> & {
  [key: string]: unknown
}

export function MasterScreenOverlays({
  ui,
  screen,
  styles,
  tk,
  mode,
}: {
  ui: MasterScreenUi
  screen: SharedMasterScreenProps
  styles: ScreenStyles
  tk: AppThemeTokens
  mode: 'light' | 'dark'
}) {
  const {
    request,
    operationLogLabel: operationLogLabelProp,
    sessions,
    sessionsLoading = false,
    currentSessionId = null,
    onOpenSession,
    onDeleteSession,
    onRenameSession,
    emptySessionsLabel,
    historyLabel: historyLabelProp,
    agents,
    agentsLoading = false,
    agentDeleteBusyId = null,
    agentDeleteError = '',
    onRefreshAgents,
    onDeleteAgent,
    agentDraftLoader,
    agentDraftSaver,
    agentVersionsLoader,
    agentVersionRoller,
    onOpenAgent,
    onDeleteDefinition,
    definitionDeleteBusyId = null,
    definitionDeleteError = '',
    onToggleDefinitions,
    definitionToggling = false,
    definitionToggleError = '',
    onCreateAgent,
    agentCreating = false,
    agentCreateError = '',
    createAgentLabel: createAgentLabelProp,
    agentsLabel: agentsLabelProp,
    onOpenTasks,
    tasksLabel: tasksLabelProp,
    onOpenSchedule,
    scheduleLabel: scheduleLabelProp,
    todaySchedule = null,
    onOpenApprovals,
    approvalsLabel: approvalsLabelProp,
    // 宿主已注入三态脉冲时直接复用同一份 pending 数，免得宿主忘了单独传 approvalsCount
    // 导致菜单里明明有待确认却不显示数字；显式传了 approvalsCount 仍优先。
    approvalsCount = screen.pulse?.pending ?? 0,
    onOpenHealth,
    healthLabel: healthLabelProp,
    healthCriticalCount = null,
    onOpenOrg,
    orgLabel: orgLabelProp,
    onOpenLedger,
    ledgerLabel: ledgerLabelProp,
    onOpenExpand,
    expandLabel: expandLabelProp,
    onOpenMonetize,
    monetizeLabel: monetizeLabelProp,
    onOpenTeams,
    teamsLabel: teamsLabelProp,
    opsGroupLabel: opsGroupLabelProp,
    onOpenSubagents,
    subagentsLabel: subagentsLabelProp,
    onOpenOrchestration,
    orchestrationLabel: orchestrationLabelProp,
    onOpenAgentRuntime,
    agentRuntimeLabel: agentRuntimeLabelProp,
    onOpenAgentTimeline,
    agentTimelineLabel: agentTimelineLabelProp,
    groupAgentOpsLabel: groupAgentOpsLabelProp,
    onOpenAgentChat,
    memory,
    memoryLabel: memoryLabelProp,
    persona,
    personaLabel: personaLabelProp,
    reports,
    reportsLabel: reportsLabelProp,
  } = screen
  const t = useMasterT()
  // 总管工作台（2026-12-31 Q4-01）：工作台智能体 / 自定义角色 / 项目档案与运维 / 公司待办，
  // 从「我的智能体」页头一键进入；不往「更多」入口目录塞新键，避免破坏四端入口对表。
  const [opsHubOpen, setOpsHubOpen] = useState(false)
  const operationLogLabel = operationLogLabelProp ?? t('master.more.operationLog')
  const historyLabel = historyLabelProp ?? t('master.overlays.history')
  const createAgentLabel = createAgentLabelProp ?? t('master.overlays.create')
  const agentsLabel = agentsLabelProp ?? t('master.overlays.agents')
  const tasksLabel = tasksLabelProp ?? t('master.overlays.tasks')
  const scheduleLabel = scheduleLabelProp ?? t('master.more.schedule')
  const approvalsLabel = approvalsLabelProp ?? t('master.overlays.approvals')
  const healthLabel = healthLabelProp ?? t('master.more.health')
  const orgLabel = orgLabelProp ?? t('master.more.org')
  const ledgerLabel = ledgerLabelProp ?? t('master.more.ledger')
  const expandLabel = expandLabelProp ?? t('master.more.expand')
  const monetizeLabel = monetizeLabelProp ?? t('master.more.monetize')
  const teamsLabel = teamsLabelProp ?? t('master.more.teams')
  const opsGroupLabel = opsGroupLabelProp ?? t('master.more.groupOps')
  const subagentsLabel = subagentsLabelProp ?? t('master.more.subagents')
  const orchestrationLabel = orchestrationLabelProp ?? t('master.more.orchestration')
  const agentRuntimeLabel = agentRuntimeLabelProp ?? t('master.more.agentRuntime')
  const agentTimelineLabel = agentTimelineLabelProp ?? t('master.more.agentTimeline')
  const groupAgentOpsLabel = groupAgentOpsLabelProp ?? t('master.more.groupAgentOps')
  const memoryLabel = memoryLabelProp ?? t('master.more.memory')
  const personaLabel = personaLabelProp ?? t('master.more.persona')
  const reportsLabel = reportsLabelProp ?? t('master.more.reports')
  const {
    moreOpen,
    setMoreOpen,
    historyOpen,
    setHistoryOpen,
    agentsOpen,
    setAgentsOpen,
    memoryOpen,
    setMemoryOpen,
    personaOpen,
    setPersonaOpen,
    reportsOpen,
    setReportsOpen,
    operationLogOpen,
    setOperationLogOpen,
    createOpen,
    setCreateOpen,
    agentConfirmId,
    setAgentConfirmId,
    definitionConfirmId,
    setDefinitionConfirmId,
    editingDefinitionId,
    setEditingDefinitionId,
    canEditDefinition,
    pendingAgent,
    pendingDefinition,
    toggleHistory,
    toggleAgents,
    toggleMemory,
    togglePersona,
    openReports,
    toggleOperationLog,
  } = ui

  return (
    <>
      {/* 「⋯」溢出菜单(2026-12-10):页头收敛后的低频入口集合,底部抽屉形态,
          与历史/智能体侧滑同一套遮罩与卡片语言。 */}
      <MasterMoreSheet
        open={moreOpen}
        onClose={() => setMoreOpen(false)}
        styles={styles as never}
        tk={tk}
        agentsLabel={agentsLabel}
        tasksLabel={tasksLabel}
        approvalsLabel={approvalsLabel}
        approvalsCount={approvalsCount}
        memoryLabel={memoryLabel}
        personaLabel={personaLabel}
        historyLabel={historyLabel}
        reportsLabel={reportsLabel}
        reportsUnreadCount={reports?.unread ?? 0}
        reportsPendingCount={reports ? reportFilterCounts(reports.items).pending : 0}
        onOpenReports={
          reports
            ? () => {
                openReports()
                reports.onRefresh?.()
              }
            : undefined
        }
        onOpenAgents={onRefreshAgents ? toggleAgents : undefined}
        onOpenTasks={onOpenTasks}
        onOpenSchedule={onOpenSchedule}
        scheduleLabel={scheduleLabel}
        scheduleTodayCount={todaySchedule ?? 0}
        onOpenApprovals={onOpenApprovals}
        onOpenHealth={onOpenHealth}
        healthLabel={healthLabel}
        healthCriticalCount={healthCriticalCount}
        onOpenOrg={onOpenOrg}
        orgLabel={orgLabel}
        onOpenLedger={onOpenLedger}
        ledgerLabel={ledgerLabel}
        onOpenExpand={onOpenExpand}
        expandLabel={expandLabel}
        onOpenMonetize={onOpenMonetize}
        monetizeLabel={monetizeLabel}
        onOpenTeams={onOpenTeams}
        teamsLabel={teamsLabel}
        opsGroupLabel={opsGroupLabel}
        onOpenSubagents={onOpenSubagents}
        subagentsLabel={subagentsLabel}
        onOpenOrchestration={onOpenOrchestration}
        orchestrationLabel={orchestrationLabel}
        onOpenAgentRuntime={onOpenAgentRuntime}
        agentRuntimeLabel={agentRuntimeLabel}
        onOpenAgentTimeline={onOpenAgentTimeline}
        agentTimelineLabel={agentTimelineLabel}
        groupAgentOpsLabel={groupAgentOpsLabel}
        onOpenMemory={memory ? toggleMemory : undefined}
        onOpenPersona={persona ? togglePersona : undefined}
        onOpenHistory={onRefreshAgents || onOpenSession ? toggleHistory : undefined}
        operationLogLabel={operationLogLabel}
        onOpenOperationLog={request ? toggleOperationLog : undefined}
      />

      {/* 操作记录：只读服务端审计链，动作中文与摘要口径走 @ihui/shared/master */}
      {request ? (
        <MasterOperationLogSheet
          open={operationLogOpen}
          onClose={() => setOperationLogOpen(false)}
          styles={styles as never}
          tk={tk}
          request={request}
          colorScheme={mode}
          titleLabel={operationLogLabel}
        />
      ) : null}

      {/* 记忆(2026-12-11)：与 Web 驾驶舱同一组接口；2026-12-31 Q4-01 补齐写/改/忘 */}
      {memory ? (
        <MasterMemorySheet
          open={memoryOpen}
          onClose={() => setMemoryOpen(false)}
          styles={styles as never}
          tk={tk}
          groups={memory.groups}
          loading={memory.loading ?? false}
          error={memory.error ?? ''}
          actionBusy={memory.actionBusy ?? false}
          actionError={memory.actionError ?? ''}
          onRefresh={memory.onRefresh}
          onWrite={memory.onWrite}
          onUpdate={memory.onUpdate}
          onForget={memory.onForget}
          titleLabel={memoryLabel}
        />
      ) : null}

      {/* 沟通偏好(2026-12-11):回答长短/主动程度/怎么称呼你,与 Web 同一份数据 */}
      {persona ? (
        <MasterPersonaSheet
          open={personaOpen}
          onClose={() => setPersonaOpen(false)}
          styles={styles as never}
          tk={tk}
          value={persona.value}
          displayName={persona.displayName}
          saving={persona.saving ?? false}
          error={persona.error ?? ''}
          onSave={persona.onSave}
          onRenameDisplayName={persona.onRenameDisplayName}
          titleLabel={personaLabel}
        />
      ) : null}

      <MasterHistorySheet
        open={historyOpen}
        onClose={() => setHistoryOpen(false)}
        styles={styles as never}
        tk={tk}
        mode={mode}
        sessions={sessions}
        sessionsLoading={sessionsLoading}
        currentSessionId={currentSessionId}
        emptySessionsLabel={emptySessionsLabel}
        onOpenSession={onOpenSession}
        onDeleteSession={onDeleteSession}
        onRenameSession={onRenameSession}
      />

      {reports ? (
        <MasterReportsSheet
          open={reportsOpen}
          onClose={() => setReportsOpen(false)}
          styles={styles as never}
          tk={tk}
          colorScheme={mode}
          items={reports.items}
          total={reports.total ?? reports.items.length}
          hasMore={reports.hasMore ?? false}
          loadingMore={reports.loadingMore ?? false}
          unread={reports.unread}
          execution={reports.execution ?? null}
          executing={reports.executing ?? []}
          suggesting={reports.suggesting ?? []}
          loading={reports.loading ?? false}
          refreshing={reports.refreshing ?? false}
          marking={reports.marking ?? false}
          executingId={reports.executingId ?? null}
          followupId={reports.followupId ?? null}
          batchExecuting={reports.batchExecuting ?? false}
          batchFollowupExecuting={reports.batchFollowupExecuting ?? false}
          errorText={reports.errorText ?? ''}
          onRefresh={reports.onRefresh}
          onMarkAllRead={reports.onMarkAllRead}
          onExecute={reports.onExecute}
          onExecuteBatch={reports.onExecuteBatch}
          onRequestFollowup={reports.onRequestFollowup}
          onRequestFollowups={reports.onRequestFollowups}
          onLoadMore={reports.onLoadMore}
          onCopyBriefing={reports.onCopyBriefing}
          onCopyReport={reports.onCopyReport}
          onOpenHistory={onOpenSession ? () => onOpenSession('master-notify') : undefined}
          titleLabel={reportsLabel}
        />
      ) : null}

      <MasterAgentsSheet
        open={agentsOpen}
        onClose={() => {
          setAgentsOpen(false)
          setAgentConfirmId(null)
        }}
        styles={styles as never}
        tk={tk}
        mode={mode}
        agents={agents}
        agentsLoading={agentsLoading}
        agentDeleteError={agentDeleteError}
        definitionDeleteError={definitionDeleteError}
        definitionToggleError={definitionToggleError}
        canEditDefinition={canEditDefinition}
        agentDeleteBusyId={agentDeleteBusyId}
        definitionDeleteBusyId={definitionDeleteBusyId}
        definitionToggling={definitionToggling}
        createAgentLabel={createAgentLabel}
        onCreate={onCreateAgent ? () => setCreateOpen(true) : undefined}
        onOpenAgent={onOpenAgent}
        onToggleDefinitions={onToggleDefinitions}
        onOpenAgentChat={
          onOpenAgentChat
            ? (definitionId, name) => {
                setAgentsOpen(false)
                onOpenAgentChat(definitionId, name)
              }
            : undefined
        }
        onDeleteAgent={onDeleteAgent}
        onDeleteDefinition={onDeleteDefinition}
        onEditDefinition={setEditingDefinitionId}
        onConfirmWorkspace={setAgentConfirmId}
        onConfirmDefinition={setDefinitionConfirmId}
        {...(request
          ? {
              onOpenOpsHub: () => {
                setAgentsOpen(false)
                setOpsHubOpen(true)
              },
            }
          : {})}
      />

      {request ? (
        <MasterOpsHubSheet
          visible={opsHubOpen}
          onClose={() => setOpsHubOpen(false)}
          request={request}
          tk={tk}
          mode={mode}
          styles={styles as never}
        />
      ) : null}

      {/*
      删除二次确认 —— 自绘弹层,不依赖平台 Alert:
      Taro 侧没有 Alert,用同一份屏才能两端行为一致(项目禁原生 confirm)。
    */}
      {pendingAgent ? (
        <MasterAgentDeleteConfirm
          kind="workspace"
          name={pendingAgent.name}
          styles={styles as never}
          onCancel={() => setAgentConfirmId(null)}
          onConfirm={() => {
            const id = agentConfirmId
            setAgentConfirmId(null)
            if (id) onDeleteAgent?.(id)
          }}
        />
      ) : null}
      {/*
      定义删除二次确认（2026-12-06）：与工作台删除分开写文案 ——
      删的是定义记录本身，进回收站 30 天可恢复，市场里的智能体不受影响。
    */}
      {pendingDefinition ? (
        <MasterAgentDeleteConfirm
          kind="definition"
          name={pendingDefinition.name}
          styles={styles as never}
          onCancel={() => setDefinitionConfirmId(null)}
          onConfirm={() => {
            const id = definitionConfirmId
            setDefinitionConfirmId(null)
            if (id) onDeleteDefinition?.(id)
          }}
        />
      ) : null}
      {agentDraftLoader && agentDraftSaver ? (
        <MasterAgentEditorSheet
          visible={!!editingDefinitionId}
          definitionId={editingDefinitionId}
          colorScheme={mode}
          onClose={() => setEditingDefinitionId('')}
          onSaved={() => {
            onRefreshAgents?.()
          }}
          loadDraft={agentDraftLoader}
          saveDraft={agentDraftSaver}
          loadVersions={agentVersionsLoader}
          rollbackDraft={agentVersionRoller}
        />
      ) : null}
      {onCreateAgent ? (
        <MasterAgentCreateSheet
          visible={createOpen}
          colorScheme={mode}
          busy={agentCreating}
          error={agentCreateError}
          onClose={() => setCreateOpen(false)}
          onSubmit={async (input) => {
            const result = await onCreateAgent(input)
            // 成功才关抽屉；失败把错误留在表单上，用户改名重试即可。
            if (result.ok) setCreateOpen(false)
          }}
        />
      ) : null}
    </>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
