// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * 总管驾驶舱两栏骨架（2026-12-27 从 MasterCockpit.tsx 拆出，纯视图、零状态）。
 *
 * 智能体库与动态栏两个面板本体仍由 MasterCockpit 的按需加载清单传入；
 * 这里只负责两栏布局、拖拽手柄与窄屏页签互斥的 className，不新造第二套容器。
 */
import * as React from 'react'

import type { CockpitPane } from './master-cockpit-header'
import { MasterPaneHandle } from './master-pane-handle'
import { cn } from '@/lib/utils'

type PaneHandleProps = Omit<React.ComponentProps<typeof MasterPaneHandle>, 'side' | 'value'>

interface MasterCockpitPanesProps {
  panesRef: React.RefObject<HTMLDivElement | null>
  compactDock: boolean
  pane: CockpitPane
  rightWidth: number
  libraryAria: string
  handleProps: PaneHandleProps
  agents: React.ReactNode
  pulse: React.ReactNode
}

export function MasterCockpitPanes({
  panesRef,
  compactDock,
  pane,
  rightWidth,
  libraryAria,
  handleProps,
  agents,
  pulse,
}: MasterCockpitPanesProps) {
  return (
    <div
      ref={panesRef}
      data-master-panes=""
      data-compact={compactDock ? 'true' : 'false'}
      data-pane={pane}
      className="flex min-h-0 flex-1 gap-3 p-3"
      style={
        {
          '--pane-right': `${rightWidth}px`,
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
        aria-label={libraryAria}
      >
        {agents}
      </section>

      {compactDock ? null : <MasterPaneHandle side="right" value={rightWidth} {...handleProps} />}

      <aside
        className={cn(
          'w-full shrink-0',
          compactDock ? 'lg:w-auto lg:flex-1' : 'lg:w-[var(--pane-right)]',
          pane !== 'pulse' && (compactDock ? 'hidden' : 'max-lg:hidden'),
        )}
      >
        {pulse}
      </aside>
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
