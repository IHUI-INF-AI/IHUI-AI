// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/* eslint-disable jsx-a11y/click-events-have-key-events, jsx-a11y/no-noninteractive-element-interactions, jsx-a11y/no-static-element-interactions -- 总管弹层沿用「点遮罩关闭」与 Persona 同款写法，Esc 与右上关闭按钮均已补，骨架沿用存量，不改交互范式 */

/**
 * 总管驾驶舱（2026-12-09 立）。
 *
 * 侧边面板只留“轻总管”；这一页是全屏工作面：
 * 左对话、中智能体库、右动态，任务/审批/产物用一个抽屉承载（最多一层）。
 * 窄屏收成三段胶囊，不再把六块面板挤进同一列。
 */

import * as React from 'react'
import Link from 'next/link'
import { X } from 'lucide-react'

import { MasterChatPanel } from './MasterChatPanel'
import { MasterCreatedAgentsPanel } from './MasterCreatedAgentsPanel'
import { MasterPulseRail } from './MasterPulseRail'
import { MasterRegistryConsole, type ConsoleView } from './MasterRegistryConsole'
import { MasterCockpitHeader, type CockpitPane } from './master-cockpit-header'
import { MasterMemoryDialog, MasterPersonaDialog } from './master-cockpit-dialogs'
import { useAiPanelStore } from '@/stores/ai-panel'
import { useMasterPersona } from '@/hooks/use-master-persona'
import { cn } from '@/lib/utils'

export function MasterCockpit() {
  const [pane, setPane] = React.useState<CockpitPane>('chat')
  const [opsView, setOpsView] = React.useState<ConsoleView | null>(null)
  const [personaOpen, setPersonaOpen] = React.useState(false)
  const [memoryOpen, setMemoryOpen] = React.useState(false)
  const { persona, save: savePersona } = useMasterPersona()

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

  const openLightMaster = React.useCallback(() => {
    useAiPanelStore.getState().openMaster()
  }, [])

  return (
    <div className="flex h-full min-h-0 flex-col bg-master-soft-4 text-master-ink">
      <MasterCockpitHeader
        pane={pane}
        onPaneChange={setPane}
        onOpenMemory={() => setMemoryOpen(true)}
        onOpenPersona={() => setPersonaOpen(true)}
        onOpenWorkspace={() => setOpsView('registry')}
        onOpenLightMaster={openLightMaster}
      />

      <div className="flex min-h-0 flex-1 gap-3 px-3 pb-3">
        <section
          className={cn(
            'flex min-h-0 w-full shrink-0 flex-col overflow-hidden rounded-xl border border-master-soft-4 bg-master-surface lg:w-[400px]',
            pane !== 'chat' && 'max-lg:hidden',
          )}
          aria-label="总管对话"
        >
          <MasterChatPanel />
        </section>

        <section
          className={cn(
            'flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden rounded-xl border border-master-soft-4 bg-master-surface',
            pane !== 'agents' && 'max-lg:hidden',
          )}
          aria-label="智能体库"
        >
          <MasterCreatedAgentsPanel className="rounded-xl" />
        </section>

        <aside className={cn('w-full shrink-0 lg:w-[320px]', pane !== 'pulse' && 'max-lg:hidden')}>
          <MasterPulseRail onOpen={(view) => setOpsView(view)} />
        </aside>
      </div>

      {opsView ? (
        <div className="fixed inset-0 z-50 flex bg-black/25" role="dialog" aria-modal="true">
          <button
            type="button"
            aria-label="关闭工作区"
            className="min-w-0 flex-1 cursor-default"
            onClick={() => setOpsView(null)}
          />
          <div className="flex h-full w-[min(760px,94vw)] flex-col bg-master-surface shadow-elevation-lg">
            <div className="flex h-10 shrink-0 items-center justify-between px-3">
              <span className="text-sm font-medium">总管工作区</span>
              <div className="flex items-center gap-2">
                <Link
                  href="/workspace"
                  className="text-[11px] text-master-ink-subtle underline-offset-2 hover:underline"
                >
                  回工作空间
                </Link>
                <button
                  type="button"
                  onClick={() => setOpsView(null)}
                  aria-label="收起工作区"
                  className="flex h-7 w-7 items-center justify-center rounded-md text-master-ink-muted hover:bg-master-soft"
                >
                  <X className="h-4 w-4" aria-hidden />
                </button>
              </div>
            </div>
            <div className="min-h-0 flex-1">
              <MasterRegistryConsole embedded keepPanelOpen initialView={opsView} />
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
