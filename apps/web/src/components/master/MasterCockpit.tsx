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
import { MasterExpandBoard } from './MasterExpandBoard'
import { MasterHealthBoard } from './MasterHealthBoard'
import { MasterLedgerBoard } from './MasterLedgerBoard'
import { MasterMonetizeBoard } from './MasterMonetizeBoard'
import { MasterOpsTabs } from './MasterOpsTabs'
import { MasterPulseRail } from './MasterPulseRail'
import { MasterScheduleDialog } from './MasterScheduleDialog'
import type { MasterTaskStatusGroup } from '@ihui/rn-app'
import { MasterRegistryConsole, type ConsoleView } from './MasterRegistryConsole'
import { MasterCockpitHeader, type CockpitPane } from './master-cockpit-header'
import { MasterMemoryDialog, MasterPersonaDialog } from './master-cockpit-dialogs'
import { MasterPaneHandle } from './master-pane-handle'
import { usePaneResize } from './use-pane-resize'
import { useAiPanelStore } from '@/stores/ai-panel'
import { useMasterPendingCount } from '@/hooks/use-master-pending-count'
import { getPanelBucket, readViewportWidth } from '@/lib/ai-panel-bucket'
import { useMasterPersona } from '@/hooks/use-master-persona'
import { cn } from '@/lib/utils'
import { isTopOverlay, popOverlay, pushOverlay } from '@/lib/overlay-stack'
import { TapTarget } from '@ihui/ui-react'

/** 进 /master 自动铺开对话面板的最小视口：停靠档起点 1280（2026-12-15 起）。 */
const AUTO_OPEN_PANEL_MIN_WIDTH = 1280

/** 库 + 动态两栏同时铺开的最小视口；低于它、对话又停靠时收成页签（2026-12-15）。 */
const COCKPIT_WIDE_MIN_WIDTH = 1536

/**
 * 舱内工作区抽屉的两种内容（2026-12-14）：
 * `ConsoleView` 是注册台那几个视图；`health` 是全员体检——它只读账本、
 * 不需要注册台的侧栏与定义抽屉，所以单独一档，不塞进 ConsoleView。
 * `schedule`（2026-12-17）是定时任务深链：不占抽屉，直接弹「待办」弹层。
 * `ledger`（2026-12-17）是经营账本：只读一屏（总账 + 按活种 + 员工产出与成本），
 * 与体检同档、同样不进注册台。
 * `expand`（2026-12-17）是扩编：现成班组套件一键补齐缺的岗位，同体检/账本一档（720px 抽屉）。
 * `monetize`（2026-12-17）是变现路径：盘点产出与上架、让总管写变现方案、去对应页面落地，同档。
 * 这四屏（health / ledger / expand / monetize）共用顶部 MasterOpsTabs 页签原地切换。
 */
type CockpitOverlay = ConsoleView | 'health' | 'schedule' | 'ledger' | 'expand' | 'monetize'

/** 工作区抽屉在浮层层栈里的身份（Esc 互斥用）。 */
const OPS_OVERLAY_ID = 'master-cockpit-ops'

export function MasterCockpit({ initialView }: { initialView?: CockpitOverlay } = {}) {
  const router = useRouter()
  const pathname = usePathname()
  const [pane, setPane] = React.useState<CockpitPane>('agents')
  const [opsView, setOpsView] = React.useState<CockpitOverlay | null>(initialView ?? null)
  const [personaOpen, setPersonaOpen] = React.useState(false)
  const [memoryOpen, setMemoryOpen] = React.useState(false)
  const { persona, save: savePersona } = useMasterPersona()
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

  // 收抽屉的唯一出口：从带参数的深链进来的（`/master?view=tasks`、`/master?view=tasks`、
  // `/master?view=collab`），顺手把地址退回驾驶舱根，免得用户关掉抽屉后刷新又弹回来。
  const closeOps = React.useCallback(() => {
    setOpsView(null)
    const hasViewQuery = new URLSearchParams(window.location.search).has('view')
    if (hasViewQuery || pathname !== '/master') router.replace('/master')
  }, [pathname, router])

  // 工作区抽屉在浮层层栈里占一格（只随 opsView 进出，不随弹层状态重跑，
  // 否则一次偏好开关就会把这层顶回栈顶，压过其上刚打开的抽屉）。
  // 少了这一格，抽屉上面再开「智能体履历」时一次 Esc 会把两层一起关掉。
  React.useEffect(() => {
    if (!opsView) return
    pushOverlay(OPS_OVERLAY_ID)
    return () => popOverlay(OPS_OVERLAY_ID)
  }, [opsView])

  // Esc 先收偏好/记忆弹层，没有弹层时收工作区抽屉：
  // 键盘用户不该只能靠点遮罩或右上角 X 才出得去。
  React.useEffect(() => {
    if (!personaOpen && !memoryOpen && !opsView) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      // 只有栈顶这一层消费 Esc：上面还压着别的抽屉时，先让那一层退。
      if (opsView && !isTopOverlay(OPS_OVERLAY_ID)) return
      if (personaOpen || memoryOpen) {
        setPersonaOpen(false)
        setMemoryOpen(false)
        return
      }
      closeOps()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [personaOpen, memoryOpen, opsView, closeOps])

  const openMasterChat = React.useCallback(() => {
    useAiPanelStore.getState().openMaster()
  }, [])

  // 右栏数字卡点进来时带的「只看哪一组」：失败卡给 failed、在跑卡给 running。
  const [taskStatusGroup, setTaskStatusGroup] = React.useState<MasterTaskStatusGroup | null>(null)
  // 右栏「最近运行」点某一条时带的 runId：进任务页直接打开这一条，不用再找一遍。
  const [taskRunId, setTaskRunId] = React.useState<string | null>(null)

  return (
    <div className="relative isolate flex h-full min-h-0 flex-col overflow-hidden bg-master-soft-2 text-master-ink">
      {/* 2026-12-16：原页底两团 blur-3xl 装饰光斑移除 —— 驾驶舱身份是「黑金 + 纯色」，
          12-15 定档三端彻底清掉模糊残留，光斑虽不透过面板，也是全页最后一处 blur。
          底色直接用不透明的 master-soft-2，视觉重心交给页头墨条与卡片描边。 */}

      <MasterCockpitHeader
        pane={pane}
        onPaneChange={setPane}
        compactDock={compactDock}
        onOpenMemory={() => setMemoryOpen(true)}
        onOpenPersona={() => setPersonaOpen(true)}
        onOpenWorkspace={() => router.push('/workspace')}
        onOpenOps={() => setOpsView('health')}
        onOpenChat={openMasterChat}
      />

      <div
        ref={panesRef}
        data-master-panes=""
        data-compact={compactDock ? 'true' : 'false'}
        data-pane={pane}
        className="flex min-h-0 flex-1 gap-3 px-3 pb-3"
        style={
          {
            '--pane-right': `${widths.right}px`,
          } as React.CSSProperties
        }
      >
        <section
          className={cn(
            // 实底面板：不透明、无背景模糊，与页底纯色画布分两层。
            // 密度和描边不变。
            'flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden rounded-xl border border-stroke-default bg-master-surface shadow-elevation-sm',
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
          />
        </aside>
      </div>

      {opsView && opsView !== 'schedule' ? (
        <div className="fixed inset-0 z-modal flex bg-black/25" role="dialog" aria-modal="true">
          <button
            type="button"
            aria-label="关闭工作区"
            className="min-w-0 flex-1 cursor-default"
            onClick={closeOps}
          />
          {/* 宽度从 760 提到 960：任务表、审批历史、协作团队都要放表格，
              760 下多一列就横向挤压；960 在 1280 屏上仍留出左侧驾驶舱的轮廓。 */}
          {/* 体检 / 经营账本 / 扩编 都不需要注册台那套侧栏与定义抽屉，所以不进 ConsoleView：偶发只读，
                独立一层，窄一点（720）刚好放下四档数字 + 一行一员工。 */}
          {opsView === 'health' ||
          opsView === 'ledger' ||
          opsView === 'expand' ||
          opsView === 'monetize' ? (
            <div className="flex h-full w-[min(720px,94vw)] flex-col bg-master-surface shadow-elevation-lg">
              <MasterOpsTabs active={opsView} onChange={(key) => setOpsView(key)} />
              <div className="min-h-0 flex-1">
                {opsView === 'expand' ? (
                  <MasterExpandBoard onClose={closeOps} />
                ) : opsView === 'ledger' ? (
                  <MasterLedgerBoard
                    onClose={closeOps}
                    onOpenExpand={() => setOpsView('expand')}
                    onOpenMonetize={() => setOpsView('monetize')}
                  />
                ) : opsView === 'monetize' ? (
                  <MasterMonetizeBoard onClose={closeOps} />
                ) : (
                  <MasterHealthBoard onClose={closeOps} />
                )}
              </div>
            </div>
          ) : (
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
                />
              </div>
            </div>
          )}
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

      <MasterPersonaDialog
        open={personaOpen}
        onClose={() => setPersonaOpen(false)}
        persona={persona}
        onSave={savePersona}
      />
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
