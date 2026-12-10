// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 「AI 总管」共享屏的浮层区（2026-12-10 O76 第三十二刀），从 MasterScreen 原样抽出：
 * 「⋯」菜单、历史对话、我的智能体、两条删除确认、编辑提示词抽屉、新建智能体抽屉。
 *
 * 一律画在屏的最上层，开关状态来自 use-master-screen-ui，数据来自宿主注入的 props。
 */
import { MasterAgentEditorSheet } from './MasterAgentEditorSheet'
import { MasterAgentCreateSheet } from './MasterAgentCreateSheet'
import { MasterAgentsSheet } from './master-screen-agents-sheet'
import { MasterHistorySheet } from './master-screen-history-sheet'
import { MasterMoreSheet } from './master-screen-more-sheet'
import { MasterAgentDeleteConfirm } from './master-screen-confirm'
import type { SharedMasterScreenProps } from './master-screen-types'
import type { MasterScreenUi } from './use-master-screen-ui'
import type { createMasterStyles } from './master-styles'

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
  tk: ReturnType<typeof import('../../theme/tokens').getTokens>
  mode: 'light' | 'dark'
}) {
  const {
    sessions,
    sessionsLoading = false,
    currentSessionId = null,
    onOpenSession,
    onDeleteSession,
    emptySessionsLabel = '还没有可翻的对话。聊过一轮之后,这里会按时间排好。',
    historyLabel = '历史',
    agents,
    agentsLoading = false,
    agentDeleteBusyId = null,
    agentDeleteError = '',
    onRefreshAgents,
    onDeleteAgent,
    agentDraftLoader,
    agentDraftSaver,
    onOpenAgent,
    onDeleteDefinition,
    definitionDeleteBusyId = null,
    definitionDeleteError = '',
    onCreateAgent,
    agentCreating = false,
    agentCreateError = '',
    createAgentLabel = '新建',
    agentsLabel = '智能体',
    onOpenTasks,
    tasksLabel = '任务',
    onOpenApprovals,
    approvalsLabel = '待确认',
    approvalsCount = 0,
  } = screen
  const {
    moreOpen,
    setMoreOpen,
    historyOpen,
    setHistoryOpen,
    agentsOpen,
    setAgentsOpen,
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
        historyLabel={historyLabel}
        onOpenAgents={onRefreshAgents ? toggleAgents : undefined}
        onOpenTasks={onOpenTasks}
        onOpenApprovals={onOpenApprovals}
        onOpenHistory={onRefreshAgents || onOpenSession ? toggleHistory : undefined}
      />

      <MasterHistorySheet
        open={historyOpen}
        onClose={() => setHistoryOpen(false)}
        styles={styles as never}
        tk={tk}
        sessions={sessions}
        sessionsLoading={sessionsLoading}
        currentSessionId={currentSessionId}
        emptySessionsLabel={emptySessionsLabel}
        onOpenSession={onOpenSession}
        onDeleteSession={onDeleteSession}
      />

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
        canEditDefinition={canEditDefinition}
        agentDeleteBusyId={agentDeleteBusyId}
        definitionDeleteBusyId={definitionDeleteBusyId}
        createAgentLabel={createAgentLabel}
        onCreate={onCreateAgent ? () => setCreateOpen(true) : undefined}
        onOpenAgent={onOpenAgent}
        onDeleteAgent={onDeleteAgent}
        onDeleteDefinition={onDeleteDefinition}
        onEditDefinition={setEditingDefinitionId}
        onConfirmWorkspace={setAgentConfirmId}
        onConfirmDefinition={setDefinitionConfirmId}
      />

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
