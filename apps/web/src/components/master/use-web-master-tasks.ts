// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { useCallback, useMemo, useState, useSyncExternalStore } from 'react'

import { type MasterHierarchyView, type MasterRunStep, type MasterRunView } from '@ihui/shared'
import { hasAiAskOpener, subscribeAiAsk } from '@ihui/shared/utils/ai-ask-bridge'

import {
  collectHierarchyIds,
  countTaskStats,
  filterTaskRuns,
  groupTaskRuns,
  sortTaskRuns,
  type TasksTranslator,
  type WebMasterTaskStatusGroup,
} from './web-master-tasks-model'

export interface UseWebMasterTasksOptions {
  t: TasksTranslator
  runs: MasterRunView[]
  statusGroup?: WebMasterTaskStatusGroup | null
  hierarchy?: MasterHierarchyView | null
  onControlRun?: (runId: string, action: 'pause' | 'resume' | 'stop') => Promise<void> | void
  onTalkRun?: (runId: string, message: string) => Promise<void> | void
  onLoadSteps?: (runId: string) => Promise<MasterRunStep[]>
}

export function useWebMasterTasks({
  t,
  runs,
  statusGroup = null,
  hierarchy = null,
  onControlRun,
  onTalkRun,
  onLoadSteps,
}: UseWebMasterTasksOptions) {
  const [query, setQuery] = useState('')
  const [expandedId, setExpandedId] = useState<string | null>(null)
  const [steps, setSteps] = useState<Record<string, MasterRunStep[]>>({})
  const [stepsLoading, setStepsLoading] = useState<string | null>(null)
  const [controlBusy, setControlBusy] = useState('')
  const [controlError, setControlError] = useState<{ runId: string; message: string } | null>(null)
  const [talkBusy, setTalkBusy] = useState('')
  const [talkError, setTalkError] = useState<{ runId: string; message: string } | null>(null)
  const [talkingId, setTalkingId] = useState('')
  const [talkText, setTalkText] = useState('')
  const aiReady = useSyncExternalStore(subscribeAiAsk, hasAiAskOpener, () => false)

  const sorted = useMemo(() => sortTaskRuns(runs), [runs])
  const stats = useMemo(() => countTaskStats(runs), [runs])
  const hierarchyIds = useMemo(() => collectHierarchyIds(hierarchy), [hierarchy])
  // 按状态组筛选时，层级内任务也按同一口径参与筛选：不再把子任务藏进层级树里。
  const effectiveHierarchyIds = useMemo(
    () => (statusGroup ? new Set<string>() : hierarchyIds),
    [hierarchyIds, statusGroup],
  )
  const trimmedQuery = query.trim().toLowerCase()
  const visible = useMemo(
    () =>
      filterTaskRuns({ sorted, hierarchyIds: effectiveHierarchyIds, statusGroup, trimmedQuery }),
    [effectiveHierarchyIds, sorted, statusGroup, trimmedQuery],
  )
  const groups = useMemo(() => groupTaskRuns(visible, t), [visible, t])

  const control = useCallback(
    async (runId: string, action: 'pause' | 'resume' | 'stop') => {
      if (!onControlRun || controlBusy) return
      setControlBusy(runId)
      setControlError(null)
      try {
        await onControlRun(runId, action)
      } catch {
        setControlError({ runId, message: t('masterTasks.controlFailed') })
      } finally {
        setControlBusy('')
      }
    },
    [controlBusy, onControlRun, t],
  )

  const talk = useCallback(
    async (runId: string, message: string): Promise<boolean> => {
      if (!onTalkRun || talkBusy) return false
      setTalkBusy(runId)
      setTalkError(null)
      try {
        await onTalkRun(runId, message)
        return true
      } catch {
        setTalkError({ runId, message: t('masterTasks.talkFailed') })
        return false
      } finally {
        setTalkBusy('')
      }
    },
    [onTalkRun, talkBusy, t],
  )

  const toggle = useCallback(
    async (run: MasterRunView) => {
      if (expandedId === run.id) {
        setExpandedId(null)
        return
      }
      setExpandedId(run.id)
      if (!onLoadSteps || steps[run.id]) return
      setStepsLoading(run.id)
      try {
        const list = await onLoadSteps(run.id)
        setSteps((prev) => ({ ...prev, [run.id]: list }))
      } catch {
        setSteps((prev) => ({ ...prev, [run.id]: [] }))
      } finally {
        setStepsLoading((current) => (current === run.id ? null : current))
      }
    },
    [expandedId, onLoadSteps, steps],
  )

  const empty = sorted.length === 0 && !statusGroup
  const groupEmpty = !empty && !trimmedQuery && visible.length === 0

  return {
    query,
    setQuery,
    expandedId,
    steps,
    stepsLoading,
    controlBusy,
    controlError,
    talkBusy,
    talkError,
    talkingId,
    setTalkingId,
    talkText,
    setTalkText,
    aiReady,
    sorted,
    stats,
    visible,
    groups,
    trimmedQuery,
    empty,
    groupEmpty,
    control,
    talk,
    toggle,
  }
}

export type WebMasterTasksModel = ReturnType<typeof useWebMasterTasks>
