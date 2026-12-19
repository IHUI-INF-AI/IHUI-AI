// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * 总管驾驶舱（2026-12-09 立；2026-12-11 收敛为「无对话工作面」）。
 *
 * 对话只有一个入口：全局 AI 面板（侧边栏「AI 总管」/ 本页页头「总管对话」都是同一个出口，
 * 组件是 MasterAssistantPanel）。这一页只放工作面的两块：智能体库 + 动态；
 * 任务/审批/产物仍用一个抽屉承载（最多一层）。
 *
 * 2026-12-15 停靠协同：1280–1535 的屏上，停靠对话约 480px，库 + 动态两栏同时铺会被压成夹心。
 * 这一档不再把已开的对话强制打成浮窗（那会盖住主区），而是收成「对话 + 库/动态二选一」：
 * 页头两个 pane 按钮在这一档变成真正的页签，右栏拖拽手柄隐藏；≥1536 仍是库 + 动态两栏。
 * 对话始终只有 MasterAssistantPanel 这一个宿主、同一个 masterSessionId，不新造第二套会话。
 */

import * as React from 'react'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { X } from 'lucide-react'

import { MasterCreatedAgentsPanel } from './MasterCreatedAgentsPanel'
import { MasterPulseRail } from './MasterPulseRail'
import { MasterScheduleDialog } from './MasterScheduleDialog'
import type { MasterTaskStatusGroup } from '@ihui/rn-app'
import { MasterRegistryConsole, type ConsoleView } from './MasterRegistryConsole'
import { isMasterOpsView, type MasterOpsView } from './registry-console-shared'
import { MasterCockpitHeader, type CockpitPane } from './master-cockpit-header'
import { MasterFirstRunGuide } from './MasterFirstRunGuide'
import { MasterQuickAsk } from './MasterQuickAsk'
import { MasterMemoryDialog, MasterPersonaDialog } from './master-cockpit-dialogs'
import { MasterProjectDialog } from './MasterProjectDialog'
import { MasterPaneHandle } from './master-pane-handle'
import { usePaneResize } from './use-pane-resize'
import { useAiPanelStore } from '@/stores/ai-panel'
import { useMasterPendingCount } from '@/hooks/use-master-pending-count'
import { getPanelBucket, readViewportWidth } from '@/lib/ai-panel-bucket'
import { useMasterPersona } from '@/hooks/use-master-persona'
import { openLoginDialogOnce } from '@/lib/login-dialog-trigger'
import { cn } from '@/lib/utils'
import { useMasterLayerEscape } from './use-master-layer-escape'
import { TapTarget } from '@ihui/ui-react'

/** 进 /master 自动铺开对话面板的最小视口：停靠档起点 1280（2026-12-15 起）。 */
const AUTO_OPEN_PANEL_MIN_WIDTH = 1280

/** 库 + 动态两栏同时铺开的最小视口；低于它、对话又停靠时收成页签（2026-12-15）。 */
const COCKPIT_WIDE_MIN_WIDTH = 1536

/**
 * 舱内工作区抽屉的内容（2026-12-14 立，2026-12-18 收敛为一条页签）：
 * `ConsoleView` 是工作区所有视图，含 2026-12-18 并入的运营四屏（health 体检 / ledger 经营账本 /
 * expand 扩编 / monetize 变现路径）——同一层 960px 抽屉、同一条可横滑页签，原地互切，
 * 不再「工作区 960 一套、运营 720 一套」各开各门。
 * `schedule`（2026-12-17）是定时任务深链：不占抽屉，直接弹「待办」弹层。
 */
type CockpitOverlay = ConsoleView | 'schedule'

/** 深链可带的 view：除抽屉/待办外，`project` 直接弹「项目档案」（2026-12-19 补）。 */
export type MasterCockpitInitialView = CockpitOverlay | 'project'

/** 工作区抽屉在浮层层栈里的身份（Esc 互斥用）。 */
const OPS_OVERLAY_ID = 'master-cockpit-ops'
/** 页头「偏好 / 记忆」两颗弹层同占一格：它们互斥，一次只开一个。 */
const PERSONA_OVERLAY_ID = 'master-cockpit-persona'

export function MasterCockpit({
  initialView,
}: {
  initialView?: MasterCockpitInitialView
} = {}) {
  const router = useRouter()
  const pathname = usePathname()
  const [pane, setPane] = React.useState<CockpitPane>('agents')
  // 项目档案深链不占抽屉：直接弹独立弹层（Esc / 焦点圈定由弹层自己的 useMasterOverlayTrap 管）。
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
  // 一进来同时铺开工作区抽屉和对话面板,等于把两套东西一起塞给他。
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
  // state 不会自己跟着 props 变；这里只在新 view 非空时同步，关掉抽屉后不再拉回来。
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

  // 工作区抽屉的进栈/出栈由下面的共享钩子承担（只随 opsView 进出，不随弹层状态重跑，
  // 否则一次偏好开关就会把这层顶回栈顶，压过其上刚打开的抽屉）。
  // 少了这一格，抽屉上面再开「智能体履历」时一次 Esc 会把两层一起关掉。

  // Esc 先收偏好/记忆弹层，没有弹层时收工作区抽屉：
  // 键盘用户不该只能靠点遮罩或右上角 X 才出得去。
  // 2026-12-18：两层都改走共享捕获钩子 —— 一次 Esc 只退最上面这层，
  // 且不再穿到底层 AI 面板把整个侧栏一起关掉。
  useMasterLayerEscape(personaOpen || memoryOpen, PERSONA_OVERLAY_ID, () => {
    setPersonaOpen(false)
    setMemoryOpen(false)
  })
  useMasterLayerEscape(Boolean(opsView), OPS_OVERLAY_ID, closeOps)

  const openMasterChat = React.useCallback(() => {
    useAiPanelStore.getState().openMaster()
  }, [])

  // 右栏数字卡点进来时带的「只看哪一组」：失败卡给 failed、在跑卡给 running。
  const [taskStatusGroup, setTaskStatusGroup] = React.useState<MasterTaskStatusGroup | null>(null)
  // 右栏「最近运行」点某一条时带的 runId：进任务页直接打开这一条，不用再找一遍。
  const [taskRunId, setTaskRunId] = React.useState<string | null>(null)

  return (
    <div className="relative isolate flex h-full min-h-0 flex-col overflow-hidden bg-master-soft-2 text-master-ink">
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
        onOpenChat={openMasterChat}
      />

      <MasterFirstRunGuide guest={personaGuest} />

      {/* 2026-12-19：常驻「问总管」入口。对话仍在右侧全局面板，但这一页任何时候都能直接开口：
          回车即把这句话放进总管发送队列并打开面板，不用先找顶栏按钮再切面板。 */}
      <MasterQuickAsk guest={personaGuest} />

      {/* 待确认条数变化用读屏播报（视觉上不占位）；数字仍由状态条与动态栏负责展示。 */}
      <p className="sr-only" role="status" aria-live="polite">
        {(pendingCount ?? 0) > 0 ? `有 ${pendingCount} 条待你确认` : ''}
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
          aria-label="智能体库"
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

      {opsView && opsView !== 'schedule' ? (
        <div
          className="fixed inset-0 z-modal flex bg-black/25"
          role="dialog"
          aria-modal="true"
          aria-label="总管工作区"
        >
          <button
            type="button"
            aria-label="关闭工作区"
            className="min-w-0 flex-1 cursor-default"
            onClick={closeOps}
          />
          {/* 宽度从 760 提到 960：任务表、审批历史、协作团队都要放表格，
              760 下多一列就横向挤压；960 在 1280 屏上仍留出左侧驾驶舱的轮廓。
              2026-12-18：运营四屏并入同一个 960 抽屉，不再另开 720 窄抽屉 ——
              从任务看失败 → 体检看惯犯 → 账本看成本，全程原地切页签。 */}
          <div className="flex h-full w-[min(960px,94vw)] flex-col bg-master-surface shadow-elevation-lg">
            <div className="flex h-10 shrink-0 items-center justify-between px-3">
              <span className="text-body font-medium">总管工作区</span>
              <div className="flex items-center gap-2">
                <Link
                  href="/workspace"
                  className="text-caption text-master-ink-subtle underline-offset-2 hover:underline"
                >
                  回工作空间
                </Link>
                <TapTarget
                  type="button"
                  onClick={closeOps}
                  aria-label="收起工作区"
                  className="flex h-7 w-7 items-center justify-center rounded-md text-master-ink-muted hover:bg-master-soft"
                >
                  <X className="h-4 w-4" aria-hidden />
                </TapTarget>
              </div>
            </div>
            <div className="min-h-0 flex-1">
              <MasterRegistryConsole
                embedded
                keepPanelOpen
                initialView={opsView}
                initialTaskStatusGroup={taskStatusGroup}
                initialRunId={taskRunId}
                onCloseWorkspace={closeOps}
                onViewChange={setOpsView}
              />
            </div>
          </div>
        </div>
      ) : null}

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

      <MasterMemoryDialog open={memoryOpen} onClose={() => setMemoryOpen(false)} />

      {/* 2026-12-19：项目档案 / 项目切换弹层（白名单项目列表 + 只读档案 + 交给总管）。 */}
      <MasterProjectDialog open={projectOpen} onClose={closeProject} guest={personaGuest} />

      <MasterPersonaDialog
        open={personaOpen}
        onClose={() => setPersonaOpen(false)}
        persona={persona}
        onSave={savePersona}
        guest={personaGuest}
      />
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
