// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * 总管驾驶舱的工作区抽屉（2026-12-20 从 MasterCockpit 抽出）。
 *
 * 运营四屏与任务/审批/协作共用一个 960px 抽屉；打开时焦点进入「收起工作区」，
 * Tab 圈在面板内循环，Esc 走浮层层栈只退最上面这层，关闭后焦点还给打开它的按钮。
 */

import * as React from 'react'
import Link from 'next/link'
import { X } from 'lucide-react'

import type { WebMasterTaskStatusGroup as MasterTaskStatusGroup } from './WebMasterTasksPanel'
import { TapTarget } from '@ihui/ui-react'

import { MasterRegistryConsole, type ConsoleView } from './MasterRegistryConsole'
import { useMasterOverlayTrap } from './use-master-overlay-trap'

const OPS_OVERLAY_ID = 'master-cockpit-ops'

export interface MasterCockpitOpsDrawerProps {
  initialView: ConsoleView
  taskStatusGroup?: MasterTaskStatusGroup | null
  taskRunId?: string | null
  onClose: () => void
  onViewChange: (view: ConsoleView) => void
}

export function MasterCockpitOpsDrawer({
  initialView,
  taskStatusGroup,
  taskRunId,
  onClose,
  onViewChange,
}: MasterCockpitOpsDrawerProps) {
  const panelRef = React.useRef<HTMLDivElement>(null)
  const closeRef = React.useRef<HTMLButtonElement>(null)
  // 浮层层栈 + 焦点圈定：Tab 不逃出抽屉、Esc 只退栈顶、关闭后焦点归还触发按钮。
  useMasterOverlayTrap(OPS_OVERLAY_ID, panelRef, onClose, closeRef)

  return (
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
        onClick={onClose}
      />
      {/* 宽度从 760 提到 960：任务表、审批历史、协作团队都要放表格，
          760 下多一列就横向挤压；960 在 1280 屏上仍留出左侧驾驶舱的轮廓。
          2026-12-18：运营四屏并入同一个 960 抽屉，不再另开 720 窄抽屉 ——
          从任务看失败 → 体检看惯犯 → 账本看成本，全程原地切页签。 */}
      <div
        ref={panelRef}
        className="flex h-full w-[min(960px,94vw)] flex-col bg-master-surface shadow-elevation-lg"
      >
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
              ref={closeRef}
              type="button"
              onClick={onClose}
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
            initialView={initialView}
            initialTaskStatusGroup={taskStatusGroup}
            initialRunId={taskRunId}
            onCloseWorkspace={onClose}
            onViewChange={onViewChange}
          />
        </div>
      </div>
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
