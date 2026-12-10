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
  BLOCKED_STATUS,
  DISMISSED_CLEAR_KEY,
  HIDDEN_RUNS_KEY,
  HierarchyView,
  RUNNING_STATUSES,
  agentLabel,
  api,
  clearMasterSession,
  hideTaskRuns,
  hierarchyFinished,
  humanGoal,
  latestHierarchyParent,
  loadRunSteps,
  readStoredSet,
  taskName,
  writeStoredSet,
} from './my-tasks-shared'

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

  const hierarchyIds = hierarchy
    ? new Set([hierarchy.parent.id, ...hierarchy.children.map((child) => child.run.id)])
    : new Set<string>()
  const nonHierarchyRuns = runs.filter((run) => !hierarchyIds.has(run.id))
  const running = nonHierarchyRuns.filter((run) => RUNNING_STATUSES.has(run.status))
  const blocked = nonHierarchyRuns.filter((run) => run.status === BLOCKED_STATUS)
  const succeeded = nonHierarchyRuns.filter((run) => run.status === 'succeeded')
  const failed = nonHierarchyRuns.filter((run) => run.status === 'failed')
  const endedOther = nonHierarchyRuns.filter(
    (run) => run.status === 'canceled' || run.status === 'timeout',
  )

  // 顶部统计覆盖全部 run（含任务分解），分组只列非分解任务，避免同一棵树被数两遍。
  const countStatus = (status: string) => runs.filter((run) => run.status === status).length
  const runningCount = countStatus('queued') + countStatus('running') + countStatus('paused')
  const blockedCount = countStatus(BLOCKED_STATUS)
  const succeededCount = countStatus('succeeded')
  const failedCount = countStatus('failed')
  const endedOtherCount = countStatus('canceled') + countStatus('timeout')
  const hasRuns = runs.length > 0
  const searchQuery = taskQuery.trim().toLowerCase()
  const searchRuns = searchQuery
    ? runs.filter((run) => {
        const haystack = [
          humanGoal(run.goal),
          taskName(run.goal),
          run.goal,
          run.id,
          run.definitionName,
          agentLabel(run.metadata?.leadAgent || run.definitionName),
        ]
          .join(' ')
          .toLowerCase()
        return haystack.includes(searchQuery)
      })
    : []

  function openControl(runId: string) {
    setControlRunId(runId)
    window.requestAnimationFrame(() => {
      const element = controlRef.current
      if (!element) return
      element.open = true
      element.scrollIntoView?.({ behavior: 'smooth', block: 'center' })
    })
  }

  function dismissClearPrompt() {
    if (!clearPrompt) return
    dismissedClearRef.current.add(clearPrompt.parent.id)
    writeStoredSet(DISMISSED_CLEAR_KEY, dismissedClearRef.current)
    setClearPrompt(null)
  }

  async function clearHierarchy() {
    if (!clearPrompt || clearBusy) return
    const target = clearPrompt
    const sessionId = target.parent.metadata?.masterSessionId
    const ids = [target.parent.id, ...target.children.map((child) => child.run.id)]
    setClearBusy(true)

    let memoryError = ''
    if (sessionId) {
      try {
        await clearMasterSession(sessionId)
      } catch (err) {
        memoryError = err instanceof Error ? err.message : '清空对话记录失败，请稍后重试'
      }
    }

    let hideError = ''
    try {
      const hidden = await hideTaskRuns(ids)
      if (hidden !== ids.length) {
        hideError = `服务器只收起了 ${hidden}/${ids.length} 条任务`
      }
    } catch (err) {
      hideError = err instanceof Error ? err.message : '服务器隐藏失败，请稍后重试'
    }

    for (const id of ids) hiddenRunIdsRef.current.add(id)
    writeStoredSet(HIDDEN_RUNS_KEY, hiddenRunIdsRef.current)
    setRuns((current) => current.filter((run) => !ids.includes(run.id)))
    setHierarchy(null)
    setClearPrompt(null)
    setClearBusy(false)

    const notes = ['已从「我的任务」收起这组任务记录。']
    if (hideError) {
      notes.push(`服务器同步失败，本次只在本机收起：${hideError}`)
    } else {
      notes.push('服务器也同步收起，换浏览器不会再出现。')
    }
    if (memoryError) {
      notes.push(`这次对话的上下文记忆没清掉：${memoryError}`)
    } else if (sessionId) {
      notes.push('这次对话的上下文记忆已清空。')
    }
    notes.push('已经生成的文件和审计记录都保留。')
    setNotice(notes.join(' '))
  }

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
