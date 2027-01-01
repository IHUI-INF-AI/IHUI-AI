// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * 总管驾驶舱（2026-12-09 立）：对话唯一入口是全局 AI 面板，本页只承载「智能体库 + 动态」，
 * 任务/审批/产物/运营统一放页面内的固定工作区面板；停靠协同与窄屏页签细则见
 * use-master-cockpit-state.ts 与 master-cockpit-panes.tsx。
 * 2026-12-27：状态/副作用与两栏骨架已拆出，本文件只留入口、按需加载清单与弹层编排。
 */

import dynamic from 'next/dynamic'
import { useTranslations } from 'next-intl'

import { MasterCockpitHeader } from './master-cockpit-header'
import { MasterCockpitHome } from './MasterCockpitHome'
import { MasterCockpitPanes } from './master-cockpit-panes'
import { MasterFirstRunGuide } from './MasterFirstRunGuide'
import { useMasterCockpitState, type MasterCockpitInitialView } from './use-master-cockpit-state'
import { askMaster } from './master-ask'
import { buildRunFollowupText, type RunFollowupKind } from '@/stores/master-followup'
import type { MasterActivityRun } from './MasterActivityPanel'
import { openLoginDialogOnce } from '@/lib/login-dialog-trigger'

/** 运营工作区 / 弹窗均为按需打开:懒加载后不打开就绝不下载对应分包,削减总管页入口包体。 */
function CockpitLoading() {
  return (
    <div className="flex min-h-[120px] flex-1 items-center justify-center" aria-hidden="true">
      <span className="h-5 w-5 animate-spin rounded-full border-2 border-line-divider border-t-line-focus" />
    </div>
  )
}

const MasterCockpitWorkspace = dynamic(
  () => import('./master-cockpit-workspace').then((m) => m.MasterCockpitWorkspace),
  { loading: CockpitLoading },
)
const MasterScheduleDialog = dynamic(
  () => import('./MasterScheduleDialog').then((m) => m.MasterScheduleDialog),
  { loading: () => null },
)
const MasterMemoryDialog = dynamic(
  () => import('./master-cockpit-dialogs').then((m) => m.MasterMemoryDialog),
  { loading: () => null },
)
const MasterPersonaDialog = dynamic(
  () => import('./master-cockpit-dialogs').then((m) => m.MasterPersonaDialog),
  { loading: () => null },
)
const MasterProjectDialog = dynamic(
  () => import('./MasterProjectDialog').then((m) => m.MasterProjectDialog),
  { loading: () => null },
)
const MasterOperationLogDialog = dynamic(
  () => import('./MasterOperationLogDialog').then((m) => m.MasterOperationLogDialog),
  { loading: () => null },
)
const MasterCreatedAgentsPanel = dynamic(
  () => import('./MasterCreatedAgentsPanel').then((m) => m.MasterCreatedAgentsPanel),
  { loading: () => null },
)
const MasterPulseRail = dynamic(() => import('./MasterPulseRail').then((m) => m.MasterPulseRail), {
  loading: () => null,
})
const MasterQuickAsk = dynamic(() => import('./MasterQuickAsk').then((m) => m.MasterQuickAsk), {
  loading: () => null,
})

export function MasterCockpit({
  initialView,
  initialRunId,
}: {
  initialView?: MasterCockpitInitialView
  initialRunId?: string
} = {}) {
  const t = useTranslations('masterCockpit')
  const tFollowup = useTranslations()
  const {
    router,
    pane,
    setPane,
    homeActive,
    setHomeActive,
    projectOpen,
    setProjectOpen,
    opsView,
    setOpsView,
    lastOpsTab,
    personaOpen,
    setPersonaOpen,
    memoryOpen,
    setMemoryOpen,
    auditOpen,
    setAuditOpen,
    persona,
    savePersona,
    personaGuest,
    pendingCount,
    panesRef,
    widths,
    beginDrag,
    onPointerMove,
    endDrag,
    reset,
    nudge,
    compactDock,
    closeOps,
    closeProject,
    openMasterChat,
    taskStatusGroup,
    setTaskStatusGroup,
    taskRunId,
    setTaskRunId,
  } = useMasterCockpitState({ initialView, initialRunId })

  // 状态条活动流与动态栏共用同一个去向出口（Y1-Q2-03）：不新造第二套任务/审批抽屉。
  const openActivityView = (
    view: 'tasks' | 'approvals' | 'artifacts',
    opts?: { statusGroup?: 'active' | 'running' | 'failed'; runId?: string },
  ) => {
    if (view === 'approvals') {
      router.push('/master/approvals')
      return
    }
    setTaskStatusGroup(opts?.statusGroup ?? null)
    setTaskRunId(opts?.runId ?? null)
    setOpsView(view)
  }

  // 状态条活动流失败行的三选一（Y1-Q2-04）：与任务坞/移动端共用 buildRunFollowupText，
  // 走驾驶舱常驻输入条的 askMaster 单一出口，真派单仍由总管按工具链执行。
  const activityFollowup = (
    run: MasterActivityRun,
    kind: RunFollowupKind,
    revisedGoal?: string,
  ) => {
    const text = buildRunFollowupText(
      kind,
      {
        runId: run.id,
        definitionName: run.definitionDisplayName?.trim() || run.definitionName,
        goal: run.goal ?? '',
        revisedGoal,
        errorMessage: run.errorMessage,
      },
      tFollowup,
    )
    askMaster(text)
  }

  // 驾驶舱的浮层（待办弹层、项目档案、记忆、沟通偏好）各自用 useMasterOverlayTrap /
  // useMasterLayerEscape 进栈：一次 Esc 只退最上面这层，不再穿到底层 AI 面板把整个侧栏一起关掉。
  // 固定工作区面板不是浮层，只用 useMasterLayerEscape 保证 Esc 只收它自己。

  // 总管工作区是固定主工作区里的页面内容，不是盖住侧栏与顶部页签的全屏模态抽屉。
  // 打开任务/协作/运营四屏时整页显示工作区，关闭（X 或 Esc）回驾驶舱本体。
  // 宿主 wrapper 只负责吃满内容槽剩余高度，禁止加 fixed/inset/遮罩或独立堆叠上下文。
  if (opsView && opsView !== 'schedule') {
    return (
      <div
        data-master-workspace-host="true"
        className="master-scope flex h-full min-h-0 w-full flex-1 flex-col overflow-hidden bg-master-surface text-master-ink"
      >
        <MasterCockpitWorkspace
          initialView={opsView}
          taskStatusGroup={taskStatusGroup}
          taskRunId={taskRunId}
          onClose={closeOps}
          onViewChange={setOpsView}
        />
      </div>
    )
  }

  return (
    // 根节点禁止加 isolate / transform / z-index 等会创建独立堆叠上下文的类：
    // 待办、项目档案、记忆、偏好等弹层仍是 fixed + z-modal，必须直接和右侧全局面板的
    // z-sticky/按钮比层级；一旦被驾驶舱根节点圈进局部堆叠上下文，面板里的按钮就会
    // 穿透弹层浮在上面。总管工作区本身已固定在页面内容槽内，不再是全屏抽屉。
    <div className="master-scope relative flex h-full min-h-[640px] flex-col overflow-hidden bg-master-soft-2 text-master-ink">
      {/* 2026-12-16：原页底两团 blur-3xl 装饰光斑移除 —— 驾驶舱只留纯色画布。
          2026-12-18 李总定档：页底回归纯白（亮）/ 纯黑（暗），由 master-soft-2 令牌承载，
          视觉重心交给白/黑页头与卡片描边，不再有墨色顶栏与暖米底色。 */}

      <MasterCockpitHeader
        pane={pane}
        homeActive={homeActive}
        onOpenHome={() => setHomeActive(true)}
        onPaneChange={(next) => {
          setPane(next)
          setHomeActive(false)
        }}
        compactDock={compactDock}
        onOpenMemory={() => setMemoryOpen(true)}
        onOpenPersona={() => setPersonaOpen(true)}
        onOpenWorkspace={() => {
          if (personaGuest) {
            openLoginDialogOnce('/workspace')
            return
          }
          router.push('/workspace')
        }}
        onOpenOps={() => setOpsView(lastOpsTab)}
        onOpenProject={() => setProjectOpen(true)}
        onOpenAudit={() => setAuditOpen(true)}
        onOpenChat={openMasterChat}
        onOpenActivity={openActivityView}
        onFollowupRun={activityFollowup}
      />

      {/* 待确认条数变化用读屏播报（视觉上不占位）；数字仍由状态条与动态栏负责展示。 */}
      <p className="sr-only" role="status" aria-live="polite">
        {(pendingCount ?? 0) > 0 ? t('pendingConfirmAnnounce', { count: pendingCount ?? 0 }) : ''}
      </p>

      {homeActive ? (
        <MasterCockpitHome
          guest={personaGuest}
          quickAsk={<MasterQuickAsk guest={personaGuest} className="mx-0 mt-0" />}
          onOpenAgents={() => {
            setPane('agents')
            setHomeActive(false)
          }}
          onOpenPulse={() => {
            setPane('pulse')
            setHomeActive(false)
          }}
          onOpenOps={() => setOpsView(lastOpsTab)}
        />
      ) : (
        <>
          <MasterFirstRunGuide guest={personaGuest} />

          {/* 2026-12-19：常驻「问总管」入口。对话仍在右侧全局面板，但这一页任何时候都能直接开口：
              回车即把这句话放进总管发送队列并打开面板，不用先找顶栏按钮再切面板。 */}
          <MasterQuickAsk guest={personaGuest} />

          <MasterCockpitPanes
            panesRef={panesRef}
            compactDock={compactDock}
            pane={pane}
            rightWidth={widths.right}
            libraryAria={t('libraryAria')}
            handleProps={{
              onPointerDown: beginDrag('right'),
              onPointerMove,
              onPointerUp: endDrag,
              onReset: reset,
              onNudge: nudge,
            }}
            agents={<MasterCreatedAgentsPanel className="rounded-xl" />}
            pulse={
              <MasterPulseRail
                onOpen={openActivityView}
                onOpenHealth={() => setOpsView('health')}
                onOpenLedger={() => setOpsView('ledger')}
                onOpenExpand={() => setOpsView('expand')}
                onOpenMonetize={() => setOpsView('monetize')}
              />
            }
          />
        </>
      )}

      {opsView === 'schedule' ? (
        <MasterScheduleDialog
          open
          onClose={closeOps}
          pendingCount={pendingCount}
          onOpenApprovals={() => {
            closeOps()
            router.push('/master/approvals')
          }}
        />
      ) : null}

      {memoryOpen ? <MasterMemoryDialog open onClose={() => setMemoryOpen(false)} /> : null}
      {auditOpen ? (
        <MasterOperationLogDialog open onClose={() => setAuditOpen(false)} guest={personaGuest} />
      ) : null}

      {/* 2026-12-19：项目档案 / 项目切换弹层（白名单项目列表 + 只读档案 + 交给总管）。 */}
      {projectOpen ? (
        <MasterProjectDialog open onClose={closeProject} guest={personaGuest} />
      ) : null}

      {personaOpen ? (
        <MasterPersonaDialog
          open
          onClose={() => setPersonaOpen(false)}
          persona={persona}
          onSave={savePersona}
          guest={personaGuest}
        />
      ) : null}
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
