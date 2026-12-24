// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * 总管驾驶舱的固定工作区面板（2026-12-20 从 MasterCockpit 抽出并定名为 Workspace）。
 *
 * 架构硬约束（禁止回退，回归锁见 __tests__/master-workspace-embedded.test.ts）：
 * 1. 本面板是 MainShell `data-workspace-card` 内容槽里的普通页面内容，必须留在正常文档流；
 *    禁止 fixed / absolute / inset-0 / z-modal / Portal / 背景遮罩，禁止 useMasterOverlayTrap。
 * 2. 只有真正的模态弹层（待办、项目档案、记忆、偏好、确认框）才允许 fixed + z-modal。
 * 3. 任务/审批/协作与运营四屏共用同一条页签；Esc 仍走 useMasterLayerEscape 只退最上面这层。
 */

import Link from 'next/link'
import { useTranslations } from 'next-intl'
import { X } from 'lucide-react'

import type { WebMasterTaskStatusGroup as MasterTaskStatusGroup } from './WebMasterTasksPanel'
import { TapTarget } from '@ihui/ui-react'

import { MasterRegistryConsole, type ConsoleView } from './MasterRegistryConsole'
import { useMasterLayerEscape } from './use-master-layer-escape'

const WORKSPACE_LAYER_ID = 'master-cockpit-workspace'

interface MasterCockpitWorkspaceProps {
  initialView: ConsoleView
  taskStatusGroup?: MasterTaskStatusGroup | null
  taskRunId?: string | null
  onClose: () => void
  onViewChange: (view: ConsoleView) => void
}

export function MasterCockpitWorkspace({
  initialView,
  taskStatusGroup,
  taskRunId,
  onClose,
  onViewChange,
}: MasterCockpitWorkspaceProps) {
  const t = useTranslations('masterCockpit')
  // 页面内工作区不是模态框：不再圈定 Tab 焦点，但 Esc 仍走浮层层栈只退最上面这层。
  useMasterLayerEscape(true, WORKSPACE_LAYER_ID, onClose)

  return (
    <div
      data-testid="master-workspace-panel"
      data-workspace-embedded="true"
      role="region"
      aria-label={t('workspaceAria')}
      className="flex h-full min-h-0 w-full flex-1 flex-col overflow-hidden bg-master-surface text-master-ink"
    >
      <div className="flex h-10 shrink-0 items-center justify-between gap-2 px-3">
        <span className="text-body font-medium">{t('workspaceTitle')}</span>
        <div className="flex items-center gap-2">
          <Link
            href="/workspace"
            className="text-caption text-master-ink-subtle underline-offset-2 hover:underline"
          >
            {t('backToWorkspace')}
          </Link>
          <TapTarget
            type="button"
            onClick={onClose}
            aria-label={t('collapseWorkspaceAria')}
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