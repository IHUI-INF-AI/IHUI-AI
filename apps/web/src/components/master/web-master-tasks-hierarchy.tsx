// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { GitBranchPlus } from 'lucide-react'
import { Button, Card } from '@ihui/ui-react'
import {
  isMasterRunActive,
  masterStatusLabel,
  masterStatusTone,
  type MasterHierarchyView,
} from '@ihui/shared'

import { WebMasterTaskStatusBadge } from './web-master-task-status-badge'
import {
  TONE_TEXT,
  runAgentName,
  shortTime,
  taskTitle,
  type TasksTranslator,
} from './web-master-tasks-model'

export interface WebMasterTasksHierarchyProps {
  t: TasksTranslator
  hierarchy: MasterHierarchyView
  clearBusy: boolean
  onClearHierarchy?: () => void
}

export function WebMasterTasksHierarchy({
  t,
  hierarchy,
  clearBusy,
  onClearHierarchy,
}: WebMasterTasksHierarchyProps) {
  return (
    <Card className="space-y-3 p-4">
      <div className="flex flex-wrap items-center gap-2">
        <GitBranchPlus className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
        <h2 className="section-title-sm">{t('masterTasks.hierarchyTitle')}</h2>
        <span className="text-label text-muted-foreground">
          {t('masterTasks.taskCount', { count: hierarchy.children.length })}
        </span>
        {onClearHierarchy ? (
          <Button
            variant="ghost"
            size="sm"
            className="ml-auto"
            disabled={clearBusy}
            onClick={onClearHierarchy}
          >
            {clearBusy ? t('masterTasks.clearBusy') : t('masterTasks.hierarchyClear')}
          </Button>
        ) : null}
      </div>
      <div className="flex flex-wrap items-center gap-2 rounded-lg bg-muted-soft p-3">
        <WebMasterTaskStatusBadge status={hierarchy.parent.status} />
        <span className="text-body font-medium">
          {taskTitle(hierarchy.parent.goal, hierarchy.parent.definitionName)}
        </span>
        <span className="ml-auto text-label text-muted-foreground">
          {shortTime(hierarchy.parent.createdAt, t)}
        </span>
      </div>
      {hierarchy.children.length === 0 ? (
        <p className="text-label text-muted-foreground">
          {isMasterRunActive(hierarchy.parent.status)
            ? t('masterTasks.hierarchyWaiting')
            : t(
                hierarchy.parent.status === 'succeeded'
                  ? 'masterTasks.hierarchySelfDone'
                  : 'masterTasks.hierarchyNoChildren',
              )}
        </p>
      ) : (
        <div className="space-y-2">
          {hierarchy.children.map((child, index) => (
            <div key={child.run.id} className="flex items-start gap-3 rounded-lg bg-muted-soft p-3">
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-background text-label font-medium">
                {child.run.metadata?.conversationTaskIndex ?? index + 1}
              </span>
              <div className="min-w-0 flex-1 space-y-1">
                <p className="truncate text-body font-medium">
                  {taskTitle(child.run.goal, child.run.definitionName)}
                </p>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-label text-muted-foreground">
                  <span>{runAgentName(child.run, t('masterTasks.agentFallback'))}</span>
                  {child.steps.length > 0 ? (
                    <span>{t('masterTasks.stepCount', { count: child.steps.length })}</span>
                  ) : child.stepsError ? (
                    <span>{child.stepsError}</span>
                  ) : null}
                  <span className={TONE_TEXT[masterStatusTone(child.run.status)]}>
                    {masterStatusLabel(child.run.status)}
                  </span>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </Card>
  )
}
