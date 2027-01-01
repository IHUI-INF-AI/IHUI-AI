// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * 总管驾驶舱的状态与副作用（2026-12-27 从 MasterCockpit.tsx 拆出，行为零变化）。
 *
 * 这里只放「状态 / 深链同步 / 水合自动开面板 / 右栏拖拽 / 视图切换」；
 * 视图结构仍留在 MasterCockpit.tsx，拆分只为让主组件回到可读行数，不新增第二套入口或状态源。
 */
import * as React from 'react'
import { usePathname, useRouter } from 'next/navigation'

import type { WebMasterTaskStatusGroup as MasterTaskStatusGroup } from './WebMasterTasksPanel'
import type { ConsoleView } from './MasterRegistryConsole'
import { isMasterOpsView, type MasterOpsView } from './registry-console-shared'
import type { CockpitPane } from './master-cockpit-header'
import { usePaneResize } from './use-pane-resize'
import { useAiPanelStore } from '@/stores/ai-panel'
import { useMasterPendingCount } from '@/hooks/use-master-pending-count'
import { getPanelBucket, readViewportWidth } from '@/lib/ai-panel-bucket'
import { useMasterPersona } from '@/hooks/use-master-persona'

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
export type MasterCockpitInitialView = CockpitOverlay | 'project'

export function useMasterCockpitState({
  initialView,
  initialRunId,
}: {
  initialView?: MasterCockpitInitialView
  initialRunId?: string
} = {}) {
  const router = useRouter()
  const pathname = usePathname()
  const [pane, setPane] = React.useState<CockpitPane>('agents')
  // 2027-01-01 Y1-Q1-02：驾驶舱首屏默认只留「今日待拍板 / 一句话派活 / 三条开口示例」三块；
  // 智能体库 + 动态两栏降为二级页签，点页签或首页二级入口才展开，再点「总览」回来。
  const [homeActive, setHomeActive] = React.useState(true)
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

  return {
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
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
