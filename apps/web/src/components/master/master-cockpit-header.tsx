// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * 总管驾驶舱的页头（2026-12-10 O76 第三十六刀），从 MasterCockpit 原样抽出。
 *
 * 一条横栏里塞了两套导航：窄屏的三段胶囊（对话/智能体/动态）与宽屏的四个动作
 * （记忆/偏好/工作区/轻总管）。抽出来之后驾驶舱本体只剩"三栏 + 两个弹层"的骨架。
 */
import { Brain, LayoutGrid, MessageSquare, PanelRightOpen, SlidersHorizontal } from 'lucide-react'

import { MasterStatusBar } from './MasterStatusBar'
import { cn } from '@/lib/utils'

export type CockpitPane = 'chat' | 'agents' | 'pulse'

const PANES: Array<{ key: CockpitPane; label: string; icon: typeof MessageSquare }> = [
  { key: 'chat', label: '对话', icon: MessageSquare },
  { key: 'agents', label: '智能体', icon: LayoutGrid },
  { key: 'pulse', label: '动态', icon: PanelRightOpen },
]

/** 宽屏那四个动作按钮共用的形状；只换图标与文案，不各写一套 class。 */
const ACTION_BUTTON =
  'hidden h-8 items-center gap-1 rounded-md border border-master-soft-4 px-2.5 text-xs text-master-ink-muted transition hover:bg-master-surface hover:text-master-ink sm:inline-flex'

export interface MasterCockpitHeaderProps {
  pane: CockpitPane
  onPaneChange: (pane: CockpitPane) => void
  onOpenMemory: () => void
  onOpenPersona: () => void
  onOpenWorkspace: () => void
  onOpenLightMaster: () => void
}

export function MasterCockpitHeader({
  pane,
  onPaneChange,
  onOpenMemory,
  onOpenPersona,
  onOpenWorkspace,
  onOpenLightMaster,
}: MasterCockpitHeaderProps) {
  return (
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
              onClick={() => onPaneChange(item.key)}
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

      <button type="button" onClick={onOpenMemory} className={ACTION_BUTTON}>
        <Brain className="h-3.5 w-3.5" aria-hidden />
        记忆
      </button>

      <button type="button" onClick={onOpenPersona} className={ACTION_BUTTON}>
        <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden />
        偏好
      </button>

      <button type="button" onClick={onOpenWorkspace} className={ACTION_BUTTON}>
        <LayoutGrid className="h-3.5 w-3.5" aria-hidden />
        工作区
      </button>

      <button
        type="button"
        onClick={onOpenLightMaster}
        className="inline-flex h-8 items-center gap-1 rounded-md bg-master-ink px-2.5 text-xs font-medium text-master-ink-foreground transition hover:opacity-90"
      >
        <PanelRightOpen className="h-3.5 w-3.5" aria-hidden />
        轻总管
      </button>
    </header>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
