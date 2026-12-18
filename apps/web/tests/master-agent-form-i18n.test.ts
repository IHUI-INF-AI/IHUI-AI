// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

import { describe, expect, it } from 'vitest'

/**
 * 总管智能体表单 · 文案本地化守卫（2026-12-18 起）。
 *
 * 背景：这块表单原先整屏硬编码中文，英文/日文/韩文用户进「新建智能体」「编辑智能体」
 * 看到的是中文标签与提示。已全部改走 `masterAgentForm` 命名空间（五语言在册），
 * 这里钉死两件事：
 *   ① 名单内的文件不得再出现中文 UI 文案（注释不算，剔除后再判）；
 *   ② 名单只许加不许减 —— 收敛一个文件就往里补一条，防止回潮。
 *
 * 扩大射程的方式：把新做完的文件加进 `LOCALIZED_FILES`，不要放宽判据。
 */
const HERE = dirname(fileURLToPath(import.meta.url))
const WEB_ROOT = join(HERE, '..')

const LOCALIZED_FILES = [
  'src/components/master/master-form-fields.tsx',
  'src/components/master/master-agent-editor-edit-form.tsx',
  'src/components/master/MasterAgentCreateForm.tsx',
  'src/components/master/agent-create-seed-panel.tsx',
  'src/components/master/registry-definition-list.tsx',
  'src/components/master/created-agents-header.tsx',
  'src/components/master/created-agents-empty-starters.tsx',
  'src/components/master/created-agents-unified.tsx',
  'src/components/master/created-agents-unified-row.tsx',
  'src/components/master/master-health-text.ts',
  'src/components/master/MasterCockpit.tsx',
  'src/components/master/MasterAgentBriefDrawer.tsx',
  'src/components/master/MasterHealthBoard.tsx',
  'src/components/master/MasterChatPanel.tsx',
  'src/components/master/MasterScheduleComposer.tsx',
  'src/components/master/MasterLedgerBoard.tsx',
  'src/components/master/MasterPersonaSettings.tsx',
  'src/components/master/use-master-schedule.ts',
  'src/components/master/master-role-edit-dialog.tsx',
  'src/components/master/created-agents-actions.ts',
  'src/components/master/created-agents-dialogs.tsx',
  'src/components/master/MasterAgentChatDrawer.tsx',
  'src/components/master/MasterMonetizeMetricsStep.tsx',
  'src/components/master/master-chat-fallback.ts',
  'src/components/master/master-chat-stream-reader.ts',
  'src/components/chat/realtime-voice-dialog.tsx',
  'src/components/chat/chat-flow-canvas.tsx',
  'src/components/ai/spec-panel/useSpecHandlers.ts',
  'src/components/ai/spec-panel/components.tsx',
  'src/components/chat/message-list/master-definition-link.tsx',
  'src/components/chat/message-list/master-agent-links.tsx',
  'src/components/chat/compaction-status-bar.tsx',
  'src/components/ai/progress-sections/timeline-event.tsx',
  'src/components/ai/progress-sections/failed-agent-summary.ts',
  'src/hooks/use-chat/compaction-boundary.ts',
  'src/components/chat/compaction-boundary-review.tsx',
  'src/components/chat/voice-input.tsx',
  'src/components/chat/voice-note.tsx',
  'src/components/chat/voice-record.tsx',
  'src/components/chat/full-access-confirm-bridge.tsx',
  'src/components/chat/message-list/FallbackBanner.tsx',
  'src/components/docs/document-annotations-panel.tsx',
  'src/components/media/office-preview.tsx',
  'src/components/media/pptx-visual.tsx',
  'src/components/work-panel/web-work-panel.tsx',
  'src/components/canvas/infinite-canvas-workbench.tsx',
  'src/components/canvas/canvas-toolbar.tsx',
  'src/components/plan/PlanForm.tsx',
  'app/(main)/plan/new/page.tsx',
  'src/components/memory/MemoryForm.tsx',
  'app/(main)/memory/new/page.tsx',
  'src/components/publish/SchedulerBanner.tsx',
  'src/components/media/PDFViewer.tsx',
  'src/components/chat/budget-stop-notice.tsx',
  'src/components/ai/progress-sections/sub-agent-task-tree.tsx',
  'src/components/ai/agent-task-subagent-batch.tsx',
  'src/components/ai/progress-sections/message-context-menu.tsx',
  'src/components/ai/progress-sections/batch-header.tsx',
  'src/components/ai/spec-panel/SpecTasksTab.tsx',
  'src/components/ai/spec-panel/SpecReviewTab.tsx',
  'src/components/ai/spec-panel/SpecPipelineTab.tsx',
  'src/components/ai/spec-panel/SpecImpactTab.tsx',
  'src/components/ai/spec-panel/SpecGenerateTab.tsx',
  'src/components/ai/spec-panel/SpecEnhanceTab.tsx',
  'src/components/ai/spec-panel/SpecCodegenTab.tsx',
  'src/components/ai/spec-panel/SpecBranchesTab.tsx',
  'src/components/master/master-inline-notice.tsx',
  'src/components/master/master-run-label-keys.ts',
  'src/components/master/master-error-text.ts',
  'src/components/master/MasterDispatchPlanCard.tsx',
  'src/components/master/use-listing-metrics.ts',
  'src/components/master/created-agents-source.ts',
  'src/components/master/created-agents-unified-label.ts',
  'src/components/master/MasterVoiceButton.tsx',
  'src/components/master/MasterConsoleNav.tsx',
  'src/components/master/agent-avatar.tsx',
  'src/components/master/master-nudge-card.tsx',
  'src/components/master/master-pane-handle.tsx',
  'src/components/master/agent-chat-manage-menu.tsx',
  'src/components/master/shared-master-tasks-texts.ts',
  'src/components/master/shared-master-tasks-store.ts',
  'src/components/master/shared-master-tasks-clear-dialog.tsx',
  'src/components/master/shared-master-tasks-feed.ts',
  'src/components/master/SharedMasterTasksView.tsx',
  'src/components/master/agent-create-model.ts',
  'src/components/master/agent-chat-model.ts',
  'src/components/master/use-master-chat-send.ts',
  'src/components/master/web-master-composer.tsx',
  'src/components/master/MasterSessionTasks.tsx',
  'src/components/master/session-tasks-feed.ts',
  'src/components/master/shared-master-tasks-run-detail.tsx',
  'src/components/master/master-review-failure-button.tsx',
  'src/components/master/MasterNudge.tsx',
  'src/components/master/master-context-capsule.tsx',
  'src/components/master/master-tier-picker.tsx',
  'src/components/master/master-chat-welcome.tsx',
  'src/components/master/MasterCreatedAgentsPanel.tsx',
  'src/components/master/created-agents-card-meta.tsx',
  'src/components/master/created-agents-card.tsx',
  'src/components/master/created-agents-unified-meta.ts',
  'app/m/master/page.tsx',
  'src/components/master/MasterAssistantPanel.tsx',
  'src/components/master/master-quick-links.ts',
  'src/components/master/MasterIdentityHeader.tsx',
  'src/components/master/MasterStatusBar.tsx',
  'src/components/master/MasterTodayBoard.tsx',
  'src/components/master/master-cockpit-dialogs.tsx',
  'src/components/master/master-cockpit-header.tsx',
  'src/components/master/MasterOrgChart.tsx',
  'src/components/master/master-run-control.ts',
  'src/components/master/MasterRunControlPanel.tsx',
  'src/components/master/use-master-pulse-rail.ts',
  'src/components/master/MasterPulseRail.tsx',
  'src/components/master/MasterPulseTiles.tsx',
  'src/components/master/MasterPulseRecentRuns.tsx',
  'src/components/master/MasterPulseActiveRuns.tsx',
  'src/components/master/MasterPulseHeader.tsx',
  'src/components/master/MasterExpandBoard.tsx',
  'src/components/master/expand-board-footer.tsx',
  'src/components/master/expand-board-kit-card.tsx',
  'src/components/master/expand-board-goal-team.tsx',
  'src/components/master/expand-board-state.ts',
  'src/components/master/use-master-monetize.ts',
  'src/components/master/MasterMonetizeLandingStep.tsx',
  'src/components/master/MasterMonetizeDraftStep.tsx',
  'src/components/master/MasterMonetizeDraftCard.tsx',
  'src/components/master/MasterMonetizeBoard.tsx',
  'src/components/master/MasterMonetizeArtifactStep.tsx',
  'src/components/master/master-dispatch-composer.tsx',
  'src/components/master/MasterDispatchTimeline.tsx',
  'src/components/master/dispatch-inspector-meta.ts',
  'src/components/master/dispatch-inspector-detail.tsx',
  'src/components/master/MasterDispatchInspector.tsx',
  'src/components/master/use-master-report-inbox.ts',
  'src/components/master/use-master-report-clipboard.ts',
  'src/components/master/use-master-report-batch.ts',
  'src/components/master/use-master-report-item-actions.ts',
  'src/components/master/MasterReportNotices.tsx',
  'src/components/master/MasterReportToolbar.tsx',
  'src/components/master/MasterReportItemRow.tsx',
  'src/components/master/MasterReportGroups.tsx',
  'src/components/master/MasterReportInbox.tsx',
  'src/components/master/master-agent-editor-model.ts',
  'src/components/master/master-agent-editor-rollback-dialog.tsx',
  'src/components/master/master-agent-editor-versions.tsx',
  'src/components/master/master-agent-editor-actions.ts',
  'src/components/master/MasterAgentEditor.tsx',
  'src/components/master/registry-definition-drawer.tsx',
  'src/components/master/registry-console-source.ts',
  'src/components/master/registry-console-meta.ts',
  'src/components/master/registry-console-effects.ts',
  'src/components/master/registry-console-data.ts',
  'src/components/master/registry-console-create-actions.ts',
  'src/components/master/registry-console-chrome.tsx',
  'src/components/master/registry-console-actions.ts',
  'src/components/master/registry-approval-list.tsx',
  'src/components/master/registry-approval-confirm.tsx',
  'src/components/master/MasterRegistryConsole.tsx',
  'src/components/master/conversation-artifacts-feed.ts',
  'src/components/master/conversation-artifacts-meta.ts',
  'src/components/master/conversation-artifacts-card.tsx',
  'src/components/master/MasterConversationArtifactsPanel.tsx',
  'src/components/master/master-memory-confirm-dialog.tsx',
  'src/components/master/MasterMemoryNotice.tsx',
  'src/components/master/use-master-memory.ts',
  'src/components/master/master-memory-item-row.tsx',
  'src/components/master/master-memory-dialogs.tsx',
  'src/components/master/master-memory-model.ts',
  'src/components/master/MasterMemoryPanel.tsx',
  'src/components/master/created-agents-delete-dialogs.tsx',
  'src/components/master/created-agents-delete-actions.ts',
  'src/components/master/master-schedule-model.ts',
  'src/components/master/MasterScheduleItemRow.tsx',
  'src/components/master/MasterScheduleDialog.tsx',
  'src/components/master/master-session-list.tsx',
  'src/components/master/master-session-bar.tsx',
  'src/hooks/use-apply-diff.ts',
  'src/hooks/use-saas-tenant-mutations.ts',
  'src/components/sidebar/SidebarUserRow.tsx',
  'src/components/common/CurrencySwitcher.tsx',
  'src/lib/display-currency.ts',
  'src/hooks/use-hooks.ts',
  'src/components/capability-app/app-renderer.tsx',
  'src/components/company/capability-card.tsx',
  'src/components/company/capability-library.tsx',
  'src/components/company/company-overview.tsx',
  'src/components/company/department-detail.tsx',
  'src/components/remote/RemoteChannelBar.tsx',
  'src/components/remote/RemoteCommandsPanel.tsx',
  'src/components/remote/RemoteConsole.tsx',
  'src/components/remote/RemoteEmptyState.tsx',
  'src/components/remote/RemoteHostForm.tsx',
  'src/components/remote/RemoteTuneupPanel.tsx',
  'src/components/remote/auto-host-standby.tsx',
  'src/components/remote/remote-hosts.ts',
  'src/components/remote/use-remote-access.ts',
  'src/components/layout/FamilyNavBar.tsx',
  'src/components/layout/admin-workspace-tabs.tsx',
  'src/components/spec/SpecGenerateForm.tsx',
  'src/components/publish/BrowserAuthHelper.tsx',
  'src/gen-app/data-manager.tsx',
  'src/components/publish/AnalyticsDashboard.tsx',
  'src/components/admin/relay-auth-session-create-dialog.tsx',
  'src/components/spec/SpecDiffView.tsx',
  'src/components/registry/RegistryItemCard.tsx',
  'src/components/subagents/SwarmTopologyView.tsx',
  'app/(main)/subagents/topology/page.tsx',
  'src/gen-app/result-card.tsx',
  'src/gen-ui/renderer/GenericCrudPage.tsx',
  'src/gen-app/custom-sandbox.tsx',
  'src/components/publish/CredentialGuide.tsx',
  'src/components/memory/MemoryTypeFilter.tsx',
  'src/lib/asset-summary.ts',
  'app/(main)/assets/page.tsx',
  'app/(main)/remote/components/remote-header-bar.tsx',
  'app/(main)/remote/components/remote-floating-panel.tsx',
  'app/(main)/remote/components/remote-session-panel.tsx',
  'app/(main)/skills/market/purchases/page.tsx',
  'app/(main)/agent-plan/progress/page.tsx',
  'app/(main)/subagents/detail/SubagentDetailClient.tsx',
  'app/(main)/app-square/page.tsx',
  'app/(main)/developer/relay/page.tsx',
  'app/(main)/agent-workbench/components/AgentCreator.tsx',
  'app/(main)/developer/conversations/page.tsx',
  'app/(main)/settings/tenant-apps/page.tsx',
  'app/(main)/registry/page.tsx',
  'app/(main)/publish/monitor/AcceptancePanel.tsx',
  'app/(main)/subagents/page.tsx',
  'app/(main)/plan/[id]/PageClient.tsx',
  'app/(main)/finance-accounting/filing-history.tsx',
] as const

/** 去掉行注释、块注释与 JSX 注释，只留下会真正渲染出去的代码。 */
function stripComments(source: string): string {
  return source
    .replace(/\{\/\*[\s\S]*?\*\/\}/g, '')
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/^[ \t]*\/\/.*$/gm, '')
}

describe('总管智能体表单文案本地化', () => {
  for (const rel of LOCALIZED_FILES) {
    it(`${rel} 不得再硬编码中文文案`, () => {
      const source = stripComments(readFileSync(join(WEB_ROOT, rel), 'utf8'))
      const offenders = source
        .split('\n')
        .map((line, index) => ({ line: line.trim(), no: index + 1 }))
        .filter((entry) => /[\u4e00-\u9fff]/.test(entry.line))
      expect(
        offenders,
        `这些行仍是硬编码中文，请改走 masterAgentForm 词条：\n${offenders
          .map((entry) => `  ${rel}:${entry.no} ${entry.line.slice(0, 80)}`)
          .join('\n')}`,
      ).toEqual([])
    })
  }

  it('本地化名单里列出的文件都真实存在', () => {
    for (const rel of LOCALIZED_FILES) {
      expect(() => readFileSync(join(WEB_ROOT, rel), 'utf8')).not.toThrow()
    }
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
