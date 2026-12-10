// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 我的任务（2026-11-29 用户定档拆分）：
 *
 * 这里是“任务”，不是“智能体定义”。当前账号发起过的全部运行都收在这里，
 * 不按 sessionId、不按某一次对话或某个入口裁剪。
 *
 * 旧的「任务运行」独立页并进本页：需要精确控制某条卡住的任务时，
 * 展开“按编号精确控制”，按任务编号暂停/继续/补话，不再单开一个任务入口。
 */
'use client'

import { useCallback, useEffect, useRef, useState } from 'react'

import { isTestDefinition } from './master-utils'
import { useAiPanelStore } from '@/stores/ai-panel'
import type { MasterRunView as AgentRunView } from './master-types'
import {
  DISMISSED_CLEAR_KEY,
  HIDDEN_RUNS_KEY,
  HierarchyView,
  api,
  hierarchyFinished,
  latestHierarchyParent,
  loadRunSteps,
  readStoredSet,
} from './my-tasks-shared'
import { deriveMyTasks } from './my-tasks-derived'
import { createMyTasksActions } from './my-tasks-actions'

export interface MasterMyTasksPanelProps {
  className?: string
  masterName?: string
}

/** 我的任务：运行列表的取数、筛选、控制与清空记忆都在这一层，视图只负责画。 */
export function useMyTasks({ className = '', masterName = '总管' }: MasterMyTasksPanelProps) {
  const [runs, setRuns] = useState<AgentRunView[]>([])
  const [hierarchy, setHierarchy] = useState<HierarchyView | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [updatedAt, setUpdatedAt] = useState<Date | null>(null)
  const [controlRunId, setControlRunId] = useState('')
  const [detailRun, setDetailRun] = useState<AgentRunView | null>(null)
  const [taskQuery, setTaskQuery] = useState('')
  const [clearPrompt, setClearPrompt] = useState<HierarchyView | null>(null)
  const [clearBusy, setClearBusy] = useState(false)
  const [notice, setNotice] = useState('')
  const [summaryTick, setSummaryTick] = useState(0)
  /** 派单实况抽屉：总管里直接看子智能体派单的 DAG / 配额 / 消息，不再跳页。 */
  const [dispatchOpen, setDispatchOpen] = useState(false)
  const hiddenRunIdsRef = useRef<Set<string>>(readStoredSet(HIDDEN_RUNS_KEY))
  const dismissedClearRef = useRef<Set<string>>(readStoredSet(DISMISSED_CLEAR_KEY))
  const controlRef = useRef<HTMLDetailsElement>(null)

  const load = useCallback(async (silent = false) => {
    if (!silent) setLoading(true)
    try {
      const result = await api<{ items?: AgentRunView[] }>(
        '/api/agent-registry/runs?limit=100&excludeHidden=1',
      )
      const nextRuns = (result.items ?? []).filter(
        (run) =>
          !isTestDefinition(run.definitionName) &&
          !/\be2e[-_]/i.test(run.goal) &&
          !hiddenRunIdsRef.current.has(run.id),
      )
      setRuns(nextRuns)
      setError('')

      const parent = latestHierarchyParent(nextRuns)
      if (!parent) {
        setHierarchy(null)
      } else {
        const children = nextRuns
          .filter((run) => run.parentRunId === parent.id)
          .sort(
            (a, b) =>
              (a.metadata?.conversationTaskIndex ?? 99) -
                (b.metadata?.conversationTaskIndex ?? 99) || a.createdAt.localeCompare(b.createdAt),
          )
        const childViews = await Promise.all(
          children.map(async (run) => {
            const loaded = await loadRunSteps(run.id)
            return { run, steps: loaded.steps, stepsError: loaded.error }
          }),
        )
        setHierarchy({ parent, children: childViews })
      }

      setUpdatedAt(new Date())
    } catch (err) {
      setError(err instanceof Error ? err.message : '加载失败')
    } finally {
      if (!silent) setLoading(false)
    }
  }, [])

  useEffect(() => {
    void load(false)
    const timer = window.setInterval(() => void load(true), 5000)
    return () => window.clearInterval(timer)
  }, [load])

  useEffect(() => {
    if (!hierarchy || !hierarchyFinished(hierarchy)) return
    if (dismissedClearRef.current.has(hierarchy.parent.id)) return
    setClearPrompt(hierarchy)
  }, [hierarchy])

  // 窄屏下 AI 面板会以浮窗覆盖工作区；进「我的任务」先收起它，先把任务目录完整让出来。
  // 需要聊天时仍可从左侧「AI总管」重新打开，不会丢会话。
  useEffect(() => {
    useAiPanelStore.getState().closePanel()
  }, [])

  const derived = deriveMyTasks(runs, hierarchy, taskQuery)
  const {
    hierarchyIds,
    nonHierarchyRuns,
    running,
    blocked,
    succeeded,
    failed,
    endedOther,
    countStatus,
    runningCount,
    blockedCount,
    succeededCount,
    failedCount,
    endedOtherCount,
    hasRuns,
    searchQuery,
    searchRuns,
  } = derived

  const actions = createMyTasksActions({
    controlRef,
    hiddenRunIdsRef,
    dismissedClearRef,
    clearPrompt,
    clearBusy,
    setControlRunId,
    setClearPrompt,
    setClearBusy,
    setRuns,
    setHierarchy,
    setNotice,
  })
  const { openControl, dismissClearPrompt, clearHierarchy } = actions

  return {
    className,
    masterName,
    runs,
    setRuns,
    hierarchy,
    setHierarchy,
    loading,
    setLoading,
    error,
    setError,
    updatedAt,
    setUpdatedAt,
    controlRunId,
    setControlRunId,
    detailRun,
    setDetailRun,
    taskQuery,
    setTaskQuery,
    clearPrompt,
    setClearPrompt,
    clearBusy,
    setClearBusy,
    notice,
    setNotice,
    summaryTick,
    setSummaryTick,
    dispatchOpen,
    setDispatchOpen,
    hiddenRunIdsRef,
    dismissedClearRef,
    controlRef,
    load,
    hierarchyIds,
    nonHierarchyRuns,
    running,
    blocked,
    succeeded,
    failed,
    endedOther,
    countStatus,
    runningCount,
    blockedCount,
    succeededCount,
    failedCount,
    endedOtherCount,
    hasRuns,
    searchQuery,
    searchRuns,
    openControl,
    dismissClearPrompt,
    clearHierarchy,
  }
}

export type MyTasksCtx = ReturnType<typeof useMyTasks>
