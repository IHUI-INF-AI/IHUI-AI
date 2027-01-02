// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 总管工作台（注册台）外壳（2026-12-10 O76 收口）：
 * 取数在 registry-console-data.ts，四个视图块在 registry-console-views.tsx，
 * 审批/删除弹窗在 registry-console-shared.tsx；本文件只负责拼装与页签切换，行为不变。
 */
'use client'

import * as React from 'react'
import { useTranslations } from 'next-intl'

import { MasterCreatedAgentsPanel } from './MasterCreatedAgentsPanel'
import { MasterConversationArtifactsPanel } from './MasterConversationArtifactsPanel'
import { MasterExpandBoard } from './MasterExpandBoard'
import { MasterHealthBoard } from './MasterHealthBoard'
import { MasterLedgerBoard } from './MasterLedgerBoard'
import { MasterMonetizeBoard } from './MasterMonetizeBoard'
import { SharedMasterTasksView, type MasterTaskStatusGroup } from './SharedMasterTasksView'
import { MasterTeamsPanel } from './MasterTeamsPanel'
import { MasterToolPackPanel } from './MasterToolPackPanel'
import { useRegistryConsole } from './registry-console-data'
import { ApprovalConfirmDialog, type ConsoleView } from './registry-console-shared'
import { RegistryApprovalList } from './registry-approval-list'
import { useAiPanelStore } from '@/stores/ai-panel'
import {
  RegistryConsoleHeader,
  RegistryConsoleSidebar,
  RegistryConsoleTabs,
} from './registry-console-chrome'
import { RegistryDefinitionDrawer } from './registry-definition-drawer'
import { RegistryDefinitionList } from './registry-definition-list'
import { MasterButton } from '@/components/master/master-button'
import { MasterInlineNotice } from './master-inline-notice'

export type { ConsoleView }

export function MasterRegistryConsole({
  initialView = 'registry',
  initialTaskStatusGroup = null,
  initialRunId = null,
  embedded = false,
  keepPanelOpen = false,
  onCloseWorkspace,
  onViewChange,
}: {
  initialView?: ConsoleView
  /** 打开「我的任务」时先只看某一组（右栏「失败/在跑」卡进来时传）。 */
  initialTaskStatusGroup?: MasterTaskStatusGroup | null
  /** 打开「我的任务」时直接打开某一条（右栏「最近运行」点进来时传）。 */
  initialRunId?: string | null
  /**
   * 2026-11-28 用户定档:总管不再单独做页。
   * embedded = true 时本组件只作为"右侧工作展示区"里的一块面板:
   * 不画顶部菜单栏、不画左栏导航,只保留当前对话产物 / 我的智能体 / 我的任务 / 待你确认 / 协作团队。
   * 对话在 AI 面板里(`MasterAssistantPanel`),不在工作区。
   */
  embedded?: boolean
  /**
   * 固定在总管工作区面板里嵌显时置 true：不画自己的"关闭"入口，关闭只由工作区标题栏的 X 负责，
   * 避免两个关闭按钮同时出现（2026-12-08 恢复被并发合并覆盖的关闭契约）。
   */
  keepPanelOpen?: boolean
  /** 非内嵌形态下"关闭工作区"的出口；keepPanelOpen 时不会被调用。 */
  onCloseWorkspace?: () => void
  /** 当前页签变化（含运营四屏与工作区视图互切）：宿主拿它记住上次停留的运营页签。 */
  onViewChange?: (view: ConsoleView) => void
} = {}) {
  const t = useTranslations('registryConsole')
  const ctx = useRegistryConsole({ initialView, embedded })
  // 2026-12-18：运营四屏并入同一工作区面板后，宿主换 initialView（深链/页头入口）时
  // 组件不会卸载重挂，得把 prop 同步进内部 view，否则点了入口还是停在旧页签。
  React.useEffect(() => {
    ctx.setView(initialView)
  }, [initialView, ctx.setView])
  React.useEffect(() => {
    onViewChange?.(ctx.view)
  }, [ctx.view, onViewChange])
  const dismissWorkspace = React.useCallback(() => {
    if (onCloseWorkspace) onCloseWorkspace()
    else ctx.setView('artifacts')
  }, [onCloseWorkspace, ctx.setView])
  // 从数字卡进来时带一个状态组；用户点「看全部」就清掉。工作区重新进入时按新入参重置。
  const [taskStatusGroup, setTaskStatusGroup] = React.useState<MasterTaskStatusGroup | null>(
    initialTaskStatusGroup ?? null,
  )
  // 右栏「最近运行」带进来的那一条：进任务页直接打开它（打开后由共享屏自己管详情）。
  const [taskRunId, setTaskRunId] = React.useState<string | null>(initialRunId ?? null)
  React.useEffect(() => {
    setTaskStatusGroup(initialTaskStatusGroup ?? null)
    setTaskRunId(initialRunId ?? null)
  }, [initialTaskStatusGroup, initialRunId])
  // 2026-12-19：顶栏「菜单」与「搜索」原本点了没反应/只切页不打开搜索面板。
  // 侧栏可收起给正文让出宽度；搜索按钮切到智能体库后直接打开唯一搜索面板。
  const [sidebarOpen, setSidebarOpen] = React.useState(true)
  const [searchOpen, setSearchOpen] = React.useState(false)
  React.useEffect(() => {
    if (ctx.view !== 'registry') setSearchOpen(false)
  }, [ctx.view])
  const setView = ctx.setView
  const openRegistrySearch = React.useCallback(() => {
    setView('registry')
    setSearchOpen(true)
  }, [setView])
  return (
    <div
      className={`relative flex h-full min-h-0 w-full flex-1 flex-col overflow-hidden text-master-ink ${
        embedded ? 'bg-transparent' : 'bg-master-soft-4'
      }`}
    >
      {!embedded && (
        <RegistryConsoleHeader
          ctx={ctx}
          sidebarOpen={sidebarOpen}
          onToggleSidebar={() => setSidebarOpen((open) => !open)}
          onSearch={openRegistrySearch}
        />
      )}

      <div className={`flex min-h-0 flex-1 overflow-hidden ${embedded ? '' : 'pt-6'}`}>
        {!embedded && sidebarOpen && <RegistryConsoleSidebar ctx={ctx} />}

        <main className={`min-w-0 flex-1 ${embedded ? '' : 'pb-3 pr-3'}`}>
          <div
            className={`flex h-full min-h-0 flex-col overflow-hidden bg-master-surface ${
              embedded
                ? 'rounded-none'
                : 'rounded-xl border border-line-divider shadow-elevation-sm'
            }`}
          >
            {embedded && (
              <RegistryConsoleTabs
                ctx={ctx}
                keepPanelOpen={keepPanelOpen}
                onCloseWorkspace={onCloseWorkspace}
              />
            )}

            {ctx.view === 'artifacts' && (
              <MasterConversationArtifactsPanel masterName={ctx.masterName} />
            )}

            {/* 运营四屏（2026-12-18 并入同一工作区面板）：取数各走各的 hook，关闭出口与工作区共用。 */}
            {ctx.view === 'health' && <MasterHealthBoard onClose={dismissWorkspace} />}

            {ctx.view === 'ledger' && (
              <MasterLedgerBoard
                onClose={dismissWorkspace}
                onOpenExpand={() => ctx.setView('expand')}
                onOpenMonetize={() => ctx.setView('monetize')}
              />
            )}

            {ctx.view === 'expand' && <MasterExpandBoard onClose={dismissWorkspace} />}

            {ctx.view === 'monetize' && <MasterMonetizeBoard onClose={dismissWorkspace} />}

            {ctx.view === 'collab' && <MasterTeamsPanel onAfterHandoff={dismissWorkspace} />}

            {ctx.view === 'tools' && <MasterToolPackPanel onClose={dismissWorkspace} />}

            {ctx.view === 'chat' && (
              // 2026-12-11 用户定档「必须全局使用全局唯一的 AI 面板」:
              // 这里原本是第三个对话框(前两个是 /master 页左栏与全局面板),现在收敛成引导卡。
              <div className="flex flex-1 flex-col items-center justify-center gap-3 px-6 text-center">
                <p className="max-w-sm text-size-body-sm text-master-ink-muted">
                  {t('chatHint')}
                </p>
                <MasterButton
                  tone="inkSolid"
                  size="label"
                  onClick={() => useAiPanelStore.getState().openMaster()}
                  className="h-8"
                >
                  {t('openMasterChat')}
                </MasterButton>
              </div>
            )}

            {ctx.view === 'tasks' && (
              <SharedMasterTasksView
                masterName={ctx.masterName}
                statusGroup={taskStatusGroup}
                initialRunId={taskRunId}
                onClearStatusGroup={() => setTaskStatusGroup(null)}
                onSelectStatusGroup={setTaskStatusGroup}
              />
            )}

            {ctx.view === 'registry' && embedded && <MasterCreatedAgentsPanel />}

            {ctx.view === 'registry' && !embedded && (
              <RegistryDefinitionList
                ctx={ctx}
                searchOpen={searchOpen}
                onSearchOpenChange={setSearchOpen}
              />
            )}

            {ctx.view === 'approvals' && <RegistryApprovalList ctx={ctx} />}
          </div>
        </main>
      </div>

      {ctx.view === 'registry' && ctx.selected && <RegistryDefinitionDrawer ctx={ctx} />}

      <ApprovalConfirmDialog
        open={ctx.view === 'approvals' && Boolean(ctx.approval)}
        name={ctx.approval ? ctx.approvalName(ctx.approval) : ''}
        approval={ctx.approval}
        deciding={ctx.deciding}
        onCancel={() => ctx.setApproval(null)}
        onConfirm={() => void ctx.decide(true)}
        onReject={() => void ctx.decide(false)}
      />

      {(ctx.error || ctx.notice) && (
        <div className="pointer-events-none absolute bottom-5 left-1/2 z-popover flex w-full max-w-xl -translate-x-1/2 flex-col gap-1 px-4">
          {ctx.error && (
            <MasterInlineNotice
              tone="error"
              className="justify-center text-center shadow-elevation-lg"
            >
              {ctx.error}
            </MasterInlineNotice>
          )}
          {ctx.notice && (
            <MasterInlineNotice
              tone="success"
              className="justify-center text-center shadow-elevation-lg"
            >
              {ctx.notice}
            </MasterInlineNotice>
          )}
        </div>
      )}
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠