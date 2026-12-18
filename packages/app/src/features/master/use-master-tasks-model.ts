// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 「我的任务」共享屏的取数与分区模型（2026-12-10 O76 第三十一刀）。
 *
 * 这一层只算不画：排序、五组统计、层级去重、搜索过滤、步骤按需加载、急停忙碌态。
 * 屏本体因此只剩页头与列表骨架，任何「这块怎么算」的改动都落在这一个文件里。
 */
import { useCallback, useMemo, useState } from 'react'
import {
  isMasterRunActive,
  readableAgentName,
  stripInternalIds,
  type MasterHierarchyView,
  type MasterRunStep,
  type MasterRunView,
} from '@ihui/shared'
import { BLOCKED, ENDED_OTHER, RUNNING } from './master-tasks-meta'

/**
 * 任务列表可按「状态组」预筛（2026-12-12 立）。
 *
 * 起因：总管右栏三张数字卡点进去只是全部任务，「点失败却看到全部」等于没解决。
 * 这里把五组的判据收在一处，宿主（Web 驾驶舱/将来的手机屏）只传组名，
 * 不再各自写 `status === 'failed'`。
 */
export type MasterTaskStatusGroup = 'running' | 'blocked' | 'failed' | 'succeeded' | 'endedOther'

const GROUP_MATCH: Record<MasterTaskStatusGroup, (status: string) => boolean> = {
  running: (status) => RUNNING.has(status),
  blocked: (status) => status === BLOCKED,
  failed: (status) => status === 'failed',
  succeeded: (status) => status === 'succeeded',
  endedOther: (status) => ENDED_OTHER.has(status),
}

export interface MasterTasksModel {
  sorted: MasterRunView[]
  visible: MasterRunView[]
  groups: Array<{ key: string; title: string; runs: MasterRunView[] }>
  stats: {
    running: number
    blocked: number
    succeeded: number
    failed: number
    endedOther: number
    total: number
  }
  trimmedQuery: string
  expandedId: string | null
  steps: Record<string, MasterRunStep[]>
  stepsLoading: string | null
  controlBusy: string
  controlError: { runId: string; message: string } | null
  talkBusy: string
  talkError: { runId: string; message: string } | null
  toggle: (run: MasterRunView) => Promise<void>
  control: (runId: string, action: 'pause' | 'resume' | 'stop') => Promise<void>
  talk: (runId: string, message: string) => Promise<boolean>
}

export function useMasterTasksModel(options: {
  runs: MasterRunView[]
  hierarchy?: MasterHierarchyView | null
  query: string
  /** 只看某一组；不传/null = 全部。判据见本文件 GROUP_MATCH。 */
  statusGroup?: MasterTaskStatusGroup | null
  t: (key: string, values?: Record<string, unknown>) => string
  onLoadSteps?: (runId: string) => Promise<MasterRunStep[]>
  onControlRun?: (runId: string, action: 'pause' | 'resume' | 'stop') => Promise<void> | void
  /** 给正在跑的任务补一句话（与 Web 动态栏同一条 `/talk` 控制面）。 */
  onTalkRun?: (runId: string, message: string) => Promise<void> | void
}): MasterTasksModel {
  const { runs, hierarchy, query, statusGroup = null, t, onLoadSteps, onControlRun, onTalkRun } = options
  const [expandedId, setExpandedId] = useState<string | null>(null)
  const [steps, setSteps] = useState<Record<string, MasterRunStep[]>>({})
  const [stepsLoading, setStepsLoading] = useState<string | null>(null)
  const [controlBusy, setControlBusy] = useState('')
  const [controlError, setControlError] = useState<{ runId: string; message: string } | null>(null)
  const [talkBusy, setTalkBusy] = useState('')
  const [talkError, setTalkError] = useState<{ runId: string; message: string } | null>(null)

  const sorted = useMemo(() => {
    const list = [...runs]
    list.sort((a, b) => {
      const activeA = isMasterRunActive(a.status) ? 1 : 0
      const activeB = isMasterRunActive(b.status) ? 1 : 0
      if (activeA !== activeB) return activeB - activeA
      const ta = new Date(a.createdAt ?? 0).getTime() || 0
      const tb = new Date(b.createdAt ?? 0).getTime() || 0
      return tb - ta
    })
    return list
  }, [runs])

  const stats = useMemo(() => {
    const count = (predicate: (status: string) => boolean) =>
      runs.filter((run) => predicate(run.status)).length
    return {
      running: count((status) => RUNNING.has(status)),
      blocked: count((status) => status === BLOCKED),
      succeeded: count((status) => status === 'succeeded'),
      failed: count((status) => status === 'failed'),
      endedOther: count((status) => ENDED_OTHER.has(status)),
      total: runs.length,
    }
  }, [runs])

  const trimmedQuery = query.trim().toLowerCase()

  /** 层级里出现过的 run 不再进普通分区，避免同一棵树被数两遍。 */
  const hierarchyIds = useMemo(() => {
    if (!hierarchy) return new Set<string>()
    const ids = new Set<string>([hierarchy.parent.id])
    for (const child of hierarchy.children) ids.add(child.run.id)
    return ids
  }, [hierarchy])

  const visible = useMemo(() => {
    const groupMatch = statusGroup ? GROUP_MATCH[statusGroup] : null
    const haystackOf = (run: MasterRunView) =>
      [stripInternalIds(run.goal || ''), run.definitionName, readableAgentName(run.metadata?.leadAgent)]
        .join(' ')
        .toLowerCase()
    return sorted.filter((run) => {
      if (hierarchyIds.has(run.id)) return false
      if (groupMatch && !groupMatch(run.status)) return false
      if (!trimmedQuery) return true
      return haystackOf(run).includes(trimmedQuery)
    })
  }, [sorted, hierarchyIds, trimmedQuery, statusGroup])

  const groups = useMemo(
    () => [
      {
        key: 'blocked',
        title: t('masterTasks.groupBlocked'),
        runs: visible.filter((run) => run.status === BLOCKED),
      },
      {
        key: 'running',
        title: t('masterTasks.groupRunning'),
        runs: visible.filter((run) => RUNNING.has(run.status)),
      },
      {
        key: 'failed',
        title: t('masterTasks.groupFailed'),
        runs: visible.filter((run) => run.status === 'failed'),
      },
      {
        key: 'succeeded',
        title: t('masterTasks.groupSucceeded'),
        runs: visible.filter((run) => run.status === 'succeeded'),
      },
      {
        key: 'endedOther',
        title: t('masterTasks.groupEndedOther'),
        runs: visible.filter((run) => ENDED_OTHER.has(run.status)),
      },
    ],
    [visible, t],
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
        const loaded = await onLoadSteps(run.id)
        setSteps((prev) => ({ ...prev, [run.id]: loaded }))
      } catch {
        setSteps((prev) => ({ ...prev, [run.id]: [] }))
      } finally {
        setStepsLoading(null)
      }
    },
    [expandedId, onLoadSteps, steps],
  )

  /** 2026-12-09：手机上也要能卡住任务。请求交给宿主，屏内只表达忙碌与失败。 */
  const control = useCallback(
    async (runId: string, action: 'pause' | 'resume' | 'stop') => {
      if (!onControlRun || controlBusy) return
      setControlBusy(`${runId}:${action}`)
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
      const text = message.trim()
      if (!onTalkRun || !text || talkBusy) return false
      setTalkBusy(runId)
      setTalkError(null)
      try {
        await onTalkRun(runId, text)
        return true
      } catch {
        setTalkError({ runId, message: t('masterTasks.talkFailed') })
        return false
      } finally {
        setTalkBusy('')
      }
    },
    [onTalkRun, t, talkBusy],
  )

  return {
    sorted,
    visible,
    groups,
    stats,
    trimmedQuery,
    expandedId,
    steps,
    stepsLoading,
    controlBusy,
    controlError,
    talkBusy,
    talkError,
    toggle,
    control,
    talk,
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
