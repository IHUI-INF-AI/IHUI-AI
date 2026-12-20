// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * 总管驾驶舱的工作区面板（2026-12-20 从 MasterCockpit 抽出，同日由全屏模态抽屉改为
 * 固定在主工作区卡片内显示的面板）。
 *
 * 任务/审批/协作与运营四屏共用同一条页签；不再用 fixed inset-0 盖住左侧导航与顶部
 * 页签，而是在 MasterCockpit 的页面内容槽内整页铺开，Esc 仍只退最上面这层。
 */

import Link from 'next/link'
import { X } from 'lucide-react'

import type { WebMasterTaskStatusGroup as MasterTaskStatusGroup } from './WebMasterTasksPanel'
import { TapTarget } from '@ihui/ui-react'

import { MasterRegistryConsole, type ConsoleView } from './MasterRegistryConsole'
import { useMasterLayerEscape } from './use-master-layer-escape'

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
  // 页面内工作区不是模态框：不再圈定 Tab 焦点，但 Esc 仍走浮层层栈只退最上面这层。
  useMasterLayerEscape(true, OPS_OVERLAY_ID, onClose)

  return (
    <div
      data-testid="master-ops-workspace"
      role="region"
      aria-label="总管工作区"
      className="flex h-full min-h-0 w-full flex-col overflow-hidden bg-master-surface text-master-ink"
    >
      <div className="flex h-10 shrink-0 items-center justify-between gap-2 px-3">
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
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
