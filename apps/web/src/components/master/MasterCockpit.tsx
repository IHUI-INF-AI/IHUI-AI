// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * 总管驾驶舱（2026-12-09 立；2026-12-11 收敛为「无对话工作面」）。
 *
 * 对话只有一个入口：全局 AI 面板（侧边栏「AI 总管」/ 本页页头「总管对话」都是同一个出口，
 * 组件是 MasterAssistantPanel）。这一页工作面的两块：智能体库 + 动态；
 * 任务/审批/产物/运营统一放在固定于主工作区内容槽的工作区面板里（禁止做成全屏模态抽屉）。
 *
 * 2026-12-15 停靠协同：1280–1535 的屏上，停靠对话约 480px，库 + 动态两栏同时铺会被压成夹心。
 * 这一档不再把已开的对话强制打成浮窗（那会盖住主区），而是收成「对话 + 库/动态二选一」：
 * 页头两个 pane 按钮在这一档变成真正的页签，右栏拖拽手柄隐藏；≥1536 仍是库 + 动态两栏。
 * 对话始终只有 MasterAssistantPanel 这一个宿主、同一个 masterSessionId，不新造第二套会话。
 */

import * as React from 'react'
import dynamic from 'next/dynamic'
import { useTranslations } from 'next-intl'
import { usePathname, useRouter } from 'next/navigation'

import type { WebMasterTaskStatusGroup as MasterTaskStatusGroup } from './WebMasterTasksPanel'
import type { ConsoleView } from './MasterRegistryConsole'
import { isMasterOpsView, type MasterOpsView } from './registry-console-shared'
import { MasterCockpitHeader, type CockpitPane } from './master-cockpit-header'
import { MasterFirstRunGuide } from './MasterFirstRunGuide'
import { MasterPaneHandle } from './master-pane-handle'
import { usePaneResize } from './use-pane-resize'
import { useAiPanelStore } from '@/stores/ai-panel'
import { useMasterPendingCount } from '@/hooks/use-master-pending-count'
import { getPanelBucket, readViewportWidth } from '@/lib/ai-panel-bucket'
import { useMasterPersona } from '@/hooks/use-master-persona'
import { openLoginDialogOnce } from '@/lib/login-dialog-trigger'
import { cn } from '@/lib/utils'

/** 运营工作区 / 弹窗均为按需打开:懒加载后不打开就绝不下载对应分包,削减总管页入口包体。 */
function CockpitLoading() {
  return (
    <div className="flex min-h-[120px] flex-1 items-center justify-center" aria-hidden="true">
      <span className="h-5 w-5 animate-spin rounded-full border-2 border-muted-foreground/30 border-t-foreground" />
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

/** 进 /master 自动铺开对话面板的最小视口：停靠档起点 1280（2026-12-15 起）。 */
const AUTO_OPEN_PANEL_MIN_WIDTH = 1280

/** 库 + 动态两栏同时铺开的最小视口；低于它、对话又停靠时收成页签（2026-12-15）。 */
const COCKPIT_WIDE_MIN_WIDTH = 1536

/**
 * 固定在主工作区内的总管工作区内容（2026-12-14 立，2026-12-18 收敛为一条页签，
 * 2026-12-20 由全屏模态抽屉改为页面内固定面板）：
 * `ConsoleView` 是工作区所有视图，含 2026-12-18 并入的运营四屏（health 体检 / ledger 经营账本 /
 * expand 扩编 / monetize 变现路径）——同一层面板、同一条可横滑页签，原地互切，
 * 不再「工作区 960 一套、运营 720 一套」各开各门。
 * `schedule`（2026-12-17）是定时任务深链：不占工作区，直接弹「待办」弹层。
 */
type CockpitOverlay = ConsoleView | 'schedule'

/** 深链可带的 view：除工作区面板各页签/待办外，`project` 直接弹「项目档案」（2026-12-19 补）。 */
type MasterCockpitInitialView = CockpitOverlay | 'project'

export function MasterCockpit({
  initialView,
  initialRunId,
}: {
  initialView?: MasterCockpitInitialView
  initialRunId?: string
} = {}) {
  const router = useRouter()
  const pathname = usePathname()
  const [pane, setPane] = React.useState<CockpitPane>('agents')
  // 项目档案深链不占工作区内容槽：直接弹独立弹层（Esc / 焦点圈定由弹层自己的 useMasterOverlayTrap 管）。
  const [projectOpen, setProjectOpen] = React.useState(initialView === 'project')
  const [opsView, setOpsView] = React.useState<CockpitOverlay | null>(
    initialView && initialView !== 'project' ? initialView : null,
  )
  // 页头「运营」记住上次停留的运营页签（2026-12-18）：上次看的是账本，下次点「运营」就回账本，
  // 不再每次都从体检重新点起。只在运营四屏之间更替，普通工作区视图不覆盖它。
  const [lastOpsTab, setLastOpsTab] = React.useState<MasterOpsView>('health')
  React.useEffect(() => {
    if (opsView && opsView !== 'schedule' && isMasterOpsView(opsView)) setLastOpsTab(opsView)
  }, [opsView])
  const [personaOpen, setPersonaOpen] = React.useState(false)
  const [memoryOpen, setMemoryOpen] = React.useState(false)
  const [auditOpen, setAuditOpen] = React.useState(false)
  const { persona, save: savePersona, guest: personaGuest } = useMasterPersona()
  // 深链 ?view=schedule 直接弹「待办」，与动态栏里那颗待办按钮读同一份待确认计数。
  const t = useTranslations('masterCockpit')
  const pendingCount = useMasterPendingCount()
  // 只剩右栏可拖(2026-12-11):对话收进全局面板后,这一页是「智能体库 | 动态」两栏,
  // 右边宽度仍记在本地,大屏不必被迫接受 320 的固定比例。
  const panesRef = React.useRef<HTMLDivElement>(null)
  const { widths, beginDrag, onPointerMove, endDrag, reset, nudge } = usePaneResize(panesRef, {
    sides: ['right'],
  })

  // 对话只有一个入口:全局 AI 面板。进页先把它切成总管形态,
  // 否则这一页只剩库和动态,用户找不到地方说话。
  // 2026-12-11 补:只在 docked 档(≥1280)自动打开。手机档(<640)面板是全屏抽屉,
  // 一开就把整页盖死(实测 390px 进 /master 只看到对话,智能体库完全进不去);
  // 窄屏用户点页头「总管对话」自己叫出来,要收起也点得到。
  // 2026-12-13 补:带 view 深链进来时不开面板 —— 用户点的是「看任务 / 看审批」,
  // 一进来同时铺开工作区面板和对话面板,等于把两套东西一起塞给他。
  // 2026-12-15:停靠档起点就是 1280；这一档开面板后由下面的 compactDock 收成
  // 「对话 + 库/动态二选一」，不再把主区压成夹心，所以自动开不再等到 1536。
  React.useEffect(() => {
    if (initialView) return
    const width = readViewportWidth()
    if (getPanelBucket(width) !== 'docked') return
    if (width < AUTO_OPEN_PANEL_MIN_WIDTH) return
    const store = useAiPanelStore.getState()
    if (!store.masterMode) store.openMaster()
  }, [initialView])

  // 同一组件被不同 view 深链复用（/master?view=tasks → /master/approvals）时，
  // state 不会自己跟着 props 变；这里只在新 view 非空时同步，关掉工作区后不再拉回来。
  React.useEffect(() => {
    if (initialView === 'project') {
      setProjectOpen(true)
      return
    }
    if (initialView) setOpsView(initialView)
  }, [initialView])

  // 2026-12-15：停靠对话在 1280–1535 的屏上约 480px，库 + 动态两栏同时铺会被压成
  // 「主区 460 + 右栏 260」的夹心。原先的做法是把面板强制打成浮窗，结果一开对话就盖住
  // 智能体库，像两个产品。现在改成「对话停靠 + 库/动态二选一」：页头两个 pane 按钮
  // 在这一档变成真正的页签，右栏拖拽手柄隐藏；对话仍是全局面板那一个宿主、同一个会话。
  // 面板是在本页挂载之后才被点开的，所以订阅 open / floatMode，不能只在挂载时判一次。
  const panelOpen = useAiPanelStore((s) => s.open)
  const panelFloatMode = useAiPanelStore((s) => s.floatMode)
  const [viewportWidth, setViewportWidth] = React.useState(0)
  React.useEffect(() => {
    const update = () => setViewportWidth(readViewportWidth())
    update()
    window.addEventListener('resize', update)
    return () => window.removeEventListener('resize', update)
  }, [])
  const compactDock =
    panelOpen && !panelFloatMode && viewportWidth > 0 && viewportWidth < COCKPIT_WIDE_MIN_WIDTH

  // 关掉深链打开的浮层时顺手把地址退回驾驶舱根，免得刷新又弹回来。
  const clearViewQuery = React.useCallback(() => {
    const hasViewQuery = new URLSearchParams(window.location.search).has('view')
    if (hasViewQuery || pathname !== '/master') router.replace('/master')
  }, [pathname, router])
  const closeOps = React.useCallback(() => {
    setOpsView(null)
    clearViewQuery()
  }, [clearViewQuery])
  const closeProject = React.useCallback(() => {
    setProjectOpen(false)
    clearViewQuery()
  }, [clearViewQuery])

  // 驾驶舱的浮层（待办弹层、项目档案、记忆、沟通偏好）各自用 useMasterOverlayTrap /
  // useMasterLayerEscape 进栈：一次 Esc 只退最上面这层，不再穿到底层 AI 面板把整个侧栏一起关掉。
  // 固定工作区面板不是浮层，只用 useMasterLayerEscape 保证 Esc 只收它自己。

  const openMasterChat = React.useCallback(() => {
    useAiPanelStore.getState().openMaster()
  }, [])

  // 右栏数字卡点进来时带的「只看哪一组」：失败卡给 failed、在跑卡给 running。
  const [taskStatusGroup, setTaskStatusGroup] = React.useState<MasterTaskStatusGroup | null>(null)
  // 右栏「最近运行」或深链 ?run=… 点某一条时带的 runId：进任务页直接打开这一条，不用再找一遍。
  const [taskRunId, setTaskRunId] = React.useState<string | null>(initialRunId ?? null)
  React.useEffect(() => {
    if (initialRunId) setTaskRunId(initialRunId)
  }, [initialRunId])

  // 总管工作区是固定主工作区里的页面内容，不是盖住侧栏与顶部页签的全屏模态抽屉。
  // 打开任务/协作/运营四屏时整页显示工作区，关闭（X 或 Esc）回驾驶舱本体。
  // 宿主 wrapper 只负责吃满内容槽剩余高度，禁止加 fixed/inset/遮罩或独立堆叠上下文。
  if (opsView && opsView !== 'schedule') {
    return (
      <div
        data-master-workspace-host="true"
        className="flex h-full min-h-0 w-full flex-1 flex-col overflow-hidden bg-master-surface text-master-ink"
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
    <div className="relative flex h-full min-h-[640px] flex-col overflow-hidden bg-master-soft-2 text-master-ink">
      {/* 2026-12-16：原页底两团 blur-3xl 装饰光斑移除 —— 驾驶舱只留纯色画布。
          2026-12-18 李总定档：页底回归纯白（亮）/ 纯黑（暗），由 master-soft-2 令牌承载，
          视觉重心交给白/黑页头与卡片描边，不再有墨色顶栏与暖米底色。 */}

      <MasterCockpitHeader
        pane={pane}
        onPaneChange={setPane}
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
      />

      <MasterFirstRunGuide guest={personaGuest} />

      {/* 2026-12-19：常驻「问总管」入口。对话仍在右侧全局面板，但这一页任何时候都能直接开口：
          回车即把这句话放进总管发送队列并打开面板，不用先找顶栏按钮再切面板。 */}
      <MasterQuickAsk guest={personaGuest} />

      {/* 待确认条数变化用读屏播报（视觉上不占位）；数字仍由状态条与动态栏负责展示。 */}
      <p className="sr-only" role="status" aria-live="polite">
        {(pendingCount ?? 0) > 0 ? t('pendingConfirmAnnounce', { count: pendingCount ?? 0 }) : ''}
      </p>

      <div
        ref={panesRef}
        data-master-panes=""
        data-compact={compactDock ? 'true' : 'false'}
        data-pane={pane}
        className="flex min-h-0 flex-1 gap-3 p-3"
        style={
          {
            '--pane-right': `${widths.right}px`,
          } as React.CSSProperties
        }
      >
        <section
          className={cn(
            // 实底面板：不透明、无背景模糊，与页底纯色画布分两层。
            // 描边与右栏（动态栏）同一档 line-divider：同级容器用同档线。
            'flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden rounded-xl border border-line-divider bg-master-surface shadow-elevation-sm',
            pane !== 'agents' && (compactDock ? 'hidden' : 'max-lg:hidden'),
          )}
          aria-label={t('libraryAria')}
        >
          <MasterCreatedAgentsPanel className="rounded-xl" />
        </section>

        {compactDock ? null : (
          <MasterPaneHandle
            side="right"
            value={widths.right}
            onPointerDown={beginDrag('right')}
            onPointerMove={onPointerMove}
            onPointerUp={endDrag}
            onReset={reset}
            onNudge={nudge}
          />
        )}

        <aside
          className={cn(
            'w-full shrink-0',
            compactDock ? 'lg:w-auto lg:flex-1' : 'lg:w-[var(--pane-right)]',
            pane !== 'pulse' && (compactDock ? 'hidden' : 'max-lg:hidden'),
          )}
        >
          <MasterPulseRail
            onOpen={(view, opts) => {
              // 待确认统一走 /master/approvals 的三端同一份屏（带逐字输入名称闸）。
              // 舱内再开一份只点确认的旧列表，等于同一件事两个安全口径 —— 那才是真风险。
              if (view === 'approvals') {
                router.push('/master/approvals')
                return
              }
              setTaskStatusGroup(opts?.statusGroup ?? null)
              setTaskRunId(opts?.runId ?? null)
              setOpsView(view)
            }}
            onOpenHealth={() => setOpsView('health')}
            onOpenLedger={() => setOpsView('ledger')}
            onOpenExpand={() => setOpsView('expand')}
            onOpenMonetize={() => setOpsView('monetize')}
          />
        </aside>
      </div>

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