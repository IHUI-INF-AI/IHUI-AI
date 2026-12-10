// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
/** 「我的任务」的派生统计：分组、计数、搜索命中（纯函数，无状态）。 */
'use client'

import type { MasterRunView as AgentRunView } from './master-types'
import type { HierarchyView } from './my-tasks-types'
import { BLOCKED_STATUS, RUNNING_STATUSES } from './my-tasks-types'
import { agentLabel, humanGoal, taskName } from './my-tasks-labels'

export function deriveMyTasks(
  runs: AgentRunView[],
  hierarchy: HierarchyView | null,
  taskQuery: string,
) {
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
  return {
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
  }
}
