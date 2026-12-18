// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * 总管驾驶舱（2026-12-09 立）。
 *
 * 侧边面板只留“轻总管”；这一页是全屏工作面：
 * 左对话、中智能体库、右动态，任务/审批/产物用一个抽屉承载（最多一层）。
 * 窄屏收成三段胶囊，不再把六块面板挤进同一列。
 */

import * as React from 'react'
import Link from 'next/link'
import {
  Brain,
  LayoutGrid,
  MessageSquare,
  PanelRightOpen,
  SlidersHorizontal,
  X,
} from 'lucide-react'

import { MasterChatPanel } from './MasterChatPanel'
import { MasterCreatedAgentsPanel } from './MasterCreatedAgentsPanel'
import { MasterPersonaSettings } from './MasterPersonaSettings'
import { MasterMemoryPanel } from './MasterMemoryPanel'
import { MasterPulseRail } from './MasterPulseRail'
import { MasterRegistryConsole, type ConsoleView } from './MasterRegistryConsole'
import { MasterStatusBar } from './MasterStatusBar'
import { useAiPanelStore } from '@/stores/ai-panel'
import { useMasterPersona } from '@/hooks/use-master-persona'
import { cn } from '@/lib/utils'

type CockpitPane = 'chat' | 'agents' | 'pulse'

const PANES: Array<{ key: CockpitPane; label: string; icon: typeof MessageSquare }> = [
  { key: 'chat', label: '对话', icon: MessageSquare },
  { key: 'agents', label: '智能体', icon: LayoutGrid },
  { key: 'pulse', label: '动态', icon: PanelRightOpen },
]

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
      <header className="flex h-11 shrink-0 items-center gap-2 px-4">
        <span className="text-sm font-semibold">AI 总管</span>
        <span className="hidden text-[11px] text-master-ink-subtle sm:inline">
          一个入口，调度、对话、增删、操控全部智能体
        </span>

        <nav className="ml-auto flex items-center gap-0.5 rounded-md bg-master-surface p-0.5 lg:hidden">
          {PANES.map((item) => {
            const Icon = item.icon
            const active = pane === item.key
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => setPane(item.key)}
                aria-pressed={active}
                className={cn(
                  'inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] transition',
                  active
                    ? 'bg-master-ink font-medium text-master-ink-foreground'
                    : 'text-master-ink-muted hover:bg-master-soft',
                )}
              >
                <Icon className="h-3 w-3" aria-hidden />
                {item.label}
              </button>
            )
          })}
        </nav>

        <div className="lg:ml-auto">
          <MasterStatusBar />
        </div>

        <button
          type="button"
          onClick={() => setMemoryOpen(true)}
          className="hidden h-8 items-center gap-1 rounded-md border border-master-soft-4 px-2.5 text-xs text-master-ink-muted transition hover:bg-master-surface hover:text-master-ink sm:inline-flex"
        >
          <Brain className="h-3.5 w-3.5" aria-hidden />
          记忆
        </button>

        <button
          type="button"
          onClick={() => setPersonaOpen(true)}
          className="hidden h-8 items-center gap-1 rounded-md border border-master-soft-4 px-2.5 text-xs text-master-ink-muted transition hover:bg-master-surface hover:text-master-ink sm:inline-flex"
        >
          <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden />
          偏好
        </button>

        <button
          type="button"
          onClick={() => setOpsView('registry')}
          className="hidden h-8 items-center gap-1 rounded-md border border-master-soft-4 px-2.5 text-xs text-master-ink-muted transition hover:bg-master-surface hover:text-master-ink sm:inline-flex"
        >
          <LayoutGrid className="h-3.5 w-3.5" aria-hidden />
          工作区
        </button>

        <button
          type="button"
          onClick={openLightMaster}
          className="inline-flex h-8 items-center gap-1 rounded-md bg-master-ink px-2.5 text-xs font-medium text-master-ink-foreground transition hover:opacity-90"
        >
          <PanelRightOpen className="h-3.5 w-3.5" aria-hidden />
          轻总管
        </button>
      </header>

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

      {memoryOpen ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/25 p-4"
          role="dialog"
          aria-modal="true"
          aria-label="总管记忆"
        >
          <div className="w-full max-w-[460px] rounded-xl bg-master-canvas p-3 shadow-elevation-lg">
            <div className="mb-1 flex items-center justify-between">
              <span className="text-sm font-medium text-master-ink">总管记忆</span>
              <button
                type="button"
                onClick={() => setMemoryOpen(false)}
                aria-label="关闭总管记忆"
                className="flex h-7 w-7 items-center justify-center rounded-md text-master-ink-muted hover:bg-master-soft"
              >
                <X className="h-4 w-4" aria-hidden />
              </button>
            </div>
            <MasterMemoryPanel />
          </div>
        </div>
      ) : null}

      {personaOpen ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/25 p-4"
          role="dialog"
          aria-modal="true"
          aria-label="沟通偏好设置"
          onClick={() => setPersonaOpen(false)}
        >
          <div
            className="w-full max-w-[420px] rounded-xl bg-master-canvas p-3 shadow-elevation-lg"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="mb-1 flex items-center justify-between">
              <span className="text-sm font-medium text-master-ink">沟通偏好</span>
              <button
                type="button"
                onClick={() => setPersonaOpen(false)}
                aria-label="关闭沟通偏好"
                className="flex h-7 w-7 items-center justify-center rounded-md text-master-ink-muted hover:bg-master-soft"
              >
                <X className="h-4 w-4" aria-hidden />
              </button>
            </div>
            <p className="mb-2 px-1 text-[11px] text-master-ink-subtle">
              只改表达方式：回答长短、主动程度、怎么称呼你；固定人格与审批纪律不变。
            </p>
            <MasterPersonaSettings value={persona} onSave={savePersona} defaultOpen />
          </div>
        </div>
      ) : null}
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
