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
 * 窄屏收成两段胶囊，不再把六块面板挤进同一列。
 */

import * as React from 'react'
import Link from 'next/link'
import { X } from 'lucide-react'

import { MasterCreatedAgentsPanel } from './MasterCreatedAgentsPanel'
import { MasterPulseRail } from './MasterPulseRail'
import type { MasterTaskStatusGroup } from '@ihui/rn-app'
import { MasterRegistryConsole, type ConsoleView } from './MasterRegistryConsole'
import { MasterCockpitHeader, type CockpitPane } from './master-cockpit-header'
import { MasterMemoryDialog, MasterPersonaDialog } from './master-cockpit-dialogs'
import { MasterPaneHandle } from './master-pane-handle'
import { usePaneResize } from './use-pane-resize'
import { useAiPanelStore } from '@/stores/ai-panel'
import { getPanelBucket, readViewportWidth } from '@/lib/ai-panel-bucket'
import { useMasterPersona } from '@/hooks/use-master-persona'
import { cn } from '@/lib/utils'
import { TapTarget } from '@ihui/ui-react'

export function MasterCockpit({ initialView }: { initialView?: ConsoleView } = {}) {
  const [pane, setPane] = React.useState<CockpitPane>('agents')
  const [opsView, setOpsView] = React.useState<ConsoleView | null>(initialView ?? null)
  const [personaOpen, setPersonaOpen] = React.useState(false)
  const [memoryOpen, setMemoryOpen] = React.useState(false)
  const { persona, save: savePersona } = useMasterPersona()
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
  React.useEffect(() => {
    if (getPanelBucket(readViewportWidth()) !== 'docked') return
    const store = useAiPanelStore.getState()
    if (!store.masterMode) store.openMaster()
  }, [])

  // Esc 收起偏好/记忆弹层：只靠点遮罩关，键盘用户会被困在弹层里。
  React.useEffect(() => {
    if (!personaOpen && !memoryOpen) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setPersonaOpen(false)
        setMemoryOpen(false)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [personaOpen, memoryOpen])

  const openMasterChat = React.useCallback(() => {
    useAiPanelStore.getState().openMaster()
  }, [])

  // 右栏数字卡点进来时带的「只看哪一组」：失败卡给 failed、在跑卡给 running。
  const [taskStatusGroup, setTaskStatusGroup] = React.useState<MasterTaskStatusGroup | null>(null)
  // 右栏「最近运行」点某一条时带的 runId：进任务页直接打开这一条，不用再找一遍。
  const [taskRunId, setTaskRunId] = React.useState<string | null>(null)

  return (
    <div className="flex h-full min-h-0 flex-col bg-master-soft-4 text-master-ink">
      <MasterCockpitHeader
        pane={pane}
        onPaneChange={setPane}
        onOpenMemory={() => setMemoryOpen(true)}
        onOpenPersona={() => setPersonaOpen(true)}
        onOpenWorkspace={() => setOpsView('registry')}
        onOpenChat={openMasterChat}
      />

      <div
        ref={panesRef}
        data-master-panes=""
        className="flex min-h-0 flex-1 gap-3 px-3 pb-3"
        style={
          {
            '--pane-right': `${widths.right}px`,
          } as React.CSSProperties
        }
      >
        <section
          className={cn(
            'flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden rounded-xl border border-master-line-2 bg-master-surface',
            pane !== 'agents' && 'max-lg:hidden',
          )}
          aria-label="智能体库"
        >
          <MasterCreatedAgentsPanel className="rounded-xl" />
        </section>

        <MasterPaneHandle
          side="right"
          value={widths.right}
          onPointerDown={beginDrag('right')}
          onPointerMove={onPointerMove}
          onPointerUp={endDrag}
          onReset={reset}
          onNudge={nudge}
        />

        <aside
          className={cn(
            'w-full shrink-0 lg:w-[var(--pane-right)]',
            pane !== 'pulse' && 'max-lg:hidden',
          )}
        >
          <MasterPulseRail
            onOpen={(view, opts) => {
              setTaskStatusGroup(opts?.statusGroup ?? null)
              setTaskRunId(opts?.runId ?? null)
              setOpsView(view)
            }}
          />
        </aside>
      </div>

      {opsView ? (
        <div className="fixed inset-0 z-modal flex bg-black/25" role="dialog" aria-modal="true">
          <button
            type="button"
            aria-label="关闭工作区"
            className="min-w-0 flex-1 cursor-default"
            onClick={() => setOpsView(null)}
          />
          <div className="flex h-full w-[min(760px,94vw)] flex-col bg-master-surface shadow-elevation-lg">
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
                  onClick={() => setOpsView(null)}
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
        </div>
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
